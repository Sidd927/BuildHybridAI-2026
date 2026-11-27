/**
 * Facts a response letter states in the person's voice ("I paid $600 on November 12", "I asked in
 * writing for a repair", "I worked 4 hours off the clock") must come from the person's own words —
 * never from the landlord's or employer's text. A notice that says "You have not paid $1,450 due on
 * November 1" must not become "On November 1, I paid $1,450" in the tenant's letter.
 *
 * A statement counts as the person's own when it is
 *   - inside a section the person marked as their note ("Note from Tenant:", "My notes:", "Note:"), or
 *   - a first-person sentence ("I paid…", "We reported…").
 * Negated statements ("I have not paid", "no payment received") never count.
 */
import { DATE_TOKEN_SOURCE, parseDate, toIsoDate } from './dates';
import type { SourceRef } from './types';
import { normalizeForPrivacy } from './textNormalize';

interface Statement {
  docName: string;
  text: string;
  /** true: a first-person sentence; false: text inside a note section. */
  firstPerson: boolean;
}

const NOTE_MARKER =
  /(?:^|\n)[ \t]*(?:note\s+from\s+(?:the\s+)?(?:tenant|employee|worker|renter|applicant|me)|(?:tenant|employee|worker|renter|applicant|my|personal)\s+notes?|notes?)[ \t]*[:\-–—][ \t]*/i;
const FIRST_PERSON = /\b(?:I|I've|I'd|We|we)\b/;
const NEGATION_BEFORE = /\b(?:not|never|no|n't|unable\s+to|failed\s+to|did\s+not|have\s+not|has\s+not)\s*$/i;
const AMOUNT = '\\$\\s?([\\d,]+(?:\\.\\d{1,2})?)';
const DATE = `(${DATE_TOKEN_SOURCE})`;

function statementsOf(documents: Array<{ name: string; rawText: string }>): Statement[] {
  const out: Statement[] = [];
  for (const doc of documents) {
    const text = normalizeForPrivacy(doc.rawText);
    const marker = NOTE_MARKER.exec(text);
    if (marker) out.push({ docName: doc.name, text: text.slice(marker.index + marker[0].length), firstPerson: false });
    for (const sentence of text.split(/(?<=[.!?])\s+|\n+/)) {
      if (FIRST_PERSON.test(sentence)) out.push({ docName: doc.name, text: sentence.trim(), firstPerson: true });
    }
  }
  return out;
}

function negated(text: string, index: number): boolean {
  return NEGATION_BEFORE.test(text.slice(Math.max(0, index - 24), index));
}

function lineAt(text: string, index: number): string {
  const start = text.lastIndexOf('\n', index) + 1;
  const endNl = text.indexOf('\n', index);
  return text.slice(start, endNl === -1 ? text.length : endNl).replace(/\s+/g, ' ').trim().slice(0, 220);
}

export interface StatedPayment {
  amount: number;
  dateIso: string;
  source: SourceRef;
  /** "statement": the person said it; "receipt": a document acknowledges receiving it. */
  basis: 'statement' | 'receipt';
}

const PAID_RE = new RegExp(
  `(?:\\b(I|we|tenant|renter)\\s+)?(?:have\\s+|had\\s+)?(?:already\\s+)?paid\\s+(?:(?:the\\s+|my\\s+)?(?:landlord|rent|balance|manager|property\\s+manager|them|him|her)\\s+|in\\s+full\\s+|a\\s+partial\\s+(?:payment\\s+of\\s+)?|partial\\s+)?(?:of\\s+)?${AMOUNT}[^.\\n]{0,80}?\\bon\\s+${DATE}`,
  'gi'
);
const RECEIPT_RE = new RegExp(
  `(?:payment\\s+(?:of\\s+)?${AMOUNT}\\s+(?:was\\s+)?received\\s+on\\s+${DATE})|(?:received\\s+(?:your\\s+|a\\s+)?(?:partial\\s+)?payment\\s+(?:of\\s+)?${AMOUNT}\\s+on\\s+${DATE})`,
  'gi'
);

/** A payment the person says they made, or that a document acknowledges receiving. */
export function findStatedPayment(documents: Array<{ name: string; rawText: string }>): StatedPayment | undefined {
  for (const st of statementsOf(documents)) {
    PAID_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = PAID_RE.exec(st.text)) !== null) {
      if (negated(st.text, m.index)) continue;
      if (st.firstPerson && !/^(?:i|we)$/i.test(m[1] ?? '')) continue;
      // A bounced or reversed payment is not a payment
      if (/\b(?:returned|bounced|insufficient|nsf|reversed|declined|stopped)\b/i.test(lineAt(st.text, m.index))) continue;
      const when = parseDate(m[3]);
      const amount = Number(m[2].replace(/,/g, ''));
      if (!when || !(amount > 0)) continue;
      return { amount, dateIso: toIsoDate(when), source: { docName: st.docName, line: lineAt(st.text, m.index) }, basis: 'statement' };
    }
  }
  for (const doc of documents) {
    const text = normalizeForPrivacy(doc.rawText);
    RECEIPT_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = RECEIPT_RE.exec(text)) !== null) {
      if (negated(text, m.index)) continue;
      const amountRaw = m[1] ?? m[3];
      const dateRaw = m[2] ?? m[4];
      const when = parseDate(dateRaw);
      const amount = Number(amountRaw.replace(/,/g, ''));
      if (!when || !(amount > 0)) continue;
      return { amount, dateIso: toIsoDate(when), source: { docName: doc.name, line: lineAt(text, m.index) }, basis: 'receipt' };
    }
  }
  return undefined;
}

export interface StatedRepairRequest {
  dateIso: string;
  inWriting: boolean;
  stillBroken: boolean;
  source: SourceRef;
}

const REPAIR_RE = new RegExp(
  `(?:\\b(I|we|tenant|renter)\\s+)?(?:have\\s+|had\\s+)?(?:first\\s+)?(sent|submitted|gave|made|emailed|e-mailed|texted|wrote|reported|requested|asked|notified|told|called)\\b[^.\\n]{0,80}?\\b(?:repairs?|fix|fixed|leak|broken|mold|mould|heat|heating|radiator|hot\\s+water|pests?|roaches|mice)\\b[^.\\n]{0,80}?\\bon\\s+${DATE}|\\brepair\\s+(?:request|notice)\\b[^.\\n]{0,40}?\\b(?:sent|submitted|given|made|filed)\\s+on\\s+${DATE}`,
  'gi'
);
const WRITTEN = /\b(?:in\s+writing|written|letter|e-?mail(?:ed)?|text(?:ed)?|portal|wrote|submitted)\b/i;
const STILL_BROKEN =
  /\b(?:still|not\s+(?:been\s+)?(?:fixed|repaired)|never\s+(?:fixed|repaired)|unresolved|has(?:\s+not|n't)\s+been\s+(?:fixed|repaired)|no\s+one\s+(?:came|has\s+come))\b/i;

/** A repair request the person says they made (date, whether in writing, whether still unfixed). */
export function findStatedRepairRequest(documents: Array<{ name: string; rawText: string }>): StatedRepairRequest | undefined {
  for (const st of statementsOf(documents)) {
    REPAIR_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = REPAIR_RE.exec(st.text)) !== null) {
      if (negated(st.text, m.index)) continue;
      if (st.firstPerson && m[2] && !/^(?:i|we)$/i.test(m[1] ?? '')) continue;
      const when = parseDate(m[3] ?? m[4]);
      if (!when) continue;
      const sentence = m[0];
      // The landlord asking to enter or schedule repairs is not the person requesting one
      if (/\b(?:access|enter|entry|inspect|inspection|schedul\w*|to\s+make\s+(?:the\s+)?repairs)\b/i.test(sentence)) continue;
      return {
        dateIso: toIsoDate(when),
        inWriting: WRITTEN.test(sentence),
        stillBroken: STILL_BROKEN.test(st.firstPerson ? st.text : st.text.slice(0, 600)),
        source: { docName: st.docName, line: lineAt(st.text, m.index) },
      };
    }
  }
  return undefined;
}

export interface StatedUnpaidWork {
  hours: number;
  source: SourceRef;
}

const UNPAID_RE =
  /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)\b[^.\n]{0,30}?\b(?:unpaid|off[-\s]the[-\s]clock|not\s+paid|without\s+pay)\b|\b(?:unpaid|off[-\s]the[-\s]clock)\b[^.\n]{0,60}?\(?(?:approx\.?|approximately|about)?\s*(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)\s+unpaid/gi;
const NOT_WORK = /\b(?:break|breaks|meal|lunch|policy|leave|vacation|holiday|pto|sick)\b/i;

/** Off-the-clock work the person reports. Employer policy text (unpaid meal breaks) never counts. */
export function findStatedUnpaidWork(documents: Array<{ name: string; rawText: string }>): StatedUnpaidWork | undefined {
  for (const st of statementsOf(documents)) {
    UNPAID_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = UNPAID_RE.exec(st.text)) !== null) {
      const line = lineAt(st.text, m.index);
      if (NOT_WORK.test(line)) continue;
      const hours = Number(m[2] ?? m[1]);
      if (!(hours > 0) || hours > 200) continue;
      return { hours, source: { docName: st.docName, line } };
    }
  }
  return undefined;
}
