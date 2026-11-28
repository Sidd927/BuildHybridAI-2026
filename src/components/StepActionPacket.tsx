import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Printer,
  Copy,
  Check,
  Share2,
  Lock,
  Volume2,
  Eye,
  ShieldAlert,
  BadgeCheck,
  AlertTriangle,
  Cloud,
  Cpu,
  PencilLine,
  Undo2,
} from 'lucide-react';
import { rehydrateText } from '../domain/piiAirlock';
import { buildResponseLetter } from '../domain/responseLetter';
import { checkLetterFigures } from '../domain/claimCheck';
import { SPEECH_UNAVAILABLE_MESSAGE, speakOnDevice } from '../lib/speech';
import type { CaseAssessment, CaseRecord, LetterFigure } from '../domain/types';

interface StepActionPacketProps {
  activeCase: CaseRecord;
  assessment: CaseAssessment;
  online: boolean;
  firebaseConfigured: boolean;
  onSyncFirestoreAndShare: () => Promise<void>;
  onOpenIntakePreview: () => void;
  syncing: boolean;
  syncError: string | null;
}

/** How unverifiable references are labeled in the figure check. */
const KIND_NOTE: Partial<Record<LetterFigure['kind'], string>> = {
  link: '(web link)',
  phone: '(phone number)',
  citation: '(legal citation — check it with legal aid)',
};

type LetterSource = 'verified' | 'gemini';

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function StepActionPacket({
  activeCase,
  assessment,
  online,
  firebaseConfigured,
  onSyncFirestoreAndShare,
  onOpenIntakePreview,
  syncing,
  syncError,
}: StepActionPacketProps) {
  const [showPersonal, setShowPersonal] = useState(true);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [shareCopied, setShareCopied] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  // The person's own edits: kept only in this tab (never saved or sent), and re-checked like any letter
  const [editedLetter, setEditedLetter] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const shareTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
    };
  }, []);

  const entities = useMemo(() => activeCase.triage?.entities ?? [], [activeCase.triage]);
  const documents = activeCase.documents;

  const verifiedLetter = useMemo(
    () => buildResponseLetter({ track: activeCase.track, assessment, entities, documents, exemptions: activeCase.exemptions }),
    [activeCase.track, assessment, entities, documents]
  );
  const geminiLetter = activeCase.grounded?.draftResponseLetterTemplate?.trim() || '';

  const evidence = useMemo(
    () => [
      ...documents.map((d) => d.rawText),
      ...(activeCase.triage?.mathFindings ?? []).map((m) => `${m.expectedOrRequired} ${m.observed} ${m.explanation}`),
      ...assessment.letterPoints,
    ],
    [documents, activeCase.triage, assessment]
  );
  const knownPlaceholders = useMemo(() => Object.keys(activeCase.tokenVault ?? {}), [activeCase.tokenVault]);
  // Links in Gemini's draft count as checked only if Google Search grounding actually returned that site
  const trustedHosts = useMemo(
    () =>
      (activeCase.grounded?.citations ?? []).flatMap((c) => {
        try {
          return [new URL(c.url).hostname];
        } catch {
          return [];
        }
      }),
    [activeCase.grounded]
  );

  const geminiCheck = useMemo(
    () =>
      geminiLetter
        ? checkLetterFigures(geminiLetter, evidence, { knownPlaceholders, trustedDates: [todayIso()], trustedHosts })
        : null,
    [geminiLetter, evidence, knownPlaceholders, trustedHosts]
  );
  const geminiClean = Boolean(
    geminiCheck && geminiCheck.figures.every((f) => f.verified) && geminiCheck.unknownPlaceholders.length === 0
  );

  const [source, setSource] = useState<LetterSource>(geminiLetter && geminiClean ? 'gemini' : 'verified');
  useEffect(() => {
    setSource(geminiLetter && geminiClean ? 'gemini' : 'verified');
  }, [geminiLetter, geminiClean]);

  const template = source === 'gemini' && geminiLetter ? geminiLetter : verifiedLetter;
  const check = useMemo(
    () =>
      editedLetter !== null
        ? checkLetterFigures(editedLetter, evidence, { knownPlaceholders, trustedDates: [todayIso()], trustedHosts })
        : source === 'gemini' && geminiCheck
          ? geminiCheck
          : checkLetterFigures(verifiedLetter, evidence, { knownPlaceholders, trustedDates: [todayIso()] }),
    [editedLetter, source, geminiCheck, verifiedLetter, evidence, knownPlaceholders, trustedHosts]
  );

  // SSNs and bank numbers are never written back into correspondence, even locally
  const personalLetter = rehydrateText(template, activeCase.tokenVault, { blockPrefixes: ['SSN', 'BANK'] });
  const generatedLetter = showPersonal ? personalLetter : template;
  const displayedLetter = editedLetter ?? generatedLetter;
  const unverified = check.figures.filter((f) => !f.verified);

  async function writeTextSafely(
    value: string,
    setStatus: (s: 'idle' | 'copied' | 'failed') => void,
    timerRef: { current: number | null }
  ) {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(value);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
    timerRef.current = window.setTimeout(() => {
      setStatus('idle');
      timerRef.current = null;
    }, 2400);
  }

  async function handleSpeak() {
    const result = await speakOnDevice(displayedLetter);
    setSpeechNote(result === 'spoken' ? null : result === 'no_local_voice' ? SPEECH_UNAVAILABLE_MESSAGE : 'Read aloud is not supported in this browser.');
  }

  const shareUrl = activeCase.firestoreShareCode
    ? `${window.location.origin}/?intake=${activeCase.firestoreShareCode}`
    : '';

  return (
    <section aria-labelledby="step-packet-heading" className="step-stack">
      <div className="stage-heading-block no-print">
        <div>
          <p className="stage-eyebrow">Step 4 · Assembled on this device</p>
          <h2 id="step-packet-heading" className="panel-title">
            Your response letter
          </h2>
          <p className="stage-lead">
            Your name, address, and case number are filled in here in your browser — they were never sent anywhere.
          </p>
        </div>
        <span className="badge pass">
          <Lock size={12} aria-hidden="true" />
          Personal details added locally
        </span>
      </div>

      <div className="panel">
        {(assessment.status === 'needs_confirmation' || assessment.status === 'review') && (
          <p className="advisory-note grounding-warn no-print" role="note">
            <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              {assessment.status === 'needs_confirmation'
                ? 'Some numbers are not confirmed yet, so this letter leaves them out. Confirm them in “Your answer” to include them.'
                : 'ShieldDocket could not confirm enough from your documents to argue a specific point, so this letter only encloses your records.'}
            </span>
          </p>
        )}
        {geminiLetter && (
          <div className="segmented no-print" role="radiogroup" aria-label="Letter version">
            <button type="button" role="radio" aria-checked={source === 'verified'} disabled={editedLetter !== null} onClick={() => setSource('verified')}>
              <Cpu size={14} aria-hidden="true" /> Rule-based letter (on-device)
            </button>
            <button type="button" role="radio" aria-checked={source === 'gemini'} disabled={editedLetter !== null} onClick={() => setSource('gemini')}>
              <Cloud size={14} aria-hidden="true" /> Gemini draft (from de-identified brief)
            </button>
          </div>
        )}

        <div className={`figure-check no-print ${unverified.length === 0 && check.unknownPlaceholders.length === 0 ? 'ok' : 'warn'}`} role="status">
          {unverified.length === 0 && check.unknownPlaceholders.length === 0 ? (
            <>
              <BadgeCheck size={18} aria-hidden="true" />
              <div>
                <strong>Figure check passed:</strong> all {check.figures.length} amounts, hours, dates, and references in
                this letter match your documents{source === 'gemini' && trustedHosts.length > 0 ? ', the web sources Google Search returned,' : ''} or the verified math.
              </div>
            </>
          ) : (
            <>
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <strong>Check before sending:</strong>{' '}
                {unverified.length > 0 && (
                  <>
                    {unverified.length} item{unverified.length === 1 ? '' : 's'} not found in your documents (
                    {unverified.map((f) => (KIND_NOTE[f.kind] ? `${f.text} ${KIND_NOTE[f.kind]}` : f.text)).join(', ')}).{' '}
                  </>
                )}
                {check.unknownPlaceholders.length > 0 && (
                  <>Unknown placeholder{check.unknownPlaceholders.length === 1 ? '' : 's'}: {check.unknownPlaceholders.join(', ')}. </>
                )}
                {source === 'gemini' && 'The rule-based letter only uses verified figures and adds no links or legal citations.'}
              </div>
            </>
          )}
        </div>

        <div className="no-print packet-toolbar">
          <button type="button" className="btn btn-sm btn-primary-local" onClick={() => window.print()}>
            <Printer size={14} aria-hidden="true" />
            Print / save as PDF
          </button>
          <button type="button" className="btn btn-sm" onClick={() => writeTextSafely(displayedLetter, setCopyStatus, copyTimerRef)}>
            {copyStatus === 'copied' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            {copyStatus === 'copied' ? 'Copied' : copyStatus === 'failed' ? 'Copy failed' : 'Copy text'}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => void handleSpeak()}>
            <Volume2 size={14} aria-hidden="true" />
            Read aloud
          </button>
          <button
            type="button"
            className="btn btn-sm"
            aria-pressed={!showPersonal}
            disabled={editedLetter !== null}
            onClick={() => setShowPersonal((v) => !v)}
          >
            <Eye size={14} aria-hidden="true" />
            {showPersonal ? 'Show placeholder version' : 'Show my details'}
          </button>
          {editedLetter === null ? (
            <button type="button" className="btn btn-sm" onClick={() => setEditedLetter(generatedLetter)}>
              <PencilLine size={14} aria-hidden="true" />
              Edit letter
            </button>
          ) : (
            <button type="button" className="btn btn-sm" onClick={() => setEditedLetter(null)}>
              <Undo2 size={14} aria-hidden="true" />
              Discard my edits
            </button>
          )}
          <span className="visually-hidden" role="status">
            {copyStatus === 'copied'
              ? 'Letter copied to clipboard.'
              : copyStatus === 'failed'
                ? 'Clipboard access blocked; select the letter text or use Print.'
                : shareCopied === 'copied'
                  ? 'Share link copied.'
                  : ''}
          </span>
        </div>

        {speechNote && (
          <p className="field-hint no-print" role="status" style={{ marginTop: '-0.4rem' }}>
            {speechNote}
          </p>
        )}

        {editedLetter !== null && (
          <div className="no-print field letter-editor">
            <label htmlFor="letter-editor">
              Your letter — edit anything. The check above re-runs as you type.
            </label>
            <textarea
              id="letter-editor"
              className="letter-editor-input"
              value={editedLetter}
              onChange={(e) => setEditedLetter(e.target.value)}
              rows={18}
              spellCheck
            />
            <p className="field-hint" style={{ margin: 0 }}>
              Edits stay in this browser tab only — they aren’t saved or sent anywhere. Print or copy when you’re done.
            </p>
          </div>
        )}
        <div className={`folio-sheet-frame${editedLetter !== null ? ' print-only' : ''}`}>
          <div className="print-letter-sheet">{displayedLetter}</div>
        </div>
        <p className="field-hint no-print" style={{ marginTop: '0.75rem' }}>
          Read it over before you send it. ShieldDocket helps you prepare paperwork; it is not a lawyer and this is not legal advice.
        </p>
      </div>

      <div className="panel no-print">
        <div className="panel-header">
          <div>
            <h3 className="section-subhead" style={{ marginBottom: '0.25rem' }}>
              Get help from a caseworker or legal aid
            </h3>
            <p className="field-hint" style={{ margin: 0 }}>
              Create a private link that shows only the de-identified summary, dates, and verified math — no names, addresses,
              ID numbers, or documents.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="button" className="btn" disabled={!activeCase.triage} onClick={onOpenIntakePreview}>
              <Eye size={15} aria-hidden="true" />
              Preview what they’ll see
            </button>
            <button
              type="button"
              className="btn btn-primary-cloud"
              disabled={syncing || !firebaseConfigured || !online || !activeCase.triage}
              onClick={onSyncFirestoreAndShare}
            >
              <Share2 size={15} aria-hidden="true" />
              {syncing
                ? 'Creating link…'
                : !online
                  ? 'Reconnect to create a link'
                  : firebaseConfigured
                    ? activeCase.firestoreShareCode
                      ? 'Update share link'
                      : 'Create share link'
                    : 'Sharing not configured'}
            </button>
          </div>
        </div>

        {syncError && (
          <p role="alert" className="error-banner">
            <span>
              <ShieldAlert size={15} aria-hidden="true" style={{ verticalAlign: -2, marginInlineEnd: 5 }} />
              {syncError}
            </span>
          </p>
        )}

        {activeCase.firestoreShareCode && (
          <div className="share-code-box">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <div>
                <strong>Share code:</strong> <code className="mono">{activeCase.firestoreShareCode}</code>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => writeTextSafely(shareUrl, setShareCopied, shareTimerRef)}>
                {shareCopied === 'copied' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                {shareCopied === 'copied' ? 'Link copied' : shareCopied === 'failed' ? 'Copy failed' : 'Copy link'}
              </button>
            </div>
            <div className="field-hint" style={{ marginTop: '0.3rem', wordBreak: 'break-all' }}>
              <code className="mono">{shareUrl}</code> · Deleting this case or erasing your data also deletes the link.
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
