/**
 * Structured, source-linked extraction of pay stubs and activity letters.
 *
 * Real pay stubs vary: "rate hours amount YTD" columns, "46.50 @ $14.25 = $662.63",
 * gross lines with year-to-date totals, OCR errors (O for 0), PDF text with no line
 * breaks. Instead of one regex per layout, this module:
 *   1. classifies a document as a pay stub only with several independent signals
 *      (a letter that merely says "Gross pay $5,000" is not counted);
 *   2. identifies rate / hours / amount on each earnings line by arithmetic
 *      self-consistency (rate × hours = amount), so column order and YTD columns
 *      don't matter;
 *   3. accepts a gross figure with high confidence only when it equals the sum of the
 *      earnings lines;
 *   4. records the exact source line and a confidence level for every figure, plus
 *      plain-language reasons whenever confidence is reduced.
 * Callers must never turn a medium/low-confidence figure into a confident conclusion
 * without the person confirming it.
 */
import { normalizeForPrivacy } from './textNormalize';
import { DATE_TOKEN_SOURCE, daysBetweenInclusive, isoToDate, parseDate, toIsoDate } from './dates';
import type { Confidence, SourceRef } from './types';

export type { Confidence, SourceRef };

export interface EarningsLine {
  /** premium: an overtime *premium* line (the extra half-time only; the hours are already in regular). */
  kind: 'regular' | 'overtime' | 'doubletime' | 'premium' | 'other';
  label: string;
  rate?: number;
  hours?: number;
  amount: number;
  /** true: rate × hours = amount; false: they disagree; null: rate and hours not identified */
  arithmeticOk: boolean | null;
  /** Whether we know which number is the rate and which is the hours. */
  rateHoursOrderKnown: boolean;
  /** How the order was decided when the line itself didn't say ('total_hours' or 'overtime_rate'). */
  orderInferredFrom?: 'total_hours' | 'overtime_rate';
  source: SourceRef;
}

export interface PayStub {
  docIndex: number;
  docName: string;
  period?: { startIso: string; endIso: string; source: SourceRef };
  periodEndOnlyIso?: string;
  payDateIso?: string;
  lines: EarningsLine[];
  gross?: { amount: number; source: SourceRef; corroborated: boolean };
  net?: { amount: number; source: SourceRef };
  /** Hours worked: regular + overtime + double-time lines (premium, shift-differential and leave lines
   * repeat hours already counted or are not work, so they are left out). */
  hours?: number;
  /** Hours on lines that were not counted as work (leave, premium, differential), with their labels. */
  nonWorkHours?: { hours: number; labels: string[] };
  frequency?: 'weekly' | 'biweekly' | 'semimonthly' | 'monthly' | 'other';
  ocrRepaired: boolean;
  confidence: Confidence;
  issues: string[];
  fingerprint: string;
}

const DATE_RE = new RegExp(`(${DATE_TOKEN_SOURCE})`, 'gi');
const DATE_ONE = `(${DATE_TOKEN_SOURCE})`;

const LABEL_SPLIT =
  /(?=\b(?:Regular|Overtime|Double\s*time|Holiday|Vacation|Bonus|Gross\s+(?:pay|earnings|wages)|Total\s+gross|Net\s+pay|Pay\s+period|Period\s+(?:begin|beginning|start|ending|end)|Pay\s+date|Check\s+date|Deductions|Federal|Social\s+Security|Medicare|State\s+tax|Employee\b|Earnings\s+statement)\b)/gi;

const KIND_PATTERNS: Array<{ kind: EarningsLine['kind']; re: RegExp }> = [
  { kind: 'premium', re: /^(?:(?:ot|o\/t|overtime)\s*-?\s*prem(?:ium)?\b|prem(?:ium)?\s*(?:ot|overtime|pay)?\b|half\s*-?\s*time\b)/i },
  { kind: 'doubletime', re: /^(?:double\s*-?\s*time|dbl\s*time|dt\b|ot\s*2(?:\.0)?\s*x?\b)/i },
  { kind: 'overtime', re: /^(?:over\s*-?\s*time|o\/t\b|ot\b)/i },
  { kind: 'regular', re: /^(?:regular|reg\b|reg\.|hourly|base\s*(?:pay|wages|rate)|straight\s*time|wages\b|salary)/i },
  {
    kind: 'other',
    re: /^(?:holiday|vacation|pto\b|sick|bonus|commission|tips?\b|shift\s*diff(?:erential)?|retro(?:active)?|training|call\s*-?\s*in)/i,
  },
];

const GROSS_LABEL =
  /^(?:current\s+)?(?:total\s+)?gross(?:\s+(?:pay|earnings|wages|amount|income))?\b|^total\s+(?:earnings|wages)\b|^earnings\s+total\b/i;
const NET_LABEL = /^net\s*(?:pay|amount|check|earnings)?\b/i;
const STUB_HEADER =
  /earnings\s+statement|pay\s*stub|paystub|pay\s+statement|payroll|direct\s+deposit\s+advice|statement\s+of\s+earnings|pay\s+slip|payslip/i;

/** Repairs common OCR confusions inside numeric tokens only (O→0, o→0, I/l→1). */
export function repairOcrDigits(text: string): { text: string; repaired: boolean } {
  let repaired = false;
  const out = text.replace(/(?<![A-Za-z])\$?[0-9OoIl][0-9OoIl.,/]*[0-9OoIl](?![A-Za-z])/g, (tok) => {
    const digits = (tok.match(/\d/g) ?? []).length;
    if (digits < 2 || !/[OoIl]/.test(tok)) return tok;
    // Only treat as numeric when it has numeric formatting (decimal, comma, slash) or mostly digits
    if (!/[.,/]/.test(tok) && digits < tok.replace('$', '').length - 1) return tok;
    repaired = true;
    return tok.replace(/[Oo]/g, '0').replace(/[Il]/g, '1');
  });
  return { text: out, repaired };
}

function prepareText(raw: string): { lines: string[]; repaired: boolean } {
  const normalized = normalizeForPrivacy(raw).replace(/\r\n?/g, '\n');
  const { text, repaired } = repairOcrDigits(normalized);
  const lines: string[] = [];
  for (const line of text.split('\n')) {
    // PDF text often arrives without line breaks; split long lines before known labels
    const parts = line.length > 140 ? line.split(LABEL_SPLIT) : [line];
    for (const p of parts) {
      const t = p.replace(/^[\s|•·*>-]+/, '').replace(/\s+/g, ' ').trim();
      if (t) lines.push(t);
    }
  }
  return { lines, repaired };
}

interface NumTok {
  value: number;
  hasDollar: boolean;
  decimals: number;
  index: number;
}

function numbersIn(line: string): NumTok[] {
  // Blank out dates and percentages so their digits aren't read as amounts
  const cleaned = line.replace(DATE_RE, (m) => ' '.repeat(m.length)).replace(/\d+(?:\.\d+)?\s?%/g, (m) => ' '.repeat(m.length));
  const out: NumTok[] = [];
  const re = /(?<![A-Za-z\d.])(\$\s?)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?![\d])(?!\s?[xX]\b)(?![A-Za-z])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned)) !== null) {
    const value = Number(m[2].replace(/,/g, '') + (m[3] ?? ''));
    if (!Number.isFinite(value)) continue;
    out.push({ value, hasDollar: Boolean(m[1]), decimals: m[3] ? m[3].length - 1 : 0, index: m.index });
  }
  return out;
}

function near(a: number, b: number): boolean {
  return Math.abs(a - b) <= 0.02 + 0.0005 * Math.abs(b);
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function detectHeaderOrder(lines: string[]): 'rate_first' | 'hours_first' | null {
  for (const l of lines) {
    const lower = l.toLowerCase();
    const r = lower.search(/\brate\b/);
    const h = lower.search(/\b(?:hours|hrs|units|qty)\b/);
    if (r !== -1 && h !== -1) return r < h ? 'rate_first' : 'hours_first';
  }
  return null;
}

function parseEarningsLine(
  line: string,
  kind: EarningsLine['kind'],
  headerOrder: 'rate_first' | 'hours_first' | null,
  docName: string
): EarningsLine | null {
  const labelMatch = /^[A-Za-z][A-Za-z ./-]*?(?=\s*[$\d@(]|$)/.exec(line);
  const label = (labelMatch?.[0] ?? kind).trim();
  const toks = numbersIn(line);
  if (toks.length === 0) return null;

  // Find rate × hours = amount, preferring the earliest amount (current period before YTD)
  for (let k = 0; k < toks.length; k += 1) {
    for (let i = 0; i < k; i += 1) {
      for (let j = i + 1; j < k; j += 1) {
        const a = toks[i];
        const b = toks[j];
        const c = toks[k];
        if (a.value <= 0 || b.value <= 0 || c.value <= 0) continue;
        if (!near(round2(a.value * b.value), c.value)) continue;
        let rate = a;
        let hours = b;
        let known = false;
        const between = line.slice(a.index, b.index);
        if (between.includes('@')) {
          hours = a;
          rate = b;
          known = true;
        } else if (a.hasDollar !== b.hasDollar) {
          rate = a.hasDollar ? a : b;
          hours = a.hasDollar ? b : a;
          known = true;
        } else if (headerOrder) {
          rate = headerOrder === 'rate_first' ? a : b;
          hours = headerOrder === 'rate_first' ? b : a;
          known = true;
        }
        if (rate.value > 1000 || hours.value > 400) {
          [rate, hours] = [hours, rate];
        }
        return {
          kind,
          label,
          rate: rate.value,
          hours: hours.value,
          amount: c.value,
          arithmeticOk: true,
          rateHoursOrderKnown: known,
          source: { docName, line },
        };
      }
    }
  }

  // No consistent triple. Use the first money-looking amount; record whether three numbers disagree.
  const money = toks.filter((t) => t.hasDollar || t.decimals === 2);
  const amountTok = money.length > 0 ? money[money.length >= 3 ? 2 : 0] : toks[toks.length - 1];
  const threeNumbers = toks.length >= 3;
  return {
    kind,
    label,
    amount: amountTok.value,
    rate: threeNumbers ? toks[0].value : undefined,
    hours: threeNumbers ? toks[1].value : undefined,
    arithmeticOk: threeNumbers ? false : null,
    rateHoursOrderKnown: false,
    source: { docName, line },
  };
}

function findLine(lines: string[], re: RegExp): string | undefined {
  return lines.find((l) => re.test(l));
}

function frequencyFor(days: number): PayStub['frequency'] {
  if (days >= 6 && days <= 7) return 'weekly';
  if (days >= 13 && days <= 14) return 'biweekly';
  if (days >= 15 && days <= 16) return 'semimonthly';
  if (days >= 28 && days <= 31) return 'monthly';
  return 'other';
}

const WORK_KINDS = new Set<EarningsLine['kind']>(['regular', 'overtime', 'doubletime']);

function swapRateHours(l: EarningsLine): void {
  const r = l.rate;
  l.rate = l.hours;
  l.hours = r;
}

/**
 * Columns on a pay stub are in the same order on every line, so when individual lines can't say which
 * number is the rate and which the hours, decide for all of them together:
 *  1. Total hours: if a total-hours figure (on the gross line or a "Total hours" line) matches the
 *     summed hours in exactly one reading, that reading is right.
 *  2. Overtime rate: overtime is never paid at less than the straight-time rate on a real stub, so if
 *     exactly one reading has the overtime rate at or above the regular rate, use it. This picks the
 *     column order only; it does not presume overtime was paid correctly (1.0× still reads as underpaid).
 * Otherwise the order stays unknown and any conclusion that depends on it asks the person to confirm.
 */
function resolveRateHoursOrder(earnings: EarningsLine[], totalLines: Array<string | undefined>): void {
  const unknown = earnings.filter(
    (l) => !l.rateHoursOrderKnown && l.arithmeticOk && l.rate !== undefined && l.hours !== undefined && l.rate !== l.hours
  );
  if (unknown.length === 0) return;
  const reading = (swap: boolean) =>
    earnings.map((l) => (swap && unknown.includes(l) ? { ...l, rate: l.hours, hours: l.rate } : l));
  const sumWork = (ls: EarningsLine[]) => round2(ls.filter((l) => WORK_KINDS.has(l.kind)).reduce((n, l) => n + (l.hours ?? 0), 0));
  const apply = (swap: boolean, how: EarningsLine['orderInferredFrom']) => {
    for (const l of unknown) {
      if (swap) swapRateHours(l);
      if (how === 'total_hours') l.rateHoursOrderKnown = true;
      l.orderInferredFrom = how;
    }
  };

  const totals = totalLines
    .filter((l): l is string => Boolean(l))
    .flatMap((l) => numbersIn(l).filter((t) => !t.hasDollar && t.value > 0 && t.value <= 400).map((t) => t.value));
  if (totals.length > 0) {
    const asIs = totals.some((t) => near(t, sumWork(reading(false))));
    const swapped = totals.some((t) => near(t, sumWork(reading(true))));
    if (asIs !== swapped) {
      apply(swapped, 'total_hours');
      return;
    }
  }

  const ratio = (ls: EarningsLine[]) => {
    const reg = ls.find((l) => l.kind === 'regular' && l.rate);
    const ot = ls.find((l) => (l.kind === 'overtime' || l.kind === 'doubletime') && l.rate);
    return reg && ot ? ot.rate! / reg.rate! : undefined;
  };
  const rAsIs = ratio(reading(false));
  const rSwapped = ratio(reading(true));
  if (rAsIs !== undefined && rSwapped !== undefined) {
    const okAsIs = rAsIs >= 0.99;
    const okSwapped = rSwapped >= 0.99;
    if (okAsIs !== okSwapped) apply(okSwapped, 'overtime_rate');
  }
}

export function extractPayStub(
  rawText: string,
  docName: string,
  docIndex: number,
  textSource?: string
): PayStub | null {
  const { lines, repaired } = prepareText(rawText);
  const joined = lines.join('\n');
  const headerOrder = detectHeaderOrder(lines);

  const earnings: EarningsLine[] = [];
  for (const line of lines) {
    if (GROSS_LABEL.test(line) || NET_LABEL.test(line) || /\bytd\b.*\bonly\b/i.test(line)) continue;
    const kind = KIND_PATTERNS.find((p) => p.re.test(line))?.kind;
    if (!kind) continue;
    const parsed = parseEarningsLine(line, kind, headerOrder, docName);
    if (parsed) earnings.push(parsed);
  }

  const grossLine = lines.find((l) => GROSS_LABEL.test(l) && numbersIn(l).length > 0);
  const netLine = lines.find((l) => NET_LABEL.test(l) && numbersIn(l).length > 0);
  const totalHoursLineEarly = findLine(lines, /^total\s+hours\b/i);
  resolveRateHoursOrder(earnings, [grossLine, totalHoursLineEarly]);

  // Period and pay date
  const periodRange = new RegExp(
    `(?:pay\\s*period|period(?:\\s*covered)?|work\\s*period|pay\\s*cycle|period\\s*dates?)\\s*(?:dates?)?\\s*[:|]?\\s*${DATE_ONE}\\s*(?:-|–|—|to|through|thru)\\s*${DATE_ONE}`,
    'i'
  ).exec(joined);
  const periodSplit = new RegExp(
    `period\\s*(?:beginning|begin|start(?:ing)?)(?:\\s*date)?\\s*[:|]?\\s*${DATE_ONE}[\\s\\S]{0,80}?(?:period\\s*)?(?:ending|end)(?:\\s*date)?\\s*[:|]?\\s*${DATE_ONE}`,
    'i'
  ).exec(joined);
  const periodEnd = new RegExp(
    `(?:period\\s*(?:ending|end)|week\\s*ending|pay\\s*period\\s*end(?:ing)?)(?:\\s*date)?\\s*[:|]?\\s*${DATE_ONE}`,
    'i'
  ).exec(joined);
  const payDateMatch = new RegExp(`(?:pay|check|payment|deposit|advice)\\s*date\\s*[:|]?\\s*${DATE_ONE}`, 'i').exec(joined);

  const signals = [
    STUB_HEADER.test(joined),
    Boolean(grossLine),
    Boolean(netLine),
    Boolean(periodRange || periodSplit || periodEnd),
    Boolean(payDateMatch),
    earnings.length > 0,
    /\b(?:federal|fica|social\s+security|medicare)\b.*\d/i.test(joined),
  ].filter(Boolean).length;
  // Three independent pay-stub features, or two when one is a gross-pay line (e.g. typed notes).
  // A letter that only says "Gross pay $5,000" is never treated as a pay stub.
  const isStub =
    (signals >= 3 && (Boolean(grossLine) || earnings.length > 0)) || (signals >= 2 && Boolean(grossLine));
  if (!isStub) return null;

  const issues: string[] = [];
  const aiTranscribed = textSource === 'ai_transcription';
  if (aiTranscribed) {
    issues.push('These numbers were read from a photo by Gemini Nano on this device — compare them with the photo.');
  }
  const fewSignals = signals < 3;
  if (fewSignals) {
    issues.push('This document has only a few pay-stub features (it may be typed notes), so please confirm the amount.');
  }
  if (repaired) issues.push('Some characters looked like scanning errors (for example the letter O instead of 0) and were corrected.');

  let period: PayStub['period'];
  const pm = periodRange ?? periodSplit;
  if (pm) {
    const s = parseDate(pm[1]);
    const e = parseDate(pm[2]);
    if (s && e && s.getTime() <= e.getTime()) {
      const srcLine = lines.find((l) => l.includes(pm[1].trim()) || l.includes(pm[2].trim())) ?? pm[0];
      period = { startIso: toIsoDate(s), endIso: toIsoDate(e), source: { docName, line: srcLine } };
    } else {
      issues.push('The pay period dates could not be read reliably.');
    }
  }
  const periodEndOnlyIso = !period && periodEnd ? (parseDate(periodEnd[1]) ? toIsoDate(parseDate(periodEnd[1])!) : undefined) : undefined;
  const payDate = payDateMatch ? parseDate(payDateMatch[1]) : null;
  const payDateIso = payDate ? toIsoDate(payDate) : undefined;
  if (!period && !payDateIso && !periodEndOnlyIso) issues.push('No pay period or pay date was found, so we cannot tell which month this pay belongs to.');

  // Gross pay
  const lineSum = round2(earnings.reduce((n, l) => n + l.amount, 0));
  const lineHours = round2(earnings.reduce((n, l) => n + (l.hours ?? 0), 0));
  const workLines = earnings.filter((l) => WORK_KINDS.has(l.kind));
  const workHours = round2(workLines.reduce((n, l) => n + (l.hours ?? 0), 0));
  const nonWork = earnings.filter((l) => !WORK_KINDS.has(l.kind) && (l.hours ?? 0) > 0);
  let gross: PayStub['gross'];
  let grossLineHours: number | undefined;
  if (grossLine) {
    const toks = numbersIn(grossLine);
    // A bare number equal to the total hours on the gross line is hours, not money
    const hoursTok = toks.find(
      (t) => !t.hasDollar && ((lineHours > 0 && near(t.value, lineHours)) || (workHours > 0 && near(t.value, workHours)))
    );
    const candidates = toks.filter((t) => t !== hoursTok && t.value > 0);
    if (!hoursTok && candidates.length >= 2 && !candidates[0].hasDollar && candidates[1].hasDollar && candidates[0].value <= 400) {
      grossLineHours = candidates[0].value;
      candidates.shift();
    } else if (hoursTok) {
      grossLineHours = hoursTok.value;
    }
    const matching = earnings.length > 0 ? candidates.find((t) => near(t.value, lineSum)) : undefined;
    if (matching) {
      gross = { amount: matching.value, source: { docName, line: grossLine }, corroborated: true };
    } else if (candidates.length > 0) {
      const firstTwo = candidates.slice(0, 2).map((t) => t.value);
      const amount = Math.min(...firstTwo);
      gross = { amount, source: { docName, line: grossLine }, corroborated: false };
      if (candidates.length >= 2) {
        issues.push(
          `The gross pay line has more than one amount; we used $${amount.toFixed(2)} as this period (the larger one looks like year-to-date).`
        );
      }
      if (earnings.length > 0) {
        issues.push(`Gross pay ($${amount.toFixed(2)}) does not equal the sum of the earnings lines ($${lineSum.toFixed(2)}).`);
      } else {
        issues.push('Only a gross total was found — there were no earnings lines to check it against.');
      }
    }
  } else if (earnings.length > 0) {
    gross = { amount: lineSum, source: earnings[0].source, corroborated: false };
    issues.push('No “gross pay” line was found; we added up the earnings lines instead.');
  }

  let net: PayStub['net'];
  if (netLine) {
    const toks = numbersIn(netLine).filter((t) => t.value > 0);
    if (toks.length > 0) net = { amount: toks[0].value, source: { docName, line: netLine } };
  }

  let confidence: Confidence = 'high';
  if (!gross || gross.amount <= 0) {
    confidence = 'low';
    issues.push('We could not find this pay stub’s gross pay.');
  } else if (net && net.amount > gross.amount + 0.01) {
    confidence = 'low';
    issues.push('Net pay is larger than gross pay, so the amounts may have been read in the wrong order.');
  } else if (
    aiTranscribed ||
    fewSignals ||
    repaired ||
    !gross.corroborated ||
    (!period && !payDateIso) ||
    earnings.some((l) => l.arithmeticOk === false)
  ) {
    confidence = 'medium';
  }
  if (earnings.some((l) => l.arithmeticOk === false)) {
    issues.push('At least one earnings line’s rate × hours does not equal its amount.');
  }

  // Work hours only. With no work lines, a total on the gross line is used only when nothing else
  // (leave, premium, differential) could be inside it.
  const hours = workHours > 0 ? workHours : nonWork.length === 0 ? grossLineHours : undefined;
  const totalHoursLine = !hours ? findLine(lines, /^total\s+hours\b/i) : undefined;
  const totalHours = totalHoursLine ? numbersIn(totalHoursLine)[0]?.value : undefined;

  const fingerprint = [
    period?.startIso ?? payDateIso ?? periodEndOnlyIso ?? '?',
    period?.endIso ?? '?',
    gross ? gross.amount.toFixed(2) : '?',
    earnings.map((l) => l.amount.toFixed(2)).join('+'),
  ].join('|');

  return {
    docIndex,
    docName,
    period,
    periodEndOnlyIso,
    payDateIso,
    lines: earnings,
    gross,
    net,
    hours: hours ?? (nonWork.length === 0 ? totalHours : undefined),
    nonWorkHours:
      nonWork.length > 0
        ? { hours: round2(nonWork.reduce((n, l) => n + (l.hours ?? 0), 0)), labels: nonWork.map((l) => l.label) }
        : undefined,
    frequency: period ? frequencyFor(daysBetweenInclusive(period.startIso, period.endIso)) : undefined,
    ocrRepaired: repaired,
    confidence,
    issues,
    fingerprint,
  };
}

// ---------------------------------------------------------------------------
// Benefits evidence: requirement, verification month, pay, activities
// ---------------------------------------------------------------------------

export interface MonthRef {
  year: number;
  monthIndex: number;
  label: string;
}

export interface ActivityEvidence {
  docName: string;
  hours: number;
  confidence: Confidence;
  source: SourceRef;
  issues: string[];
}

export interface CountedPay {
  stub: PayStub;
  amount: number;
  confidence: Confidence;
  reason: string;
  /** Stable key used for user confirmation of this figure. */
  key: string;
}

export interface BenefitsEvidence {
  month?: MonthRef;
  requiredHours?: { value: number; source?: SourceRef; fromFederalDefault: boolean };
  requiredIncome?: { value: number; source?: SourceRef; fromFederalDefault: boolean };
  stubs: PayStub[];
  counted: CountedPay[];
  excluded: Array<{ stub: PayStub; reason: string }>;
  ignoredPayFigures: SourceRef[];
  activities: ActivityEvidence[];
  conflicts: string[];
  coverage?: { daysCovered: number; daysInMonth: number };
}

/** Federal community engagement thresholds (CMS interim final rule, 2026): 80 hours or 80 × $7.25. */
export const FEDERAL_MONTHLY_HOURS = 80;
export const FEDERAL_MONTHLY_INCOME = 580;

const MONTH_YEAR_RE =
  /(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})/i;

export function findVerificationMonth(text: string): MonthRef | undefined {
  const m =
    /(?:for\s+the\s+month\s+of|activities\s+for|proof\s+of\s+(?:your\s+)?(?:hours|income|activities)[^.\n]{0,40}?\bfor|verify[^.\n]{0,60}?\bfor|during|for)\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})/i.exec(
      text
    );
  if (!m) return undefined;
  const monthIndex = [
    'january', 'february', 'march', 'april', 'may', 'june',
    'july', 'august', 'september', 'october', 'november', 'december',
  ].indexOf(m[1].toLowerCase());
  return { year: Number(m[2]), monthIndex, label: `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${m[2]}` };
}

function monthBounds(month: MonthRef): { startIso: string; endIso: string; days: number } {
  const start = new Date(month.year, month.monthIndex, 1);
  const end = new Date(month.year, month.monthIndex + 1, 0);
  return { startIso: toIsoDate(start), endIso: toIsoDate(end), days: end.getDate() };
}

function inMonth(iso: string, month: MonthRef): boolean {
  const d = isoToDate(iso);
  return d.getFullYear() === month.year && d.getMonth() === month.monthIndex;
}

function lineContaining(text: string, needle: string, docName: string): SourceRef {
  const line = text.split('\n').find((l) => l.includes(needle)) ?? needle;
  return { docName, line: line.trim() };
}

function extractActivity(
  rawText: string,
  docName: string,
  month?: MonthRef,
  textSource?: string
): ActivityEvidence | null {
  const text = normalizeForPrivacy(rawText);
  if (!/volunteer|community\s+service|work\s+program|job\s+training|service\s+hours|hours\s+of\s+service|pantry/i.test(`${docName}\n${text}`)) {
    return null;
  }
  const issues: string[] = [];
  if (textSource === 'ai_transcription') {
    issues.push('These hours were read from a photo by Gemini Nano on this device — compare them with the photo.');
  }
  const entryRe = new RegExp(`${DATE_ONE}\\s*[:\\-–—,]?\\s*(\\d+(?:\\.\\d+)?)\\s*(?:hours?|hrs?)\\b`, 'gi');
  let inMonthSum = 0;
  let allSum = 0;
  let outside = 0;
  let firstEntryLine: string | undefined;
  let m: RegExpExecArray | null;
  while ((m = entryRe.exec(text)) !== null) {
    const d = parseDate(m[1]);
    const h = Number(m[2]);
    if (!d || !Number.isFinite(h)) continue;
    allSum += h;
    firstEntryLine ??= m[0];
    if (!month || inMonth(toIsoDate(d), month)) inMonthSum += h;
    else outside += h;
  }
  const totalMatch = /\btotal\b[^\n\d]{0,24}(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)?/i.exec(text);
  const stated = totalMatch ? Number(totalMatch[1]) : undefined;

  if (allSum > 0) {
    if (outside > 0) issues.push(`${outside} listed hour(s) fall outside ${month?.label ?? 'the month'} and were not counted.`);
    if (stated !== undefined && !near(stated, allSum)) {
      issues.push(`The letter’s total (${stated} hours) doesn’t match the dates it lists (${round2(allSum)} hours); we used the listed dates.`);
    }
    return {
      docName,
      hours: round2(inMonthSum),
      confidence: issues.length > 0 ? 'medium' : 'high',
      source: lineContaining(text, totalMatch?.[0] ?? firstEntryLine ?? '', docName),
      issues,
    };
  }
  if (stated !== undefined) {
    const mentionsMonth = month ? text.toLowerCase().includes(month.label.split(' ')[0].toLowerCase()) : false;
    if (!mentionsMonth) issues.push(`The letter doesn’t say these hours are from ${month?.label ?? 'the month in question'}.`);
    return {
      docName,
      hours: stated,
      confidence: mentionsMonth && issues.length === 0 ? 'high' : 'medium',
      source: lineContaining(text, totalMatch![0], docName),
      issues,
    };
  }
  return null;
}

export function extractBenefitsEvidence(
  documents: Array<{ name: string; rawText: string; textSource?: string }>
): BenefitsEvidence {
  const allText = documents.map((d) => normalizeForPrivacy(d.rawText)).join('\n\n');
  const month = findVerificationMonth(allText);

  // Requirement thresholds — from the notice when stated, otherwise the federal default
  const hoursRe =
    /(?:at\s+least|minimum\s+of|minimum|a\s+total\s+of)\s+(\d{2,3})\s+hours?\s+(?:per|a|each|every)\s+month|(\d{2,3})\s+hours?\s+(?:per|a|each|every)\s+month/i;
  const incomeRe =
    /(?:income|earn(?:ings|s)?|wages)[^.\n$]{0,40}?(?:at\s+least|minimum(?:\s+of)?|no\s+less\s+than)\s+\$\s?([\d,]+(?:\.\d{2})?)|(?:income|earn(?:ings|s)?)[^.\n$]{0,40}?\$\s?([\d,]+(?:\.\d{2})?)\s*(?:per|a|each|every)\s+month|\$\s?([\d,]+(?:\.\d{2})?)\s*(?:per|a|each)\s+month\s+(?:in\s+)?(?:income|earnings)/i;
  const isWorkRequirement = /community\s+engagement|work\s+requirement|80\s+hours/i.test(allText);
  let requiredHours: BenefitsEvidence['requiredHours'];
  let requiredIncome: BenefitsEvidence['requiredIncome'];
  const requirementDocs = new Set<number>();
  documents.forEach((doc, i) => {
    const text = normalizeForPrivacy(doc.rawText);
    const hm = hoursRe.exec(text);
    const im = incomeRe.exec(text);
    if (hm && !requiredHours) {
      requiredHours = { value: Number(hm[1] ?? hm[2]), source: lineContaining(text, hm[0], doc.name), fromFederalDefault: false };
      requirementDocs.add(i);
    }
    if (im && !requiredIncome) {
      requiredIncome = {
        value: Number((im[1] ?? im[2] ?? im[3]).replace(/,/g, '')),
        source: lineContaining(text, im[0], doc.name),
        fromFederalDefault: false,
      };
      requirementDocs.add(i);
    }
  });
  if (!requiredHours && isWorkRequirement) requiredHours = { value: FEDERAL_MONTHLY_HOURS, fromFederalDefault: true };
  if (!requiredIncome && isWorkRequirement) requiredIncome = { value: FEDERAL_MONTHLY_INCOME, fromFederalDefault: true };

  const stubs: PayStub[] = [];
  const ignoredPayFigures: SourceRef[] = [];
  const activities: ActivityEvidence[] = [];
  documents.forEach((doc, i) => {
    const stub = extractPayStub(doc.rawText, doc.name, i, doc.textSource);
    if (stub) {
      stubs.push(stub);
      return;
    }
    const normalized = normalizeForPrivacy(doc.rawText);
    const payLike = normalized.split('\n').find((l) => GROSS_LABEL.test(l.trim()) && /\d/.test(l));
    if (payLike) ignoredPayFigures.push({ docName: doc.name, line: payLike.trim() });
    // The notice itself describes hours ("80 hours per month of community service"); never count it as proof
    if (requirementDocs.has(i)) return;
    const act = extractActivity(doc.rawText, doc.name, month, doc.textSource);
    if (act) activities.push(act);
  });

  const counted: CountedPay[] = [];
  const excluded: Array<{ stub: PayStub; reason: string }> = [];
  const conflicts: string[] = [];
  const seen = new Map<string, PayStub>();

  for (const stub of stubs) {
    if (!stub.gross) {
      excluded.push({ stub, reason: 'Gross pay could not be read.' });
      continue;
    }
    const dup = seen.get(stub.fingerprint);
    if (dup && !stub.fingerprint.startsWith('?')) {
      excluded.push({ stub, reason: `Looks like the same pay stub as “${dup.docName}”, so it was counted once.` });
      continue;
    }
    seen.set(stub.fingerprint, stub);

    let confidence: Confidence = stub.confidence;
    let reason: string;
    if (month) {
      const p = stub.period;
      if (p && inMonth(p.startIso, month) && inMonth(p.endIso, month)) {
        reason = `Pay period is within ${month.label}.`;
      } else if (p && !inMonth(p.startIso, month) && !inMonth(p.endIso, month)) {
        excluded.push({ stub, reason: `This pay stub is for a different month (${p.startIso} to ${p.endIso}), not ${month.label}.` });
        continue;
      } else if (p) {
        reason = `Pay period crosses into ${month.label}; counted in full, which may overstate this month.`;
        if (confidence === 'high') confidence = 'medium';
      } else if (stub.payDateIso && inMonth(stub.payDateIso, month)) {
        reason = `Paid in ${month.label} (no pay period shown).`;
        if (confidence === 'high') confidence = 'medium';
      } else if (stub.payDateIso || stub.periodEndOnlyIso) {
        excluded.push({ stub, reason: `This pay stub is dated outside ${month.label}.` });
        continue;
      } else {
        reason = `No date found, so we can’t confirm this pay is from ${month.label}.`;
        confidence = 'low';
      }
    } else {
      reason = 'The notice’s month could not be identified, so all pay stubs were counted.';
      if (confidence === 'high') confidence = 'medium';
    }
    counted.push({ stub, amount: stub.gross.amount, confidence, reason, key: `pay:${stub.fingerprint}` });
  }

  // Overlapping periods with different amounts are a conflict, not extra income
  for (let i = 0; i < counted.length; i += 1) {
    for (let j = i + 1; j < counted.length; j += 1) {
      const a = counted[i].stub.period;
      const b = counted[j].stub.period;
      if (a && b && a.startIso <= b.endIso && b.startIso <= a.endIso) {
        conflicts.push(
          `“${counted[i].stub.docName}” and “${counted[j].stub.docName}” cover overlapping dates with different amounts.`
        );
        counted[i].confidence = 'low';
        counted[j].confidence = 'low';
        counted[i].reason += ` It overlaps “${counted[j].stub.docName}”, which shows a different amount for the same dates.`;
        counted[j].reason += ` It overlaps “${counted[i].stub.docName}”, which shows a different amount for the same dates.`;
      }
    }
  }

  let coverage: BenefitsEvidence['coverage'];
  if (month) {
    const { startIso, endIso, days } = monthBounds(month);
    let covered = 0;
    for (const c of counted) {
      const p = c.stub.period;
      if (!p) continue;
      const s = p.startIso > startIso ? p.startIso : startIso;
      const e = p.endIso < endIso ? p.endIso : endIso;
      if (s <= e) covered += daysBetweenInclusive(s, e);
    }
    coverage = { daysCovered: Math.min(covered, days), daysInMonth: days };
  }

  return {
    month,
    requiredHours,
    requiredIncome,
    stubs,
    counted,
    excluded,
    ignoredPayFigures,
    activities,
    conflicts,
    coverage,
  };
}

export { MONTH_YEAR_RE };
