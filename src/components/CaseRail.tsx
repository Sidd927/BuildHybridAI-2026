import { Plus, FileText, Home, DollarSign, Trash2, CloudCheck, Clock } from 'lucide-react';
import { pickPrimaryDeadline } from '../domain/caseAssessment';
import { withLiveCountdown } from '../domain/mathVerifier';
import type { CaseRecord, CaseTrack } from '../domain/types';

interface CaseRailProps {
  cases: CaseRecord[];
  activeCaseId: string;
  mobileOpen?: boolean;
  onSelectCase: (id: string) => void;
  onNewEmptyCase: () => void;
  onLoadSample: (kind: CaseTrack) => void;
  onDeleteCase: (id: string) => void;
}

const TRACK_ICON: Record<CaseTrack, typeof FileText> = {
  benefits: FileText,
  housing: Home,
  wages: DollarSign,
};

export function CaseRail({
  cases,
  activeCaseId,
  mobileOpen = true,
  onSelectCase,
  onNewEmptyCase,
  onLoadSample,
  onDeleteCase,
}: CaseRailProps) {
  return (
    <nav
      id="case-vault-rail"
      className={`case-rail ${mobileOpen ? '' : 'mobile-collapsed'}`}
      aria-label="Your cases"
    >
      <div className="rail-inner">
        <div>
          <button
            type="button"
            className="btn btn-primary-local btn-block"
            onClick={onNewEmptyCase}
          >
            <Plus size={16} aria-hidden="true" />
            Start my own case
          </button>
        </div>

        <div>
          <h2 className="rail-section-title">Try an example (made-up data)</h2>
          <div className="sample-stack">
            <button
              type="button"
              className="sample-btn"
              onClick={() => onLoadSample('benefits')}
            >
              <FileText size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>Medicaid work-requirement notice</span>
              <span className="sample-btn-tag">Benefits</span>
            </button>
            <button
              type="button"
              className="sample-btn"
              onClick={() => onLoadSample('housing')}
            >
              <Home size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>3-day eviction notice</span>
              <span className="sample-btn-tag">Housing</span>
            </button>
            <button
              type="button"
              className="sample-btn"
              onClick={() => onLoadSample('wages')}
            >
              <DollarSign size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>Overtime pay stub</span>
              <span className="sample-btn-tag">Wages</span>
            </button>
          </div>
        </div>

        <div>
          <h2 className="rail-section-title">Your cases on this device ({cases.length})</h2>
          {cases.length === 0 ? (
            <p className="field-hint">
              No cases yet. Try an example or start your own.
            </p>
          ) : (
            <ul className="case-list">
              {cases.map((c) => {
                const Icon = TRACK_ICON[c.track];
                const urgent = c.triage ? pickPrimaryDeadline(withLiveCountdown(c.triage.deadlines)).primary : undefined;
                const isActive = c.id === activeCaseId;
                return (
                  <li key={c.id} className="case-row">
                    <button
                      type="button"
                      className="case-card-btn"
                      aria-current={isActive ? 'true' : undefined}
                      onClick={() => onSelectCase(c.id)}
                    >
                      <span className="case-card-title">
                        <Icon size={14} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{c.title}</span>
                      </span>
                      <span className="case-card-meta">
                        <span className="mono">{c.documents.length} doc{c.documents.length === 1 ? '' : 's'}</span>
                        {urgent && (
                          <span className={`badge ${urgent.urgency === 'critical' ? 'critical' : 'warning'}`}>
                            <Clock size={11} aria-hidden="true" />
                            {urgent.daysRemaining >= 0 ? `${urgent.daysRemaining}d left` : 'Past due'}
                          </span>
                        )}
                        {c.syncedToFirestoreAt && (
                          <span className="badge cloud">
                            <CloudCheck size={11} aria-hidden="true" />
                            Shared
                          </span>
                        )}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm case-delete-btn"
                      aria-label={`Delete case ${c.title}`}
                      onClick={() => onDeleteCase(c.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rail-trust-footer">
          <strong>Stays on this device</strong>
          <br />
          Your documents are stored only in this browser. Only a de-identified summary can leave — and only when you approve it.
        </div>
      </div>
    </nav>
  );
}
