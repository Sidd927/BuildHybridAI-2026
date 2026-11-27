/**
 * Sensitivity-gated hybrid inference policy.
 *
 * ShieldDocket does not pick on-device vs. cloud per call site. Every AI task is
 * declared here once, with the most sensitive data it touches, and that tier fixes
 * which Firebase AI Logic InferenceMode it may use:
 *
 *   raw_private   → ONLY_ON_DEVICE   (cloud is never a fallback; deterministic engine is)
 *   deidentified  → PREFER_ON_DEVICE (cloud fallback allowed only after the Airlock guard)
 *   public_rules  → ONLY_IN_CLOUD    (needs Google Search; input is the de-identified brief)
 *
 * The service layer can only construct models through this table, and the table is
 * checked by unit tests, so a future edit cannot quietly route raw documents to the cloud.
 */

/** Mirrors firebase/ai InferenceMode string values without importing the SDK into the domain layer. */
export type InferenceModeValue =
  | 'only_on_device'
  | 'prefer_on_device'
  | 'prefer_in_cloud'
  | 'only_in_cloud';

export type DataTier = 'raw_private' | 'deidentified' | 'public_rules';

export type AiTask =
  | 'document_vision'
  | 'private_triage'
  | 'plain_language'
  | 'rules_research';

export interface InferenceRoute {
  task: AiTask;
  tier: DataTier;
  mode: InferenceModeValue;
  /** What happens when the preferred engine is unavailable. */
  fallback: 'deterministic_engine' | 'cloud_gemini' | 'local_template';
  title: string;
  /** Plain-language explanation shown to users and judges. */
  why: string;
}

export const INFERENCE_POLICY: Readonly<Record<AiTask, InferenceRoute>> = Object.freeze({
  document_vision: {
    task: 'document_vision',
    tier: 'raw_private',
    mode: 'only_on_device',
    fallback: 'deterministic_engine',
    title: 'Read document photos',
    why: 'Photos contain your full identity, so Gemini Nano reads them on this device only. Without Nano, nothing is sent — you type the key lines instead.',
  },
  private_triage: {
    task: 'private_triage',
    tier: 'raw_private',
    mode: 'only_on_device',
    fallback: 'deterministic_engine',
    title: 'Find personal details & key facts',
    why: 'Runs on raw documents, so it is pinned to Gemini Nano on this device. If Nano is unavailable, the local rule engine does the job — the cloud is never a fallback.',
  },
  plain_language: {
    task: 'plain_language',
    tier: 'deidentified',
    mode: 'prefer_on_device',
    fallback: 'cloud_gemini',
    title: 'Explain it in plain language',
    why: 'Uses only the de-identified brief. Gemini Nano handles it on-device when available; otherwise Gemini in the cloud does, after the Airlock guard re-checks the payload.',
  },
  rules_research: {
    task: 'rules_research',
    tier: 'public_rules',
    mode: 'only_in_cloud',
    fallback: 'local_template',
    title: 'Research rules & draft next steps',
    why: 'Needs current public rules via Google Search, which only cloud Gemini can do. It receives the de-identified brief and city/state — never names, addresses, or ID numbers.',
  },
});

const CLOUD_CAPABLE: ReadonlySet<InferenceModeValue> = new Set([
  'prefer_on_device',
  'prefer_in_cloud',
  'only_in_cloud',
]);

export class InferencePolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InferencePolicyError';
  }
}

export function canReachCloud(mode: InferenceModeValue): boolean {
  return CLOUD_CAPABLE.has(mode);
}

/** Throws if a route would let raw private data reach a cloud model. */
export function assertRouteIsPrivacySafe(route: InferenceRoute): void {
  if (route.tier === 'raw_private' && canReachCloud(route.mode)) {
    throw new InferencePolicyError(
      `Policy violation: task "${route.task}" handles raw private documents and must use only_on_device, not ${route.mode}.`
    );
  }
  if (route.tier === 'raw_private' && route.fallback === 'cloud_gemini') {
    throw new InferencePolicyError(
      `Policy violation: task "${route.task}" handles raw private documents and cannot fall back to the cloud.`
    );
  }
}

export function getRoute(task: AiTask): InferenceRoute {
  const route = INFERENCE_POLICY[task];
  assertRouteIsPrivacySafe(route);
  return route;
}

export const DATA_TIER_LABEL: Record<DataTier, string> = {
  raw_private: 'Raw documents',
  deidentified: 'De-identified brief',
  public_rules: 'De-identified brief + city/state',
};
