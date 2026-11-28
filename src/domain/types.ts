export type CaseTrack = 'benefits' | 'housing' | 'wages';

export type Confidence = 'high' | 'medium' | 'low';

/** Where a figure came from: the document and the exact line it was read from. */
export interface SourceRef {
  docName: string;
  line: string;
}

export type WorkspaceStep = 'intake' | 'airlock' | 'grounded' | 'packet';

export type PiiCategory =
  | 'person'
  | 'address'
  | 'ssn'
  | 'bank'
  | 'id'
  | 'phone'
  | 'email'
  | 'org'
  | 'dob'
  | 'custom';

export interface PiiEntity {
  id: string;
  original: string;
  token: string;
  category: PiiCategory;
  source: 'regex' | 'on_device_ai' | 'user';
  enabled: boolean;
}

export type TokenVault = Record<string, string>;

export interface DocumentItem {
  id: string;
  name: string;
  kind: 'image' | 'pdf' | 'text';
  mimeType: string;
  /** Stored ONLY in local browser memory / IndexedDB. Never sent to Firestore or cloud. */
  rawText: string;
  /**
   * Where rawText came from. Text transcribed from a photo by on-device AI is a model's
   * reading, not the document itself, so figures from it always need the person's confirmation.
   */
  textSource?: 'typed' | 'file_text' | 'pdf_text' | 'ai_transcription' | 'sample_transcript';
  /** Optional base64 image payload (without data URL prefix) for on-device multimodal extraction. */
  imageBase64?: string;
  imagePreviewUrl?: string;
  pageCount?: number;
  addedAt: string;
}

export interface DeadlineFinding {
  id: string;
  label: string;
  dateISO: string;
  daysRemaining: number;
  urgency: 'critical' | 'urgent' | 'upcoming' | 'passed';
  sourceDoc: string;
  /** What the date is: a response deadline, a date counted from the notice date, a payment due date,
   * a hearing, the consequence of not responding, or a date merely mentioned. Absent on old records. */
  kind?: 'response' | 'computed' | 'due' | 'hearing' | 'consequence' | 'mention';
  /** For computed periods: the number of days and the sentence that set them. */
  windowDays?: number;
  sourceLine?: string;
}

export interface MathFinding {
  id: string;
  label: string;
  expectedOrRequired: string;
  observed: string;
  status: 'pass' | 'warning' | 'discrepancy';
  explanation: string;
  /** Exact numeric inputs/outputs behind this check (no PII) so downstream logic never re-parses strings. */
  metrics?: Record<string, number>;
  /** How sure the extraction is; medium/low figures need the person's confirmation before conclusions. */
  confidence?: Confidence;
  source?: SourceRef;
}

export type AssessmentStatus = 'likely_meets' | 'needs_confirmation' | 'action_needed' | 'at_risk' | 'review';

export type ConfirmationState = 'confirmed' | 'rejected';

/** A figure the person is asked to check against their document before it is relied on. */
export interface ConfirmItem {
  key: string;
  label: string;
  value: string;
  source: SourceRef;
  reason: string;
}

export interface AssessmentFact {
  id: string;
  label: string;
  value: string;
  tone: 'good' | 'warn' | 'bad' | 'neutral';
  /** Where the number came from, e.g. "October Paystub · line Gross pay". */
  source: string;
  /** The exact line it was read from, when there is one. */
  evidence?: SourceRef;
  confidence?: Confidence;
}

/** Deterministic, offline, AI-free reading of the case. Computed from documents + verified math only. */
export interface CaseAssessment {
  status: AssessmentStatus;
  headline: string;
  summary: string;
  facts: AssessmentFact[];
  nextSteps: string[];
  /** Plain factual sentences that support the person's position, safe to place in a response letter. */
  letterPoints: string[];
  primaryDeadline?: DeadlineFinding;
  caveats: string[];
  /** Figures that must be confirmed by the person before the answer can be relied on. */
  confirmations: ConfirmItem[];
  /** What ShieldDocket could not determine or deliberately did not count. */
  unknowns: string[];
}

export interface LetterFigure {
  text: string;
  /** Figures, plus references an AI could invent: web links, phone numbers, and legal citations. */
  kind: 'money' | 'hours' | 'percent' | 'date' | 'link' | 'phone' | 'citation';
  normalized: string;
  verified: boolean;
}

export interface LetterFigureCheck {
  figures: LetterFigure[];
  verifiedCount: number;
  unknownPlaceholders: string[];
}

export interface LocalTriageResult {
  /** Local-only pre-redaction text kept in IndexedDB so interactive toggles re-scrub cleanly. */
  rawDocumentSummary: string;
  rawPlainLanguageSummary: string;
  rawExtractedFacts: string[];
  /** Sanitized copies safe for display in Airlock-cleared UI and Firestore. */
  documentSummary: string;
  plainLanguageSummary: string;
  detectedTrack: CaseTrack;
  extractedFacts: string[];
  deadlines: DeadlineFinding[];
  mathFindings: MathFinding[];
  entities: PiiEntity[];
  sanitizedDocuments: Array<{
    docId: string;
    name: string;
    sanitizedText: string;
  }>;
  bytesOriginal: number;
  bytesRedacted: number;
  inferenceSource: 'on_device' | 'local_deterministic' | 'in_cloud';
  modelUsed: string;
  latencyMs: number;
}

export interface GroundedCitation {
  title: string;
  url: string;
}

export interface GroundedActionItem {
  id: string;
  priority: 'immediate' | 'this_week' | 'prepare';
  title: string;
  detail: string;
  completed?: boolean;
}

export interface GroundedSynthesis {
  /** Whether Google Search grounding actually ran and returned web sources. */
  groundingStatus?: 'web_grounded' | 'search_unavailable' | 'no_sources';
  situationOverview: string;
  applicableRulesSummary: string;
  actionChecklist: GroundedActionItem[];
  legalAidGuidance: string;
  draftResponseLetterTemplate: string;
  citations: GroundedCitation[];
  /** Required Google Search Suggestions widget HTML returned by groundingMetadata.searchEntryPoint */
  searchEntryPointHtml?: string;
  webSearchQueries?: string[];
  disclaimer: string;
  inferenceSource: 'in_cloud' | 'offline_queued';
  modelUsed: string;
  generatedAt: string;
}

export interface TelemetryEvent {
  id: string;
  timestamp: string;
  operation: string;
  requestedMode: 'only_on_device' | 'prefer_on_device' | 'only_in_cloud' | 'local_deterministic';
  actualSource: 'on_device' | 'in_cloud' | 'local_deterministic' | 'queued_offline';
  model: string;
  latencyMs: number;
  approxTokens: number;
  piiItemsWithheld: number;
  note?: string;
  /**
   * 'failed' = the call was attempted but no answer came back (security check, timeout, quota, network).
   * A failed cloud attempt still records its egress: the request was sent even though it was refused.
   */
  outcome?: 'ok' | 'failed';
  /** Privacy ledger: exactly what (if anything) left the device for this call. */
  egress?: EgressRecord;
}

export interface EgressRecord {
  destination: 'none' | 'firebase_ai_cloud' | 'cloud_firestore';
  bytes: number;
  /** SHA-256 of the exact outbound payload, so a reviewer can match it against network logs. */
  sha256?: string;
  /** The exact de-identified payload sent (kept only in this browser's local vault). */
  payload?: string;
}

export interface CaseRecord {
  id: string;
  title: string;
  track: CaseTrack;
  jurisdiction: string;
  documents: DocumentItem[];
  triage?: LocalTriageResult;
  tokenVault: TokenVault;
  grounded?: GroundedSynthesis;
  telemetry: TelemetryEvent[];
  queuedForCloudSync: boolean;
  firestoreShareCode?: string;
  syncedToFirestoreAt?: string;
  /** The person's answers to "is this number right?" keyed by ConfirmItem.key. Stays on the device. */
  confirmations?: Record<string, ConfirmationState>;
  /** Exemptions the person says apply to them (ids from exemptions.ts). Stays on the device; used only
   * in their own letter — never sent to cloud AI or a share link. */
  exemptions?: string[];
  updatedAt: string;
}

export interface DeviceCapabilityStatus {
  supportedBrowser: boolean;
  textAvailability: 'available' | 'downloadable' | 'downloading' | 'unavailable';
  multimodalAvailability: 'available' | 'downloadable' | 'downloading' | 'unavailable';
  downloadProgress?: number;
  checkedAt: string;
  detail: string;
}
