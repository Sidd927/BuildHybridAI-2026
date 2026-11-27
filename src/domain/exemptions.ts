/**
 * Exemptions from the Medicaid community engagement requirement.
 *
 * Source: CMS fact sheet "Medicaid Community Engagement Requirement for Certain Individuals Interim
 * Final Rule with Comment Period (CMS-2454-IFC)", June 1, 2026 —
 * https://www.cms.gov/newsroom/fact-sheets/medicaid-community-engagement-requirement-certain-individuals-interim-final-rule-comment-period-cms
 *
 * A person who is exempt doesn't have to show 80 hours or $580 of income at all. What the person ticks
 * is their own statement: it stays on the device, goes only into their own letter, and is never sent to
 * cloud AI or a share link (several of these are health information).
 */
import { normalizeForPrivacy } from './textNormalize';
import type { SourceRef } from './types';

export interface Exemption {
  id: string;
  /** What the person ticks, in plain words. */
  label: string;
  /** How the letter states it, in the person's voice. */
  letter: string;
}

export const EXEMPTION_SOURCE_URL =
  'https://www.cms.gov/newsroom/fact-sheets/medicaid-community-engagement-requirement-certain-individuals-interim-final-rule-comment-period-cms';

export const FEDERAL_EXEMPTIONS: readonly Exemption[] = Object.freeze([
  {
    id: 'child13',
    label: 'I’m a parent, guardian, or caregiver of a child 13 or younger',
    letter: 'I am a parent or caregiver of a dependent child age 13 or younger',
  },
  {
    id: 'caregiver_disabled',
    label: 'I’m a caregiver for someone with a disability',
    letter: 'I am a family caregiver of a person with a disability',
  },
  {
    id: 'pregnant',
    label: 'I’m pregnant, or recently gave birth (postpartum)',
    letter: 'I am pregnant or eligible for postpartum coverage',
  },
  {
    id: 'medical',
    label: 'A health condition or disability makes it hard for me to work or volunteer',
    letter: 'I have a medical condition or disability that significantly limits my ability to meet the requirement, and I may be medically frail',
  },
  {
    id: 'treatment',
    label: 'I’m in a drug or alcohol treatment program',
    letter: 'I am participating in a drug or alcohol treatment program',
  },
  {
    id: 'snap_tanf',
    label: 'I meet SNAP or TANF work rules, or my household gets SNAP',
    letter: 'I meet the TANF work requirements, or I am in a household receiving SNAP and am not exempt from the SNAP work requirements',
  },
  {
    id: 'veteran',
    label: 'I’m a veteran with a total disability rating',
    letter: 'I am a veteran with a total disability rating',
  },
  {
    id: 'tribal',
    label: 'I’m American Indian or Alaska Native',
    letter: 'I am an American Indian or Alaska Native',
  },
  {
    id: 'foster',
    label: 'I was in foster care (former foster youth)',
    letter: 'I am a former foster care youth',
  },
]);

/** The sentence in the person's notice that talks about exemptions, if any — shown as the source. */
export function noticeExemptionLine(documents: Array<{ name: string; rawText: string }>): SourceRef | undefined {
  const found: SourceRef[] = [];
  for (const doc of documents) {
    const text = normalizeForPrivacy(doc.rawText);
    const re = /[^.\n]*\bexempt(?:ion|ions|ed)?\b[^.\n(]*(?:\([^)]*\))?[^.\n]*\.?/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      found.push({ docName: doc.name, line: m[0].replace(/\s+/g, ' ').trim().slice(0, 320) });
    }
  }
  // Prefer the sentence that lists examples ("for example: you are pregnant, …")
  return found.find((f) => /for\s+example|such\s+as|includ/i.test(f.line)) ?? found[0];
}

/** The letter paragraph for the exemptions the person ticked (empty when none). */
export function exemptionParagraph(ids: readonly string[] | undefined): string {
  const chosen = FEDERAL_EXEMPTIONS.filter((e) => ids?.includes(e.id));
  if (chosen.length === 0) return '';
  const reasons =
    chosen.length === 1
      ? chosen[0].letter
      : `${chosen
          .slice(0, -1)
          .map((e) => e.letter)
          .join('; ')}; and ${chosen[chosen.length - 1].letter}`;
  return `I believe I am exempt from the community engagement requirement because ${reasons}. Please record this exemption and tell me what documentation you need from me.`;
}
