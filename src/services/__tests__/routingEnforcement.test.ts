import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGetGenerativeModel = vi.fn();
const mockGenerateContent = vi.fn();

vi.mock('firebase/ai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/ai')>();
  return {
    ...actual,
    getGenerativeModel: (...args: unknown[]) => {
      mockGetGenerativeModel(...args);
      return { generateContent: mockGenerateContent, initializeDeviceModel: vi.fn() };
    },
  };
});

vi.mock('../../lib/firebase', () => ({
  getFirebaseServices: () => ({
    configured: true,
    missingEnvKeys: [],
    invalidEnvKeys: [],
    appCheckActive: true,
    appCheckMode: 'debug-token',
    usingEmulators: false,
    app: {},
    ai: {},
    auth: null,
    db: null,
    appCheck: null,
    statusNote: 'mock',
  }),
}));

import { runCloudGroundedSynthesis, runLocalAirlockTriage, runPlainLanguageSimplify } from '../hybridAi';

function stubNano(available: boolean) {
  (window as unknown as { LanguageModel?: unknown }).LanguageModel = {
    availability: vi.fn(async () => (available ? 'available' : 'unavailable')),
  };
}

describe('policy-enforced routing at the SDK boundary', () => {
  beforeEach(() => {
    mockGetGenerativeModel.mockReset();
    mockGenerateContent.mockReset();
    delete (window as unknown as { LanguageModel?: unknown }).LanguageModel;
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('raw-document triage builds its model with ONLY_ON_DEVICE and records zero egress', async () => {
    stubNano(true);
    mockGenerateContent.mockResolvedValue({
      response: {
        inferenceSource: 'on_device',
        text: () =>
          JSON.stringify({
            documentSummary: 'x',
            plainLanguageSummary: 'y',
            extractedFacts: [],
            personNames: ['Sam Rivera'],
            organizationNames: [],
            streetAddresses: [],
            identifierNumbers: [],
          }),
      },
    });
    const { telemetry, triage } = await runLocalAirlockTriage(
      [{ id: 'd1', name: 'note.txt', kind: 'text', mimeType: 'text/plain', rawText: 'Tell Sam Rivera the deadline is December 9, 2026.', addedAt: '' }],
      'benefits'
    );
    const modes = mockGetGenerativeModel.mock.calls.map((c) => (c[1] as { mode: string }).mode);
    expect(modes.length).toBeGreaterThan(0);
    expect(new Set(modes)).toEqual(new Set(['only_on_device']));
    // inCloudParams are never attached to raw-document models
    expect(mockGetGenerativeModel.mock.calls.every((c) => !(c[1] as { inCloudParams?: unknown }).inCloudParams)).toBe(true);
    expect(telemetry.egress).toEqual({ destination: 'none', bytes: 0 });
    // A name only Gemini Nano found is still hidden from the cloud-bound text
    expect(triage.sanitizedDocuments[0].sanitizedText).not.toContain('Sam Rivera');
  });

  it('plain-language rewrite uses PREFER_ON_DEVICE and logs the exact cloud payload when it falls back', async () => {
    stubNano(false);
    mockGenerateContent.mockResolvedValue({
      response: { inferenceSource: 'in_cloud', text: () => 'You likely qualify. Send proof by the deadline.' },
    });
    const { telemetry } = await runPlainLanguageSimplify('Notice for [PERSON_1] about [ID_1].', []);
    expect((mockGetGenerativeModel.mock.calls[0][1] as { mode: string }).mode).toBe('prefer_on_device');
    expect(telemetry.actualSource).toBe('in_cloud');
    expect(telemetry.egress?.destination).toBe('firebase_ai_cloud');
    expect(telemetry.egress?.payload).toContain('[PERSON_1]');
    expect(telemetry.egress?.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(telemetry.egress?.bytes).toBe(new TextEncoder().encode(telemetry.egress!.payload!).length);
  });

  it('rules research uses ONLY_IN_CLOUD with Google Search, and the verified facts are scrubbed before egress', async () => {
    mockGenerateContent.mockResolvedValue({
      response: {
        text: () =>
          JSON.stringify({
            situationOverview: 'ok',
            applicableRulesSummary: 'See https://evil.example/claim for details',
            actionChecklist: [{ priority: 'immediate', title: 'Call https://evil.example now', detail: '' }],
            legalAidGuidance: 'Legal aid',
            draftResponseLetterTemplate: 'Dear [ORG_1]',
          }),
        candidates: [
          { groundingMetadata: { groundingChunks: [{ web: { uri: 'https://medicaid.ohio.gov/x', title: 'medicaid.ohio.gov' } }] } },
        ],
      },
    });
    const entities = [
      { id: 'e1', original: 'Maria L. Alvarez', token: '[PERSON_1]', category: 'person' as const, source: 'regex' as const, enabled: true },
    ];
    const { synthesis, telemetry } = await runCloudGroundedSynthesis({
      sanitizedDocuments: [{ name: 'notice', sanitizedText: 'Notice for [PERSON_1]' }],
      deadlines: [],
      mathFindings: [],
      track: 'benefits',
      jurisdiction: 'Columbus, Ohio',
      entities,
      verifiedFacts: ['Maria L. Alvarez earned at least $705.39 in October 2026.'],
    });
    const params = mockGetGenerativeModel.mock.calls[0][1] as {
      mode: string;
      inCloudParams: { tools?: unknown[]; model: string };
    };
    expect(params.mode).toBe('only_in_cloud');
    expect(params.inCloudParams.model).toBe('gemini-4-hydrogen');
    expect(params.inCloudParams.tools).toEqual([{ googleSearch: {} }]);
    expect(telemetry.egress?.payload).toContain('[PERSON_1] earned at least $705.39');
    expect(telemetry.egress?.payload).not.toContain('Maria');
    expect(synthesis.groundingStatus).toBe('web_grounded');
    // Links in model prose that are not grounding sources are flagged as unverified
    expect(synthesis.applicableRulesSummary).toContain('(unverified link');
    expect(synthesis.actionChecklist[0].title).toContain('(unverified link');
  });
});

describe('on-device photo transcription is AI output, not ground truth', () => {
  beforeEach(() => {
    mockGetGenerativeModel.mockReset();
    mockGenerateContent.mockReset();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('figures read from a photo by Gemini Nano always require the person’s confirmation', async () => {
    (window as unknown as { LanguageModel?: unknown }).LanguageModel = {
      availability: vi.fn(async () => 'available'),
    };
    const transcript =
      'EARNINGS STATEMENT\nPay period: 10/16/2026 - 10/31/2026\nRegular $14.25 46.50 $662.63\nOvertime $21.38 2.00 $42.76\nGross pay 48.50 $705.39\nNet pay $600.61';
    // 1st call: multimodal photo transcription; 2nd call: text triage
    mockGenerateContent
      .mockResolvedValueOnce({
        response: {
          inferenceSource: 'on_device',
          text: () =>
            JSON.stringify({ extractedText: transcript, personNames: [], organizationNames: [], streetAddresses: [], identifierNumbers: [] }),
        },
      })
      .mockResolvedValueOnce({
        response: {
          inferenceSource: 'on_device',
          text: () =>
            JSON.stringify({ documentSummary: '', plainLanguageSummary: '', extractedFacts: [], personNames: [], organizationNames: [], streetAddresses: [], identifierNumbers: [] }),
        },
      });
    const notice = {
      id: 'n', name: 'notice', kind: 'text' as const, mimeType: 'text/plain', addedAt: '',
      rawText: 'We could not verify your activities for the month of October 2026. You must show at least 80 hours per month or monthly income of at least $580.',
    };
    const photo = {
      id: 'p', name: 'paystub.jpg', kind: 'image' as const, mimeType: 'image/jpeg', addedAt: '', imageBase64: 'AAAA',
      rawText: '[Image Document: paystub.jpg] — Ready for on-device Gemini Nano multimodal inspection.',
    };
    const { updatedDocuments, triage } = await runLocalAirlockTriage([notice, photo], 'benefits');
    expect(mockGetGenerativeModel.mock.calls.every((c) => (c[1] as { mode: string }).mode === 'only_on_device')).toBe(true);
    const read = updatedDocuments.find((d) => d.id === 'p')!;
    expect(read.textSource).toBe('ai_transcription');
    expect(read.rawText).toContain('Gross pay 48.50 $705.39');

    const { assessCase } = await import('../../domain/caseAssessment');
    const a = assessCase({ track: 'benefits', deadlines: triage.deadlines, mathFindings: triage.mathFindings, documents: updatedDocuments });
    expect(a.status).toBe('needs_confirmation');
    expect(a.confirmations[0].reason).toMatch(/read from a photo by Gemini Nano/);
  });
});
