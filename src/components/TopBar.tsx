import { useEffect, useRef, useState } from 'react';
import {
  ShieldCheck,
  Wifi,
  WifiOff,
  Cpu,
  Trash2,
  Activity,
  Download,
  HelpCircle,
  Lock,
  ArrowLeft,
} from 'lucide-react';
import type { DeviceCapabilityStatus } from '../domain/types';

interface TopBarProps {
  capability: DeviceCapabilityStatus;
  online: boolean;
  downloadingPct: number | null;
  inspectorOpen: boolean;
  publicPcMode: boolean;
  onReturnOverview?: () => void;
  onTogglePublicPcMode: () => void;
  onEnableLocalAi: () => void;
  onToggleInspector: () => void;
  onOpenPurgeDialog: () => void;
}

export function TopBar({
  capability,
  online,
  downloadingPct,
  inspectorOpen,
  publicPcMode,
  onReturnOverview,
  onTogglePublicPcMode,
  onEnableLocalAi,
  onToggleInspector,
  onOpenPurgeDialog,
}: TopBarProps) {
  const [guideOpen, setGuideOpen] = useState(false);
  const guideDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = guideDialogRef.current;
    if (!dialog) return;
    if (guideOpen && !dialog.open) dialog.showModal();
    else if (!guideOpen && dialog.open) dialog.close();
  }, [guideOpen]);

  const localBadgeClass =
    capability.textAvailability === 'available' ? 'status-pill local' : 'status-pill warn';

  return (
    <header className="top-bar">
      <div className="brand-group">
        {onReturnOverview && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={onReturnOverview}
            aria-label="Return to ShieldDocket Overview"
            title="Return to product overview"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Overview</span>
          </button>
        )}
        <div className="brand-mark" aria-hidden="true">
          <ShieldCheck size={20} />
        </div>
        <div>
          <div className="brand-title-row">
            <h1 className="brand-title">ShieldDocket</h1>
            <span className="brand-kicker">Hybrid AI</span>
          </div>
          <p className="brand-subtitle">
            Answer the notice. Keep your identity.
          </p>
        </div>
      </div>

      <div className="topbar-controls">
        <div className="status-cluster" role="status" aria-live="polite">
          <span className={localBadgeClass}>
            <Cpu size={14} aria-hidden="true" />
            {capability.textAvailability === 'available'
              ? 'On-device AI: ready'
              : capability.textAvailability === 'downloadable'
                ? 'On-device AI: download available'
                : capability.textAvailability === 'downloading'
                  ? `On-device AI: downloading ${downloadingPct ?? 0}%`
                  : null}
            {capability.textAvailability === 'unavailable' && (
              <>
                <span className="label-long">On-device AI: off · rules engine</span><span className="label-short" aria-hidden="true">Nano off · rules</span>
              </>
            )}
          </span>

          {capability.textAvailability === 'unavailable' && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setGuideOpen(true)}
              aria-label="How to turn on Gemini Nano in Chrome"
            >
              <HelpCircle size={14} aria-hidden="true" />
              Turn on
            </button>
          )}

          {(capability.textAvailability === 'downloadable' ||
            capability.textAvailability === 'downloading') && (
            <button
              type="button"
              className="btn btn-sm btn-primary-local"
              onClick={onEnableLocalAi}
              disabled={downloadingPct !== null}
            >
              <Download size={14} aria-hidden="true" />
              {downloadingPct !== null ? `Downloading ${downloadingPct}%` : 'Download Gemini Nano'}
            </button>
          )}

          <span className={online ? 'status-pill cloud' : 'status-pill warn'}>
            {online ? <Wifi size={14} aria-hidden="true" /> : <WifiOff size={14} aria-hidden="true" />}
            {online ? 'Online' : 'Offline — on-device only'}
          </span>
        </div>

        <span className="topbar-divider" aria-hidden="true" />

        <div className="status-cluster">
          <button
            type="button"
            className="btn btn-sm"
            aria-pressed={publicPcMode}
            onClick={onTogglePublicPcMode}
            title="On a library or shared computer: keep cases in memory only, never on disk"
          >
            <Lock size={14} aria-hidden="true" />
            {publicPcMode ? (
              <><span className="label-long">Shared computer: on</span><span className="label-short" aria-hidden="true">Shared PC: on</span></>
            ) : (
              <><span className="label-long">Shared computer?</span><span className="label-short" aria-hidden="true">Shared PC?</span></>
            )}
          </button>

          <button
            type="button"
            className="btn btn-sm"
            aria-expanded={inspectorOpen}
            aria-controls="hybrid-inspector-aside"
            onClick={onToggleInspector}
          >
            <Activity size={14} aria-hidden="true" />
            {inspectorOpen ? (
              <><span className="label-long">Hide privacy ledger</span><span className="label-short" aria-hidden="true">Hide ledger</span></>
            ) : (
              <><span className="label-long">Privacy ledger</span><span className="label-short" aria-hidden="true">Ledger</span></>
            )}
          </button>

          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={onOpenPurgeDialog}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span className="label-long">Erase everything</span><span className="label-short" aria-hidden="true">Erase all</span>
          </button>
        </div>
      </div>

      <dialog
        ref={guideDialogRef}
        aria-labelledby="chrome-ai-guide-title"
        onClose={() => {
          if (guideDialogRef.current) guideDialogRef.current.returnValue = '';
          setGuideOpen(false);
        }}
      >
        <p className="stage-eyebrow">Optional · on-device AI</p>
        <h2 id="chrome-ai-guide-title" className="panel-title">
          Turn on Gemini Nano in Chrome
        </h2>
        <p className="field-hint">
          This browser reports the Prompt API (<code className="mono">LanguageModel</code>) as{' '}
          <strong className="mono">{capability.textAvailability}</strong>. ShieldDocket still works without it: personal
          details are found by its on-device rule engine and never sent to the cloud. With Gemini Nano, ShieldDocket can also
          read document photos and catch names the rules miss — still entirely on this device.
        </p>
        <ol className="guide-step-list">
          <li>Use <strong>Google Chrome Desktop v139+</strong>.</li>
          <li>
            Open <code className="mono">chrome://flags/#prompt-api-for-gemini-nano-multimodal-input</code> and set it to <strong>Enabled</strong>.
          </li>
          <li>Relaunch Chrome and click <strong>Download Gemini Nano</strong> in the top bar (one-time download).</li>
        </ol>
        <form method="dialog" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.15rem' }}>
          <button type="submit" value="close" className="btn btn-primary-local" autoFocus>
            Got it
          </button>
        </form>
      </dialog>
    </header>
  );
}
