import { describe, it, expect } from 'vitest';
import { assessCase } from '../caseAssessment';
import { buildResponseLetter } from '../responseLetter';
import { checkLetterFigures } from '../claimCheck';
import { extractDeadlinesDeterministic, verifyDeterministicMath } from '../mathVerifier';
import {
  applyAirlockRedactions,
  detectDeterministicPii,
  mergePiiEntities,
  rehydrateText,
} from '../piiAirlock';
import {
  buildSampleHousingCase,
  buildSampleMedicaidPacket,
  buildSampleWageCase,
} from '../sampleCases';
import type { CaseRecord } from '../types';

const REF_DATE = new Date(2026, 10, 27); // Nov 27, 2026

function analyze(record: CaseRecord) {
  const docs = record.documents.map((d) => ({ name: d.name, rawText: d.rawText }));
  const deadlines = extractDeadlinesDeterministic(docs, REF_DATE);
  const mathFindings = verifyDeterministicMath(docs, record.track);
  const assessment = assessCase({ track: record.track, deadlines, mathFindings, documents: docs });
  const allRaw = docs.map((d) => d.rawText).join('\n\n');
  const entities = mergePiiEntities(detectDeterministicPii(allRaw), []);
  const letter = buildResponseLetter({
    track: record.track,
    assessment,
    entities,
    documents: docs,
    today: REF_DATE,
  });
  const { tokenVault } = applyAirlockRedactions(allRaw, entities);
  return { docs, deadlines, mathFindings, assessment, entities, letter, tokenVault, allRaw };
}

describe('deterministic case assessment', () => {
  it('benefits: leads with the income-path answer instead of the hours shortfall', async () => {
    const { assessment } = analyze(await buildSampleMedicaidPacket());
    expect(assessment.status).toBe('likely_meets');
    expect(assessment.headline).toMatch(/likely already meet the requirement for October 2026 — through income/);
    expect(assessment.summary).toContain('$705.39');
    expect(assessment.summary).toContain('$580.00');
    expect(assessment.summary).toContain('December 9, 2026');
    expect(assessment.primaryDeadline?.dateISO).toBe('2026-12-09');
    expect(assessment.facts.find((f) => f.id === 'fact_income')?.tone).toBe('good');
    // Hours shortfall is context, not the verdict
    expect(assessment.facts.find((f) => f.id === 'fact_hours')?.tone).toBe('neutral');
    expect(assessment.caveats.join(' ')).toMatch(/cover 16 of the 31 days in October 2026/);
    // Every figure behind the verdict is high-confidence, so nothing needs confirming
    expect(assessment.confirmations).toEqual([]);
    expect(assessment.facts.find((f) => f.id === 'fact_income')?.evidence?.line).toBe('Gross pay 48.50 $705.39');
    expect(assessment.nextSteps.join(' ')).toMatch(/fair hearing/);
  });

  it('housing: flags the late fee and the uncredited payment, and picks the explicit deadline', () => {
    const { assessment } = analyze(buildSampleHousingCase());
    expect(assessment.status).toBe('action_needed');
    expect(assessment.primaryDeadline?.dateISO).toBe('2026-11-29');
    expect(assessment.headline).toMatch(/before November 29, 2026 — the late fee looks high/);
    expect(assessment.facts.find((f) => f.id === 'fact_payment')?.value).toBe('$600.00 on November 12, 2026');
    expect(assessment.facts.find((f) => f.id === 'fact_fee')?.value).toContain('23.91%');
  });

  it('wages: computes the overtime shortfall and off-the-clock estimate', () => {
    const { assessment } = analyze(buildSampleWageCase());
    expect(assessment.status).toBe('action_needed');
    expect(assessment.headline).toBe('Your overtime looks underpaid by $76.50.');
    expect(assessment.facts.find((f) => f.id === 'fact_unpaid')?.value).toContain('$72.00');
    expect(assessment.summary).toContain('$148.50');
  });
});

describe('response letter', () => {
  it('benefits letter states only supportive facts, uses human dates, and keeps PII as tokens', async () => {
    const { letter, tokenVault } = analyze(await buildSampleMedicaidPacket());
    expect(letter).toContain('November 27, 2026');
    expect(letter).toContain('at least $705.39');
    expect(letter).toContain('$580.00 monthly income amount');
    expect(letter).toContain('volunteered 20 hours');
    // Never argue against the person or leak internal labels
    expect(letter).not.toMatch(/short by|WARNING|PASS|DISCREPANCY|shortfall/i);
    expect(letter).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    // Personal details are placeholders until re-hydrated locally
    expect(letter).not.toContain('Maria');
    expect(letter).toMatch(/Name: \[PERSON_\d+\]/);
    expect(letter).toMatch(/Case number: \[ID_\d+\]/);
    const rehydrated = rehydrateText(letter, tokenVault, { blockPrefixes: ['SSN', 'BANK'] });
    expect(rehydrated).toContain('Name: Maria L. Alvarez');
    expect(rehydrated).toContain('Case number: 3307-118-2290');
    expect(rehydrated).toContain('State Department of Medicaid Services');
    expect(rehydrated).not.toContain('Daniel Okafor');
  });

  it('housing letter requests a ledger, cites the payment, and questions the fee', () => {
    const { letter, tokenVault } = analyze(buildSampleHousingCase());
    expect(letter).toMatch(/itemized ledger/);
    expect(letter).toContain('I paid $600.00');
    expect(letter).toContain('23.91%');
    const rehydrated = rehydrateText(letter, tokenVault);
    expect(rehydrated).toContain('Harborview Residential LLC');
    expect(rehydrated).toContain('Jordan M. Reyes');
  });

  it('every figure in the deterministic letters traces back to the documents', async () => {
    for (const record of [await buildSampleMedicaidPacket(), buildSampleHousingCase(), buildSampleWageCase()]) {
      const { letter, docs, mathFindings } = analyze(record);
      const evidence = [
        ...docs.map((d) => d.rawText),
        ...mathFindings.map((m) => `${m.expectedOrRequired} ${m.observed} ${m.explanation}`),
      ];
      const check = checkLetterFigures(letter, evidence, { trustedDates: ['2026-11-27'] });
      const unverified = check.figures.filter((f) => !f.verified).map((f) => f.text);
      expect(unverified, `${record.track}: ${unverified.join(', ')}`).toEqual([]);
      expect(check.figures.length).toBeGreaterThan(2);
    }
  });
});

describe('figure check on untrusted (AI) letters', () => {
  it('flags invented amounts, hours, dates, and unknown placeholders', () => {
    const evidence = ['Gross pay 48.50 $705.39', 'Deadline: December 9, 2026', 'Total 20 hours'];
    const aiLetter =
      'Dear [ORG_1], I earned $705.39 and volunteered 20 hours. I also worked 95 hours and earned $1,200.00. ' +
      'I will respond by December 9, 2026 or 12/20/2026. Signed [PERSON_1] [PERSON_9]';
    const check = checkLetterFigures(aiLetter, evidence, { knownPlaceholders: ['[ORG_1]', '[PERSON_1]'] });
    const byText = Object.fromEntries(check.figures.map((f) => [f.text, f.verified]));
    expect(byText['$705.39']).toBe(true);
    expect(byText['20 hours']).toBe(true);
    expect(byText['December 9, 2026']).toBe(true);
    expect(byText['$1,200.00']).toBe(false);
    expect(byText['95 hours']).toBe(false);
    expect(byText['12/20/2026']).toBe(false);
    expect(check.unknownPlaceholders).toEqual(['[PERSON_9]']);
  });

  it('matches equivalent formats ($580 vs 580.00, 10/16/2026 vs October 16, 2026)', () => {
    const check = checkLetterFigures('Income above $580.00 since October 16, 2026.', [
      'monthly income of at least $580',
      'Pay period: 10/16/2026 - 10/31/2026',
    ]);
    expect(check.figures.every((f) => f.verified)).toBe(true);
  });
});
