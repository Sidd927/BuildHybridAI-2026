# Risks and Blockers

| ID | Risk / Blocker | Status | Mitigation / Owner |
|---|---|---|---|
| R1 | `firebase login` has no authenticated account yet (`No authorized accounts`) | **Active External Blocker** | Building full Firebase config (`firebase.json`, `firestore.rules`, `.env.example`, App Check + Auth + Firestore + AI Logic). User only needs to run `firebase login` and paste their Firebase Web config into `.env.local` (or provide a project ID) to enable live cloud inference & Hosting deployment. |
| R2 | `chrome_devtools` MCP cannot attach (`DevToolsActivePort` missing; remote debugging not enabled in Chrome) | **Active External Blocker** | User can enable `chrome://inspect/#remote-debugging` in Chrome to allow automated live verification of `LanguageModel.availability()` and `ONLY_ON_DEVICE` inference, or verify manually in Chrome 158. |
| R3 | Silent cloud fallback in `PREFER_ON_DEVICE` could expose private data if local model isn't ready | **Mitigated by Architecture** | Privacy Airlock NEVER uses `PREFER_ON_DEVICE` for raw PII; it uses `ONLY_ON_DEVICE` + deterministic local regex scrubber + `assertNoRawPii()` pre-egress guard. |
| R4 | 5.7 days remaining until Nov 30, 2026 2:00 PM PST deadline | Active Constraint | Proceeding immediately to Stage 8 full implementation + automated Vitest suite. |
