import { describe, it, expect } from 'vitest';
import {
  extractDeadlinesDeterministic,
  parseFlexibleDate,
  verifyDeterministicMath,
} from '../mathVerifier';

describe('mathVerifier', () => {
  it('reconciles Medicaid work + volunteer hours and discovers alternative income pass', () => {
    const docs = [
      {
        name: 'notice.png',
        rawText:
          'Must show at least 80 hours per month or monthly income of at least $580. Deadline: December 9, 2026.',
      },
      {
        name: 'paystub.png',
        rawText:
          'Regular $14.25 46.50 $662.63\nOvertime $21.38 2.00 $42.76\nGross pay 48.50 $705.39',
      },
      {
        name: 'volunteer-letter.png',
        rawText: 'Total 20 hours',
      },
    ];

    const deadlines = extractDeadlinesDeterministic(docs, new Date(2026, 10, 25));
    expect(deadlines).toHaveLength(1);
    expect(deadlines[0].dateISO).toBe('2026-12-09');
    expect(deadlines[0].daysRemaining).toBe(14);
    expect(deadlines[0].urgency).toBe('urgent');

    const math = verifyDeterministicMath(docs, 'benefits');
    const hoursFinding = math.find((m) => m.id === 'math_benefits_hours');
    const incomeFinding = math.find((m) => m.id === 'math_benefits_income');

    expect(hoursFinding?.status).toBe('warning');
    expect(hoursFinding?.observed).toContain('68.50 hrs');
    expect(incomeFinding?.status).toBe('pass');
    expect(incomeFinding?.observed).toContain('$705.39');
  });

  it('aggregates multiple paystubs across a single case packet', () => {
    const docs = [
      {
        name: 'notice.txt',
        rawText: 'Show at least 80 hours per month or monthly income of at least $580.',
      },
      {
        name: 'paystub1.txt',
        rawText: 'Regular $15.00 24.00 $360.00\nGross pay 24.00 $360.00',
      },
      {
        name: 'paystub2.txt',
        rawText: 'Regular $15.00 22.00 $330.00\nGross pay 22.00 $330.00',
      },
    ];

    const math = verifyDeterministicMath(docs, 'benefits');
    const incomeFinding = math.find((m) => m.id === 'math_benefits_income');
    expect(incomeFinding?.status).toBe('pass');
    expect(incomeFinding?.observed).toContain('$690.00');
  });

  it('flags overtime paid at straight-time instead of 1.5x', () => {
    const docs = [
      {
        name: 'paystub.txt',
        rawText: 'Regular $18.00 40.00 $720.00\nOvertime $18.00 8.50 $153.00\nGross pay 48.50 $873.00',
      },
    ];
    const math = verifyDeterministicMath(docs, 'wages');
    const ot = math.find((m) => m.id.startsWith('math_overtime'));
    expect(ot?.status).toBe('discrepancy');
    expect(ot?.explanation).toContain('76.50');
  });

  it('flags excessive housing late fee ratio and computes relative deadlines', () => {
    const docs = [
      {
        name: 'notice.txt',
        rawText:
          'Date of Notice: November 24, 2026\n3-day notice: must cure within 3 days.\nMonthly rent of $1,150.00 was due Nov 1. Late fee of $275.00.',
      },
    ];
    const deadlines = extractDeadlinesDeterministic(docs, new Date(2026, 10, 25));
    expect(deadlines.some((d) => d.dateISO === '2026-11-27' && d.urgency === 'critical')).toBe(true);

    const math = verifyDeterministicMath(docs, 'housing');
    const fee = math.find((m) => m.id === 'math_housing_late_fee');
    expect(fee?.status).toBe('discrepancy');
  });

  it('rejects impossible calendar dates and handles empty/malformed docs safely', () => {
    expect(parseFlexibleDate('February 30, 2026')).toBeNull();
    expect(parseFlexibleDate('13/45/2026')).toBeNull();
    expect(extractDeadlinesDeterministic([{ name: 'empty', rawText: 'No dates' }])).toEqual([]);
    expect(verifyDeterministicMath([{ name: 'empty', rawText: 'Random text' }], 'wages')).toEqual([]);
  });
});
