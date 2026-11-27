/**
 * Date parsing for real-world notices and pay stubs.
 * Supports: "October 16, 2026", "Oct. 16 2026", "Sept 16, 2026", "16 October 2026",
 * "10/16/2026", "10/16/26", "10-16-2026", "2026-10-16". Rejects impossible dates.
 */

const MONTHS: Record<string, number> = {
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

const MONTH_NAME =
  '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\\.?';

/** Regex source matching any supported date token (use with the `i` flag). */
export const DATE_TOKEN_SOURCE = [
  `${MONTH_NAME}\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}`,
  `\\d{1,2}\\s+${MONTH_NAME}\\s+\\d{4}`,
  '\\d{4}-\\d{1,2}-\\d{1,2}',
  '\\d{1,2}[/-]\\d{1,2}[/-](?:\\d{4}|\\d{2})',
].join('|');

export function makeValidDate(year: number, monthIndex: number, day: number): Date | null {
  if (!Number.isFinite(year) || !Number.isFinite(monthIndex) || !Number.isFinite(day)) return null;
  const d = new Date(year, monthIndex, day);
  if (d.getFullYear() !== year || d.getMonth() !== monthIndex || d.getDate() !== day) return null;
  return d;
}

function expandYear(y: string): number {
  const n = Number(y);
  return y.length === 2 ? 2000 + n : n;
}

export function parseDate(raw: string): Date | null {
  if (!raw) return null;
  const s = raw.trim();
  let m = new RegExp(`(${MONTH_NAME})\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})`, 'i').exec(s);
  if (m) {
    const month = MONTHS[m[1].replace('.', '').toLowerCase()];
    return month === undefined ? null : makeValidDate(Number(m[3]), month, Number(m[2]));
  }
  m = new RegExp(`(\\d{1,2})\\s+(${MONTH_NAME})\\s+(\\d{4})`, 'i').exec(s);
  if (m) {
    const month = MONTHS[m[2].replace('.', '').toLowerCase()];
    return month === undefined ? null : makeValidDate(Number(m[3]), month, Number(m[1]));
  }
  m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return makeValidDate(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  m = /(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})(?!\d)/.exec(s);
  if (m) return makeValidDate(expandYear(m[3]), Number(m[1]) - 1, Number(m[2]));
  return null;
}

export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function isoToDate(iso: string): Date {
  const [y, mo, d] = iso.split('-').map(Number);
  return new Date(y, mo - 1, d);
}

export function daysBetweenInclusive(startIso: string, endIso: string): number {
  return Math.round((isoToDate(endIso).getTime() - isoToDate(startIso).getTime()) / 86400000) + 1;
}

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
