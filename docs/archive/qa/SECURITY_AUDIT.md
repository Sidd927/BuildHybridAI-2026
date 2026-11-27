# Security & Privacy Audit: **ShieldDocket**

**Audit Date:** November 25, 2026

| Check | Status | Findings & Verification |
|---|---|---|
| **Secrets in Git** | **PASS** | `.gitignore` ignores `.env`, `.env.local`, `.env.*.local`, `.firebase/`. `.env.example` contains empty placeholders only. Zero service account JSONs or debug tokens committed. |
| **App Check Enforcement** | **PASS** | `src/lib/firebase.ts` initializes `ReCaptchaEnterpriseProvider` when `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY` is set; dev debug token strictly gated behind `import.meta.env.DEV`. |
| **Silent PII Fallback Prevention** | **PASS** | Sensitive extraction (`runLocalAirlockTriage`) uses `InferenceMode.ONLY_ON_DEVICE` and falls back ONLY to local deterministic regex/math—never silently calling cloud models with raw documents. |
| **Pre-Egress Guard (`assertNoRawPii`)** | **PASS** | Blocks `runCloudGroundedSynthesis`, `runPlainLanguageSimplify`, `syncSanitizedCaseToFirestore`, and `createSanitizedIntakePacket` if any SSN, routing number, or active Vault string appears in outbound JSON. |
| **Firestore Security Rules (`firestore.rules`)** | **PASS** | Owner-only `/users/{uid}/cases/{caseId}` (`request.auth.uid == uid`), strict field allowlist (`keys().hasOnly(...)`), 12k char cap, and server-side regex rejection of unredacted SSNs (`\d{3}-\d{2}-\d{4}` and `XXX-XX-\d{4}`). `/intakePackets/{shareCode}` requires `shareCode.size() >= 12` and disables `list`. |
| **XSS & Link Sanitization** | **PASS** | Zero `dangerouslySetInnerHTML` or `innerHTML`. `sanitizeCitationUrl()` enforces `http:`/`https:` before rendering `GroundingChunk` links with `rel="noopener noreferrer"`. |
| **Public Kiosk Safety** | **PASS** | 1-click "Purge Vault" native `<dialog>` wipes IndexedDB (`purgeAllLocalVault`) and resets UI state. |
