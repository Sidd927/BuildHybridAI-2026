/**
 * Privacy-boundary text normalization.
 *
 * Every privacy check in ShieldDocket (detection, redaction, and the pre-egress
 * guard) runs on text normalized by this function. Without it, an SSN written with
 * full-width digits (U+FF11..., common in OCR / PDF output) or with an invisible
 * zero-width space (U+200B) between its digit groups slips past every ASCII regex
 * and could reach the cloud.
 */

// Zero-width, soft-hyphen, word-joiner, and bidirectional-control characters.
const INVISIBLE_CHARS = /[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

// Zero code points of common non-ASCII decimal digit blocks that NFKC does not fold
// (Arabic-Indic, Extended Arabic-Indic, NKo, Devanagari, Bengali, Gurmukhi, Gujarati,
// Oriya, Tamil, Telugu, Kannada, Malayalam, Thai, Lao, Tibetan, Myanmar, Khmer, Mongolian).
const DIGIT_BLOCK_ZEROS = [
  0x0660, 0x06f0, 0x07c0, 0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6,
  0x0d66, 0x0e50, 0x0ed0, 0x0f20, 0x1040, 0x17e0, 0x1810,
];

function foldDecimalDigit(ch: string): string {
  const cp = ch.codePointAt(0) ?? 0;
  if (cp >= 0x30 && cp <= 0x39) return ch;
  for (const zero of DIGIT_BLOCK_ZEROS) {
    if (cp >= zero && cp <= zero + 9) return String(cp - zero);
  }
  return ch;
}

export function normalizeForPrivacy(text: string): string {
  if (!text) return text;
  return text
    .normalize('NFKC') // full-width / mathematical digits & letters, NBSP → ASCII equivalents
    .replace(INVISIBLE_CHARS, '')
    .replace(/\p{Nd}/gu, foldDecimalDigit)
    .replace(/[\u2028\u2029]/g, '\n');
}
