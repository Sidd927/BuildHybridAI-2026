import { afterEach, beforeEach, vi } from 'vitest';

const ISOLATED_VITE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
  'VITE_RECAPTCHA_ENTERPRISE_SITE_KEY',
  'VITE_RECAPTCHA_V3_SITE_KEY',
  'VITE_APPCHECK_DEBUG_TOKEN',
  'VITE_USE_FIREBASE_EMULATORS',
] as const;

const EXTERNAL_FIREBASE_HOST =
  /(?:googleapis\.com|firebase(?:io|app|installations|vertexai|storage)?\.com|identitytoolkit\.googleapis\.com|securetoken\.googleapis\.com)/i;

function clearIsolatedFirebaseEnv(): void {
  for (const key of ISOLATED_VITE_ENV_KEYS) {
    vi.stubEnv(key, '');
  }
  if (typeof self !== 'undefined' && 'FIREBASE_APPCHECK_DEBUG_TOKEN' in self) {
    delete (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN;
  }
}

clearIsolatedFirebaseEnv();

const originalFetch = globalThis.fetch;

function installUnitNetworkGuard(): void {
  if (typeof originalFetch !== 'function') return;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;
      if (EXTERNAL_FIREBASE_HOST.test(url)) {
        throw new Error(`Unit tests must not make live network requests (${url}).`);
      }
      return originalFetch(input, init);
    })
  );
}

/** Node 22+ ships its own (flag-gated) localStorage global that can shadow jsdom's; provide a spec-shaped fallback. */
class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

for (const name of ['localStorage', 'sessionStorage'] as const) {
  let usable = false;
  try {
    usable = typeof globalThis[name]?.setItem === 'function';
  } catch {
    usable = false;
  }
  if (!usable) {
    Object.defineProperty(globalThis, name, { value: new MemoryStorage(), configurable: true, writable: true });
  }
}

function clearWebStorage(): void {
  try {
    globalThis.sessionStorage?.clear();
    globalThis.localStorage?.clear();
  } catch {
    // storage unavailable in this environment
  }
}

beforeEach(() => {
  clearIsolatedFirebaseEnv();
  clearWebStorage();
  installUnitNetworkGuard();
});

afterEach(() => {
  vi.unstubAllEnvs();
  clearIsolatedFirebaseEnv();
});
