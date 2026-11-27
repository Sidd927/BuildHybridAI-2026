import { describe, it, expect, vi } from 'vitest';

vi.mock('pdfjs-dist', () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }));
vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({ default: '/worker.mjs' }));

import { reconstructLines } from '../pdfLocal';
import { extractPayStub } from '../../domain/payExtraction';

const at = (str: string, y: number, hasEOL = false) => ({ str, transform: [1, 0, 0, 1, 0, y], hasEOL });

describe('PDF line reconstruction', () => {
  it('keeps table rows on their own lines so pay stubs parse like the printed page', () => {
    const items = [
      at('EARNINGS STATEMENT', 760, true),
      at('Pay period:', 740), at('10/04/2026 - 10/17/2026', 740, true),
      at('Description', 720), at('Rate', 720), at('Hours', 720), at('Current', 720), at('YTD', 720),
      at('Regular', 700), at('18.0000', 700), at('80.00', 700), at('1,440.00', 700), at('28,800.00', 700),
      at('Overtime', 685), at('27.0000', 685), at('4.50', 685), at('121.50', 685), at('810.00', 685),
      at('Gross Pay', 670), at('1,561.50', 670), at('29,610.00', 670),
      at('Net Pay', 655), at('1,203.44', 655),
    ];
    const text = reconstructLines(items);
    expect(text.split('\n')).toEqual([
      'EARNINGS STATEMENT',
      'Pay period: 10/04/2026 - 10/17/2026',
      'Description Rate Hours Current YTD',
      'Regular 18.0000 80.00 1,440.00 28,800.00',
      'Overtime 27.0000 4.50 121.50 810.00',
      'Gross Pay 1,561.50 29,610.00',
      'Net Pay 1,203.44',
    ]);
    const stub = extractPayStub(text, 'stub.pdf', 0)!;
    expect(stub.gross).toMatchObject({ amount: 1561.5, corroborated: true });
    expect(stub.lines[0]).toMatchObject({ rate: 18, hours: 80, rateHoursOrderKnown: true });
    expect(stub.confidence).toBe('high');
  });

  it('ignores marked-content items without text', () => {
    expect(reconstructLines([{ type: 'beginMarkedContent' }, at('Hello', 10), at('world', 10)])).toBe('Hello world');
  });
});
