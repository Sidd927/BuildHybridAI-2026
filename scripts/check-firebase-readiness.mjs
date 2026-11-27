#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import net from 'node:net';
import { resolve } from 'node:path';

const root = process.cwd();
const envLocalPath = resolve(root, '.env.local');
const rulesPath = resolve(root, 'firestore.rules');
const indexesPath = resolve(root, 'firestore.indexes.json');
const firebaseJsonPath = resolve(root, 'firebase.json');
const firebasercPath = resolve(root, '.firebaserc');
const pkgPath = resolve(root, 'package.json');
const distIndexPath = resolve(root, 'dist/index.html');

const REQUIRED_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
];

const OPTIONAL_KEYS = [
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_RECAPTCHA_ENTERPRISE_SITE_KEY',
  'VITE_APPCHECK_DEBUG_TOKEN',
  'VITE_USE_FIREBASE_EMULATORS',
];

function parseEnvFile(content) {
  const map = new Map();
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    map.set(key, val);
  }
  return map;
}

function isPlaceholder(val) {
  return /^(?:your-|placeholder|example|changeme|<)/i.test(val) || /\s/.test(val);
}

function checkPortOpen(host, port, timeoutMs = 300) {
  return new Promise((resolvePort) => {
    const socket = net.createConnection({ host, port });
    let settled = false;
    const finish = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolvePort(open);
    };
    socket.setTimeout(timeoutMs);
    socket.on('connect', () => finish(true));
    socket.on('timeout', () => finish(false));
    socket.on('error', () => finish(false));
  });
}

function getFirebaseCliAuthStatus() {
  try {
    const out = execFileSync('npx', ['firebase', 'login:list'], {
      encoding: 'utf8',
      timeout: 6000,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    if (/No authorized accounts/i.test(out)) return 'NOT AUTHENTICATED';
    return /Logged in/i.test(out) ? 'AUTHENTICATED' : 'UNKNOWN';
  } catch {
    return 'UNCHECKED (CLI timeout or unavailable)';
  }
}

function readJsonSafe(filePath) {
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

const firebaserc = readJsonSafe(firebasercPath);
const firebaseJson = readJsonSafe(firebaseJsonPath);
const pkg = readJsonSafe(pkgPath);
const rcProjectId = firebaserc?.projects?.default || '';

console.log('ShieldDocket — Firebase & Hybrid AI Readiness Check\n');
console.log(`- Firebase SDK package: ${pkg?.dependencies?.firebase || 'MISSING'}`);
console.log(`- Firebase CLI auth: ${getFirebaseCliAuthStatus()}`);
console.log(`- .firebaserc project: ${rcProjectId || 'NOT LINKED (run: firebase use --add)'}`);
console.log(`- firebase.json (Hosting & Firestore): ${firebaseJson ? 'present' : 'MISSING'}`);
console.log(`- firestore.rules: ${existsSync(rulesPath) ? 'present' : 'MISSING'}`);
console.log(`- firestore.indexes.json: ${existsSync(indexesPath) ? 'present' : 'MISSING'}`);
console.log(`- dist/ production bundle: ${existsSync(distIndexPath) ? 'built' : 'not built yet (run: npm run build)'}`);

if (!existsSync(envLocalPath)) {
  console.log('- .env.local: UNSET (running in LOCAL/OFFLINE Vault Mode)');
  console.log('\nOVERALL STATUS: LOCAL/OFFLINE');
  console.log('\nNext step for live cloud features:');
  console.log('  1. firebase login && firebase use --add <project-id>');
  console.log('  2. cp .env.example .env.local');
  console.log('  3. Fill VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID');
  console.log('  4. Set VITE_APPCHECK_DEBUG_TOKEN=true for localhost or VITE_RECAPTCHA_ENTERPRISE_SITE_KEY for Hosting');
  process.exit(0);
}

const envMap = parseEnvFile(readFileSync(envLocalPath, 'utf8'));
const invalidOrMissingRequired = REQUIRED_KEYS.filter((k) => {
  const val = envMap.get(k) || '';
  return !val.length || isPlaceholder(val);
});

console.log('- .env.local: present');
for (const key of [...REQUIRED_KEYS, ...OPTIONAL_KEYS]) {
  const val = envMap.get(key) || '';
  let status;
  if (!val) {
    status = 'UNSET';
  } else if (key === 'VITE_USE_FIREBASE_EMULATORS') {
    status = val.toLowerCase() === 'true' ? 'ENABLED (true)' : 'DISABLED (false)';
  } else if (key === 'VITE_APPCHECK_DEBUG_TOKEN') {
    if (/^(false|0|off|no|unset)$/i.test(val)) status = 'DISABLED';
    else if (val.toLowerCase() === 'true') status = 'SET (auto debug UUID in DEV)';
    else if (isPlaceholder(val)) status = 'INVALID (placeholder)';
    else status = 'SET (custom debug token, value redacted)';
  } else if (isPlaceholder(val)) {
    status = 'INVALID (placeholder)';
  } else {
    status = 'SET (value redacted)';
  }
  console.log(`  • ${key}: ${status}`);
}

const envProjectId = envMap.get('VITE_FIREBASE_PROJECT_ID') || '';
const projectIdMatch =
  rcProjectId && envProjectId ? (rcProjectId === envProjectId ? 'MATCH' : 'MISMATCH') : 'UNVERIFIED';
console.log(`- Project ID (.firebaserc vs .env.local): ${projectIdMatch}`);

const useEmulators = (envMap.get('VITE_USE_FIREBASE_EMULATORS') || '').toLowerCase() === 'true';
const authPortUp = await checkPortOpen('127.0.0.1', Number(firebaseJson?.emulators?.auth?.port || 9099));
const firestorePortUp = await checkPortOpen(
  '127.0.0.1',
  Number(firebaseJson?.emulators?.firestore?.port || 8080)
);
console.log(
  `- Local Emulators (9099 Auth / 8080 Firestore): flag=${useEmulators ? 'true' : 'false'}, listening=${authPortUp && firestorePortUp ? 'YES' : 'NO'}`
);

const rawSiteKey = envMap.get('VITE_RECAPTCHA_ENTERPRISE_SITE_KEY') || '';
const hasProdSiteKey = Boolean(rawSiteKey && !isPlaceholder(rawSiteKey));
const rawDebugToken = envMap.get('VITE_APPCHECK_DEBUG_TOKEN') || '';
const hasDevDebugToken = Boolean(
  rawDebugToken && !/^(false|0|off|no|unset)$/i.test(rawDebugToken) && !isPlaceholder(rawDebugToken)
);

console.log(
  `- App Check Readiness: Dev Debug=${hasDevDebugToken ? 'VALID' : 'UNSET'}, Prod reCAPTCHA Enterprise=${hasProdSiteKey ? 'VALID' : 'UNSET (required for Hosting)'}`
);

if (invalidOrMissingRequired.length > 0) {
  console.error(`\n[BLOCKED] Missing/invalid required Firebase keys: ${invalidOrMissingRequired.join(', ')}`);
  console.log('OVERALL STATUS: LOCAL/OFFLINE (INCOMPLETE CONFIG)');
  process.exitCode = 1;
} else if (projectIdMatch === 'MISMATCH') {
  console.error('\n[BLOCKED] Project ID mismatch between .firebaserc and VITE_FIREBASE_PROJECT_ID.');
  console.log('OVERALL STATUS: CONFIG MISMATCH');
  process.exitCode = 1;
} else if (useEmulators && (!authPortUp || !firestorePortUp)) {
  console.warn('\n[WARN] VITE_USE_FIREBASE_EMULATORS=true, but Auth (9099) / Firestore (8080) emulators are not running.');
  console.log('OVERALL STATUS: EMULATOR MISCONFIGURED (start emulators or set VITE_USE_FIREBASE_EMULATORS=false)');
  process.exitCode = 1;
} else if (useEmulators) {
  console.log('\nOVERALL STATUS: EMULATOR READY');
} else if (hasProdSiteKey) {
  console.log('\nOVERALL STATUS: LIVE DEPLOYMENT READY');
} else if (hasDevDebugToken) {
  console.log('\nOVERALL STATUS: LIVE DEVELOPMENT READY (Production Hosting App Check pending reCAPTCHA Enterprise site key)');
} else {
  console.warn('\n[WARN] Core Firebase keys present, but App Check has neither Dev Debug Token nor Prod reCAPTCHA Enterprise configured.');
  console.log('OVERALL STATUS: LIVE DEVELOPMENT (APP CHECK UNCONFIGURED)');
}
