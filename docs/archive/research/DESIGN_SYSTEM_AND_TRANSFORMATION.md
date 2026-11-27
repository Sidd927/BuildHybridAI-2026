# ShieldDocket — Full Product Experience Design System & Transformation

> **Architecture Scope:** Public Landing Page (`LandingPage.tsx` + `landing.css`) + Interactive Workspace (`App.tsx` + `layout.css` + `tokens.css`)  
> **Design Foundation:** `getdesign.md` (`claude`, `ibm`, `cal`, `mintlify`, `wired` synthesis) + `modern-web-guidance` CSS/Motion/Accessibility architecture  
> **Direction Name:** **"Civic Brief & Obsidian Airlock"**

---

## 1. Unified Design Direction & Rationale

After re-evaluating the `getdesign.md` catalog across editorial AI (`claude`, `wired`), structured workspaces (`notion`, `cal`, `mintlify`), financial/trust systems (`stripe`, `wise`), and enterprise craft (`ibm`), ShieldDocket adopts an intentional two-surface editorial & cryptographic polarity shared seamlessly across both the **Public Product Landing Page** and the **Interactive Workspace**:

1. **Warm Archival Paper (`#FAF8F3` Canvas / `#F2EFE6` Parchment / `#FFFFFF` Folios):** Lowers anxiety for users reading housing notices, agency letters, or wage records; evokes physical civic paperwork and authoritative correspondence (`claude`, `notion`).
2. **Obsidian Hardware Chamber (`#161513` / `#211F1C` with `#F5F2EB` ink and `#5DB8A6` teal):** Reserved purposefully for the **Interactive Privacy Airlock** (`LandingPage` specimen + sandbox, `StepAirlock` cloud-cleared diff), **Hybrid AI Inspector** (`HybridInspector`), and closing page structure (`claude` surface alternation).
3. **1px Structural Hairlines & Tabular Precision (`#E2DDD2`):** Inspired by `ibm` Carbon and `mintlify` documentation grids—clarity comes from border craft, grid proportions, and monospace tabular numerics (`JetBrains Mono`), never noisy shadows or generic gradients.
4. **Strict Semantic Boundary Coding:**
   - **On-Device Pine (`#0B6E5C` / `#EBF7F3`):** Browser-local vault locks, primary workspace entry CTAs, local math passes, and masked `[TOKEN]` highlights.
   - **Privacy Warning / Discrepancy Crimson (`#B42318` / `#FEF3F2`):** Unmasked raw PII locked inside device storage, wage/fee discrepancies, and destructive Purge actions.
   - **Cloud Grounding Cobalt (`#1D4ED8` / `#EFF5FF`):** Strictly reserved for outbound anonymized Gemini 4 + Google Search requests and Firestore zero-PII handoff links.
   - **Terracotta Urgency (`#B84A2A` / `#FEF6E8`):** Extracted deadline tickers and clear non-lawyer informational disclaimers.

---

## 2. Public Landing Page Experience (`LandingPage.tsx`, `landing.css`)

Visitors land first on a dedicated editorial product showcase (`src/components/LandingPage.tsx`) featuring a sticky `65px` masthead (`Overview` anchors + **`Open ShieldDocket ->`** primary CTA):

1. **Hero + Interactive Live Airlock Specimen:** Pairs a clear serif value proposition (*"Understand urgent notices. Keep your identity inside your browser."*) with a working 3-tab specimen (`Medicaid Notice`, `3-Day Eviction`, `Overtime Paystub`) showing raw PII locked in warm paper vs. tokenized zero-PII payload + deterministic math result in obsidian chrome.
2. **Band 01 — The Problem & Real Scenarios:** Explains the privacy-vs-deadline dilemma and offers one-click **`Try Benefits Case ->`**, **`Try Housing Case ->`**, and **`Try Wage Audit ->`** buttons directly into pre-loaded synthetic scenarios.
3. **Band 02 — Zero Upload Intake:** Summarizes client-side PNG/JPEG handling (optional `ONLY_ON_DEVICE` Gemini Nano multimodal prompt API), `pdfjs-dist` parsing (40-page cap), IndexedDB storage, and TypeScript math checks.
4. **Band 03 — Signature Section: Interactive Privacy Airlock (`#airlock-showcase`):** Obsidian full-width interactive sandbox where visitors toggle entity classes (`Person Names`, `Street & PO Box`, `SSN & Account IDs`, `Employer / Org`) live and watch `ZERO-PII READY` <-> `WARNING: UNMASKED` update alongside `assertNoRawPii()`.
5. **Band 04 — Optional Cloud Grounding & Honest Scope:** Details `ONLY_IN_CLOUD` (`gemini-4-hydrogen` + Google Search + prompt-injection fencing) alongside transparent legal boundaries and offline fallback guarantees.
6. **Band 05 — Re-Hydrate Locally & Act:** Previews local `rehydrateText()` printable legal correspondence and optional `?intake=...` zero-PII Firestore intake codes.
7. **Band 06 — Privacy by Design Matrix:** 8 concrete engineering controls mapped directly to implemented browser modules.
8. **Band 07 — Final CTA & Footer:** Strong closing workspace invitation and scenario/anchor links.

---

## 3. Elevated Application Workspace (`App.tsx`, `TopBar.tsx`, Components)

- **Bi-Directional Navigation:** `<- Overview` button in `TopBar` returns cleanly from `#workspace` back to Landing Overview while preserving local IndexedDB vault state; `?intake=<code>` deep links still launch directly into the workspace `IntakeViewerDialog`.
- **Active Case Context Bar (`.case-context-bar`):** Displays active track tag (`BENEFITS` / `HOUSING` / `WAGES`), case title, city/state, doc count, and live airlock status badge (`N PII Locked Locally` vs `Pending Local Airlock`), hiding duplicate title text on `< 920px` mobile screens where `.mobile-rail-bar` already displays it.
- **Connected 4-Stage Stepper:** Displays explicit completion checkmarks (`Check`), current dark obsidian highlight, accessible disabled states, and concise sublabels (`Upload & store locally`, `Scrub PII & verify`, `Optional Search lookup`, `Re-hydrate & print`).
- **Explicit Responsive Shell (`grid-template-areas`):**
  - **`>= 1280px`:** `240px` left Case Rail | `minmax(0, 1fr)` Workspace (`920px` @ `1440px`, `760px` @ `1280px`) | `280px` Obsidian `HybridInspector` with compact `On-Device -> Airlock -> Cloud` pipeline strip.
  - **`920px–1279px`:** `232px` Case Rail | `minmax(0, 1fr)` Workspace with Inspector spanning bottom horizontally.
  - **`<= 919px`:** Single-column mobile layout with unpinned static TopBar, functional `.mobile-rail-bar` drawer toggle, `2×2` stepper at `<= 660px`, and intrinsic `auto-fit minmax()` form/airlock grids preventing squeezed columns.
