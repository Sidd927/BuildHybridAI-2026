import { HeartHandshake } from 'lucide-react';
import { EXEMPTION_SOURCE_URL, FEDERAL_EXEMPTIONS } from '../domain/exemptions';
import type { SourceRef } from '../domain/types';

interface ExemptionCheckProps {
  selected: readonly string[];
  onToggle: (id: string) => void;
  /** Open by default unless the answer already says the requirement is likely met. */
  defaultOpen: boolean;
  noticeLine?: SourceRef;
  deadlineText?: string;
}

/**
 * "You may not need to show hours at all": the federal exemption list as a private checklist.
 * Ticks are the person's own statement, kept on this device and added only to their own letter.
 */
export function ExemptionCheck({ selected, onToggle, defaultOpen, noticeLine, deadlineText }: ExemptionCheckProps) {
  const count = selected.length;
  return (
    <details className="panel disclosure exemption-panel" open={defaultOpen || count > 0}>
      <summary>
        <HeartHandshake size={16} aria-hidden="true" />
        <span>
          {count > 0
            ? `You said you may be exempt (${count} reason${count === 1 ? '' : 's'})`
            : 'You may not need to show hours at all — check the exemptions'}
        </span>
      </summary>
      <div className="exemption-body">
        <p className="exemption-lead">
          Under the federal rule, some people don’t have to meet the work requirement. If one of these is true for you, tell the
          agency — you may not need to prove hours or income.
        </p>
        {noticeLine && (
          <blockquote className="source-quote">
            <span className="source-doc">From “{noticeLine.docName}”:</span>
            <code>{noticeLine.line}</code>
          </blockquote>
        )}
        <fieldset className="exemption-list">
          <legend className="visually-hidden">Which of these are true for you?</legend>
          {FEDERAL_EXEMPTIONS.map((e) => (
            <label key={e.id} className="exemption-item">
              <input type="checkbox" checked={selected.includes(e.id)} onChange={() => onToggle(e.id)} />
              <span>{e.label}</span>
            </label>
          ))}
        </fieldset>
        {count > 0 && (
          <p className="exemption-next" role="status">
            Your response letter now says you believe you’re exempt and asks what proof the agency needs.
            {deadlineText ? ` Send it ${deadlineText}.` : ''}
          </p>
        )}
        <p className="field-hint">
          Only you see what you tick. It’s added to your letter on this device and is never sent to cloud AI or a share link. Source:{' '}
          <a href={EXEMPTION_SOURCE_URL} target="_blank" rel="noopener noreferrer">
            CMS fact sheet, June 1, 2026
          </a>
          . Your state decides how to check exemptions, and may offer others.
        </p>
      </div>
    </details>
  );
}
