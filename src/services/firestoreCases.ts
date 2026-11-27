import { signInAnonymously, signOut, type User } from 'firebase/auth';
import { withLiveCountdown } from '../domain/mathVerifier';
import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { getFirebaseServices } from '../lib/firebase';
import { formatFirebaseCloudError } from '../lib/cloudErrors';
import { assertNoRawPii, scrubTextForOutbound } from '../domain/piiAirlock';
import type {
  CaseRecord,
  CaseTrack,
  DeadlineFinding,
  GroundedActionItem,
  GroundedCitation,
  MathFinding,
} from '../domain/types';

export interface SanitizedIntakePacket {
  shareCode: string;
  track: CaseTrack;
  jurisdiction: string;
  sanitizedSummary: string;
  deadlines: DeadlineFinding[];
  mathFindings: MathFinding[];
  actionChecklist: GroundedActionItem[];
  citations: GroundedCitation[];
  createdAt: string;
}

const VALID_SHARE_CODE = /^sd_[A-Za-z0-9]{16,48}$/;

export async function ensureSignedInUser(): Promise<User> {
  const { configured, missingEnvKeys, invalidEnvKeys, auth } = getFirebaseServices();
  if (!configured || !auth) {
    const blocked = [...missingEnvKeys, ...invalidEnvKeys];
    throw new Error(
      `Firebase Auth is not configured (check ${blocked.join(', ')} in .env.local).`
    );
  }
  if (auth.currentUser) return auth.currentUser;
  try {
    const cred = await signInAnonymously(auth);
    return cred.user;
  } catch (err) {
    throw formatFirebaseCloudError(err, {
      operation: 'Firebase Anonymous Sign-In',
      offlineFallback: 'Your local browser vault remains saved.',
    });
  }
}

function assertOnlineForFirestore(action: string): void {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error(
      `You are currently offline and cannot ${action}. Your local IndexedDB vault remains saved safely until you reconnect.`
    );
  }
}

function sanitizeStoredCitations(
  citations: GroundedCitation[],
  entities: CaseRecord['tokenVault'] extends never ? never : NonNullable<CaseRecord['triage']>['entities']
): GroundedCitation[] {
  const out: GroundedCitation[] = [];
  for (const c of citations.slice(0, 50)) {
    try {
      const parsed = new URL(c.url);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
      out.push({
        title: scrubTextForOutbound(c.title, entities).slice(0, 200),
        url: parsed.toString(),
      });
    } catch {
      // Drop malformed URLs cleanly before persistence
    }
  }
  return out;
}

function buildSanitizedShareFields(record: CaseRecord) {
  const entities = record.triage?.entities ?? [];
  const rawSummary = record.triage
    ? [record.triage.documentSummary, ...record.triage.extractedFacts].join('\n')
    : 'Local triage not yet completed.';

  const safeTitle = scrubTextForOutbound(record.title, entities).trim().slice(0, 160) || 'Sanitized Civic Case';
  const safeJurisdiction =
    scrubTextForOutbound(record.jurisdiction, entities).trim().slice(0, 100) || 'Unspecified City, State';

  return {
    title: safeTitle,
    jurisdiction: safeJurisdiction,
    sanitizedSummary: scrubTextForOutbound(rawSummary, entities).slice(0, 12000),
    deadlines: withLiveCountdown(record.triage?.deadlines ?? []).slice(0, 50).map((dl) => ({
      id: dl.id.slice(0, 32),
      dateISO: dl.dateISO.slice(0, 10),
      daysRemaining: dl.daysRemaining,
      urgency: dl.urgency,
      label: scrubTextForOutbound(dl.label, entities).slice(0, 200),
      sourceDoc: scrubTextForOutbound(dl.sourceDoc, entities).slice(0, 160),
    })),
    // Explicit allow-list: never spread local-only fields (e.g. `source`, the raw document line) into cloud payloads
    mathFindings: (record.triage?.mathFindings ?? []).slice(0, 50).map((mf) => ({
      id: mf.id.slice(0, 64),
      status: mf.status,
      confidence: mf.confidence ?? 'high',
      label: scrubTextForOutbound(mf.label, entities).slice(0, 160),
      expectedOrRequired: scrubTextForOutbound(mf.expectedOrRequired, entities).slice(0, 240),
      observed: scrubTextForOutbound(mf.observed, entities).slice(0, 240),
      explanation: scrubTextForOutbound(mf.explanation, entities).slice(0, 500),
    })),
    actionChecklist: (record.grounded?.actionChecklist ?? []).slice(0, 50).map((item) => ({
      id: item.id.slice(0, 32),
      priority: item.priority,
      completed: Boolean(item.completed),
      title: scrubTextForOutbound(item.title, entities).slice(0, 200),
      detail: scrubTextForOutbound(item.detail, entities).slice(0, 600),
    })),
    citations: sanitizeStoredCitations(record.grounded?.citations ?? [], entities),
    entities,
  };
}

export interface FirestoreWriteOptions {
  /** Receives the exact JSON written to Firestore, for the local privacy ledger. */
  onPayload?: (json: string) => void;
}

export async function syncSanitizedCaseToFirestore(
  record: CaseRecord,
  options: FirestoreWriteOptions = {}
): Promise<string> {
  const { configured, missingEnvKeys, invalidEnvKeys, db } = getFirebaseServices();
  if (!configured || !db) {
    const blocked = [...missingEnvKeys, ...invalidEnvKeys];
    throw new Error(
      `Firebase Firestore is not configured (check ${blocked.join(', ')} in .env.local).`
    );
  }
  assertOnlineForFirestore('sync sanitized case metadata to Cloud Firestore');
  if (!record.triage) {
    throw new Error('Run Local Privacy Airlock triage before syncing sanitized case metadata.');
  }

  const user = await ensureSignedInUser();
  const clean = buildSanitizedShareFields(record);

  const payload = {
    id: record.id.slice(0, 128),
    title: clean.title,
    track: record.track,
    jurisdiction: clean.jurisdiction,
    sanitizedSummary: clean.sanitizedSummary,
    deadlines: clean.deadlines,
    mathFindings: clean.mathFindings,
    groundedPlan: record.grounded
      ? {
          situationOverview: scrubTextForOutbound(record.grounded.situationOverview, clean.entities).slice(
            0,
            4000
          ),
          applicableRulesSummary: scrubTextForOutbound(
            record.grounded.applicableRulesSummary,
            clean.entities
          ).slice(0, 4000),
          actionChecklist: clean.actionChecklist,
          citations: clean.citations,
        }
      : null,
    inferenceSummary: record.telemetry.slice(0, 50).map((t) => ({
      operation: t.operation,
      actualSource: t.actualSource,
      model: t.model,
      piiItemsWithheld: t.piiItemsWithheld,
    })),
    updatedAt: new Date().toISOString(),
    ownerUid: user.uid,
  };

  const payloadJson = JSON.stringify(payload);
  assertNoRawPii(payloadJson, clean.entities);

  try {
    await setDoc(doc(db, 'users', user.uid, 'cases', payload.id), payload);
    options.onPayload?.(payloadJson);
    return payload.updatedAt;
  } catch (err) {
    throw formatFirebaseCloudError(err, {
      operation: 'Cloud Firestore case sync',
      offlineFallback: 'Your local vault remains preserved in IndexedDB.',
    });
  }
}

export function buildLocalIntakePreview(record: CaseRecord): SanitizedIntakePacket {
  const clean = buildSanitizedShareFields(record);

  return {
    shareCode: record.firestoreShareCode ?? 'LOCAL-PREVIEW',
    track: record.track,
    jurisdiction: clean.jurisdiction,
    sanitizedSummary: clean.sanitizedSummary,
    deadlines: clean.deadlines,
    mathFindings: clean.mathFindings,
    actionChecklist: clean.actionChecklist,
    citations: clean.citations,
    createdAt: record.syncedToFirestoreAt ?? new Date().toISOString(),
  };
}

export async function createSanitizedIntakePacket(
  record: CaseRecord,
  options: FirestoreWriteOptions = {}
): Promise<string> {
  const { configured, missingEnvKeys, invalidEnvKeys, db } = getFirebaseServices();
  if (!configured || !db) {
    const blocked = [...missingEnvKeys, ...invalidEnvKeys];
    throw new Error(
      `Firebase Firestore is not configured (check ${blocked.join(', ')} in .env.local).`
    );
  }
  assertOnlineForFirestore('create a Zero-PII Intake Share Code');
  if (!record.triage) {
    throw new Error('Run Local Privacy Airlock before creating a Legal-Aid Intake Packet.');
  }

  const user = await ensureSignedInUser();
  const shareCode = `sd_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
  const clean = buildSanitizedShareFields(record);

  const packet = {
    shareCode,
    ownerUid: user.uid,
    track: record.track,
    jurisdiction: clean.jurisdiction,
    sanitizedSummary: clean.sanitizedSummary,
    deadlines: clean.deadlines,
    mathFindings: clean.mathFindings,
    actionChecklist: clean.actionChecklist,
    citations: clean.citations,
    createdAt: new Date().toISOString(),
  };

  const packetJson = JSON.stringify(packet);
  assertNoRawPii(packetJson, clean.entities);

  try {
    await setDoc(doc(db, 'intakePackets', shareCode), packet);
    options.onPayload?.(packetJson);
    return shareCode;
  } catch (err) {
    throw formatFirebaseCloudError(err, {
      operation: 'Zero-PII Intake Share Code creation',
      offlineFallback: 'Local Intake Preview remains available.',
    });
  }
}

export async function fetchSanitizedIntakePacket(
  shareCode: string
): Promise<SanitizedIntakePacket | null> {
  const cleanCode = shareCode.trim();
  if (!VALID_SHARE_CODE.test(cleanCode)) {
    throw new Error(
      `Invalid Legal-Aid Intake Share Code "${cleanCode.slice(0, 32)}". Expected format sd_ followed by 16-48 alphanumeric characters.`
    );
  }
  const { configured, db } = getFirebaseServices();
  if (!configured || !db) return null;
  assertOnlineForFirestore('retrieve the shared Legal-Aid Intake Packet');
  try {
    const snap = await getDoc(doc(db, 'intakePackets', cleanCode));
    return snap.exists() ? (snap.data() as SanitizedIntakePacket) : null;
  } catch (err) {
    throw formatFirebaseCloudError(err, {
      operation: 'Zero-PII Intake Packet lookup',
      offlineFallback: 'Your local browser workspace remains intact.',
    });
  }
}

const PENDING_DELETES_KEY = 'shielddocket_pending_remote_deletes_v1';

interface PendingRemoteDelete {
  caseId: string;
  shareCode?: string;
}

function readPendingDeletes(): PendingRemoteDelete[] {
  try {
    const raw = globalThis.localStorage?.getItem(PENDING_DELETES_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is PendingRemoteDelete =>
        Boolean(p) && typeof (p as PendingRemoteDelete).caseId === 'string'
    );
  } catch {
    return [];
  }
}

function writePendingDeletes(items: PendingRemoteDelete[]): void {
  try {
    if (items.length === 0) globalThis.localStorage?.removeItem(PENDING_DELETES_KEY);
    else globalThis.localStorage?.setItem(PENDING_DELETES_KEY, JSON.stringify(items.slice(0, 200)));
  } catch {
    // Storage unavailable (private mode quota) — deletion will simply not be retried
  }
}

export function pendingRemoteDeleteCount(): number {
  return readPendingDeletes().length;
}

export interface RemoteDeleteResult {
  deleted: number;
  /** Items that could not be deleted now (offline / signed out) and were queued for retry. */
  queued: number;
}

async function deleteRemoteNow(items: PendingRemoteDelete[]): Promise<{ ok: PendingRemoteDelete[]; failed: PendingRemoteDelete[] }> {
  const { configured, db, auth } = getFirebaseServices();
  if (!configured || !db || !auth) return { ok: [], failed: items };
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { ok: [], failed: items };
  // Anonymous sessions are restored asynchronously after a reload
  await auth.authStateReady?.();
  const uid = auth.currentUser?.uid;
  if (!uid) return { ok: [], failed: items };

  const ok: PendingRemoteDelete[] = [];
  const failed: PendingRemoteDelete[] = [];
  for (const item of items) {
    const tasks: Array<Promise<unknown>> = [deleteDoc(doc(db, 'users', uid, 'cases', item.caseId))];
    if (item.shareCode && VALID_SHARE_CODE.test(item.shareCode)) {
      tasks.push(deleteDoc(doc(db, 'intakePackets', item.shareCode)));
    }
    const results = await Promise.allSettled(tasks);
    if (results.every((r) => r.status === 'fulfilled')) ok.push(item);
    else failed.push(item);
  }
  return { ok, failed };
}

/**
 * Deletes the de-identified cloud copies of a case (case record + shared intake packet).
 * If that is not possible right now, the IDs (never case content) are queued locally and
 * retried automatically when the app is next online.
 */
export async function deleteSyncedCaseFromFirestore(
  caseId: string,
  shareCode?: string
): Promise<RemoteDeleteResult> {
  const { ok, failed } = await deleteRemoteNow([{ caseId, shareCode }]);
  if (failed.length > 0) {
    const queue = readPendingDeletes().filter((p) => p.caseId !== caseId);
    writePendingDeletes([...queue, ...failed]);
  }
  return { deleted: ok.length, queued: failed.length };
}

/** Deletes a single share packet (used when a share link is regenerated). */
export async function deleteSharePacket(shareCode: string): Promise<void> {
  if (!VALID_SHARE_CODE.test(shareCode)) return;
  const { configured, db, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  await deleteDoc(doc(db, 'intakePackets', shareCode));
}

export async function flushPendingRemoteDeletes(): Promise<RemoteDeleteResult> {
  const queue = readPendingDeletes();
  if (queue.length === 0) return { deleted: 0, queued: 0 };
  const { ok, failed } = await deleteRemoteNow(queue);
  writePendingDeletes(failed);
  return { deleted: ok.length, queued: failed.length };
}

/**
 * Signs out the anonymous Firebase identity so nothing links this browser to earlier
 * cloud writes. Skipped while remote deletions are still pending, because only the
 * owning identity is allowed to delete them.
 */
export async function forgetCloudIdentityIfClean(): Promise<boolean> {
  if (readPendingDeletes().length > 0) return false;
  const { auth } = getFirebaseServices();
  if (!auth?.currentUser) return true;
  try {
    await signOut(auth);
    return true;
  } catch {
    return false;
  }
}
