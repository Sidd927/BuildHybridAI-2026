import { useMemo, useState, type FormEvent } from 'react';
import { ShieldCheck, Calculator, Cloud, Plus, Lock, ArrowRight, ShieldAlert, Clock } from 'lucide-react';
import type { CaseAssessment, CaseRecord, ConfirmationState, PiiEntity } from '../domain/types';
import { AnswerCard, type ExplainRoute } from './AnswerCard';
import { ExemptionCheck } from './ExemptionCheck';
import { HandoffStrip } from './HandoffStrip';
import { noticeExemptionLine } from '../domain/exemptions';
import { withLiveCountdown } from '../domain/mathVerifier';
import { daysLeftPhrase, formatLongDate } from '../domain/format';

interface StepAirlockProps {
  activeCase: CaseRecord;
  assessment: CaseAssessment;
  online: boolean;
  firebaseConfigured: boolean;
  localAiReady: boolean;
  busyCloud: boolean;
  busySimplify: boolean;
  simplified: { text: string; source: 'on_device' | 'in_cloud' | 'unavailable' } | null;
  /** Where "Explain it more simply" would run, and how many bytes would leave if it's the cloud. */
  explainRoute?: ExplainRoute | null;
  cloudError: string | null;
  /** Technical detail for whoever runs the app (raw error, setup fix). */
  cloudErrorDetail?: string | null;
  onToggleEntity: (entityId: string) => void;
  onAddCustomEntity: (phrase: string) => void;
  onSimplifyPlainLanguage: () => void;
  onRunCloudSynthesis: () => void;
  onQueueOfflineSync: () => void;
  onProceedToPacket: () => void;
  onConfirm: (key: string, state: ConfirmationState) => void;
  onToggleExemption: (id: string) => void;
  onOpenLedger: () => void;
  onResetConfirmations: () => void;
}

const SOURCE_TAG: Record<PiiEntity['source'], string> = {
  on_device_ai: 'Gemini Nano',
  regex: 'Rule',
  user: 'You',
};

const CATEGORY_LABEL: Record<PiiEntity['category'], string> = {
  person: 'Name',
  address: 'Address',
  ssn: 'SSN',
  bank: 'Bank',
  id: 'ID number',
  phone: 'Phone',
  email: 'Email',
  org: 'Organization',
  dob: 'Date of birth',
  custom: 'Your phrase',
};

function renderHighlightedSegments(text: string, terms: string[], className: string) {
  const valid = terms.filter((t) => t.length >= 3).sort((a, b) => b.length - a.length);
  if (valid.length === 0) return text;
  const escaped = valid.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark key={idx} className={className}>
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

export function StepAirlock({
  activeCase,
  assessment,
  online,
  firebaseConfigured,
  localAiReady,
  busyCloud,
  busySimplify,
  simplified,
  explainRoute,
  cloudError,
  cloudErrorDetail,
  onToggleEntity,
  onAddCustomEntity,
  onSimplifyPlainLanguage,
  onRunCloudSynthesis,
  onQueueOfflineSync,
  onProceedToPacket,
  onConfirm,
  onResetConfirmations,
  onToggleExemption,
  onOpenLedger,
}: StepAirlockProps) {
  const [customPhrase, setCustomPhrase] = useState('');
  const triage = activeCase.triage;

  const stats = useMemo(() => {
    if (!triage) return null;
    const enabled = triage.entities.filter((e) => e.enabled);
    const sanitizedBytes = triage.sanitizedDocuments.reduce(
      (n, d) => n + new TextEncoder().encode(d.sanitizedText).length,
      0
    );
    return { lockedCount: enabled.length, sanitizedBytes };
  }, [triage]);

  if (!triage || !stats) {
    return (
      <section className="panel">
        <p className="stage-eyebrow">Step 2</p>
        <h2 className="panel-title">Your answer</h2>
        <p className="field-hint">Add documents and press “Check my documents” first.</p>
      </section>
    );
  }

  function handleCustomSubmit(e: FormEvent) {
    e.preventDefault();
    if (!customPhrase.trim()) return;
    onAddCustomEntity(customPhrase.trim());
    setCustomPhrase('');
  }

  const disabledCritical = triage.entities.some(
    (e) => !e.enabled && (e.category === 'ssn' || e.category === 'bank' || e.category === 'email')
  );
  const activeRawTerms = triage.entities.filter((e) => e.enabled).map((e) => e.original);
  const activeTokens = triage.entities.filter((e) => e.enabled).map((e) => e.token);
  const engineLabel =
    triage.inferenceSource === 'on_device'
      ? `Checked on this device · Gemini Nano + exact math · ${triage.latencyMs} ms`
      : `Checked on this device · exact math · ${triage.latencyMs} ms`;

  const exemptionPanel =
    activeCase.track === 'benefits' ? (
      <ExemptionCheck
          selected={activeCase.exemptions ?? []}
          onToggle={onToggleExemption}
          defaultOpen={assessment.status !== 'likely_meets'}
          noticeLine={noticeExemptionLine(activeCase.documents)}
          deadlineText={
            assessment.primaryDeadline && assessment.primaryDeadline.daysRemaining >= 0
              ? `before ${formatLongDate(assessment.primaryDeadline.dateISO)}`
              : undefined
          }
        />
    ) : null;

  return (
    <section aria-labelledby="answer-headline" className="step-stack">
      <AnswerCard
        assessment={assessment}
        engineLabel={engineLabel}
        simplified={simplified}
        explainRoute={explainRoute ?? null}
        busySimplify={busySimplify}
        confirmedCount={Object.keys(activeCase.confirmations ?? {}).length}
        onSimplify={onSimplifyPlainLanguage}
        onConfirm={onConfirm}
        onResetConfirmations={onResetConfirmations}
      />

      {/* When the answer isn't a clear yes, exemptions come first: they may make the proof unnecessary */}
      {assessment.status !== 'likely_meets' && exemptionPanel}
      <HandoffStrip
        activeCase={activeCase}
        busyCloud={busyCloud}
        online={online}
        onOpenLedger={onOpenLedger}
      />
      {assessment.status === 'likely_meets' && exemptionPanel}

      <details className="panel disclosure">
        <summary>
          <Calculator size={16} aria-hidden="true" />
          <span>
            Show the math <span className="field-hint">({triage.mathFindings.length} checks · {triage.deadlines.length} dates found)</span>
          </span>
        </summary>
        {triage.deadlines.length > 0 && (
          <ul className="deadline-list" aria-label="Dates found in your documents">
            {withLiveCountdown(triage.deadlines).map((dl) => (
              <li key={dl.id} className="deadline-card">
                <div>
                  <strong>
                    <Clock size={13} aria-hidden="true" style={{ verticalAlign: -2, marginInlineEnd: 4 }} />
                    {formatLongDate(dl.dateISO)}
                  </strong>{' '}
                  <span className="field-hint">· {dl.sourceDoc}</span>
                  <div className="field-hint">“{dl.label}”</div>
                </div>
                <span className={`badge ${dl.urgency === 'critical' || dl.urgency === 'passed' ? 'critical' : 'warning'}`}>
                  {daysLeftPhrase(dl.daysRemaining)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {triage.mathFindings.length === 0 ? (
          <p className="field-hint">No pay, hours, or fee figures were found to check automatically.</p>
        ) : (
          <div className="table-wrapper" tabIndex={0} role="region" aria-label="Arithmetic checks">
            <table className="data-table">
              <caption className="visually-hidden">Arithmetic and threshold checks computed on this device</caption>
              <thead>
                <tr>
                  <th scope="col">Check</th>
                  <th scope="col">Expected</th>
                  <th scope="col">Found</th>
                  <th scope="col">Result</th>
                  <th scope="col">Why</th>
                </tr>
              </thead>
              <tbody>
                {triage.mathFindings.map((mf) => (
                  <tr key={mf.id}>
                    <th scope="row">{mf.label}</th>
                    <td data-label="Expected" className="mono">{mf.expectedOrRequired}</td>
                    <td data-label="Found" className="mono">{mf.observed}</td>
                    <td data-label="Result">
                      <span className={`badge ${mf.status}`}>
                        {mf.status === 'pass' ? 'OK' : mf.status === 'warning' ? 'Below' : 'Mismatch'}
                      </span>
                    </td>
                    <td data-label="Why">{mf.explanation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>

      <div className="airlock-chamber" aria-labelledby="privacy-check-heading">
        <div className="airlock-membrane-bar">
          <div>
            <h3 id="privacy-check-heading" className="airlock-title">
              <ShieldCheck size={17} aria-hidden="true" />
              Privacy check — what the cloud would see
            </h3>
            <p className="inspector-hint" style={{ marginTop: '0.2rem' }}>
              {stats.lockedCount} personal details were found on this device and replaced with placeholders. Tap any item to
              un-hide it, or add your own. Nothing is sent unless you press the research button below.
            </p>
          </div>
          <span className="airlock-seal-badge">
            <Lock size={12} aria-hidden="true" />
            {stats.lockedCount} hidden
          </span>
        </div>

        <div className="airlock-body">
          <div className="pii-chip-list" role="group" aria-label="Personal details found">
            {triage.entities.map((entity) => (
              <button
                key={entity.id}
                type="button"
                className="pii-chip"
                aria-pressed={entity.enabled}
                title={entity.enabled ? 'Hidden from the cloud — click to un-hide' : 'Visible to the cloud — click to hide'}
                onClick={() => onToggleEntity(entity.id)}
              >
                <span className="mono">{entity.token}</span>
                <span>{entity.original}</span>
                <span className="chip-source">
                  {CATEGORY_LABEL[entity.category]} · {SOURCE_TAG[entity.source]}
                </span>
              </button>
            ))}
          </div>

          {disabledCritical && (
            <p className="field-hint" style={{ color: 'var(--obsidian-amber)', margin: '0 0 0.85rem' }}>
              SSNs, bank numbers, and email addresses are still blocked by the final egress check even if you un-hide them here.
            </p>
          )}

          <form onSubmit={handleCustomSubmit} className="custom-mask-form">
            <div style={{ flex: '1 1 260px' }}>
              <label htmlFor="custom-redact-input" className="custom-mask-label">
                Hide something else (a nickname, a street, an employer…)
              </label>
              <input
                id="custom-redact-input"
                type="text"
                className="inline-input"
                value={customPhrase}
                onChange={(e) => setCustomPhrase(e.target.value)}
                autoComplete="off"
              />
            </div>
            <button type="submit" className="btn" disabled={!customPhrase.trim()}>
              <Plus size={15} aria-hidden="true" />
              Hide it
            </button>
          </form>

          <div className="airlock-grid">
            <div>
              <div className="airlock-column-label local">
                <span>Your documents · stay on this device</span>
                <span className="airlock-col-tag">PRIVATE</span>
              </div>
              <div className="diff-box local-locked" tabIndex={0} aria-label="Original document text, kept on this device">
                {activeCase.documents.map((doc) => (
                  <div key={doc.id} style={{ marginBottom: '1rem' }}>
                    <strong>[{doc.name}]</strong>
                    {'\n'}
                    {renderHighlightedSegments(doc.rawText, activeRawTerms, 'mark-locked-raw')}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="airlock-column-label cloud">
                <span>De-identified version · the only text that can leave</span>
                <span className="airlock-col-tag">{(stats.sanitizedBytes / 1024).toFixed(1)} KB</span>
              </div>
              <div className="diff-box cloud-cleared mono" tabIndex={0} aria-label="De-identified text that may be sent to cloud AI">
                {triage.sanitizedDocuments.map((sdoc) => (
                  <div key={sdoc.docId} style={{ marginBottom: '1rem' }}>
                    <strong>[{sdoc.name}]</strong>
                    {'\n'}
                    {renderHighlightedSegments(sdoc.sanitizedText, activeTokens, 'mark-redacted')}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {cloudError && (
            <div role="alert" className="error-banner" style={{ marginTop: '1rem' }}>
              <div>
                <ShieldAlert size={15} aria-hidden="true" style={{ verticalAlign: -2, marginInlineEnd: 5 }} />
                <strong>The cloud step didn’t run.</strong> {cloudError}
                {cloudErrorDetail && (
                  <details className="error-detail">
                    <summary>Technical details (for whoever runs this app)</summary>
                    <pre>{cloudErrorDetail}</pre>
                  </details>
                )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {firebaseConfigured && online ? (
                  <button type="button" className="btn btn-sm" onClick={onRunCloudSynthesis} disabled={busyCloud}>
                    Try again
                  </button>
                ) : !online ? (
                  <button type="button" className="btn btn-sm" onClick={onQueueOfflineSync}>
                    Send when I’m back online
                  </button>
                ) : null}
                <button type="button" className="btn btn-sm btn-primary-local" onClick={onProceedToPacket}>
                  Continue without the cloud
                </button>
              </div>
            </div>
          )}

          <div className="airlock-actions">
            <button type="button" className="btn btn-primary-local" onClick={onProceedToPacket}>
              <span>Make my response packet</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
            {online ? (
              <button
                type="button"
                className={`btn ${firebaseConfigured ? 'btn-primary-cloud' : ''}`}
                disabled={busyCloud || !firebaseConfigured}
                onClick={onRunCloudSynthesis}
                title={firebaseConfigured ? undefined : 'Cloud AI is not configured for this deployment.'}
              >
                <Cloud size={16} aria-hidden="true" />
                {busyCloud
                  ? 'Researching with Gemini…'
                  : `Approve & research my rules with Gemini (${(stats.sanitizedBytes / 1024).toFixed(1)} KB, de-identified)`}
              </button>
            ) : (
              <button type="button" className="btn" onClick={onQueueOfflineSync}>
                <Cloud size={16} aria-hidden="true" />
                {activeCase.queuedForCloudSync ? 'Queued — will offer research when online ✓' : 'Offline — queue research for later'}
              </button>
            )}
          </div>
          <p className="field-hint" style={{ marginTop: '0.6rem' }}>
            {localAiReady
              ? 'Gemini Nano is running on this device, so the private steps used on-device AI.'
              : 'Gemini Nano is not available in this browser, so the private steps used the on-device rule engine instead — never the cloud.'}
          </p>
        </div>
      </div>
    </section>
  );
}
