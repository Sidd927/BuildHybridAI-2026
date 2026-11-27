import * as pdfjsLib from 'pdfjs-dist';
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { normalizeForPrivacy } from '../domain/textNormalize';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

const MAX_LOCAL_PDF_PAGES = 40;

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
      const strings = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      pageTexts.push(`--- Page ${i} ---\n${strings.join(' ')}`);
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
