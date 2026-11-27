import type { CaseTrack, DeadlineFinding, MathFinding } from './types';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

const MONTH_MAP: Record<string, number> = {
  january: 0, jan: 0,
  february: 1, feb: 1,
  march: 2, mar: 2,
  april: 3, apr: 3,
  may: 4,
  june: 5, jun: 5,
  july: 6, jul: 6,
  august: 7, aug: 7,
  september: 8, sep: 8, sept: 8,
  october: 9, oct: 9,
  november: 10, nov: 10,
  december: 11, dec: 11,
};

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function makeValidDate(year: number, monthIndex: number, day: number): Date | null {
  const d = new Date(year, monthIndex, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== monthIndex ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

export function parseFlexibleDate(raw: string): Date | null {
  const named =
    /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{1,2}),?\s+(\d{4})\b/i.exec(
      raw
    );
  if (named) {
    const month = MONTH_MAP[named[1].toLowerCase()];
    const day = Number(named[2]);
    const year = Number(named[3]);
    return makeValidDate(year, month, day);
  }
  const slash = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/.exec(raw);
  if (slash) {
    return makeValidDate(Number(slash[3]), Number(slash[1]) - 1, Number(slash[2]));
  }
  return null;
}

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function extractDeadlinesDeterministic(
  documents: Array<{ name: string; rawText: string }>,
  referenceDate: Date = new Date()
): DeadlineFinding[] {
  const findings: DeadlineFinding[] = [];
  const refMidnight = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  ).getTime();

  const deadlineContextRegex =
    /(?:Deadline|due\s+by|must\s+(?:receive|respond|pay|vacate|cure)\s+by|coverage\s+may\s+end\s+on|hearing\s+date|expiration|by)\s*:?\s*((?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+\d{1,2},?\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{4})/gi;

  const noticeDateRegex =
    /(?:Notice\s+date|Date\s+of\s+Notice)\s*:?\s*((?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+\d{1,2},?\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{4})/i;

  const relativeWindowRegex =
    /(?:within|respond\s+in)\s+(\d{1,3})\s+(?:calendar\s+)?days\b|\b(\d{1,2})-day\s+notice\b/gi;

  for (const doc of documents) {
    deadlineContextRegex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = deadlineContextRegex.exec(doc.rawText)) !== null) {
      const parsed = parseFlexibleDate(m[1]);
      if (!parsed) continue;

      const diffDays = Math.round((parsed.getTime() - refMidnight) / (1000 * 60 * 60 * 24));
      const iso = toIsoDate(parsed);
      if (findings.some((f) => f.dateISO === iso && f.sourceDoc === doc.name)) continue;

      const snippet = doc.rawText
        .slice(Math.max(0, m.index - 20), Math.min(doc.rawText.length, m.index + m[0].length + 40))
        .replace(/\s+/g, ' ')
        .trim();

      findings.push({
        id: `dl_${findings.length + 1}`,
        label: snippet.slice(0, 96),
        dateISO: iso,
        daysRemaining: diffDays,
        urgency:
          diffDays < 0
            ? 'passed'
            : diffDays <= 5
              ? 'critical'
              : diffDays <= 14
                ? 'urgent'
                : 'upcoming',
        sourceDoc: doc.name,
      });
    }

    // Relative "within N days" / "N-day notice" anchored to Notice Date when explicit calendar deadline is absent
    const noticeMatch = noticeDateRegex.exec(doc.rawText);
    const noticeDate = noticeMatch ? parseFlexibleDate(noticeMatch[1]) : null;
    if (noticeDate) {
      relativeWindowRegex.lastIndex = 0;
      let rm: RegExpExecArray | null;
      while ((rm = relativeWindowRegex.exec(doc.rawText)) !== null) {
        const days = Number(rm[1] ?? rm[2]);
        if (!days || days <= 0 || days > 180) continue;
        const computed = new Date(
          noticeDate.getFullYear(),
          noticeDate.getMonth(),
          noticeDate.getDate() + days
        );
        const iso = toIsoDate(computed);
        if (findings.some((f) => f.dateISO === iso && f.sourceDoc === doc.name)) continue;
        const diffDays = Math.round((computed.getTime() - refMidnight) / (1000 * 60 * 60 * 24));
        findings.push({
          id: `dl_${findings.length + 1}`,
          label: `Computed ${days}-day period from the notice date (${MONTH_NAMES[noticeDate.getMonth()]} ${noticeDate.getDate()}, ${noticeDate.getFullYear()})`,
          dateISO: iso,
          daysRemaining: diffDays,
          urgency:
            diffDays < 0
              ? 'passed'
              : diffDays <= 5
                ? 'critical'
                : diffDays <= 14
                  ? 'urgent'
                  : 'upcoming',
          sourceDoc: doc.name,
        });
      }
    }
  }

  return findings.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export function verifyDeterministicMath(
  documents: Array<{ name: string; rawText: string }>,
  track: CaseTrack
): MathFinding[] {
  const findings: MathFinding[] = [];
  const allText = documents.map((d) => d.rawText).join('\n\n');

  const numPat = '([\\d,]+(?:\\.\\d{1,2})?)';
  const regRe = new RegExp(`Regular\\s+\\$?${numPat}\\s+${numPat}\\s+\\$?${numPat}`, 'gi');
  const otRe = new RegExp(`Overtime\\s+\\$?${numPat}\\s+${numPat}\\s+\\$?${numPat}`, 'gi');
  const grossRe = new RegExp(`Gross\\s+pay\\s+${numPat}\\s+\\$?${numPat}`, 'gi');

  let workHoursTotal = 0;
  let grossPayObserved = 0;
  let regPaidSum = 0;
  let otPaidSum = 0;
  let paystubDocCount = 0;

  // Aggregate across ALL documents so multi-paystub packets sum accurately
  for (const doc of documents) {
    const regMatches = Array.from(doc.rawText.matchAll(regRe));
    const otMatches = Array.from(doc.rawText.matchAll(otRe));
    const grossMatches = Array.from(doc.rawText.matchAll(grossRe));

    if (regMatches.length > 0 || otMatches.length > 0 || grossMatches.length > 0) {
      paystubDocCount += 1;
    }

    let docRegRate = 0;
    let docHours = 0;
    let docLinePay = 0;

    for (const m of regMatches) {
      const rate = Number(m[1].replace(/,/g, ''));
      const hours = Number(m[2].replace(/,/g, ''));
      const paid = Number(m[3].replace(/,/g, ''));
      docRegRate = rate;
      docHours += hours;
      docLinePay += paid;
      regPaidSum += paid;
      const expected = round2(rate * hours);
      const diff = round2(Math.abs(expected - paid));
      findings.push({
        id: `math_regular_${paystubDocCount}_${findings.length}`,
        label:
          documents.length > 1
            ? `Regular Earnings (${doc.name})`
            : 'Regular Earnings Calculation',
        expectedOrRequired: `$${expected.toFixed(2)} (${hours} hrs × $${rate.toFixed(2)})`,
        observed: `$${paid.toFixed(2)}`,
        status: diff <= 0.02 ? 'pass' : 'discrepancy',
        metrics: { rate, hours, paid, expected, diff },
        explanation:
          diff <= 0.02
            ? 'Regular hours × hourly rate matches stated regular pay within $0.02 rounding.'
            : `Discrepancy of $${diff.toFixed(2)} between computed regular earnings and stated pay.`,
      });
    }

    for (const m of otMatches) {
      const rate = Number(m[1].replace(/,/g, ''));
      const hours = Number(m[2].replace(/,/g, ''));
      const paid = Number(m[3].replace(/,/g, ''));
      docHours += hours;
      docLinePay += paid;
      otPaidSum += paid;
      const expected = round2(rate * hours);
      const minStatutoryOtRate = docRegRate > 0 ? round2(docRegRate * 1.5) : rate;
      const rateUnderpaid = docRegRate > 0 && rate + 0.02 < minStatutoryOtRate;
      const diff = round2(Math.abs(expected - paid));

      findings.push({
        id: `math_overtime_${paystubDocCount}_${findings.length}`,
        label:
          documents.length > 1
            ? `Overtime Rate & Earnings (${doc.name})`
            : 'Overtime Rate & Earnings Check',
        expectedOrRequired: rateUnderpaid
          ? `≥ $${minStatutoryOtRate.toFixed(2)}/hr (1.5× regular) → $${round2(minStatutoryOtRate * hours).toFixed(2)}`
          : `$${expected.toFixed(2)} (${hours} hrs × $${rate.toFixed(2)})`,
        observed: `$${paid.toFixed(2)} (@ $${rate.toFixed(2)}/hr)`,
        status: rateUnderpaid || diff > 0.02 ? 'discrepancy' : 'pass',
        metrics: {
          rate,
          hours,
          paid,
          regularRate: docRegRate,
          requiredRate: minStatutoryOtRate,
          shortfall: rateUnderpaid ? round2(minStatutoryOtRate * hours - paid) : 0,
        },
        explanation: rateUnderpaid
          ? `Overtime rate ($${rate.toFixed(2)}/hr) appears below 1.5× regular rate ($${minStatutoryOtRate.toFixed(2)}/hr). Potential shortfall: $${round2(minStatutoryOtRate * hours - paid).toFixed(2)}.`
          : diff <= 0.02
            ? 'Overtime rate meets ≥ 1.5× regular rate and line-item total matches.'
            : `Line-item math mismatch of $${diff.toFixed(2)}.`,
      });
    }

    workHoursTotal = round2(workHoursTotal + docHours);

    for (const gm of grossMatches) {
      const statedHours = Number(gm[1].replace(/,/g, ''));
      const statedGross = Number(gm[2].replace(/,/g, ''));
      grossPayObserved = round2(grossPayObserved + statedGross);
      if (docHours === 0) {
        workHoursTotal = round2(workHoursTotal + statedHours);
      }

      if (regMatches.length > 0 || otMatches.length > 0) {
        const expectedGross = round2(docLinePay);
        const diff = round2(Math.abs(expectedGross - statedGross));
        findings.push({
          id: `math_gross_${paystubDocCount}_${findings.length}`,
          label:
            documents.length > 1
              ? `Gross Pay & Hours Summation (${doc.name})`
              : 'Gross Pay & Hours Summation',
          expectedOrRequired: `${docHours.toFixed(2)} hrs / $${expectedGross.toFixed(2)}`,
          observed: `${statedHours.toFixed(2)} hrs / $${statedGross.toFixed(2)}`,
          status: diff <= 0.02 ? 'pass' : 'discrepancy',
          metrics: { statedHours, statedGross, lineHours: docHours, lineGross: expectedGross, diff },
          explanation:
            diff <= 0.02
              ? 'Gross hours and gross earnings reconcile cleanly across line items.'
              : `Gross pay differs from line-item sum by $${diff.toFixed(2)}.`,
        });
      }
    }
  }

  void regPaidSum;
  void otPaidSum;

  // Volunteer hours + Work hours vs Benefits Community Engagement Requirement
  const volDocs = documents
    .filter((d) => /volunteer|pantry/i.test(d.name + d.rawText))
    .map((d) => d.rawText)
    .join('\n');
  const volTotalMatches = Array.from(volDocs.matchAll(/Total\s+(\d+(?:\.\d+)?)\s*(?:hours|hrs)?/gi));
  const volunteerHours = volTotalMatches.reduce((acc, m) => acc + Number(m[1]), 0);

  const reqHoursMatch = /(?:at\s+least|minimum)\s+(\d+)\s+hours\s+per\s+month/i.exec(allText);
  const reqIncomeMatch =
    /monthly\s+income\s+of\s+at\s+least\s+\$?([\d,]+(?:\.\d{1,2})?)/i.exec(allText);

  if (reqHoursMatch) {
    const reqHours = Number(reqHoursMatch[1]);
    const combinedHours = round2(workHoursTotal + volunteerHours);
    const shortfall = round2(reqHours - combinedHours);
    findings.push({
      id: 'math_benefits_hours',
      label: 'Combined Monthly Activity Hours',
      expectedOrRequired: `≥ ${reqHours} hours / month`,
      observed: `${combinedHours.toFixed(2)} hrs (${workHoursTotal.toFixed(2)} work + ${volunteerHours.toFixed(2)} volunteer)`,
      status: shortfall <= 0 ? 'pass' : 'warning',
      metrics: {
        required: reqHours,
        workHours: workHoursTotal,
        volunteerHours: round2(volunteerHours),
        combined: combinedHours,
        shortfall: Math.max(0, shortfall),
      },
      explanation:
        shortfall <= 0
          ? 'Combined documented work and volunteer hours satisfy the monthly hour threshold.'
          : `Hours path is short by ${shortfall.toFixed(2)} hours — check alternative income threshold or exemption path.`,
    });
  }

  if (reqIncomeMatch && grossPayObserved > 0) {
    const reqIncome = Number(reqIncomeMatch[1].replace(/,/g, ''));
    const surplus = round2(grossPayObserved - reqIncome);
    findings.push({
      id: 'math_benefits_income',
      label: 'Alternative Monthly Income Threshold',
      expectedOrRequired: `≥ $${reqIncome.toFixed(2)} / month`,
      observed: `$${grossPayObserved.toFixed(2)} gross pay`,
      status: surplus >= 0 ? 'pass' : 'discrepancy',
      metrics: { required: reqIncome, observed: grossPayObserved, surplus },
      explanation:
        surplus >= 0
          ? `Gross earnings exceed the $${reqIncome.toFixed(2)} income threshold by $${surplus.toFixed(2)}, which meets the requirement through the income option even though documented hours are below the hours threshold.`
          : `Documented gross earnings are $${Math.abs(surplus).toFixed(2)} below the income threshold (check whether another pay period falls within the same month).`,
    });
  }

  // Housing notice rent & late-fee sanity check
  if (track === 'housing') {
    const rentMatch = /monthly\s+rent(?:\s+of)?\s+\$?([\d,]+(?:\.\d{1,2})?)/i.exec(allText);
    const lateFeeMatch = /late\s+fee(?:\s+of)?\s+\$?([\d,]+(?:\.\d{1,2})?)/i.exec(allText);
    if (rentMatch && lateFeeMatch) {
      const rent = Number(rentMatch[1].replace(/,/g, ''));
      const fee = Number(lateFeeMatch[1].replace(/,/g, ''));
      const pct = rent > 0 ? round2((fee / rent) * 100) : 0;
      findings.push({
        id: 'math_housing_late_fee',
        label: 'Lease Late-Fee Ratio Check',
        expectedOrRequired: 'Typically ≤ 5%–10% or reasonable actual cost under state law',
        observed: `$${fee.toFixed(2)} on $${rent.toFixed(2)} rent (${pct}%)`,
        status: pct > 10 ? 'discrepancy' : 'pass',
        metrics: { rent, fee, pct },
        explanation:
          pct > 10
            ? `Charged late fee equals ${pct}% of monthly rent, which exceeds common statutory/unconscionability benchmarks in many jurisdictions.`
            : `Charged late fee is ${pct}% of monthly rent.`,
      });
    }
  }

  return findings;
}
