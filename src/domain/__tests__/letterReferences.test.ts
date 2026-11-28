import { describe, it, expect } from 'vitest';
import { checkLetterFigures } from '../claimCheck';
import { buildResponseLetter } from '../responseLetter';
import { assessCase } from '../caseAssessment';
import { extractDeadlinesDeterministic, verifyDeterministicMath } from '../mathVerifier';
import { buildSampleHousingCase, buildSampleMedicaidPacket, buildSampleWageCase } from '../sampleCases';

const EVIDENCE = [
  'NOTICE OF COMMUNITY ENGAGEMENT REQUIREMENT. Case number 3307-118-2290. Questions? Call (614) 555-0142.',
  'Submit proof by December 12, 2026 at benefits.ohio.gov/upload.',
];

function unverified(letter: string, opts: Parameters<typeof checkLetterFigures>[2] = {}) {
  return checkLetterFigures(letter, EVIDENCE, opts).figures.filter((f) => !f.verified);
}

describe('figure check also catches references an AI could invent', () => {
  it('flags a phone number, link, and legal citation that are not in the documents', () => {
    const letter =
      'Per Ohio Rev. Code § 5160.48 and 42 C.F.R. § 435.916, please call 1-800-555-0199 or visit www.ohio-benefits-help.org.';
    const bad = unverified(letter);
    expect(bad.map((f) => f.kind).sort()).toEqual(['citation', 'citation', 'link', 'phone']);
  });

  it('accepts a phone number and site that do appear in the documents', () => {
    const letter = 'I called (614) 555-0142 and uploaded my proof at https://benefits.ohio.gov/upload.';
    expect(unverified(letter)).toEqual([]);
  });

  it('accepts a link only when Google Search grounding returned that site', () => {
    const letter = 'See https://medicaid.ohio.gov/community-engagement for the rule.';
    expect(unverified(letter).map((f) => f.kind)).toEqual(['link']);
    expect(unverified(letter, { trustedHosts: ['medicaid.ohio.gov'] })).toEqual([]);
    // A look-alike domain does not inherit trust
    expect(unverified('Visit medicaid.ohio.gov.evil.com now.', { trustedHosts: ['medicaid.ohio.gov'] })).toHaveLength(1);
  });

  it('does not mistake case numbers, dates, SSN-shaped strings, emails, or program names for references', () => {
    const letter =
      'My case number is 3307-118-2290. On 12/12/2026 I will send proof. Section 8 voucher holders. Contact me at [EMAIL_1].';
    const refs = checkLetterFigures(letter, EVIDENCE).figures.filter((f) => ['link', 'phone', 'citation'].includes(f.kind));
    expect(refs).toEqual([]);
  });

  it('the rule-based letters for every built-in example contain no unverifiable references', async () => {
    const samples = [await buildSampleMedicaidPacket(), buildSampleHousingCase(), buildSampleWageCase()];
    for (const sample of samples) {
      const documents = sample.documents.map((d) => ({ name: d.name, rawText: d.rawText }));
      const assessment = assessCase({
        track: sample.track,
        deadlines: extractDeadlinesDeterministic(documents, new Date(2026, 10, 28)),
        mathFindings: verifyDeterministicMath(documents, sample.track),
        documents: sample.documents,
        confirmations: {},
      });
      const letter = buildResponseLetter({ track: sample.track, assessment, entities: [], documents: sample.documents });
      const check = checkLetterFigures(letter, [...documents.map((d) => d.rawText), ...assessment.letterPoints], {
        trustedDates: ['2026-11-28'],
      });
      const badRefs = check.figures.filter((f) => !f.verified && ['link', 'phone', 'citation'].includes(f.kind));
      expect(badRefs, sample.track).toEqual([]);
    }
  });
});
