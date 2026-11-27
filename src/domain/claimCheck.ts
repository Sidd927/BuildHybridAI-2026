/**
 * Figure check — treats every letter (especially AI-drafted ones) as untrusted.
 *
 * Extracts every dollar amount, hour count, percentage, and date from a letter and
 * checks that each one also appears in the person's own documents or in a locally
 * verified calculation. Anything the model invented is surfaced before the letter is
 * printed or sent.
 */
import type { LetterFigure, LetterFigureCheck } from './types';
import { parseFlexibleDate } from './mathVerifier';

const MONEY = /\$\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?/g;
const HOURS = /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)\b/gi;
const PERCENT = /(\d+(?:\.\d+)?)\s?%/g;
const LONG_DATE =
  /\b(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+\d{1,2},?\s+\d{4}\b/gi;
const SLASH_DATE = /\b\d{1,2}\/\d{1,2}\/\d{4}\b/g;
const ISO_DATE = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
const PLACEHOLDER = /\[[A-Z]+_\d+\]/g;

function moneyKey(whole: string, cents?: string): string {
  const n = Number(whole.replace(/,/g, '')) + (cents ? Number(cents.padEnd(2, '0')) / 100 : 0);
  return n.toFixed(2);
}

function numKey(raw: string): string {
  return String(Number(raw));
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function extractFigures(text: string): Array<Omit<LetterFigure, 'verified'>> {
  const out: Array<Omit<LetterFigure, 'verified'>> = [];
  for (const m of text.matchAll(MONEY)) {
    out.push({ text: m[0], kind: 'money', normalized: moneyKey(m[1], m[2]) });
  }
  for (const m of text.matchAll(HOURS)) {
    out.push({ text: m[0], kind: 'hours', normalized: numKey(m[1]) });
  }
  for (const m of text.matchAll(PERCENT)) {
    out.push({ text: m[0], kind: 'percent', normalized: numKey(m[1]) });
  }
  for (const m of text.matchAll(LONG_DATE)) {
    const d = parseFlexibleDate(m[0].replace('.', ''));
    if (d) out.push({ text: m[0], kind: 'date', normalized: dateKey(d) });
  }
  for (const m of text.matchAll(SLASH_DATE)) {
    const d = parseFlexibleDate(m[0]);
    if (d) out.push({ text: m[0], kind: 'date', normalized: dateKey(d) });
  }
  for (const m of text.matchAll(ISO_DATE)) {
    out.push({ text: m[0], kind: 'date', normalized: `${m[1]}-${m[2]}-${m[3]}` });
  }
  return out;
}

/** Bare decimal numbers in evidence (e.g. "Regular $14.25 46.50 $662.63") count as hours/amount evidence. */
function extractBareNumbers(text: string): Set<string> {
  const set = new Set<string>();
  for (const m of text.matchAll(/(?<![\d.])(\d+(?:\.\d+)?)(?![\d.])/g)) set.add(numKey(m[1]));
  return set;
}

export function checkLetterFigures(
  letter: string,
  evidenceTexts: string[],
  options: { knownPlaceholders?: string[]; trustedDates?: string[] } = {}
): LetterFigureCheck {
  const evidence = evidenceTexts.join('\n');
  const evidenceFigures = extractFigures(evidence);
  const byKind = new Map<string, Set<string>>();
  for (const f of evidenceFigures) {
    if (!byKind.has(f.kind)) byKind.set(f.kind, new Set());
    byKind.get(f.kind)!.add(f.normalized);
  }
  const bare = extractBareNumbers(evidence);
  const trustedDates = new Set(options.trustedDates ?? []);

  const seen = new Set<string>();
  const figures: LetterFigure[] = [];
  for (const f of extractFigures(letter)) {
    const key = `${f.kind}:${f.normalized}:${f.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const kindSet = byKind.get(f.kind) ?? new Set<string>();
    let verified = kindSet.has(f.normalized);
    if (!verified && f.kind === 'money') verified = bare.has(numKey(f.normalized));
    if (!verified && (f.kind === 'hours' || f.kind === 'percent')) verified = bare.has(f.normalized);
    if (!verified && f.kind === 'date') verified = trustedDates.has(f.normalized);
    figures.push({ ...f, verified });
  }

  const known = new Set(options.knownPlaceholders ?? []);
  const unknownPlaceholders = Array.from(new Set(letter.match(PLACEHOLDER) ?? [])).filter(
    (p) => !known.has(p)
  );

  return {
    figures,
    verifiedCount: figures.filter((f) => f.verified).length,
    unknownPlaceholders,
  };
}
