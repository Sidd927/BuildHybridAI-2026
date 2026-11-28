# Final demo plan (≤ 3:00)

The organizers' ask for the video (Devpost update, Nov 27): *"Show the real app working, and make Firebase AI Logic and the on-device/cloud handoff easy to see."*

**The one idea a judge should leave with:** ShieldDocket computes what it can on the device, asks instead of guessing, sends only approved, de-identified text when the cloud is genuinely needed — and checks the AI's work on the device before the person relies on it.

**Never say on camera:** "zero network requests", "guaranteed private", "eligible", "legal advice", "Gemini Nano ran" (unless the ledger shows *On-device · Gemini Nano*), "web-verified" (unless the grounding badge shows sources).

---

## The ideal demo (cloud working: App Check token registered)

| Time | On screen | Say | Proves |
|---|---|---|---|
| 0:00–0:15 | Landing → type `Tenant: Rosa Delgado / SSN: 987-65-4321` into **Try the privacy check** → un-hide SSNs | "By January 2027, Medicaid expansion adults must prove 80 hours of work or $580 of income a month. Many will qualify and still lose coverage to paperwork full of their identity." → "Un-hide the SSN and the egress guard refuses to send." | Problem; real privacy engine |
| 0:15–0:45 | **Try the Medicaid example** → clear Network panel → **Check my documents** → answer card | "Her notice, pay stub, volunteer letter — read on this device. She's 11.5 hours short, but her pay already clears the income option. Every number links to the line it came from." | Exact on-device answer, evidence |
| 0:45–1:00 | Scroll to **Where your case was handled** | "Read, hide, and answer: on this device. *You approve* is the gate. *Nothing has left this device* — and that label is computed from the ledger, not written by hand." | The handoff, before the cloud |
| 1:00–1:20 | **Start my own case** → paste the scanned stub (O's for zeros) → Check → **Please confirm this number** → *Yes, that matches* | "Real scans are messy. It doesn't guess — it asks, and shows the exact line it read." | Asks instead of guessing |
| 1:20–1:40 | Back to Maria → **Explain it more simply** | **With Nano:** "PREFER_ON_DEVICE — Gemini Nano answers here; the ledger shows 0 bytes sent." **Without Nano:** "This browser has no Gemini Nano, so it asks first: 2.6 KB of de-identified text to cloud Gemini — I approve." | Firebase AI Logic hybrid inference, literally |
| 1:40–2:05 | **Privacy check** → **Approve & research my rules with Gemini** → back to the strip → ledger **View exact payload sent** | "Only cloud Gemini can search current rules, so this task is ONLY_IN_CLOUD — and it gets the de-identified brief she approved. The ledger shows the bytes, a SHA-256, and the exact payload." Point at the grounding badge: sources, or the honest "Not web-verified". | Sanitized cloud research; truthful grounding |
| 2:05–2:30 | **Response letter** → Gemini draft → figure check → **Edit letter** → type `call 1-800-555-0123` | "The device checks Gemini's draft: every amount, date, link, and phone number must come from her documents or the search sources. I add a number myself — flagged." | Local verification of AI output |
| 2:30–2:45 | **Create share link** → second tab (de-identified) → **Erase everything** → link dead | "A caseworker sees only the de-identified summary. On a library computer: erase everything — this browser and the cloud copy." | Firestore handoff; deletion |
| 2:45–3:00 | DevTools → Offline → reload → answer | "And the answer works offline. ShieldDocket: answer the notice, keep your identity." | Offline PWA |

## The backup demo (honest, no live cloud)

Use when App Check, Gemini, grounding, or the network fails — every line below is true in that state.

| Situation | What to show | What to say |
|---|---|---|
| App Check not registered / 401 | Click **Explain it more simply** → approve → error banner → the strip shows *Tried · no answer · 2.6 KB sent* | "When the cloud refuses, the ledger still counts what was sent — it never claims nothing left. The answer and letter don't depend on the cloud." Then **Continue without the cloud**. |
| Gemini Nano unavailable | Top bar *Nano off · rules*; strip shows *Text & PDF reader*, *Exact math, no AI* | "On this machine the private steps fall back to the rule engine — never to the cloud." |
| Grounding unavailable (quota/billing) | Strip: *Gemini, no web search*; plan: *Not web-verified* | "It never fakes citations, and links in a draft letter that Search didn't return are flagged." |
| No internet | Offline reload → answer; strip *Offline — can wait*; **Offline — queue research for later** | "Everything that sees her documents works offline." |
| Firebase not configured | Local vault mode | "The whole on-device product works without any cloud project." |

## Checklist

**The day before**
- [ ] Register the local App Check debug token: `npm run appcheck:dev-token -- --yes` (see `docs/STATUS.md` #2), restart `npm run dev`, run Rules research once.
- [ ] Optional: `node scripts/verify-live-firebase.mjs --with-ai` (registers and deletes an ephemeral token; prints PASS/FAIL per call).
- [ ] Optional, strongest: Chrome 139+ desktop with `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` enabled; click **Turn on** in the top bar and wait for the download.

**Browser setup**
- [ ] Chrome desktop, 1440×900, light mode, 100% zoom, no extensions visible, bookmarks bar hidden.
- [ ] A fresh Chrome profile (no personal autofill, history, or accounts in view).
- [ ] DevTools docked bottom: Network, *Preserve log* on, filter `googleapis`.
- [ ] In the app: **Erase everything** → reload.

**Recording**
- [ ] Clipboard snippets ready (the notice text and the scanned stub, from `docs/DEMO_SCRIPT.md`).
- [ ] Screen recorder at 1080p+; microphone check; notifications off.
- [ ] Upload to YouTube as **Public**, English captions, ≤ 3:00.

**Privacy precautions**
- [ ] Only the built-in made-up examples on screen — never a real document.
- [ ] Never show `.env.local`, the terminal output of the token command, or the Firebase console's debug-token page.
- [ ] Close other tabs and apps; hide the dock if it shows personal items.

## Fallback order during a live demo

1. Cloud fails → say it, show the ledger counting the attempt, **Continue without the cloud** → letter.
2. Nano unavailable → say so; the strip already shows the rule engine.
3. Network gone → go straight to the offline reload.
4. Anything else → a pre-recorded clip of the cloud step.
