import { describe, it, expect, vi, afterEach } from 'vitest';
import { speakOnDevice } from '../speech';

class FakeUtterance {
  voice: unknown = null;
  lang = '';
  rate = 1;
  constructor(public text: string) {}
}

function install(voices: Array<Partial<SpeechSynthesisVoice>>) {
  const synth = {
    getVoices: () => voices as SpeechSynthesisVoice[],
    speak: vi.fn(),
    cancel: vi.fn(),
    addEventListener: vi.fn(),
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  return synth;
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis;
});

describe('read-aloud stays on the device', () => {
  it('uses a local voice even when the default voice is a network voice', async () => {
    const synth = install([
      { name: 'Google US English', lang: 'en-US', localService: false, default: true },
      { name: 'Samantha', lang: 'en-US', localService: true, default: false },
    ]);
    expect(await speakOnDevice('Name: Maria L. Alvarez')).toBe('spoken');
    const utter = synth.speak.mock.calls[0][0] as FakeUtterance;
    expect((utter.voice as SpeechSynthesisVoice).name).toBe('Samantha');
  });

  it('refuses to speak when only network voices exist', async () => {
    const synth = install([{ name: 'Google US English', lang: 'en-US', localService: false, default: true }]);
    expect(await speakOnDevice('Name: Maria L. Alvarez')).toBe('no_local_voice');
    expect(synth.speak).not.toHaveBeenCalled();
  });
});
