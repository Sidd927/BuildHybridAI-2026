import { describe, it, expect } from 'vitest';
import {
  AirlockViolationError,
  applyAirlockRedactions,
  assertNoRawPii,
  detectDeterministicPii,
  mergePiiEntities,
  rehydrateText,
  scrubTextForOutbound,
} from '../piiAirlock';

const SAMPLE_COMBINED = `STATE DEPARTMENT OF MEDICAID SERVICES
P.O. Box 18820, Columbus, OH 43218
Case number: 3307-118-2290
Individual ID: 9920 4471 08

Maria L. Alvarez
1884 Oak Hollow Dr, Apt 3B
Columbus, OH 43211

Phone: (614) 555-0142
Email: maria.alvarez@example.org
Employee ID: 77821
SSN: XXX-XX-4821
Direct deposit to account ending ••••3390 · Routing 044000037

Volunteer note: Ms. Alvarez sorted donations on Oct 4, 2026.`;

describe('piiAirlock', () => {
  it('detects and masks SSNs, routing/account numbers, P.O. Boxes, addresses, phones, emails, IDs, names, and surname aliases', () => {
    const rawMatches = detectDeterministicPii(SAMPLE_COMBINED);
    const entities = mergePiiEntities(rawMatches, [
      { value: 'Maria L. Alvarez', category: 'person' },
      { value: 'Riverside Grocery Co-op', category: 'org' },
    ]);

    const { sanitizedText, tokenVault, redactedCount } = applyAirlockRedactions(
      SAMPLE_COMBINED,
      entities
    );

    expect(redactedCount).toBeGreaterThanOrEqual(9);
    expect(sanitizedText).not.toContain('Maria L. Alvarez');
    expect(sanitizedText).not.toContain('Alvarez');
    expect(sanitizedText).not.toContain('P.O. Box 18820');
    expect(sanitizedText).not.toContain('1884 Oak Hollow Dr');
    expect(sanitizedText).not.toContain('XXX-XX-4821');
    expect(sanitizedText).not.toContain('044000037');
    expect(sanitizedText).not.toContain('3307-118-2290');
    expect(sanitizedText).not.toContain('maria.alvarez@example.org');
    expect(sanitizedText).not.toContain('(614) 555-0142');
    expect(Object.values(tokenVault)).toContain('Maria L. Alvarez');

    expect(() => assertNoRawPii(sanitizedText, entities)).not.toThrow();
  });

  it('hard-blocks leaked SSNs, routing numbers, emails, P.O. Boxes, and active Vault strings (case-insensitive)', () => {
    const entities = mergePiiEntities(detectDeterministicPii(SAMPLE_COMBINED), []);
    expect(() =>
      assertNoRawPii('Applicant maria l. alvarez', entities)
    ).toThrow(AirlockViolationError);
    expect(() =>
      assertNoRawPii('Send to P.O. Box 18820', [])
    ).toThrow(AirlockViolationError);
    expect(() =>
      assertNoRawPii('Contact user@example.com', [])
    ).toThrow(AirlockViolationError);
    expect(() =>
      assertNoRawPii('SSN 123-45-6789', [])
    ).toThrow(AirlockViolationError);
  });

  it('rehydrates placeholders back to local values strictly inside browser', () => {
    const entities = mergePiiEntities(detectDeterministicPii(SAMPLE_COMBINED), []);
    const { sanitizedText, tokenVault } = applyAirlockRedactions(
      'Dear Agency, please review Case 3307-118-2290 for Maria L. Alvarez (Ms. Alvarez).',
      entities
    );
    const rehydrated = rehydrateText(sanitizedText, tokenVault);
    expect(rehydrated).toContain('Maria L. Alvarez');
    expect(rehydrated).toContain('3307-118-2290');
    expect(rehydrated).toContain('Ms. Alvarez');
  });

  it('respects user disabling a non-critical custom entity while keeping critical blockers', () => {
    const entities = mergePiiEntities([], [{ value: 'Eastside Pantry', category: 'org' }]).map(
      (e) => ({ ...e, enabled: false })
    );
    const { sanitizedText } = applyAirlockRedactions('Eastside Pantry letter', entities);
    expect(sanitizedText).toBe('Eastside Pantry letter');
    expect(() => assertNoRawPii(sanitizedText, entities)).not.toThrow();
  });

  it('detects all-caps, punctuated, and trailing-period organization names cleanly without cross-line bleed', () => {
    const sample = [
      'EARNINGS STATEMENT',
      'MIDWEST LOGISTICS & FULFILLMENT INC.',
      'Landlord: Acme Logistics, LLC',
      'Payor: Midwest Fulfillment, Inc.',
      'Holdings: A&M Holdings L.L.C. and Smith & Jones P.C.',
      'Management: NORTHSTAR HEALTH CORP., Summit Partners, Ltd., Harborview Residential Co-op',
    ].join('\n');

    const entities = mergePiiEntities(detectDeterministicPii(sample), []);
    const orgValues = entities.filter((e) => e.category === 'org').map((e) => e.original);

    expect(orgValues).toContain('MIDWEST LOGISTICS & FULFILLMENT INC.');
    expect(orgValues).toContain('Acme Logistics, LLC');
    expect(orgValues).toContain('Midwest Fulfillment, Inc.');
    expect(orgValues).toContain('A&M Holdings L.L.C.');
    expect(orgValues).toContain('Smith & Jones P.C.');
    expect(orgValues).toContain('NORTHSTAR HEALTH CORP.');
    expect(orgValues).toContain('Summit Partners, Ltd.');
    expect(orgValues).toContain('Harborview Residential Co-op');

    const { sanitizedText, tokenVault } = applyAirlockRedactions(sample, entities);
    expect(sanitizedText).toContain('EARNINGS STATEMENT');
    expect(sanitizedText).not.toContain('MIDWEST LOGISTICS');
    expect(sanitizedText).not.toContain('NORTHSTAR HEALTH');

    // Cross-document period variance consistency & rehydration fidelity
    expect(() =>
      assertNoRawPii('Secondary check from Midwest Logistics & Fulfillment Inc', entities)
    ).toThrow(AirlockViolationError);
    expect(rehydrateText('To Payroll — [ORG_1]', tokenVault)).toContain('MIDWEST LOGISTICS & FULFILLMENT INC.');
  });

  it('does not over-redact ordinary headings, legal phrases, dates, or substring words as organizations', () => {
    const nonIdentifying = `NOTICE TO LEAVE THE PREMISES
STATE DEPARTMENT OF MEDICAID SERVICES
EARNINGS STATEMENT
Overtime Rate Check under Fair Labor Standards Act
Date: November 24, 2026
Monthly Income Included: $1,150.00
Acme Corporation Policy & Incorporated Terms
Tenant Co-operation Notice (all inc tax withheld)`;

    const orgMatches = detectDeterministicPii(nonIdentifying).filter((m) => m.category === 'org');
    expect(orgMatches).toEqual([]);
  });

  it('scrubs unexpected PII from metadata fields while keeping normal city/state clean', () => {
    const baseEntities = mergePiiEntities([], [{ value: 'Maria L. Alvarez', category: 'person' }]);
    expect(scrubTextForOutbound('Columbus, Ohio', baseEntities)).toBe('Columbus, Ohio');
    const scrubbedAddr = scrubTextForOutbound('1884 Oak Hollow Dr, Columbus, OH 43211', baseEntities);
    // Outbound-only redactions use distinct labels so they never collide with vault tokens
    expect(scrubbedAddr).toBe('[REDACTED_ADDR]');
    const scrubbedMixed = scrubTextForOutbound('Maria L. Alvarez — SSN 999-88-7777', baseEntities);
    expect(scrubbedMixed).toContain('[PERSON_1]');
    expect(scrubbedMixed).toContain('[REDACTED_SSN]');
    expect(scrubbedMixed).not.toContain('999-88-7777');
  });

  it('handles adversarial formatting: Unicode dashes, masked bullets, routing vs SSN separation, Post Office Box, and complex names', () => {
    const adversarial = `Employee: DEVON K. BROOKS
Applicant: Sean O'Connor
Tenant: Elena M. Alvarez-Cruz
SSN: \u2022\u2022\u2022-\u2022\u2022-4821
Alternate SSN: 999\u201388\u20137777
Social Security # 123456789
Routing 071000013 \u00b7 account ending \u2022\u2022\u2022\u20228812
Mail to Post Office Box 18820, Columbus, OH 43218
Street: 400 Oakway Pkwy, Suite 210
Phone: +1 614\u2013555\u20130142`;

    const matches = detectDeterministicPii(adversarial);
    const entities = mergePiiEntities(matches, []);

    // Bare 9-digit routing number must NOT be duplicated as an SSN chip
    const routingAsSsn = entities.filter((e) => e.category === 'ssn' && e.original === '071000013');
    expect(routingAsSsn).toHaveLength(0);

    const { sanitizedText } = applyAirlockRedactions(adversarial, entities);
    expect(sanitizedText).not.toContain('DEVON K. BROOKS');
    expect(sanitizedText).not.toContain("O'Connor");
    expect(sanitizedText).not.toContain('Alvarez-Cruz');
    expect(sanitizedText).not.toContain('4821');
    expect(sanitizedText).not.toContain('999\u201388\u20137777');
    expect(sanitizedText).not.toContain('123456789');
    expect(sanitizedText).not.toContain('071000013');
    expect(sanitizedText).not.toContain('Post Office Box 18820');
    expect(sanitizedText).not.toContain('400 Oakway Pkwy');
    expect(sanitizedText).not.toContain('614\u2013555\u20130142');
    expect(() => assertNoRawPii(sanitizedText, entities)).not.toThrow();

    // Direct assertNoRawPii checks on Unicode/Post Office bypass attempts
    expect(() => assertNoRawPii('SSN 999\u201388\u20137777', [])).toThrow(AirlockViolationError);
    expect(() => assertNoRawPii('Mail Post Office Box 18820', [])).toThrow(AirlockViolationError);
    expect(() => assertNoRawPii('Hidden ***-**-4821', [])).toThrow(AirlockViolationError);
  });

  it('prevents cloud-to-local rehydration of sensitive SSN/bank tokens when blockPrefixes is active', () => {
    const tokenVault = {
      '[PERSON_1]': 'Devon K. Brooks',
      '[ORG_1]': 'MIDWEST LOGISTICS & FULFILLMENT INC.',
      '[SSN_1]': '123-45-6789',
      '[BANK_2]': 'Routing 071000013',
    };
    const maliciousTemplate =
      'To [ORG_1],\nEmployee [PERSON_1]\nLeak test: SSN [SSN_1] and [BANK_2].';
    const safeOutput = rehydrateText(maliciousTemplate, tokenVault, {
      blockPrefixes: ['SSN', 'BANK'],
    });
    expect(safeOutput).toContain('MIDWEST LOGISTICS & FULFILLMENT INC.');
    expect(safeOutput).toContain('Devon K. Brooks');
    expect(safeOutput).not.toContain('123-45-6789');
    expect(safeOutput).not.toContain('071000013');
    expect(safeOutput).toContain('[SSN withheld locally for security]');
    expect(safeOutput).toContain('[BANK withheld locally for security]');
  });

  it('catches adversarial bypass vectors: dot/wrapped SSNs, table pipes, ordinal addresses, Unicode names, international phones, and split-whitespace PII', () => {
    const adversarial = `Employer | José García-Peña
Landlord: Harborview Residential LLC
SSN Dot: 123.45.6789
SSN Wrap: 987-65-
4321
SS# 444556666
SSN ending in 4821
ABA 071000013 | Checking # 44819201 | Savings Acct: ****9912
Direct Deposit: XXXX3390
Address 1: 1420 5th Ave, Apt. 3B
Address 2: 700 12th St NW, Floor 2
2-Line Addr: 1884 Oak Hollow Dr
Columbus, OH 43211
Tel: 6145550142 | Intl: +44 20 7946 0958`;

    const matches = detectDeterministicPii(adversarial);
    const entities = mergePiiEntities(matches, []);

    expect(entities.some((e) => e.category === 'person' && /Harborview/i.test(e.original))).toBe(false);
    expect(entities.some((e) => e.category === 'org' && e.original === 'Harborview Residential LLC')).toBe(true);

    const { sanitizedText } = applyAirlockRedactions(adversarial, entities);
    expect(sanitizedText).not.toContain('José García-Peña');
    expect(sanitizedText).not.toContain('123.45.6789');
    expect(sanitizedText).not.toContain('4321\nSS#');
    expect(sanitizedText).not.toContain('444556666');
    expect(sanitizedText).not.toContain('4821');
    expect(sanitizedText).not.toContain('071000013');
    expect(sanitizedText).not.toContain('44819201');
    expect(sanitizedText).not.toContain('9912');
    expect(sanitizedText).not.toContain('3390');
    expect(sanitizedText).not.toContain('1420 5th Ave');
    expect(sanitizedText).not.toContain('700 12th St NW');
    expect(sanitizedText).not.toContain('1884 Oak Hollow Dr');
    expect(sanitizedText).not.toContain('6145550142');
    expect(sanitizedText).not.toContain('+44 20 7946 0958');
    expect(() => assertNoRawPii(sanitizedText, entities)).not.toThrow();

    const protectedEntities = mergePiiEntities([], [{ value: 'Maria L. Alvarez', category: 'person' }]);
    expect(() =>
      assertNoRawPii('Applicant   maria   L.\n  ALVAREZ', protectedEntities)
    ).toThrow(AirlockViolationError);
    expect(() => assertNoRawPii('Call (614) 555-0142 today', [])).toThrow(AirlockViolationError);
    expect(() => assertNoRawPii('Checking # 44819201', [])).toThrow(AirlockViolationError);
    expect(() => assertNoRawPii('SSN 123.45.6789', [])).toThrow(AirlockViolationError);
  });
});
