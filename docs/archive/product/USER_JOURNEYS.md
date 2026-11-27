# User Journeys: **ShieldDocket**

---

## Journey 1: First-Time User Facing a Multi-Document Benefits / Employment Deadline (Online, Chrome 139+ w/ Gemini Nano)
1. **Landing & Onboarding (10 sec):** User opens ShieldDocket. Calm header explains: *"Sensitive details stay on your device. Only anonymized facts reach the cloud."* Top status pill checks browser capability (`Checking on-device AI...` → shows `"Initialize Local AI"` button if downloadable, or `"Gemini Nano 4 Ready"`).
2. **Capture / Load Documents:** User clicks **"Load Sample Case: Benefits + Paystub + Volunteer Letter"** (or drops their own PNG/JPEG/PDF).
3. **Local Vault Triage (`ONLY_ON_DEVICE`):**
   - Within seconds, local Gemini Nano + deterministic parser run **without network egress** (`inferenceSource: "on_device"`).
   - Left/Main cards display:
     - **Urgent Deadline:** `December 9, 2026 (14 days remaining)` — *Loss of Medicaid coverage Dec 31 if unverified*.
     - **Cross-Document Reconciliation (Deterministic):** Work `48.50 hrs` + Volunteer `20.00 hrs` = `68.50 hrs` (11.50 hrs short of 80-hr path), **HOWEVER** Paystub Gross Pay = `$705.39` (**Exceeds `$580/mo` income threshold by `$125.39`**!).
4. **Privacy Airlock Diff Review:**
   - User sees highlighted PII locked in browser: `Maria L. Alvarez → [PERSON_1]`, `1884 Oak Hollow Dr, Apt 3B → [ADDR_1]`, `XXX-XX-4821 → [SSN_1]`, `044000037 / ••••3390 → [BANK_1]`, `3307-118-2290 → [CASE_1]`.
   - User toggles or adds a custom mask if desired, and inspects the exact JSON preview leaving the device.
5. **Cloud Grounded Synthesis (`ONLY_IN_CLOUD` — `gemini-4-hydrogen`):**
   - User clicks **"Run Grounded Legal & Agency Check"**.
   - `gemini-4-hydrogen` + Google Search returns state-specific Ohio Medicaid verification submission guidance, fair-hearing rights, step-by-step action checklist, and clickable `.gov` / legal-aid clinic links (`inferenceSource: "in_cloud"`).
6. **Local Re-Hydration & Export:**
   - ShieldDocket locally restores `Maria L. Alvarez` and `Case #3307-118-2290` into a clean **Response Cover Letter & Verification Packet** ready to print/copy, plus an optional **Zero-PII Firestore Intake Link** for a legal-aid helper.

---

## Journey 2: Offline Dead-Zone Triage (Transit / Courthouse / Outage)
1. User loses connectivity (`navigator.onLine === false` or DevTools Offline mode).
2. Top bar updates calmly to **Offline Vault Mode**.
3. User drops a photo of an eviction notice or paystub.
4. `ONLY_ON_DEVICE` Gemini Nano + local regex/arithmetic engine STILL extract the deadline countdown, wage math errors, PII airlock tokens, and generate a plain-language summary (`"What does this mean?"`) using `ONLY_ON_DEVICE`.
5. Cloud Synthesis button turns into **"Queue Cloud Grounding for When Online"** and persists the sanitized draft in IndexedDB.
6. When connectivity returns, a non-intrusive toast offers **"Back online — run queued grounded check now"**.

---

## Journey 3: Unsupported Browser / Judge Without Chrome Flag Enabled
1. Judge opens the live deployed URL in Safari, Firefox, or Chrome without the Gemini Nano flag.
2. ShieldDocket detects `LanguageModel` unavailable—displays a transparent, dignified banner: *"On-device Gemini Nano is not active in this browser. ShieldDocket's Local Deterministic Privacy Scrubber is protecting your PII locally, and AI synthesis is using Cloud Fallback (`IN_CLOUD`)."*
3. Deterministic regex scrubber still masks SSNs, routing/account numbers, phones, emails, addresses, and user-tagged names **before** sending to `gemini-3.5-flash-lite` / `gemini-4-hydrogen`, and telemetry truthfully displays `inferenceSource: "in_cloud"`. Every single user workflow still succeeds!
