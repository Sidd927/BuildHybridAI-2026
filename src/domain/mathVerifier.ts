/**
 * Deterministic checks shown in "Show the math" and sent (scrubbed) to cloud research:
 * deadlines, pay-line arithmetic, overtime multiplier, monthly hours/income thresholds,
 * and lease late-fee ratio. Pay figures come from the source-linked extraction layer
 * (payExtraction.ts), so every finding carries a confidence and the line it came from.
 */
import type { CaseTrack, Confidence, DeadlineFinding, MathFinding } from './types';
import { DATE_TOKEN_SOURCE, MONTH_NAMES, isoToDate, parseDate, toIsoDate } from './dates';
import { extractBenefitsEvidence, extractPayStub } from './payExtraction';
import { normalizeForPrivacy } from './textNormalize';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Kept for compatibility; see dates.ts for supported formats. */
export function parseFlexibleDate(raw: string): Date | null {
  return parseDate(raw);
}

function minConfidence(values: Confidence[]): Confidence {
  if (values.includes('low')) return 'low';
  if (values.includes('medium')) return 'medium';
  return 'high';
}

function urgencyFor(days: number): DeadlineFinding['urgency'] {
  return days < 0 ? 'passed' : days <= 5 ? 'critical' : days <= 14 ? 'urgent' : 'upcoming';
}

/** What kind of date a phrase introduces. Only "response" dates (and dates counted from the
 * notice date) are treated as the person's deadline; other dates are shown with their own label. */
export type DeadlineKind = NonNullable<DeadlineFinding['kind']>;

function kindForTrigger(trigger: string): DeadlineKind {
  const t = trigger.toLowerCase();
  if (/coverage\s+(?:may|will)\s+end|terminat|will\s+be\s+closed/.test(t)) return 'consequence';
  if (/request[^.\n]{0,30}hearing/.test(t)) return 'response';
  if (/hearing/.test(t)) return 'hearing';
  if (
    /deadline|respond\s+by|no\s+later\s+than|must\s+|(?:send|submit|return|provide|mail|bring|respond|reply|pay|vacate|move\s+out|cure|appeal|request)\b[^.\n]{0,40}?\bby\b/.test(
      t
    )
  )
    return 'response';
  if (/\bdue\s+(?:by|on)\b/.test(t)) return 'due';
  return 'mention';
}

/** The sentence (or line) containing [start, end), trimmed to a readable length. */
function sentenceAround(text: string, start: number, end: number): string {
  let s = start;
  while (s > 0 && text[s - 1] !== '\n' && !(text[s - 2] === '.' && text[s - 1] === ' ' && start - s > 0)) s -= 1;
  let e = end;
  while (e < text.length && text[e] !== '\n' && !(text[e] === '.' && (text[e + 1] === ' ' || text[e + 1] === '\n' || e + 1 === text.length))) e += 1;
  if (text[e] === '.') e += 1;
  const sentence = text.slice(s, e).replace(/\s+/g, ' ').trim();
  if (sentence.length <= 180) return sentence;
  const rel = start - s;
  return `…${sentence.slice(Math.max(0, rel - 60), rel + (end - start) + 60).trim()}…`;
}

/**
 * Days left are computed when documents are checked; a person who comes back days later must see the
 * count from today, not from then. Recompute daysRemaining and urgency from each date.
 */
export function withLiveCountdown(deadlines: DeadlineFinding[], today: Date = new Date()): DeadlineFinding[] {
  const ref = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return deadlines.map((d) => {
    const date = isoToDate(d.dateISO);
    if (!date) return d;
    const days = Math.round((date.getTime() - ref) / 86400000);
    return days === d.daysRemaining ? d : { ...d, daysRemaining: days, urgency: urgencyFor(days) };
  });
}

export function extractDeadlinesDeterministic(
  documents: Array<{ name: string; rawText: string; textSource?: string }>,
  referenceDate: Date = new Date()
): DeadlineFinding[] {
  const findings: DeadlineFinding[] = [];
  const refMidnight = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate()).getTime();

  const deadlineContextRegex = new RegExp(
    `(?:Deadline|due\\s+(?:by|on)|respond\\s+by|must\\s+(?:receive|respond|reply|pay|vacate|cure|submit|return|send|provide|move\\s+out)\\s+(?:[a-z ]{0,30}?\\s)?by|(?:send|submit|return|provide|mail|bring|reply|pay|vacate|appeal|request)\\b[a-z ,]{0,40}?\\sby|no\\s+later\\s+than|coverage\\s+(?:may|will)\\s+end\\s+on|hearing\\s+(?:date|is\\s+scheduled\\s+for|on)|expiration|by)\\s*:?\\s*(${DATE_TOKEN_SOURCE})`,
    'gi'
  );
  const noticeDateRegex = new RegExp(
    `(?:Notice\\s+date|Date\\s+of\\s+Notice|Date\\s+mailed|Mailing\\s+date|Date\\s+served|Served\\s+on)\\s*:?\\s*(${DATE_TOKEN_SOURCE})`,
    'i'
  );
  const relativeWindowRegex = /(?:within|respond\s+in)\s+(\d{1,3})\s+(?:calendar\s+)?days\b|\b(\d{1,2})-day\s+notice\b/gi;

  for (const doc of documents) {
    const text = normalizeForPrivacy(doc.rawText);
    // Dates on a pay stub (pay date, "W-2 available by …") are never the person's deadline
    const isPayStub = extractPayStub(doc.rawText, doc.name, 0, doc.textSource) !== null;
    deadlineContextRegex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = deadlineContextRegex.exec(text)) !== null) {
      const parsed = parseDate(m[1]);
      if (!parsed) continue;
      const diffDays = Math.round((parsed.getTime() - refMidnight) / 86400000);
      const iso = toIsoDate(parsed);
      let kind = kindForTrigger(m[0].slice(0, m[0].length - m[1].length));
      if (isPayStub && kind !== 'consequence' && kind !== 'hearing') kind = 'mention';
      const existing = findings.find((f) => f.dateISO === iso && f.sourceDoc === doc.name);
      if (existing) {
        // Keep the strongest reading of the same date
        if (KIND_RANK[kind] < KIND_RANK[existing.kind ?? 'mention']) existing.kind = kind;
        continue;
      }
      findings.push({
        id: `dl_${findings.length + 1}`,
        label: sentenceAround(text, m.index, m.index + m[0].length).slice(0, 200),
        dateISO: iso,
        daysRemaining: diffDays,
        urgency: urgencyFor(diffDays),
        sourceDoc: doc.name,
        kind,
      });
    }

    // "within N days" / "N-day notice" anchored to the notice date when present
    const noticeMatch = noticeDateRegex.exec(text);
    const noticeDate = noticeMatch ? parseDate(noticeMatch[1]) : null;
    if (noticeDate && !isPayStub) {
      relativeWindowRegex.lastIndex = 0;
      let rm: RegExpExecArray | null;
      while ((rm = relativeWindowRegex.exec(text)) !== null) {
        const days = Number(rm[1] ?? rm[2]);
        if (!days || days <= 0 || days > 180) continue;
        const computed = new Date(noticeDate.getFullYear(), noticeDate.getMonth(), noticeDate.getDate() + days);
        const iso = toIsoDate(computed);
        if (findings.some((f) => f.dateISO === iso && f.sourceDoc === doc.name)) continue;
        const diffDays = Math.round((computed.getTime() - refMidnight) / 86400000);
        findings.push({
          id: `dl_${findings.length + 1}`,
          label: `Computed ${days}-day period from the notice date (${MONTH_NAMES[noticeDate.getMonth()]} ${noticeDate.getDate()}, ${noticeDate.getFullYear()})`,
          dateISO: iso,
          daysRemaining: diffDays,
          urgency: urgencyFor(diffDays),
          sourceDoc: doc.name,
          kind: 'computed',
          windowDays: days,
          sourceLine: sentenceAround(text, rm.index, rm.index + rm[0].length).slice(0, 200),
        });
      }
    }
  }

  return findings.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

/** Lower is stronger. */
export const KIND_RANK: Record<DeadlineKind, number> = {
  response: 0,
  computed: 1,
  due: 2,
  hearing: 3,
  consequence: 4,
  mention: 5,
};

function payLineFindings(documents: Array<{ name: string; rawText: string; textSource?: string }>): MathFinding[] {
  const findings: MathFinding[] = [];
  const multiDoc = documents.length > 1;
  documents.forEach((doc, docIndex) => {
    const stub = extractPayStub(doc.rawText, doc.name, docIndex, doc.textSource);
    if (!stub) return;
    const suffix = multiDoc ? ` (${doc.name})` : '';
    const regularLine = stub.lines.find((l) => l.kind === 'regular' && l.rate !== undefined);
    const regularRate = regularLine?.rate;
    const regularOrderKnown = regularLine?.rateHoursOrderKnown ?? false;

    stub.lines.forEach((line, li) => {
      if (line.kind === 'regular' && line.rate !== undefined && line.hours !== undefined) {
        const expected = round2(line.rate * line.hours);
        const diff = round2(Math.abs(expected - line.amount));
        findings.push({
          id: `math_regular_${docIndex}_${li}`,
          label: `Regular Earnings${suffix}`,
          expectedOrRequired: `$${expected.toFixed(2)} (${line.hours} hrs × $${line.rate.toFixed(2)})`,
          observed: `$${line.amount.toFixed(2)}`,
          status: diff <= 0.02 ? 'pass' : 'discrepancy',
          metrics: { rate: line.rate, hours: line.hours, paid: line.amount, expected, diff },
          confidence: stub.ocrRepaired || doc.textSource === 'ai_transcription' ? 'medium' : 'high',
          source: line.source,
          explanation:
            diff <= 0.02
              ? 'Regular hours × hourly rate matches stated regular pay within $0.02 rounding.'
              : `Discrepancy of $${diff.toFixed(2)} between computed regular earnings and stated pay.`,
        });
      }
      if (line.kind === 'premium' && line.rate !== undefined && line.hours !== undefined) {
        const orderKnown = line.rateHoursOrderKnown && regularOrderKnown;
        if (!regularRate || !orderKnown) {
          // Without knowing which column is the rate, a premium line could be read either way — say so instead of guessing
          findings.push({
            id: `math_premium_unchecked_${docIndex}_${li}`,
            label: `Overtime Premium${suffix}`,
            expectedOrRequired: 'Half the regular rate per overtime hour',
            observed: `$${line.amount.toFixed(2)}`,
            status: 'pass',
            confidence: 'low',
            source: line.source,
            explanation:
              'An overtime premium line was found, but the stub doesn’t say which number is the rate and which is the hours, so it was not checked.',
          });
          return;
        }
        const requiredRate = round2(regularRate * 0.5);
        const rateUnderpaid = line.rate + 0.02 < requiredRate;
        const shortfall = rateUnderpaid ? round2(requiredRate * line.hours - line.amount) : 0;
        findings.push({
          id: `math_premium_${docIndex}_${li}`,
          label: `Overtime Premium${suffix}`,
          expectedOrRequired: `≥ $${requiredRate.toFixed(2)}/hr (half of the $${regularRate.toFixed(2)} regular rate)`,
          observed: `$${line.amount.toFixed(2)} (@ $${line.rate.toFixed(2)}/hr)`,
          status: rateUnderpaid ? 'discrepancy' : 'pass',
          metrics: {
            rate: line.rate,
            hours: line.hours,
            paid: line.amount,
            regularRate,
            requiredRate,
            shortfall,
            multiplier: 0.5,
          },
          confidence: stub.ocrRepaired || doc.textSource === 'ai_transcription' ? 'medium' : 'high',
          source: line.source,
          explanation: rateUnderpaid
            ? `The overtime premium ($${line.rate.toFixed(2)}/hr) is below half the regular rate ($${requiredRate.toFixed(2)}/hr). Potential shortfall: $${shortfall.toFixed(2)}.`
            : 'The overtime premium is at least half the regular rate.',
        });
      }
      if ((line.kind === 'overtime' || line.kind === 'doubletime') && line.rate !== undefined && line.hours !== undefined) {
        const multiplier = line.kind === 'doubletime' ? 2 : 1.5;
        const expected = round2(line.rate * line.hours);
        const diff = round2(Math.abs(expected - line.amount));
        const requiredRate = regularRate ? round2(regularRate * multiplier) : line.rate;
        const rateUnderpaid = Boolean(regularRate) && line.rate + 0.02 < requiredRate;
        const shortfall = rateUnderpaid ? round2(requiredRate * line.hours - line.amount) : 0;
        const orderKnown = line.rateHoursOrderKnown && regularOrderKnown;
        findings.push({
          id: `math_overtime_${docIndex}_${li}`,
          label: `${line.kind === 'doubletime' ? 'Double-time' : 'Overtime'} Rate & Earnings${multiDoc ? suffix : ' Check'}`,
          expectedOrRequired: rateUnderpaid
            ? `≥ $${requiredRate.toFixed(2)}/hr (${multiplier}× regular) → $${round2(requiredRate * line.hours).toFixed(2)}`
            : `$${expected.toFixed(2)} (${line.hours} hrs × $${line.rate.toFixed(2)})`,
          observed: `$${line.amount.toFixed(2)} (@ $${line.rate.toFixed(2)}/hr)`,
          status: rateUnderpaid || diff > 0.02 ? 'discrepancy' : 'pass',
          metrics: {
            rate: line.rate,
            hours: line.hours,
            paid: line.amount,
            regularRate: regularRate ?? 0,
            requiredRate,
            shortfall,
          },
          confidence: !orderKnown || stub.ocrRepaired || doc.textSource === 'ai_transcription' ? 'medium' : 'high',
          source: line.source,
          explanation: rateUnderpaid
            ? `Overtime rate ($${line.rate.toFixed(2)}/hr) appears below ${multiplier}× regular rate ($${requiredRate.toFixed(2)}/hr). Potential shortfall: $${shortfall.toFixed(2)}.`
            : diff <= 0.02
              ? `Overtime rate meets ≥ ${multiplier}× regular rate and line-item total matches.`
              : `Line-item math mismatch of $${diff.toFixed(2)}.`,
        });
      }
    });

    if (stub.gross && stub.lines.length > 0) {
      const lineSum = round2(stub.lines.reduce((n, l) => n + l.amount, 0));
      const lineHours = round2(stub.lines.reduce((n, l) => n + (l.hours ?? 0), 0));
      const diff = round2(Math.abs(lineSum - stub.gross.amount));
      findings.push({
        id: `math_gross_${docIndex}`,
        label: `Gross Pay & Hours Summation${suffix}`,
        expectedOrRequired: `${lineHours.toFixed(2)} hrs / $${lineSum.toFixed(2)}`,
        observed: `${(stub.hours ?? lineHours).toFixed(2)} hrs / $${stub.gross.amount.toFixed(2)}`,
        status: diff <= 0.02 ? 'pass' : 'discrepancy',
        metrics: { statedGross: stub.gross.amount, lineGross: lineSum, lineHours, diff },
        confidence: stub.confidence,
        source: stub.gross.source,
        explanation:
          diff <= 0.02
            ? 'Gross hours and gross earnings reconcile cleanly across line items.'
            : `Gross pay differs from line-item sum by $${diff.toFixed(2)}.`,
      });
    }
  });
  return findings;
}

export function verifyDeterministicMath(
  documents: Array<{ name: string; rawText: string; textSource?: string }>,
  track: CaseTrack
): MathFinding[] {
  const findings: MathFinding[] = [];

  if (track === 'benefits' || track === 'wages') {
    findings.push(...payLineFindings(documents));
  }

  if (track === 'benefits') {
    const ev = extractBenefitsEvidence(documents);
    const workHours = round2(ev.counted.reduce((n, c) => n + (c.stub.hours ?? 0), 0));
    const volunteerHours = round2(ev.activities.reduce((n, a) => n + a.hours, 0));
    const income = round2(ev.counted.reduce((n, c) => n + c.amount, 0));
    const monthLabel = ev.month?.label ?? 'the month';

    if (ev.requiredHours && (ev.counted.length > 0 || ev.activities.length > 0)) {
      const reqHours = ev.requiredHours.value;
      const combined = round2(workHours + volunteerHours);
      const shortfall = round2(reqHours - combined);
      findings.push({
        id: 'math_benefits_hours',
        label: 'Combined Monthly Activity Hours',
        expectedOrRequired: `≥ ${reqHours} hours / month${ev.requiredHours.fromFederalDefault ? ' (federal rule)' : ''}`,
        observed: `${combined.toFixed(2)} hrs (${workHours.toFixed(2)} work + ${volunteerHours.toFixed(2)} volunteer)`,
        status: shortfall <= 0 ? 'pass' : 'warning',
        metrics: { required: reqHours, workHours, volunteerHours, combined, shortfall: Math.max(0, shortfall) },
        confidence: minConfidence([...ev.counted.map((c) => c.confidence), ...ev.activities.map((a) => a.confidence)]),
        source: ev.requiredHours.source,
        explanation:
          shortfall <= 0
            ? `Documented work and volunteer hours for ${monthLabel} meet the monthly hour threshold.`
            : `Documented hours for ${monthLabel} are ${shortfall.toFixed(2)} short — check the income option or exemptions.`,
      });
    }

    if (ev.requiredIncome && ev.counted.length > 0) {
      const reqIncome = ev.requiredIncome.value;
      const surplus = round2(income - reqIncome);
      findings.push({
        id: 'math_benefits_income',
        label: 'Alternative Monthly Income Threshold',
        expectedOrRequired: `≥ $${reqIncome.toFixed(2)} / month${ev.requiredIncome.fromFederalDefault ? ' (federal rule)' : ''}`,
        observed: `$${income.toFixed(2)} gross pay`,
        status: surplus >= 0 ? 'pass' : 'discrepancy',
        metrics: { required: reqIncome, observed: income, surplus },
        confidence: minConfidence(ev.counted.map((c) => c.confidence)),
        source: ev.counted[0]?.stub.gross?.source,
        explanation:
          surplus >= 0
            ? `Gross earnings exceed the $${reqIncome.toFixed(2)} income threshold by $${surplus.toFixed(2)}, which meets the requirement through the income option even though documented hours are below the hours threshold.`
            : `Documented gross earnings for ${monthLabel} are $${Math.abs(surplus).toFixed(2)} below the income threshold (other pay from the same month would add to this).`,
      });
    }
  }

  if (track === 'housing') {
    const allText = documents.map((d) => normalizeForPrivacy(d.rawText)).join('\n\n');
    const rentMatch =
      /(?:monthly\s+rent|rent\s+(?:amount|due|is))(?:\s+of)?\s*:?\s*\$?\s?([\d,]+(?:\.\d{1,2})?)|\$\s?([\d,]+(?:\.\d{1,2})?)\s*(?:per|a|\/)\s*month\s+rent/i.exec(
        allText
      );
    const lateFeeMatch = /late\s+(?:fee|charge)s?(?:\s+of)?\s*:?\s*\$\s?([\d,]+(?:\.\d{1,2})?)/i.exec(allText);
    if (rentMatch && lateFeeMatch) {
      const rent = Number((rentMatch[1] ?? rentMatch[2]).replace(/,/g, ''));
      const fee = Number(lateFeeMatch[1].replace(/,/g, ''));
      const pct = rent > 0 ? round2((fee / rent) * 100) : 0;
      const feeDoc = documents.find((d) => normalizeForPrivacy(d.rawText).includes(lateFeeMatch[0]));
      findings.push({
        id: 'math_housing_late_fee',
        label: 'Lease Late-Fee Ratio Check',
        expectedOrRequired: 'Typically ≤ 5%–10% or reasonable actual cost under state law',
        observed: `$${fee.toFixed(2)} on $${rent.toFixed(2)} rent (${pct}%)`,
        status: pct > 10 ? 'discrepancy' : 'pass',
        metrics: { rent, fee, pct },
        confidence: 'high',
        source: { docName: feeDoc?.name ?? 'Notice', line: lateFeeMatch[0] },
        explanation:
          pct > 10
            ? `Charged late fee equals ${pct}% of monthly rent, which exceeds common statutory/unconscionability benchmarks in many jurisdictions.`
            : `Charged late fee is ${pct}% of monthly rent.`,
      });
    }
  }

  return findings;
}
