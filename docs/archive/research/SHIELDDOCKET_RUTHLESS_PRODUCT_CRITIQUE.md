# Phase B — Ruthless Independent Product & Idea Critique

**Audit Date:** November 25, 2026  
**Perspective:** Combined skeptical hackathon judge, civic-tech practitioner, product designer, Firebase engineer, security reviewer, and competing finalist.

---

## Honest Answers to the 15 Core Questions

1. **Is this problem sufficiently important?**
   **Yes.** LSC (92% unassisted civil legal problems), Stanford/NCAJ (66–86% unrepresented civil litigants), and EPI (>\$50B/yr wage theft) represent massive, urgent everyday financial and housing instability. Unlike contrived AI ideas, missing a 9-day Medicaid deadline or 3-day eviction notice has immediate, life-altering consequences.

2. **Is the target audience too broad?**
   **Slightly—and that creates a mild messaging risk.** "Civic, housing, and worker rights" spans three distinct legal verticals. However, all three share the exact same user persona (low-to-moderate income individuals holding sensitive notices/paystubs without counsel) and the exact same technical pipeline. *Fix:* Present **Benefits & Paystub Verification** as the unmistakable primary flagship story in onboarding and the demo, while positioning **Housing** and **Wages** cleanly as supported tracks rather than competing equally for attention.

3. **Is it solving a real problem or wrapping document summarization?**
   Right now it is **much more than summarization**, *because* of three non-wrapper mechanisms: (a) **Deterministic cross-document arithmetic** (`48.50 + 20.00 = 68.50 hrs` vs `80 hrs`, while catching `$705.39 >= $580` income qualification!), (b) **Interactive two-layer Privacy Airlock + Local Re-Hydration**, and (c) **Search-grounded `.gov` statutory verification**. *Warning:* If a judge only clicks Step 1 → Step 2 without inspecting the redaction diff or math reconciliation, it could *superficially* resemble a document analyzer. The UI must put the **Cross-Doc Math Insight + PII Shield Diff** front and center.

4. **Is it differentiated from existing AI document assistants?**
   **Yes**, vs. ChatGPT/Claude/Gemini Web (which ingest raw SSNs/routing numbers onto servers, have zero offline mode, and lack deterministic paystub math or local re-hydration). *Counter-argument:* Adobe/enterprise DLP tools redact PDFs, and legal portals offer forms—but none unify browser-local Gemini Nano redaction + deterministic threshold verification + grounded cloud synthesis + local re-hydration for free.

5. **Is the Privacy Airlock genuinely innovative?**
   **Yes, IF the redaction is bulletproof.** Currently, our audit uncovered real redaction leaks (e.g., `"Ms. Alvarez"` surname dropped by `alreadySubsumed`, `"P.O. Box 18820"` missed, and custom redactions in Step 2 not propagating to `documentSummary` / `extractedFacts`!). If a judge tests a document and sees a surname or P.O. Box slip into the "Sanitized Brief," the entire core thesis collapses immediately. **Fixing every PII leak is P0 #1.**

6. **Is Hybrid AI central or bolted on?**
   **Central—with one honest caveat.**
   - *Genuine centrality:* `ONLY_ON_DEVICE` keeps SSNs/bank details inside Chrome; `ONLY_IN_CLOUD` (`gemini-4-hydrogen` + Google Search) provides 1M-token context and live 2026 `.gov` grounding that Gemini Nano cannot do; `PREFER_ON_DEVICE` handles plain-language clause rewrites.
   - *Skeptical judge caveat:* "You also have a deterministic regex scrubber when Gemini Nano is off. Doesn't regex do half the redaction anyway?"
     *Honest answer:* Regex catches structured patterns (`123-45-6789`, emails, phones), **but** regex cannot extract unstructured summaries, plain-language explanations, or contextual entities from messy photos/prose offline—that requires on-device Gemini Nano (`ONLY_ON_DEVICE`). We should show *explicitly* in the Airlock Diff which entities were caught by **On-Device AI** vs **Regex**, AND support real image OCR/extraction from PNGs via Gemini Nano!

7. **What would make a judge remember ShieldDocket?**
   Watching a user turn Wi-Fi **OFF**, drop `notice.png` + `paystub.png` + `volunteer-letter.png`, see `ONLY_ON_DEVICE` immediately catch the `14-day` Medicaid cutoff and prove that even though hours are `68.5 < 80`, gross pay `$705.39 >= $580` **already qualifies**, inspect SSNs/names locked behind `[PERSON_1]` / `[SSN_1]` tokens, go **ON**line to get `.gov` Search-grounded citations from `gemini-4-hydrogen`, and watch the browser locally re-hydrate Maria's printable cover letter!

8. **What would make a judge dismiss it?**
   1. Any leaked surname/P.O. Box/custom-masked phrase in the "Sanitized Brief" or Firestore payload.
   2. Missing live demo proof of real `on_device` and `in_cloud` execution (if `.env.local` isn't connected on the hosted demo, judges clicking Step 3 hit `"Requires .env.local Firebase Config"`—automatic disqualification from top prizes!).
   3. Legal-aid share code (`sd_...`) with no way to open/preview the shared packet.
   4. Multi-image upload only reading the first image on-device.

9. **Is the scope realistic?**
   **Yes**—the core product is already built and compiles in 187ms. The remaining 5 days should go strictly into **hardening accuracy, fixing audit defects, wiring live Firebase + Chrome 158 verification, and polishing the demo**—zero bloat.

10. **Which features are unnecessary?**
    - `Listen Locally` Web Speech button is nice for accessibility and tiny (~10 lines), so keep it, **but** do not add Cloud TTS, complex charts, or multi-user chat—they dilute focus.

11. **Which features are missing?**
    - Read-only **Zero-PII Intake Packet Viewer** (`?intake=<shareCode>`) so Firestore sharing actually closes the loop!
    - Required **Google Search Suggestions (`searchEntryPoint`)** rendering + `webSearchQueries` display for Search Grounding compliance.
    - Multi-image on-device extraction loop (processing all uploaded PNGs, not just image #1) + populating `extractedImageText` when a user drops a raw image without typing text.
    - Surfacing clear **"How to test On-Device AI in Chrome 139+"** guide inside the UI so judges aren't confused if their Chrome flag is off.

12. **Single strongest feature:**
    The **Interactive Privacy Airlock Diff + Cross-Document Deterministic Threshold Engine** (`68.50 hrs < 80` vs `$705.39 >= $580` insight + `[PERSON_1]` local re-hydration).

13. **Weakest part of the concept/implementation right now:**
    - Unverified live execution (neither Chrome Gemini Nano nor live Firebase `gemini-4-hydrogen` has executed end-to-end yet due to external setup).
    - Real PII leak bugs discovered in `piiAirlock.ts` (`Ms. Alvarez`, `P.O. Box`) and `App.tsx` (`recomputeSanitizedDiff` not re-sanitizing `documentSummary`/`extractedFacts`).

14. **Strongest competing concept we could have selected:**
    *KinKeep* (Post-Discharge Caregiver Medication Safety). Still believe ShieldDocket is stronger for a 5-day hackathon because arithmetic/deadline verification avoids fatal 3B clinical dosing errors.

15. **Honest Current Verdict (Before Phase I Fixes & Live Wiring):**

| Metric | Current Score | Justification |
|---|---|---|
| **WINNING POTENTIAL** | **MEDIUM-HIGH** *(HIGH once live Firebase + Airlock fixes land)* | Strong core thesis & differentiation, but critical PII/UX defects + unverified live runtime currently cap it. |
| **CURRENT PRODUCT QUALITY** | **7.2 / 10** | Compiles cleanly, nice UI, but missing live cloud config, `?intake=` viewer, and has Airlock leak edge cases. |
| **INNOVATION** | **8.8 / 10** | Airlock + Local Re-Hydration + Deterministic Check is genuinely distinct from AI wrappers. |
| **REAL-WORLD IMPACT** | **8.8 / 10** | Strong empirical basis (LSC/EPI) and multi-doc benefits/wage utility. |
| **HYBRID AI IMPLEMENTATION** | **6.5 / 10** *(9.0+ after fixes & live verification)* | SDK calls are real in code, `searchEntryPoint` is missing, multi-image loop missing, and live `on_device`/`in_cloud` runs are still unverified. |
| **TECHNICAL QUALITY** | **7.0 / 10** | Clean modular TS, but `piiAirlock` surname bug, stale `documentSummary` on toggle, and missing `try/catch` in `handleRunLocalTriage` were found. |
| **UX / UI** | **7.8 / 10** | Calm civic aesthetic and good accessibility foundations; needs better drag-drop, image preview modal/zoom, and clearer Chrome Nano status guidance. |
| **DEMO POTENTIAL** | **8.5 / 10** | High storytelling clarity once live `on_device` + `in_cloud` actually execute on screen. |
| **JUDGE MEMORABILITY** | **8.4 / 10** | Memorable "locked in browser vs cleared for cloud" contrast. |
