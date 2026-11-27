#!/usr/bin/env node
/**
 * Opt-in Live Firebase Integration & Adversarial Security Rules Verification
 *
 * Usage:
 *   npm run test:live
 *   node scripts/verify-live-firebase.mjs --with-ai
 *
 * Strictly uses synthetic non-PII placeholders for clean writes and adversarial
 * fake strings for deny tests, cleans up every created record and disposable anon user,
 * and NEVER prints API keys or App Check debug tokens.
 */
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, signInAnonymously, deleteUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from 'firebase/ai';
import { CustomProvider, initializeAppCheck } from 'firebase/app-check';

const withAi = process.argv.includes('--with-ai');

const origConsoleLog = console.log;
if (withAi) {
  console.log = (...args) => {
    const safeArgs = args.map((a) =>
      typeof a === 'string' && /Firebase App Check debug token:/i.test(a)
        ? 'Firebase App Check debug token: [REDACTED_EPHEMERAL_PROBE_TOKEN]'
        : a
    );
    origConsoleLog(...safeArgs);
  };
}

function loadEnvLocal() {
  const envPath = resolve(process.cwd(), '.env.local');
  if (!existsSync(envPath)) {
    throw new Error('.env.local not found. Configure live Firebase credentials before running npm run test:live.');
  }
  const map = {};
  for (const rawLine of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    map[line.slice(0, eq).trim()] = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
  }
  return map;
}

async function expectDenied(label, fn) {
  try {
    await fn();
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
    const msg = err instanceof Error ? err.message : String(err);
    if (/permission-denied|PERMISSION_DENIED/i.test(code + ' ' + msg)) {
      console.log(`[PASS][DENY] ${label}`);
      return;
    }
    throw new Error(`[FAIL][${label}] Rejected with unexpected error: ${code || msg}`);
  }
  throw new Error(`[FAIL][${label}] Expected Firebase Security Rules to DENY, but operation SUCCEEDED.`);
}

async function main() {
  const env = loadEnvLocal();
  if (env.VITE_USE_FIREBASE_EMULATORS === 'true') {
    throw new Error('VITE_USE_FIREBASE_EMULATORS is true; live test requires VITE_USE_FIREBASE_EMULATORS=false.');
  }

  const firebaseConfig = {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || `${env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || `${env.VITE_FIREBASE_PROJECT_ID}.firebasestorage.app`,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  };

  if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId) {
    throw new Error('Missing required Firebase keys in .env.local.');
  }

  const runId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const caseId = `livetest_case_${runId}`;
  const shareCode = `sd_livetest${runId.replace(/[^a-zA-Z0-9]/g, '').padEnd(16, '0').slice(0, 20)}`;

  let createdProbeToken = false;
  let app = null;
  let user = null;
  let db = null;
  let createdCaseRef = null;
  let createdPacketRef = null;

  try {
    let ephemeralDebugToken = null;
    if (withAi) {
      ephemeralDebugToken = randomUUID();
      execFileSync(
        'npx',
        [
          'firebase',
          'appcheck:debugtokens:create',
          ephemeralDebugToken,
          '--app',
          firebaseConfig.appId,
          '--project',
          firebaseConfig.projectId,
          '--display-name',
          'sd-ephemeral-live-probe',
          '--no-save-local',
          '--force',
        ],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
      );
      createdProbeToken = true;
      // Set debug token strictly in-memory so SDK exchanges via getExchangeDebugTokenRequest without printing it
      globalThis.self = globalThis;
      globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN = ephemeralDebugToken;
    }

    app = initializeApp(firebaseConfig, `live-probe-${runId}`);

    if (ephemeralDebugToken) {
      initializeAppCheck(app, {
        provider: new CustomProvider({
          getToken: async () => {
            throw new Error('Ephemeral debug mode exchange expected.');
          },
        }),
        isTokenAutoRefreshEnabled: false,
      });
    }

    const auth = getAuth(app);
    db = getFirestore(app);

    // 1. Live Anonymous Authentication
    const cred = await signInAnonymously(auth);
    user = cred.user;
    if (!user?.uid) throw new Error('Anonymous auth returned empty uid');
    console.log('[PASS][AUTH] signInAnonymously succeeded');

    // 2. Clean synthetic write/read to /users/{uid}/cases/{caseId}
    createdCaseRef = doc(db, 'users', user.uid, 'cases', caseId);
    const cleanCase = {
      id: caseId,
      title: 'Live Test Sanitized Case [ORG_1]',
      track: 'wages',
      jurisdiction: 'Chicago, Illinois',
      sanitizedSummary: 'Employee [PERSON_1] verified 48.50 hours with zero raw identifiers.',
      deadlines: [{ id: 'dl_1', label: 'Synthetic Deadline', dateISO: '2026-12-15', daysRemaining: 18, urgency: 'upcoming', sourceDoc: 'paystub.txt' }],
      mathFindings: [{ id: 'mf_1', label: 'Overtime check', expectedOrRequired: '$27.00/hr', observed: '$18.00/hr', status: 'discrepancy', explanation: 'Shortfall computed locally.' }],
      groundedPlan: {
        situationOverview: 'Synthesized test overview for [PERSON_1].',
        applicableRulesSummary: 'Synthetic rules verification.',
        actionChecklist: [{ id: 'a1', priority: 'immediate', title: 'Verify paystub', detail: 'Attach redacted summary.' }],
        citations: [{ title: 'Illinois DOL', url: 'https://labor.illinois.gov/' }],
      },
      inferenceSummary: [{ operation: 'Live Test Probe', actualSource: 'local_deterministic', model: 'Regex + Math', piiItemsWithheld: 1 }],
      updatedAt: new Date().toISOString(),
      ownerUid: user.uid,
    };
    await setDoc(createdCaseRef, cleanCase);
    const readCase = await getDoc(createdCaseRef);
    if (!readCase.exists() || readCase.data().id !== caseId) {
      throw new Error('Case write/read round-trip failed');
    }
    console.log('[PASS][FIRESTORE] Clean sanitized case write & owner read succeeded');

    // 3. Adversarial Firestore Security Rules Checks (MUST BE DENIED)
    await expectDenied('Cross-user write to /users/other_uid/cases', () =>
      setDoc(doc(db, 'users', `other_${runId}`, 'cases', caseId), { ...cleanCase, ownerUid: `other_${runId}` })
    );

    await expectDenied('Raw dashed SSN in sanitizedSummary', () =>
      setDoc(doc(db, 'users', user.uid, 'cases', `${caseId}_bad_ssn`), {
        ...cleanCase,
        id: `${caseId}_bad_ssn`,
        sanitizedSummary: 'Leaked SSN 123-45-6789 inside payload',
      })
    );

    await expectDenied('Raw dot-separated SSN in groundedPlan.situationOverview', () =>
      setDoc(doc(db, 'users', user.uid, 'cases', `${caseId}_bad_plan`), {
        ...cleanCase,
        id: `${caseId}_bad_plan`,
        groundedPlan: {
          ...cleanCase.groundedPlan,
          situationOverview: 'Hidden dot SSN 123.45.6789 inside plan',
        },
      })
    );

    await expectDenied('Raw email in title', () =>
      setDoc(doc(db, 'users', user.uid, 'cases', `${caseId}_bad_email`), {
        ...cleanCase,
        id: `${caseId}_bad_email`,
        title: 'Notice for maria.alvarez@example.org',
      })
    );

    await expectDenied('Raw phone in jurisdiction', () =>
      setDoc(doc(db, 'users', user.uid, 'cases', `${caseId}_bad_phone`), {
        ...cleanCase,
        id: `${caseId}_bad_phone`,
        jurisdiction: 'Columbus OH (614) 555-0142',
      })
    );

    await expectDenied('Listing /intakePackets collection (enumeration block)', () =>
      getDocs(collection(db, 'intakePackets'))
    );

    // 4. Clean synthetic intakePackets create + get + UPDATE BLOCK check
    createdPacketRef = doc(db, 'intakePackets', shareCode);
    await setDoc(createdPacketRef, {
      shareCode,
      ownerUid: user.uid,
      track: 'wages',
      jurisdiction: 'Chicago, Illinois',
      sanitizedSummary: 'Sanitized share summary for [PERSON_1].',
      deadlines: cleanCase.deadlines,
      mathFindings: cleanCase.mathFindings,
      actionChecklist: cleanCase.groundedPlan.actionChecklist,
      citations: cleanCase.groundedPlan.citations,
      createdAt: new Date().toISOString(),
    });
    const readPacket = await getDoc(createdPacketRef);
    if (!readPacket.exists() || readPacket.data().shareCode !== shareCode) {
      throw new Error('Intake packet write/get round-trip failed');
    }
    console.log('[PASS][FIRESTORE] Clean intakePackets create & direct get succeeded');

    await expectDenied('Mutating published intakePacket (update bypass closure)', () =>
      updateDoc(createdPacketRef, { sanitizedSummary: 'Tampered raw SSN 123-45-6789' })
    );

    // 5. Optional Live AI Logic Verification (--with-ai)
    if (withAi) {
      const ai = getAI(app, { backend: new GoogleAIBackend() });

      // 5a. Minimal ONLY_IN_CLOUD gemini-4-hydrogen + Google Search check
      try {
        const cloudModel = getGenerativeModel(
          ai,
          {
            mode: InferenceMode.ONLY_IN_CLOUD,
            inCloudParams: {
              model: 'gemini-4-hydrogen',
              tools: [{ googleSearch: {} }],
              generationConfig: { temperature: 0.1 },
            },
          },
          { timeout: 30000 }
        );
        const cloudRes = await cloudModel.generateContent(
          'Anonymized test for Chicago, Illinois: state in one short sentence what agency handles Illinois unpaid overtime complaints, keeping placeholder [PERSON_1] intact.'
        );
        const cloudText = cloudRes.response.text().trim();
        const groundChunks = cloudRes.response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        console.log(
          `[PASS][AI_CLOUD] gemini-4-hydrogen responded (${cloudText.length} chars, inferenceSource=${cloudRes.response.inferenceSource ?? 'in_cloud'}, searchChunks=${groundChunks.length})`
        );
      } catch (err) {
        console.log(
          `[INFO][AI_CLOUD_WITH_SEARCH] gemini-4-hydrogen + Google Search errored: ${err instanceof Error ? err.message : String(err)}`
        );
      }

      // 5a-fallback. Minimal ONLY_IN_CLOUD gemini-4-hydrogen WITHOUT googleSearch (Free Tier verification)
      try {
        const ungroundedHydrogen = getGenerativeModel(
          ai,
          {
            mode: InferenceMode.ONLY_IN_CLOUD,
            inCloudParams: {
              model: 'gemini-4-hydrogen',
              generationConfig: { temperature: 0.1 },
            },
          },
          { timeout: 25000 }
        );
        const hRes = await ungroundedHydrogen.generateContent(
          'In one short sentence keeping [PERSON_1], state which agency handles unpaid wages in Illinois.'
        );
        const hText = hRes.response.text().trim();
        console.log(
          `[PASS][AI_CLOUD_UNGROUNDED] gemini-4-hydrogen (no search) responded (${hText.length} chars)`
        );
      } catch (err) {
        console.log(
          `[INFO][AI_CLOUD_UNGROUNDED] gemini-4-hydrogen (no search) errored: ${err instanceof Error ? err.message : String(err)}`
        );
      }

      // 5b. Minimal PREFER_ON_DEVICE fallback -> gemini-3.5-flash-lite check
      try {
        const fallbackModel = getGenerativeModel(
          ai,
          {
            mode: InferenceMode.PREFER_ON_DEVICE,
            inCloudParams: { model: 'gemini-3.5-flash-lite' },
          },
          { timeout: 25000 }
        );
        const simpRes = await fallbackModel.generateContent(
          'Rewrite in one short 6th-grade sentence keeping [PERSON_1]: Notice due 2026-12-15.'
        );
        const simpText = simpRes.response.text().trim();
        console.log(
          `[PASS][AI_FALLBACK] PREFER_ON_DEVICE (${simpRes.response.inferenceSource ?? 'in_cloud'}) responded (${simpText.length} chars)`
        );
      } catch (err) {
        console.log(
          `[INFO][AI_FALLBACK] gemini-3.5-flash-lite errored: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    } else {
      console.log('[INFO][AI] Skipped live AI call (pass --with-ai to execute ephemeral App Check + Gemini probe)');
    }
  } finally {
    // Clean up Firestore synthetic documents & verify deletion
    if (createdPacketRef) {
      try {
        await deleteDoc(createdPacketRef);
        const verifyPacket = await getDoc(createdPacketRef);
        console.log(`[CLEANUP][PACKET] deleted=${!verifyPacket.exists()}`);
      } catch (e) {
        console.error('[CLEANUP][PACKET] failed:', e instanceof Error ? e.message : String(e));
      }
    }
    if (createdCaseRef) {
      try {
        await deleteDoc(createdCaseRef);
        const verifyCase = await getDoc(createdCaseRef);
        console.log(`[CLEANUP][CASE] deleted=${!verifyCase.exists()}`);
      } catch (e) {
        console.error('[CLEANUP][CASE] failed:', e instanceof Error ? e.message : String(e));
      }
    }
    if (user) {
      try {
        await deleteUser(user);
        console.log('[CLEANUP][AUTH] disposable anon user deleted=true');
      } catch (e) {
        console.error('[CLEANUP][AUTH] deleteUser failed:', e instanceof Error ? e.message : String(e));
      }
    }
    if (app) {
      await deleteApp(app).catch(() => undefined);
    }
    if (createdProbeToken) {
      try {
        const listOut = execFileSync(
          'npx',
          [
            'firebase',
            'appcheck:debugtokens:list',
            '--app',
            env.VITE_FIREBASE_APP_ID,
            '--project',
            env.VITE_FIREBASE_PROJECT_ID,
            '--json',
          ],
          { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
        );
        const items = JSON.parse(listOut).result || [];
        let deletedCount = 0;
        for (const item of items) {
          if (item.displayName === 'sd-ephemeral-live-probe') {
            const id = String(item.name).split('/').pop();
            if (id) {
              execFileSync(
                'npx',
                [
                  'firebase',
                  'appcheck:debugtokens:delete',
                  id,
                  '--app',
                  env.VITE_FIREBASE_APP_ID,
                  '--project',
                  env.VITE_FIREBASE_PROJECT_ID,
                  '--force',
                ],
                { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
              );
              deletedCount += 1;
            }
          }
        }
        console.log(`[CLEANUP][APPCHECK] ephemeral probe debug tokens deleted=${deletedCount}`);
      } catch (e) {
        console.error('[CLEANUP][APPCHECK] delete failed:', e instanceof Error ? e.message : String(e));
      }
    }
  }
}

main().catch((err) => {
  console.error('[LIVE_VERIFY_ERROR]', err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
