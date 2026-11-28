import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { HandoffStrip } from '../HandoffStrip';
import { HybridInspector } from '../HybridInspector';
import { AnswerCard } from '../AnswerCard';
import { buildSampleHousingCase } from '../../domain/sampleCases';
import type { CaseAssessment, CaseRecord, GroundedSynthesis, LocalTriageResult, TelemetryEvent } from '../../domain/types';

afterEach(cleanup);

const TRIAGE = {
  rawDocumentSummary: '',
  rawPlainLanguageSummary: '',
  rawExtractedFacts: [],
  documentSummary: '',
  plainLanguageSummary: '',
  detectedTrack: 'housing',
  extractedFacts: [],
  deadlines: [],
  mathFindings: [],
  entities: [],
  sanitizedDocuments: [{ docId: 'd1', name: 'notice.txt', sanitizedText: 'Notice for [PERSON_1]' }],
  bytesOriginal: 100,
  bytesRedacted: 90,
  inferenceSource: 'local_deterministic',
  modelUsed: 'rules',
  latencyMs: 12,
} as unknown as LocalTriageResult;

function event(partial: Partial<TelemetryEvent>): TelemetryEvent {
  return {
    id: `t_${Math.random()}`,
    timestamp: new Date().toISOString(),
    operation: 'Rules research & next steps (ONLY_IN_CLOUD)',
    requestedMode: 'only_in_cloud',
    actualSource: 'in_cloud',
    model: 'gemini-4-hydrogen',
    latencyMs: 300,
    approxTokens: 500,
    piiItemsWithheld: 4,
    ...partial,
  };
}

function caseWith(telemetry: TelemetryEvent[], extra: Partial<CaseRecord> = {}): CaseRecord {
  return { ...buildSampleHousingCase(), triage: TRIAGE, telemetry, ...extra };
}

function node(id: string): HTMLElement {
  const title = {
    approve: 'You approve',
    research: 'Research the rules',
    explain: 'Explain it simply',
    check: 'Check the letter',
  }[id]!;
  return screen.getByText(title).closest('li') as HTMLElement;
}

const noop = () => undefined;

describe('handoff strip reflects what actually ran', () => {
  it('a refused cloud request is shown as tried and counted — never "Nothing has left this device"', () => {
    const failed = event({
      outcome: 'failed',
      egress: { destination: 'firebase_ai_cloud', bytes: 2355, payload: '{}' },
    });
    render(<HandoffStrip activeCase={caseWith([failed])} busyCloud={false} online onOpenLedger={noop} />);
    expect(screen.queryByText(/Nothing has left this device/)).toBeNull();
    expect(screen.getByText(/2\.3 KB left this device, de-identified/)).toBeTruthy();
    expect(node('research').getAttribute('data-state')).toBe('failed');
    expect(node('research').textContent).toMatch(/Tried · no answer · 2\.3 KB sent/);
    expect(node('approve').getAttribute('data-state')).toBe('done');
  });

  it('names the engine honestly when Search grounding was unavailable', () => {
    const ok = event({ egress: { destination: 'firebase_ai_cloud', bytes: 1800 } });
    const grounded = { groundingStatus: 'search_unavailable', citations: [] } as unknown as GroundedSynthesis;
    render(<HandoffStrip activeCase={caseWith([ok], { grounded })} busyCloud={false} online onOpenLedger={noop} />);
    expect(node('research').textContent).toMatch(/Gemini, no web search/);
    expect(node('research').textContent).not.toMatch(/Google Search/);
  });

  it('shows the plain-language cloud fallback as its own cloud step when it happened', () => {
    const explain = event({
      operation: 'Plain-Language Rewrite (PREFER_ON_DEVICE)',
      requestedMode: 'prefer_on_device',
      egress: { destination: 'firebase_ai_cloud', bytes: 900 },
    });
    render(<HandoffStrip activeCase={caseWith([explain])} busyCloud={false} online onOpenLedger={noop} />);
    expect(node('explain').getAttribute('data-zone')).toBe('cloud');
    expect(node('explain').textContent).toMatch(/Nano unavailable/);
    expect(node('research').getAttribute('data-state')).toBe('skipped');
  });

  it('with nothing sent, the gate waits and the letter check is still to come (not claimed as done)', () => {
    render(<HandoffStrip activeCase={caseWith([])} busyCloud={false} online onOpenLedger={noop} />);
    expect(screen.getByText(/Nothing has left this device/)).toBeTruthy();
    expect(node('approve').getAttribute('data-state')).toBe('waiting');
    expect(node('check').getAttribute('data-state')).toBe('waiting');
    expect(screen.queryByText('Explain it simply')).toBeNull();
  });
});

describe('privacy ledger status comes from evidence, not configuration', () => {
  it('says the last cloud request got no answer instead of "reachable"', () => {
    const failed = event({ outcome: 'failed', egress: { destination: 'firebase_ai_cloud', bytes: 100 } });
    render(<HybridInspector events={[failed]} firebaseConfigured online appCheckMode="debug-token" piiHiddenCount={3} />);
    expect(screen.getByText(/Cloud Gemini: last request got no answer/)).toBeTruthy();
    expect(screen.getByText('Sent to Gemini · no answer')).toBeTruthy();
    expect(screen.getByText(/refused or unanswered — still counted/)).toBeTruthy();
    expect(screen.queryByText(/reachable/)).toBeNull();
  });

  it('a configured but unused cloud is described as not used', () => {
    render(<HybridInspector events={[]} firebaseConfigured online piiHiddenCount={0} />);
    expect(screen.getByText(/Cloud Gemini: set up · not used for this case/)).toBeTruthy();
  });
});

describe('"Explain it more simply" asks before using the cloud', () => {
  const assessment = {
    status: 'action_needed',
    headline: 'Respond by December 12',
    summary: 'Send proof.',
    facts: [],
    nextSteps: ['Send proof.'],
    caveats: [],
    letterPoints: [],
    confirmations: [],
    unknowns: [],
  } as unknown as CaseAssessment;

  function renderCard(where: 'device' | 'cloud' | 'unavailable', onSimplify = vi.fn()) {
    render(
      <AnswerCard
        assessment={assessment}
        engineLabel="Checked on this device"
        simplified={null}
        explainRoute={{ where, bytes: 2048 }}
        busySimplify={false}
        confirmedCount={0}
        onSimplify={onSimplify}
        onConfirm={noop}
        onResetConfirmations={noop}
      />
    );
    return onSimplify;
  }

  it('on a device with Gemini Nano it runs immediately', () => {
    const onSimplify = renderCard('device');
    fireEvent.click(screen.getByRole('button', { name: /Explain it more simply/ }));
    expect(onSimplify).toHaveBeenCalledTimes(1);
  });

  it('without Nano it shows what would be sent and waits for approval', () => {
    const onSimplify = renderCard('cloud');
    fireEvent.click(screen.getByRole('button', { name: /Explain it more simply/ }));
    expect(onSimplify).not.toHaveBeenCalled();
    expect(screen.getByText(/Send to cloud Gemini for a simpler explanation/)).toBeTruthy();
    expect(screen.getByText(/2\.0 KB/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Keep it on this device/ }));
    expect(onSimplify).not.toHaveBeenCalled();
    expect(screen.queryByText(/Send to cloud Gemini for a simpler explanation/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Explain it more simply/ }));
    fireEvent.click(screen.getByRole('button', { name: /Send de-identified text/ }));
    expect(onSimplify).toHaveBeenCalledTimes(1);
  });
});
