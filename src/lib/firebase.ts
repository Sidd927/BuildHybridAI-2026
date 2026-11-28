import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  CustomProvider,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  type AppCheck,
} from 'firebase/app-check';
import { getAI, GoogleAIBackend, type AI } from 'firebase/ai';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  connectFirestoreEmulator,
  type Firestore,
} from 'firebase/firestore';

export type AppCheckMode = 'recaptcha-enterprise' | 'recaptcha-v3' | 'debug-token' | 'unconfigured';

export interface FirebaseServices {
  configured: boolean;
  missingEnvKeys: string[];
  invalidEnvKeys: string[];
  appCheckActive: boolean;
  appCheckMode: AppCheckMode;
  usingEmulators: boolean;
  app: FirebaseApp;
  ai: AI;
  auth: Auth | null;
  db: Firestore | null;
  appCheck: AppCheck | null;
  statusNote: string;
}

const PLACEHOLDER_REGEX = /^(?:your-|placeholder|example|changeme|<)/i;
const DISABLED_TOKEN_REGEX = /^(?:false|0|off|no|unset)$/i;

let cachedServices: FirebaseServices | null = null;
const connectedEmulatorApps = new WeakSet<FirebaseApp>();

export function resetFirebaseServicesCacheForTest(): void {
  cachedServices = null;
}

type EnvKey =
  | 'VITE_FIREBASE_API_KEY'
  | 'VITE_FIREBASE_PROJECT_ID'
  | 'VITE_FIREBASE_APP_ID'
  | 'VITE_FIREBASE_AUTH_DOMAIN'
  | 'VITE_FIREBASE_STORAGE_BUCKET'
  | 'VITE_FIREBASE_MESSAGING_SENDER_ID'
  | 'VITE_RECAPTCHA_ENTERPRISE_SITE_KEY'
  | 'VITE_RECAPTCHA_V3_SITE_KEY'
  | 'VITE_APPCHECK_DEBUG_TOKEN'
  | 'VITE_USE_FIREBASE_EMULATORS';

/**
 * Static property reads only. A dynamic `import.meta.env[key]` makes Vite inline the WHOLE env object
 * into the production bundle — including the App Check debug token from .env.local, which would
 * publish a live credential on deploy. Dev-only values are read behind `import.meta.env.DEV`, which
 * Vite replaces with `false` in production builds so the minifier drops them (enforced at build time
 * by the bundle guard in vite.config.ts).
 */
function readEnv(key: EnvKey): string {
  let value: string | undefined;
  switch (key) {
    case 'VITE_FIREBASE_API_KEY':
      value = import.meta.env.VITE_FIREBASE_API_KEY;
      break;
    case 'VITE_FIREBASE_PROJECT_ID':
      value = import.meta.env.VITE_FIREBASE_PROJECT_ID;
      break;
    case 'VITE_FIREBASE_APP_ID':
      value = import.meta.env.VITE_FIREBASE_APP_ID;
      break;
    case 'VITE_FIREBASE_AUTH_DOMAIN':
      value = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
      break;
    case 'VITE_FIREBASE_STORAGE_BUCKET':
      value = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET;
      break;
    case 'VITE_FIREBASE_MESSAGING_SENDER_ID':
      value = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID;
      break;
    case 'VITE_RECAPTCHA_ENTERPRISE_SITE_KEY':
      value = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY;
      break;
    case 'VITE_RECAPTCHA_V3_SITE_KEY':
      value = import.meta.env.VITE_RECAPTCHA_V3_SITE_KEY;
      break;
    case 'VITE_APPCHECK_DEBUG_TOKEN':
      value = import.meta.env.DEV ? import.meta.env.VITE_APPCHECK_DEBUG_TOKEN : undefined;
      break;
    case 'VITE_USE_FIREBASE_EMULATORS':
      value = import.meta.env.DEV ? import.meta.env.VITE_USE_FIREBASE_EMULATORS : undefined;
      break;
  }
  return (typeof value === 'string' ? value : '').trim();
}

export function isPlaceholderOrInvalidEnv(value: string): boolean {
  if (!value) return true;
  if (PLACEHOLDER_REGEX.test(value)) return true;
  return /\s/.test(value);
}

function parseDevDebugToken(raw: string): string | boolean | null {
  if (!raw || DISABLED_TOKEN_REGEX.test(raw) || isPlaceholderOrInvalidEnv(raw)) {
    return null;
  }
  return raw.toLowerCase() === 'true' ? true : raw;
}

function safeInitializeFirestore(app: FirebaseApp): Firestore {
  try {
    // Memory-only cache: the browser vault is the single local store, so "Erase everything"
    // never leaves a second Firestore copy of synced data behind in IndexedDB.
    return initializeFirestore(app, {
      localCache: memoryLocalCache(),
    });
  } catch {
    return getFirestore(app);
  }
}

export function getFirebaseServices(): FirebaseServices {
  if (cachedServices) return cachedServices;

  const requiredEntries = [
    ['VITE_FIREBASE_API_KEY', readEnv('VITE_FIREBASE_API_KEY')],
    ['VITE_FIREBASE_PROJECT_ID', readEnv('VITE_FIREBASE_PROJECT_ID')],
    ['VITE_FIREBASE_APP_ID', readEnv('VITE_FIREBASE_APP_ID')],
  ] as const;

  const missingEnvKeys: string[] = [];
  const invalidEnvKeys: string[] = [];

  for (const [key, val] of requiredEntries) {
    if (!val) {
      missingEnvKeys.push(key);
    } else if (isPlaceholderOrInvalidEnv(val)) {
      invalidEnvKeys.push(key);
    }
  }

  const apiKey = requiredEntries[0][1];
  const projectId = requiredEntries[1][1];
  const appId = requiredEntries[2][1];
  const authDomain = readEnv('VITE_FIREBASE_AUTH_DOMAIN');
  const storageBucket = readEnv('VITE_FIREBASE_STORAGE_BUCKET');
  const messagingSenderId = readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID');

  const configured = missingEnvKeys.length === 0 && invalidEnvKeys.length === 0;

  const firebaseConfig = configured
    ? {
        apiKey,
        authDomain: authDomain && !isPlaceholderOrInvalidEnv(authDomain)
          ? authDomain
          : `${projectId}.firebaseapp.com`,
        projectId,
        storageBucket: storageBucket && !isPlaceholderOrInvalidEnv(storageBucket)
          ? storageBucket
          : `${projectId}.firebasestorage.app`,
        messagingSenderId,
        appId,
      }
    : {
        // Local-only fallback config so Firebase AI Logic ONLY_ON_DEVICE works without cloud credentials
        apiKey: 'local-on-device-only',
        projectId: 'shielddocket-local-vault',
        appId: '1:000000000000:web:shielddocketlocal',
      };

  const matchingExisting = getApps().find(
    (candidate) =>
      candidate.options.projectId === firebaseConfig.projectId &&
      candidate.options.apiKey === firebaseConfig.apiKey
  );
  const app =
    matchingExisting ??
    (getApps().length === 0
      ? initializeApp(firebaseConfig)
      : initializeApp(
          firebaseConfig,
          `shielddocket-${firebaseConfig.projectId}-${firebaseConfig.appId.slice(-6)}`
        ));

  let appCheck: AppCheck | null = null;
  let appCheckActive = false;
  let appCheckMode: AppCheckMode = 'unconfigured';

  if (configured && typeof window !== 'undefined') {
    const rawSiteKey = readEnv('VITE_RECAPTCHA_ENTERPRISE_SITE_KEY');
    const siteKey = isPlaceholderOrInvalidEnv(rawSiteKey) ? '' : rawSiteKey;
    // reCAPTCHA v3 keys are free and need no billing account — an alternative for hosted demos
    const rawV3Key = readEnv('VITE_RECAPTCHA_V3_SITE_KEY');
    const v3Key = siteKey || isPlaceholderOrInvalidEnv(rawV3Key) ? '' : rawV3Key;
    const rawDebugToken = import.meta.env.DEV ? readEnv('VITE_APPCHECK_DEBUG_TOKEN') : '';
    const parsedDebugToken = import.meta.env.DEV ? parseDevDebugToken(rawDebugToken) : null;

    if (parsedDebugToken !== null) {
      (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN =
        parsedDebugToken;
    } else if ('FIREBASE_APPCHECK_DEBUG_TOKEN' in self) {
      delete (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN;
    }

    // Token refresh is off: an App Check token is fetched only when a cloud step actually runs, so opening
    // the app does not contact App Check. (A reCAPTCHA provider still loads Google's reCAPTCHA script.)
    try {
      if (siteKey) {
        appCheck = initializeAppCheck(app, {
          provider: new ReCaptchaEnterpriseProvider(siteKey),
          isTokenAutoRefreshEnabled: false,
        });
        appCheckActive = true;
        appCheckMode = parsedDebugToken !== null ? 'debug-token' : 'recaptcha-enterprise';
      } else if (v3Key) {
        appCheck = initializeAppCheck(app, {
          provider: new ReCaptchaV3Provider(v3Key),
          isTokenAutoRefreshEnabled: false,
        });
        appCheckActive = true;
        appCheckMode = parsedDebugToken !== null ? 'debug-token' : 'recaptcha-v3';
      } else if (import.meta.env.DEV && parsedDebugToken !== null) {
        // Activate App Check in localhost dev without requiring a production reCAPTCHA site key
        appCheck = initializeAppCheck(app, {
          provider: new CustomProvider({
            getToken: async () => {
              throw new Error('App Check localhost debug mode active.');
            },
          }),
          isTokenAutoRefreshEnabled: false,
        });
        appCheckActive = true;
        appCheckMode = 'debug-token';
      }
    } catch {
      // Preserve runtime availability on repeated HMR reloads if App Check already initialized
      appCheckActive = Boolean(siteKey || v3Key || (import.meta.env.DEV && parsedDebugToken !== null));
      if (appCheckActive) {
        appCheckMode =
          parsedDebugToken !== null
            ? 'debug-token'
            : siteKey
              ? 'recaptcha-enterprise'
              : v3Key
                ? 'recaptcha-v3'
                : 'debug-token';
      }
    }
  }

  const ai = getAI(app, { backend: new GoogleAIBackend() });

  let auth: Auth | null = null;
  let db: Firestore | null = null;
  const usingEmulators = Boolean(
    configured && import.meta.env.DEV && readEnv('VITE_USE_FIREBASE_EMULATORS') === 'true'
  );

  if (configured) {
    auth = getAuth(app);
    db = safeInitializeFirestore(app);

    if (usingEmulators && !connectedEmulatorApps.has(app)) {
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectFirestoreEmulator(db, '127.0.0.1', 8080);
      connectedEmulatorApps.add(app);
    }
  }

  const blockedKeys = [...missingEnvKeys, ...invalidEnvKeys.map((k) => `${k} (invalid)`)];
  const statusNote = configured
    ? appCheckActive
      ? appCheckMode === 'debug-token'
        ? `Firebase Cloud + App Check Debug Token (${usingEmulators ? 'Emulators' : 'Live Project'})`
        : appCheckMode === 'recaptcha-v3'
          ? `Firebase Cloud + reCAPTCHA v3 App Check (${usingEmulators ? 'Emulators' : 'Live Project'})`
          : `Firebase Cloud + reCAPTCHA Enterprise App Check (${usingEmulators ? 'Emulators' : 'Live Project'})`
      : import.meta.env.DEV
        ? 'Firebase Cloud configured — set VITE_APPCHECK_DEBUG_TOKEN=true in .env.local for localhost App Check'
        : 'Production App Check inactive — set VITE_RECAPTCHA_ENTERPRISE_SITE_KEY or VITE_RECAPTCHA_V3_SITE_KEY before Hosting deployment'
    : `Local Vault Mode — configure .env.local (${blockedKeys.join(', ')}) to enable Cloud Gemini 4 Hydrogen & Firestore sync`;

  cachedServices = {
    configured,
    missingEnvKeys,
    invalidEnvKeys,
    appCheckActive,
    appCheckMode,
    usingEmulators,
    app,
    ai,
    auth,
    db,
    appCheck,
    statusNote,
  };

  return cachedServices;
}
