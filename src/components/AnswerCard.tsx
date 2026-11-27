import { CheckCircle2, AlertTriangle, AlertOctagon, FileSearch, Sparkles, Volume2, Cpu, Cloud } from 'lucide-react';
import type { CaseAssessment } from '../domain/types';

interface AnswerCardProps {
  assessment: CaseAssessment;
  engineLabel: string;
  simplified: { text: string; source: 'on_device' | 'in_cloud' | 'unavailable' } | null;
  busySimplify: boolean;
  onSimplify: () => void;
}

const STATUS_META: Record<
  CaseAssessment['status'],
  { label: string; icon: typeof CheckCircle2; className: string }
> = {
  likely_meets: { label: 'Looks good — send proof', icon: CheckCircle2, className: 'answer-good' },
  action_needed: { label: 'Action needed', icon: AlertTriangle, className: 'answer-warn' },
  at_risk: { label: 'At risk — act now', icon: AlertOctagon, className: 'answer-bad' },
  review: { label: 'Review', icon: FileSearch, className: 'answer-neutral' },
};

function speak(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.rate = 0.95;
  window.speechSynthesis.speak(utter);
}

export function AnswerCard({ assessment, engineLabel, simplified, busySimplify, onSimplify }: AnswerCardProps) {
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

      {assessment.facts.length > 0 && (
        <dl className="answer-facts">
          {assessment.facts.map((f) => (
            <div key={f.id} className={`answer-fact tone-${f.tone}`}>
              <dt>{f.label}</dt>
              <dd>
                {f.value}
                <span className="answer-fact-source">from {f.source}</span>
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
        {assessment.caveats.length > 0 && (
          <div>
            <h3 className="answer-subhead">Good to know</h3>
            <ul className="answer-caveats">
              {assessment.caveats.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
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

      <div className="answer-actions">
        <button type="button" className="btn btn-sm" onClick={onSimplify} disabled={busySimplify}>
          <Sparkles size={14} aria-hidden="true" />
          {busySimplify ? 'Explaining…' : 'Explain it more simply'}
        </button>
        <button type="button" className="btn btn-sm" onClick={() => speak(spoken)}>
          <Volume2 size={14} aria-hidden="true" />
          Read aloud
        </button>
        <span className="answer-disclaimer">Information to help you respond — not legal advice.</span>
      </div>
    </section>
  );
}
