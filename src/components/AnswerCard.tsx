import {
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  FileSearch,
  Sparkles,
  Volume2,
  Cpu,
  Cloud,
  ListChecks,
  Check,
  X,
  HelpCircle,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CaseAssessment, ConfirmationState } from '../domain/types';
import { SPEECH_UNAVAILABLE_MESSAGE, speakOnDevice } from '../lib/speech';

/** Where the plain-language explanation would run: Gemini Nano here, cloud Gemini (after approval), or neither. */
export interface ExplainRoute {
  where: 'device' | 'cloud' | 'unavailable';
  /** Bytes of de-identified text that would leave the device if the cloud answers. */
  bytes: number;
}

function formatKb(bytes: number): string {
  return bytes < 1024 ? `${bytes} bytes` : `${(bytes / 1024).toFixed(1)} KB`;
}

interface AnswerCardProps {
  assessment: CaseAssessment;
  engineLabel: string;
  simplified: { text: string; source: 'on_device' | 'in_cloud' | 'unavailable' } | null;
  explainRoute?: ExplainRoute | null;
  busySimplify: boolean;
  confirmedCount: number;
  onSimplify: () => void;
  onConfirm: (key: string, state: ConfirmationState) => void;
  onResetConfirmations: () => void;
}

const STATUS_META: Record<
  CaseAssessment['status'],
  { label: string; icon: typeof CheckCircle2; className: string }
> = {
  likely_meets: { label: 'Looks good — send proof', icon: CheckCircle2, className: 'answer-good' },
  needs_confirmation: { label: 'Please confirm', icon: ListChecks, className: 'answer-warn' },
  action_needed: { label: 'Action needed', icon: AlertTriangle, className: 'answer-warn' },
  at_risk: { label: 'At risk — act now', icon: AlertOctagon, className: 'answer-bad' },
  review: { label: 'Needs a closer look', icon: FileSearch, className: 'answer-neutral' },
};


export function AnswerCard({
  assessment,
  engineLabel,
  simplified,
  explainRoute = null,
  busySimplify,
  confirmedCount,
  onSimplify,
  onConfirm,
  onResetConfirmations,
}: AnswerCardProps) {
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  // The plain-language step prefers Gemini Nano; when only the cloud can answer, the person approves first
  const [confirmCloudExplain, setConfirmCloudExplain] = useState(false);
  const sendRef = useRef<HTMLButtonElement>(null);
  const explainBtnRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (confirmCloudExplain) sendRef.current?.focus();
  }, [confirmCloudExplain]);
  const explainWhere = explainRoute?.where ?? 'device';
  function handleExplain() {
    if (explainWhere === 'cloud') {
      setConfirmCloudExplain(true);
      return;
    }
    onSimplify();
  }
  function closeCloudConfirm() {
    setConfirmCloudExplain(false);
    explainBtnRef.current?.focus();
  }
  const meta = STATUS_META[assessment.status];
  const Icon = meta.icon;
  const spoken = `${assessment.headline} ${assessment.summary} Next steps: ${assessment.nextSteps.join(' ')}`;

  return (
    <section className={`answer-card ${meta.className}`} aria-labelledby="answer-headline">
      <div className="answer-topline">
        <span className="answer-status">
          <Icon size={15} aria-hidden="true" />
          {meta.label}
        </span>
        <span className="answer-engine" title="Computed by exact arithmetic on this device — no AI decided this.">
          <Cpu size={13} aria-hidden="true" />
          {engineLabel}
        </span>
      </div>

      <h2 id="answer-headline" className="answer-headline">
        {assessment.headline}
      </h2>
      <p className="answer-summary">{assessment.summary}</p>

      {assessment.confirmations.length > 0 && (
        <div className="confirm-panel" role="group" aria-labelledby="confirm-heading">
          <h3 id="confirm-heading" className="answer-subhead">
            Please confirm {assessment.confirmations.length === 1 ? 'this number' : 'these numbers'} against your document
          </h3>
          <ul className="confirm-list">
            {assessment.confirmations.map((item) => (
              <li key={item.key} className="confirm-item">
                <div className="confirm-main">
                  <div className="confirm-label">{item.label}</div>
                  <div className="confirm-value">{item.value}</div>
                  <blockquote className="source-quote">
                    <span className="source-doc">Read from “{item.source.docName}”:</span>
                    <code>{item.source.line}</code>
                  </blockquote>
                  {item.reason && <p className="confirm-reason">{item.reason}</p>}
                </div>
                <div className="confirm-actions">
                  <button type="button" className="btn btn-sm btn-primary-local" onClick={() => onConfirm(item.key, 'confirmed')}>
                    <Check size={14} aria-hidden="true" />
                    Yes, that matches
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => onConfirm(item.key, 'rejected')}>
                    <X size={14} aria-hidden="true" />
                    No, it’s wrong
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {assessment.facts.length > 0 && (
        <dl className="answer-facts">
          {assessment.facts.map((f) => (
            <div key={f.id} className={`answer-fact tone-${f.tone}`}>
              <dt>
                {f.label}
                {f.confidence && f.confidence !== 'high' && (
                  <span className="fact-uncertain" title="Not yet confirmed">
                    <HelpCircle size={11} aria-hidden="true" /> unconfirmed
                  </span>
                )}
              </dt>
              <dd>
                {f.value}
                <span className="answer-fact-source">from {f.source}</span>
                {f.evidence && (
                  <code className="answer-fact-evidence" title={`Read from “${f.evidence.docName}”`}>
                    {f.evidence.line}
                  </code>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className="answer-columns">
        <div>
          <h3 className="answer-subhead">What to do next</h3>
          <ol className="answer-steps">
            {assessment.nextSteps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
        {(assessment.caveats.length > 0 || assessment.unknowns.length > 0) && (
          <div>
            {assessment.unknowns.length > 0 && (
              <>
                <h3 className="answer-subhead">What ShieldDocket couldn’t confirm</h3>
                <ul className="answer-caveats answer-unknowns">
                  {assessment.unknowns.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </>
            )}
            {assessment.caveats.length > 0 && (
              <>
                <h3 className="answer-subhead" style={{ marginTop: assessment.unknowns.length > 0 ? '1rem' : 0 }}>
                  Good to know
                </h3>
                <ul className="answer-caveats">
                  {assessment.caveats.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </div>

      {simplified && (
        <div className="answer-simplified" role="status">
          <div className="answer-simplified-head">
            {simplified.source === 'on_device' ? (
              <>
                <Cpu size={13} aria-hidden="true" /> Explained by Gemini Nano on this device
              </>
            ) : simplified.source === 'in_cloud' ? (
              <>
                <Cloud size={13} aria-hidden="true" /> Explained by Gemini in the cloud (de-identified text only)
              </>
            ) : (
              <>Plain-language AI unavailable</>
            )}
          </div>
          <p>{simplified.text}</p>
        </div>
      )}

      {confirmCloudExplain && explainWhere === 'cloud' && (
        <div className="explain-confirm" role="group" aria-labelledby="explain-confirm-title">
          <p id="explain-confirm-title" className="explain-confirm-title">
            <Cloud size={14} aria-hidden="true" /> Send to cloud Gemini for a simpler explanation?
          </p>
          <p className="explain-confirm-body">
            Gemini Nano isn’t available in this browser, so the explanation would come from Gemini in the cloud. It would
            receive your documents’ text with personal details already replaced by placeholders ({formatKb(explainRoute?.bytes ?? 0)}) —
            the same text shown in <strong>Privacy check</strong> below. Your answer above is complete without it.
          </p>
          <div className="explain-confirm-actions">
            <button
              ref={sendRef}
              type="button"
              className="btn btn-sm btn-primary-cloud"
              onClick={() => {
                setConfirmCloudExplain(false);
                onSimplify();
              }}
            >
              <Cloud size={14} aria-hidden="true" /> Send de-identified text
            </button>
            <button type="button" className="btn btn-sm" onClick={closeCloudConfirm}>
              Keep it on this device
            </button>
          </div>
        </div>
      )}

      <div className="answer-actions">
        <button
          ref={explainBtnRef}
          type="button"
          className="btn btn-sm"
          onClick={handleExplain}
          disabled={busySimplify}
          aria-expanded={explainWhere === 'cloud' ? confirmCloudExplain : undefined}
        >
          <Sparkles size={14} aria-hidden="true" />
          {busySimplify ? 'Explaining…' : 'Explain it more simply'}
          {!busySimplify && explainWhere === 'device' && <span className="btn-where"> · on this device</span>}
          {!busySimplify && explainWhere === 'cloud' && <span className="btn-where"> · asks first (cloud)</span>}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() =>
            void speakOnDevice(spoken).then((r) =>
              setSpeechNote(r === 'spoken' ? null : r === 'no_local_voice' ? SPEECH_UNAVAILABLE_MESSAGE : 'Read aloud is not supported in this browser.')
            )
          }
        >
          <Volume2 size={14} aria-hidden="true" />
          Read aloud
        </button>
        {confirmedCount > 0 && (
          <button type="button" className="btn btn-sm" onClick={onResetConfirmations}>
            Undo my {confirmedCount} confirmation{confirmedCount === 1 ? '' : 's'}
          </button>
        )}
        <span className="answer-disclaimer">Information to help you respond — not legal advice.</span>
        {speechNote && (
          <p className="field-hint" role="status" style={{ flexBasis: '100%', margin: 0 }}>
            {speechNote}
          </p>
        )}
      </div>
    </section>
  );
}
