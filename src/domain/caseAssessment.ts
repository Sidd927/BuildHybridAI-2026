/**
 * Deterministic case assessment — the "answer" a person sees first.
 *
 * Built only from verified arithmetic (mathVerifier) and dates found in the documents.
 * No AI is involved, so the result is reproducible, works offline, and cannot be
 * hallucinated. AI is used afterwards only to explain or draft — never to decide
 * whether a threshold was met.
 */
import type {
  AssessmentFact,
  CaseAssessment,
  CaseTrack,
  DeadlineFinding,
  MathFinding,
} from './types';
import { daysLeftPhrase, formatHours, formatLongDate, formatMoney } from './format';
import { parseFlexibleDate } from './mathVerifier';

interface AssessmentInput {
  track: CaseTrack;
  deadlines: DeadlineFinding[];
  mathFindings: MathFinding[];
  documents: Array<{ name: string; rawText: string }>;
}

const CONSEQUENCE_LABEL = /coverage\s+may\s+end|terminat|eviction\s+filing|will\s+be\s+closed/i;
const COMPUTED_LABEL = /^Computed\s/;

function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function pickPrimaryDeadline(deadlines: DeadlineFinding[]): DeadlineFinding | undefined {
  const actionable = deadlines.filter((d) => !CONSEQUENCE_LABEL.test(d.label));
  const pool = actionable.length > 0 ? actionable : deadlines;
  const upcoming = pool.filter((d) => d.daysRemaining >= 0);
  const explicitUpcoming = upcoming.filter((d) => !COMPUTED_LABEL.test(d.label));
  return explicitUpcoming[0] ?? upcoming[0] ?? pool[pool.length - 1];
}

function findMetric(findings: MathFinding[], id: string): MathFinding | undefined {
  return findings.find((f) => f.id === id && f.metrics);
}

function deadlineFact(dl: DeadlineFinding): AssessmentFact {
  return {
    id: 'fact_deadline',
    label: dl.daysRemaining < 0 ? 'Deadline (passed)' : 'Respond by',
    value: `${formatLongDate(dl.dateISO)} · ${daysLeftPhrase(dl.daysRemaining)}`,
    tone: dl.daysRemaining < 0 ? 'bad' : dl.daysRemaining <= 5 ? 'bad' : 'warn',
    source: dl.sourceDoc,
  };
}

/** "Pay period: 10/16/2026 - 10/31/2026" → { start, end } as ISO. */
function findPayPeriod(text: string): { startIso: string; endIso: string } | null {
  const m = /Pay\s+period:?\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*[-–—to]+\s*(\d{1,2}\/\d{1,2}\/\d{4})/i.exec(text);
  if (!m) return null;
  const a = parseFlexibleDate(m[1]);
  const b = parseFlexibleDate(m[2]);
  return a && b ? { startIso: toIso(a), endIso: toIso(b) } : null;
}

function findVerificationMonth(text: string): string | null {
  const m =
    /(?:for\s+the\s+month\s+of|activities\s+for|for)\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})/i.exec(
      text
    );
  return m ? `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${m[2]}` : null;
}

function assessBenefits(input: AssessmentInput, allText: string): CaseAssessment {
  const income = findMetric(input.mathFindings, 'math_benefits_income');
  const hours = findMetric(input.mathFindings, 'math_benefits_hours');
  const primary = pickPrimaryDeadline(input.deadlines);
  const consequence = input.deadlines.find((d) => CONSEQUENCE_LABEL.test(d.label));
  const month = findVerificationMonth(allText);
  const monthLabel = month ?? 'the month in your notice';
  const payDoc = input.documents.find((d) => /Gross\s+pay/i.test(d.rawText));
  const payPeriod = payDoc ? findPayPeriod(payDoc.rawText) : null;
  const mentionsHearing = /fair\s+hearing/i.test(allText);

  const facts: AssessmentFact[] = [];
  const caveats: string[] = [];
  const nextSteps: string[] = [];
  const letterPoints: string[] = [];

  const incomeMet = Boolean(income && income.status === 'pass');
  const hoursMet = Boolean(hours && hours.status === 'pass');

  if (income?.metrics) {
    facts.push({
      id: 'fact_income',
      label: 'Income option',
      value: `${formatMoney(income.metrics.observed)} earned · minimum ${formatMoney(income.metrics.required)}`,
      tone: incomeMet ? 'good' : 'bad',
      source: payDoc?.name ?? 'Pay stub',
    });
  }
  if (hours?.metrics) {
    facts.push({
      id: 'fact_hours',
      label: 'Hours option',
      value: `${formatHours(hours.metrics.combined)} of ${formatHours(hours.metrics.required)} hours (${formatHours(hours.metrics.workHours)} work + ${formatHours(hours.metrics.volunteerHours)} volunteer)`,
      tone: hoursMet ? 'good' : incomeMet ? 'neutral' : 'warn',
      source: 'Pay stub + volunteer letter',
    });
  }
  if (primary) facts.push(deadlineFact(primary));
  if (consequence && consequence !== primary) {
    facts.push({
      id: 'fact_consequence',
      label: 'If no response',
      value: `Coverage may end ${formatLongDate(consequence.dateISO)}`,
      tone: 'neutral',
      source: consequence.sourceDoc,
    });
  }

  const deadlineText = primary
    ? primary.daysRemaining >= 0
      ? `before ${formatLongDate(primary.dateISO)} (${daysLeftPhrase(primary.daysRemaining)})`
      : `as soon as possible — the deadline was ${formatLongDate(primary.dateISO)}`
    : 'as soon as possible';

  let status: CaseAssessment['status'];
  let headline: string;
  let summary: string;

  if (incomeMet && income?.metrics) {
    status = 'likely_meets';
    headline = `You likely already meet the requirement for ${monthLabel} — through income.`;
    summary = `Your pay stub shows ${formatMoney(income.metrics.observed)} in gross pay, which is more than the ${formatMoney(income.metrics.required)} monthly minimum in your notice. The agency still needs proof: send it ${deadlineText}.`;
    if (hours?.metrics && !hoursMet) {
      caveats.push(
        `Your documented hours (${formatHours(hours.metrics.combined)}) are below ${formatHours(hours.metrics.required)}, but the notice accepts income instead of hours — so the income proof is what matters.`
      );
    }
    if (payPeriod) {
      caveats.push(
        `This pay stub only covers ${formatLongDate(payPeriod.startIso)} – ${formatLongDate(payPeriod.endIso)}. Any other pay stubs from ${monthLabel} only add to your total — include them if you have them.`
      );
    }
    nextSteps.push(
      `Send your pay stub to the agency ${deadlineText}, using the online portal, fax, or mail listed in your notice.`,
      'Include the cover letter from this packet so the reviewer sees the income math right away.',
      'Keep proof that you sent it — a portal receipt, fax confirmation page, or certified-mail receipt.'
    );
    if (mentionsHearing) {
      nextSteps.push('If your coverage is ended anyway, your notice says you can ask for a fair hearing.');
    }
    const periodText = payPeriod
      ? ` for the pay period ${formatLongDate(payPeriod.startIso)} through ${formatLongDate(payPeriod.endIso)}`
      : '';
    letterPoints.push(
      `My gross earnings for ${monthLabel} were at least ${formatMoney(income.metrics.observed)}, as shown on the enclosed pay stub${periodText}.`,
      `This is more than the ${formatMoney(income.metrics.required)} monthly income amount described in your notice, so I meet the requirement through the income option.`
    );
    if (hours?.metrics && hours.metrics.volunteerHours > 0) {
      letterPoints.push(
        `I also volunteered ${formatHours(hours.metrics.volunteerHours)} hours during ${monthLabel}; a signed letter from the organization is enclosed.`
      );
    }
  } else if (hoursMet && hours?.metrics) {
    status = 'likely_meets';
    headline = `You likely already meet the requirement for ${monthLabel} — through hours.`;
    summary = `Your documents show ${formatHours(hours.metrics.combined)} qualifying hours, at or above the ${formatHours(hours.metrics.required)}-hour monthly requirement. Send your proof ${deadlineText}.`;
    nextSteps.push(
      `Send your pay stub and volunteer letter to the agency ${deadlineText}.`,
      'Keep proof that you sent it — a portal receipt, fax confirmation page, or certified-mail receipt.'
    );
    letterPoints.push(
      `During ${monthLabel} I completed ${formatHours(hours.metrics.combined)} qualifying hours (${formatHours(hours.metrics.workHours)} hours of work and ${formatHours(hours.metrics.volunteerHours)} volunteer hours), which meets the ${formatHours(hours.metrics.required)}-hour requirement. Documentation is enclosed.`
    );
  } else if (hours?.metrics || income?.metrics) {
    status = 'at_risk';
    const short = hours?.metrics ? formatHours(hours.metrics.shortfall) : null;
    headline = short
      ? `Your documents are ${short} hours short of the requirement — gather more proof now.`
      : 'Your documents do not yet show that you meet the requirement.';
    summary = `Based only on what you uploaded, neither the hours option nor the income option is met yet. Respond ${deadlineText} — more pay stubs, other activities, or an exemption may still qualify you.`;
    nextSteps.push(
      `Look for any other pay stubs, school enrollment records, or activity letters from ${monthLabel} and add them here.`,
      'Check the exemptions listed in your notice (for example: caring for a young child, pregnancy, or a medical condition).',
      `Contact the agency or a legal aid office ${deadlineText} if you cannot get proof in time.`
    );
    if (hours?.metrics) {
      letterPoints.push(
        `During ${monthLabel} I completed at least ${formatHours(hours.metrics.combined)} documented hours of qualifying activity. Documentation is enclosed.`
      );
    }
  } else {
    status = 'review';
    headline = primary
      ? `Your notice has a deadline: ${formatLongDate(primary.dateISO)}.`
      : 'Review what this notice is asking you to do.';
    summary =
      'ShieldDocket could not find pay or hours figures to check automatically. Add pay stubs or activity letters, or paste the key lines from them.';
    nextSteps.push('Add pay stubs, an employer letter, or volunteer letters for the month the notice asks about.');
  }

  return { status, headline, summary, facts, nextSteps, letterPoints, primaryDeadline: primary, caveats };
}

function assessHousing(input: AssessmentInput, allText: string): CaseAssessment {
  const fee = findMetric(input.mathFindings, 'math_housing_late_fee');
  const primary = pickPrimaryDeadline(input.deadlines);
  const computed = input.deadlines.find((d) => COMPUTED_LABEL.test(d.label));
  const facts: AssessmentFact[] = [];
  const caveats: string[] = [];
  const letterPoints: string[] = [];

  if (primary) facts.push(deadlineFact(primary));
  if (computed && computed !== primary) {
    facts.push({
      id: 'fact_window',
      label: 'Notice window',
      value: `${/(\d+)-day/.exec(computed.label)?.[1] ?? 'Notice'}-day period ends ${formatLongDate(computed.dateISO)}`,
      tone: 'neutral',
      source: computed.sourceDoc,
    });
  }
  if (fee?.metrics) {
    facts.push({
      id: 'fact_fee',
      label: 'Late fee',
      value: `${formatMoney(fee.metrics.fee)} on ${formatMoney(fee.metrics.rent)} rent (${fee.metrics.pct}%)`,
      tone: fee.status === 'pass' ? 'neutral' : 'bad',
      source: 'Notice',
    });
  }

  const payment =
    /paid\s+\$([\d,]+(?:\.\d{1,2})?)[^.\n]*?\bon\s+((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4})/i.exec(
      allText
    );
  if (payment) {
    const amount = Number(payment[1].replace(/,/g, ''));
    const when = parseFlexibleDate(payment[2]);
    facts.push({
      id: 'fact_payment',
      label: 'Payment you made',
      value: `${formatMoney(amount)}${when ? ` on ${formatLongDate(toIso(when))}` : ''}`,
      tone: 'good',
      source: 'Your note',
    });
    letterPoints.push(
      `On ${when ? formatLongDate(toIso(when)) : payment[2]}, I paid ${formatMoney(amount)} toward this balance. Please confirm it has been credited to my account.`
    );
  }

  const repair =
    /repair[^.\n]*?\bon\s+((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4})/i.exec(
      allText
    );
  if (repair) {
    const when = parseFlexibleDate(repair[1]);
    letterPoints.push(
      `On ${when ? formatLongDate(toIso(when)) : repair[1]}, I gave written notice of a needed repair, which remains unresolved.`
    );
  }

  letterPoints.unshift('Please provide a complete, itemized ledger of all charges and payments on my account.');
  if (fee?.metrics && fee.status !== 'pass') {
    letterPoints.push(
      `The late fee of ${formatMoney(fee.metrics.fee)} is ${fee.metrics.pct}% of the monthly rent of ${formatMoney(fee.metrics.rent)}. Please explain how this fee was calculated and the lease provision that allows it.`
    );
  }

  const passed = primary ? primary.daysRemaining < 0 : false;
  const headline = passed
    ? 'The date in your notice has passed — contact legal aid today.'
    : primary
      ? `Respond in writing before ${formatLongDate(primary.dateISO)}${fee && fee.status !== 'pass' ? ' — the late fee looks high.' : '.'}`
      : 'Respond to this notice in writing and keep a copy.';
  const summary = payment
    ? `Your notice demands payment, but you report paying ${formatMoney(Number(payment[1].replace(/,/g, '')))} that it does not show. Ask for an itemized ledger and keep proof of every payment.`
    : 'Ask the landlord for an itemized ledger in writing, keep copies of everything, and talk to legal aid before the deadline.';

  caveats.push(
    'General information: a landlord’s notice is not a court order. In most U.S. states only a court can order an eviction — confirm the rules for your state with legal aid.'
  );

  return {
    status: 'action_needed',
    headline,
    summary,
    facts,
    nextSteps: [
      primary && primary.daysRemaining >= 0
        ? `Send the written response in this packet before ${formatLongDate(primary.dateISO)} and keep a dated copy.`
        : 'Send the written response in this packet and keep a dated copy.',
      'Gather proof of every payment (bank records, check images, receipts) and your repair request.',
      'Contact a local legal aid or tenant hotline now — many offer free help before a court date.',
    ],
    letterPoints,
    primaryDeadline: primary,
    caveats,
  };
}

function assessWages(input: AssessmentInput, allText: string): CaseAssessment {
  const ot = input.mathFindings.find((f) => f.id.startsWith('math_overtime') && f.status === 'discrepancy');
  const lineIssues = input.mathFindings.filter(
    (f) => (f.id.startsWith('math_regular') || f.id.startsWith('math_gross')) && f.status === 'discrepancy'
  );
  const primary = pickPrimaryDeadline(input.deadlines);
  const facts: AssessmentFact[] = [];
  const letterPoints: string[] = [];
  const caveats: string[] = [];

  if (ot?.metrics) {
    facts.push({
      id: 'fact_ot',
      label: 'Overtime rate',
      value: `${formatMoney(ot.metrics.rate)}/hr paid · ${formatMoney(ot.metrics.requiredRate)}/hr expected (1.5×)`,
      tone: 'bad',
      source: 'Pay stub',
    });
    facts.push({
      id: 'fact_ot_short',
      label: 'Possible underpayment',
      value: `${formatMoney(ot.metrics.shortfall)} for ${formatHours(ot.metrics.hours)} overtime hours`,
      tone: 'bad',
      source: 'Verified arithmetic',
    });
    letterPoints.push(
      `My pay statement lists ${formatHours(ot.metrics.hours)} hours as overtime but pays them at ${formatMoney(ot.metrics.rate)} per hour, the same as my regular rate. Overtime is generally paid at 1.5 times the regular rate (${formatMoney(ot.metrics.requiredRate)} per hour), a difference of ${formatMoney(ot.metrics.shortfall)}.`
    );
  }
  for (const issue of lineIssues) {
    facts.push({ id: `fact_${issue.id}`, label: issue.label, value: issue.observed, tone: 'warn', source: 'Pay stub' });
    letterPoints.push(`${issue.label}: ${issue.explanation}`);
  }

  const unpaid = /(?:approx\.?|approximately|about)?\s*(\d+(?:\.\d+)?)\s*hours?\s+unpaid/i.exec(allText);
  const regRate = ot?.metrics?.regularRate;
  if (unpaid) {
    const hrs = Number(unpaid[1]);
    facts.push({
      id: 'fact_unpaid',
      label: 'Off-the-clock work',
      value: regRate
        ? `${formatHours(hrs)} hours noted · at least ${formatMoney(hrs * regRate)} at your regular rate`
        : `${formatHours(hrs)} hours noted`,
      tone: 'warn',
      source: 'Your note',
    });
    letterPoints.push(
      `I also performed approximately ${formatHours(hrs)} hours of required work off the clock that does not appear on this statement.`
    );
  }
  if (primary) facts.push(deadlineFact(primary));

  const found = Boolean(ot || lineIssues.length > 0 || unpaid);
  const total = (ot?.metrics?.shortfall ?? 0) + (unpaid && regRate ? Number(unpaid[1]) * regRate : 0);
  caveats.push(
    'Overtime rules depend on whether you are classified as non-exempt and on hours worked per workweek. Confirm with your state labor department or the U.S. Department of Labor Wage and Hour Division.'
  );

  return {
    status: found ? 'action_needed' : 'review',
    headline: ot?.metrics
      ? `Your overtime looks underpaid by ${formatMoney(ot.metrics.shortfall)}.`
      : found
        ? 'Your pay stub has items worth questioning.'
        : 'Your pay stub math checks out.',
    summary: found
      ? `ShieldDocket re-did the arithmetic on your pay stub${total > 0 ? ` and found at least ${formatMoney(total)} that may be owed` : ''}. Ask payroll in writing to correct it${primary ? ` before ${formatLongDate(primary.dateISO)}` : ''}.`
      : 'Regular pay, overtime, and gross totals reconcile. Keep your own record of hours worked in case anything changes.',
    facts,
    nextSteps: found
      ? [
          'Send the written payroll correction request in this packet and keep a dated copy.',
          'Keep your own log of hours worked, including any pre-shift or post-shift tasks.',
          'If payroll does not fix it, you can file a free wage complaint with your state labor department or the U.S. Department of Labor.',
        ]
      : ['Keep your pay stubs and your own record of hours.'],
    letterPoints: found
      ? [...letterPoints, 'Please correct my pay and tell me in writing when the corrected amount will be paid.']
      : letterPoints,
    primaryDeadline: primary,
    caveats,
  };
}

export function assessCase(input: AssessmentInput): CaseAssessment {
  const allText = input.documents.map((d) => d.rawText).join('\n\n');
  if (input.track === 'benefits') return assessBenefits(input, allText);
  if (input.track === 'housing') return assessHousing(input, allText);
  return assessWages(input, allText);
}
