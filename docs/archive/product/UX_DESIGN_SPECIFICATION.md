# UX & Visual Design Specification: **ShieldDocket**

**Design Philosophy:** Civic clarity, calm authority, transparent trust boundaries. Inspired by GOV.UK Design System legibility, Stripe documentation precision, and tactile editorial paper interfaces—zero generic dark neon AI tropes.

---

## 1. Visual System Tokens

- **Color Palette (Semantic & Accessible WCAG AA+):**
  - `--bg-canvas`: `#F6F4EF` (Warm paper stone — reduces eye strain during stressful document review)
  - `--bg-surface`: `#FFFFFF` (Crisp document cards with subtle `1px solid #E2DDD3` hairline borders)
  - `--bg-subtle`: `#EDE9DF` (Muted sand for inactive steps / secondary panels)
  - `--ink-primary`: `#141B24` (Deep charcoal ink, >13:1 contrast on canvas)
  - `--ink-secondary`: `#475467` (Slate gray)
  - `--airlock-local`: `#0F766E` / surface `#ECFDF5` / border `#99F6E4` (Emerald Teal — signifies **100% On-Device / Zero Egress**)
  - `--cloud-grounded`: `#1D4ED8` / surface `#EFF6FF` / border `#BFDBFE` (Civic Cobalt — signifies **Cloud `gemini-4-hydrogen` Grounded**)
  - `--warning-amber`: `#B45309` / surface `#FFFBEB` / border `#FDE68A` (Urgent deadlines & discrepancies)
  - `--danger-crimson`: `#B91C1C` / surface `#FEF2F2` / border `#FECACA` (Critical errors / Purge action)
- **Typography:**
  - UI & Prose: `'Plus Jakarta Sans', 'Inter', system-ui, sans-serif` (legible humanist sans)
  - Editorial Headings: `'Newsreader', Georgia, serif` (or crisp geometric heading weight for civic gravitas)
  - Telemetry, Redaction Tokens, & Currency Math: `'JetBrains Mono', ui-monospace, monospace` (`font-variant-numeric: tabular-nums`)

---

## 2. Layout Architecture (3-Zone Civic Desk, Responsive)

1. **Top Status & Trust Bar (`<header>`):**
   - Brand mark: **ShieldDocket** + *"Local-First Civic & Worker Airlock"*.
   - **Live Capability Pill:** Shows `On-Device: Gemini Nano 4 Ready` (or interactive `"Enable Local Model"` button when `downloadable`, or `"Local Regex Airlock"` fallback badge) + `Network: Online / Offline` pill.
   - **Quick Actions:** `New Case`, `Hybrid Inspector` drawer toggle, `Panic Purge Vault` (with native `<dialog>` confirmation!).
2. **Left Case Rail (`<nav aria-label="Case Vault">`, collapsible on mobile):**
   - Active & saved cases stored in IndexedDB with urgent countdown badges (`14d left`) and sync state (`Local Only` vs `Sanitized Synced`).
   - Quick-launch **3 Demo Scenarios** + `+ Upload Custom Document(s)`.
3. **Center 4-Step Guided Airlock Workspace (`<main>`):**
   - Accessible step indicator (`aria-current="step"`):
     - **Step 1: Intake (Local Vault)** — Drop PNG/JPEG/PDF or paste text; tag case track (*Benefits/Agency*, *Housing/Lease*, *Wage/Paystub*); click **"Analyze Locally (Zero Egress)"**.
     - **Step 2: Local Triage & Airlock Diff** — Displays extracted Deadline Countdown, Deterministic Math Verification Table, Plain-Language Summary, and **Interactive Redaction Diff** (side-by-side Original vs. Cloud-Cleared JSON with toggleable PII chips + custom mask input).
     - **Step 3: Cloud Grounded Synthesis** — Sends *only* approved sanitized payload to `gemini-4-hydrogen` + Google Search; shows grounded statutory rules, clickable `.gov` sources, prioritized checklist, and local legal-aid referrals.
     - **Step 4: Re-Hydrated Action Packet** — Displays personalized Response Letter / Wage Claim Worksheet (re-hydrated locally), Print/PDF button, Copy button, Audio Readout button, and **"Create Anonymized Legal-Aid Intake Link"** (Firestore).
4. **Right / Slide-Over Hybrid Telemetry & Citations Drawer (`<aside>` / `<dialog popover>`):**
   - Real-time execution audit log showing every AI call: Timestamp, Task, Requested `InferenceMode`, Actual `inferenceSource` (`on_device` / `in_cloud`), Model Name, Latency (ms), Bytes Scrubbed Locally, and Grounding URLs.

---

## 3. Accessibility & Modern Web Standards Checklist
- Native `<dialog>` via `showModal()` for destructive confirmation ("Purge Local Vault") and Intake Share modal (`overscroll-behavior: contain`, native `Esc` dismiss, `autofocus` on Cancel).
- Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`), skip-to-content link, single `<h1>`, sequential headings.
- Semantic `<table>` with `<caption class="visually-hidden">` and `scope="col"`/`scope="row"` + container-query responsive card stacking for wage/threshold math.
- Explicit `<label for="...">` on every control, `aria-live="polite"` status announcements for AI progress & offline transitions, `:focus-visible` high-contrast rings (`3px solid #1D4ED8`), minimum `44px–48px` tap targets.
- Strict `@media print` stylesheet that hides navigation/telemetry chrome and prints only the re-hydrated letter + evidence checklist cleanly.
