import { useEffect, useRef } from 'react';
import { withLiveCountdown } from '../domain/mathVerifier';
import { daysLeftPhrase } from '../domain/format';
import type { DeadlineFinding } from '../domain/types';
import { ShieldCheck, ExternalLink, Clock, Calculator } from 'lucide-react';
import type { SanitizedIntakePacket } from '../services/firestoreCases';

interface IntakeViewerDialogProps {
  open: boolean;
  packet: SanitizedIntakePacket | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onClose: () => void;
}

export function IntakeViewerDialog({
  open,
  packet,
  loading,
  error,
  onRetry,
  onClose,
}: IntakeViewerDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleClose() {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="intake-viewer-title"
      onClose={handleClose}
      style={{ maxInlineSize: 'min(700px, 94dvw)' }}
    >
      <div className="panel-header" style={{ marginBottom: '0.65rem' }}>
        <div>
          <p className="stage-eyebrow cloud">What a caseworker or legal aid sees</p>
          <h2 id="intake-viewer-title" className="panel-title">
            De-identified case summary
          </h2>
          <p className="field-hint" style={{ margin: '0.25rem 0 0' }}>
            Exactly what the share link contains: the de-identified summary, dates, and verified math. No documents, names, addresses, or ID numbers.
          </p>
        </div>
        <span className="badge pass">
          <ShieldCheck size={12} aria-hidden="true" />
          De-identified
        </span>
      </div>

      <div style={{ marginBlock: '0.85rem', maxBlockSize: '60dvh', overflowY: 'auto', overscrollBehavior: 'contain' }}>
        {loading && <p>Loading anonymized intake packet...</p>}
        {error && (
          <div role="alert" className="error-banner">
            <div>
              <div>{error}</div>
              <div className="field-hint" style={{ marginTop: '0.25rem' }}>
                Your own cases on this device are not affected. Close this viewer to continue, or try again when you're online.
              </div>
            </div>
            {onRetry && (
              <button type="button" className="btn btn-sm" onClick={onRetry}>
                Retry Lookup
              </button>
            )}
          </div>
        )}
        {packet && !loading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="field-hint mono">
              Share Code: {packet.shareCode} • Track: {packet.track} • Jurisdiction: {packet.jurisdiction}
            </div>

            <div>
              <h2 className="section-subhead">Summary (names and IDs replaced)</h2>
              <div className="diff-box cloud-cleared mono" style={{ maxBlockSize: '190px' }}>
                {packet.sanitizedSummary}
              </div>
            </div>

            {packet.deadlines.length > 0 && (
              <div>
                <h2 className="section-subhead">
                  <Clock size={15} aria-hidden="true" />
                  Deadlines ({packet.deadlines.length})
                </h2>
                <ul className="deadline-list">
                  {packet.deadlines.map((d) => (
                    <li key={d.id} className="deadline-card">
                      <span>
                        <strong className="mono">{d.dateISO}</strong> — {d.sourceDoc}
                      </span>
                      <span className="badge warning">{daysLeftPhrase(withLiveCountdown([d as DeadlineFinding])[0].daysRemaining)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {packet.mathFindings.length > 0 && (
              <div>
                <h2 className="section-subhead">
                  <Calculator size={15} aria-hidden="true" />
                  Verified Math Findings ({packet.mathFindings.length})
                </h2>
                <ul className="checklist-stack">
                  {packet.mathFindings.map((m) => (
                    <li key={m.id} className="counsel-card" style={{ padding: '0.7rem 0.85rem' }}>
                      <strong>{m.label}:</strong> {m.observed} ({m.status.toUpperCase()}) — {m.explanation}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {packet.citations.length > 0 && (
              <div>
                <h2 className="section-subhead">Sources</h2>
                <ul className="citation-list">
                  {packet.citations.map((c) => (
                    <li key={c.url}>
                      <a href={c.url} target="_blank" rel="noopener noreferrer" className="citation-link-card">
                        <span>{c.title}</span>
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      <form method="dialog" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.9rem' }}>
        <button type="submit" value="close" className="btn btn-primary-local" autoFocus>
          Close Viewer
        </button>
      </form>
    </dialog>
  );
}
