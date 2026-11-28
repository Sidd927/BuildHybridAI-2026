import type { TelemetryEvent } from '../domain/types';

const SECRET_LIKE_FRAGMENT = /\b(?:AIza[0-9A-Za-z_-]{20,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9._-]{10,})\b/g;

function sanitizeErrorFragment(raw: string): string {
  return raw.replace(SECRET_LIKE_FRAGMENT, '[REDACTED_KEY]');
}

/**
 * A cloud failure explained twice: `message` in plain language for the person using the app, and
 * `detail` for whoever runs the app (the raw, key-scrubbed error and how to fix the setup).
 */
export class CloudStepError extends Error {
  readonly detail: string;
  /** Ledger entries for attempts that were made before the failure (requests that left the device). */
  attempts: TelemetryEvent[] = [];
  constructor(message: string, detail: string) {
    super(message);
    this.name = 'CloudStepError';
    this.detail = detail;
  }
}

/** Technical detail for an error, when it has one. */
export function errorDetail(err: unknown): string | null {
  return err instanceof CloudStepError ? err.detail : null;
}

/** Ledger entries for failed attempts carried by an error, so the privacy ledger never under-reports. */
export function attemptsOf(err: unknown): TelemetryEvent[] {
  return err instanceof CloudStepError ? err.attempts : [];
}

/** Attaches failed-attempt ledger entries to an error (wrapping non-CloudStepErrors). */
export function withAttempts(err: Error, attempts: TelemetryEvent[]): CloudStepError {
  const out = err instanceof CloudStepError ? err : new CloudStepError(err.message, err.message);
  out.attempts = [...attempts, ...out.attempts];
  return out;
}

/**
 * Normalizes Firebase AI, App Check, Auth, and Firestore exceptions into a plain-language message
 * plus technical detail, without exposing keys, debug tokens, or case data.
 */
export function formatFirebaseCloudError(
  err: unknown,
  options: {
    /** What the person asked for, e.g. "Rules research". */
    operation: string;
    timeoutSec?: number;
    offlineFallback?: string;
  }
): Error {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const safeMessage = sanitizeErrorFragment(rawMessage).slice(0, 600);
  const fallbackSuffix = options.offlineFallback ? ` ${options.offlineFallback}` : '';
  const make = (message: string, fix?: string) =>
    new CloudStepError(`${message}${fallbackSuffix}`.trim(), `${safeMessage}${fix ? `\n\nSetup: ${fix}` : ''}`);

  if (/abort|timeout|timed out|deadline-exceeded/i.test(safeMessage)) {
    return make(`${options.operation} timed out after ${options.timeoutSec ?? 30}s — Gemini didn’t answer in time.`);
  }

  if (/app.?check|401|403|unauthenticated|appcheck/i.test(safeMessage)) {
    return make(
      `${options.operation} was turned away by the cloud service’s security check (Firebase App Check).`,
      'register an App Check debug token for local development, or a reCAPTCHA Enterprise/v3 site key for the hosted app (VITE_RECAPTCHA_ENTERPRISE_SITE_KEY or VITE_RECAPTCHA_V3_SITE_KEY), in Firebase Console → App Check.'
    );
  }

  if (/permission-denied|insufficient permissions/i.test(safeMessage)) {
    return make(
      `${options.operation} was refused by the server.`,
      'verify Anonymous Auth is enabled, firestore.rules are deployed, and no identifiers remain in the payload.'
    );
  }

  if (/auth\/operation-not-allowed|admin-restricted-operation/i.test(safeMessage)) {
    return new CloudStepError(
      'Anonymous Authentication is disabled for this app, so cloud features can’t start.',
      `${safeMessage}\n\nSetup: Firebase Console → Build → Authentication → Sign-in method → Anonymous.`
    );
  }

  if (/429|resource.?exhausted|quota/i.test(safeMessage)) {
    return make(`${options.operation} reached a temporary rate or quota limit. Try again in a minute.`);
  }

  if (/network-request-failed|failed to fetch|ERR_NAME_NOT_RESOLVED|unavailable/i.test(safeMessage)) {
    return make(`${options.operation} couldn’t reach the cloud service over the network.`);
  }

  if (err instanceof CloudStepError) return err;
  return make(`${options.operation} didn’t work this time.`);
}
