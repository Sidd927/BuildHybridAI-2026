/**
 * Deterministic Local Privacy Airlock (Zero-Network PII Redactor & Egress Gate)
 *
 * Residual Risk Disclosure:
 * Pattern-based local NER reliably detects structured identifiers (SSNs, masked SSNs,
 * routing/account numbers, phones, emails, street addresses, P.O. Boxes, labeled IDs,
 * corporate entity names, and labeled/salutation person names). Arbitrary unlabeled
 * free-text nicknames or conversational references (e.g., "tell Sam at the corner cafe")
 * cannot be guaranteed by regex alone, which is why ShieldDocket pairs deterministic rules
 * with on-device Chrome Gemini Nano (`ONLY_ON_DEVICE`) and mandatory Step 2 interactive review.
 */
import type { PiiCategory, PiiEntity, TokenVault } from './types';
import { normalizeForPrivacy } from './textNormalize';
import { DATE_TOKEN_SOURCE } from './dates';

export class AirlockViolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AirlockViolationError';
  }
}

interface RawMatch {
  original: string;
  category: PiiCategory;
  source: 'regex' | 'on_device_ai' | 'user';
}

const TOKEN_PREFIX: Record<PiiCategory, string> = {
  person: 'PERSON',
  address: 'ADDR',
  ssn: 'SSN',
  bank: 'BANK',
  id: 'ID',
  phone: 'PHONE',
  email: 'EMAIL',
  org: 'ORG',
  custom: 'REDACTED',
  dob: 'DOB',
};

const DASH_CLASS = '\\-\u2010-\u2015\u2212';

const PATTERNS: Array<{ category: PiiCategory; regex: RegExp; group?: number }> = [
  // Formatted SSNs (hyphen, dot, space, Unicode dash, or line-wrapped separator) + masked variants (XXX-XX-4821, •••-••-4821, ***-**-4821)
  {
    category: 'ssn',
    regex: new RegExp(
      `(?<![A-Za-z0-9*•])(?:\\d{3}|[Xx*•]{3})(?:[ \\t.${DASH_CLASS}]+(?:\\r?\\n[ \\t]*)?)(?:\\d{2}|[Xx*•]{2})(?:[ \\t.${DASH_CLASS}]+(?:\\r?\\n[ \\t]*)?)\\d{4}\\b`,
      'g'
    ),
  },
  // Labeled unseparated 9-digit SSNs ("SSN: 123456789", "SS# 123456789") — never misclassifies bare 9-digit routing numbers
  {
    category: 'ssn',
    regex:
      /\b(?:SSN|SS#|SS[ \t]*No\.?|Social[ \t]+Security)(?:[ \t]*(?:No\.?|Number|#|:|\|))?[ \t]*(\d{9})\b/gi,
    group: 1,
  },
  // Labeled partial/last-4 SSN disclosures ("SSN ending in 4821", "last 4 SSN: 4821")
  {
    category: 'ssn',
    regex:
      /\b(?:SSN|SS#|Social[ \t]+Security)[ \t]*(?:ending(?:[ \t]+in)?|last[ \t]*4)[ \t]*(?::|\||#|is)?[ \t]*(?:[•*xX]{2,5}[-\t .]*)?\d{4}\b/gi,
  },
  // Bank routing, ABA, direct-deposit, checking/savings, and account numbers (handles table pipes & labels)
  {
    category: 'bank',
    regex:
      /\b(?:(?:Routing|ABA)(?:[ \t]*(?:No\.?|Number|#))?[ \t]*(?::|\|)?[ \t]*\d{9}|(?:(?:Direct[ \t]+Deposit|Checking|Savings|Account|Acct)(?:[ \t]*(?:ending(?:[ \t]+in)?|#|No\.?|Number))?[ \t]*(?::|\|)?[ \t]*(?:[•*xX]{2,8}[- \t]*\d{3,6}|\d{6,17})))\b/gi,
  },
  // "account ending 4417", "card ending in 1234" — last digits of an account, masked or not
  {
    category: 'bank',
    regex:
      /\b(?:account|acct|card|checking|savings|debit)[ \t]+(?:number[ \t]+)?ending(?:[ \t]+in)?[ \t]*(?::|#)?[ \t]*[•*xX]{0,8}[- \t]*\d{3,6}\b/gi,
  },
  // Emails
  {
    category: 'email',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  },
  // US phone numbers (parentheses, spaces, dots, Unicode dashes, optional +1)
  {
    category: 'phone',
    regex: new RegExp(
      `(?:\\+1[ \\t.${DASH_CLASS}]?)?(?:\\(\\d{3}\\)[ \\t.${DASH_CLASS}]?|\\b\\d{3}[ \\t.${DASH_CLASS}])\\d{3}[ \\t.${DASH_CLASS}]\\d{4}\\b`,
      'g'
    ),
  },
  // Labeled unseparated US phone numbers or international phone formats
  {
    category: 'phone',
    regex: /\b(?:Phone|Tel|Telephone|Mobile|Cell|Fax)[ \t]*(?::|\||#)[ \t]*(\+?\d{10,15})\b/gi,
    group: 1,
  },
  {
    category: 'phone',
    regex:
      /(?<![A-Za-z0-9$])\+\d{1,3}[ \t.-](?:\(?\d{1,4}\)?[ \t.-]){2,4}\d{2,5}\b/g,
  },
  // P.O. Box and Post Office Box addresses
  {
    category: 'address',
    regex: /\b(?:P\.?[ \t]*O\.?|Post[ \t]+Office)[ \t]+Box[ \t]+[A-Za-z0-9-]{1,10}\b/gi,
  },
  // Street addresses including ordinals ("1420 5th Ave"), compass suffixes ("NW"), Apt/Unit/Suite/Floor/Lot, and 1- or 2-line City/ST/ZIP
  {
    category: 'address',
    regex:
      /\b\d{1,5}[ \t]+(?:\d{1,3}(?:st|nd|rd|th)|[\p{Lu}A-Z][\p{L}A-Za-z0-9.'-]*)(?:[ \t]+[\p{L}A-Za-z0-9.'-]+){0,4}[ \t]+(?:Dr|Drive|St|Street|Ave|Avenue|Rd|Road|Ln|Lane|Blvd|Boulevard|Ct|Court|Way|Pl|Place|Pkwy|Parkway|Cir|Circle|Trl|Trail|Ter|Terrace|Sq|Square|Loop|Hwy|Highway)\b\.?(?:[ \t]+(?:N|S|E|W|NE|NW|SE|SW)\b\.?)?(?:[ \t]*,?[ \t]*(?:Apt\.?|Apartment|Unit|Suite|Ste\.?|Floor|Fl\.?|Lot|#)[ \t]*[A-Za-z0-9-]+)?(?:[ \t]*,?(?:[ \t]+|[ \t]*\r?\n[ \t]*)[\p{Lu}A-Z][\p{L}A-Za-z ]{2,24},[ \t]*[A-Z]{2}[ \t]*\d{5}(?:-\d{4})?)?/gu,
  },
  // Named business/employer/landlord entities ending in LLC, L.L.C., PLLC, LLP, Inc., Corp., Co-op, Ltd., P.C.
  {
    category: 'org',
    regex:
      /\b[A-Z][A-Za-z0-9&.'-]*(?:[ \t]+[A-Z&][A-Za-z0-9&.'-]*){0,6},?[ \t]+(?:(?:LLC|PLLC|LLP|Inc|INC|Corp|CORP|Co-op|CO-OP|Ltd|LTD)\b\.?(?![A-Za-z0-9])|(?:L\.L\.C\.|P\.C\.)(?![A-Za-z0-9]))/g,
  },
  // Case / Individual / Employee / Check / Member / Account / Reference IDs
  {
    category: 'id',
    regex:
      /\b(?:Case[ \t]*(?:number|no\.?|#|reference[ \t]*#)|(?:Individual|Employee|Member|Account|Medicaid|Medicare|Client|Recipient|Beneficiary|Participant|Patient|Student|Customer|Household|Applicant|Enrollee|Subscriber|State|Taxpayer)[ \t]*(?:ID|I\.D\.|No\.?|Number|#)|Check[ \t]*#|Reference[ \t]*(?:#|No\.?|Number)|Ref[ \t]*#|Claim[ \t]*(?:ID|number|no\.?|#)|Policy[ \t]*(?:number|no\.?|#)|Group[ \t]*(?:number|no\.?|#)|Docket[ \t]*(?:number|no\.?|#)|File[ \t]*(?:number|no\.?|#)|Application[ \t]*(?:ID|number|no\.?|#)|Confirmation[ \t]*(?:number|no\.?|#)|Driver'?s?[ \t]+Licen[cs]e(?:[ \t]*(?:number|no\.?|#))?|Passport(?:[ \t]*(?:number|no\.?|#))?|A[ \t-]*Number|Alien[ \t]+(?:Registration[ \t]+)?Number|EIN|ITIN|DL[ \t]*#)[ \t]*(?::|\|)?[ \t]*([A-Z0-9][A-Z0-9-]{2,24}(?:[ \t][0-9][0-9-]{1,10}){0,3})(?![A-Za-z0-9])/gi,
    group: 1,
  },
  // Labeled dates of birth ("DOB: 03/14/1988", "Date of Birth: March 14, 1988")
  {
    category: 'dob',
    regex: new RegExp(
      `\\b(?:DOB|D\\.O\\.B\\.?|Date[ \\t]+of[ \\t]+Birth|Birth[ \\t]*date|Birthday|Born(?:[ \\t]+on)?)[ \\t]*(?::|\\|)?[ \\t]*(${DATE_TOKEN_SOURCE})`,
      'gi'
    ),
    group: 1,
  },
  // Labeled person names (supports colons, table pipes "|", Unicode accents, hyphenated & apostrophe surnames)
  {
    category: 'person',
    regex:
      /\b(?:Employee|Tenant|Resident|Applicant|Claimant|Recipient|Member|Payee|Patient|Landlord|Employer|Manager|Supervisor|Representative|Client|Worker|Beneficiary|Enrollee|Insured|Subscriber|Spouse|Parent|Guardian|Head[ \t]+of[ \t]+Household|Account[ \t]+Holder)(?:[ \t]+Name)?[ \t]*(?::|\|)[ \t]*(\p{Lu}[\p{L}'\u2019-]{1,24}(?:[ \t]+(?!(?:SSN|SS#|DOB|ID|Employee|Address|Phone|Tel|Email|E-mail|Case|Account|Acct|Date|Member|Pay|Period|Social|Security|Birth|Check|Dept|Department|Rate|Hours|Position|Title|Job|Status|Location|Store|Branch|Number|No)\b)\p{Lu}\.?)?(?:[ \t]+(?!(?:SSN|SS#|DOB|ID|Employee|Address|Phone|Tel|Email|E-mail|Case|Account|Acct|Date|Member|Pay|Period|Social|Security|Birth|Check|Dept|Department|Rate|Hours|Position|Title|Job|Status|Location|Store|Branch|Number|No)\b)\p{Lu}[\p{L}'\u2019-]{1,24}){1,2})\b/gu,
    group: 1,
  },
  // Generic "Name:", "Full Name:", "Legal Name |"
  {
    category: 'person',
    regex:
      /\b(?:(?:Full|First|Last|Legal|Printed)[ \t]+)?Name[ \t]*(?::|\|)[ \t]*(\p{Lu}[\p{L}'’-]{1,24}(?:[ \t]+(?!(?:SSN|SS#|DOB|ID|Employee|Address|Phone|Tel|Email|E-mail|Case|Account|Acct|Date|Member|Pay|Period|Social|Security|Birth|Check|Dept|Department|Rate|Hours|Position|Title|Job|Status|Location|Store|Branch|Number|No)\b)\p{Lu}\.?)?(?:[ \t]+(?!(?:SSN|SS#|DOB|ID|Employee|Address|Phone|Tel|Email|E-mail|Case|Account|Acct|Date|Member|Pay|Period|Social|Security|Birth|Check|Dept|Department|Rate|Hours|Position|Title|Job|Status|Location|Store|Branch|Number|No)\b)\p{Lu}[\p{L}'’-]{1,24}){1,2})\b/gu,
    group: 1,
  },
  // "Ms./Mr./Mrs./Mx. FullOrLastName" or "confirms that FullName"
  {
    category: 'person',
    regex:
      /\b(?:confirms?[ \t]+that|Ms\.|Mr\.|Mrs\.|Mx\.)[ \t]+(\p{Lu}[\p{Ll}'\u2019-]+(?:[ \t]+\p{Lu}\.?)?(?:[ \t]+\p{Lu}[\p{L}'\u2019-]+)?)\b/gu,
    group: 1,
  },
  // Signature block person name after Sincerely,
  {
    category: 'person',
    regex:
      /Sincerely,[ \t]*\n+(\p{Lu}[\p{L}'\u2019-]{1,24}(?:[ \t]+\p{Lu}\.?)?[ \t]+\p{Lu}[\p{L}'\u2019-]{1,24})/gu,
    group: 1,
  },
];

// Unlabeled 9–17 digit runs: SSNs typed without dashes, bank/account/member numbers.
// Underscore and letter boundaries keep internal IDs and hashes (case_1795…, sd_4a30…) out.
const BARE_LONG_NUMBER_REGEX = /(?<![A-Za-z0-9_$.,\-/])\d{9,17}(?![A-Za-z0-9_.,\-/])/g;

// Standalone recipient name at top of formal notice (line immediately before a street address)
const RECIPIENT_BEFORE_ADDRESS_REGEX =
  /^(\p{Lu}[\p{Ll}'\u2019-]+(?:[ \t]+\p{Lu}\.?)?[ \t]+\p{Lu}[\p{L}'\u2019-]+)[ \t]*\n\d{1,5}[ \t]+[\p{Lu}A-Z0-9]/gmu;

const LEGAL_ORG_SUFFIX_REGEX =
  /\b(?:LLC|L\.L\.C\.|PLLC|LLP|Inc|Corp|Co-op|Ltd|P\.C\.)\b\.?$/i;

const COMMON_NON_SURNAME_WORDS = new Set([
  'services',
  'department',
  'housing',
  'center',
  'office',
  'notice',
  'income',
  'letter',
  'state',
  'county',
  'management',
  'properties',
  'logistics',
  'fulfillment',
  'solutions',
  'associates',
  'grocery',
  'corp',
  'pllc',
]);

export function detectDeterministicPii(input: string): RawMatch[] {
  const text = normalizeForPrivacy(input);
  const matches: RawMatch[] = [];

  for (const { category, regex, group } of PATTERNS) {
    regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      const value = (group ? m[group] : m[0])?.trim();
      if (!value || value.length < 3) continue;
      if (category === 'person' && LEGAL_ORG_SUFFIX_REGEX.test(value)) {
        continue;
      }
      if (category === 'id' && !/\d/.test(value)) {
        continue;
      }
      matches.push({ original: value, category, source: 'regex' });
    }
  }

  BARE_LONG_NUMBER_REGEX.lastIndex = 0;
  let bm: RegExpExecArray | null;
  while ((bm = BARE_LONG_NUMBER_REGEX.exec(text)) !== null) {
    const digits = bm[0];
    if (matches.some((m) => m.original.replace(/\D/g, '').includes(digits))) continue;
    matches.push({ original: digits, category: 'id', source: 'regex' });
  }

  RECIPIENT_BEFORE_ADDRESS_REGEX.lastIndex = 0;
  let rm: RegExpExecArray | null;
  while ((rm = RECIPIENT_BEFORE_ADDRESS_REGEX.exec(text)) !== null) {
    const name = rm[1]?.trim();
    if (name && !LEGAL_ORG_SUFFIX_REGEX.test(name)) {
      matches.push({ original: name, category: 'person', source: 'regex' });
    }
  }

  return matches;
}

export function mergePiiEntities(
  deterministicMatches: RawMatch[],
  aiEntities: Array<{ value: string; category: PiiCategory }>,
  existingEntities: PiiEntity[] = []
): PiiEntity[] {
  const seenNormalized = new Map<string, PiiEntity>();
  const counters: Record<string, number> = {};

  const nextToken = (category: PiiCategory): string => {
    const prefix = TOKEN_PREFIX[category] ?? 'REDACTED';
    counters[prefix] = (counters[prefix] ?? 0) + 1;
    return `[${prefix}_${counters[prefix]}]`;
  };

  for (const entity of existingEntities) {
    const key = entity.original.trim().toLowerCase();
    seenNormalized.set(key, entity);
    const m = /^\[([A-Z]+)_(\d+)\]$/.exec(entity.token);
    if (m) {
      counters[m[1]] = Math.max(counters[m[1]] ?? 0, Number(m[2]));
    }
  }

  const combined: RawMatch[] = [
    ...deterministicMatches,
    ...aiEntities
      .filter((e) => e.value && e.value.trim().length >= 3)
      .map((e) => ({
        original: normalizeForPrivacy(e.value).trim(),
        category: e.category,
        source: 'on_device_ai' as const,
      })),
  ];

  // Auto-derive surname aliases for multi-word person names so "Ms. Alvarez" is never leaked
  const derivedSurnames: RawMatch[] = [];
  for (const item of combined) {
    if (item.category === 'person') {
      const parts = item.original.trim().split(/\s+/);
      const last = parts[parts.length - 1];
      if (
        parts.length >= 2 &&
        last &&
        last.length >= 4 &&
        /^\p{Lu}[\p{L}'\u2019-]+$/u.test(last) &&
        !COMMON_NON_SURNAME_WORDS.has(last.toLowerCase())
      ) {
        derivedSurnames.push({
          original: last,
          category: 'person',
          source: item.source,
        });
      }
    }
  }

  const sorted = [...combined, ...derivedSurnames].sort(
    (a, b) => b.original.length - a.original.length
  );

  for (const item of sorted) {
    const clean = item.original.trim();
    const norm = clean.toLowerCase();
    if (!clean || clean.length < 3) continue;
    if (/^\$[\d,.]+$/.test(clean)) continue;
    if (seenNormalized.has(norm)) continue;

    // Never subsume person names/surnames; only dedupe subsumed substrings for non-person spans
    if (item.category !== 'person') {
      const alreadySubsumed = Array.from(seenNormalized.values()).some(
        (existing) =>
          existing.original.toLowerCase().includes(norm) &&
          existing.category === item.category
      );
      if (alreadySubsumed) continue;
    }

    seenNormalized.set(norm, {
      id: `pii_${Math.random().toString(36).slice(2, 9)}`,
      original: clean,
      token: nextToken(item.category),
      category: item.category,
      source: item.source,
      enabled: true,
    });
  }

  return Array.from(seenNormalized.values());
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildWhitespaceFlexiblePattern(clean: string): string {
  if (!/\s/.test(clean)) return escapeRegExp(clean);
  return clean.split(/\s+/).map(escapeRegExp).join('\\s+');
}

function buildEntityRegex(entity: PiiEntity): RegExp {
  const clean = entity.original.trim();
  const caseInsensitive =
    entity.category === 'person' ||
    entity.category === 'org' ||
    entity.category === 'address' ||
    entity.category === 'email' ||
    entity.category === 'custom';
  if (entity.category === 'org' && clean.endsWith('.')) {
    const withoutDot = buildWhitespaceFlexiblePattern(clean.slice(0, -1));
    return new RegExp(`${withoutDot}\\.?(?![A-Za-z0-9])`, 'gi');
  }
  const flexible = buildWhitespaceFlexiblePattern(clean);
  const isSingleWord = !/\s/.test(clean) && /^[\p{L}'\u2019-]+$/u.test(clean);
  const pattern = isSingleWord ? `(?<![\\p{L}0-9])${flexible}(?![\\p{L}0-9])` : flexible;
  const flags = caseInsensitive ? 'giu' : 'gu';
  return new RegExp(pattern, flags);
}

/**
 * Redacts known entities, then re-scans the result and redacts anything still matching an
 * identifier pattern. The re-scan never trusts "a longer known entity contains this" — a
 * truncated or reformatted fragment (e.g. "412 Elm Street, C") must be redacted on its own.
 */
export function scrubTextForOutbound(rawText: string, entities: PiiEntity[]): string {
  if (!rawText) return rawText;
  const { sanitizedText } = applyAirlockRedactions(rawText, entities);
  const extraMatches = detectDeterministicPii(sanitizedText);
  if (extraMatches.length === 0) return sanitizedText;
  const seen = new Set<string>();
  const extraEntities: PiiEntity[] = [];
  for (const m of extraMatches.sort((a, b) => b.original.length - a.original.length)) {
    const key = m.original.trim().toLowerCase();
    if (key.length < 3 || seen.has(key)) continue;
    seen.add(key);
    extraEntities.push({
      id: `outbound_${extraEntities.length + 1}`,
      original: m.original.trim(),
      token: `[REDACTED_${TOKEN_PREFIX[m.category] ?? 'ITEM'}]`,
      category: m.category,
      source: m.source,
      enabled: true,
    });
  }
  return applyAirlockRedactions(sanitizedText, extraEntities).sanitizedText;
}

export function applyAirlockRedactions(
  rawText: string,
  entities: PiiEntity[]
): { sanitizedText: string; tokenVault: TokenVault; redactedCount: number } {
  let sanitized = normalizeForPrivacy(rawText);
  const tokenVault: TokenVault = {};
  let redactedCount = 0;

  const active = entities
    .filter((e) => e.enabled && e.original.trim().length >= 3)
    .sort((a, b) => b.original.length - a.original.length);

  for (const entity of active) {
    tokenVault[entity.token] = entity.original;
    const pattern = buildEntityRegex(entity);
    const matches = sanitized.match(pattern);
    if (matches && matches.length > 0) {
      redactedCount += matches.length;
      sanitized = sanitized.replace(pattern, entity.token);
    }
  }

  return { sanitizedText: sanitized, tokenVault, redactedCount };
}

export function assertNoRawPii(rawOutboundPayload: string, entities: PiiEntity[]): void {
  // Check the canonical form so full-width digits / zero-width characters cannot hide identifiers
  const outboundPayload = normalizeForPrivacy(rawOutboundPayload);
  // 1. Hard-block SSN patterns (full, dots, bullets/asterisks/Xs, Unicode dashes, line wraps, labeled 9-digit)
  const ssnFormatted = new RegExp(
    `\\b\\d{3}[ \\t.${DASH_CLASS}]+(?:\\r?\\n[ \\t]*)?\\d{2}[ \\t.${DASH_CLASS}]+(?:\\r?\\n[ \\t]*)?\\d{4}\\b`
  );
  const ssnMasked = new RegExp(
    `(?<![A-Za-z0-9*•])[Xx*•]{3}[ \\t.${DASH_CLASS}]+[Xx*•]{2}[ \\t.${DASH_CLASS}]+\\d{4}\\b`
  );
  if (
    ssnFormatted.test(outboundPayload) ||
    ssnMasked.test(outboundPayload) ||
    /\b(?:SSN|SS#|SS[ \t]*No\.?|Social[ \t]+Security)(?:[ \t]*(?:No\.?|Number|#|:|\|))?[ \t]*\d{9}\b/i.test(
      outboundPayload
    )
  ) {
    throw new AirlockViolationError(
      'Privacy Airlock blocked outbound request: an unredacted SSN pattern was detected.'
    );
  }

  // 2. Hard-block explicit Routing / ABA 9-digit and Checking/Savings/Account numbers
  if (
    /\b(?:(?:Routing|ABA)(?:[ \t]*(?:No\.?|Number|#))?:?[ \t]*\d{9}|(?:Checking|Savings|Account|Acct)(?:[ \t]*(?:#|No\.?|Number))?:?[ \t]*\d{6,17})\b/i.test(
      outboundPayload
    )
  ) {
    throw new AirlockViolationError(
      'Privacy Airlock blocked outbound request: an unredacted bank routing or account number was detected.'
    );
  }

  // 2b. Hard-block labeled dates of birth and unlabeled 9–17 digit runs (SSNs / account numbers)
  if (
    new RegExp(`\\b(?:DOB|D\\.O\\.B\\.?|Date\\s+of\\s+Birth|Birth\\s*date)\\s*[:|]?\\s*(?:${DATE_TOKEN_SOURCE})`, 'i').test(
      outboundPayload
    )
  ) {
    throw new AirlockViolationError('Privacy Airlock blocked outbound request: an unredacted date of birth was detected.');
  }
  BARE_LONG_NUMBER_REGEX.lastIndex = 0;
  const bareNumber = BARE_LONG_NUMBER_REGEX.test(outboundPayload);
  BARE_LONG_NUMBER_REGEX.lastIndex = 0;
  if (bareNumber) {
    throw new AirlockViolationError(
      'Privacy Airlock blocked outbound request: an unredacted 9+ digit number (possible SSN or account number) was detected.'
    );
  }

  // 3. Hard-block raw emails, phone numbers, and P.O. / Post Office Boxes
  if (/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.test(outboundPayload)) {
    throw new AirlockViolationError(
      'Privacy Airlock blocked outbound request: an unredacted email address was detected.'
    );
  }

  const phoneRegex = new RegExp(
    `(?:\\+1[ \\t.${DASH_CLASS}]?)?(?:\\(\\d{3}\\)[ \\t.${DASH_CLASS}]?|\\b\\d{3}[ \\t.${DASH_CLASS}])\\d{3}[ \\t.${DASH_CLASS}]\\d{4}\\b`
  );
  if (phoneRegex.test(outboundPayload)) {
    throw new AirlockViolationError(
      'Privacy Airlock blocked outbound request: an unredacted phone number was detected.'
    );
  }

  if (
    /\b(?:P\.?[ \t]*O\.?|Post[ \t]+Office)[ \t]+Box[ \t]+[A-Za-z0-9-]{1,10}\b/i.test(outboundPayload)
  ) {
    throw new AirlockViolationError(
      'Privacy Airlock blocked outbound request: an unredacted P.O. Box was detected.'
    );
  }

  // 4. Ensure every enabled PII entity from the Token Vault is absent (whitespace-normalized)
  const normalizedLowerPayload = outboundPayload.replace(/\s+/g, ' ').toLowerCase();
  for (const entity of entities) {
    if (!entity.enabled) continue;
    const raw = entity.original.trim();
    if (raw.length < 4) continue;
    const isSingleWord = !/\s/.test(raw) && /^[\p{L}'\u2019-]+$/u.test(raw);
    if (isSingleWord) {
      const re = new RegExp(`(?<![\\p{L}0-9])${escapeRegExp(raw)}(?![\\p{L}0-9])`, 'iu');
      if (re.test(outboundPayload)) {
        throw new AirlockViolationError(
          `Privacy Airlock blocked outbound request: protected ${entity.category.toUpperCase()} token "${entity.token}" still appeared in plaintext.`
        );
      }
    } else if (entity.category === 'org' && raw.endsWith('.')) {
      const withoutDot = buildWhitespaceFlexiblePattern(raw.slice(0, -1));
      const re = new RegExp(`${withoutDot}\\.?(?![A-Za-z0-9])`, 'i');
      if (re.test(outboundPayload)) {
        throw new AirlockViolationError(
          `Privacy Airlock blocked outbound request: protected ${entity.category.toUpperCase()} token "${entity.token}" still appeared in plaintext.`
        );
      }
    } else if (normalizedLowerPayload.includes(raw.replace(/\s+/g, ' ').toLowerCase())) {
      throw new AirlockViolationError(
        `Privacy Airlock blocked outbound request: protected ${entity.category.toUpperCase()} token "${entity.token}" still appeared in plaintext.`
      );
    }
  }
}

export function rehydrateText(
  sanitizedText: string,
  tokenVault: TokenVault,
  options?: { blockPrefixes?: string[] }
): string {
  const blocked = new Set((options?.blockPrefixes ?? []).map((p) => p.toUpperCase()));
  let result = sanitizedText;
  const entries = Object.entries(tokenVault).sort((a, b) => b[0].length - a[0].length);
  for (const [token, original] of entries) {
    const prefix = /^\[([A-Z]+)_\d+\]$/.exec(token)?.[1];
    if (prefix && blocked.has(prefix)) {
      result = result.replace(
        new RegExp(escapeRegExp(token), 'g'),
        `[${prefix} withheld locally for security]`
      );
      continue;
    }
    result = result.replace(new RegExp(escapeRegExp(token), 'g'), original);
  }
  return result;
}
