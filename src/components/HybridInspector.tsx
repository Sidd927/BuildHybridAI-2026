import { Cloud, Cpu, Shield, Database, Activity } from 'lucide-react';
import type { TelemetryEvent } from '../domain/types';
import type { AppCheckMode } from '../lib/firebase';
import { DATA_TIER_LABEL, INFERENCE_POLICY } from '../domain/inferencePolicy';

interface HybridInspectorProps {
  events: TelemetryEvent[];
  appCheckMode?: AppCheckMode;
  firebaseConfigured?: boolean;
  localAiReady?: boolean;
  online: boolean;
  piiHiddenCount: number;
}

const MODE_LABEL: Record<string, string> = {
  only_on_device: 'ONLY_ON_DEVICE',
  prefer_on_device: 'PREFER_ON_DEVICE',
  prefer_in_cloud: 'PREFER_IN_CLOUD',
  only_in_cloud: 'ONLY_IN_CLOUD',
};

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  return `${(n / 1024).toFixed(1)} KB`;
}

function destinationMeta(ev: TelemetryEvent): { label: string; className: string; Icon: typeof Cloud } {
  const dest = ev.egress?.destination ?? (ev.actualSource === 'in_cloud' ? 'firebase_ai_cloud' : 'none');
  const failed = ev.outcome === 'failed';
  if (dest === 'firebase_ai_cloud')
    return failed
      ? { label: 'Sent to Gemini · no answer', className: 'warning', Icon: Cloud }
      : { label: 'Sent to Gemini (cloud)', className: 'obsidian-cloud', Icon: Cloud };
  if (dest === 'cloud_firestore') return { label: 'Saved to Firestore', className: 'obsidian-cloud', Icon: Database };
  if (ev.actualSource === 'on_device')
    return failed
      ? { label: 'On-device · Gemini Nano · failed', className: 'warning', Icon: Cpu }
      : { label: 'On-device · Gemini Nano', className: 'obsidian-local', Icon: Cpu };
  return { label: 'On-device · rule engine', className: 'obsidian-local', Icon: Shield };
}

export function HybridInspector({
  events,
  appCheckMode = 'unconfigured',
  firebaseConfigured = false,
  localAiReady = false,
  online,
  piiHiddenCount,
}: HybridInspectorProps) {
  const cloudBytes = events.reduce((n, e) => n + (e.egress?.destination !== 'none' ? e.egress?.bytes ?? 0 : 0), 0);
  // Cloud status is what happened on the last request, not what is configured
  const lastCloudAi = events.find((e) => e.egress?.destination === 'firebase_ai_cloud');
  const cloudStatus = !firebaseConfigured
    ? 'not configured'
    : !online
      ? 'offline'
      : !lastCloudAi
        ? 'set up · not used for this case'
        : lastCloudAi.outcome === 'failed'
          ? 'last request got no answer'
          : 'answered the last request';
  const cloudDotOn = firebaseConfigured && online && lastCloudAi?.outcome !== 'failed';

  return (
    <aside id="hybrid-inspector-aside" className="inspector-pane" aria-label="Privacy ledger and AI routing">
      <div className="inspector-inner" tabIndex={0} role="region" aria-label="Privacy ledger details">
        <div className="inspector-header">
          <h2 className="inspector-title">
            <Activity size={16} aria-hidden="true" />
            Privacy ledger
          </h2>
          <span className="badge obsidian-local mono">{events.length} events</span>
        </div>

        <div className="ledger-totals">
          <div>
            <span className="ledger-total-num mono">0 B</span>
            <span className="ledger-total-label">raw document text sent anywhere</span>
          </div>
          <div>
            <span className="ledger-total-num mono">{formatBytes(cloudBytes)}</span>
            <span className="ledger-total-label">de-identified text sent (you approved)</span>
          </div>
          <div>
            <span className="ledger-total-num mono">{piiHiddenCount}</span>
            <span className="ledger-total-label">personal details hidden</span>
          </div>
        </div>

        <h3 className="inspector-kicker">How AI is routed</h3>
        <ul className="route-table" aria-label="Sensitivity-gated routing policy">
          {Object.values(INFERENCE_POLICY).map((route) => (
            <li key={route.task}>
              <div className="route-row-head">
                <span>{route.title}</span>
                <span className={`route-mode mono ${route.tier === 'raw_private' ? 'local' : route.mode === 'only_in_cloud' ? 'cloud' : 'hybrid'}`}>
                  {MODE_LABEL[route.mode]}
                </span>
              </div>
              <div className="route-row-meta">
                Input: {DATA_TIER_LABEL[route.tier]} · Fallback:{' '}
                {route.fallback === 'deterministic_engine'
                  ? 'on-device rule engine'
                  : route.fallback === 'cloud_gemini'
                    ? 'cloud Gemini (after guard)'
                    : 'local letter template'}
              </div>
            </li>
          ))}
        </ul>

        <div className="inspector-card engine-status mono">
          <div>
            <span className={`dot ${localAiReady ? 'on' : 'off'}`} aria-hidden="true" /> Gemini Nano:{' '}
            {localAiReady ? 'ready on this device' : 'not available in this browser'}
          </div>
          <div>
            <span className={`dot ${cloudDotOn ? 'on' : 'off'}`} aria-hidden="true" /> Cloud Gemini: {cloudStatus}
          </div>
          <div>
            <span className={`dot ${appCheckMode !== 'unconfigured' ? 'on' : 'off'}`} aria-hidden="true" /> App Check:{' '}
            {appCheckMode === 'debug-token'
              ? 'debug provider (local dev)'
              : appCheckMode === 'recaptcha-enterprise'
                ? 'reCAPTCHA Enterprise'
                : appCheckMode === 'recaptcha-v3'
                  ? 'reCAPTCHA v3'
                  : 'not set up'}
          </div>
        </div>

        <h3 className="inspector-kicker">Activity</h3>
        {events.length === 0 ? (
          <p className="inspector-hint">
            Every AI call and cloud write for this case appears here, with exactly how many bytes left the device and a
            SHA-256 of the payload you can match against DevTools.
          </p>
        ) : (
          <ul className="inspector-trace-list">
            {events.map((ev) => {
              const { label, className, Icon } = destinationMeta(ev);
              const sent = ev.egress && ev.egress.destination !== 'none';
              return (
                <li key={ev.id} className="inspector-trace-item">
                  <div className="trace-head">
                    <span className={`badge ${className}`}>
                      <Icon size={12} aria-hidden="true" />
                      {label}
                    </span>
                    <span className="mono trace-latency">{ev.latencyMs} ms</span>
                  </div>
                  <div className="trace-op">{ev.operation}</div>
                  <div className="inspector-hint mono trace-meta">
                    Mode: {MODE_LABEL[ev.requestedMode] ?? ev.requestedMode}
                    <br />
                    Model: {ev.model}
                    <br />
                    Sent: {sent ? formatBytes(ev.egress!.bytes) : '0 B'}
                    {sent && ev.outcome === 'failed' ? ' (refused or unanswered — still counted)' : ''} · Hidden details:{' '}
                    {ev.piiItemsWithheld}
                    {ev.egress?.sha256 && (
                      <>
                        <br />
                        SHA-256: {ev.egress.sha256.slice(0, 16)}…
                      </>
                    )}
                  </div>
                  {ev.note && <p className="inspector-hint trace-note">{ev.note}</p>}
                  {sent && ev.egress?.payload && (
                    <details className="trace-payload">
                      <summary>View exact payload sent</summary>
                      <pre>{ev.egress.payload}</pre>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
