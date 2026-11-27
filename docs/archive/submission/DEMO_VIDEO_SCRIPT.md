# Demo Video Script: **ShieldDocket** (Target Runtime: 2:45 — Under 3-Minute Limit)

- **[0:00 – 0:25] The Real-World Crisis**
  - *Visual:* Quick opening title card + real-world stats overlay (LSC: 92% of low-income civil legal needs go unassisted; EPI: >\$50B/yr in wage theft) cutting straight into ShieldDocket's calm Civic Desk UI.
  - *Voiceover:* "Every year, millions of renters, hourly workers, and families receive high-stakes eviction notices, shorted paystubs, or benefit cut-off letters. People paste them into consumer AI chatbots—exposing their SSNs, bank routing numbers, and home addresses—or get stuck with zero signal on the bus. ShieldDocket solves both with Firebase AI Logic Hybrid Inference."

- **[0:25 – 1:10] Offline Local Triage & Multimodal Extraction (`ONLY_ON_DEVICE`)**
  - *Visual:* Toggle Chrome DevTools to **Offline** (or turn Wi-Fi off) to prove zero network dependency. Click **"Medicaid + Paystub + Volunteer"** sample packet (showing `notice.png`, `paystub.png`, `volunteer-letter.png`), then click **"Run Local Privacy Airlock & Triage"**.
  - *Voiceover:* "Even completely offline, ShieldDocket extracts text and images locally using Firebase AI Logic's `InferenceMode.ONLY_ON_DEVICE` on Chrome's Gemini Nano 4, paired with a deterministic arithmetic engine. Notice what it catches immediately: December 9 deadline—14 days left—and across three separate documents, 48.5 work hours plus 20 volunteer hours is short of 80 hours, **but** `$705.39` gross pay already satisfies the `$580` income threshold."

- **[1:10 – 1:50] The Interactive Privacy Airlock Diff & Hybrid Inspector**
  - *Visual:* Scroll to the side-by-side **Locked in Browser Only** vs **Sanitized Brief** panel. Point to `inferenceSource: "on_device"` in the right-hand Hybrid Inspector. Click a PII chip and add a custom masked phrase (`Eastside Community Food Pantry`).
  - *Voiceover:* "Unlike black-box AI apps, ShieldDocket puts a visual Privacy Airlock between your identity and the cloud. Names, SSNs, routing numbers, and addresses are mapped to `[PERSON_1]` and `[SSN_1]` inside local IndexedDB—and our `assertNoRawPii()` guard blocks any request if raw PII ever leaks."

- **[1:50 – 2:30] Grounded Cloud Synthesis (`gemini-4-hydrogen`) & Local Re-Hydration**
  - *Visual:* Restore **Online** mode; click **"Run Queued Grounding Now"** / **"Approve Sanitized Brief & Run Cloud Grounding"**. Show Step 3 with `inferenceSource: "in_cloud"`, `gemini-4-hydrogen`, clickable `.gov` Google Search citations, and interactive checklist. Click **"Re-Hydrate Personal Action Packet Locally"** → Step 4 showing Maria L. Alvarez's full print-ready response letter + Zero-PII Firestore Intake Share Code.
  - *Voiceover:* "When we go online, only the anonymized brief goes to `gemini-4-hydrogen` via Firebase AI Logic with App Check and Google Search grounding—returning live Ohio Medicaid rules and clickable `.gov` citations. Back in the browser, ShieldDocket locally re-hydrates Maria's personalized cover letter ready to print, while syncing only zero-PII intake codes to Firestore."

- **[2:30 – 2:45] Closing & Call to Action**
  - *Visual:* Quick glimpse of the Wage Overtime Audit & Housing 3-Day Notice tracks + "Purge Vault" safety dialog + GitHub/Hosted URL.
  - *Voiceover:* "One Firebase AI Logic SDK. Zero PII leakage. Works offline when life happens, and grounds your rights in the cloud when you need it. This is ShieldDocket."
