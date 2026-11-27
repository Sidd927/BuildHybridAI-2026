import { useId, useMemo, useState } from 'react';
import { EyeOff, Eye, ShieldCheck, ShieldX } from 'lucide-react';
import {
  AirlockViolationError,
  applyAirlockRedactions,
  assertNoRawPii,
  detectDeterministicPii,
  mergePiiEntities,
} from '../domain/piiAirlock';
import type { PiiCategory } from '../domain/types';

const SAMPLE = `Notice date: November 24, 2026
Employee: Devon K. Brooks   SSN: 123-45-6789
Address: 742 W Fulton St, Apt 2F, Chicago, IL 60661
Employer: Midwest Logistics & Fulfillment Inc.
Direct deposit: routing 071000013, account ending 5521
Regular 40.00 hrs @ $18.00 = $720.00
Overtime 8.50 hrs @ $18.00 = $153.00`;

const LABEL: Record<PiiCategory, string> = {
  person: 'Names',
  address: 'Addresses',
  ssn: 'SSNs',
  bank: 'Bank & account numbers',
  id: 'ID & case numbers',
  phone: 'Phone numbers',
  email: 'Emails',
  org: 'Employers & organizations',
  dob: 'Dates of birth',
  custom: 'Your phrases',
};

/** Renders [TOKEN_n] placeholders as highlighted marks. */
function withTokens(text: string) {
  return text.split(/(\[[A-Z]+_\d+\])/g).map((part, i) =>
    /^\[[A-Z]+_\d+\]$/.test(part) ? (
      <mark key={i} className="mark-redacted">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

/**
 * The landing page's privacy check runs the real on-device engine — the same detection, redaction and
 * egress guard the workspace uses — on whatever the visitor types. Nothing typed here is stored or sent.
 */
export function LivePrivacyCheck({ onOpenWorkspace }: { onOpenWorkspace: () => void }) {
  const inputId = useId();
  const [text, setText] = useState(SAMPLE);
  const [shown, setShown] = useState<Set<PiiCategory>>(() => new Set());

  const result = useMemo(() => {
    const entities = mergePiiEntities(detectDeterministicPii(text), []).map((e) => ({
      ...e,
      enabled: !shown.has(e.category),
    }));
    const { sanitizedText } = applyAirlockRedactions(text, entities);
    let blocked: string | null = null;
    try {
      assertNoRawPii(sanitizedText, entities);
    } catch (err) {
      blocked =
        err instanceof AirlockViolationError
          ? err.message.replace(/^Privacy Airlock blocked outbound request:\s*/i, '')
          : 'The check could not run.';
    }
    const counts = new Map<PiiCategory, number>();
    for (const e of entities) counts.set(e.category, (counts.get(e.category) ?? 0) + 1);
    return { sanitizedText, blocked, counts, hiddenCount: entities.filter((e) => e.enabled).length };
  }, [text, shown]);

  function toggle(cat: PiiCategory) {
    setShown((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  }

  return (
    <div className="sandbox-shell">
      <div className="sandbox-toolbar">
        <div className="sandbox-controls" role="group" aria-label="Show or hide each kind of personal detail">
          {[...result.counts.entries()].map(([cat, n]) => {
            const hidden = !shown.has(cat);
            return (
              <button key={cat} type="button" className="sandbox-toggle" aria-pressed={hidden} onClick={() => toggle(cat)}>
                {hidden ? <EyeOff size={13} aria-hidden="true" /> : <Eye size={13} aria-hidden="true" />}
                {LABEL[cat]} ({n}) · {hidden ? 'hidden' : 'shown'}
              </button>
            );
          })}
          {result.counts.size === 0 && <span className="sandbox-empty">No personal details found yet — try typing a name and an SSN.</span>}
        </div>
        <span className="badge mono obsidian-local">
          {result.hiddenCount} hidden · on this page
        </span>
      </div>

      <div className="sandbox-panes">
        <div className="sandbox-pane-raw">
          <label className="airlock-column-label local" htmlFor={inputId} style={{ marginBottom: '0.65rem' }}>
            <span>Type or paste anything — it never leaves this page</span>
            <span className="airlock-col-tag">PRIVATE</span>
          </label>
          <textarea
            id={inputId}
            className="sandbox-input mono"
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 4000))}
            spellCheck={false}
            rows={8}
          />
        </div>

        <div className="sandbox-pane-cloud">
          <div className="airlock-column-label" style={{ color: '#93C5FD', marginBottom: '0.65rem' }}>
            <span>What cloud AI could see</span>
          </div>
          <p className="mono sandbox-output" aria-live="polite">
            {withTokens(result.sanitizedText)}
          </p>
        </div>
      </div>

      <div className="sandbox-footer-bar" data-blocked={result.blocked ? 'true' : undefined}>
        <span className="sandbox-guard" role="status">
          {result.blocked ? (
            <>
              <ShieldX size={15} aria-hidden="true" />
              <strong>Egress guard: blocked.</strong> {result.blocked} A cloud request with this text would not be sent.
            </>
          ) : (
            <>
              <ShieldCheck size={15} aria-hidden="true" />
              <strong>Egress guard: clear.</strong> No SSN, bank or account number, phone, email, or date of birth would leave.
              Names and addresses you choose to show are your call.
            </>
          )}
        </span>
        <button type="button" className="btn btn-primary-local btn-sm" onClick={onOpenWorkspace}>
          Try it on a full case →
        </button>
      </div>
    </div>
  );
}
