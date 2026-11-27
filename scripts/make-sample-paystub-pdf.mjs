// Generates samples/paystub-oct-1-15.pdf: a synthetic column-layout pay stub (made-up person and numbers).
// Usage: node scripts/make-sample-paystub-pdf.mjs public/fixtures/paystub-oct-1-15.pdf
import { writeFileSync } from 'node:fs';

const rows = [
  [50, 760, 'EARNINGS STATEMENT'],
  [50, 744, 'Riverside Grocery Co-op'],
  [50, 724, 'Employee: Maria L. Alvarez'],
  [330, 724, 'Employee ID: 77821'],
  [50, 708, 'Pay period: 10/01/2026 - 10/15/2026'],
  [330, 708, 'Pay date: 10/16/2026'],
  [50, 684, 'Description'], [200, 684, 'Rate'], [270, 684, 'Hours'], [340, 684, 'Current'], [430, 684, 'YTD'],
  [50, 668, 'Regular'], [200, 668, '14.2500'], [270, 668, '40.00'], [340, 668, '570.00'], [430, 668, '10,830.00'],
  [50, 648, 'Gross Pay'], [340, 648, '570.00'], [430, 648, '10,830.00'],
  [50, 632, 'Federal income tax'], [340, 632, '30.81'],
  [50, 616, 'Social Security'], [340, 616, '35.34'],
  [50, 600, 'Medicare'], [340, 600, '8.27'],
  [50, 584, 'Ohio state tax'], [340, 584, '10.26'],
  [50, 564, 'Net Pay'], [340, 564, '485.32'],
  [50, 540, 'Direct deposit to account ending 3390'],
];

const esc = (t) => t.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
const stream = rows.map(([x, y, t]) => `BT /F1 10 Tf ${x} ${y} Td (${esc(t)}) Tj ET`).join('\n');

const objs = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
  `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
];

let out = '%PDF-1.4\n';
const offsets = [];
objs.forEach((body, i) => {
  offsets.push(Buffer.byteLength(out));
  out += `${i + 1} 0 obj\n${body}\nendobj\n`;
});
const xref = Buffer.byteLength(out);
out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`;
out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

writeFileSync(process.argv[2], out, 'latin1');
console.log('wrote', process.argv[2], Buffer.byteLength(out), 'bytes');
