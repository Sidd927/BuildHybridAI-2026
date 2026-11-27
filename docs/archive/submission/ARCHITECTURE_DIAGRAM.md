# Architecture & Hybrid Flow Diagrams

## 1. Hybrid Split-Inference Sequence

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant Browser as Browser Vault (IndexedDB + PDF.js)
  participant Nano as On-Device Gemini Nano 4 (ONLY_ON_DEVICE)
  participant Guard as Airlock Diff + assertNoRawPii()
  participant Cloud as Cloud Gemini 4 Hydrogen + Search (ONLY_IN_CLOUD)
  participant FS as Cloud Firestore (Zero-PII)

  User->>Browser: Drop notice.png, paystub.png, PDF, or text
  Browser->>Browser: Deterministic regex PII + math + deadline checks
  Browser->>Nano: Single-turn JSON Schema triage (<= 9,216 tokens)
  Nano-->>Browser: inferenceSource = "on_device" + entities + summary
  Browser->>User: Display Side-by-Side Airlock Diff + Token Vault
  User->>Guard: Toggle/mask entities + City/State only
  Guard->>Guard: Scrub filenames/jurisdiction & block raw SSN/routing/Vault PII
  Guard->>Cloud: Anonymized brief + Google Search tool (App Check verified)
  Cloud-->>Browser: inferenceSource = "in_cloud" + .gov citations + checklist
  Browser->>User: Re-hydrate [PERSON_1], [ORG_1], [ID_1] locally (block SSN/BANK)
  User->>FS: Optional: Save sanitized timeline & sd_ intake shareCode
```
