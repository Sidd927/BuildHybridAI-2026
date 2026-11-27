/**
 * Round-3 red-team: statements a letter makes in the person's voice, and the deadline the person is told.
 * Each case below produced a false or harmful result before it was fixed.
 */
import { describe, expect, it } from 'vitest';
import { assessCase } from '../caseAssessment';
import { extractDeadlinesDeterministic, verifyDeterministicMath, withLiveCountdown } from '../mathVerifier';
import { extractPayStub } from '../payExtraction';
import { buildSampleHousingCase, buildSampleWageCase } from '../sampleCases';
import type { CaseTrack } from '../types';
import { exemptionParagraph, noticeExemptionLine, FEDERAL_EXEMPTIONS } from '../exemptions';
import { buildResponseLetter } from '../responseLetter';

const REF = new Date(2026, 10, 28); // Nov 28, 2026

function run(track: CaseTrack, docs: Array<{ name: string; rawText: string; textSource?: string }>) {
  const deadlines = extractDeadlinesDeterministic(docs, REF);
  const mathFindings = verifyDeterministicMath(docs, track);
  const assessment = assessCase({ track, deadlines, mathFindings, documents: docs });
  return { deadlines, mathFindings, assessment, letter: assessment.letterPoints.join('\n') };
}

const STUB_OCT = [
  'EARNINGS STATEMENT',
  'Pay period: 10/16/2026 - 10/31/2026',
  'Pay date: 10/31/2026',
  'Regular $14.25 46.50 $662.63',
  'Gross pay 46.50 $662.63',
  'Net pay $600.61',
  'Federal income tax $38.12',
].join('\n');

describe('the person’s deadline', () => {
  it('a later date on a pay stub never hides a notice deadline that has passed', () => {
    const { assessment } = run('benefits', [
      {
        name: 'notice.txt',
        rawText:
          'Notice date: October 20, 2026\nWe were not able to verify your activities for the month of October 2026. You must show at least 80 hours per month or monthly income of at least $580.\nDeadline: November 20, 2026.',
      },
      { name: 'stub.txt', rawText: `${STUB_OCT}\nYour W-2 will be available by December 5, 2026.` },
    ]);
    expect(assessment.primaryDeadline?.dateISO).toBe('2026-11-20');
    const fact = assessment.facts.find((f) => f.id === 'fact_deadline');
    expect(fact?.label).toBe('Deadline (passed)');
    expect(assessment.nextSteps[0]).toMatch(/has passed/);
  });

  it('a rent due date is not the response deadline', () => {
    const { assessment } = run('housing', [
      {
        name: 'notice.txt',
        rawText:
          'THREE-DAY NOTICE TO PAY RENT OR QUIT\nNotice date: November 26, 2026\nYou have not paid $1,450.00 due on November 1, 2026.\nYou must pay or vacate by November 30, 2026.',
      },
    ]);
    expect(assessment.primaryDeadline?.dateISO).toBe('2026-11-30');
  });

  it('discloses a second upcoming deadline instead of silently dropping it', () => {
    const { assessment } = run('benefits', [
      {
        name: 'notice.txt',
        rawText:
          'Proof for the month of October 2026. You must show 80 hours per month or monthly income of at least $580.\nDeadline: December 9, 2026.\nIf you need more time, you must request an extension no later than December 2, 2026.',
      },
    ]);
    expect(assessment.primaryDeadline?.dateISO).toBe('2026-12-02');
    expect(assessment.caveats.join(' ')).toMatch(/more than one date/);
  });

  it('quotes the sentence the deadline came from', () => {
    const { assessment } = run('benefits', [
      { name: 'notice.txt', rawText: 'Proof for the month of October 2026.\nPlease send your pay stubs to us by December 9, 2026.' },
    ]);
    const fact = assessment.facts.find((f) => f.id === 'fact_deadline');
    expect(fact?.label).toBe('Respond by');
    expect(fact?.evidence?.line).toBe('Please send your pay stubs to us by December 9, 2026.');
  });

  it('a date that is only mentioned is labeled as such, never as “Respond by”', () => {
    const { assessment } = run('benefits', [
      { name: 'notice.txt', rawText: 'Proof for the month of October 2026. Office closed by December 24, 2026 for the holidays.' },
    ]);
    const fact = assessment.facts.find((f) => f.id === 'fact_deadline');
    expect(fact?.label).toBe('Date in your documents');
    expect(assessment.caveats.join(' ')).toMatch(/no clearly stated response deadline/);
  });
});

describe('housing letters state only what the tenant said', () => {
  const landlordNotice = [
    'THREE-DAY NOTICE TO PAY RENT OR QUIT',
    'Notice date: November 26, 2026',
    'You have not paid $1,450.00 due on November 1, 2026. Monthly rent: $1,450.00. Late fee: $75.00.',
    'Repairs to the unit will be scheduled on December 1, 2026.',
    'I requested access to the unit to make repairs on December 2, 2026.',
    'Note: the check paid $1,450.00 on November 3, 2026 was returned for insufficient funds.',
    'You must pay or vacate by November 30, 2026.',
  ].join('\n');

  it('a landlord’s “you have not paid”, repair scheduling, and bounced check never become tenant claims', () => {
    const { assessment, letter } = run('housing', [{ name: 'notice.txt', rawText: landlordNotice }]);
    expect(letter).not.toMatch(/I paid/);
    expect(letter).not.toMatch(/repair/i);
    expect(assessment.facts.map((f) => f.id)).not.toContain('fact_payment');
    expect(assessment.facts.map((f) => f.id)).not.toContain('fact_repair');
  });

  it('the tenant’s own first-person note is used, with its source line', () => {
    const { assessment, letter } = run('housing', [
      { name: 'notice.txt', rawText: landlordNotice },
      {
        name: 'my-note.txt',
        rawText: 'I paid $600.00 to the landlord on November 12, 2026 by check. I emailed the manager asking to fix the heat on November 3, 2026 and it is still broken.',
      },
    ]);
    expect(letter).toMatch(/On November 12, 2026, I paid \$600\.00/);
    expect(letter).toMatch(/On November 3, 2026, I asked in writing for a repair, which has not been fixed\./);
    const pay = assessment.facts.find((f) => f.id === 'fact_payment');
    expect(pay?.evidence?.docName).toBe('my-note.txt');
  });

  it('“I have not paid” is never read as a payment', () => {
    const { letter } = run('housing', [
      { name: 'note.txt', rawText: 'I have not paid $1,450.00 on November 1, 2026 because the heat is broken.' },
    ]);
    expect(letter).not.toMatch(/I paid/);
  });

  it('a verbal repair report is not described as written notice, and “unresolved” needs the tenant to say so', () => {
    const { letter } = run('housing', [{ name: 'note.txt', rawText: 'I told the landlord the sink was broken on October 2, 2026.' }]);
    expect(letter).toMatch(/I reported the need for a repair\./);
    expect(letter).not.toMatch(/writing|not been fixed/);
  });

  it('the housing example still states the tenant’s payment and written repair request', () => {
    const record = buildSampleHousingCase();
    const { letter } = run('housing', record.documents.map((d) => ({ name: d.name, rawText: d.rawText })));
    expect(letter).toMatch(/I paid \$600\.00/);
    expect(letter).toMatch(/asked in writing for a repair/);
  });
});

describe('wage letters', () => {
  it('an employer’s unpaid meal-break policy is not off-the-clock work', () => {
    const { letter, assessment } = run('wages', [
      {
        name: 'stub.txt',
        rawText:
          'EARNINGS STATEMENT\nPay period: 11/01/2026 - 11/14/2026\nPay date: 11/20/2026\nRegular $18.00 40.00 $720.00\nGross pay $720.00\nNet pay $650.00\nFederal income tax $50.00\nNote: Meal breaks of 0.5 hours unpaid per company policy.',
      },
    ]);
    expect(letter).not.toMatch(/off the clock/);
    expect(assessment.facts.map((f) => f.id)).not.toContain('fact_unpaid');
  });

  it('the overtime example still states the reported off-the-clock hours', () => {
    const record = buildSampleWageCase();
    const { letter } = run('wages', record.documents.map((d) => ({ name: d.name, rawText: d.rawText })));
    expect(letter).toMatch(/approximately 4 hours of required work off the clock/);
  });

  it('“hours, then rate” columns are resolved from the overtime line, not reported as a $1,390 underpayment', () => {
    const { assessment } = run('wages', [
      {
        name: 'stub.txt',
        rawText:
          'EARNINGS STATEMENT\nPay period: 11/01/2026 - 11/14/2026\nPay date: 11/20/2026\nRegular 40.00 18.00 720.00\nOvertime 8.50 27.00 229.50\nGross pay 949.50\nNet pay 801.10\nFederal income tax 60.00',
      },
    ]);
    expect(assessment.headline).not.toMatch(/underpaid/);
    expect(assessment.facts.map((f) => f.id)).not.toContain('fact_ot');
  });

  it('a real straight-time overtime underpayment is still caught when columns are unlabeled', () => {
    const { assessment } = run('wages', [
      {
        name: 'stub.txt',
        rawText:
          'EARNINGS STATEMENT\nPay period: 11/01/2026 - 11/14/2026\nPay date: 11/20/2026\nRegular 18.00 40.00 720.00\nOvertime 18.00 8.50 153.00\nGross pay 873.00\nNet pay 760.00\nFederal income tax 60.00',
      },
    ]);
    expect(assessment.status).toBe('needs_confirmation');
    expect(assessment.headline).toMatch(/\$76\.50/);
    expect(assessment.confirmations[0]?.value).toBe('8.5 hours at $18.00/hour = $153.00');
  });

  it('total hours on the gross line settle the column order with high confidence', () => {
    const stub = extractPayStub(
      'EARNINGS STATEMENT\nPay period: 11/01/2026 - 11/14/2026\nRegular 40.00 18.00 720.00\nOvertime 8.50 18.00 153.00\nGross pay 48.50 873.00\nNet pay 760.00',
      'stub.txt',
      0
    )!;
    const ot = stub.lines.find((l) => l.kind === 'overtime')!;
    expect(ot.rate).toBe(18);
    expect(ot.hours).toBe(8.5);
    expect(ot.rateHoursOrderKnown).toBe(true);
  });

  it('an “OT Premium” half-time line is checked as a premium, not as underpaid overtime', () => {
    const { assessment } = run('wages', [
      {
        name: 'stub.txt',
        rawText:
          'EARNINGS STATEMENT\nPay period: 11/01/2026 - 11/14/2026\nPay date: 11/20/2026\nRate Hours Amount\nRegular $18.00 48.50 $873.00\nOT Premium $9.00 8.50 $76.50\nGross pay $949.50\nNet pay $801.10\nFederal income tax $60.00',
      },
    ]);
    expect(assessment.headline).not.toMatch(/underpaid/);
  });

  it('an OT premium below half-time is flagged with premium wording', () => {
    const { assessment, letter } = run('wages', [
      {
        name: 'stub.txt',
        rawText:
          'EARNINGS STATEMENT\nPay period: 11/01/2026 - 11/14/2026\nPay date: 11/20/2026\nRegular $18.00 48.50 $873.00\nOT Premium $4.50 8.50 $38.25\nGross pay $911.25\nNet pay $790.00\nFederal income tax $60.00',
      },
    ]);
    expect(assessment.headline).toMatch(/underpaid by \$38\.25/);
    expect(letter).toMatch(/overtime premium of \$4\.50/);
  });

  it('an unlabeled premium line is reported as not checked, and the headline does not say everything checks out', () => {
    const { assessment } = run('wages', [
      {
        name: 'stub.txt',
        rawText:
          'EARNINGS STATEMENT\nPay period: 11/01/2026 - 11/14/2026\nPay date: 11/20/2026\nRegular 48.50 18.00 873.00\nOT Premium 8.50 9.00 76.50\nGross pay 949.50\nNet pay 801.10\nFederal income tax 60.00',
      },
    ]);
    expect(assessment.headline).not.toMatch(/underpaid/);
    expect(assessment.headline).not.toBe('Your pay stub math checks out.');
    expect(assessment.unknowns.join(' ')).toMatch(/premium/i);
  });

  it('overtime paid above straight time but below 1.5× is not described as “the same as my regular rate”', () => {
    const { letter } = run('wages', [
      {
        name: 'stub.txt',
        rawText:
          'EARNINGS STATEMENT\nPay period: 11/01/2026 - 11/14/2026\nPay date: 11/20/2026\nRegular $20.00 40.00 $800.00\nOvertime $24.00 5.00 $120.00\nGross pay $920.00\nNet pay $800.00\nFederal income tax $60.00',
      },
    ]);
    expect(letter).toMatch(/while my regular rate is \$20\.00/);
    expect(letter).not.toMatch(/same as my regular rate/);
  });
});

describe('benefits hours', () => {
  it('shift-differential and leave hours are not counted as work hours', () => {
    const stub = extractPayStub(
      [
        'EARNINGS STATEMENT',
        'Pay period: 10/01/2026 - 10/31/2026',
        'Pay date: 11/05/2026',
        'Regular $10.00 50.00 $500.00',
        'Shift diff $1.00 50.00 $50.00',
        'Holiday $10.00 8.00 $80.00',
        'Gross pay $630.00',
        'Net pay $560.00',
      ].join('\n'),
      'stub.txt',
      0
    )!;
    expect(stub.hours).toBe(50);
    expect(stub.nonWorkHours?.hours).toBe(58);
  });
});

describe('exemptions', () => {
  it('states only the exemptions the person ticked, in their voice', () => {
    expect(exemptionParagraph([])).toBe('');
    expect(exemptionParagraph(['child13'])).toBe(
      'I believe I am exempt from the community engagement requirement because I am a parent or caregiver of a dependent child age 13 or younger. Please record this exemption and tell me what documentation you need from me.'
    );
    expect(exemptionParagraph(['pregnant', 'veteran'])).toMatch(/pregnant or eligible for postpartum coverage; and I am a veteran/);
    expect(exemptionParagraph(['not-a-real-id'])).toBe('');
  });

  it('covers every federal exemption group in the CMS fact sheet', () => {
    expect(FEDERAL_EXEMPTIONS.map((e) => e.id)).toEqual([
      'child13',
      'caregiver_disabled',
      'pregnant',
      'medical',
      'treatment',
      'snap_tanf',
      'veteran',
      'tribal',
      'foster',
    ]);
  });

  it('quotes the notice sentence that lists exemption examples', () => {
    const line = noticeExemptionLine([
      {
        name: 'notice.txt',
        rawText:
          'Adults must show 80 hours, unless they qualify for an exemption.\nOr tell us if you believe you qualify for an exemption (for example: you are pregnant, or medically frail).',
      },
    ]);
    expect(line?.line).toMatch(/^Or tell us .*for example: you are pregnant, or medically frail\)\.$/);
  });

  it('adds the exemption to the benefits letter but never to the facts sent to cloud AI', () => {
    const docs = [
      {
        name: 'notice.txt',
        rawText: 'Proof for the month of October 2026. You must show 80 hours per month or monthly income of at least $580.\nDeadline: December 9, 2026.',
      },
    ];
    const { assessment } = run('benefits', docs);
    const letter = buildResponseLetter({ track: 'benefits', assessment, entities: [], documents: docs, today: REF, exemptions: ['medical'] });
    expect(letter).toMatch(/I believe I am exempt/);
    // letterPoints are what the cloud prompt may receive as verified facts — exemptions are not among them
    expect(JSON.stringify(assessment)).not.toMatch(/exempt from the community engagement requirement because/);
    const housing = buildResponseLetter({ track: 'housing', assessment, entities: [], documents: docs, today: REF, exemptions: ['medical'] });
    expect(housing).not.toMatch(/exempt/);
  });
});

describe('days left are counted from today, not from when the documents were checked', () => {
  it('a case checked on Nov 28 and reopened on Dec 12 shows the deadline as passed', () => {
    const docs = [
      {
        name: 'notice.txt',
        rawText: 'Proof for the month of October 2026. You must show 80 hours per month or monthly income of at least $580.\nDeadline: December 9, 2026.',
      },
    ];
    const stored = extractDeadlinesDeterministic(docs, REF);
    expect(stored[0].daysRemaining).toBe(11);
    const later = withLiveCountdown(stored, new Date(2026, 11, 12));
    expect(later[0].daysRemaining).toBe(-3);
    expect(later[0].urgency).toBe('passed');
    const assessment = assessCase({ track: 'benefits', deadlines: later, mathFindings: [], documents: docs });
    expect(assessment.facts.find((f) => f.id === 'fact_deadline')?.label).toBe('Deadline (passed)');
  });
});

describe('payment phrasing', () => {
  it('“We paid rent of $1,450 on November 1” is the tenant’s payment; a landlord’s own bill is not', () => {
    const { letter } = run('housing', [
      { name: 'note.txt', rawText: 'We paid rent of $1,450.00 on November 1, 2026 by money order.' },
    ]);
    expect(letter).toMatch(/On November 1, 2026, I paid \$1,450\.00/);
    const landlord = run('housing', [{ name: 'notice.txt', rawText: 'We paid the water bill of $120.00 on November 2, 2026.' }]);
    expect(landlord.letter).not.toMatch(/I paid/);
  });
});
