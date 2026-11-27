import * as pdfjsLib from 'pdfjs-dist';
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { normalizeForPrivacy } from '../domain/textNormalize';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

const MAX_LOCAL_PDF_PAGES = 40;

interface PositionedText {
  str: string;
  hasEOL?: boolean;
  transform?: number[];
}

/**
 * Rebuilds visual lines from PDF.js text items (baseline y-position + end-of-line flags).
 * Joining every item with spaces destroys table rows like "Regular 18.00 80.00 1,440.00",
 * which the pay-stub extractor needs to read rate × hours = amount.
 */
export function reconstructLines(items: ReadonlyArray<unknown>): string {
  const lines: string[] = [];
  let current = '';
  let lastY: number | null = null;
  for (const raw of items) {
    if (!raw || typeof raw !== 'object' || !('str' in raw)) continue;
    const item = raw as PositionedText;
    const y = Array.isArray(item.transform) ? Number(item.transform[5]) : null;
    if (lastY !== null && y !== null && Math.abs(y - lastY) > 2 && current.trim()) {
      lines.push(current.trim());
      current = '';
    }
    if (item.str) {
      const needsSpace = current.length > 0 && !/\s$/.test(current) && !/^\s/.test(item.str);
      current += (needsSpace ? ' ' : '') + item.str;
    }
    if (item.hasEOL && current.trim()) {
      lines.push(current.trim());
      current = '';
    }
    if (y !== null) lastY = y;
  }
  if (current.trim()) lines.push(current.trim());
  return lines.join('\n');
}

/**
 * Extracts selectable text from a PDF entirely inside the browser (bytes never leave
 * the device). Documents are treated as adversarial: pdf.js >= 6.2.108 (no eval-based
 * font compilation, GHSA-hq66-cqwq-w95j), XFA forms disabled, no font-face injection.
 */
export async function extractPdfTextLocally(
  file: File
): Promise<{ text: string; pageCount: number; truncated: boolean }> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    enableXfa: false,
    stopAtErrors: false,
    disableFontFace: true,
    useSystemFonts: false,
  });
  const pdf = await loadingTask.promise;

  try {
    const limit = Math.min(pdf.numPages, MAX_LOCAL_PDF_PAGES);
    const pageTexts: string[] = [];
    for (let i = 1; i <= limit; i += 1) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      pageTexts.push(`--- Page ${i} ---\n${reconstructLines(content.items)}`);
    }

    return {
      text: normalizeForPrivacy(pageTexts.join('\n\n').trim()),
      pageCount: pdf.numPages,
      truncated: pdf.numPages > MAX_LOCAL_PDF_PAGES,
    };
  } finally {
    void loadingTask.destroy();
  }
}
