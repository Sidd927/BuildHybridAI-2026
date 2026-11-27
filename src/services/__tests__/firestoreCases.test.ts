import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSignInAnonymously = vi.fn();
const mockSetDoc = vi.fn();
const mockGetDoc = vi.fn();
const mockDeleteDoc = vi.fn();
const mockDoc = vi.fn((_db: unknown, ...segs: string[]) => ({ path: segs.join('/') }));

let mockFirebaseState = {
  configured: true,
  missingEnvKeys: [] as string[],
  invalidEnvKeys: [] as string[],
  appCheckActive: true,
  appCheckMode: 'debug-token' as const,
  usingEmulators: false,
  app: {},
  ai: {},
  auth: { currentUser: null as { uid: string } | null },
  db: { type: 'mock-firestore' } as unknown,
  appCheck: null,
  statusNote: 'Mocked Firebase',
};

vi.mock('firebase/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/auth')>();
  return {
    ...actual,
    signInAnonymously: (...args: unknown[]) => mockSignInAnonymously(...args),
  };
});

vi.mock('firebase/firestore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/firestore')>();
  return {
    ...actual,
    doc: (...args: unknown[]) => mockDoc(...(args as [unknown, ...string[]])),
    setDoc: (...args: unknown[]) => mockSetDoc(...args),
    getDoc: (...args: unknown[]) => mockGetDoc(...args),
    deleteDoc: (...args: unknown[]) => mockDeleteDoc(...args),
  };
});

vi.mock('../../lib/firebase', () => ({
  getFirebaseServices: () => mockFirebaseState,
  resetFirebaseServicesCacheForTest: vi.fn(),
}));

import {
  createSanitizedIntakePacket,
  deleteSyncedCaseFromFirestore,
  ensureSignedInUser,
  fetchSanitizedIntakePacket,
  flushPendingRemoteDeletes,
  forgetCloudIdentityIfClean,
  pendingRemoteDeleteCount,
  syncSanitizedCaseToFirestore,
} from '../firestoreCases';
import type { CaseRecord } from '../../domain/types';

function makeReadyCase(): CaseRecord {
  return {
    id: 'case_test_1',
    title: 'Medicaid Case — Maria L. Alvarez',
    track: 'benefits',
    jurisdiction: 'Columbus, Ohio',
    documents: [],
    tokenVault: { '[PERSON_1]': 'Maria L. Alvarez' },
    telemetry: [
      {
        id: 'tel_1',
        timestamp: new Date().toISOString(),
        operation: 'Local Privacy Airlock',
        requestedMode: 'local_deterministic',
        actualSource: 'local_deterministic',
        model: 'Regex + Math',
        latencyMs: 12,
        approxTokens: 50,
        piiItemsWithheld: 1,
      },
    ],
    queuedForCloudSync: false,
    updatedAt: new Date().toISOString(),
    triage: {
      rawDocumentSummary: 'Summary for Maria L. Alvarez',
      rawPlainLanguageSummary: 'Plain summary for Maria L. Alvarez',
      rawExtractedFacts: ['Fact for Maria L. Alvarez'],
      documentSummary: 'Summary for [PERSON_1]',
      plainLanguageSummary: 'Plain summary for [PERSON_1]',
      detectedTrack: 'benefits',
      extractedFacts: ['Fact for [PERSON_1]'],
      deadlines: [
        {
          id: 'dl_1',
          label: 'Deadline: Dec 9, 2026',
          dateISO: '2026-12-09',
          daysRemaining: 12,
          urgency: 'urgent',
          sourceDoc: 'notice.txt',
        },
      ],
      mathFindings: [],
      entities: [
        {
          id: 'e_1',
          original: 'Maria L. Alvarez',
          token: '[PERSON_1]',
          category: 'person',
          source: 'regex',
          enabled: true,
        },
      ],
      sanitizedDocuments: [
        { docId: 'd1', name: 'notice.txt', sanitizedText: 'Notice for [PERSON_1]' },
      ],
      bytesOriginal: 120,
      bytesRedacted: 24,
      inferenceSource: 'local_deterministic',
      modelUsed: 'Regex + Math',
      latencyMs: 10,
    },
    grounded: {
      situationOverview: 'Overview for [PERSON_1]',
      applicableRulesSummary: 'Rules for Ohio',
      actionChecklist: [{ id: 'a1', priority: 'immediate', title: 'Reply', detail: 'Attach proof' }],
      legalAidGuidance: 'Call legal aid',
      draftResponseLetterTemplate: 'To Agency, Re: [PERSON_1]',
      citations: [
        { title: 'Ohio Medicaid Portal', url: 'https://medicaid.ohio.gov' },
        { title: 'Malicious JS Citation', url: 'javascript:alert(1)' },
      ],
      disclaimer: 'Educational aid only.',
      inferenceSource: 'in_cloud',
      modelUsed: 'gemini-4-hydrogen',
      generatedAt: new Date().toISOString(),
    },
  };
}

describe('firestoreCases Auth, scrubbing & rules compliance', () => {
  beforeEach(() => {
    mockSignInAnonymously.mockReset();
    mockSetDoc.mockReset();
    mockGetDoc.mockReset();
    mockDeleteDoc.mockReset();
    mockFirebaseState = {
      ...mockFirebaseState,
      configured: true,
      missingEnvKeys: [],
      invalidEnvKeys: [],
      auth: { currentUser: null },
      db: { type: 'mock-firestore' },
    };
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('signs in anonymously once and reuses currentUser idempotently', async () => {
    mockSignInAnonymously.mockResolvedValueOnce({ user: { uid: 'anon_uid_1' } });
    const first = await ensureSignedInUser();
    expect(first.uid).toBe('anon_uid_1');
    expect(mockSignInAnonymously).toHaveBeenCalledTimes(1);

    mockFirebaseState.auth = { currentUser: { uid: 'anon_uid_1' } };
    const second = await ensureSignedInUser();
    expect(second.uid).toBe('anon_uid_1');
    expect(mockSignInAnonymously).toHaveBeenCalledTimes(1);
  });

  it('surfaces actionable error when Anonymous Auth is disabled in Firebase Console', async () => {
    mockSignInAnonymously.mockRejectedValueOnce(new Error('Firebase: Error (auth/operation-not-allowed).'));
    await expect(ensureSignedInUser()).rejects.toThrow(/Anonymous Authentication is disabled/i);
  });

  it('scrubs PII, drops unsafe javascript: citations, and writes compliant schema to users & intakePackets', async () => {
    mockFirebaseState.auth = { currentUser: { uid: 'anon_uid_2' } };
    mockSetDoc.mockResolvedValue(undefined);
    const sample = makeReadyCase();

    await syncSanitizedCaseToFirestore(sample);
    const [caseRef, casePayload] = mockSetDoc.mock.calls[0];
    expect(caseRef.path).toBe('users/anon_uid_2/cases/case_test_1');
    expect(casePayload.ownerUid).toBe('anon_uid_2');
    expect(casePayload.title).toBe('Medicaid Case — [PERSON_1]');
    expect(JSON.stringify(casePayload)).not.toContain('Maria L. Alvarez');
    expect(casePayload.groundedPlan.citations).toEqual([
      { title: 'Ohio Medicaid Portal', url: 'https://medicaid.ohio.gov/' },
    ]);

    const shareCode = await createSanitizedIntakePacket(sample);
    expect(shareCode).toMatch(/^sd_[A-Za-z0-9]{16,48}$/);
    const [packetRef, packetPayload] = mockSetDoc.mock.calls[1];
    expect(packetRef.path).toBe(`intakePackets/${shareCode}`);
    expect(packetPayload.ownerUid).toBe('anon_uid_2');
    expect(JSON.stringify(packetPayload)).not.toContain('Maria L. Alvarez');
  });

  it('never writes the person’s exemption answers (health and family details) to Firestore', async () => {
    mockFirebaseState.auth = { currentUser: { uid: 'anon_uid_ex' } };
    mockSetDoc.mockResolvedValue(undefined);
    const sample = { ...makeReadyCase(), exemptions: ['pregnant', 'medical', 'treatment'] };
    await syncSanitizedCaseToFirestore(sample);
    await createSanitizedIntakePacket(sample);
    for (const [, payload] of mockSetDoc.mock.calls) {
      const json = JSON.stringify(payload);
      expect(json).not.toMatch(/exempt|pregnan|medical|treatment|frail/i);
    }
  });

  it('rejects malformed share codes matching firestore.rules ^sd_[A-Za-z0-9]{16,48}$ and cleans up synced artifacts safely', async () => {
    await expect(fetchSanitizedIntakePacket('sd_short123')).rejects.toThrow(/Invalid Legal-Aid Intake Share Code/i);

    mockFirebaseState.auth = { currentUser: { uid: 'anon_uid_3' } };
    mockDeleteDoc.mockResolvedValue(undefined);
    const res = await deleteSyncedCaseFromFirestore('case_test_1', 'sd_abcdef1234567890');
    expect(mockDeleteDoc).toHaveBeenCalledTimes(2);
    expect(res).toEqual({ deleted: 1, queued: 0 });
    expect(pendingRemoteDeleteCount()).toBe(0);
  });

  it('queues cloud deletions while offline (IDs only, no case content) and retries them when back online', async () => {
    mockFirebaseState.auth = { currentUser: { uid: 'anon_uid_4' } };
    mockDeleteDoc.mockResolvedValue(undefined);

    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    const offline = await deleteSyncedCaseFromFirestore('case_offline_1', 'sd_abcdef1234567890abcd');
    expect(offline).toEqual({ deleted: 0, queued: 1 });
    expect(mockDeleteDoc).not.toHaveBeenCalled();
    expect(pendingRemoteDeleteCount()).toBe(1);
    const stored = localStorage.getItem('shielddocket_pending_remote_deletes_v1') ?? '';
    expect(JSON.parse(stored)).toEqual([{ caseId: 'case_offline_1', shareCode: 'sd_abcdef1234567890abcd' }]);

    // The anonymous identity must be kept while its deletions are still pending
    expect(await forgetCloudIdentityIfClean()).toBe(false);

    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    const flushed = await flushPendingRemoteDeletes();
    expect(flushed).toEqual({ deleted: 1, queued: 0 });
    expect(mockDeleteDoc).toHaveBeenCalledTimes(2);
    expect(pendingRemoteDeleteCount()).toBe(0);
  });

  it('never copies local-only fields (raw source lines) into Firestore payloads', async () => {
    mockSignInAnonymously.mockResolvedValue({ user: { uid: 'anon_uid_6' } });
    mockSetDoc.mockResolvedValue(undefined);
    const record = makeReadyCase();
    record.triage!.mathFindings = [
      {
        id: 'math_benefits_income',
        label: 'Alternative Monthly Income Threshold',
        expectedOrRequired: '≥ $580.00 / month',
        observed: '$705.39 gross pay',
        status: 'pass',
        explanation: 'ok',
        confidence: 'high',
        source: { docName: 'paystub', line: 'Gross pay 48.50 $705.39 — Employee Unlisted Person 555123456' },
        metrics: { observed: 705.39 },
      },
    ];
    await syncSanitizedCaseToFirestore(record);
    await createSanitizedIntakePacket(record);
    for (const call of mockSetDoc.mock.calls) {
      const json = JSON.stringify(call[1]);
      expect(json).not.toContain('Unlisted Person');
      expect(json).not.toContain('"source"');
      expect(json).not.toContain('"metrics"');
    }
  });

  it('reports the exact Firestore payload to the privacy ledger callback', async () => {
    mockSignInAnonymously.mockResolvedValue({ user: { uid: 'anon_uid_5' } });
    mockSetDoc.mockResolvedValue(undefined);
    const payloads: string[] = [];
    await syncSanitizedCaseToFirestore(makeReadyCase(), { onPayload: (json) => payloads.push(json) });
    expect(payloads).toHaveLength(1);
    expect(payloads[0]).toBe(JSON.stringify(mockSetDoc.mock.calls[0][1]));
    expect(payloads[0]).not.toContain('Maria L. Alvarez');
  });
});
