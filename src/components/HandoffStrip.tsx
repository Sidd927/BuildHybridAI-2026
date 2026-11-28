import { Cpu, EyeOff, Calculator, UserCheck, Cloud, FileCheck2, ArrowRight, Sparkles } from 'lucide-react';
import type { CaseRecord, TelemetryEvent } from '../domain/types';

interface HandoffStripProps {
  activeCase: CaseRecord;
  busyCloud: boolean;
  online: boolean;
  onOpenLedger: () => void;
}

type NodeState = 'done' | 'waiting' | 'skipped' | 'failed' | 'running';

interface Node {
  id: string;
  zone: 'device' | 'gate' | 'cloud';
  title: string;
  detail: string;
  state: NodeState;
  icon: typeof Cpu;
}

function kb(bytes: number): string {
  return bytes < 1024 ? `${bytes} bytes` : `${(bytes / 1024).toFixed(1)} KB`;
}

/**
 * The on-device / cloud handoff for this case, built from the privacy ledger: which steps ran on this
 * device, where the person's approval sits, what (if anything) went to cloud Gemini, and how much.
 */
export function HandoffStrip({ activeCase, busyCloud, online, onOpenLedger }: HandoffStripProps) {
  const triage = activeCase.triage;
  if (!triage) return null;
  // Newest first. Every state below comes from what actually ran (the ledger), never from configuration.
  const events = activeCase.telemetry;
  const isResearch = (e: TelemetryEvent) => e.operation.startsWith('Rules research');
  const isExplain = (e: TelemetryEvent) => e.operation.startsWith('Plain-Language');
  const toCloudAi = (e: TelemetryEvent) => e.egress?.destination === 'firebase_ai_cloud';

  const researchOk = events.find((e) => isResearch(e) && toCloudAi(e) && e.outcome !== 'failed');
  const researched = Boolean(researchOk && activeCase.grounded);
  const researchFailed = !researched && events.find(isResearch)?.outcome === 'failed';
  const queued = !researched && (events.find(isResearch)?.actualSource === 'queued_offline' || activeCase.queuedForCloudSync);
  const researchBytes = events.filter((e) => isResearch(e) && toCloudAi(e)).reduce((n, e) => n + (e.egress?.bytes ?? 0), 0);

  const explainOnDevice = events.find((e) => isExplain(e) && e.actualSource === 'on_device' && e.outcome !== 'failed');
  const explainCloud = events.filter((e) => isExplain(e) && toCloudAi(e));
  const explainCloudOk = explainCloud.find((e) => e.outcome !== 'failed');
  const explainBytes = explainCloud.reduce((n, e) => n + (e.egress?.bytes ?? 0), 0);

  const hidden = triage.entities.filter((e) => e.enabled).length;
  const sentBytes = events.reduce(
    (n, e) => n + (e.egress && e.egress.destination !== 'none' ? e.egress.bytes : 0),
    0
  );
  const approvedSomething = sentBytes > 0 || queued;
  const grounding = activeCase.grounded?.groundingStatus;
  const researchEngine =
    grounding === 'web_grounded' ? 'Gemini + Google Search' : grounding === 'search_unavailable' ? 'Gemini, no web search' : 'Gemini, no web sources';

  const nodes: Node[] = [
    {
      id: 'read',
      zone: 'device',
      title: 'Read your documents',
      detail: triage.inferenceSource === 'on_device' ? 'Gemini Nano' : 'Text & PDF reader',
      state: 'done',
      icon: Cpu,
    },
    {
      id: 'hide',
      zone: 'device',
      title: 'Hide personal details',
      detail: `${hidden} found and hidden`,
      state: 'done',
      icon: EyeOff,
    },
    {
      id: 'answer',
      zone: 'device',
      title: 'Work out your answer',
      detail: explainOnDevice ? 'Exact math + Nano wording' : 'Exact math, no AI',
      state: 'done',
      icon: Calculator,
    },
    {
      id: 'approve',
      zone: 'gate',
      title: 'You approve',
      detail: approvedSomething ? 'De-identified text only' : 'Nothing leaves until you do',
      state: approvedSomething ? 'done' : 'waiting',
      icon: UserCheck,
    },
  ];

  if (explainCloud.length > 0) {
    nodes.push({
      id: 'explain',
      zone: 'cloud',
      title: 'Explain it simply',
      detail: explainCloudOk
        ? `Gemini Flash-Lite (Nano unavailable) · ${kb(explainBytes)} sent`
        : `Tried · no answer · ${kb(explainBytes)} sent`,
      state: explainCloudOk ? 'done' : 'failed',
      icon: Sparkles,
    });
  }

  nodes.push(
    {
      id: 'research',
      zone: 'cloud',
      title: 'Research the rules',
      detail: researched
        ? `${researchEngine} · ${kb(researchBytes)} sent`
        : busyCloud
          ? 'Gemini is working…'
          : researchFailed
            ? `Tried · no answer · ${kb(researchBytes)} sent`
            : queued
              ? 'Queued until you’re online'
              : online
                ? 'Optional'
                : 'Offline — can wait',
      state: researched ? 'done' : busyCloud ? 'running' : researchFailed ? 'failed' : queued ? 'waiting' : 'skipped',
      icon: Cloud,
    },
    {
      id: 'check',
      zone: 'device',
      title: 'Check the letter',
      // Runs when the letter is made (Step 4) — shown as still to come, not as done
      detail: researched ? 'Every figure, incl. Gemini’s draft' : 'Every amount, date, and link',
      state: 'waiting',
      icon: FileCheck2,
    }
  );

  return (
    <section className="handoff" aria-labelledby="handoff-title">
      <div className="handoff-head">
        <h3 id="handoff-title" className="handoff-title">
          Where your case was handled
        </h3>
        <button type="button" className="handoff-ledger" onClick={onOpenLedger}>
          {sentBytes === 0 ? 'Nothing has left this device' : `${kb(sentBytes)} left this device, de-identified`}
          <span aria-hidden="true"> · </span>
          <span className="handoff-ledger-link">
            See exactly what <ArrowRight size={12} aria-hidden="true" />
          </span>
        </button>
      </div>
      <ol className="handoff-track">
        {nodes.map((n) => {
          const Icon = n.icon;
          return (
            <li key={n.id} className="handoff-node" data-zone={n.zone} data-state={n.state}>
              <span className="handoff-icon" aria-hidden="true">
                <Icon size={14} />
              </span>
              <span className="handoff-text">
                <span className="handoff-node-title">{n.title}</span>
                <span className="handoff-node-detail">
                  <span className="visually-hidden">
                    {n.zone === 'cloud' ? 'Cloud: ' : n.zone === 'gate' ? 'Your decision: ' : 'On this device: '}
                  </span>
                  {n.detail}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="handoff-legend" aria-hidden="true">
        <span className="handoff-legend-item">
          <span className="handoff-key" data-zone="device" /> On this device — sees your real documents
        </span>
        <span className="handoff-legend-item">
          <span className="handoff-key" data-zone="cloud" /> Cloud — sees only the de-identified brief, after you approve
        </span>
      </p>
    </section>
  );
}
