import { ExternalLink, CheckSquare, Square, FileCheck2, Scale, Search, AlertTriangle, Globe } from 'lucide-react';
import type { CaseRecord } from '../domain/types';

interface StepGroundedPlanProps {
  activeCase: CaseRecord;
  onToggleChecklistItem: (itemId: string) => void;
  onProceedToPacket: () => void;
}

export function StepGroundedPlan({
  activeCase,
  onToggleChecklistItem,
  onProceedToPacket,
}: StepGroundedPlanProps) {
  const grounded = activeCase.grounded;

  if (!grounded) {
    return (
      <section className="panel">
        <p className="stage-eyebrow cloud">Step 3 · Optional</p>
        <h2 className="panel-title">Rules research</h2>
        <p className="field-hint">
          In “Your answer”, approve the de-identified brief to have Gemini research the rules and free legal help for
          your city and state.
        </p>
      </section>
    );
  }

  const completedCount = grounded.actionChecklist.filter((c) => c.completed).length;

  return (
    <section aria-labelledby="step-grounded-heading">
      <div className="stage-heading-block">
        <div>
          <p className="stage-eyebrow cloud">Step 3 · Cloud AI · {activeCase.jurisdiction}</p>
          <h2 id="step-grounded-heading" className="panel-title">
            Rules &amp; next steps
          </h2>
          <p className="stage-lead">
            Written by <span className="mono">{grounded.modelUsed}</span> from your de-identified brief. Your answer in
            Step 2 came from exact math on your device; this page adds context.
          </p>
        </div>
        <span className="badge cloud">No names or IDs sent</span>
      </div>

      {grounded.groundingStatus === 'web_grounded' ? (
        <p role="note" className="advisory-note grounding-ok">
          <Globe size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Checked against {grounded.citations.length} web source{grounded.citations.length === 1 ? '' : 's'} found by
            Google Search. Open the sources below to confirm anything important.
          </span>
        </p>
      ) : (
        <p role="note" className="advisory-note grounding-warn">
          <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            <strong>Not web-verified.</strong>{' '}
            {grounded.groundingStatus === 'search_unavailable'
              ? 'Google Search was unavailable for this request (it needs a billing-enabled project), so Gemini answered from general knowledge.'
              : 'Gemini returned no web sources for this request.'}{' '}
            Treat the rules below as general guidance and confirm them with the agency or legal aid.
          </span>
        </p>
      )}

      <p role="note" className="advisory-note">
        <Scale size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <span>{grounded.disclaimer}</span>
      </p>

      <div className="panel">
        <div className="counsel-grid">
          <article className="counsel-card">
            <h3>What&apos;s going on</h3>
            <p>{grounded.situationOverview}</p>
          </article>
          <article className="counsel-card">
            <h3>Rules that may apply</h3>
            <p>{grounded.applicableRulesSummary}</p>
          </article>
          <article className="counsel-card">
            <h3>Free help</h3>
            <p>{grounded.legalAidGuidance}</p>
          </article>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h3 className="section-subhead" style={{ margin: 0 }}>
            Checklist
          </h3>
          <span className="badge pass mono">
            {completedCount} / {grounded.actionChecklist.length} done
          </span>
        </div>

        <ul className="checklist-stack">
          {grounded.actionChecklist.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="case-card-btn"
                aria-pressed={Boolean(item.completed)}
                onClick={() => onToggleChecklistItem(item.id)}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
                  {item.completed ? (
                    <CheckSquare size={17} color="#0B6E5C" aria-hidden="true" />
                  ) : (
                    <Square size={17} aria-hidden="true" />
                  )}
                  <span className={`badge ${item.priority === 'immediate' ? 'critical' : 'warning'}`}>
                    {item.priority.replace('_', ' ')}
                  </span>
                  <span style={{ textDecoration: item.completed ? 'line-through' : 'none' }}>
                    {item.title}
                  </span>
                </span>
                <span className="field-hint" style={{ paddingInlineStart: '1.65rem' }}>
                  {item.detail}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="panel">
        <h3 className="section-subhead">
          Sources from Google Search ({grounded.citations.length})
        </h3>

        {grounded.webSearchQueries && grounded.webSearchQueries.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.85rem' }}>
            {grounded.webSearchQueries.map((q) => (
              <span key={q} className="badge cloud">
                <Search size={11} aria-hidden="true" />
                {q}
              </span>
            ))}
          </div>
        )}

        {grounded.citations.length === 0 ? (
          <p className="field-hint">
            {grounded.groundingStatus === 'search_unavailable'
              ? 'No sources: Google Search grounding was unavailable for this project (billing required), so nothing above is web-verified.'
              : 'No web sources were returned for this request.'}
          </p>
        ) : (
          <ul className="citation-list">
            {grounded.citations.map((c) => (
              <li key={c.url}>
                <a
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="citation-link-card"
                >
                  <span>{c.title}</span>
                  <ExternalLink size={13} aria-hidden="true" style={{ flexShrink: 0 }} />
                </a>
              </li>
            ))}
          </ul>
        )}

        {grounded.searchEntryPointHtml && (
          <div style={{ marginTop: '1rem' }}>
            <div className="rail-section-title">Google Search Suggestions</div>
            <iframe
              title="Google Search grounding suggestions"
              sandbox="allow-popups allow-popups-to-escape-sandbox"
              srcDoc={grounded.searchEntryPointHtml}
              style={{
                inlineSize: '100%',
                minBlockSize: '64px',
                border: '1px solid var(--border-hairline)',
                borderRadius: 'var(--radius-sm)',
                background: '#FFFFFF',
              }}
            />
          </div>
        )}

        <div style={{ marginTop: '1.2rem' }}>
          <button type="button" className="btn btn-primary-local" onClick={onProceedToPacket}>
            <FileCheck2 size={16} aria-hidden="true" />
            Make my response letter
          </button>
        </div>
      </div>
    </section>
  );
}
