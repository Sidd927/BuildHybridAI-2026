import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import { Upload, FilePlus2, ShieldAlert, Trash2, Cpu, ZoomIn, Lock } from 'lucide-react';
import { detectDeterministicPii } from '../domain/piiAirlock';
import type { CaseRecord, CaseTrack, DocumentItem } from '../domain/types';

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB safety ceiling
const SAMPLE_PDF_NAME = 'paystub-oct-1-15.pdf';

interface StepIntakeProps {
  activeCase: CaseRecord;
  busy: boolean;
  localError: string | null;
  onUpdateMeta: (updates: Partial<Pick<CaseRecord, 'title' | 'track' | 'jurisdiction'>>) => void;
  onAddDocument: (doc: DocumentItem) => void;
  onUpdateDocumentText: (docId: string, rawText: string) => void;
  onRemoveDocument: (docId: string) => void;
  onRunLocalTriage: () => void;
}

export function StepIntake({
  activeCase,
  busy,
  localError,
  onUpdateMeta,
  onAddDocument,
  onUpdateDocumentText,
  onRemoveDocument,
  onRunLocalTriage,
}: StepIntakeProps) {
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [parsingFile, setParsingFile] = useState(false);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [zoomDoc, setZoomDoc] = useState<DocumentItem | null>(null);
  const zoomDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = zoomDialogRef.current;
    if (!dialog) return;
    if (zoomDoc && !dialog.open) dialog.showModal();
    else if (!zoomDoc && dialog.open) dialog.close();
  }, [zoomDoc]);

  async function addSamplePdf() {
    try {
      const res = await fetch(`/fixtures/${SAMPLE_PDF_NAME}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      await processFiles([new File([blob], SAMPLE_PDF_NAME, { type: 'application/pdf' })]);
    } catch {
      setUploadError('The example PDF could not be loaded. You can still upload your own PDF.');
    }
  }

  async function processFiles(files: FileList | File[]) {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setParsingFile(true);

    try {
      for (const file of Array.from(files)) {
        const lowerName = file.name.toLowerCase();
        if (file.size === 0) {
          setUploadError(
            `File "${file.name}" is empty (0 bytes) and cannot be processed.`
          );
          continue;
        }
        if (file.size > MAX_FILE_BYTES) {
          setUploadError(
            `File "${file.name}" exceeds the 15 MB browser safety limit. Please upload a smaller scan or paste key text.`
          );
          continue;
        }

        const now = new Date().toISOString();
        const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
        const isPng = file.type === 'image/png' || lowerName.endsWith('.png');
        const isJpeg =
          file.type === 'image/jpeg' || lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg');
        const isTxt = file.type.startsWith('text/') || lowerName.endsWith('.txt');

        if (isPdf) {
          try {
            const { extractPdfTextLocally } = await import('../lib/pdfLocal');
            const { text, pageCount, truncated } = await extractPdfTextLocally(file);
            onAddDocument({
              id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              name: file.name,
              kind: 'pdf',
              mimeType: 'application/pdf',
              textSource: 'pdf_text',
              rawText:
                (text || '(PDF contained no selectable text; paste key lines below.)') +
                (truncated ? '\n\n[Note: Locally capped at first 40 pages.]' : ''),
              pageCount,
              addedAt: now,
            });
          } catch (pdfErr) {
            setUploadError(
              `Could not read PDF "${file.name}" (${pdfErr instanceof Error ? pdfErr.message : 'invalid or password-protected PDF'}). Try a PNG/JPEG photo or paste key text.`
            );
          }
        } else if (isPng || isJpeg) {
          const imageMime: 'image/png' | 'image/jpeg' = isPng ? 'image/png' : 'image/jpeg';
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
            reader.readAsDataURL(file);
          });
          const base64 = dataUrl.split(',')[1] ?? '';
          onAddDocument({
            id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            kind: 'image',
            mimeType: imageMime,
            imageBase64: base64,
            imagePreviewUrl: dataUrl,
            rawText: `[Image Document: ${file.name}] — Ready for on-device Gemini Nano multimodal inspection. Without Gemini Nano, click "View / edit text" and type the key lines (dates, amounts).`,
            addedAt: now,
          });
        } else if (isTxt) {
          const text = await file.text();
          if (!text.trim()) {
            setUploadError(`Text file "${file.name}" has no readable text.`);
            continue;
          }
          onAddDocument({
            id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            kind: 'text',
            mimeType: 'text/plain',
            textSource: 'file_text',
            rawText: text,
            addedAt: now,
          });
        } else {
          setUploadError(
            `Unsupported file "${file.name}". Please upload PNG, JPEG, PDF, or TXT.`
          );
        }
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : String(err));
    } finally {
      setParsingFile(false);
    }
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files) {
      await processFiles(e.target.files);
      e.target.value = '';
    }
  }

  async function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processFiles(e.dataTransfer.files);
    }
  }

  function handleAddPastedDoc(e: FormEvent) {
    e.preventDefault();
    if (!pasteText.trim()) return;
    onAddDocument({
      id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: pasteTitle.trim() || `Pasted Document ${activeCase.documents.length + 1}`,
      kind: 'text',
      mimeType: 'text/plain',
      textSource: 'typed',
      rawText: pasteText.trim(),
      addedAt: new Date().toISOString(),
    });
    setPasteTitle('');
    setPasteText('');
  }

  const documentsPanel = (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h3 className="section-subhead" style={{ marginBottom: '0.2rem' }}>
            Your documents ({activeCase.documents.length})
          </h3>
          <p className="field-hint" style={{ margin: 0 }}>
            When everything is here, check them. Dates and math are verified exactly; personal details are hidden — all on this device.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary-local"
          disabled={busy || activeCase.documents.length === 0}
          onClick={onRunLocalTriage}
        >
          <Cpu size={16} aria-hidden="true" />
          {busy ? 'Checking on this device…' : 'Check my documents'}
        </button>
      </div>

      {localError && (
        <p role="alert" className="error-banner">
          <span>
            <ShieldAlert size={15} aria-hidden="true" style={{ verticalAlign: -2, marginInlineEnd: 5 }} />
            {localError}
          </span>
        </p>
      )}

      {activeCase.documents.length === 0 ? (
        <div className="panel-quiet" style={{ marginBottom: 0 }}>
          <p className="field-hint" style={{ margin: 0 }}>
            No documents yet. Add a photo, PDF, or pasted text above — or try an example from the left.
          </p>
        </div>
      ) : (
        <ul className="doc-list">
          {activeCase.documents.map((doc) => (
            <li key={doc.id} className="doc-card">
              <div style={{ display: 'flex', gap: '0.85rem', minInlineSize: 0, flex: 1 }}>
                {doc.imagePreviewUrl && (
                  <div className="doc-thumb-col">
                    <img
                      src={doc.imagePreviewUrl}
                      alt={`Preview of ${doc.name}`}
                      className="doc-thumb"
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ minBlockSize: 28, padding: '0.15rem 0.4rem', fontSize: '0.72rem' }}
                      onClick={() => setZoomDoc(doc)}
                      aria-label={`Zoom preview of ${doc.name}`}
                    >
                      <ZoomIn size={12} aria-hidden="true" />
                      Zoom
                    </button>
                  </div>
                )}
                <div style={{ minInlineSize: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{doc.name}</div>
                  <div className="field-hint mono" style={{ fontSize: '0.74rem' }}>
                    {doc.kind.toUpperCase()} • {doc.rawText.length.toLocaleString()} chars
                    {doc.pageCount ? ` • ${doc.pageCount} page(s)` : ''}
                  </div>
                  {doc.rawText.startsWith('[Image Document:') && (
                    <p className="field-hint" role="note" style={{ color: 'var(--warn-ink)', margin: '0.25rem 0 0' }}>
                      Needs text: this photo can only be read by Gemini Nano on this device. If Nano is off, open
                      “View / edit text” and type the dates and amounts — the photo is never uploaded.
                    </p>
                  )}
                  <p
                    className="field-hint"
                    style={{
                      margin: '0.35rem 0 0',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {doc.rawText}
                  </p>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ marginTop: '0.5rem' }}
                    aria-expanded={editingDocId === doc.id}
                    onClick={() =>
                      setEditingDocId((cur) => (cur === doc.id ? null : doc.id))
                    }
                  >
                    {editingDocId === doc.id ? 'Hide text' : 'View / edit text'}
                  </button>
                  {editingDocId === doc.id && (
                    <div className="field" style={{ marginTop: '0.55rem' }}>
                      <label htmlFor={`edit-doc-${doc.id}`} className="visually-hidden">
                        Edit local text for {doc.name}
                      </label>
                      <textarea
                        id={`edit-doc-${doc.id}`}
                        rows={5}
                        value={doc.rawText}
                        onChange={(e) => onUpdateDocumentText(doc.id, e.target.value)}
                      />
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm case-delete-btn"
                aria-label={`Remove ${doc.name}`}
                onClick={() => onRemoveDocument(doc.id)}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const addDocumentsPanel = (
    <div className="panel">
      <h3 className="section-subhead">
        Add documents
      </h3>

      <div className="intake-split-grid">
        <div
          className={`dropzone ${dragActive ? 'active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
        >
          <div className="field">
            <label htmlFor="doc-file-input">
              Drop or choose photos (PNG/JPEG), PDFs, or text files — up to 15 MB
            </label>
            <input
              id="doc-file-input"
              type="file"
              accept=".png,.jpg,.jpeg,.pdf,.txt,image/png,image/jpeg,application/pdf,text/plain"
              multiple
              onChange={handleFileChange}
            />
            <span className="field-hint">
              <Upload size={13} aria-hidden="true" style={{ verticalAlign: -2, marginInlineEnd: 4 }} />
              {parsingFile
                ? 'Reading the document on this device…'
                : 'PDF text is extracted in your browser. Photos are read by Gemini Nano on this device when available; otherwise type the key lines.'}
            </span>
            {activeCase.id.startsWith('case_benefits_') &&
              !activeCase.documents.some((d) => d.name === SAMPLE_PDF_NAME) && (
                <button type="button" className="btn btn-sm sample-pdf-btn" onClick={addSamplePdf} disabled={parsingFile}>
                  <FilePlus2 size={14} aria-hidden="true" />
                  Example: add Maria’s Oct 1–15 pay stub (real PDF, made-up data)
                </button>
              )}
          </div>
        </div>

        <form onSubmit={handleAddPastedDoc} className="paste-desk">
          <div className="field">
            <label htmlFor="paste-doc-title">Or paste text — give it a name</label>
            <input
              id="paste-doc-title"
              name="pasteDocTitle"
              type="text"
              value={pasteTitle}
              onChange={(e) => setPasteTitle(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="paste-doc-body">Text</label>
            <textarea
              id="paste-doc-body"
              name="pasteDocBody"
              rows={2}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              aria-describedby="paste-doc-hint"
            />
            <span id="paste-doc-hint" className="field-hint">
              Paste it exactly as written. Names, SSNs, and addresses are hidden on this device in the next step.
            </span>
          </div>
          <button type="submit" className="btn btn-sm" disabled={!pasteText.trim()}>
            <FilePlus2 size={15} aria-hidden="true" />
            Add this text
          </button>
        </form>
      </div>

      {uploadError && (
        <p role="alert" className="error-banner">
          <span>
            <ShieldAlert size={15} aria-hidden="true" style={{ verticalAlign: -2, marginInlineEnd: 5 }} />
            {uploadError}
          </span>
        </p>
      )}
    </div>
  );

  return (
    <section aria-labelledby="step-intake-heading">
      <div className="stage-heading-block">
        <div>
          <p className="stage-eyebrow">Step 1 · On this device</p>
          <h2 id="step-intake-heading" className="panel-title">
            Add the notice and your proof
          </h2>
          <p className="stage-lead">
            Photos, PDFs, and text are opened inside this browser. Nothing is uploaded — checking your documents works even offline.
          </p>
        </div>
        <span className="badge pass">
          <Lock size={12} aria-hidden="true" />
          Nothing uploaded
        </span>
      </div>

      {activeCase.documents.length > 0 ? (
        <>
          {documentsPanel}
          {addDocumentsPanel}
        </>
      ) : (
        <>
          {addDocumentsPanel}
          {documentsPanel}
        </>
      )}
      <div className="panel">
        <h3 className="section-subhead">About this case</h3>
        <div className="meta-grid" style={{ alignItems: 'start' }}>
          <div className="field">
            <label htmlFor="case-title-input">Case name</label>
            <input
              id="case-title-input"
              name="title"
              type="text"
              value={activeCase.title}
              onChange={(e) => onUpdateMeta({ title: e.target.value })}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="jurisdiction-input">City &amp; state</label>
            <input
              id="jurisdiction-input"
              name="jurisdiction"
              type="text"
              value={activeCase.jurisdiction}
              onChange={(e) => onUpdateMeta({ jurisdiction: e.target.value })}
              aria-describedby="jurisdiction-hint"
              required
            />
            <span id="jurisdiction-hint" className="field-hint">
              Used only to look up local rules and free legal help. Don’t enter your street address.
            </span>
            {detectDeterministicPii(activeCase.jurisdiction).length > 0 && (
              <span className="field-hint" role="note" style={{ color: 'var(--danger-ink)', fontWeight: 500 }}>
                This looks like an address or ID number. Use only a city and state (e.g., &ldquo;Columbus, Ohio&rdquo;) — rules research will refuse to send it otherwise.
              </span>
            )}
          </div>
        </div>

        <fieldset className="track-fieldset">
          <legend>What is this about?</legend>
          <div className="radio-row">
            {(
              [
                ['benefits', 'Medicaid / benefits notice'],
                ['housing', 'Eviction or rent notice'],
                ['wages', 'Pay stub or overtime'],
              ] as Array<[CaseTrack, string]>
            ).map(([val, label]) => (
              <label key={val} className="radio-option">
                <input
                  type="radio"
                  name="caseTrack"
                  value={val}
                  checked={activeCase.track === val}
                  onChange={() => onUpdateMeta({ track: val })}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <dialog
        ref={zoomDialogRef}
        aria-labelledby="zoom-doc-title"
        style={{ maxInlineSize: 'min(820px, 94dvw)' }}
        onClose={() => {
          if (zoomDialogRef.current) zoomDialogRef.current.returnValue = '';
          setZoomDoc(null);
        }}
      >
        {zoomDoc?.imagePreviewUrl && (
          <>
            <p className="stage-eyebrow">Local Document Preview</p>
            <h2 id="zoom-doc-title" className="panel-title" style={{ marginBottom: '0.85rem' }}>
              {zoomDoc.name}
            </h2>
            <img
              src={zoomDoc.imagePreviewUrl}
              alt={`Full size view of ${zoomDoc.name}`}
              style={{
                maxInlineSize: '100%',
                maxBlockSize: '68dvh',
                display: 'block',
                marginInline: 'auto',
                border: '1px solid var(--border-strong)',
                borderRadius: 'var(--radius-sm)',
              }}
            />
            <form method="dialog" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
              <button type="submit" value="close" className="btn btn-primary-local" autoFocus>
                Close Image
              </button>
            </form>
          </>
        )}
      </dialog>
    </section>
  );
}
