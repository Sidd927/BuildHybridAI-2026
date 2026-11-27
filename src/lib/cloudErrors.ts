const SECRET_LIKE_FRAGMENT = /\b(?:AIza[0-9A-Za-z_-]{20,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9._-]{10,})\b/g;

function sanitizeErrorFragment(raw: string): string {
  return raw.replace(SECRET_LIKE_FRAGMENT, '[REDACTED_KEY]');
}

/**
 * Normalizes Firebase AI, App Check, Auth, and Firestore exceptions into clear,
 * actionable user messages without exposing keys, debug tokens, or case PII.
 */
export function formatFirebaseCloudError(
  err: unknown,
  options: {
    operation: string;
    timeoutSec?: number;
    offlineFallback?: string;
  }
): Error {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const safeMessage = sanitizeErrorFragment(rawMessage);
  const fallbackSuffix = options.offlineFallback ? ` ${options.offlineFallback}` : '';

  if (/abort|timeout|timed out|deadline-exceeded/i.test(safeMessage)) {
    return new Error(
      `${options.operation} timed out after ${options.timeoutSec ?? 30}s.${fallbackSuffix}`.trim()
    );
  }

  if (/app.?check|401|403|unauthenticated|appcheck/i.test(safeMessage)) {
    return new Error(
      `Firebase App Check or Auth rejected ${options.operation} (${safeMessage}). Register your localhost App Check debug token (dev) or configure VITE_RECAPTCHA_ENTERPRISE_SITE_KEY (Hosting) in Firebase Console.${fallbackSuffix}`.trim()
    );
  }

  if (/permission-denied|insufficient permissions/i.test(safeMessage)) {
    return new Error(
      `Firestore rejected ${options.operation} (permission-denied). Verify anonymous auth is enabled, firestore.rules are deployed, and no raw SSNs/emails remain in metadata.${fallbackSuffix}`.trim()
    );
  }

  if (/auth\/operation-not-allowed|admin-restricted-operation/i.test(safeMessage)) {
    return new Error(
      'Anonymous Authentication is disabled in Firebase Console. Enable Build -> Authentication -> Sign-in method -> Anonymous.'
    );
  }

  if (/429|resource.?exhausted|quota/i.test(safeMessage)) {
    return new Error(
      `${options.operation} reached a temporary rate or quota limit. Retry shortly or continue offline.${fallbackSuffix}`.trim()
    );
  }

  if (/network-request-failed|failed to fetch|ERR_NAME_NOT_RESOLVED|unavailable/i.test(safeMessage)) {
    return new Error(
      `${options.operation} could not reach Firebase Cloud over the network.${fallbackSuffix}`.trim()
    );
  }

  return err instanceof Error && safeMessage === rawMessage
    ? err
    : new Error(`${options.operation} failed: ${safeMessage}${fallbackSuffix}`);
}
