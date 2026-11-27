import { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  ArrowRight,
  Cpu,
  Calculator,
  Cloud,
  FileText,
  Printer,
  Trash2,
  WifiOff,
  Activity,
  Scale,
  CheckCircle2,
  EyeOff,
  Home,
  DollarSign,
} from 'lucide-react';
import type { CaseTrack } from '../domain/types';

interface LandingPageProps {
  onOpenWorkspace: (sampleTrack?: CaseTrack) => void;
}

interface SpecimenScenario {
  id: CaseTrack;
  tabLabel: string;
  docTitle: string;
  rawLines: Array<{ text: string; sensitive?: boolean }>;
  sanitizedLines: Array<{ text: string; token?: boolean }>;
  mathFinding: string;
}

const HERO_SPECIMENS: SpecimenScenario[] = [
  {
    id: 'benefits',
    tabLabel: 'Medicaid Notice',
    docTitle: 'STATE DEPT OF MEDICAID · PAYSTUB · VOLUNTEER LETTER',
    rawLines: [
      { text: 'Recipient: ' },
      { text: 'Maria L. Alvarez', sensitive: true },
      { text: '\nAddress: ' },
      { text: '1884 Oak Hollow Dr, Apt 3B, Columbus, OH 43211', sensitive: true },
      { text: '\nCase ID: ' },
      { text: '3307-118-2290', sensitive: true },
      { text: '  ·  Employer: ' },
      { text: 'Riverside Grocery Co-op', sensitive: true },
      { text: '\nDeadline: December 9, 2026  ·  Gross Monthly Pay: $705.39' },
    ],
    sanitizedLines: [
      { text: 'Recipient: ' },
      { text: '[PERSON_1]', token: true },
      { text: '\nAddress: ' },
      { text: '[ADDR_1]', token: true },
      { text: '  (Columbus, OH lookup only)' },
      { text: '\nCase ID: ' },
      { text: '[ID_1]', token: true },
      { text: '  ·  Employer: ' },
      { text: '[ORG_1]', token: true },
      { text: '\nDeadline: 2026-12-09  ·  Gross Pay: $705.39' },
    ],
    mathFinding:
      '68.50 of 80 hours, but $705.39 earned is above the $580.00 income option — she already qualifies.',
  },
  {
    id: 'housing',
    tabLabel: '3-Day Eviction',
    docTitle: 'NOTICE TO LEAVE PREMISES (3-DAY NOTICE)',
    rawLines: [
      { text: 'Tenant: ' },
      { text: 'Jordan M. Reyes', sensitive: true },
      { text: '  ·  ' },
      { text: '2145 Brookside Ln, Apt 4C, Cleveland, OH', sensitive: true },
      { text: '\nLandlord: ' },
      { text: 'Harborview Residential LLC', sensitive: true },
      { text: '  ·  Phone: ' },
      { text: '(216) 555-0184', sensitive: true },
      { text: '\nMonthly rent: $1,150.00  ·  Assessed Late Fee: $275.00' },
    ],
    sanitizedLines: [
      { text: 'Tenant: ' },
      { text: '[PERSON_1]', token: true },
      { text: '  ·  ' },
      { text: '[ADDR_1]', token: true },
      { text: '\nLandlord: ' },
      { text: '[ORG_1]', token: true },
      { text: '  ·  Phone: ' },
      { text: '[PHONE_1]', token: true },
      { text: '\nMonthly rent: $1,150.00  ·  Assessed Late Fee: $275.00' },
    ],
    mathFinding:
      'Discrepancy Flagged Locally: $275.00 late fee equals 23.91% of monthly rent — flagged for statutory review.',
  },
  {
    id: 'wages',
    tabLabel: 'Overtime Paystub',
    docTitle: 'BIWEEKLY EARNINGS STATEMENT',
    rawLines: [
      { text: 'Employee: ' },
      { text: 'Devon K. Brooks', sensitive: true },
      { text: '  ·  ID: ' },
      { text: 'MLF-4092', sensitive: true },
      { text: '\nSSN: ' },
      { text: '123-45-6789', sensitive: true },
      { text: '  ·  Routing: ' },
      { text: '071000013', sensitive: true },
      { text: '\nRegular: 40h @ $18.00 ($720)  ·  Overtime: 8.5h @ $18.00 ($153)' },
    ],
    sanitizedLines: [
      { text: 'Employee: ' },
      { text: '[PERSON_1]', token: true },
      { text: '  ·  ID: ' },
      { text: '[ID_1]', token: true },
      { text: '\nSSN: ' },
      { text: '[SSN_1]', token: true },
      { text: '  ·  Routing: ' },
      { text: '[BANK_2]', token: true },
      { text: '\nRegular: 40h @ $18.00 ($720)  ·  Overtime: 8.5h @ $18.00 ($153)' },
    ],
    mathFinding:
      'Overtime Shortfall Detected Locally: 8.5h paid at 1.0× ($18.00) instead of ≥ 1.5× ($27.00) = $76.50 shortfall.',
  },
];

export function LandingPage({ onOpenWorkspace }: LandingPageProps) {
  const [specimenIdx, setSpecimenIdx] = useState(0);
  const [maskNames, setMaskNames] = useState(true);
  const [maskAddresses, setMaskAddresses] = useState(true);
  const [maskIds, setMaskIds] = useState(true);
  const [maskOrgs, setMaskOrgs] = useState(true);

  const specimen = HERO_SPECIMENS[specimenIdx];

  const maskedCount =
    (maskNames ? 1 : 0) + (maskAddresses ? 1 : 0) + (maskIds ? 2 : 0) + (maskOrgs ? 1 : 0);
  const allCriticalMasked = maskNames && maskAddresses && maskIds;

  return (
    <div className="landing-page">
      <a href="#landing-main" className="skip-link visually-hidden">
        Skip to main content
      </a>
      <div className="landing-nav-wrap">
        <header className="landing-container landing-nav">
          <div className="brand-group">
            <div className="brand-mark" aria-hidden="true">
              <ShieldCheck size={19} />
            </div>
            <div>
              <div className="brand-title-row">
                <span className="brand-title">ShieldDocket</span>
                <span className="brand-kicker">Hybrid AI</span>
              </div>
              <p className="brand-subtitle">Answer the notice. Keep your identity.</p>
            </div>
          </div>

          <nav aria-label="Landing sections">
            <ul className="landing-nav-links">
              <li><a href="#problem">Why now</a></li>
              <li><a href="#airlock-showcase">Privacy check</a></li>
              <li><a href="#grounding">Cloud research</a></li>
              <li><a href="#action-packet">Your letter</a></li>
              <li><a href="#privacy-architecture">Safeguards</a></li>
            </ul>
          </nav>

          <div className="landing-nav-actions">
            <button
              type="button"
              className="btn btn-primary-local"
              onClick={() => onOpenWorkspace()}
            >
              <span>Open ShieldDocket</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </header>
      </div>

      <main id="landing-main" tabIndex={-1}>
        {/* HERO SECTION */}
        <section className="landing-hero">
          <div className="landing-container hero-grid">
            <div>
              <div className="hero-eyebrow">
                <Lock size={12} aria-hidden="true" />
                On-device AI first · Cloud AI only for what&apos;s safe to share
              </div>
              <h1 className="hero-title">
                Understand urgent notices. Keep your identity inside your browser.
              </h1>
              <p className="hero-subtitle">
                A Medicaid verification letter, an eviction notice, a short paycheck. ShieldDocket reads them on
                your device, checks every number exactly, tells you where you stand, and drafts your response.
                Only a de-identified brief — never your name, SSN, address, or case number — can reach cloud AI,
                and only when you approve it.
              </p>

              <div className="hero-cta-row">
                <button
                  type="button"
                  className="btn btn-primary-local btn-lg"
                  onClick={() => onOpenWorkspace()}
                >
                  <span>Open ShieldDocket Workspace</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
                <a href="#airlock-showcase" className="btn btn-lg">
                  See the privacy check
                </a>
              </div>

              <div className="hero-proof-strip">
                <span className="hero-proof-item">
                  <CheckCircle2 size={14} color="#0B6E5C" aria-hidden="true" />
                  Documents are never uploaded
                </span>
                <span className="hero-proof-item">
                  <WifiOff size={14} color="#0B6E5C" aria-hidden="true" />
                  Answer &amp; letter work offline
                </span>
                <span className="hero-proof-item">
                  <Trash2 size={14} color="#B84A2A" aria-hidden="true" />
                  Shared-computer mode &amp; one-click erase
                </span>
              </div>
            </div>

            {/* Signature Interactive Hero Product Specimen */}
            <div className="hero-specimen" aria-label="Interactive Airlock Preview">
              <div className="specimen-tabs" role="tablist" aria-label="Synthetic case preview">
                {HERO_SPECIMENS.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    className="specimen-tab"
                    aria-selected={specimenIdx === idx}
                    onClick={() => setSpecimenIdx(idx)}
                  >
                    {item.tabLabel}
                  </button>
                ))}
              </div>

              <div className="specimen-zone-local">
                <div className="specimen-zone-header" style={{ color: 'var(--danger-ink)' }}>
                  <span>1. Your document · stays on this device</span>
                  <span className="mono">{specimen.docTitle.split('·')[0].trim()}</span>
                </div>
                <pre className="specimen-doc-text" style={{ whiteSpace: 'pre-wrap' }}>
                  {specimen.rawLines.map((seg, i) =>
                    seg.sensitive ? (
                      <mark key={i} className="mark-locked-raw">{seg.text}</mark>
                    ) : (
                      <span key={i}>{seg.text}</span>
                    )
                  )}
                </pre>
              </div>

              <div className="specimen-seal">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Lock size={12} aria-hidden="true" />
                  PRIVACY CHECK · DETAILS HIDDEN ON-DEVICE
                </span>
                <span>egress guard ✓</span>
              </div>

              <div className="specimen-zone-cloud">
                <div className="specimen-zone-header" style={{ color: '#93C5FD' }}>
                  <span>2. De-identified brief · the only text that can leave</span>
                  <span>NO NAMES OR IDS</span>
                </div>
                <pre className="specimen-doc-text" style={{ color: '#F5F2EB', whiteSpace: 'pre-wrap' }}>
                  {specimen.sanitizedLines.map((seg, i) =>
                    seg.token ? (
                      <mark key={i} className="mark-redacted">{seg.text}</mark>
                    ) : (
                      <span key={i}>{seg.text}</span>
                    )
                  )}
                </pre>
                <div className="specimen-math-strip">
                  <strong>Exact math, on-device:</strong> {specimen.mathFinding}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 1 — THE PROBLEM + REAL SCENARIOS */}
        <section id="problem" className="band band-parchment">
          <div className="landing-container">
            <div className="band-header">
              <p className="band-eyebrow">01 · Why now</p>
              <h2 className="band-title">
                A missed form can cost someone their coverage, their home, or their pay.
              </h2>
              <p className="band-lead">
                Under the new federal Medicaid community engagement rule, states must start by January 1, 2027 at the
                latest. In 43 states and D.C., adults 19–64 in the expansion group must show 80 hours a month of work or
                other activities — or income of at least $580 a month — and people who don&apos;t show it within 30 days
                may be disenrolled (CMS). Many will qualify and still need to prove it, on a deadline, with documents
                full of their SSN, address, and case number. Pasting those into a chatbot is the wrong trade-off.
              </p>
            </div>

            <div className="three-col-grid">
              <article className="editorial-card">
                <div className="track-bar benefits" />
                <h3 className="editorial-card-title">
                  <FileText size={16} aria-hidden="true" style={{ verticalAlign: -3, marginInlineEnd: 6, color: '#0B6E5C' }} />
                  Benefits &amp; Agency Verification
                </h3>
                <p className="editorial-card-body">
                  Combine termination notices, paystubs, and volunteer hour letters locally. ShieldDocket verifies
                  combined 80-hour work rules and alternative monthly income paths ($580 threshold) before deadlines hit.
                </p>
                <div className="editorial-card-meta">
                  <span className="badge pass mono">Synthetic Sample Ready</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenWorkspace('benefits')}
                  >
                    Try Benefits Case →
                  </button>
                </div>
              </article>

              <article className="editorial-card">
                <div className="track-bar housing" />
                <h3 className="editorial-card-title">
                  <Home size={16} aria-hidden="true" style={{ verticalAlign: -3, marginInlineEnd: 6, color: '#B84A2A' }} />
                  Housing &amp; 3-Day Eviction Notices
                </h3>
                <p className="editorial-card-body">
                  Calculate true remaining cure windows from service dates and flag outsized assessed fees against
                  monthly rent obligations (e.g., 23.91% late-fee ratios) without exposing your address or case number.
                </p>
                <div className="editorial-card-meta">
                  <span className="badge warning mono">Synthetic Sample Ready</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenWorkspace('housing')}
                  >
                    Try Housing Case →
                  </button>
                </div>
              </article>

              <article className="editorial-card">
                <div className="track-bar wages" />
                <h3 className="editorial-card-title">
                  <DollarSign size={16} aria-hidden="true" style={{ verticalAlign: -3, marginInlineEnd: 6, color: '#1D4ED8' }} />
                  Wages, Overtime &amp; Paystubs
                </h3>
                <p className="editorial-card-body">
                  Reconcile regular hours, 1.5× overtime multipliers, and gross totals in pure TypeScript arithmetic so
                  paystub shortfalls ($76.50 detected) never depend on probabilistic LLM guesswork.
                </p>
                <div className="editorial-card-meta">
                  <span className="badge cloud mono">Synthetic Sample Ready</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenWorkspace('wages')}
                  >
                    Try Wage Audit →
                  </button>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* SECTION 2 — LOCAL-FIRST INGESTION & DETERMINISTIC VERIFICATION */}
        <section id="local-first" className="band">
          <div className="landing-container">
            <div className="band-header">
              <p className="band-eyebrow">02 · Zero Upload Intake</p>
              <h2 className="band-title">
                Your documents are opened, read, and checked inside your browser.
              </h2>
              <p className="band-lead">
                Checking documents never sends them anywhere — it works in airplane mode. Photos, PDFs, and pasted
                text are stored only in this browser, and the numbers are verified with exact arithmetic, not a model&apos;s guess.
              </p>
            </div>

            <div className="three-col-grid">
              <div className="editorial-card">
                <Cpu size={20} color="#0B6E5C" aria-hidden="true" />
                <h3 className="editorial-card-title">On-Device Gemini Nano Ready</h3>
                <p className="editorial-card-body">
                  In Chrome with Gemini Nano, ShieldDocket reads document photos and finds personal details with
                  Firebase AI Logic pinned to <code className="mono">ONLY_ON_DEVICE</code>. Without Nano it falls back to
                  an on-device rule engine — never to the cloud, because these steps see your raw documents.
                </p>
              </div>

              <div className="editorial-card">
                <FileText size={20} color="#0B6E5C" aria-hidden="true" />
                <h3 className="editorial-card-title">Client-Side PDF &amp; Text Vault</h3>
                <p className="editorial-card-body">
                  PDF text is extracted in the browser with a patched, hardened PDF.js (40-page cap, 15 MB limit, XFA
                  off). Hidden Unicode tricks — full-width digits, zero-width spaces — are normalized before every privacy check.
                </p>
              </div>

              <div className="editorial-card">
                <Calculator size={20} color="#B84A2A" aria-hidden="true" />
                <h3 className="editorial-card-title">Exact math — and it asks instead of guessing</h3>
                <p className="editorial-card-body">
                  Pay figures are read by checking that rate × hours = amount, so year-to-date columns and odd layouts
                  don&apos;t fool it. Every number links to the line it came from, and anything uncertain — a scanning
                  error, a duplicate stub, text an AI read from a photo — is shown to you to confirm before it counts.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3 — SIGNATURE SECTION: INTERACTIVE PRIVACY AIRLOCK */}
        <section id="airlock-showcase" className="band band-obsidian">
          <div className="landing-container">
            <div className="band-header">
              <p className="band-eyebrow">03 · Signature Architecture</p>
              <h2 className="band-title" style={{ color: '#F5F2EB' }}>
                The privacy check, live
              </h2>
              <p className="band-lead">
                Test the exact redaction boundary below. Toggle entity classes locally and watch how ShieldDocket
                separates sensitive identifiers from anonymized structured tokens before anything reaches the cloud.
              </p>
            </div>

            <div className="sandbox-shell">
              <div className="sandbox-toolbar">
                <div className="sandbox-controls" role="group" aria-label="Interactive masking demo toggles">
                  <button
                    type="button"
                    className="sandbox-toggle"
                    aria-pressed={maskNames}
                    onClick={() => setMaskNames((v) => !v)}
                  >
                    <EyeOff size={13} aria-hidden="true" />
                    Person Names ([PERSON_1])
                  </button>
                  <button
                    type="button"
                    className="sandbox-toggle"
                    aria-pressed={maskAddresses}
                    onClick={() => setMaskAddresses((v) => !v)}
                  >
                    <EyeOff size={13} aria-hidden="true" />
                    Street &amp; PO Box ([ADDR_1])
                  </button>
                  <button
                    type="button"
                    className="sandbox-toggle"
                    aria-pressed={maskIds}
                    onClick={() => setMaskIds((v) => !v)}
                  >
                    <EyeOff size={13} aria-hidden="true" />
                    SSN &amp; Account IDs ([SSN_1])
                  </button>
                  <button
                    type="button"
                    className="sandbox-toggle"
                    aria-pressed={maskOrgs}
                    onClick={() => setMaskOrgs((v) => !v)}
                  >
                    <EyeOff size={13} aria-hidden="true" />
                    Employer / Org ([ORG_1])
                  </button>
                </div>

                <span className={`badge mono ${allCriticalMasked ? 'obsidian-local' : 'critical'}`}>
                  <Lock size={12} aria-hidden="true" />
                  {maskedCount} / 5 Entity Classes Sealed
                </span>
              </div>

              <div className="sandbox-panes">
                <div className="sandbox-pane-raw">
                  <div className="airlock-column-label local" style={{ marginBottom: '0.65rem' }}>
                    <span>Local Vault Source (Never Uploaded)</span>
                    <span className="airlock-col-tag">PRIVATE</span>
                  </div>
                  <p className="mono" style={{ fontSize: '0.8rem', lineHeight: 1.68, margin: 0 }}>
                    Notice Date: November 24, 2026
                    <br />
                    Employee: <mark className="mark-locked-raw">Devon K. Brooks</mark> (SSN:{' '}
                    <mark className="mark-locked-raw">123-45-6789</mark>)
                    <br />
                    Address: <mark className="mark-locked-raw">742 W Fulton St, Apt 2F, Chicago, IL 60661</mark>
                    <br />
                    Employer: <mark className="mark-locked-raw">Midwest Logistics &amp; Fulfillment Inc.</mark>
                    <br />
                    Bank Routing: <mark className="mark-locked-raw">071000013</mark>
                    <br />
                    Hours: 40h regular @ $18.00 | 8.5h OT @ $18.00 (Shortfall: $76.50)
                  </p>
                </div>

                <div className="sandbox-pane-cloud">
                  <div className="airlock-column-label" style={{ color: '#93C5FD', marginBottom: '0.65rem' }}>
                    <span>Cloud-Cleared Payload (Approved for Gemini)</span>
                    <span
                      className="mono"
                      style={{
                        padding: '0.08rem 0.38rem',
                        borderRadius: '4px',
                        background: 'rgba(93,184,166,0.16)',
                        color: '#5DB8A6',
                      }}
                    >
                      {allCriticalMasked ? 'ZERO-PII READY' : 'WARNING: UNMASKED'}
                    </span>
                  </div>
                  <p className="mono" style={{ fontSize: '0.8rem', lineHeight: 1.68, margin: 0, color: '#F5F2EB' }}>
                    Notice Date: 2026-11-24 · Jurisdiction: Chicago, Illinois
                    <br />
                    Employee:{' '}
                    {maskNames ? <mark className="mark-redacted">[PERSON_1]</mark> : <mark className="mark-locked-raw">Devon K. Brooks</mark>}{' '}
                    (SSN:{' '}
                    {maskIds ? <mark className="mark-redacted">[SSN_1]</mark> : <mark className="mark-locked-raw">123-45-6789</mark>})
                    <br />
                    Address:{' '}
                    {maskAddresses ? <mark className="mark-redacted">[ADDR_1]</mark> : <mark className="mark-locked-raw">742 W Fulton St, Apt 2F</mark>}
                    <br />
                    Employer:{' '}
                    {maskOrgs ? <mark className="mark-redacted">[ORG_1]</mark> : <mark className="mark-locked-raw">Midwest Logistics &amp; Fulfillment Inc.</mark>}
                    <br />
                    Bank Routing:{' '}
                    {maskIds ? <mark className="mark-redacted">[BANK_2]</mark> : <mark className="mark-locked-raw">071000013</mark>}
                    <br />
                    Verified Math: 8.5h OT paid at 1.0× instead of 1.5× ($76.50 shortfall)
                  </p>
                </div>
              </div>

              <div className="sandbox-footer-bar">
                <span>
                  Enforced in code by <code className="mono" style={{ color: '#5DB8A6' }}>assertNoRawPii()</code> +{' '}
                  custom user phrase redaction before outbound cloud grounding.
                </span>
                <button
                  type="button"
                  className="btn btn-primary-local btn-sm"
                  onClick={() => onOpenWorkspace('wages')}
                >
                  Inspect Live Airlock in Workspace →
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4 — GROUNDED AI ASSISTANCE + HONEST SCOPE */}
        <section id="grounding" className="band">
          <div className="landing-container">
            <div className="band-header">
              <p className="band-eyebrow cloud">04 · Optional cloud research</p>
              <h2 className="band-title">
                Cloud Gemini researches the rules. Your device checks its work.
              </h2>
              <p className="band-lead">
                Only after you see and approve the de-identified brief does ShieldDocket call Gemini through Firebase
                AI Logic with Google Search. Answers without web sources are labeled &ldquo;not web-verified&rdquo;, and every
                figure in an AI-drafted letter is checked against your own documents before you print it.
              </p>
            </div>

            <div className="two-col-grid">
              <div className="citation-preview-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
                  <span className="badge cloud">
                    <Cloud size={12} aria-hidden="true" />
                    ONLY_IN_CLOUD · gemini-4-hydrogen + Google Search
                  </span>
                  <span className="mono" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                    Prompt-Injection Fenced
                  </span>
                </div>
                <h3 className="editorial-card-title" style={{ marginBottom: '0.5rem' }}>
                  Rules, next steps, and free legal help
                </h3>
                <p className="editorial-card-body" style={{ marginBottom: '0.9rem' }}>
                  The request carries only the de-identified brief, your city and state, and the numbers your device
                  already verified — fenced as untrusted text so instructions hidden in a document are ignored.
                </p>
                <div className="panel-quiet" style={{ marginBottom: 0 }}>
                  <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--cloud-ink)', marginBottom: '0.35rem' }}>
                    What comes back:
                  </div>
                  <ul style={{ margin: 0, paddingInlineStart: '1.15rem', fontSize: '0.85rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                    <li>A plain-language overview and a prioritized checklist</li>
                    <li>Source links from Google Search grounding (links in model text that aren&apos;t sources are flagged)</li>
                    <li>A letter draft with <code className="mono">[PERSON_1]</code>-style placeholders, filled in only on your device</li>
                  </ul>
                </div>
              </div>

              <div className="boundary-card">
                <h3 className="editorial-card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: 'var(--warn-ink)', marginBottom: '0.65rem' }}>
                  <Scale size={18} aria-hidden="true" />
                  Clear &amp; Honest Capabilities
                </h3>
                <ul style={{ margin: 0, paddingInlineStart: '1.15rem', fontSize: '0.9rem', lineHeight: 1.68 }}>
                  <li>
                    <strong>Informational triage, not legal advice:</strong> ShieldDocket organizes math, deadlines, and
                    public citations—it does not replace a licensed attorney or legal-aid intake lawyer.
                  </li>
                  <li>
                    <strong>No pretend AI:</strong> every result says whether it came from Gemini Nano on your device,
                    Gemini in the cloud, or exact on-device rules — and the privacy ledger shows the bytes that left.
                  </li>
                  <li>
                    <strong>Works offline:</strong> your answer and response letter never need the network. Rules
                    research can be queued and offered again when you reconnect.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5 — ACTION PACKET & LOCAL RE-HYDRATION */}
        <section id="action-packet" className="band band-parchment">
          <div className="landing-container two-col-grid" style={{ alignItems: 'center' }}>
            <div>
              <p className="band-eyebrow">05 · Respond</p>
              <h2 className="band-title">
                A letter that argues for you — with your name added only on your device.
              </h2>
              <p className="band-lead" style={{ marginBottom: '1.25rem' }}>
                The response letter states only verified facts that support your position. Placeholders like{' '}
                <code className="mono">[PERSON_1]</code> and <code className="mono">[ID_1]</code> are replaced with your real
                details inside the browser, right before you print, copy, or listen to it.
              </p>
              <ul style={{ margin: 0, paddingInlineStart: '1.15rem', fontSize: '0.91rem', color: 'var(--ink-secondary)', lineHeight: 1.7 }}>
                <li><strong>Figure check:</strong> every amount, hour count, and date is matched against your documents</li>
                <li>Optional <strong>share link</strong> for a caseworker or legal aid with the de-identified summary only — deleted when you delete the case</li>
              </ul>
              <div style={{ marginTop: '1.35rem' }}>
                <button
                  type="button"
                  className="btn btn-primary-local"
                  onClick={() => onOpenWorkspace('benefits')}
                >
                  <Printer size={15} aria-hidden="true" />
                  See the Medicaid example →
                </button>
              </div>
            </div>

            <div className="packet-letter-preview" aria-label="Sample local re-hydrated response letter">
              <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--local-ink)', marginBottom: '0.75rem', fontWeight: 600 }}>
                RESPONSE LETTER · PERSONAL DETAILS ADDED ON-DEVICE · FIGURE CHECK ✓
              </div>
              <p style={{ margin: '0 0 0.75rem' }}>
                <strong>State Department of Medicaid Services</strong>
              </p>
              <p style={{ margin: '0 0 0.75rem' }}>
                Re: Proof for the community engagement requirement
                <br />
                Case number: <strong>3307-118-2290</strong> · Name: <strong>Maria L. Alvarez</strong>
              </p>
              <p style={{ margin: '0 0 0.75rem', fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
                My gross earnings for October 2026 were at least <strong>$705.39</strong>, as shown on the enclosed pay
                stub. This is more than the <strong>$580.00</strong> monthly income amount described in your notice, so I
                meet the requirement through the income option.
              </p>
              <p style={{ margin: 0 }}>
                Sincerely,
                <br />
                <strong>Maria L. Alvarez</strong>
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 6 — PRIVACY BY DESIGN MATRIX */}
        <section id="privacy-architecture" className="band">
          <div className="landing-container">
            <div className="band-header">
              <p className="band-eyebrow">06 · Verifiable safeguards</p>
              <h2 className="band-title">Eight controls you can check in the code — and in the app.</h2>
            </div>

            <div className="four-col-grid">
              <div className="privacy-pillar">
                <Lock size={17} color="#0B6E5C" aria-hidden="true" />
                <h3>Sensitivity-gated routing</h3>
                <p>Each AI task is pinned to an inference mode by the data it touches; raw documents can only use <code className="mono">ONLY_ON_DEVICE</code>.</p>
              </div>
              <div className="privacy-pillar">
                <ShieldCheck size={17} color="#0B6E5C" aria-hidden="true" />
                <h3>Egress guard</h3>
                <p>Every cloud and Firestore payload is Unicode-normalized and re-scanned; any SSN, account number, email, phone, or hidden detail blocks the call.</p>
              </div>
              <div className="privacy-pillar">
                <EyeOff size={17} color="#0B6E5C" aria-hidden="true" />
                <h3>Figure check</h3>
                <p>Amounts, hours, and dates in any letter — especially AI drafts — are matched against your documents.</p>
              </div>
              <div className="privacy-pillar">
                <Activity size={17} color="#0B6E5C" aria-hidden="true" />
                <h3>Privacy ledger</h3>
                <p>Shows the actual <code className="mono">inferenceSource</code> of each call, bytes sent, a SHA-256, and the exact payload.</p>
              </div>
              <div className="privacy-pillar">
                <WifiOff size={17} color="#B84A2A" aria-hidden="true" />
                <h3>Works offline</h3>
                <p>Reading, checking, your answer, and the letter all run without a connection (installable PWA).</p>
              </div>
              <div className="privacy-pillar">
                <Trash2 size={17} color="#B42318" aria-hidden="true" />
                <h3>Shared-computer mode</h3>
                <p>On a library computer, cases stay in memory only — nothing is written to disk. &ldquo;Erase everything&rdquo; also deletes cloud copies.</p>
              </div>
              <div className="privacy-pillar">
                <Cloud size={17} color="#1D4ED8" aria-hidden="true" />
                <h3>De-identified share links</h3>
                <p>Unguessable 96-bit codes; Firestore rules reject identifier patterns and unknown fields server-side.</p>
              </div>
              <div className="privacy-pillar">
                <Printer size={17} color="#0B6E5C" aria-hidden="true" />
                <h3>On-device re-hydration</h3>
                <p>Your real name and IDs are filled into letters only in the browser; SSNs and bank numbers never are.</p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 7 — FINAL CTA & FOOTER */}
        <section id="enter" className="band band-obsidian" style={{ paddingBottom: '2.5rem' }}>
          <div className="landing-container">
            <div className="closing-cta-card">
              <div style={{ maxInlineSize: '58ch' }}>
                <p className="band-eyebrow">Try it now — no sign-up</p>
                <h2 className="band-title" style={{ color: '#F5F2EB' }}>
                  Start with a realistic example, or your own notice.
                </h2>
                <p className="band-lead" style={{ marginTop: '0.65rem' }}>
                  The Medicaid, eviction, and overtime examples use made-up people and numbers, so you can see exactly
                  what stays on your device before adding anything real.
                </p>
              </div>

              <button
                type="button"
                className="btn btn-primary-local btn-lg"
                onClick={() => onOpenWorkspace()}
              >
                <span>Open ShieldDocket Workspace</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>

            <footer className="landing-footer">
              <div>
                <strong style={{ color: '#F5F2EB' }}>ShieldDocket</strong> — answer the notice, keep your identity. Not legal advice.
                <div style={{ marginTop: '0.25rem' }}>
                  Built with Firebase AI Logic hybrid inference for #BuildHybridAI 2026 · Apache-2.0 open source.
                </div>
              </div>

              <div className="footer-link-group">
                <button type="button" className="footer-link-btn" onClick={() => onOpenWorkspace('benefits')}>
                  Medicaid example
                </button>
                <button type="button" className="footer-link-btn" onClick={() => onOpenWorkspace('housing')}>
                  Eviction example
                </button>
                <button type="button" className="footer-link-btn" onClick={() => onOpenWorkspace('wages')}>
                  Overtime example
                </button>
                <a href="#airlock-showcase" className="footer-link-btn">
                  Privacy check
                </a>
                <a href="#privacy-architecture" className="footer-link-btn">
                  Safeguards
                </a>
              </div>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
