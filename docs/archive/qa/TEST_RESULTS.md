# QA Test Results: **ShieldDocket** (Phase L Verified)

**Run Date:** November 25, 2026  
**Command:** `npm test && npm run build`

---

## 1. Automated Test Suite Results (Observed After Final Edit)

- **Test Runner:** Vitest `v5.1.1` (jsdom environment with browser ESM `@firebase/ai` alias)
- **Result:** **5 / 5 test files passed, 22 / 22 tests passed (0 skipped, 0 relaxed assertions)** in `805ms`.

| File | Tests | Outcome | Verified Scope |
|---|---|---|---|
| `src/domain/__tests__/piiAirlock.test.ts` | 4 | **PASS** | SSN/routing/account/P.O. Box/address/phone/email/ID/name + surname alias (`Ms. Alvarez`) masking; case-insensitive `assertNoRawPii()` blocking; `rehydrateText()`; entity toggle behavior. |
| `src/domain/__tests__/mathVerifier.test.ts` | 5 | **PASS** | Medicaid hours + income reconciliation, multi-paystub summation (`$690.00`), overtime straight-time shortfall (`$76.50`), relative `3-day` notice deadline + housing late-fee ratio, impossible calendar date (`Feb 30`) rejection, empty/malformed doc safety. |
| `src/services/__tests__/hybridAi.test.ts` | 5 | **PASS** | `AirlockViolationError` pre-egress block, missing `.env.local` message, runtime `LanguageModel` exception -> `local_deterministic` fallback, zero-PII `buildLocalIntakePreview`, and **browser `ChromeAdapterImpl` `ONLY_ON_DEVICE` + `PREFER_ON_DEVICE` routing (`inferenceSource: "on_device"`) with mocked `window.LanguageModel`**. |
| `src/components/__tests__/App.test.tsx` | 5 | **PASS** | Landmarks & single visible `<h1>`, unsupported `.exe` & >15 MB upload rejections, full Step 1→Step 2→Custom Mask→Zero-PII Intake Preview verification, offline queue & online recovery banner, Chrome AI Setup & Purge Vault `<dialog>` reset. |
| `src/components/__tests__/walkthrough.test.tsx` | 3 | **PASS** | Phase L 3-scenario local walkthrough: Sample 1 (3 PNG fixtures + Zoom modal + math + honest cloud error + personal/anonymized toggle + Copy + Print), Sample 2 (`23.91%` late fee + zero PII leaks), Sample 3 (`$76.50` overtime shortfall + **`742 W Fulton St`** directional street fix + zero PII leaks). |

## 2. Production Build Verification

- **`tsc -b && vite build`:** **PASS** (0 errors, built in `189ms`).
  - `dist/assets/index-C2gwyoFF.js`: `107.54 kB` (`33.68 kB` gzip)
  - `dist/assets/react-vendor-Db-_YT-E.js`: `218.77 kB` (`68.25 kB` gzip)
  - `dist/assets/pdfLocal-CKZcgvPC.js`: `443.43 kB` (lazy chunk loaded only on PDF upload)
  - `dist/assets/firebase-vendor-VDpJDK7U.js`: `680.91 kB`
- **Dev Server Route Check:** `http://localhost:5173/` (`200 OK`), `/fixtures/notice.png` (`200 OK`), `/manifest.webmanifest` (`200 OK`).

## 3. Unverified Live External Checks (Explicitly Separated)

| Check | Status | Reason / Blocker |
|---|---|---|
| Live Chrome 158 visual rendering & `window.LanguageModel` on real Gemini Nano weights | **UNVERIFIED** | Host Chrome remote debugging (`DevToolsActivePort`) not enabled |
| Live Cloud `gemini-4-hydrogen` + Google Search `searchEntryPoint` + App Check | **UNVERIFIED** | `.env.local` Firebase Web config & `firebase login` not yet provided |
| Live Cloud Firestore rules & `?intake=` share-link round-trip | **UNVERIFIED** | Requires live Firebase project or Firebase Emulator run |
