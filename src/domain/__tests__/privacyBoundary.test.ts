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
