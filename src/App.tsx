import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Check, Lock, FileText } from 'lucide-react';
import { LandingPage } from './components/LandingPage';
import { TopBar } from './components/TopBar';
import { CaseRail } from './components/CaseRail';
import { StepIntake } from './components/StepIntake';
import { StepAirlock } from './components/StepAirlock';
import { StepGroundedPlan } from './components/StepGroundedPlan';
import { StepActionPacket } from './components/StepActionPacket';
import { HybridInspector } from './components/HybridInspector';
import { PurgeDialog } from './components/PurgeDialog';
import { IntakeViewerDialog } from './components/IntakeViewerDialog';
import {
  buildSampleHousingCase,
  buildSampleMedicaidPacket,
  buildSampleWageCase,
} from './domain/sampleCases';
import { applyAirlockRedactions, mergePiiEntities, scrubTextForOutbound } from './domain/piiAirlock';
import { assessCase } from './domain/caseAssessment';
import { withLiveCountdown } from './domain/mathVerifier';
import { attemptsOf, errorDetail } from './lib/cloudErrors';
import type {
  CaseRecord,
  CaseTrack,
  DeviceCapabilityStatus,
  DocumentItem,
  TelemetryEvent,
  WorkspaceStep,
} from './domain/types';
import {
  deleteVaultCase,
  listVaultCases,
  purgeAllLocalVault,
  saveVaultCase,
} from './lib/vaultDb';
import { getFirebaseServices } from './lib/firebase';
import {
  buildPlainLanguagePrompt,
  checkOnDeviceCapability,
  runCloudGroundedSynthesis,
  runLocalAirlockTriage,
  runPlainLanguageSimplify,
  triggerOnDeviceModelDownload,
} from './services/hybridAi';
import {
  buildLocalIntakePreview,
  createSanitizedIntakePacket,
  deleteSyncedCaseFromFirestore,
  fetchSanitizedIntakePacket,
  deleteSharePacket,
  flushPendingRemoteDeletes,
  forgetCloudIdentityIfClean,
  syncSanitizedCaseToFirestore,
  type SanitizedIntakePacket,
} from './services/firestoreCases';

const STEP_LABELS: Array<{ id: WorkspaceStep; num: number; label: string; sub: string }> = [
  { id: 'intake', num: 1, label: 'Documents', sub: 'Stay on this device' },
  { id: 'airlock', num: 2, label: 'Your answer', sub: 'Checked on-device' },
  { id: 'grounded', num: 3, label: 'Rules research', sub: 'Optional · cloud AI' },
  { id: 'packet', num: 4, label: 'Response letter', sub: 'Print or share' },
];

const SHARED_DEVICE_KEY = 'shielddocket_shared_device_mode';

function firestoreEgressEvent(operation: string, json: string, withheld: number): TelemetryEvent {
  return {
    id: `tel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    operation,
    requestedMode: 'local_deterministic',
    actualSource: 'local_deterministic',
    model: 'Cloud Firestore (no AI)',
    latencyMs: 0,
    approxTokens: 0,
    piiItemsWithheld: withheld,
    note: 'De-identified summary only — re-checked by the egress guard and by Firestore security rules.',
    egress: {
      destination: 'cloud_firestore',
      bytes: new TextEncoder().encode(json).length,
      payload: json.slice(0, 20000),
    },
  };
}

function createBlankCase(): CaseRecord {
  return {
    id: `case_custom_${Date.now()}`,
    title: 'My case',
    track: 'benefits',
    jurisdiction: 'Columbus, Ohio',
    documents: [],
    tokenVault: {},
    telemetry: [],
    queuedForCloudSync: false,
    updatedAt: new Date().toISOString(),
  };
}

export function App() {
  const firebase = getFirebaseServices();

  const [view, setView] = useState<'landing' | 'workspace'>(() => {
    if (typeof window === 'undefined') return 'landing';
    const params = new URLSearchParams(window.location.search);
    if (params.get('intake') || window.location.hash === '#workspace') {
      return 'workspace';
    }
    return 'landing';
  });

  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [vaultLoaded, setVaultLoaded] = useState<boolean>(false);
  const [activeCaseId, setActiveCaseId] = useState<string>('');
  const activeCaseIdRef = useRef<string>('');
  activeCaseIdRef.current = activeCaseId;
  const [step, setStep] = useState<WorkspaceStep>('intake');
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [capability, setCapability] = useState<DeviceCapabilityStatus>({
    supportedBrowser: false,
    textAvailability: 'unavailable',
    multimodalAvailability: 'unavailable',
    checkedAt: new Date().toISOString(),
    detail: 'Checking Chrome Prompt API availability...',
  });
  const [downloadingPct, setDownloadingPct] = useState<number | null>(null);
  // Privacy ledger starts open on wide screens, collapsed on phones/tablets
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1100px)').matches
      : true
  );
  const [mobileRailOpen, setMobileRailOpen] = useState<boolean>(false);
  const [purgeDialogOpen, setPurgeDialogOpen] = useState<boolean>(false);
  // Shared-device mode: cases live only in memory — nothing is written to this computer's storage
  const [publicPcMode, setPublicPcMode] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SHARED_DEVICE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const publicPcModeRef = useRef(publicPcMode);
  publicPcModeRef.current = publicPcMode;

  const [intakeDialogOpen, setIntakeDialogOpen] = useState<boolean>(false);
  const [intakeShareQuery, setIntakeShareQuery] = useState<string | null>(null);
  const [intakePacket, setIntakePacket] = useState<SanitizedIntakePacket | null>(null);
  const [intakeLoading, setIntakeLoading] = useState<boolean>(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);

  const [busyLocal, setBusyLocal] = useState(false);
  const [busySimplify, setBusySimplify] = useState(false);
  const [busyCloud, setBusyCloud] = useState(false);
  const [syncingFirestore, setSyncingFirestore] = useState(false);

  const [simplifiedPlainText, setSimplifiedPlainText] = useState<{
    text: string;
    source: 'on_device' | 'in_cloud' | 'unavailable';
  } | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [cloudError, setCloudErrorMessage] = useState<string | null>(null);
  const [cloudErrorDetail, setCloudErrorDetail] = useState<string | null>(null);
  const setCloudError = (err: unknown) => {
    if (err === null) {
      setCloudErrorMessage(null);
      setCloudErrorDetail(null);
      return;
    }
    setCloudErrorMessage(err instanceof Error ? err.message : String(err));
    setCloudErrorDetail(errorDetail(err));
  };
  const [syncError, setSyncError] = useState<string | null>(null);
  const [stepHint, setStepHint] = useState<string | null>(null);
  const [liveStatusMsg, setLiveStatusMsg] = useState<string>('');

  const activeCase = cases.find((c) => c.id === activeCaseId) ?? cases[0] ?? null;

  // Recompute "days left" from today's date on every render day, not the day the documents were checked
  const todayKey = new Date().toDateString();
  const assessment = useMemo(() => {
    if (!activeCase?.triage) return null;
    return assessCase({
      track: activeCase.track,
      deadlines: withLiveCountdown(activeCase.triage.deadlines),
      mathFindings: activeCase.triage.mathFindings,
      documents: activeCase.documents,
      confirmations: activeCase.confirmations,
    });
  }, [activeCase?.track, activeCase?.triage, activeCase?.documents, activeCase?.confirmations, todayKey]);

  // Where "Explain it more simply" would run, and how much would leave the device if it's the cloud
  const explainRoute = useMemo(() => {
    const triage = activeCase?.triage;
    if (!triage) return null;
    const prompt = buildPlainLanguagePrompt(triage.sanitizedDocuments.map((d) => d.sanitizedText).join('\n\n'));
    const where: 'device' | 'cloud' | 'unavailable' =
      capability.textAvailability === 'available'
        ? 'device'
        : firebase.configured && online
          ? 'cloud'
          : 'unavailable';
    return { where, bytes: new TextEncoder().encode(prompt).length };
  }, [activeCase?.triage, capability.textAvailability, firebase.configured, online]);

  const saveToDisk = useCallback((record: CaseRecord) => {
    if (publicPcModeRef.current) return;
    void saveVaultCase(record).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (view === 'landing') {
      document.title = 'ShieldDocket — Answer the notice. Keep your identity.';
    } else {
      const label = STEP_LABELS.find((s) => s.id === step)?.label ?? 'Workspace';
      document.title = `${label} · ShieldDocket`;
    }
    if (typeof window !== 'undefined' && window.scrollY > 0 && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [view, step, activeCaseId]);

  useEffect(() => {
    function onHashChange() {
      const params = new URLSearchParams(window.location.search);
      if (params.get('intake') || window.location.hash === '#workspace') {
        setView('workspace');
      } else {
        setView('landing');
      }
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const loadSharedIntakeByCode = useCallback(async (shareCode: string) => {
    setIntakeShareQuery(shareCode);
    setIntakeDialogOpen(true);
    setIntakeLoading(true);
    setIntakeError(null);
    try {
      const fetched = await fetchSanitizedIntakePacket(shareCode);
      if (fetched) {
        setIntakePacket(fetched);
      } else {
        setIntakePacket(null);
        setIntakeError(
          `No shared case found for code "${shareCode}". The link may have been deleted by its owner, or sharing is not set up on this deployment.`
        );
      }
    } catch (err) {
      setIntakePacket(null);
      setIntakeError(err instanceof Error ? err.message : String(err));
    } finally {
      setIntakeLoading(false);
    }
  }, []);

  // Initial load from IndexedDB + capability probe + ?intake= URL inspection
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const existing = publicPcModeRef.current
          ? []
          : await listVaultCases().catch(() => [] as CaseRecord[]);
        if (!mounted) return;
        if (existing.length > 0) {
          setCases(existing);
          setActiveCaseId(existing[0].id);
          // Returning after a refresh: reopen where the person left off
          if (existing[0].triage) setStep('airlock');
        } else {
          const sample = await buildSampleMedicaidPacket();
          if (!mounted) return;
          saveToDisk(sample);
          setCases([sample]);
          setActiveCaseId(sample.id);
        }
      } finally {
        if (mounted) setVaultLoaded(true);
      }

      const cap = await checkOnDeviceCapability();
      if (mounted) setCapability(cap);

      // Retry any cloud deletions that could not complete earlier (offline / signed out)
      void flushPendingRemoteDeletes().catch(() => undefined);

      const params = new URLSearchParams(window.location.search);
      const shareCode = params.get('intake');
      if (shareCode && mounted) {
        await loadSharedIntakeByCode(shareCode);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadSharedIntakeByCode, saveToDisk]);

  // Shared-device mode: keep the preference for this tab only; cases are never written to disk
  useEffect(() => {
    try {
      if (publicPcMode) sessionStorage.setItem(SHARED_DEVICE_KEY, '1');
      else sessionStorage.removeItem(SHARED_DEVICE_KEY);
    } catch {
      // sessionStorage unavailable — mode still applies for this page load
    }
  }, [publicPcMode]);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      setLiveStatusMsg('Back online. Cloud research is available again.');
      void flushPendingRemoteDeletes().catch(() => undefined);
    };
    const onOffline = () => {
      setOnline(false);
      setLiveStatusMsg('You are offline. Checking documents and making your letter still work on this device.');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const persistCase = useCallback((updated: CaseRecord) => {
    const stamped = { ...updated, updatedAt: new Date().toISOString() };
    setCases((prev) => prev.map((c) => (c.id === stamped.id ? stamped : c)));
    saveToDisk(stamped);
  }, [saveToDisk]);

  const persistCaseById = useCallback((targetId: string, updater: (cur: CaseRecord) => CaseRecord) => {
    setCases((prev) =>
      prev.map((c) => {
        if (c.id !== targetId) return c;
        const stamped = { ...updater(c), updatedAt: new Date().toISOString() };
        saveToDisk(stamped);
        return stamped;
      })
    );
  }, [saveToDisk]);

  async function handleEnableLocalAi() {
    setDownloadingPct(0);
    setLiveStatusMsg('Starting on-device Gemini Nano model initialization...');
    try {
      const cap = await triggerOnDeviceModelDownload((pct) => {
        setDownloadingPct(pct);
      });
      setCapability(cap);
      setLiveStatusMsg(cap.detail);
    } catch (err) {
      setLiveStatusMsg(
        `Could not initialize local model: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setDownloadingPct(null);
    }
  }

  async function handleLoadSample(kind: CaseTrack) {
    const expectedDocCount = kind === 'benefits' ? 3 : 1;
    const cleanExisting = cases.find(
      (c) =>
        c.id.startsWith(`case_${kind}_`) &&
        c.track === kind &&
        !c.triage &&
        !c.grounded &&
        !c.syncedToFirestoreAt &&
        c.documents.length === expectedDocCount
    );
    if (cleanExisting) {
      setActiveCaseId(cleanExisting.id);
      setSimplifiedPlainText(null);
      setLocalError(null);
      setCloudError(null);
      setSyncError(null);
      setStepHint(null);
      setStep('intake');
      setLiveStatusMsg(`Opened sample scenario: ${cleanExisting.title}`);
      return;
    }

    const newSample =
      kind === 'benefits'
        ? await buildSampleMedicaidPacket()
        : kind === 'housing'
          ? buildSampleHousingCase()
          : buildSampleWageCase();
    saveToDisk(newSample);
    setCases((prev) => [newSample, ...prev]);
    setActiveCaseId(newSample.id);
    setSimplifiedPlainText(null);
    setLocalError(null);
    setCloudError(null);
    setSyncError(null);
    setStepHint(null);
    setStep('intake');
    setLiveStatusMsg(`Loaded sample scenario: ${newSample.title}`);
  }

  async function handleNewEmptyCase() {
    const fresh = createBlankCase();
    saveToDisk(fresh);
    setCases((prev) => [fresh, ...prev]);
    setActiveCaseId(fresh.id);
    setSimplifiedPlainText(null);
    setLocalError(null);
    setCloudError(null);
    setSyncError(null);
    setStepHint(null);
    setStep('intake');
  }

  async function handleDeleteCase(id: string) {
    const target = cases.find((c) => c.id === id);
    await deleteVaultCase(id).catch(() => undefined);
    if (target?.syncedToFirestoreAt || target?.firestoreShareCode) {
      const res = await deleteSyncedCaseFromFirestore(id, target.firestoreShareCode).catch(() => ({ deleted: 0, queued: 1 }));
      setLiveStatusMsg(
        res.queued > 0
          ? 'Case deleted from this device. Its cloud copy will be deleted automatically next time you are online.'
          : 'Case deleted from this device and from the cloud.'
      );
    }
    setCases((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (activeCaseId === id) {
        setActiveCaseId(next[0]?.id ?? '');
      }
      return next;
    });
    setStepHint(null);
  }

  async function handleConfirmPurge() {
    const syncedTargets = cases.filter((c) => c.syncedToFirestoreAt || c.firestoreShareCode);
    await purgeAllLocalVault().catch(() => undefined);
    let queued = 0;
    for (const item of syncedTargets) {
      const res = await deleteSyncedCaseFromFirestore(item.id, item.firestoreShareCode).catch(() => ({ deleted: 0, queued: 1 }));
      queued += res.queued;
    }
    // Drop the anonymous cloud identity once nothing remains that it must delete
    const forgot = await forgetCloudIdentityIfClean().catch(() => false);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    const fresh = createBlankCase();
    saveToDisk(fresh);
    setCases([fresh]);
    setActiveCaseId(fresh.id);
    setSimplifiedPlainText(null);
    setLocalError(null);
    setCloudError(null);
    setSyncError(null);
    setStepHint(null);
    setStep('intake');
    setLiveStatusMsg(
      queued > 0
        ? `Everything on this device was erased. ${queued} cloud copy(ies) will be deleted automatically when you are back online.`
        : `Everything on this device was erased${syncedTargets.length > 0 ? ', along with its cloud copies' : ''}${forgot ? '' : ''}.`
    );
  }

  function handleUpdateMeta(updates: Partial<Pick<CaseRecord, 'title' | 'track' | 'jurisdiction'>>) {
    if (!activeCase) return;
    const trackChanged = updates.track !== undefined && updates.track !== activeCase.track;
    setStepHint(null);
    if (trackChanged && activeCase.triage) {
      setSimplifiedPlainText(null);
      if (activeCase.syncedToFirestoreAt || activeCase.firestoreShareCode) {
        void deleteSyncedCaseFromFirestore(activeCase.id, activeCase.firestoreShareCode).catch(() => undefined);
      }
      persistCase({
        ...activeCase,
        ...updates,
        triage: undefined,
        grounded: undefined,
        tokenVault: {},
        queuedForCloudSync: false,
        firestoreShareCode: undefined,
        syncedToFirestoreAt: undefined,
        confirmations: undefined,
      });
      setStep('intake');
      setLiveStatusMsg('Case type changed. Press “Check my documents” again to update the results.');
      return;
    }
    persistCase({ ...activeCase, ...updates });
  }

  function invalidateTriageForUpdatedDocs(nextDocs: DocumentItem[], reason: string) {
    if (!activeCase) return;
    setStepHint(null);
    const hadTriage = Boolean(activeCase.triage || activeCase.grounded);
    if (hadTriage) {
      setSimplifiedPlainText(null);
      setLiveStatusMsg(`${reason} Press “Check my documents” again so the results match.`);
      // The old share link describes documents that changed — remove its cloud copy too
      if (activeCase.syncedToFirestoreAt || activeCase.firestoreShareCode) {
        void deleteSyncedCaseFromFirestore(activeCase.id, activeCase.firestoreShareCode).catch(() => undefined);
      }
    }
    persistCase({
      ...activeCase,
      documents: nextDocs,
      triage: hadTriage ? undefined : activeCase.triage,
      grounded: hadTriage ? undefined : activeCase.grounded,
      tokenVault: hadTriage ? {} : activeCase.tokenVault,
      queuedForCloudSync: hadTriage ? false : activeCase.queuedForCloudSync,
      firestoreShareCode: hadTriage ? undefined : activeCase.firestoreShareCode,
      syncedToFirestoreAt: hadTriage ? undefined : activeCase.syncedToFirestoreAt,
      // Confirmations describe the old text; ask again after documents change
      confirmations: undefined,
    });
  }

  function handleConfirmFigure(key: string, state: 'confirmed' | 'rejected') {
    if (!activeCase) return;
    persistCase({ ...activeCase, confirmations: { ...(activeCase.confirmations ?? {}), [key]: state } });
    setLiveStatusMsg(
      state === 'confirmed'
        ? 'Thanks — that number is now treated as confirmed.'
        : 'Got it — that number is no longer counted. Fix the text in Documents if you can.'
    );
  }

  function handleToggleExemption(id: string) {
    if (!activeCase) return;
    const current = activeCase.exemptions ?? [];
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    persistCase({ ...activeCase, exemptions: next.length > 0 ? next : undefined });
    setLiveStatusMsg(
      next.length > current.length
        ? 'Added. Your response letter now says you believe you’re exempt.'
        : 'Removed from your letter.'
    );
  }

  function handleResetConfirmations() {
    if (!activeCase) return;
    persistCase({ ...activeCase, confirmations: undefined });
    setLiveStatusMsg('Your confirmations were cleared.');
  }

  function handleAddDocument(doc: DocumentItem) {
    if (!activeCase) return;
    invalidateTriageForUpdatedDocs([...activeCase.documents, doc], 'Document added.');
  }

  function handleUpdateDocumentText(docId: string, rawText: string) {
    if (!activeCase) return;
    invalidateTriageForUpdatedDocs(
      // Text the person typed or corrected themselves is their own statement, not an AI reading
      activeCase.documents.map((d) => (d.id === docId ? { ...d, rawText, textSource: 'typed' as const } : d)),
      'Document text updated.'
    );
  }

  function handleRemoveDocument(docId: string) {
    if (!activeCase) return;
    invalidateTriageForUpdatedDocs(
      activeCase.documents.filter((d) => d.id !== docId),
      'Document removed.'
    );
  }

  async function handleRunLocalTriage() {
    if (!activeCase || activeCase.documents.length === 0) return;
    const targetCase = activeCase;
    const targetId = targetCase.id;
    setBusyLocal(true);
    setLocalError(null);
    setCloudError(null);
    setSimplifiedPlainText(null);
    setLiveStatusMsg('Checking your documents on this device...');

    try {
      const { triage, telemetry, updatedDocuments } = await runLocalAirlockTriage(
        targetCase.documents,
        targetCase.track,
        targetCase.triage?.entities ?? []
      );
      const combinedRaw = updatedDocuments.map((d) => d.rawText).join('\n\n');
      const { tokenVault } = applyAirlockRedactions(combinedRaw, triage.entities);

      persistCaseById(targetId, (cur) => ({
        ...cur,
        documents: updatedDocuments,
        triage,
        tokenVault,
        telemetry: [telemetry, ...cur.telemetry],
      }));
      if (activeCaseIdRef.current === targetId) {
        setStep('airlock');
      }
      setLiveStatusMsg(
        `Done. Your answer is ready, and ${
          triage.entities.filter((e) => e.enabled).length
        } personal details were hidden on this device.`
      );
    } catch (err) {
      setLocalError(
        `Could not check these documents: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setBusyLocal(false);
    }
  }

  function recomputeSanitizedDiff(nextEntities: NonNullable<CaseRecord['triage']>['entities']) {
    if (!activeCase?.triage) return;
    const combinedRaw = activeCase.documents.map((d) => d.rawText).join('\n\n');
    const { tokenVault } = applyAirlockRedactions(combinedRaw, nextEntities);

    let totalRedactedBytes = 0;
    const sanitizedDocuments = activeCase.documents.map((doc) => {
      const { sanitizedText } = applyAirlockRedactions(doc.rawText, nextEntities);
      totalRedactedBytes += Math.max(
        0,
        new TextEncoder().encode(doc.rawText).length -
          new TextEncoder().encode(sanitizedText).length
      );
      return {
        docId: doc.id,
        name: scrubTextForOutbound(doc.name, nextEntities),
        sanitizedText,
      };
    });

    const rawSummary =
      activeCase.triage.rawDocumentSummary ?? activeCase.triage.documentSummary;
    const rawPlain =
      activeCase.triage.rawPlainLanguageSummary ?? activeCase.triage.plainLanguageSummary;
    const rawFacts =
      activeCase.triage.rawExtractedFacts ?? activeCase.triage.extractedFacts;

    const cleanDocSummary = applyAirlockRedactions(rawSummary, nextEntities).sanitizedText;
    const cleanPlainSummary = applyAirlockRedactions(rawPlain, nextEntities).sanitizedText;
    const cleanFacts = rawFacts.map(
      (f) => applyAirlockRedactions(f, nextEntities).sanitizedText
    );

    persistCase({
      ...activeCase,
      tokenVault,
      triage: {
        ...activeCase.triage,
        entities: nextEntities,
        sanitizedDocuments,
        documentSummary: cleanDocSummary,
        plainLanguageSummary: cleanPlainSummary,
        extractedFacts: cleanFacts,
        bytesRedacted: Math.max(
          totalRedactedBytes,
          nextEntities.filter((e) => e.enabled).length * 12
        ),
      },
    });
  }

  function handleToggleEntity(entityId: string) {
    if (!activeCase?.triage) return;
    const nextEntities = activeCase.triage.entities.map((e) =>
      e.id === entityId ? { ...e, enabled: !e.enabled } : e
    );
    recomputeSanitizedDiff(nextEntities);
  }

  function handleAddCustomEntity(phrase: string) {
    if (!activeCase?.triage) return;
    const nextEntities = mergePiiEntities(
      [],
      [{ value: phrase, category: 'custom' }],
      activeCase.triage.entities
    ).map((e) =>
      e.original.toLowerCase() === phrase.toLowerCase()
        ? { ...e, source: 'user' as const }
        : e
    );
    recomputeSanitizedDiff(nextEntities);
  }

  async function handleSimplifyPlainLanguage() {
    if (!activeCase?.triage) return;
    const targetCase = activeCase;
    const targetId = targetCase.id;
    const triageSnapshot = targetCase.triage;
    if (!triageSnapshot) return;
    setBusySimplify(true);
    setCloudError(null);
    try {
      const sanitizedCombined = triageSnapshot.sanitizedDocuments
        .map((d) => d.sanitizedText)
        .join('\n\n');
      const { simplified, telemetry } = await runPlainLanguageSimplify(
        sanitizedCombined,
        triageSnapshot.entities
      );
      if (activeCaseIdRef.current === targetId) {
        setSimplifiedPlainText({
          text: simplified,
          source:
            telemetry.actualSource === 'on_device'
              ? 'on_device'
              : telemetry.actualSource === 'in_cloud'
                ? 'in_cloud'
                : 'unavailable',
        });
      }
      persistCaseById(targetId, (cur) => ({
        ...cur,
        telemetry: [telemetry, ...cur.telemetry],
      }));
    } catch (err) {
      recordFailedAttempts(targetId, err);
      setCloudError(err);
    } finally {
      setBusySimplify(false);
    }
  }

  /** A refused or timed-out cloud request still left the device; the ledger must show it. */
  function recordFailedAttempts(targetId: string, err: unknown) {
    const attempts = attemptsOf(err);
    if (attempts.length === 0) return;
    persistCaseById(targetId, (cur) => ({ ...cur, telemetry: [...attempts, ...cur.telemetry] }));
  }

  async function handleRunCloudSynthesis() {
    if (!activeCase?.triage) return;
    const targetCase = activeCase;
    const targetId = targetCase.id;
    const triageSnapshot = targetCase.triage;
    if (!triageSnapshot) return;
    setBusyCloud(true);
    setCloudError(null);
    setLiveStatusMsg('Sending the de-identified brief to Gemini for rules research...');

    try {
      const verified = assessCase({
        track: targetCase.track,
        deadlines: withLiveCountdown(triageSnapshot.deadlines),
        mathFindings: triageSnapshot.mathFindings,
        documents: targetCase.documents,
        confirmations: targetCase.confirmations,
      });
      const { synthesis, telemetry, failedAttempts } = await runCloudGroundedSynthesis({
        sanitizedDocuments: triageSnapshot.sanitizedDocuments,
        deadlines: withLiveCountdown(triageSnapshot.deadlines),
        mathFindings: triageSnapshot.mathFindings,
        track: targetCase.track,
        jurisdiction: targetCase.jurisdiction,
        entities: triageSnapshot.entities,
        // Only statements backed by high-confidence or person-confirmed figures are labeled "verified"
        verifiedFacts:
          verified.status === 'needs_confirmation' || verified.status === 'review'
            ? verified.letterPoints
            : [verified.headline, verified.summary, ...verified.letterPoints],
      });

      persistCaseById(targetId, (cur) => ({
        ...cur,
        grounded: synthesis,
        queuedForCloudSync: false,
        telemetry: [telemetry, ...failedAttempts, ...cur.telemetry],
      }));
      if (activeCaseIdRef.current === targetId) {
        setStep('grounded');
      }
      setLiveStatusMsg('Rules research is ready.');
    } catch (err) {
      recordFailedAttempts(targetId, err);
      setCloudError(err);
    } finally {
      setBusyCloud(false);
    }
  }

  function handleQueueOfflineSync() {
    if (!activeCase) return;
    persistCase({ ...activeCase, queuedForCloudSync: true });
    setLiveStatusMsg('Saved. You will be offered rules research when you are back online.');
  }

  function handleToggleChecklistItem(itemId: string) {
    if (!activeCase?.grounded) return;
    persistCase({
      ...activeCase,
      grounded: {
        ...activeCase.grounded,
        actionChecklist: activeCase.grounded.actionChecklist.map((it) =>
          it.id === itemId ? { ...it, completed: !it.completed } : it
        ),
      },
    });
  }

  async function handleSyncFirestoreAndShare() {
    if (!activeCase) return;
    const targetCase = activeCase;
    const targetId = targetCase.id;
    setSyncingFirestore(true);
    setSyncError(null);
    let syncedAt: string | undefined;
    const withheld = targetCase.triage?.entities.filter((e) => e.enabled).length ?? 0;
    const ledger: TelemetryEvent[] = [];
    try {
      syncedAt = await syncSanitizedCaseToFirestore(targetCase, {
        onPayload: (json) => ledger.push(firestoreEgressEvent('Saved de-identified case (Firestore)', json, withheld)),
      });
      // Replace any previous share packet so only one live link exists per case
      if (targetCase.firestoreShareCode) {
        await deleteSharePacket(targetCase.firestoreShareCode).catch(() => undefined);
      }
      const shareCode = await createSanitizedIntakePacket(targetCase, {
        onPayload: (json) => ledger.push(firestoreEgressEvent('Created share link packet (Firestore)', json, withheld)),
      });
      persistCaseById(targetId, (cur) => ({
        ...cur,
        syncedToFirestoreAt: syncedAt,
        firestoreShareCode: shareCode,
        telemetry: [...ledger.reverse(), ...cur.telemetry],
      }));
      setLiveStatusMsg('Share link created. It contains only de-identified information.');
    } catch (err) {
      // Writes that were attempted still go in the ledger (a refused write may have reached the server)
      persistCaseById(targetId, (cur) => ({
        ...cur,
        ...(syncedAt ? { syncedToFirestoreAt: syncedAt } : {}),
        telemetry: [...ledger.reverse(), ...cur.telemetry],
      }));
      setSyncError(err instanceof Error ? err.message : String(err));
    } finally {
      setSyncingFirestore(false);
    }
  }

  function handleOpenIntakePreview() {
    if (!activeCase) return;
    setIntakeShareQuery(null);
    setIntakeError(null);
    setIntakeLoading(false);
    setIntakePacket(buildLocalIntakePreview(activeCase));
    setIntakeDialogOpen(true);
  }

  async function handleOpenWorkspace(sampleTrack?: CaseTrack) {
    setView('workspace');
    try {
      if (window.location.hash !== '#workspace') {
        window.location.hash = 'workspace';
      }
    } catch {
      // Ignore hash mutation issues in restricted sandboxes
    }
    if (sampleTrack) {
      await handleLoadSample(sampleTrack);
    }
  }

  function handleReturnToLanding() {
    setView('landing');
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    } catch {
      // Ignore history mutation errors
    }
  }

  if (view === 'landing') {
    return <LandingPage onOpenWorkspace={handleOpenWorkspace} />;
  }

  const lockedPiiCount = activeCase?.triage?.entities.filter((e) => e.enabled).length ?? 0;

  return (
    <>
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main workspace
      </a>

      <div className={`app-shell ${inspectorOpen ? '' : 'inspector-collapsed'}`}>
        <TopBar
          capability={capability}
          online={online}
          downloadingPct={downloadingPct}
          inspectorOpen={inspectorOpen}
          publicPcMode={publicPcMode}
          onReturnOverview={handleReturnToLanding}
          onTogglePublicPcMode={() => {
            const next = !publicPcMode;
            publicPcModeRef.current = next;
            setPublicPcMode(next);
            if (next) {
              // Remove everything already on disk; keep working copies in memory only
              void purgeAllLocalVault().catch(() => undefined);
              setLiveStatusMsg('Shared-computer mode is on. Nothing is saved to this computer; closing the tab erases your cases.');
            } else {
              for (const c of cases) void saveVaultCase(c).catch(() => undefined);
              setLiveStatusMsg('Shared-computer mode is off. Your cases are saved privately in this browser.');
            }
          }}
          onEnableLocalAi={handleEnableLocalAi}
          onToggleInspector={() => setInspectorOpen((v) => !v)}
          onOpenPurgeDialog={() => setPurgeDialogOpen(true)}
        />

        <div className="mobile-rail-bar no-print">
          <strong style={{ fontSize: '0.875rem' }}>
            {activeCase ? activeCase.title : 'Case Vault'}
          </strong>
          <button
            type="button"
            className="btn btn-sm"
            aria-expanded={mobileRailOpen}
            aria-controls="case-vault-rail"
            onClick={() => setMobileRailOpen((v) => !v)}
          >
            {mobileRailOpen ? 'Hide cases' : 'Cases & examples'}
          </button>
        </div>

        <CaseRail
          cases={cases}
          activeCaseId={activeCase?.id ?? ''}
          mobileOpen={mobileRailOpen}
          onSelectCase={(id) => {
            const chosen = cases.find((c) => c.id === id);
            setActiveCaseId(id);
            setSimplifiedPlainText(null);
            setLocalError(null);
            setCloudError(null);
            setSyncError(null);
            setMobileRailOpen(false);
            setStep(chosen?.triage ? 'airlock' : 'intake');
          }}
          onNewEmptyCase={async () => {
            setMobileRailOpen(false);
            await handleNewEmptyCase();
          }}
          onLoadSample={async (kind) => {
            setMobileRailOpen(false);
            await handleLoadSample(kind);
          }}
          onDeleteCase={handleDeleteCase}
        />

        <main id="main-content" className="main-stage" tabIndex={-1}>
          <div className="workspace-stage-inner">
            <div className="visually-hidden" aria-live="polite">
              {liveStatusMsg}
            </div>

            {activeCase && (
              <div className="case-context-bar no-print" aria-label="Active workspace summary">
                <div className="case-context-main">
                  <span className="case-context-track mono">
                    {activeCase.track === 'benefits' ? 'Benefits' : activeCase.track === 'housing' ? 'Housing' : 'Wages'}
                  </span>
                  <strong className="case-context-title">{activeCase.title}</strong>
                  <span className="case-context-meta">
                    • {activeCase.jurisdiction} •{' '}
                    <FileText size={13} aria-hidden="true" style={{ verticalAlign: -2 }} />{' '}
                    {activeCase.documents.length} document{activeCase.documents.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                  {publicPcMode && (
                    <span className="badge critical">Shared computer · not saved</span>
                  )}
                  <span className={`badge ${activeCase.triage ? 'pass' : 'warning'}`}>
                    <Lock size={11} aria-hidden="true" />
                    {activeCase.triage
                      ? `${lockedPiiCount} personal details hidden`
                      : 'Not checked yet'}
                  </span>
                </div>
              </div>
            )}

            {activeCase?.queuedForCloudSync && online && (
              <div role="status" className="recovery-banner no-print">
                <span>
                  <strong>You’re back online.</strong> Rules research you queued for this case can run now.
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-primary-cloud"
                  onClick={handleRunCloudSynthesis}
                  disabled={busyCloud}
                >
                  {busyCloud ? 'Running...' : 'Run Queued Grounding Now'}
                </button>
              </div>
            )}

            <nav className="step-nav no-print" aria-label="Case workflow steps">
              <ol className="step-list">
                {STEP_LABELS.map((item) => {
                  const disabled =
                    (item.id === 'airlock' && !activeCase?.triage) ||
                    (item.id === 'grounded' && !activeCase?.grounded) ||
                    (item.id === 'packet' && !activeCase?.triage);
                  const isDone =
                    (item.id === 'intake' && Boolean(activeCase?.triage)) ||
                    (item.id === 'airlock' && Boolean(activeCase?.triage)) ||
                    (item.id === 'grounded' && Boolean(activeCase?.grounded));
                  const isCurrent = step === item.id;

                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className="step-btn"
                        aria-current={isCurrent ? 'step' : undefined}
                        aria-disabled={disabled ? 'true' : undefined}
                        data-done={isDone && !isCurrent ? 'true' : undefined}
                        onClick={() => {
                          if (!disabled) {
                            setStepHint(null);
                            setStep(item.id);
                          } else if (item.id === 'grounded') {
                            const msg =
                              'Rules research is optional. In “Your answer”, press “Approve & research my rules with Gemini”, or go straight to your response letter.';
                            setStepHint(msg);
                            setLiveStatusMsg(msg);
                          } else {
                            const msg =
                              'First add your documents and press “Check my documents”. Everything in that step happens on this device.';
                            setStepHint(msg);
                            setLiveStatusMsg(msg);
                          }
                        }}
                      >
                        <span className="step-num">
                          {isDone && !isCurrent ? (
                            <Check size={13} aria-hidden="true" />
                          ) : (
                            item.num
                          )}
                        </span>
                        <span className="step-text-col">
                          <span className="step-label">
                            <span className="visually-hidden">{item.num} </span>
                            {item.label}
                          </span>
                          <span className="step-sub">{item.sub}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            {stepHint && (
              <div role="status" className="step-nudge-banner no-print">
                <span>{stepHint}</span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setStepHint(null)}
                >
                  Dismiss
                </button>
              </div>
            )}

            {vaultLoaded && !activeCase && (
              <section className="panel" aria-labelledby="empty-vault-heading">
                <p className="stage-eyebrow">Nothing here yet</p>
                <h2 id="empty-vault-heading" className="panel-title">
                  Start with your own notice, or try an example
                </h2>
                <p className="stage-lead" style={{ marginBottom: '1rem' }}>
                  The examples use made-up people and numbers, so you can see exactly what ShieldDocket does before adding anything real.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                  <button
                    type="button"
                    className="btn btn-primary-local"
                    onClick={handleNewEmptyCase}
                  >
                    Start my own case
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleLoadSample('benefits')}
                  >
                    Example: Medicaid notice
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleLoadSample('housing')}
                  >
                    Example: eviction notice
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleLoadSample('wages')}
                  >
                    Example: overtime pay
                  </button>
                </div>
              </section>
            )}

            {activeCase && step === 'intake' && (
              <StepIntake
                activeCase={activeCase}
                busy={busyLocal}
                localError={localError}
                onUpdateMeta={handleUpdateMeta}
                onAddDocument={handleAddDocument}
                onUpdateDocumentText={handleUpdateDocumentText}
                onRemoveDocument={handleRemoveDocument}
                onRunLocalTriage={handleRunLocalTriage}
              />
            )}

            {activeCase && step === 'airlock' && assessment && (
              <StepAirlock
                activeCase={activeCase}
                assessment={assessment}
                online={online}
                firebaseConfigured={firebase.configured}
                localAiReady={capability.textAvailability === 'available'}
                busyCloud={busyCloud}
                busySimplify={busySimplify}
                simplified={simplifiedPlainText}
                explainRoute={explainRoute}
                cloudError={cloudError}
                cloudErrorDetail={cloudErrorDetail}
                onToggleEntity={handleToggleEntity}
                onAddCustomEntity={handleAddCustomEntity}
                onSimplifyPlainLanguage={handleSimplifyPlainLanguage}
                onRunCloudSynthesis={handleRunCloudSynthesis}
                onQueueOfflineSync={handleQueueOfflineSync}
                onProceedToPacket={() => setStep('packet')}
                onConfirm={handleConfirmFigure}
                onResetConfirmations={handleResetConfirmations}
                onToggleExemption={handleToggleExemption}
                onOpenLedger={() => setInspectorOpen(true)}
              />
            )}

            {activeCase && step === 'grounded' && (
              <StepGroundedPlan
                activeCase={activeCase}
                onToggleChecklistItem={handleToggleChecklistItem}
                onProceedToPacket={() => setStep('packet')}
              />
            )}

            {activeCase && step === 'packet' && assessment && (
              <StepActionPacket
                activeCase={activeCase}
                assessment={assessment}
                online={online}
                firebaseConfigured={firebase.configured}
                onSyncFirestoreAndShare={handleSyncFirestoreAndShare}
                onOpenIntakePreview={handleOpenIntakePreview}
                syncing={syncingFirestore}
                syncError={syncError}
              />
            )}
          </div>
        </main>

        {inspectorOpen && (
          <HybridInspector
            events={activeCase?.telemetry ?? []}
            appCheckMode={firebase.appCheckMode}
            firebaseConfigured={firebase.configured}
            localAiReady={capability.textAvailability === 'available'}
            online={online}
            piiHiddenCount={lockedPiiCount}
          />
        )}
      </div>

      <PurgeDialog
        open={purgeDialogOpen}
        onClose={() => setPurgeDialogOpen(false)}
        onConfirmPurge={handleConfirmPurge}
      />

      <IntakeViewerDialog
        open={intakeDialogOpen}
        packet={intakePacket}
        loading={intakeLoading}
        error={intakeError}
        onRetry={intakeShareQuery ? () => void loadSharedIntakeByCode(intakeShareQuery) : undefined}
        onClose={() => setIntakeDialogOpen(false)}
      />
    </>
  );
}
