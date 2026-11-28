import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockInitializeAppCheck = vi.fn((..._args: unknown[]) => ({ app: {} }));
const mockInitializeFirestore = vi.fn((..._args: unknown[]) => ({ type: 'firestore' }));
const mockGetFirestore = vi.fn((..._args: unknown[]) => ({ type: 'firestore-existing' }));
const mockConnectFirestoreEmulator = vi.fn();
const mockGetAuth = vi.fn((..._args: unknown[]) => ({ type: 'auth' }));
const mockConnectAuthEmulator = vi.fn();

vi.mock('firebase/app-check', () => ({
  CustomProvider: class {
    constructor(public opts: unknown) {}
  },
  ReCaptchaEnterpriseProvider: class {
    constructor(public siteKey: string) {}
  },
  initializeAppCheck: (...args: unknown[]) => mockInitializeAppCheck(...args),
}));

vi.mock('firebase/firestore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/firestore')>();
  return {
    ...actual,
    initializeFirestore: (...args: unknown[]) => mockInitializeFirestore(...args),
    getFirestore: (...args: unknown[]) => mockGetFirestore(...args),
    connectFirestoreEmulator: (...args: unknown[]) => mockConnectFirestoreEmulator(...args),
  };
});

vi.mock('firebase/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/auth')>();
  return {
    ...actual,
    getAuth: (...args: unknown[]) => mockGetAuth(...args),
    connectAuthEmulator: (...args: unknown[]) => mockConnectAuthEmulator(...args),
  };
});

import { getFirebaseServices, resetFirebaseServicesCacheForTest } from '../firebase';

function stubValidFirebaseEnv(overrides: Record<string, string | boolean> = {}): void {
  vi.stubEnv('VITE_FIREBASE_API_KEY', 'demo-key-123456');
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'shielddocket-demo');
  vi.stubEnv('VITE_FIREBASE_APP_ID', '1:12345:web:abcde12345');
  vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', '');
  vi.stubEnv('VITE_FIREBASE_STORAGE_BUCKET', '');
  vi.stubEnv('VITE_RECAPTCHA_ENTERPRISE_SITE_KEY', '');
  vi.stubEnv('VITE_APPCHECK_DEBUG_TOKEN', '');
  vi.stubEnv('VITE_USE_FIREBASE_EMULATORS', 'false');
  for (const [k, v] of Object.entries(overrides)) {
    vi.stubEnv(k, v as string);
  }
}

describe('firebase readiness & App Check diagnostics', () => {
  beforeEach(() => {
    resetFirebaseServicesCacheForTest();
    mockInitializeAppCheck.mockClear();
    mockInitializeFirestore.mockClear();
    mockGetFirestore.mockClear();
    mockConnectFirestoreEmulator.mockClear();
    mockGetAuth.mockClear();
    mockConnectAuthEmulator.mockClear();
    delete (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetFirebaseServicesCacheForTest();
    delete (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN;
  });

  it('reports exact missing env keys cleanly in Local Vault Mode when unconfigured', () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'test-api-key-only');
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', '');
    vi.stubEnv('VITE_FIREBASE_APP_ID', '');

    const svc = getFirebaseServices();
    expect(svc.configured).toBe(false);
    expect(svc.missingEnvKeys).toEqual(['VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID']);
    expect(svc.invalidEnvKeys).toEqual([]);
    expect(svc.appCheckMode).toBe('unconfigured');
    expect(svc.appCheckActive).toBe(false);
    expect(svc.auth).toBeNull();
    expect(svc.db).toBeNull();
    expect(svc.statusNote).toContain('VITE_FIREBASE_PROJECT_ID');
    expect(mockInitializeAppCheck).not.toHaveBeenCalled();
  });

  it('rejects template placeholder and whitespace-corrupted env values cleanly', () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'your-api-key-here');
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'bad project id');
    vi.stubEnv('VITE_FIREBASE_APP_ID', '<insert-app-id>');

    const svc = getFirebaseServices();
    expect(svc.configured).toBe(false);
    expect(svc.invalidEnvKeys).toEqual([
      'VITE_FIREBASE_API_KEY',
      'VITE_FIREBASE_PROJECT_ID',
      'VITE_FIREBASE_APP_ID',
    ]);
    expect(svc.statusNote).toContain('invalid');
    expect(mockInitializeAppCheck).not.toHaveBeenCalled();
  });

  it('activates App Check in localhost dev debug mode even without a reCAPTCHA Enterprise site key', () => {
    stubValidFirebaseEnv({ VITE_APPCHECK_DEBUG_TOKEN: 'true' });

    const svc = getFirebaseServices();
    expect(svc.configured).toBe(true);
    expect(svc.missingEnvKeys).toEqual([]);
    expect(svc.appCheckActive).toBe(true);
    expect(svc.appCheckMode).toBe('debug-token');
    expect((self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN).toBe(true);
    expect(mockInitializeAppCheck).toHaveBeenCalledTimes(1);
    expect(svc.statusNote).toContain('App Check Debug Token (Live Project)');
    // No background token refresh: App Check is contacted only when a cloud step runs
    expect(mockInitializeAppCheck.mock.calls[0][1]).toMatchObject({ isTokenAutoRefreshEnabled: false });
  });

  it('supports explicit UUID debug token strings and ignores VITE_APPCHECK_DEBUG_TOKEN=false', () => {
    stubValidFirebaseEnv({ VITE_APPCHECK_DEBUG_TOKEN: '11111111-2222-4333-8444-555555555555' });
    const svcUuid = getFirebaseServices();
    expect(svcUuid.appCheckActive).toBe(true);
    expect(svcUuid.appCheckMode).toBe('debug-token');
    expect(
      (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN
    ).toBe('11111111-2222-4333-8444-555555555555');

    resetFirebaseServicesCacheForTest();
    mockInitializeAppCheck.mockClear();

    stubValidFirebaseEnv({ VITE_APPCHECK_DEBUG_TOKEN: 'false' });
    const svcOff = getFirebaseServices();
    expect(svcOff.appCheckActive).toBe(false);
    expect(svcOff.appCheckMode).toBe('unconfigured');
    expect(
      (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN
    ).toBeUndefined();
    expect(mockInitializeAppCheck).not.toHaveBeenCalled();
  });

  it('configures ReCaptchaEnterpriseProvider when site key is present and disables debug mode in production', () => {
    stubValidFirebaseEnv({
      DEV: false,
      VITE_APPCHECK_DEBUG_TOKEN: 'true',
      VITE_RECAPTCHA_ENTERPRISE_SITE_KEY: '6LeSiteKeyForProduction0000',
    });

    const prodWithKey = getFirebaseServices();
    expect(prodWithKey.configured).toBe(true);
    expect(prodWithKey.appCheckActive).toBe(true);
    expect(prodWithKey.appCheckMode).toBe('recaptcha-enterprise');
    expect(
      (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN
    ).toBeUndefined();
    expect(prodWithKey.statusNote).toContain('reCAPTCHA Enterprise App Check');

    resetFirebaseServicesCacheForTest();
    stubValidFirebaseEnv({
      DEV: false,
      VITE_APPCHECK_DEBUG_TOKEN: 'true',
      VITE_RECAPTCHA_ENTERPRISE_SITE_KEY: '',
    });

    const prodWithoutKey = getFirebaseServices();
    expect(prodWithoutKey.configured).toBe(true);
    expect(prodWithoutKey.appCheckActive).toBe(false);
    expect(prodWithoutKey.appCheckMode).toBe('unconfigured');
    expect(prodWithoutKey.statusNote).toContain('Production App Check inactive');
  });

  it('uses the free ReCaptchaV3Provider in production when only a v3 site key is set', () => {
    stubValidFirebaseEnv({
      DEV: false,
      VITE_APPCHECK_DEBUG_TOKEN: 'true',
      VITE_RECAPTCHA_ENTERPRISE_SITE_KEY: '',
      VITE_RECAPTCHA_V3_SITE_KEY: '6LeV3SiteKeyForHostedDemo0000',
    });
    const prodV3 = getFirebaseServices();
    expect(prodV3.appCheckActive).toBe(true);
    expect(prodV3.appCheckMode).toBe('recaptcha-v3');
    expect(prodV3.statusNote).toContain('reCAPTCHA v3 App Check');
    // Debug tokens are never honored in production builds
    expect(
      (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN
    ).toBeUndefined();
  });

  it('connects Auth and Firestore emulators only when VITE_USE_FIREBASE_EMULATORS=true in DEV', () => {
    stubValidFirebaseEnv({
      VITE_USE_FIREBASE_EMULATORS: 'true',
      VITE_APPCHECK_DEBUG_TOKEN: 'true',
    });
    const devEmu = getFirebaseServices();
    expect(devEmu.usingEmulators).toBe(true);
    expect(mockConnectAuthEmulator).toHaveBeenCalledTimes(1);
    expect(mockConnectFirestoreEmulator).toHaveBeenCalledTimes(1);
    expect(devEmu.statusNote).toContain('Emulators');

    resetFirebaseServicesCacheForTest();
    mockConnectAuthEmulator.mockClear();
    mockConnectFirestoreEmulator.mockClear();

    stubValidFirebaseEnv({
      DEV: false,
      VITE_USE_FIREBASE_EMULATORS: 'true',
      VITE_RECAPTCHA_ENTERPRISE_SITE_KEY: '6LeSiteKeyForProduction0000',
    });
    const prodIgnoreEmu = getFirebaseServices();
    expect(prodIgnoreEmu.usingEmulators).toBe(false);
    expect(mockConnectAuthEmulator).not.toHaveBeenCalled();
    expect(mockConnectFirestoreEmulator).not.toHaveBeenCalled();
  });

  it('derives default authDomain and falls back safely if initializeFirestore throws on re-init', () => {
    mockInitializeFirestore.mockImplementationOnce(() => {
      throw new Error('Firestore already started');
    });
    stubValidFirebaseEnv({
      VITE_FIREBASE_PROJECT_ID: 'shielddocket-reinit',
      VITE_FIREBASE_APP_ID: '1:12345:web:reinit99',
    });

    const svc = getFirebaseServices();
    expect(svc.app.options.authDomain).toBe('shielddocket-reinit.firebaseapp.com');
    expect(mockGetFirestore).toHaveBeenCalledTimes(1);
    expect(svc.db).toBeTruthy();
  });
});
