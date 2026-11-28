#!/usr/bin/env node
/**
 * One-step App Check debug token for LOCAL DEVELOPMENT ONLY.
 *
 *   npm run appcheck:dev-token            # dry run: shows what would happen, changes nothing
 *   npm run appcheck:dev-token -- --yes   # registers a token and writes it to .env.local
 *
 * What it does with --yes:
 *   1. Generates a random UUID v4 on this machine.
 *   2. Registers it as an App Check debug token for the web app in .env.local
 *      (`firebase appcheck:debugtokens:create … --no-save-local`), named "shielddocket-local-dev".
 *   3. Writes VITE_APPCHECK_DEBUG_TOKEN=<token> into .env.local (git-ignored).
 *
 * The token is never printed. The dev server reads it; production builds never contain it
 * (src/lib/firebase.ts reads it only in dev, and the vite.config.ts bundle guard fails a build that does).
 * Revoke it any time: firebase appcheck:debugtokens:list --app <appId>, then
 *                     firebase appcheck:debugtokens:delete <id> --app <appId>
 */
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const DISPLAY_NAME = 'shielddocket-local-dev';
const envPath = resolve(process.cwd(), '.env.local');
const confirmed = process.argv.includes('--yes');

function fail(message) {
  console.error(`✖ ${message}`);
  process.exit(1);
}

if (!existsSync(envPath)) fail('.env.local not found. Copy .env.example to .env.local and fill in your Firebase web app values first.');

const raw = readFileSync(envPath, 'utf8');
const env = {};
for (const line of raw.split(/\r?\n/)) {
  const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}
const appId = env.VITE_FIREBASE_APP_ID;
const projectId = env.VITE_FIREBASE_PROJECT_ID;
if (!appId || !projectId) fail('VITE_FIREBASE_APP_ID and VITE_FIREBASE_PROJECT_ID must be set in .env.local.');

const current = (env.VITE_APPCHECK_DEBUG_TOKEN ?? '').trim();
const currentShape = !current
  ? 'not set'
  : /^(true|false)$/i.test(current)
    ? `"${current.toLowerCase()}" (the SDK makes a new, unregistered token per browser)`
    : 'a token value (hidden)';

console.log('App Check debug token for local development');
console.log(`  Project: ${projectId}`);
console.log(`  Web app: ${appId}`);
console.log(`  VITE_APPCHECK_DEBUG_TOKEN now: ${currentShape}`);

if (!confirmed) {
  console.log('\nDry run — nothing changed. With --yes this will:');
  console.log(`  • register a new debug token named "${DISPLAY_NAME}" for this web app (a credential: keep it private)`);
  console.log('  • write it to .env.local as VITE_APPCHECK_DEBUG_TOKEN (never printed, never in production builds)');
  console.log('\nRun: npm run appcheck:dev-token -- --yes');
  process.exit(0);
}

const token = randomUUID();
try {
  execFileSync(
    'npx',
    [
      'firebase',
      'appcheck:debugtokens:create',
      token,
      '--app',
      appId,
      '--project',
      projectId,
      '--display-name',
      DISPLAY_NAME,
      '--no-save-local',
      '--force',
    ],
    // Output is captured, not shown, because the CLI may echo the token
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  );
} catch (err) {
  const msg = String(err?.stderr || err?.message || err).replaceAll(token, '[token]').slice(0, 600);
  fail(`Registering the debug token failed (is the Firebase CLI logged in with access to ${projectId}?)\n${msg}`);
}

const line = `VITE_APPCHECK_DEBUG_TOKEN=${token}`;
const next = /^\s*VITE_APPCHECK_DEBUG_TOKEN\s*=.*$/m.test(raw)
  ? raw.replace(/^\s*VITE_APPCHECK_DEBUG_TOKEN\s*=.*$/m, line)
  : `${raw.replace(/\s*$/, '')}\n${line}\n`;
writeFileSync(envPath, next, { mode: 0o600 });

console.log(`\n✔ Registered "${DISPLAY_NAME}" and saved it to .env.local (value not shown).`);
console.log('  Next: restart `npm run dev`, open the Medicaid example, and click "Approve & research my rules with Gemini".');
console.log('  Or verify from the terminal first: node scripts/verify-live-firebase.mjs --with-ai');
