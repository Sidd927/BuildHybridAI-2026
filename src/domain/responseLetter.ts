/**
 * Deterministic response-letter builder.
 *
 * The letter is assembled from CaseAssessment.letterPoints — facts that were verified
 * locally and that support the person's position. It never includes failing checks
 * or internal status labels. Personal details are referenced by Airlock placeholder
 * tokens ([PERSON_1], [ADDR_1], ...) and restored only inside the browser.
 */
import type { CaseAssessment, CaseTrack, PiiEntity } from './types';
import { exemptionParagraph } from './exemptions';
import { applyAirlockRedactions } from './piiAirlock';
import { formatLongDate } from './format';
import { parseFlexibleDate } from './mathVerifier';

interface LetterInput {
  track: CaseTrack;
  assessment: CaseAssessment;
  entities: PiiEntity[];
  documents: Array<{ name: string; rawText: string }>;
  today?: Date;
  /** Benefits: exemptions the person ticked (their own statement). */
  exemptions?: readonly string[];
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  const h = haystack.toLowerCase();
  const n = needle.toLowerCase();
  let count = 0;
  let idx = h.indexOf(n);
  while (idx !== -1) {
    count += 1;
    idx = h.indexOf(n, idx + n.length);
  }
  return count;
}

function mostFrequent(
  entities: PiiEntity[],
  allText: string,
  predicate: (e: PiiEntity) => boolean
): PiiEntity | undefined {
  let best: PiiEntity | undefined;
  let bestCount = 0;
  for (const e of entities) {
    if (!e.enabled || !predicate(e)) continue;
    const c = countOccurrences(allText, e.original);
    if (c > bestCount) {
      best = e;
      bestCount = c;
    }
  }
  return best;
}

function labeledEntity(entities: PiiEntity[], allText: string, label: RegExp): PiiEntity | undefined {
  for (const e of entities) {
    if (!e.enabled) continue;
    const escaped = e.original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:${label.source})[^\\n]{0,6}${escaped}`, 'i');
    if (re.test(allText)) return e;
  }
  return undefined;
}

function titleCaseIfShouting(line: string): string {
  if (line !== line.toUpperCase() || !/[A-Z]/.test(line)) return line;
  return line
    .toLowerCase()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase())
    .replace(/\b(Of|And|For|The|To)\b/g, (w) => w.toLowerCase());
}

function findDate(allText: string, label: RegExp): string | null {
  const m = new RegExp(
    `(?:${label.source})\\s*:?\\s*((?:January|February|March|April|May|June|July|August|September|October|November|December)\\s+\\d{1,2},?\\s+\\d{4}|\\d{1,2}\\/\\d{1,2}\\/\\d{4})`,
    'i'
  ).exec(allText);
  if (!m) return null;
  const d = parseFlexibleDate(m[1]);
  if (!d) return null;
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return formatLongDate(iso);
}

function cleanDocName(name: string): string {
  return name.replace(/\s*\([^)]*\.(?:png|jpe?g|pdf|txt)\)\s*$/i, '').trim();
}

export function buildResponseLetter(input: LetterInput): string {
  const { track, assessment, entities, documents } = input;
  const allText = documents.map((d) => d.rawText).join('\n\n');
  const today = input.today ?? new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const isFullName = (e: PiiEntity) => e.category === 'person' && /\s/.test(e.original.trim());
  const applicant =
    labeledEntity(entities, allText, /(?:Tenant|Employee|Applicant|Recipient|Claimant)(?:\s+Name)?\s*:/) ??
    mostFrequent(entities, allText, isFullName);
  const address = mostFrequent(entities, allText, (e) => e.category === 'address' && !/P\.?\s*O\.?\s*Box/i.test(e.original));
  const reference =
    track === 'wages'
      ? labeledEntity(entities, allText, /Employee\s*ID/)
      : labeledEntity(entities, allText, /Case\s*(?:number|no\.?|#|reference\s*#)|Claim\s*(?:number|no\.?|#)/);

  const person = applicant?.token ?? '[Your name]';

  // Recipient line
  let recipient: string;
  if (track === 'benefits') {
    const firstDoc = documents.find((d) => /notice/i.test(d.name)) ?? documents[0];
    const header = (firstDoc?.rawText ?? '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 2);
    const safeHeader = header.map((l) => titleCaseIfShouting(applyAirlockRedactions(l, entities).sanitizedText));
    recipient = safeHeader.length > 0 ? safeHeader.join('\n') : 'Eligibility Office';
  } else if (track === 'housing') {
    const landlord = labeledEntity(entities, allText, /Landlord\s*:/) ?? entities.find((e) => e.enabled && e.category === 'org');
    recipient = landlord ? `${landlord.token}\nProperty Management` : 'Property Management';
  } else {
    const employer = entities.find((e) => e.enabled && e.category === 'org');
    recipient = employer ? `Payroll Department\n${employer.token}` : 'Payroll Department';
  }

  const subject =
    track === 'benefits'
      ? /community\s+engagement/i.test(allText)
        ? 'Proof for the community engagement requirement'
        : 'Response to request for verification'
      : track === 'housing'
        ? 'Response to notice and request for an itemized ledger'
        : 'Request for payroll correction';

  const refLine = reference
    ? `${track === 'wages' ? 'Employee ID' : 'Case number'}: ${reference.token}\n`
    : '';
  const addrLine = address ? `Address: ${address.token}\n` : '';

  let opening: string;
  if (track === 'benefits') {
    const noticeDate = findDate(allText, /Notice\s+date|Date\s+of\s+Notice/);
    opening = `I am responding to your notice${noticeDate ? ` dated ${noticeDate}` : ''} asking me to verify that I meet the community engagement requirement.`;
  } else if (track === 'housing') {
    const noticeDate = findDate(allText, /Date\s+of\s+Notice|Notice\s+date/);
    opening = `I am responding to the notice${noticeDate ? ` dated ${noticeDate}` : ''}. I want to resolve this, and I am asking for the information below before any further action is taken.`;
  } else {
    const payDate = findDate(allText, /Pay\s+date/);
    opening = `I am writing about my pay statement${payDate ? ` dated ${payDate}` : ''}.`;
  }

  const closing =
    track === 'benefits'
      ? 'Please update my case and confirm in writing that my coverage will continue. If you need anything else, please contact me before taking any action on my coverage.'
      : track === 'housing'
        ? 'Please respond in writing. I am keeping a copy of this letter for my records.'
        : 'Thank you for your prompt attention to this.';

  const enclosures = documents
    .filter((d) => !(track === 'benefits' && /notice/i.test(d.name)))
    .map((d) => cleanDocName(applyAirlockRedactions(d.name, entities).sanitizedText));

  const exemption = track === 'benefits' ? exemptionParagraph(input.exemptions) : '';
  const points = exemption ? [exemption, ...assessment.letterPoints] : assessment.letterPoints;
  const body = points.length > 0 ? points.join('\n\n') : 'Please see the enclosed documents.';

  return [
    formatLongDate(todayIso),
    '',
    recipient,
    '',
    `Re: ${subject}`,
    `${refLine}Name: ${person}\n${addrLine}`.trimEnd(),
    '',
    'To whom it may concern,',
    '',
    opening,
    '',
    body,
    '',
    closing,
    '',
    'Sincerely,',
    '',
    person,
    ...(enclosures.length > 0 ? ['', `Enclosures: ${enclosures.join('; ')}`] : []),
  ].join('\n');
}
