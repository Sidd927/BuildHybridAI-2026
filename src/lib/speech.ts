/**
 * Read-aloud that never leaves the device.
 *
 * In Chrome, some speechSynthesis voices (e.g. "Google US English") are network voices:
 * the text is sent to a speech server. Letters contain re-hydrated personal details, so
 * ShieldDocket only speaks with voices that report `localService === true`, and refuses
 * otherwise rather than silently falling back to a network voice.
 */

export type SpeakResult = 'spoken' | 'no_local_voice' | 'unsupported';

function pickLocalVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const local = voices.filter((v) => v.localService);
  return (
    local.find((v) => v.default && v.lang.toLowerCase().startsWith('en')) ??
    local.find((v) => v.lang.toLowerCase().startsWith('en-us')) ??
    local.find((v) => v.lang.toLowerCase().startsWith('en'))
  );
}

async function loadVoices(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const now = synth.getVoices();
  if (now.length > 0) return now;
  // Voices load asynchronously in Chromium
  return new Promise((resolve) => {
    const done = () => resolve(synth.getVoices());
    synth.addEventListener?.('voiceschanged', done, { once: true });
    setTimeout(done, 800);
  });
}

export async function speakOnDevice(text: string): Promise<SpeakResult> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return 'unsupported';
  const synth = window.speechSynthesis;
  const voice = pickLocalVoice(await loadVoices(synth));
  if (!voice) return 'no_local_voice';
  synth.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.voice = voice;
  utter.lang = voice.lang;
  utter.rate = 0.95;
  synth.speak(utter);
  return 'spoken';
}

export const SPEECH_UNAVAILABLE_MESSAGE =
  'Read aloud is off: this browser only has online voices, which would send the text to a speech server.';
