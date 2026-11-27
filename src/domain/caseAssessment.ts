/**
 * Deterministic case assessment — the "answer" a person sees first.
 *
 * Built only from source-linked extraction (payExtraction.ts), verified arithmetic
 * (mathVerifier.ts) and dates found in the documents. No AI is involved, so the result
 * is reproducible, works offline, and cannot be hallucinated.
 *
 * Safety rule: a favourable conclusion ("you likely meet the requirement") is only
 * given when every figure it rests on is high-confidence or confirmed by the person.
 * Anything uncertain becomes a "please confirm" item, and a parsing failure is reported
 * as "we couldn't read this" — never as a confident shortfall.
 */
import type {
  AssessmentFact,
  CaseAssessment,
  CaseTrack,
  Confidence,
  ConfirmItem,
  ConfirmationState,
  DeadlineFinding,
  MathFinding,
} from './types';
import { KIND_RANK } from './mathVerifier';
import { daysLeftPhrase, formatHours, formatLongDate, formatMoney } from './format';
import { extractBenefitsEvidence, type BenefitsEvidence } from './payExtraction';
import { findStatedPayment, findStatedRepairRequest, findStatedUnpaidWork } from './personStatements';

interface AssessmentInput {
  track: CaseTrack;
  deadlines: DeadlineFinding[];
  mathFindings: MathFinding[];
  documents: Array<{ name: string; rawText: string; textSource?: string }>;
  confirmations?: Record<string, ConfirmationState>;
}

const CONSEQUENCE_LABEL = /coverage\s+may\s+end|terminat|eviction\s+filing|will\s+be\s+closed/i;
const COMPUTED_LABEL = /^Computed\s/;

type DeadlineKind = NonNullable<DeadlineFinding['kind']>;

/** Records saved before deadline kinds existed are classified from their label. */
export function deadlineKind(d: DeadlineFinding): DeadlineKind {
  if (d.kind) return d.kind;
  if (COMPUTED_LABEL.test(d.label)) return 'computed';
  if (CONSEQUENCE_LABEL.test(d.label)) return 'consequence';
  return 'response';
}

interface DeadlinePick {
  primary?: DeadlineFinding;
  /** Caveats about other dates the person should know about. */
  notes: string[];
}

/**
 * The person's deadline is the strongest kind of date found (an explicit response deadline beats a
 * computed window, which beats a payment due date, which beats a date merely mentioned). A weaker,
 * later date never hides a stronger one that has passed. Within the strongest kind the earliest
 * upcoming date is used, and other dates are disclosed rather than silently dropped.
 */
export function pickPrimaryDeadline(deadlines: DeadlineFinding[]): DeadlinePick {
  const notes: string[] = [];
  const candidates = deadlines.filter((d) => deadlineKind(d) !== 'consequence' && deadlineKind(d) !== 'hearing');
  if (candidates.length === 0) return { primary: undefined, notes };
  const bestRank = Math.min(...candidates.map((d) => KIND_RANK[deadlineKind(d)]));
  const group = candidates.filter((d) => KIND_RANK[deadlineKind(d)] === bestRank);
  const upcoming = group.filter((d) => d.daysRemaining >= 0).sort((a, b) => a.daysRemaining - b.daysRemaining);
  const passed = group.filter((d) => d.daysRemaining < 0).sort((a, b) => b.daysRemaining - a.daysRemaining);
  const primary = upcoming[0] ?? passed[0];
  const otherUpcoming = [...new Set(upcoming.slice(1).map((d) => d.dateISO))].filter((iso) => iso !== primary.dateISO);
  if (primary.daysRemaining >= 0 && otherUpcoming.length > 0) {
    notes.push(
      `Your documents give more than one date (${[primary.dateISO, ...otherUpcoming].map(formatLongDate).join(', ')}). ShieldDocket used the earliest — check which one applies to you.`
    );
  }
  if (primary.daysRemaining >= 0 && passed.length > 0) {
    notes.push(
      `Your documents also mention ${formatLongDate(passed[0].dateISO)}, which has already passed. If that was a deadline for you, contact the agency or legal aid right away.`
    );
  }
  if (deadlineKind(primary) === 'mention' || deadlineKind(primary) === 'due') {
    notes.push(
      `ShieldDocket found no clearly stated response deadline. ${formatLongDate(primary.dateISO)} is the date your documents mention — check your notice for the real deadline.`
    );
  }
  return { primary, notes };
}

function findMetric(findings: MathFinding[], id: string): MathFinding | undefined {
  return findings.find((f) => f.id === id && f.metrics);
}

function deadlineFact(dl: DeadlineFinding): AssessmentFact {
  const kind = deadlineKind(dl);
  const label =
    dl.daysRemaining < 0
      ? 'Deadline (passed)'
      : kind === 'response' || kind === 'computed'
        ? 'Respond by'
        : kind === 'due'
          ? 'Due date in your documents'
          : 'Date in your documents';
  return {
    id: 'fact_deadline',
    label,
    value: `${formatLongDate(dl.dateISO)} · ${daysLeftPhrase(dl.daysRemaining)}`,
    tone: dl.daysRemaining <= 5 ? 'bad' : 'warn',
    source: dl.sourceDoc,
    evidence: { docName: dl.sourceDoc, line: kind === 'computed' ? (dl.sourceLine ?? dl.label) : dl.label },
    confidence: kind === 'response' ? 'high' : 'medium',
  };
}

function minConfidence(values: Confidence[]): Confidence {
  if (values.includes('low')) return 'low';
  if (values.includes('medium')) return 'medium';
  return 'high';
}

function rangeLabel(startIso: string, endIso: string): string {
  return `${formatLongDate(startIso)} – ${formatLongDate(endIso)}`;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------------------
// Benefits (Medicaid community engagement)
// ---------------------------------------------------------------------------

interface EffectivePay {
  key: string;
  docName: string;
  amount: number;
  hours: number;
  confidence: Confidence;
  confirmed: boolean;
  periodLabel?: string;
  source: { docName: string; line: string };
  reasons: string[];
}

interface EffectiveActivity {
  key: string;
  docName: string;
  hours: number;
  confidence: Confidence;
  confirmed: boolean;
  source: { docName: string; line: string };
  reasons: string[];
}

function effectiveEvidence(ev: BenefitsEvidence, confirmations: Record<string, ConfirmationState>) {
  const unknowns: string[] = [];
  const pay: EffectivePay[] = [];
  for (const c of ev.counted) {
    const state = confirmations[c.key];
    const label = c.stub.period ? rangeLabel(c.stub.period.startIso, c.stub.period.endIso) : undefined;
    if (state === 'rejected') {
      unknowns.push(`You said the ${formatMoney(c.amount)} read from “${c.stub.docName}” is wrong, so it isn’t counted. Fix the text in Documents and check again.`);
      continue;
    }
    pay.push({
      key: c.key,
      docName: c.stub.docName,
      amount: c.amount,
      hours: c.stub.hours ?? 0,
      confidence: state === 'confirmed' ? 'high' : c.confidence,
      confirmed: state === 'confirmed',
      periodLabel: label,
      source: c.stub.gross!.source,
      reasons: [c.reason, ...c.stub.issues],
    });
  }
  const activities: EffectiveActivity[] = [];
  for (const a of ev.activities) {
    const key = `activity:${a.docName}:${a.hours}`;
    const state = confirmations[key];
    if (state === 'rejected') {
      unknowns.push(`You said the ${a.hours} hours read from “${a.docName}” are wrong, so they aren’t counted.`);
      continue;
    }
    activities.push({
      key,
      docName: a.docName,
      hours: a.hours,
      confidence: state === 'confirmed' ? 'high' : a.confidence,
      confirmed: state === 'confirmed',
      source: a.source,
      reasons: a.issues,
    });
  }
  for (const x of ev.excluded) unknowns.push(`Not counted — “${x.stub.docName}”: ${x.reason}`);
  for (const f of ev.ignoredPayFigures) {
    unknowns.push(`“${f.docName}” mentions a pay amount (“${f.line}”), but it doesn’t look like a pay stub, so it wasn’t counted.`);
  }
  unknowns.push(...ev.conflicts);
  return { pay, activities, unknowns };
}

function assessBenefits(input: AssessmentInput, allText: string): CaseAssessment {
  const ev = extractBenefitsEvidence(input.documents);
  const { pay, activities, unknowns } = effectiveEvidence(ev, input.confirmations ?? {});
  const { primary, notes: deadlineNotes } = pickPrimaryDeadline(input.deadlines);
  const consequence = input.deadlines.find((d) => deadlineKind(d) === 'consequence' && d.daysRemaining >= 0);
  const monthLabel = ev.month?.label ?? 'the month in your notice';
  const mentionsHearing = /fair\s+hearing/i.test(allText);

  const income = round2(pay.reduce((n, p) => n + p.amount, 0));
  const workHours = round2(pay.reduce((n, p) => n + p.hours, 0));
  const volunteerHours = round2(activities.reduce((n, a) => n + a.hours, 0));
  const totalHours = round2(workHours + volunteerHours);
  const incomeConfidence = pay.length > 0 ? minConfidence(pay.map((p) => p.confidence)) : 'low';
  const hoursConfidence =
    pay.length + activities.length > 0
      ? minConfidence([...pay.map((p) => p.confidence), ...activities.map((a) => a.confidence)])
      : 'low';
  const reqIncome = ev.requiredIncome;
  const reqHours = ev.requiredHours;
  const incomeMet = Boolean(reqIncome && pay.length > 0 && income >= reqIncome.value);
  const hoursMet = Boolean(reqHours && totalHours >= reqHours.value && (pay.length > 0 || activities.length > 0));

  const facts: AssessmentFact[] = [];
  const caveats: string[] = [];
  const nextSteps: string[] = [];
  const letterPoints: string[] = [];
  const confirmations: ConfirmItem[] = [];

  // Every pay or activity figure the verdict could rest on, unless already high-confidence
  for (const p of pay) {
    if (p.confidence === 'high') continue;
    confirmations.push({
      key: p.key,
      label: `Gross pay${p.periodLabel ? `, ${p.periodLabel}` : ''}`,
      value: formatMoney(p.amount),
      source: p.source,
      reason: p.reasons.filter(Boolean).join(' '),
    });
  }
  for (const a of activities) {
    if (a.confidence === 'high') continue;
    confirmations.push({
      key: a.key,
      label: `Activity hours in ${monthLabel}`,
      value: `${formatHours(a.hours)} hours`,
      source: a.source,
      reason: a.reasons.join(' '),
    });
  }

  if (reqIncome && pay.length > 0) {
    facts.push({
      id: 'fact_income',
      label: 'Income option',
      value: `${formatMoney(income)} earned · minimum ${formatMoney(reqIncome.value)}`,
      tone: incomeMet ? (incomeConfidence === 'high' ? 'good' : 'warn') : 'neutral',
      source: pay.map((p) => p.docName).join(' + '),
      evidence: pay[0]?.source,
      confidence: incomeConfidence,
    });
  }
  if (reqHours && (pay.length > 0 || activities.length > 0)) {
    facts.push({
      id: 'fact_hours',
      label: 'Hours option',
      value: `${formatHours(totalHours)} of ${formatHours(reqHours.value)} hours${
        workHours > 0 && volunteerHours > 0
          ? ` (${formatHours(workHours)} work + ${formatHours(volunteerHours)} volunteer)`
          : volunteerHours > 0
            ? ' (volunteer)'
            : ' (work)'
      }`,
      tone: hoursMet ? (hoursConfidence === 'high' ? 'good' : 'warn') : incomeMet ? 'neutral' : 'warn',
      source: [...pay.map((p) => p.docName), ...activities.map((a) => a.docName)].join(' + '),
      evidence: activities[0]?.source ?? pay[0]?.source,
      confidence: hoursConfidence,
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

  caveats.push(...deadlineNotes);
  const nonWork = ev.counted.filter((c) => c.stub.nonWorkHours && c.stub.nonWorkHours.hours > 0);
  if (nonWork.length > 0 && reqHours) {
    const hrs = round2(nonWork.reduce((n, c) => n + c.stub.nonWorkHours!.hours, 0));
    const labels = [...new Set(nonWork.flatMap((c) => c.stub.nonWorkHours!.labels))].join(', ');
    caveats.push(
      `${formatHours(hrs)} hours on other pay lines (${labels}) were not counted as work hours: premium and differential lines repeat hours already counted, and paid leave may not count. Ask your agency whether paid leave counts toward the hours option.`
    );
  }
  if (reqIncome?.fromFederalDefault || reqHours?.fromFederalDefault) {
    caveats.push(
      `Your notice didn’t state the exact amounts, so ShieldDocket used the federal minimum: ${FEDERAL_TEXT}. Your state’s notice is the final word.`
    );
  }
  if (ev.coverage && pay.length > 0 && ev.coverage.daysCovered < ev.coverage.daysInMonth) {
    caveats.push(
      `Your pay stubs cover ${ev.coverage.daysCovered} of the ${ev.coverage.daysInMonth} days in ${monthLabel}. Other pay from ${monthLabel} would only add to your total — include it if you have it.`
    );
  }

  const deadlineText = primary
    ? primary.daysRemaining >= 0
      ? `before ${formatLongDate(primary.dateISO)} (${daysLeftPhrase(primary.daysRemaining)})`
      : `as soon as possible — the deadline was ${formatLongDate(primary.dateISO)}`
    : 'as soon as possible';

  let status: CaseAssessment['status'];
  let headline: string;
  let summary: string;
  const path: 'income' | 'hours' | null = incomeMet ? 'income' : hoursMet ? 'hours' : null;
  const pathConfidence = path === 'income' ? incomeConfidence : path === 'hours' ? hoursConfidence : 'low';

  if (path && pathConfidence === 'high') {
    status = 'likely_meets';
    if (path === 'income') {
      headline = `You likely already meet the requirement for ${monthLabel} — through income.`;
      summary = `Your pay stub${pay.length > 1 ? 's show' : ' shows'} ${formatMoney(income)} in gross pay, which is more than the ${formatMoney(reqIncome!.value)} monthly minimum${reqIncome!.fromFederalDefault ? ' under the federal rule' : ' in your notice'}. The agency still needs proof: send it ${deadlineText}.`;
      if (reqHours && !hoursMet) {
        caveats.unshift(
          `Your documented hours (${formatHours(totalHours)}) are below ${formatHours(reqHours.value)}, but the notice accepts income instead of hours — so the income proof is what matters.`
        );
      }
    } else {
      headline = `You likely already meet the requirement for ${monthLabel} — through hours.`;
      summary = `Your documents show ${formatHours(totalHours)} qualifying hours, at or above the ${formatHours(reqHours!.value)}-hour monthly requirement. Send your proof ${deadlineText}.`;
    }
  } else if (path) {
    status = 'needs_confirmation';
    const n = confirmations.length;
    headline = `This looks like it meets the requirement through ${path} — please confirm ${n === 1 ? 'one number' : `${n} numbers`} first.`;
    summary = `From what ShieldDocket could read, ${
      path === 'income'
        ? `your pay adds up to ${formatMoney(income)}, above the ${formatMoney(reqIncome!.value)} minimum`
        : `your hours add up to ${formatHours(totalHours)}, at or above ${formatHours(reqHours!.value)}`
    }. Some figures couldn’t be checked automatically — compare them with your documents below before relying on this.`;
  } else if (pay.length === 0 && activities.length === 0) {
    status = 'review';
    if (ev.excluded.length > 0 || ev.ignoredPayFigures.length > 0) {
      headline = `We couldn’t use your documents as proof for ${monthLabel} yet.`;
      summary = 'Some documents were set aside — see “What ShieldDocket couldn’t confirm” for the reason. Nothing here means you don’t qualify.';
    } else {
      headline = ev.month
        ? `Add your proof for ${monthLabel}.`
        : primary
          ? `Your notice has a deadline: ${formatLongDate(primary.dateISO)}.`
          : 'Add your notice and your proof of hours or income.';
      summary =
        'ShieldDocket didn’t find pay stubs or activity letters it could read. Add them, or paste the key lines (pay period, gross pay, hours). Nothing here means you don’t qualify.';
    }
  } else if (hoursConfidence !== 'high' || incomeConfidence !== 'high' || unknowns.length > 0) {
    status = 'review';
    const uncertain = hoursConfidence !== 'high' || incomeConfidence !== 'high';
    headline = uncertain
      ? 'What ShieldDocket could read doesn’t show the requirement met yet — and some figures are uncertain.'
      : 'What ShieldDocket could read doesn’t show the requirement met yet.';
    summary = `So far: ${formatMoney(income)} of income and ${formatHours(totalHours)} hours for ${monthLabel}. ${
      uncertain ? 'Confirm the figures below, then add' : 'Some documents were set aside (see below). Add'
    } any other pay stubs or activity letters from ${monthLabel} before deciding anything.`;
  } else {
    status = 'at_risk';
    const short = reqHours ? round2(reqHours.value - totalHours) : 0;
    headline = reqHours
      ? `Your documents are ${formatHours(short)} hours short so far — gather more proof now.`
      : 'Your documents do not yet show that you meet the requirement.';
    summary = `Based only on what you uploaded, neither the hours option nor the income option is met yet. Respond ${deadlineText} — more pay stubs, other activities, or an exemption may still qualify you.`;
  }

  if (primary && primary.daysRemaining < 0) {
    nextSteps.push(
      `Your deadline (${formatLongDate(primary.dateISO)}) has passed. Call the agency today: ask whether they will still accept your proof, and how to ask for a fair hearing if your coverage ends.`
    );
  }
  if (status === 'likely_meets' || status === 'needs_confirmation') {
    nextSteps.push(
      status === 'needs_confirmation'
        ? 'Check each highlighted number against your document and confirm it (or fix the text in Documents).'
        : `Send your proof to the agency ${deadlineText}, using the online portal, fax, or mail listed in your notice.`
    );
    if (status === 'needs_confirmation') nextSteps.push(`Then send your proof to the agency ${deadlineText}.`);
    nextSteps.push(
      'Include the cover letter from this packet so the reviewer sees the math right away.',
      'Keep proof that you sent it — a portal receipt, fax confirmation page, or certified-mail receipt.'
    );
    if (mentionsHearing) nextSteps.push('If your coverage is ended anyway, your notice says you can ask for a fair hearing.');
  } else {
    nextSteps.push(
      `Look for any other pay stubs, school enrollment records, or activity letters from ${monthLabel} and add them here.`,
      'Check the exemptions listed in your notice (for example: caring for a young child, pregnancy, or a medical condition).',
      `Contact the agency or a legal aid office ${deadlineText} if you cannot get proof in time.`
    );
  }

  // Letters state only figures that are high-confidence or confirmed by the person
  const trustedPay = pay.filter((p) => p.confidence === 'high');
  const trustedActs = activities.filter((a) => a.confidence === 'high');
  const trustedIncome = round2(trustedPay.reduce((n, p) => n + p.amount, 0));
  if (status === 'likely_meets' && path === 'income' && reqIncome) {
    const periods = trustedPay.map((p) => p.periodLabel).filter(Boolean) as string[];
    const periodText = periods.length > 0 ? ` for ${periods.length === 1 ? 'the pay period' : 'the pay periods'} ${periods.join(' and ')}` : '';
    letterPoints.push(
      `My gross earnings for ${monthLabel} were at least ${formatMoney(trustedIncome)}, as shown on the enclosed pay stub${trustedPay.length > 1 ? 's' : ''}${periodText.replace(/ – /g, ' through ')}.`,
      `This is more than the ${formatMoney(reqIncome.value)} monthly income amount ${reqIncome.fromFederalDefault ? 'required under the federal rule' : 'described in your notice'}, so I meet the requirement through the income option.`
    );
    const vol = round2(trustedActs.reduce((n, a) => n + a.hours, 0));
    if (vol > 0) {
      letterPoints.push(`I also volunteered ${formatHours(vol)} hours during ${monthLabel}; a signed letter from the organization is enclosed.`);
    }
  } else if (status === 'likely_meets' && path === 'hours' && reqHours) {
    const trustedWork = round2(trustedPay.reduce((n, p) => n + p.hours, 0));
    const vol = round2(trustedActs.reduce((n, a) => n + a.hours, 0));
    letterPoints.push(
      `During ${monthLabel} I completed ${formatHours(trustedWork + vol)} qualifying hours (${formatHours(trustedWork)} hours of work and ${formatHours(vol)} volunteer hours), which meets the ${formatHours(reqHours.value)}-hour requirement. Documentation is enclosed.`
    );
  } else if (trustedPay.length > 0 || trustedActs.length > 0) {
    letterPoints.push(`Please see the enclosed records of my work and activities for ${monthLabel}.`);
  }

  return {
    status,
    headline,
    summary,
    facts,
    nextSteps,
    letterPoints,
    primaryDeadline: primary,
    caveats,
    confirmations,
    unknowns: [...unknowns, ...pay.flatMap((p) => (p.confidence === 'low' ? [`“${p.docName}”: ${p.reasons.join(' ')}`] : []))],
  };
}

const FEDERAL_TEXT = '80 hours a month, or income of at least 80 × the federal minimum wage ($580 a month in 2026)';

// ---------------------------------------------------------------------------
// Housing
// ---------------------------------------------------------------------------

function assessHousing(input: AssessmentInput): CaseAssessment {
  const fee = findMetric(input.mathFindings, 'math_housing_late_fee');
  const { primary, notes: deadlineNotes } = pickPrimaryDeadline(input.deadlines);
  const computed = input.deadlines.find((d) => deadlineKind(d) === 'computed');
  const hearing = input.deadlines.find((d) => deadlineKind(d) === 'hearing' && d.daysRemaining >= 0);
  const facts: AssessmentFact[] = [];
  const caveats: string[] = [...deadlineNotes];
  const letterPoints: string[] = [];

  if (primary) facts.push(deadlineFact(primary));
  if (computed && computed !== primary) {
    facts.push({
      id: 'fact_window',
      label: 'Notice period',
      value: `${computed.windowDays ?? /(\d+)-day/.exec(computed.label)?.[1] ?? 'Notice'}-day period ends ${formatLongDate(computed.dateISO)} (counted from the notice date)`,
      tone: 'neutral',
      source: computed.sourceDoc,
      evidence: computed.sourceLine ? { docName: computed.sourceDoc, line: computed.sourceLine } : undefined,
      confidence: 'medium',
    });
  }
  if (computed) {
    caveats.push(
      `How a ${computed.windowDays ?? 'notice'}-day period is counted depends on your state: some skip weekends, holidays, or the day you received the notice. Treat the earliest date as your deadline and confirm it with legal aid.`
    );
  }
  if (hearing) {
    facts.push({
      id: 'fact_hearing',
      label: 'Hearing date',
      value: `${formatLongDate(hearing.dateISO)} · ${daysLeftPhrase(hearing.daysRemaining)}`,
      tone: 'bad',
      source: hearing.sourceDoc,
      evidence: { docName: hearing.sourceDoc, line: hearing.label },
      confidence: 'high',
    });
  }
  if (fee?.metrics) {
    facts.push({
      id: 'fact_fee',
      label: 'Late fee',
      value: `${formatMoney(fee.metrics.fee)} on ${formatMoney(fee.metrics.rent)} rent (${fee.metrics.pct}%)`,
      tone: fee.status === 'pass' ? 'neutral' : 'bad',
      source: fee.source?.docName ?? 'Notice',
      evidence: fee.source,
      confidence: fee.confidence,
    });
  }

  // Statements in the tenant's voice come only from the tenant's own words (see personStatements.ts)
  const payment = findStatedPayment(input.documents);
  if (payment) {
    facts.push({
      id: 'fact_payment',
      label: payment.basis === 'receipt' ? 'Payment acknowledged' : 'Payment you made',
      value: `${formatMoney(payment.amount)} on ${formatLongDate(payment.dateIso)}`,
      tone: 'good',
      source: payment.source.docName,
      evidence: payment.source,
      confidence: 'high',
    });
    letterPoints.push(
      `On ${formatLongDate(payment.dateIso)}, I paid ${formatMoney(payment.amount)} toward this balance. Please confirm it has been credited to my account.`
    );
  }

  const repair = findStatedRepairRequest(input.documents);
  if (repair) {
    facts.push({
      id: 'fact_repair',
      label: 'Repair you requested',
      value: `${formatLongDate(repair.dateIso)}${repair.inWriting ? ' · in writing' : ''}${repair.stillBroken ? ' · not fixed yet' : ''}`,
      tone: 'neutral',
      source: repair.source.docName,
      evidence: repair.source,
      confidence: 'high',
    });
    letterPoints.push(
      `On ${formatLongDate(repair.dateIso)}, I ${repair.inWriting ? 'asked in writing for' : 'reported the need for'} a repair${repair.stillBroken ? ', which has not been fixed' : ''}.`
    );
  }

  letterPoints.unshift('Please provide a complete, itemized ledger of all charges and payments on my account.');
  if (fee?.metrics && fee.status !== 'pass' && (fee.confidence ?? 'high') === 'high') {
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
    ? `You paid ${formatMoney(payment.amount)} on ${formatLongDate(payment.dateIso)}. Ask the landlord in writing for an itemized ledger that shows it, keep proof of every payment, and talk to legal aid before the deadline.`
    : 'Ask the landlord for an itemized ledger in writing, keep copies of everything, and talk to legal aid before the deadline.';

  caveats.push(
    'General information: a landlord’s notice is not a court order. In most U.S. states only a court can order an eviction — confirm the rules for your state with legal aid.'
  );
  if (fee?.metrics && fee.status !== 'pass') {
    caveats.push(
      'Late-fee limits differ by state and lease (many states cap them at around 5% of rent, others require a “reasonable” amount). “Looks high” is a reason to ask, not a legal finding.'
    );
  }

  return {
    status: 'action_needed',
    headline,
    summary,
    facts,
    nextSteps: [
      primary && primary.daysRemaining >= 0
        ? `Send the written response in this packet before ${formatLongDate(primary.dateISO)} and keep a dated copy.`
        : 'Send the written response in this packet and keep a dated copy.',
      ...(hearing ? [`Go to your hearing on ${formatLongDate(hearing.dateISO)} — missing it can mean losing the case automatically.`] : []),
      'Gather proof of every payment (bank records, check images, receipts) and your repair request.',
      'Contact a local legal aid or tenant hotline now — many offer free help before a court date.',
    ],
    letterPoints,
    primaryDeadline: primary,
    caveats,
    confirmations: [],
    unknowns: fee ? [] : ['No monthly rent and late fee were found together, so the fee could not be checked.'],
  };
}

// ---------------------------------------------------------------------------
// Wages
// ---------------------------------------------------------------------------

function assessWages(input: AssessmentInput): CaseAssessment {
  const state = input.confirmations ?? {};
  const facts: AssessmentFact[] = [];
  const letterPoints: string[] = [];
  const caveats: string[] = [];
  const confirmations: ConfirmItem[] = [];
  const unknowns: string[] = [];
  const { primary, notes: deadlineNotes } = pickPrimaryDeadline(input.deadlines);
  caveats.push(...deadlineNotes);

  const payFindings = input.mathFindings.filter((f) => /^math_(regular|overtime|premium|gross)/.test(f.id));
  const otFindings = input.mathFindings.filter(
    (f) => /^math_(overtime|premium)_\d/.test(f.id) && f.status === 'discrepancy' && f.metrics
  );
  for (const f of input.mathFindings.filter((x) => x.id.startsWith('math_premium_unchecked'))) {
    unknowns.push(`${f.explanation} (“${f.source?.line ?? f.label}”)`);
  }
  const ot: MathFinding[] = [];
  for (const f of otFindings) {
    const key = `ot:${f.id}:${f.metrics!.rate}:${f.metrics!.hours}`;
    if (state[key] === 'rejected') {
      unknowns.push('You said the overtime line was read incorrectly, so it isn’t counted. Fix the text in Documents and check again.');
      continue;
    }
    const confident = state[key] === 'confirmed' || (f.confidence ?? 'high') === 'high';
    if (!confident && f.source) {
      confirmations.push({
        key,
        label: 'Overtime line',
        value: `${formatHours(f.metrics!.hours)} hours at ${formatMoney(f.metrics!.rate)}/hour = ${formatMoney(f.metrics!.paid)}`,
        source: f.source,
        reason: 'ShieldDocket couldn’t tell for sure which number on this line is the rate and which is the hours.',
      });
    }
    ot.push({ ...f, confidence: confident ? 'high' : 'medium' });
  }
  const lineIssues = input.mathFindings.filter(
    (f) => (f.id.startsWith('math_regular') || f.id.startsWith('math_gross')) && f.status === 'discrepancy'
  );
  const firstOt = ot[0];
  const otConfident = Boolean(firstOt && firstOt.confidence === 'high');

  if (firstOt?.metrics) {
    const m = firstOt.metrics;
    const isPremium = firstOt.id.startsWith('math_premium');
    const isDouble = /double/i.test(firstOt.label);
    const multiplierText = isPremium ? 'half the regular rate' : isDouble ? '2× regular' : '1.5× regular';
    facts.push({
      id: 'fact_ot',
      label: isPremium ? 'Overtime premium' : isDouble ? 'Double-time rate' : 'Overtime rate',
      value: `${formatMoney(m.rate)}/hr paid · ${formatMoney(m.requiredRate)}/hr expected (${multiplierText})`,
      tone: otConfident ? 'bad' : 'warn',
      source: firstOt.source?.docName ?? 'Pay stub',
      evidence: firstOt.source,
      confidence: firstOt.confidence,
    });
    facts.push({
      id: 'fact_ot_short',
      label: 'Possible underpayment',
      value: `${formatMoney(m.shortfall)} for ${formatHours(m.hours)} overtime hours`,
      tone: otConfident ? 'bad' : 'warn',
      source: 'Verified arithmetic',
      confidence: firstOt.confidence,
    });
    if (otConfident) {
      const sameAsRegular = Math.abs(m.rate - m.regularRate) <= 0.02;
      letterPoints.push(
        isPremium
          ? `My pay statement pays an overtime premium of ${formatMoney(m.rate)} per hour for ${formatHours(m.hours)} overtime hours. The premium is generally half of my regular rate of ${formatMoney(m.regularRate)} (${formatMoney(m.requiredRate)} per hour), a difference of ${formatMoney(m.shortfall)}.`
          : `My pay statement lists ${formatHours(m.hours)} hours as ${isDouble ? 'double time' : 'overtime'} but pays them at ${formatMoney(m.rate)} per hour${
              sameAsRegular ? ', the same as my regular rate' : `, while my regular rate is ${formatMoney(m.regularRate)}`
            }. ${isDouble ? 'Double time is' : 'Overtime is generally'} paid at ${isDouble ? '2' : '1.5'} times the regular rate (${formatMoney(m.requiredRate)} per hour), a difference of ${formatMoney(m.shortfall)}.`
      );
    }
  }
  for (const issue of lineIssues) {
    facts.push({
      id: `fact_${issue.id}`,
      label: issue.label,
      value: issue.observed,
      tone: 'warn',
      source: issue.source?.docName ?? 'Pay stub',
      evidence: issue.source,
      confidence: issue.confidence,
    });
    if ((issue.confidence ?? 'high') === 'high') letterPoints.push(`${issue.label}: ${issue.explanation}`);
  }

  // Off-the-clock work only from the person's own words, never from employer policy text
  const unpaid = findStatedUnpaidWork(input.documents);
  const regRate = firstOt?.metrics?.regularRate || payFindings.find((f) => f.id.startsWith('math_regular'))?.metrics?.rate;
  if (unpaid) {
    const hrs = unpaid.hours;
    facts.push({
      id: 'fact_unpaid',
      label: 'Off-the-clock work you reported',
      value: regRate
        ? `${formatHours(hrs)} hours · at least ${formatMoney(hrs * regRate)} at your regular rate`
        : `${formatHours(hrs)} hours`,
      tone: 'warn',
      source: unpaid.source.docName,
      evidence: unpaid.source,
      confidence: 'high',
    });
    letterPoints.push(
      `I also performed approximately ${formatHours(hrs)} hours of required work off the clock that does not appear on this statement.`
    );
  }
  if (primary) facts.push(deadlineFact(primary));

  caveats.push(
    'Overtime rules depend on whether you are classified as non-exempt and on hours worked per workweek. Confirm with your state labor department or the U.S. Department of Labor Wage and Hour Division.'
  );

  const readNothing = payFindings.length === 0;
  if (readNothing) {
    unknowns.push(
      'ShieldDocket couldn’t find earnings lines (rate, hours, amount) in your documents, so it could not check your pay. Add the pay stub or paste its earnings lines.'
    );
  }

  const found = ot.length > 0 || lineIssues.length > 0 || Boolean(unpaid);
  const total = (otConfident ? firstOt!.metrics!.shortfall : 0) + (unpaid && regRate ? unpaid.hours * regRate : 0);

  let status: CaseAssessment['status'];
  let headline: string;
  let summary: string;
  if (firstOt?.metrics && otConfident) {
    status = 'action_needed';
    headline = `Your overtime looks underpaid by ${formatMoney(firstOt.metrics.shortfall)}.`;
    summary = `ShieldDocket re-did the arithmetic on your pay stub${total > 0 ? ` and found at least ${formatMoney(total)} that may be owed` : ''}. Ask payroll in writing to correct it${primary ? ` before ${formatLongDate(primary.dateISO)}` : ''}.`;
  } else if (firstOt?.metrics) {
    status = 'needs_confirmation';
    headline = `Your overtime may be underpaid by ${formatMoney(firstOt.metrics.shortfall)} — please confirm the overtime line first.`;
    summary = 'The numbers on your overtime line could be read two ways. Check the line below against your pay stub before relying on this.';
  } else if (found) {
    status = 'action_needed';
    headline = 'Your pay stub has items worth questioning.';
    summary = `ShieldDocket re-did the arithmetic on your pay stub. Ask payroll in writing about the items below${primary ? ` before ${formatLongDate(primary.dateISO)}` : ''}.`;
  } else if (readNothing) {
    status = 'review';
    headline = 'We couldn’t read the pay lines in your documents yet.';
    summary = 'Nothing here means your pay is right or wrong. Add your pay stub, or paste its earnings lines (rate, hours, amount) and its gross pay.';
  } else if (unknowns.length > 0) {
    status = 'review';
    headline = 'The pay lines ShieldDocket could check add up — but not every line could be checked.';
    summary = 'See “What ShieldDocket couldn’t confirm” below. Nothing here means your pay is right or wrong for the lines that weren’t checked.';
  } else {
    status = 'review';
    headline = 'Your pay stub math checks out.';
    summary = 'Regular pay, overtime, and gross totals reconcile. Keep your own record of hours worked in case anything changes.';
  }

  return {
    status,
    headline,
    summary,
    facts,
    nextSteps:
      status === 'action_needed' || status === 'needs_confirmation'
        ? [
            ...(status === 'needs_confirmation' ? ['Check the highlighted overtime line against your pay stub and confirm it.'] : []),
            'Send the written payroll correction request in this packet and keep a dated copy.',
            'Keep your own log of hours worked, including any pre-shift or post-shift tasks.',
            'If payroll does not fix it, you can file a free wage complaint with your state labor department or the U.S. Department of Labor.',
          ]
        : ['Keep your pay stubs and your own record of hours.'],
    letterPoints:
      letterPoints.length > 0
        ? [...letterPoints, 'Please correct my pay and tell me in writing when the corrected amount will be paid.']
        : letterPoints,
    primaryDeadline: primary,
    caveats,
    confirmations,
    unknowns,
  };
}

export function assessCase(input: AssessmentInput): CaseAssessment {
  const allText = input.documents.map((d) => d.rawText).join('\n\n');
  if (input.track === 'benefits') return assessBenefits(input, allText);
  if (input.track === 'housing') return assessHousing(input);
  return assessWages(input);
}
