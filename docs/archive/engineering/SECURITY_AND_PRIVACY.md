# Security and Privacy Specification: **ShieldDocket**

**Date:** November 25, 2026

---

## 1. Threat Model & Mitigations

| Threat | Mitigation |
|---|---|
| **Silent PII leakage via `PREFER_ON_DEVICE` fallback** | Sensitive extraction/redaction NEVER uses `PREFER_ON_DEVICE`. It uses `InferenceMode.ONLY_ON_DEVICE` when Gemini Nano is available, and falls back exclusively to **local deterministic regex/heuristic scrubbing** in-browser—never silently forwarding unredacted documents to the cloud! |
| **Accidental raw PII sent in Cloud Synthesis prompt** | Defense-in-depth `assertNoRawPii(payload, tokenMap)` guard checks the outbound JSON string for any raw SSN pattern, routing/account pattern, or mapped `TokenMap` real value and aborts the request if matched. |
| **Unauthorized Gemini API quota abuse** | **Firebase App Check** enforced (`ReCaptchaEnterpriseProvider` in production, `FIREBASE_APPCHECK_DEBUG_TOKEN` strictly gated to `import.meta.env.DEV` and never committed to Git). |
| **Raw PII written to Cloud Firestore** | Client only serializes `SanitizedCaseRecord` (no `rawText`, no `imageDataUrl`, no `tokenMap`). Firestore Security Rules (`firestore.rules`) enforce authenticated `ownerUid == request.auth.uid`, strict field allowlists, string length caps, and read-only public `/intakePackets/{shareCode}` containing zero PII. |
| **Secrets leaked in public GitHub repository** | `.env.local` gitignored; `.env.example` documents non-secret Firebase Web config fields; zero service account keys or debug tokens in repo. |
| **XSS from AI-generated markdown/citations** | Render all AI output via React text nodes / structured JSON cards—never `dangerouslySetInnerHTML`. Validate grounding URLs strictly (`https:`/`http:` protocol check) before rendering `<a>` links. |
| **Shared/public computer exposure (library kiosk)** | Prominent **"Purge Local Vault"** button opens confirmation `<dialog>`, wiping all IndexedDB keys, `localStorage` flags, and in-memory state immediately. |
