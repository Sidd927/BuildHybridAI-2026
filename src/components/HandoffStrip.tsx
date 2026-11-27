import { Cpu, EyeOff, Calculator, UserCheck, Cloud, FileCheck2, ArrowRight } from 'lucide-react';
import type { CaseRecord } from '../domain/types';

interface HandoffStripProps {
  activeCase: CaseRecord;
  /** The cloud step was tried and failed. */
  cloudFailed: boolean;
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
export function HandoffStrip({ activeCase, cloudFailed, busyCloud, online, onOpenLedger }: HandoffStripProps) {
  const triage = activeCase.triage;
  if (!triage) return null;
  const events = activeCase.telemetry;
  const research = events.find((e) => e.operation.startsWith('Rules research'));
  const simplify = events.find((e) => e.operation.startsWith('Plain-Language'));
  const hidden = triage.entities.filter((e) => e.enabled).length;
  const sentBytes = events.reduce(
    (n, e) => n + (e.egress && e.egress.destination !== 'none' ? e.egress.bytes : 0),
    0
  );
  const researched = research && research.actualSource === 'in_cloud';
  const queued = research?.actualSource === 'queued_offline' || activeCase.queuedForCloudSync;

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
      detail:
        simplify?.actualSource === 'on_device'
          ? 'Exact math + Nano wording'
          : 'Exact math, no AI',
      state: 'done',
      icon: Calculator,
    },
    {
      id: 'approve',
      zone: 'gate',
      title: 'You approve',
      detail: researched || queued ? 'De-identified brief only' : 'Nothing leaves until you do',
      state: researched || queued ? 'done' : 'waiting',
      icon: UserCheck,
    },
    {
      id: 'research',
      zone: 'cloud',
      title: 'Research the rules',
      detail: researched
        ? `Gemini + Google Search · ${kb(research!.egress?.bytes ?? 0)} sent`
        : busyCloud
          ? 'Gemini is working…'
          : queued
            ? 'Queued until you’re online'
            : cloudFailed
              ? 'Didn’t run — not needed'
              : online
                ? 'Optional'
                : 'Offline — can wait',
      state: researched ? 'done' : busyCloud ? 'running' : cloudFailed ? 'failed' : queued ? 'waiting' : 'skipped',
      icon: Cloud,
    },
    {
      id: 'check',
      zone: 'device',
      title: 'Check the letter',
      detail: researched ? 'Every figure in Gemini’s draft' : 'Every amount and date',
      state: 'done',
      icon: FileCheck2,
    },
  ];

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
