# Stage 3 — Diverse Project Concept Candidates (16 Concepts)

**Date:** November 25, 2026  
**Platform Baseline:** Web (Chrome Desktop v139+ / Responsive PWA) using Firebase AI Logic (`firebase@13.4.0`), Gemini Nano 4 (on-device), `gemini-4-hydrogen` / `gemini-3.8-flash` / `gemini-3.5-flash-lite` (cloud free tier), Firebase App Check, Firestore, Auth, Hosting.

---

## Candidate 1: **ShieldDocket** (Citizen & Worker Rights Privacy Airlock)
1. **One-sentence description:** A privacy-first civic defense workspace that scans eviction notices, paystubs, and benefit/collection letters completely on-device to extract deadlines and strip SSNs/addresses before grounding anonymized facts in state & municipal law via cloud Gemini 4 Hydrogen.
2. **Target audience:** Self-represented tenants, hourly workers experiencing wage discrepancies, legal aid navigators, and public-benefit recipients.
3. **Actual problem:** 92% of low-income civil legal needs go unassisted; 66–86% appear unrepresented; >\$50B/yr in wage theft; users fear pasting SSNs, bank info, addresses, and leases into cloud AI and often lack connectivity in transit/courthouses.
4. **Why it matters:** Missing a 3-to-5-day response deadline causes irreversible default evictions or lost wages.
5. **Existing alternatives:** Consumer ChatGPT (leaks PII, hallucinates local law), rigid court form wizards (fail on messy photos/paystubs), paid legal tech.
6. **Differentiation:** Interactive visual **Privacy Airlock** (local Gemini Nano detects & masks PII + extracts urgent deadlines offline; cloud Gemini 4 Hydrogen + Google Search grounding cites exact local statutes & legal aid clinics; local engine re-hydrates personalized response letters without the cloud ever seeing user identity).
7. **Main workflow:** Upload/snap notice or paystub → On-device triage & deadline countdown (works offline) → Visual Redaction Diff (user reviews/edits masked entities) → Anonymized Cloud Legal Grounding & Action Checklist → Local Re-Hydrated Draft Response Letter / Wage Calculation Worksheet.
8. **On-device AI:** `ONLY_ON_DEVICE` multimodal OCR/extraction of notice type, dates, dollar amounts, and contextual PII span detection + local offline plain-language summary.
9. **Cloud AI:** `ONLY_IN_CLOUD` (`gemini-4-hydrogen` with Google Search grounding) for current state/city tenant/labor statutes, affirmative defense checklist, and legal-aid clinic lookup on sanitized JSON.
10. **Why hybrid is necessary:** Cloud-only leaks SSNs/addresses/paystubs and fails offline; local-only hits 9.2k token cap, lacks current municipal law grounding, and cannot cross-analyze multi-page leases + paystubs.
11. **Firebase AI Logic integration:** Dual-mode `GenerativeModel` instances (`ONLY_ON_DEVICE` for airlock/triage, `PREFER_ON_DEVICE` for quick plain-language rewrites, `ONLY_IN_CLOUD` for grounded statutory analysis) with live `inferenceSource` telemetry.
12. **Other Firebase services:** App Check (reCAPTCHA Enterprise / debug), Auth (optional Anonymous + Google sign-in), Firestore (encrypted/sanitized case timelines, zero raw PII persisted in cloud by default), Hosting.
13. **Architecture:** React + TypeScript + Vite PWA + IndexedDB local vault + Firebase AI Logic Web SDK + Service Worker offline shell.
14. **Platform feasibility:** High — uses JPEG/PNG image + text on-device (verified supported), JSON structured output, and Search-grounded cloud `gemini-4-hydrogen`.
15. **Data requirements:** User-supplied document images/text + built-in sample fixtures (anonymized sample paystub/notice/letter).
16. **Security & privacy:** Raw documents & PII map live strictly in browser memory/IndexedDB; cloud receives `[PERSON_1]` tokens only; App Check enforced.
17. **Real-world impact:** Directly empowers unrepresented individuals facing eviction, wage theft, or administrative churn without risking PII exposure.
18. **Difficulty:** Medium-High (building truly reliable local PII airlock + clean diff UX + Search-grounded legal synthesis + disclaimers).
19. **Main technical risks:** On-device Gemini Nano missing subtle PII in noisy document photos → mitigate with hybrid deterministic regex + on-device LLM two-pass scrubber + mandatory human-review diff gate before cloud call.
20. **Demo potential:** Dramatic live demo: drop unredacted paystub/eviction notice offline → instant local deadline card & highlighted redaction shield → go online → grounded statute defense + locally re-hydrated response letter.
21. **Competition differentiation:** Turns "on-device vs cloud" into a tangible **trust boundary** judges can *see* in action, rather than a generic offline notes toggle.
22. **Failure modes:** Legal liability perception (must include crisp "not legal advice" framing + statutory citations); weak redaction accuracy if relying solely on regex or solely on 3B LLM.

---

## Candidate 2: **KinKeep** (Post-Discharge Family Caregiver & Medication Safety Hub)
1. **One-sentence description:** An offline-resilient caregiving command center that reads pill bottles and discharge sheets locally to keep private health data on-device while using cloud Gemini 4 Hydrogen on de-identified regimens to catch drug conflicts, reconcile changes, and sync plain-language shift handoffs.
2. **Target audience:** Family caregivers (especially "sandwich generation" spouses/adult children) coordinating home care after hospital discharge.
3. **Actual problem:** 78% of family caregivers experience burnout; home medication error rates hit 30–89% (13.5 errors/yr); 38% post-discharge nonadherence causes preventable readmissions.
4. **Why it matters:** Exhausted caregivers make fatal dosing mistakes during hospital-to-home transitions; raw discharge papers contain sensitive PHI.
5. **Existing alternatives:** Medisafe (manual entry, no discharge reconciliation), ChatGPT (HIPAA/PHI exposure, no shift state), hospital EHRs (clinician-only).
6. **Differentiation:** Local PHI Airlock strips patient name/DOB/MRN/address locally; offline pill-bottle camera check works in hospital basements/rural homes; cloud `gemini-4-hydrogen` reconciles 20-page de-identified discharge PDFs against current meds + checks drug interactions + generates TTS spoken shift briefings; Firestore syncs safe shift checklists across siblings.
7. **Main workflow:** Snap pill bottles + paste/upload discharge text → Local `ONLY_ON_DEVICE` PHI scrub & bottle extraction → Offline Med-Card & Dose Checklist → Anonymized Cloud Med-Reconciliation (flags stopped/changed/conflicting meds) → Local Re-Hydration + Co-Caregiver Shift Handoff Link via Firestore.
8. **On-device AI:** `ONLY_ON_DEVICE` multimodal bottle-label extraction (JPEG/PNG), PHI detection/scrubbing, and offline plain-language "What is this pill for & when do I take it?" lookup.
9. **Cloud AI:** `ONLY_IN_CLOUD` (`gemini-4-hydrogen`) for 1M-token discharge PDF reconciliation, polypharmacy conflict flagging via Search grounding, and optional `gemini-3.8-flash-tts` audio shift handoff.
10. **Why hybrid is necessary:** Caregivers need instant offline answers at 2 AM in dead zones without leaking patient MRNs/diagnoses to cloud, plus heavy multi-document clinical reconciliation that exceeds 9.2k local tokens.
11. **Firebase AI Logic integration:** `ONLY_ON_DEVICE` (PHI airlock + bottle scan), `PREFER_ON_DEVICE` (offline caregiver Q&A / simplified instructions), `ONLY_IN_CLOUD` (multi-PDF reconciliation & interaction grounding).
12. **Other Firebase services:** App Check, Firestore (co-caregiver shift log & dose checkoffs using anonymized patient alias), Auth, Hosting.
13. **Architecture:** React + TypeScript PWA + IndexedDB + Service Worker + Firebase AI Logic + Firestore offline persistence.
14. **Platform feasibility:** High — PDFs handled cleanly via cloud `gemini-4-hydrogen` (or local PDF.js text extraction → local scrub → cloud!), pill bottles via JPEG/PNG on-device.
15. **Data requirements:** User photos/PDFs + realistic clinical discharge & pill-bottle test fixtures.
16. **Security & privacy:** Zero raw patient identity/MRN sent to cloud or Firestore; local alias mapping; prominent clinical safety disclaimer ("verify with pharmacist/prescriber").
17. **Real-world impact:** Directly reduces preventable home medication errors and caregiver cognitive overload.
18. **Difficulty:** Medium-High (PDF text extraction/scrubbing, drug reconciliation table UI, shift handoff sync).
19. **Main technical risks:** Medical hallucination/liability risk → must frame strictly as a reconciliation/question-prep assistant with exact source-line citations and "Ask Your Pharmacist" flags rather than autonomous prescribing.
20. **Demo potential:** Extremely emotional, universal human story: tired daughter at kitchen table with 4 pill bottles + dense discharge sheet → instant offline bottle triage + local PHI shield → cloud catches duplicate blood-thinner conflict → clean morning/evening handoff card synced to brother's screen.
21. **Competition differentiation:** Combines **privacy airlock + offline resilience + multi-user Firestore care sync** around a deeply relatable, empirically proven crisis.
22. **Failure modes:** If medical disclaimers aren't airtight or drug interaction outputs look overconfident; if PDF upload bypasses local PHI scrubbing (solve by extracting PDF text client-side with `pdfjs-dist` so even PDFs are scrubbed locally BEFORE cloud!).

---

## Candidate 3: **BillGuard** (Medical Bill & EOB Error Auditor)
1. **One-sentence description:** Audits itemized hospital bills and insurance EOBs for duplicate charges, upcoding, and No Surprises Act violations by stripping patient PHI locally before running cloud billing analysis.
2. **Target audience:** Patients and families facing unexpected medical bills in the US.
3. **Actual problem:** Up to 50%+ of medical bills contain errors; patients fear uploading bills with SSNs, diagnoses, and policy IDs to cloud AI.
4. **Why it matters:** Erroneous bills cause medical debt and credit ruin.
5. **Existing alternatives:** Paid patient advocates (take 25–35% of savings), Goodbill, ChatGPT (PHI leak).
6. **Differentiation:** Client-side PDF/photo extraction + `ONLY_ON_DEVICE` PHI airlock → cloud CPT/HCPCS error audit → locally re-hydrated itemized dispute letter.
7. **Main workflow:** Upload bill/EOB → local scrub of name/member ID/DOB → cloud line-item anomaly audit → export dispute letter.
8. **On-device AI:** `ONLY_ON_DEVICE` image/text PHI scrubbing & line-item pre-parsing.
9. **Cloud AI:** `ONLY_IN_CLOUD` (`gemini-4-hydrogen` + Search grounding) for CPT code verification and billing regulation citations.
10. **Why hybrid is necessary:** PHI privacy + 1M-token multi-page EOB math & live billing code lookup.
11. **Firebase AI Logic integration:** Hybrid `ONLY_ON_DEVICE` + `ONLY_IN_CLOUD` with `inferenceSource` tracking.
12. **Other Firebase services:** App Check, Auth, Firestore (anonymized audit templates), Hosting.
13. **Architecture:** React PWA + `pdfjs-dist` + Firebase AI Logic.
14. **Platform feasibility:** High.
15. **Data requirements:** Sample itemized bills/EOBs.
16. **Security & privacy:** Local-only PHI vault.
17. **Real-world impact:** Saves households hundreds to thousands of dollars.
18. **Difficulty:** Medium.
19. **Main technical risks:** Narrower offline need (people audit medical bills at home with Wi-Fi; offline value is weaker than emergency/field/caregiving/courtroom).
20. **Demo potential:** Good financial savings hook, slightly dry tabular UX.
21. **Competition differentiation:** Strong privacy angle, weaker offline story.
22. **Failure modes:** Feels US-centric and purely financial/tabular; offline inference feels somewhat forced.

---

## Candidate 4: **IEP Bridge** (Special Education Parent Co-Pilot)
1. **One-sentence description:** Helps parents decode 40-page special education IEPs and psychological evaluations by pseudonymizing child PII on-device under FERPA-aligned principles before using cloud Gemini 4 Hydrogen to surface service gaps and collaborative meeting questions.
2. **Target audience:** Parents of children with disabilities/IEPs and family advocates.
3. **Actual problem:** Dense 30–60 page evaluations overwhelm families; pasting minor children's diagnoses/names into ChatGPT creates permanent sensitive records.
4. **Why it matters:** Empowered parents secure better educational accommodations without adversarial deadlock.
5. **Existing alternatives:** Paid special-ed advocates (\$150–\$300/hr), ChatGPT (child privacy risk + overly combative outputs).
6. **Differentiation:** Local child-identity pseudonymizer + cloud `gemini-4-hydrogen` longitudinal goal-vs-evaluation gap matrix + constructive IDEA-grounded dialogue scripts.
7. **Main workflow:** Drop IEP/psych eval PDF → client-side text extraction + `ONLY_ON_DEVICE` child-PII scrub → cloud alignment check → local re-hydrated meeting prep guide.
8. **On-device AI:** `ONLY_ON_DEVICE` child-PII detection & chunk-level glossary/reading-level translation offline.
9. **Cloud AI:** `ONLY_IN_CLOUD` (`gemini-4-hydrogen`) for 40-page evaluation-to-goal cross-referencing.
10. **Why hybrid is necessary:** Child privacy + 40-page documents far exceed 9.2k local tokens.
11. **Firebase AI Logic integration:** Split `ONLY_ON_DEVICE` scrubber/offline glossary + `ONLY_IN_CLOUD` synthesis.
12. **Other Firebase services:** App Check, Auth, Firestore (saved meeting agendas), Hosting.
13. **Architecture:** React PWA + `pdfjs-dist` + Firebase AI Logic.
14. **Platform feasibility:** High.
15. **Data requirements:** Realistic mock IEP/psych-eval fixtures.
16. **Security & privacy:** Minor child data never leaves browser unmasked.
17. **Real-world impact:** High equity impact for families.
18. **Difficulty:** Medium.
19. **Main technical risks:** Narrower audience; offline story is mostly limited to reading meeting notes in school conference rooms.
20. **Demo potential:** Compelling, though judges without special-ed context take longer to grasp psychometric scoring.
21. **Competition differentiation:** Strong child-privacy hook.
22. **Failure modes:** Niche domain comprehension barrier for general judges.

---

## Candidate 5: **SourceAirlock** (Investigative Journalist & Whistleblower Zero-Trust Workspace)
1. **One-sentence description:** An airlock-enforced investigative desk where reporters transcribe and pseudonymize sensitive source notes strictly on-device (`ONLY_ON_DEVICE`) before querying cloud Gemini 4 Hydrogen for public-record cross-referencing.
2. **Target audience:** Investigative journalists, NGO human-rights researchers, legal investigators.
3. **Actual problem:** Cloud AI retention logs can be subpoenaed, destroying source privilege; local-only tools lack wide public-record grounding.
4. **Why it matters:** Protects whistleblowers and journalists in high-risk environments.
5. **Existing alternatives:** Offline Whisper + manual find/replace; air-gapped Linux machines.
6. **Differentiation:** Enforces `ONLY_ON_DEVICE` hardware-locked vault mode + deterministic pseudonym map + Search-grounded cloud verification on scrubbed claims.
7. **Main workflow:** Import source notes → `ONLY_ON_DEVICE` entity & stylometry risk scan → manual/AI pseudonym lock → cloud public-record fact-check.
8. **On-device AI:** `ONLY_ON_DEVICE` entity extraction, indirect-identifier flagging (locations/titles), offline claim indexing.
9. **Cloud AI:** `ONLY_IN_CLOUD` + Google Search grounding for verifying dates, corporate filings, public statements.
10. **Why hybrid is necessary:** Subpoena risk forbids raw cloud upload; fact-checking requires live web grounding.
11. **Firebase AI Logic integration:** Strict `ONLY_ON_DEVICE` vault + `ONLY_IN_CLOUD` grounded verifier.
12. **Other Firebase services:** App Check, Firestore (public-safe research boards), Hosting.
13. **Architecture:** React PWA + IndexedDB encrypted-at-rest local store + Firebase AI Logic.
14. **Platform feasibility:** Medium-High (audio transcription is NOT supported on-device in Chrome Web Prompt API—text/images only!).
15. **Data requirements:** Sample investigative memos/leaks.
16. **Security & privacy:** Highest bar—if a user switches browsers without Chrome Prompt API, fallback must NOT silently upload leaks!
17. **Real-world impact:** High importance, narrow professional niche.
18. **Difficulty:** High (journalists demand cryptographic/operational rigor beyond browser demo capabilities; Chrome Prompt API doesn't support local audio yet).
19. **Main technical risks:** Judges may question whether browser Chrome flags meet true whistleblower opsec standards.
20. **Demo potential:** Dramatic "leaked memo" scenario, but narrower everyday empathy.
21. **Competition differentiation:** Very sharp security framing.
22. **Failure modes:** Chrome on-device model lacks local audio transcription; opsec skepticism from security-savvy judges.

---

## Candidate 6: **CalmShield** (Senior Scam & Phishing Desktop Guard)
1. **One-sentence description:** Protects older adults and their families from sophisticated AI scams by inspecting suspicious email/web screenshots locally first (`ONLY_ON_DEVICE`) to strip bank/personal details before verifying domain and FTC fraud patterns in the cloud.
2. **Target audience:** Older adults using desktop/laptop browsers and their adult-child tech helpers.
3. **Actual problem:** \$3B reported elder fraud losses in 2025 (FTC); cloud screenshot scanners leak banking/personal info.
4. **Why it matters:** Prevents catastrophic life-savings losses.
5. **Existing alternatives:** ScamLens, Scamless, native Android/iOS SMS spam filters.
6. **Differentiation:** Local PII redaction on screenshots + calm, non-panic plain-language breakdown + Search-grounded live domain/FTC scam verification.
7. **Main workflow:** Paste suspicious email/screenshot → local triage & account-number mask → cloud FTC/domain verification → clear "Safe / Pause / Red Flags" card + 1-click "Ask Family Member" anonymized share link.
8. **On-device AI:** `ONLY_ON_DEVICE` screenshot OCR/scam urgency heuristic + bank/account/phone masking.
9. **Cloud AI:** `ONLY_IN_CLOUD` + Google Search grounding to check impersonated agency numbers, domain legitimacy, recent FTC alerts.
10. **Why hybrid is necessary:** Banking screenshots shouldn't go raw to cloud; scammer URLs/campaigns evolve daily requiring Search grounding.
11. **Firebase AI Logic integration:** `ONLY_ON_DEVICE` screenshot pass + `ONLY_IN_CLOUD` grounded check.
12. **Other Firebase services:** App Check, Firestore (shared family check-in alerts), Hosting.
13. **Architecture:** React PWA + Chrome Extension companion option.
14. **Platform feasibility:** High.
15. **Data requirements:** Sample phishing emails/screenshots.
16. **Security & privacy:** Account numbers stripped locally.
17. **Real-world impact:** High financial protection.
18. **Difficulty:** Medium.
19. **Main technical risks:** Most elder smishing happens on mobile SMS/WhatsApp, not Chrome Desktop; feels crowded with existing Google/Apple built-in scam detectors.
20. **Demo potential:** Clean, relatable, but risks looking like a simple "is this a scam?" single-prompt wrapper.
21. **Competition differentiation:** Moderate.
22. **Failure modes:** "Could be a simple prompt wrapper" impression with judges; mobile SMS mismatch on desktop web.

---

## Candidate 7: **FieldPulse** (Offline-First Disaster & Community Health Triage)
1. **One-sentence description:** Enables disaster volunteers and rural community workers to capture structured incident/patient triage cards via offline on-device Gemini Nano and auto-sync aggregated situational briefs to cloud Gemini 4 Hydrogen when connectivity returns.
2. **Target audience:** Search-and-rescue volunteers, CERT teams, rural health clinics.
3. **Actual problem:** Disaster/rural dead zones break cloud triage tools, delaying resource coordination.
4. **Why it matters:** Minutes matter during outages and mass-casualty/disaster relief.
5. **Existing alternatives:** Paper triage tags, ERTriage, rugged military tablets.
6. **Differentiation:** Browser PWA store-and-forward queue with local structured JSON extraction + cloud multi-incident prioritization & supply routing.
7. **Main workflow:** Offline incident photo/note → local structured JSON severity tag → queued in IndexedDB → reconnect → cloud EOC cross-site synthesis & Firestore command board.
8. **On-device AI:** `ONLY_ON_DEVICE` structured JSON extraction from messy field notes & damage/injury photos.
9. **Cloud AI:** `ONLY_IN_CLOUD` (`gemini-4-hydrogen`) batch synthesis across 50+ incidents + Maps/Search resource lookup.
10. **Why hybrid is necessary:** Zero connectivity in field; central command needs cross-incident synthesis.
11. **Firebase AI Logic integration:** `ONLY_ON_DEVICE` field card + `ONLY_IN_CLOUD` batch commander brief.
12. **Other Firebase services:** App Check, Firestore (offline persistence + command board), Auth, Hosting.
13. **Architecture:** Offline-first React PWA + IndexedDB sync queue.
14. **Platform feasibility:** Medium (Chrome Desktop v139+ is required for Web on-device inference—field responders use phones/tablets, NOT desktop Chrome, and Chrome Android doesn't support Web Prompt API!).
15. **Data requirements:** Simulated disaster incident logs/photos.
16. **Security & privacy:** Standard incident data minimization.
17. **Real-world impact:** High in theory, weak platform fit on Desktop Web.
18. **Difficulty:** Medium.
19. **Main technical risks:** **Critical Platform Mismatch:** Web on-device Gemini Nano only runs on Chrome *Desktop* v139+, whereas disaster field workers carry phones in the field, not laptops!
20. **Demo potential:** Cool command dashboard, but judge immediately asks "why is a disaster field worker using Chrome Desktop?"
21. **Competition differentiation:** Weakened by platform mismatch.
22. **Failure modes:** Fails the "real user hardware" test on Web Desktop.

---

## Candidate 8: **LeaseLens** (Pre-Signing Rental Lease & Security Deposit Protector)
1. **One-sentence description:** Scans residential leases locally to strip tenant/landlord identifiers and spot hidden fees offline, then grounds clauses against state tenant laws via cloud Gemini 4 Hydrogen before renters sign.
2. **Target audience:** Renters, college students, relocating workers.
3. **Actual problem:** Renters sign 25-page leases with illegal fee-shifting, illegal entry, or predatory auto-renewal clauses.
4. **Why it matters:** Prevents deposit theft and unlawful lease traps.
5. **Existing alternatives:** Lawgood, ChatGPT.
6. **Differentiation:** Local PII scrubbing + cloud state-law grounding + redline counter-email generator.
7. **Main workflow:** Upload lease PDF → local text extract & PII mask → cloud clause-by-clause legality audit → local re-hydrated negotiation email.
8. **On-device AI:** `ONLY_ON_DEVICE` PII masking + clause flagging.
9. **Cloud AI:** `ONLY_IN_CLOUD` + Search grounding for state landlord-tenant statutes.
10. **Why hybrid is necessary:** Privacy + 25-page lease exceeds 9.2k local tokens.
11. **Firebase AI Logic integration:** `ONLY_ON_DEVICE` + `ONLY_IN_CLOUD`.
12. **Other Firebase services:** App Check, Firestore, Hosting.
13. **Architecture:** React PWA + `pdfjs-dist`.
14. **Platform feasibility:** High.
15. **Data requirements:** Sample leases.
16. **Security & privacy:** Strong.
17. **Real-world impact:** Useful, though narrower/less urgent than active eviction/wage/medical safety crises (and could actually be a sub-mode of a broader Citizen Rights platform!).
18. **Difficulty:** Medium.
19. **Main technical risks:** Feels like a narrow feature rather than a category-defining platform.
20. **Demo potential:** Moderate.
21. **Competition differentiation:** Moderate.
22. **Failure modes:** Too narrow on its own; overlaps with Candidate 1 (`ShieldDocket`).

---

## Candidate 9: **ClearClaim** (Auto/Home Insurance Claim & Repair Estimate Auditor)
1. **One-sentence description:** Strips policy numbers, VINs, and home addresses locally before comparing insurance denial/payout letters against itemized contractor estimates using cloud Gemini 4 Hydrogen.
2. **Target audience:** Homeowners and drivers navigating post-accident or storm claims.
3. **Actual problem:** Underpaid claims and opaque policy exclusions leave consumers overwhelmed.
4. **Why it matters:** Thousands of dollars per claim at stake.
5. **Existing alternatives:** Public adjusters (take 10–20%), ChatGPT.
6. **Differentiation:** Local VIN/policy/photo airlock + cloud multi-document policy-vs-estimate gap analysis.
7. **Main workflow:** Upload policy PDF + repair estimate photo → local mask → cloud discrepancy table → re-hydrated supplement request.
8. **On-device AI:** `ONLY_ON_DEVICE` photo estimate parsing + PII masking.
9. **Cloud AI:** `ONLY_IN_CLOUD` 1M-token policy comparison.
10. **Why hybrid is necessary:** 60-page insurance policies exceed local token limit + policy privacy.
11. **Firebase AI Logic integration:** `ONLY_ON_DEVICE` + `ONLY_IN_CLOUD`.
12. **Other Firebase services:** App Check, Auth, Firestore, Hosting.
13. **Architecture:** React PWA.
14. **Platform feasibility:** High.
15. **Data requirements:** Sample policy & estimate.
16. **Security & privacy:** High.
17. **Real-world impact:** Meaningful financial impact.
18. **Difficulty:** Medium.
19. **Main technical risks:** Weak offline story; episodic usage (once every few years).
20. **Demo potential:** Good, but less urgent human impact than healthcare or civil rights.
21. **Competition differentiation:** Moderate.
22. **Failure modes:** Low frequency of use; feels like a single-purpose doc comparison tool.

---

## Candidate 10: **DyslexiRead** (Offline-First Neurodivergent Reading & Study Companion)
1. **One-sentence description:** Adapts dense school readings into dyslexia-friendly chunked guides, vocabulary cards, and self-quizzes instantly offline on-device, escalating complex multi-chapter synthesis and natural TTS audio to the cloud when needed.
2. **Target audience:** Dyslexic/ADHD students and adult learners on school/home laptops.
3. **Actual problem:** Dense PDFs and textbook chapters create severe reading fatigue; school Chromebooks/home Wi-Fi are unreliable; privacy of student IEPs/learning profiles matters.
4. **Why it matters:** Improves comprehension and independence for ~15–20% of students with reading/attention differences.
5. **Existing alternatives:** Speechify (expensive subscription), Immersive Reader (basic formatting, not deep AI adaptation), Khanmigo.
6. **Differentiation:** Zero-cost offline local chunking/simplification/flashcards (`PREFER_ON_DEVICE`) + cloud `gemini-3.8-flash-tts` natural narration & `gemini-4-hydrogen` full-chapter concept mapping.
7. **Main workflow:** Paste/drop reading → instant local bionic/chunked view & offline comprehension checks → optional cloud TTS & deep study guide → Firestore progress sync.
8. **On-device AI:** `PREFER_ON_DEVICE` paragraph simplification, key-term extraction, 3-question recall quiz.
9. **Cloud AI:** `ONLY_IN_CLOUD` (`gemini-4-hydrogen` + `gemini-3.8-flash-tts`) for multi-chapter synthesis and expressive audio.
10. **Why hybrid is necessary:** Instant zero-cost offline reading adaptation on every paragraph without burning cloud tokens, plus cloud TTS/long-chapter synthesis.
11. **Firebase AI Logic integration:** `PREFER_ON_DEVICE` for reading chunks + `ONLY_IN_CLOUD` for full-text/TTS.
12. **Other Firebase services:** App Check, Auth, Firestore (saved reading decks), Hosting.
13. **Architecture:** React PWA + IndexedDB + Web Audio.
14. **Platform feasibility:** High (fits Desktop/Chromebook Chrome well!).
15. **Data requirements:** Sample textbooks/articles.
16. **Security & privacy:** Local student reading profile stays on-device.
17. **Real-world impact:** High accessibility appeal.
18. **Difficulty:** Medium.
19. **Main technical risks:** Many "AI study helper / PDF reader" entries exist in every hackathon; high risk of looking generic unless uniquely differentiated.
20. **Demo potential:** Visually nice typography/reading modes, but "summarize & quiz my PDF" is one of the most common hackathon clichés.
21. **Competition differentiation:** Low-Moderate (crowded space).
22. **Failure modes:** Judges immediately think "another AI study / notes wrapper."

---

## Candidate 11: **VisaCompass** (Immigrant & Work-Visa Paperwork Readiness Airlock)
1. **One-sentence description:** Checks visa packets, employer offer letters, and I-94/passport scans locally without exposing immigration PII to servers, while grounding requirements in current USCIS policy via cloud Gemini 4 Hydrogen.
2. **Target audience:** Visa applicants, international students, immigrant workers.
3. **Actual problem:** Small paperwork errors cause RFEs or visa denials; applicants fear uploading passports/A-numbers/addresses to cloud AI.
4. **Why it matters:** High-stakes life impact; legal counsel is expensive.
5. **Existing alternatives:** Boundless (paid), boundless forums, ChatGPT (severe PII risk).
6. **Differentiation:** Local passport/ID/SSN masking + cloud USCIS requirement grounding & timeline consistency check.
7. **Main workflow:** Upload packet docs → local PII mask & date extraction → cloud consistency & USCIS policy check.
8. **On-device AI:** `ONLY_ON_DEVICE` document date/name extraction & PII stripping.
9. **Cloud AI:** `ONLY_IN_CLOUD` + Search grounding for current USCIS form editions/fees/rules.
10. **Why hybrid is necessary:** Immigration PII is ultra-sensitive; USCIS rules change constantly.
11. **Firebase AI Logic integration:** `ONLY_ON_DEVICE` + `ONLY_IN_CLOUD`.
12. **Other Firebase services:** App Check, Firestore, Hosting.
13. **Architecture:** React PWA.
14. **Platform feasibility:** High.
15. **Data requirements:** Mock visa/offer letters.
16. **Security & privacy:** Extreme sensitivity.
17. **Real-world impact:** Meaningful, high stakes.
18. **Difficulty:** High (huge diversity of visa categories; high risk of inaccurate immigration guidance causing severe harm).
19. **Main technical risks:** Liability and domain breadth—impossible to validate across dozens of visa forms reliably in 5 days.
20. **Demo potential:** Good, but risky legally/ethically.
21. **Competition differentiation:** Strong privacy story.
22. **Failure modes:** Over-broad legal scope; inaccurate advice risk.

---

## Candidate 12: **SubSafe** (Freelancer NDA & Scope-Creep Airlock)
1. **One-sentence description:** Strips client names, proprietary specs, and pricing from freelance contracts/emails on-device before using cloud Gemini 4 Hydrogen to flag liability traps and draft scope-change replies.
2. **Target audience:** Independent freelancers, designers, developers, consultants.
3. **Actual problem:** Freelancers violate client NDAs if they paste contracts/briefs into ChatGPT, yet can't afford lawyers for every SOW.
4. **Why it matters:** Protects IP/NDAs and prevents unpaid scope creep.
5. **Existing alternatives:** Bonsai, ChatGPT (breaks NDAs).
6. **Differentiation:** Zero-leak NDA Airlock + cloud commercial contract risk analysis.
7. **Main workflow:** Paste SOW/email → local NDA entity mask → cloud risk score & redline clauses → local re-hydrated reply.
8. **On-device AI:** `ONLY_ON_DEVICE` client/project/fee anonymization.
9. **Cloud AI:** `ONLY_IN_CLOUD` clause risk analysis.
10. **Why hybrid is necessary:** NDA compliance + deep legal clause reasoning.
11. **Firebase AI Logic integration:** `ONLY_ON_DEVICE` + `ONLY_IN_CLOUD`.
12. **Other Firebase services:** App Check, Firestore, Hosting.
13. **Architecture:** React PWA.
14. **Platform feasibility:** High.
15. **Data requirements:** Sample SOWs.
16. **Security & privacy:** Strong.
17. **Real-world impact:** Moderate (helps freelancers save time/money, less urgent societal impact than healthcare/housing/justice).
18. **Difficulty:** Medium-Low.
19. **Main technical risks:** Low emotional/impact weight compared to healthcare/justice/crisis submissions.
20. **Demo potential:** Competent B2B productivity demo, not unforgettable.
21. **Competition differentiation:** Moderate.
22. **Failure modes:** Feels like a niche SaaS feature rather than a Grand Prize winner.

---

## Candidate 13: **HerbCheck** (Supplement & Chronic-Condition Label Scanner)
1. **One-sentence description:** Scans supplement/OTC packaging offline while keeping the user's chronic condition & medication profile strictly on-device, querying cloud medical sources only with anonymized ingredient lists.
2. **Target audience:** Older adults, pregnant individuals, chronic-illness patients.
3. **Actual problem:** Hidden interactions between OTC supplements and prescriptions.
4. **Why it matters:** Prevents adverse reactions.
5. **Existing alternatives:** Drugs.com interaction checker (manual typing).
6. **Differentiation:** Local condition profile + camera label OCR → anonymized cloud check.
7. **Main workflow:** Snap bottle → local extract → anonymized cloud interaction lookup.
8. **On-device AI:** `ONLY_ON_DEVICE` label OCR + local profile matching.
9. **Cloud AI:** `ONLY_IN_CLOUD` + Search grounding for clinical interaction evidence.
10. **Why hybrid is necessary:** Local health profile privacy + live pharmacology lookup.
11. **Firebase AI Logic integration:** `ONLY_ON_DEVICE` + `ONLY_IN_CLOUD`.
12. **Other Firebase services:** App Check, Hosting.
13. **Architecture:** React PWA.
14. **Platform feasibility:** Medium (users shop for supplements in pharmacies on *phones*, not Desktop Chrome!).
15. **Data requirements:** Bottle images.
16. **Security & privacy:** Local health profile.
17. **Real-world impact:** Useful, narrow.
18. **Difficulty:** Medium-Low.
19. **Main technical risks:** **Platform Mismatch:** Nobody brings a laptop running Chrome Desktop into a pharmacy aisle! Also easily subsumed inside **KinKeep** (Candidate 2)!
20. **Demo potential:** Too small/single-feature.
21. **Competition differentiation:** Weak.
22. **Failure modes:** Too thin for Grand Prize; wrong device form factor.

---

## Candidate 14: **SafeExit** (Domestic Abuse / Personal Crisis Safety Planner)
1. **One-sentence description:** Stores private safety plans, incident logs, and document checklists strictly on-device (`ONLY_ON_DEVICE`) with instant decoy/quick-exit UX and zero-PII anonymous cloud shelter/legal-hotline grounding.
2. **Target audience:** Individuals in unsafe domestic situations and crisis advocates.
3. **Actual problem:** Survivors cannot risk cloud chat histories, synced search logs, or exposed personal details.
4. **Why it matters:** Physical safety and survival.
5. **Existing alternatives:** Bright Sky, myPlan (static questionnaires).
6. **Differentiation:** Strict `ONLY_ON_DEVICE` encrypted local journal/evidence organizer + zero-history anonymous cloud resource lookup + quick-hide decoy screen.
7. **Main workflow:** Private local check-in & doc checklist (`ONLY_ON_DEVICE`) → optional zip-only/region-only cloud shelter & legal aid lookup (`ONLY_IN_CLOUD` with zero personal text sent).
8. **On-device AI:** `ONLY_ON_DEVICE` incident timeline structuring, emergency bag checklist tailoring.
9. **Cloud AI:** `ONLY_IN_CLOUD` + Maps/Search grounding for verified local shelters/hotlines using broad city/region only.
10. **Why hybrid is necessary:** Personal journal MUST never leave hardware; shelter hours/hotlines must be live from cloud.
11. **Firebase AI Logic integration:** Hard-locked `ONLY_ON_DEVICE` for personal data + isolated `ONLY_IN_CLOUD` for public resources.
12. **Other Firebase services:** App Check, Hosting (zero Firestore personal storage by design).
13. **Architecture:** React PWA + AES-GCM WebCrypto local encryption + IndexedDB.
14. **Platform feasibility:** High technically, **BUT** high ethical/safety risk.
15. **Data requirements:** Public hotline directories + safe synthetic walkthroughs.
16. **Security & privacy:** Life-or-death opsec—if browser history/cache/Chrome profile leaks, user is endangered.
17. **Real-world impact:** Deeply compassionate.
18. **Difficulty:** High (extreme safety/clinical liability; hard to test realistically without trauma-informed domain experts).
19. **Main technical risks:** If a browser doesn't have Gemini Nano enabled and falls back—or if Chrome profile sync leaks IndexedDB—safety claims break; plus static-region shelter lookup barely needs hybrid AI orchestration.
20. **Demo potential:** Sensitive subject; limited visual workflow depth for a 3-minute tech showcase.
21. **Competition differentiation:** Strong emotional resonance, weaker multi-step hybrid AI depth.
22. **Failure modes:** Thin cloud AI role (just a shelter search) + severe physical-safety responsibility if browser opsec has any gap.

---

## Candidate 15: **PermitPilot** (Small Business & Food-Cart Health/Safety Pre-Inspector)
1. **One-sentence description:** Helps independent restaurant/food-truck owners run offline kitchen/workspace photo pre-inspections on-device and cross-check findings against current municipal health codes in the cloud.
2. **Target audience:** Small restaurant owners, food-truck operators, solo contractors.
3. **Actual problem:** Surprise health/fire fines shut down small businesses operating on razor-thin margins.
4. **Why it matters:** Protects small-business livelihoods.
5. **Existing alternatives:** Paid consultants, static PDF checklists.
6. **Differentiation:** Offline walk-in-cooler/kitchen photo triage (`ONLY_ON_DEVICE` JPEG/PNG) + cloud municipal health-code grounding.
7. **Main workflow:** Snap prep area → offline hazard tag → cloud code citation & remediation checklist.
8. **On-device AI:** `ONLY_ON_DEVICE` visual hazard extraction.
9. **Cloud AI:** `ONLY_IN_CLOUD` + Search grounding for county health codes.
10. **Why hybrid is necessary:** Kitchens/basements have poor Wi-Fi + privacy of pre-inspection flaws; county codes require cloud grounding.
11. **Firebase AI Logic integration:** `ONLY_ON_DEVICE` + `ONLY_IN_CLOUD`.
12. **Other Firebase services:** App Check, Auth, Firestore, Hosting.
13. **Architecture:** React PWA.
14. **Platform feasibility:** Medium (Chrome Desktop on-device vs walking around a kitchen with a phone camera!).
15. **Data requirements:** Sample kitchen photos.
16. **Security & privacy:** Pre-inspection photos stay local unless exported.
17. **Real-world impact:** Practical for SMBs.
18. **Difficulty:** Medium.
19. **Main technical risks:** Platform mismatch (walk-around inspection needs a phone camera, not a desktop browser) + Gemini Nano vision accuracy on subtle sanitation flaws.
20. **Demo potential:** Moderate.
21. **Competition differentiation:** Moderate.
22. **Failure modes:** Hardware mismatch + questionable 3B-model visual accuracy on health violations.

---

## Candidate 16: **CodeAirlock** (Developer Proprietary Log & Incident Debugger)
1. **One-sentence description:** Runs inside Chrome to redact API keys, customer emails, and internal hostnames from crash logs/stack traces strictly on-device before escalating sanitized traces to cloud Gemini 4 Hydrogen for root-cause analysis.
2. **Target audience:** Software engineers, SREs, support engineers.
3. **Actual problem:** Pasting production logs into cloud AI leaks secrets and customer PII.
4. **Why it matters:** Prevents security breaches during incidents.
5. **Existing alternatives:** Regex log scrubbers, enterprise Datadog/Sentry AI.
6. **Differentiation:** Semantic on-device secret/PII detection + 1M-token cloud stack-trace analysis.
7. **Main workflow:** Paste crash dump → local secret/PII diff → cloud root-cause & patch suggestion.
8. **On-device AI:** `ONLY_ON_DEVICE` secret/customer-PII detection.
9. **Cloud AI:** `ONLY_IN_CLOUD` (`gemini-4-hydrogen`) debugging.
10. **Why hybrid is necessary:** Zero secret egress + deep code reasoning.
11. **Firebase AI Logic integration:** `ONLY_ON_DEVICE` + `ONLY_IN_CLOUD`.
12. **Other Firebase services:** App Check, Firestore (incident postmortems), Hosting.
13. **Architecture:** React PWA.
14. **Platform feasibility:** High.
15. **Data requirements:** Sample crash logs.
16. **Security & privacy:** High.
17. **Real-world impact:** Useful devtool, low societal impact; regex/entropy scanners already solve 95% of secret detection faster and more deterministically than a 3B LLM!
18. **Difficulty:** Low-Medium.
19. **Main technical risks:** Judges immediately realize `trufflehog` / regex handles secrets better than Gemini Nano, making on-device AI feel unnecessary!
20. **Demo potential:** Niche devtool.
21. **Competition differentiation:** Weak (deterministic secret scanners already exist).
22. **Failure modes:** Fails the "why do you need on-device *AI* instead of regex?" test.
