# Device & Browser Compatibility Matrix

| Browser / Platform | `window.LanguageModel` (Gemini Nano 4) | On-Device Text & JPEG/PNG | Cloud Gemini 4 Hydrogen | ShieldDocket Behavior |
|---|---|---|---|---|
| **Chrome Desktop v139+** (`#prompt-api-for-gemini-nano-multimodal-input` enabled + model downloaded) | **Available (`available`)** | **Yes (`on_device`, ≤ 9,216 tokens)** | **Yes (`in_cloud`, 1M tokens + Search)** | Full Hybrid Mode: On-device AI Privacy Airlock + Offline Triage + Grounded Cloud Synthesis |
| **Chrome Desktop v139+** (model `downloadable` / `downloading`) | **Downloadable** | After user clicks **"Enable Local AI"** & download completes | **Yes (`in_cloud`)** | Guided 1-click `initializeDeviceModel()` progress bar + Local Regex Airlock meanwhile |
| **Chrome Desktop (flag off) / Edge / Firefox / Safari / Mobile Browsers** | **Unavailable** | **No** | **Yes (`in_cloud`)** | Honest Capability Banner + **Local Deterministic Regex Privacy Airlock** + Cloud Fallback (`in_cloud`) |
| **Any Browser Offline (`navigator.onLine === false`)** | Depends on Chrome v139+ state | If Chrome Nano downloaded: **Yes** | **No (Queued)** | Offline Vault Mode: Local triage/math/redaction/re-hydration works; cloud synthesis queued in IndexedDB |
