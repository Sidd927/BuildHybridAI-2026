import { describe, it, expect } from 'vitest';
import {
  AirlockViolationError,
  applyAirlockRedactions,
  assertNoRawPii,
  detectDeterministicPii,
  mergePiiEntities,
  scrubTextForOutbound,
} from '../piiAirlock';
import { normalizeForPrivacy } from '../textNormalize';
import {
  INFERENCE_POLICY,
  InferencePolicyError,
  assertRouteIsPrivacySafe,
  canReachCloud,
  getRoute,
  type AiTask,
} from '../inferencePolicy';

function scrub(text: string) {
  const entities = mergePiiEntities(detectDeterministicPii(text), []);
  const { sanitizedText } = applyAirlockRedactions(text, entities);
  return { entities, sanitizedText };
}

describe('Unicode-adversarial airlock inputs', () => {
  it('normalizes full-width digits, zero-width characters, NBSP, and Arabic-Indic digits', () => {
    expect(normalizeForPrivacy('１２３-４５-６７８９')).toBe('123-45-6789');
    expect(normalizeForPrivacy('123\u200B-45\u2060-6789')).toBe('123-45-6789');
    expect(normalizeForPrivacy('SSN\u00A0123\u00A045\u00A06789')).toBe('SSN 123 45 6789');
    expect(normalizeForPrivacy('٣٠٧-١١٨')).toBe('307-118');
    expect(normalizeForPrivacy('\u202Ereversed\u202C')).toBe('reversed');
  });

  it('redacts SSNs, phones, and emails hidden with full-width or zero-width characters', () => {
    const cases = [
      'SSN: １２３-４５-６７８９',
      'SSN: 123\u200B-45-6789',
      'SSN\u00A0123\u00A045\u00A06789',
      'Call （６１４） ５５５-０１４２ today',
      'Write to maria\u200B@example.org',
    ];
    for (const raw of cases) {
      const { entities, sanitizedText } = scrub(raw);
      expect(entities.length, raw).toBeGreaterThan(0);
      expect(sanitizedText, raw).not.toMatch(/6789|0142|@example/);
      expect(() => assertNoRawPii(sanitizedText, entities)).not.toThrow();
    }
  });

  it('the egress guard blocks obfuscated identifiers even with no detected entities', () => {
    expect(() => assertNoRawPii('my number is １２３-４５-６７８９', [])).toThrow(AirlockViolationError);
    expect(() => assertNoRawPii('my number is 123\u200B-45-6789', [])).toThrow(AirlockViolationError);
    expect(() => assertNoRawPii('mail me: a\u200B@b.co', [])).toThrow(AirlockViolationError);
  });

  it('ID labels capture only the identifier, not the following words', () => {
    const found = detectDeterministicPii('paid $600 partial check #412 on November 12, 2026.');
    const ids = found.filter((m) => m.category === 'id').map((m) => m.original);
    expect(ids).toEqual(['412']);
    // Multi-group numeric IDs still work
    const multi = detectDeterministicPii('Individual ID: 9920 4471 08\nNext line');
    expect(multi.find((m) => m.category === 'id')?.original).toBe('9920 4471 08');
    // A label without digits is not an identifier
    expect(detectDeterministicPii('Case number: PENDING').filter((m) => m.category === 'id')).toEqual([]);
  });
});

describe('red-team: identifiers the first version missed', () => {
  const cases: Array<[string, string, RegExp]> = [
    ['labeled DOB (numeric)', 'DOB: 03/14/1988', /03\/14\/1988/],
    ['labeled DOB (words)', 'Date of Birth: March 14, 1988', /March 14, 1988/],
    ['generic Name label', 'Name: Ana Rivera', /Ana Rivera/],
    ['Medicaid ID', 'Medicaid ID: 9876543210', /9876543210/],
    ["driver's license", "Driver's License: D1234567", /D1234567/],
    ['passport', 'Passport No. X12345678', /X12345678/],
    ['bare 9-digit SSN', 'Applicant 123456789 must reply', /123456789/],
    ['bare account number', 'Deposit to 000123456789012', /000123456789012/],
    ['unmasked account last-4 (found in PDF browser test)', 'Direct deposit to account ending 4417', /4417/],
  ];
  it.each(cases)('%s is redacted on-device', (_label, raw, leaked) => {
    const { entities, sanitizedText } = scrub(raw);
    expect(sanitizedText).not.toMatch(leaked);
    expect(() => assertNoRawPii(sanitizedText, entities)).not.toThrow();
  });

  it('the egress guard blocks DOBs and bare long numbers even with no detected entities', () => {
    expect(() => assertNoRawPii('DOB: 03/14/1988', [])).toThrow(AirlockViolationError);
    expect(() => assertNoRawPii('acct 000123456789012', [])).toThrow(AirlockViolationError);
  });

  it('internal identifiers and hashes are not mistaken for SSNs', () => {
    expect(() => assertNoRawPii('{"id":"case_custom_1795792214549","shareCode":"sd_4a304c37fc724d8486c12de1"}', [])).not.toThrow();
    expect(detectDeterministicPii('Gross pay $1,561.50 on 2026-10-23').filter((m) => m.category === 'id')).toEqual([]);
  });

  it('a routing number is one bank entity, not also a duplicate ID chip', () => {
    const cats = detectDeterministicPii('Direct deposit · Routing 044000037').map((m) => m.category);
    expect(cats).toEqual(['bank']);
  });
});

describe('outbound re-scan regression (found in live share-link test)', () => {
  it('redacts a truncated identifier even when a longer known entity contains it', () => {
    const full = 'Riverside Grocery Co-op\n412 Elm Street, Columbus, OH 43215\nEmployee: Maria L. Alvarez';
    const entities = mergePiiEntities(detectDeterministicPii(full), []);
    expect(entities.some((e) => e.original.startsWith('412 Elm Street'))).toBe(true);
    // A summary cut mid-address no longer matches the full entity...
    const truncatedSummary = 'October Paystub: [ORG_1] 412 Elm Street, C';
    const out = scrubTextForOutbound(truncatedSummary, entities);
    expect(out).not.toContain('412 Elm Street');
    expect(out).toContain('[REDACTED_ADDR]');
    expect(() => assertNoRawPii(out, entities)).not.toThrow();
  });
});

describe('sensitivity-gated inference policy', () => {
  it('pins every raw-document task to ONLY_ON_DEVICE with a non-cloud fallback', () => {
    for (const route of Object.values(INFERENCE_POLICY)) {
      if (route.tier === 'raw_private') {
        expect(route.mode, route.task).toBe('only_on_device');
        expect(canReachCloud(route.mode)).toBe(false);
        expect(route.fallback).not.toBe('cloud_gemini');
      }
    }
  });

  it('uses all three hybrid modes for their intended data tiers', () => {
    expect(getRoute('private_triage').mode).toBe('only_on_device');
    expect(getRoute('document_vision').mode).toBe('only_on_device');
    expect(getRoute('plain_language').mode).toBe('prefer_on_device');
    expect(getRoute('rules_research').mode).toBe('only_in_cloud');
  });

  it('rejects any route that would let raw documents reach the cloud', () => {
    const tasks: AiTask[] = ['private_triage', 'document_vision'];
    for (const task of tasks) {
      for (const mode of ['prefer_on_device', 'prefer_in_cloud', 'only_in_cloud'] as const) {
        expect(() => assertRouteIsPrivacySafe({ ...INFERENCE_POLICY[task], mode })).toThrow(
          InferencePolicyError
        );
      }
      expect(() =>
        assertRouteIsPrivacySafe({ ...INFERENCE_POLICY[task], fallback: 'cloud_gemini' })
      ).toThrow(InferencePolicyError);
    }
  });

  it('the policy table is frozen at runtime', () => {
    expect(Object.isFrozen(INFERENCE_POLICY)).toBe(true);
  });
});

describe('labels after a name on the same line', () => {
  it('“Employee: Devon K. Brooks   SSN: …” detects the name without the SSN label', () => {
    const found = detectDeterministicPii('Employee: Devon K. Brooks   SSN: 123-45-6789\nName: Ana Ruiz    DOB: 01/02/1990');
    const names = found.filter((m) => m.category === 'person').map((m) => m.original);
    expect(names).toContain('Devon K. Brooks');
    expect(names).toContain('Ana Ruiz');
    expect(names.some((n) => /SSN|DOB/.test(n))).toBe(false);
  });
});
