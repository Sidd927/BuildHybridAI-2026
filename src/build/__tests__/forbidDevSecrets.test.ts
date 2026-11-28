import { describe, it, expect } from 'vitest';
import { forbidDevSecretsInBundle } from '../forbidDevSecrets';

// A made-up UUID: never registered anywhere.
const FAKE_TOKEN = '00000000-0000-4000-8000-00000000beef';

function run(token: string | undefined, files: Record<string, string>): void {
  const plugin = forbidDevSecretsInBundle(token);
  const bundle = Object.fromEntries(
    Object.entries(files).map(([fileName, code]) => [fileName, { type: 'chunk', fileName, code }])
  );
  const ctx = {
    error(message: string): never {
      throw new Error(message);
    },
  };
  (plugin.generateBundle as unknown as (this: typeof ctx, o: unknown, b: unknown) => void).call(ctx, {}, bundle);
}

describe('production bundle guard for the App Check debug token', () => {
  it('fails the build when the debug token value is in an emitted file', () => {
    expect(() => run(FAKE_TOKEN, { 'assets/index.js': `const t="${FAKE_TOKEN}";` })).toThrow(/debug token/);
  });

  it('fails the build when the whole env object (which carries the token) was inlined', () => {
    expect(() =>
      run('true', { 'assets/index.js': 'const env={VITE_FIREBASE_API_KEY:"x",VITE_APPCHECK_DEBUG_TOKEN:"true"};' })
    ).toThrow(/env object/);
  });

  it('passes a clean bundle, and does not treat `true` as a secret value', () => {
    expect(() => run(FAKE_TOKEN, { 'assets/index.js': 'console.log("ok")' })).not.toThrow();
    expect(() => run('true', { 'assets/index.js': 'const enabled=true;' })).not.toThrow();
    expect(() => run(undefined, { 'assets/index.js': 'const x=1;' })).not.toThrow();
  });

  it('only runs for production builds', () => {
    expect(forbidDevSecretsInBundle(FAKE_TOKEN).apply).toBe('build');
  });
});
