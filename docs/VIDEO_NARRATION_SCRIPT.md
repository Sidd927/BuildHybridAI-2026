# Demo video narration — final script

Used for `submission-assets/ShieldDocket_demo_v2.mp4`. Also written to be **read aloud by a person**: if you re-record it in your own voice, read each block as one take, pause where you see `…`, and keep a relaxed, conversational pace (about the speed you'd explain this to a friend).

Pronunciation: **ShieldDocket** = "SHEELD-dock-it" · **Gemini** = "JEM-in-eye" · **egress** = "EE-gress" · **PDF** = "P-D-F".

| # | On screen | Narration |
|---|---|---|
| 1 | Hook card | Next year, a lot of people on Medicaid will get a letter that says: prove you worked eighty hours last month. … Or prove you earned enough. … You've got thirty days. |
| 2 | Landing page | The proof is sitting right there in their pay stubs. But so is their Social Security number. Their address. Their bank account. … And the obvious shortcut, pasting it all into a chatbot, hands every bit of that to something that might still get the numbers wrong. |
| 3 | Idea card | So we built ShieldDocket around a different idea. … Your documents stay on your device. And when it isn't sure, it asks. |
| 4 | Live privacy check | This is the real privacy engine, running in the browser. Names, addresses, account numbers… swapped for placeholders as you type. And if a Social Security number slips through? … Nothing gets sent. The egress guard just says no. |
| 5 | Medicaid answer | Here's Maria. She's made up, but her notice is the real kind. ShieldDocket reads her notice, her pay stub, and a volunteer letter, right on the device… and gives her the answer first. She's short on hours. But her pay already clears the income option. And every number points back to the line it came from. |
| 6 | Real PDF | This one's a real PDF, with year-to-date columns. It's read locally, and ShieldDocket takes this period's pay… not the year-to-date total. Easy mistake to make. |
| 7 | Ask, don't guess | Now, the part we care about most. … This scan is damaged. The zeros came out as the letter O. A lot of tools would just guess. … ShieldDocket stops. It shows the exact line it read, and it asks. … No verdict until Maria confirms. |
| 8 | Handoff + approval | Under every answer, you can see where your case was handled. So far, nothing has left this device. ShieldDocket uses Firebase AI Logic hybrid inference. With Gemini Nano in Chrome, this explanation runs right here. This browser doesn't have Nano… so before anything goes to the cloud, it asks first, and tells you exactly how much would leave. |
| 9 | Privacy check + ledger | This is everything the cloud would ever see. Twenty details, replaced. The ledger routes each task by how sensitive it is. Raw documents never leave the device. And even a refused request gets counted. |
| 10 | Letter | Then, the letter. It's built only from what's verified, and it never says something Maria didn't say. She can edit it… and it checks her edits, too. A phone number that isn't in her documents? … Flagged, before she sends anything. |
| 11 | Offline + erase | It works offline. And on a library computer, one click wipes it all. |
| 12 | End card | AI can be really good at reading paperwork. But when it's your coverage, your home, your paycheck… it shouldn't guess. And it shouldn't take your identity with it. … ShieldDocket. Checks the math on your device. Asks when it isn't sure. And shares only what you approve. |

**Honesty notes (also on the end card):** the video was recorded in Chrome without Gemini Nano, so the on-device steps used ShieldDocket's built-in rule engine, and cloud steps are shown up to the approval gate. No live Nano or cloud Gemini response is shown or claimed.

## Voice used in `ShieldDocket_demo_v2.mp4`

Kokoro-82M (`af_heart`), generated **locally** (no cloud service) one sentence at a time, with hand-set pauses and a slower pace (~165 words per minute) than the first cut's macOS voice. It's the most natural voice available on this machine; it is still synthetic. Four voice samples for comparison: `submission-assets/source/voice_samples/`.

## Want it in your own voice? (best result, ~15 minutes)

1. Quiet room, soft furnishings, phone 15–20 cm from your mouth (Voice Memos is fine). Sit up, smile slightly — it carries.
2. Record each numbered block above as its own file, 2–3 takes each, keep the best. Pause where you see `…`. Don't rush; you have room (the video has slack).
3. Name them `s01_hook`, `s02_problem`, `s03_idea`, `s04_engine`, `s05_answer`, `s06_pdf`, `s07_ask`, `s08_handoff`, `s09_ledger`, `s10_letter`, `s11_offline`, `s12_end` (any audio format) and put them in `submission-assets/source/narration_mine/`.
4. Ask Claude: "rebuild the video with my narration". It will trim silence, level the audio, align the captions to your words, and re-run `submission-assets/source/assemble_v2.py` — the edit, footage, and cards are already in place.
