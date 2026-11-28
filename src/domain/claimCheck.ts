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
// References a model can invent that would mislead an agency or landlord: links, phone numbers, legal citations
const URL_RE = /\bhttps?:\/\/[^\s<>()"'\]]+/gi;
const BARE_DOMAIN_RE =
  /(?<![@\w.\/-])(?:www\.)?(?:[a-z0-9-]+\.)+(?:gov|org|com|net|us|edu|info|io|law)\b(?:\/[^\s<>()"'\]]*)?/gi;
const PHONE_RE = /(?<![\d-])(?:\+?1[\s.-]?)?(?:\(\d{3}\)\s?|\d{3}[\s.-])\d{3}[\s.-]\d{4}(?![\d-])/g;
// Most specific first; a bare "§ 12.3" inside an already-matched citation is not counted twice
const CITATION_RES: RegExp[] = [
  /\b\d+\s+(?:U\.?\s?S\.?\s?C\.?|C\.?\s?F\.?\s?R\.?)\s*(?:§+\s*)?\d[\w.():-]*/g,
  /\b(?:Rev(?:ised)?\.?\s+Code|Gen(?:eral)?\.?\s+Stat(?:utes)?|Code\s+Ann\.?|Admin(?:istrative)?\.?\s+Code|Civ(?:il)?\.?\s+Code|Lab(?:or)?\.?\s+Code)\s*(?:Ann\.?\s*)?(?:§+\s*)?\d[\w.:()-]*/gi,
  // "Section 1923.04" (dotted), but not program names such as "Section 8"
  /\b(?:Section|Sec\.)\s+\d+(?:\.\d+)+[\w()-]*/g,
  /§+\s*\d[\w.():-]*/g,
];

function trimRef(raw: string): string {
  return raw.replace(/[.,;:)\]]+$/, '');
}

function hostOf(raw: string): string | null {
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

function citationKey(raw: string): string {
  return trimRef(raw).toLowerCase().replace(/\s+/g, ' ').replace(/\s*§+\s*/g, '§').trim();
}

function phoneKey(raw: string): string {
  return raw.replace(/\D/g, '').slice(-10);
}

function extractReferences(text: string): Array<Omit<LetterFigure, 'verified'>> {
  const out: Array<Omit<LetterFigure, 'verified'>> = [];
  const linkSpans: Array<[number, number]> = [];
  for (const m of text.matchAll(URL_RE)) {
    const t = trimRef(m[0]);
    const host = hostOf(t);
    if (host) {
      out.push({ text: t, kind: 'link', normalized: host });
      linkSpans.push([m.index ?? 0, (m.index ?? 0) + m[0].length]);
    }
  }
  for (const m of text.matchAll(BARE_DOMAIN_RE)) {
    const start = m.index ?? 0;
    if (linkSpans.some(([a, b]) => start >= a && start < b)) continue;
    const t = trimRef(m[0]);
    const host = hostOf(t);
    if (host) out.push({ text: t, kind: 'link', normalized: host });
  }
  for (const m of text.matchAll(PHONE_RE)) {
    out.push({ text: m[0].trim(), kind: 'phone', normalized: phoneKey(m[0]) });
  }
  const citationSpans: Array<[number, number]> = [];
  for (const re of CITATION_RES) {
    for (const m of text.matchAll(re)) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (citationSpans.some(([a, b]) => start < b && end > a)) continue;
      citationSpans.push([start, end]);
      out.push({ text: trimRef(m[0]), kind: 'citation', normalized: citationKey(m[0]) });
    }
  }
  return out;
}

/** A link is trusted if its host (or a parent domain) appears in the evidence or the grounding sources. */
function hostTrusted(host: string, trusted: Set<string>): boolean {
  const parts = host.split('.');
  for (let i = 0; i < parts.length - 1; i += 1) {
    if (trusted.has(parts.slice(i).join('.'))) return true;
  }
  return false;
}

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
  options: {
    knownPlaceholders?: string[];
    trustedDates?: string[];
    /** Hosts of web sources Google Search grounding actually returned for this case. */
    trustedHosts?: string[];
  } = {}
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

  // References: verified only if the exact link host, phone number, or citation is in the evidence
  // (or, for links, among the grounding sources). Anything else is treated as possibly invented.
  const evidenceRefs = extractReferences(evidence);
  const trustedHostSet = new Set<string>(
    [...(options.trustedHosts ?? []), ...evidenceRefs.filter((r) => r.kind === 'link').map((r) => r.normalized)]
      .map((h) => h.toLowerCase().replace(/^www\./, ''))
  );
  const evidencePhones = new Set(evidenceRefs.filter((r) => r.kind === 'phone').map((r) => r.normalized));
  const evidenceCitations = new Set(evidenceRefs.filter((r) => r.kind === 'citation').map((r) => r.normalized));

  const seen = new Set<string>();
  const figures: LetterFigure[] = [];
  for (const f of extractReferences(letter)) {
    const key = `${f.kind}:${f.normalized}:${f.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const verified =
      f.kind === 'link'
        ? hostTrusted(f.normalized, trustedHostSet)
        : f.kind === 'phone'
          ? evidencePhones.has(f.normalized)
          : evidenceCitations.has(f.normalized);
    figures.push({ ...f, verified });
  }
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
