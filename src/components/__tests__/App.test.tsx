import { describe, it, expect, vi, beforeEach } from 'vitest';
import { within, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { App } from '../../App';

beforeEach(() => {
  window.location.hash = '';
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: false,
      blob: async () => new Blob(),
    }))
  );
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (val?: string) {
    if (val !== undefined) this.returnValue = val;
    this.removeAttribute('open');
  };
});

async function openWorkspaceFromLanding() {
  render(<App />);
  const enterBtn = screen.getAllByRole('button', { name: /Open ShieldDocket Workspace/i })[0];
  fireEvent.click(enterBtn);
  await waitFor(() => {
    expect(screen.getByDisplayValue(/Ohio Medicaid Verification/i)).toBeTruthy();
  });
}

describe('ShieldDocket Landing Experience & E2E UI Workspace', () => {
  it('renders public landing page first with interactive hero specimen, the live privacy check, and workspace entry/return', async () => {
    render(<App />);

    // Single h1 landing discipline & landmarks
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Understand urgent notices\. Keep your identity inside your browser\./i)).toBeTruthy();

    // Hero interactive specimen tab switch
    fireEvent.click(screen.getByRole('tab', { name: /3-Day Eviction/i }));
    expect(screen.getByText(/Harborview Residential LLC/i)).toBeTruthy();
    expect(screen.getByText(/23\.91% of monthly rent/i)).toBeTruthy();

    // The landing privacy check runs the real engine on what the visitor types
    expect(screen.getByText(/Egress guard: clear\./i)).toBeTruthy();
    const input = screen.getByLabelText(/Type or paste anything/i) as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: 'Tenant: Rosa Delgado\nSSN: 987-65-4321' } });
    const sandbox = input.closest('.sandbox-shell') as HTMLElement;
    expect(within(sandbox).getByText('[PERSON_1]')).toBeTruthy();
    expect(within(sandbox).getByText('[SSN_1]')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /SSNs \(1\) · hidden/i }));
    expect(screen.getByText(/Egress guard: blocked\./i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /SSNs \(1\) · shown/i }));
    expect(screen.getByText(/Egress guard: clear\./i)).toBeTruthy();

    // Enter workspace via primary Hero CTA
    fireEvent.click(screen.getAllByRole('button', { name: /Open ShieldDocket Workspace/i })[0]);
    await waitFor(() => {
      expect(screen.getByDisplayValue(/Ohio Medicaid Verification/i)).toBeTruthy();
    });

    // Return back to landing overview cleanly
    fireEvent.click(screen.getByRole('button', { name: /Return to ShieldDocket Overview/i }));
    await waitFor(() => {
      expect(screen.getByText(/Understand urgent notices\./i)).toBeTruthy();
    });

    // Direct scenario deep launch from Landing Problem card
    fireEvent.click(screen.getByRole('button', { name: /Try the eviction example/i }));
    await waitFor(() => {
      expect(screen.getByDisplayValue(/3-Day Notice & Lease Fee Review/i)).toBeTruthy();
    });
  });

  it('verifies semantic landmarks and single visible h1 inside workspace', async () => {
    await openWorkspaceFromLanding();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(document.querySelector('header')).toBeTruthy();
    expect(document.querySelectorAll('nav').length).toBeGreaterThanOrEqual(2);
    expect(document.querySelector('main')).toBeTruthy();
    expect(document.querySelector('aside')).toBeTruthy();
  });

  it('rejects unsupported file extensions, empty 0-byte files, and oversized uploads safely', async () => {
    await openWorkspaceFromLanding();

    const input = screen.getByLabelText(/Drop or choose photos/i) as HTMLInputElement;
    const badFile = new File(['binary'], 'malware.exe', { type: 'application/octet-stream' });
    fireEvent.change(input, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Unsupported file "malware.exe"');
    });

    const emptyFile = new File([], 'blank.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [emptyFile] } });
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('is empty (0 bytes)');
    });

    const hugeFile = new File(['x'], 'huge.txt', { type: 'text/plain' });
    Object.defineProperty(hugeFile, 'size', { value: 20 * 1024 * 1024 });
    fireEvent.change(input, { target: { files: [hugeFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('exceeds the 15 MB');
    });
  });

  it('runs Local Privacy Airlock, masks custom phrase across diffs & summaries, and opens Step 4 Zero-PII Intake Preview', async () => {
    await openWorkspaceFromLanding();

    fireEvent.click(
      screen.getByRole('button', { name: /Check my documents/i })
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /You likely already meet the requirement for October 2026 — through income/i,
        })
      ).toBeTruthy();
    });

    expect(screen.getByText(/Alternative Monthly Income Threshold/i)).toBeTruthy();
    expect(screen.getByText(/68.50 hrs/i)).toBeTruthy();

    const customInput = screen.getByLabelText(/Hide something else/i);
    fireEvent.change(customInput, { target: { value: 'Eastside Community Food Pantry' } });
    fireEvent.click(screen.getByRole('button', { name: /^Hide it$/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Eastside Community Food Pantry/i })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /4\s*Response letter/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Your response letter/i })
      ).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Preview what they’ll see/i }));
    const intakeDialog = document.querySelector('dialog[aria-labelledby="intake-viewer-title"]')!;
    expect(intakeDialog.hasAttribute('open')).toBe(true);
    expect(intakeDialog.textContent).not.toContain('Maria L. Alvarez');
    expect(intakeDialog.textContent).not.toContain('Alvarez');
    expect(intakeDialog.textContent).not.toContain('XXX-XX-4821');
    expect(intakeDialog.textContent).not.toContain('Eastside Community Food Pantry');
  });

  it('handles offline mode queuing and online recovery banner cleanly', async () => {
    await openWorkspaceFromLanding();

    fireEvent.click(screen.getByRole('button', { name: /Overtime pay stub/i }));
    await waitFor(() => {
      expect(screen.getByDisplayValue(/Warehouse Overtime/i)).toBeTruthy();
    });

    fireEvent(window, new Event('offline'));
    await waitFor(() => {
      expect(screen.getAllByText(/Offline — on-device only/i).length).toBeGreaterThanOrEqual(1);
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Check my documents/i })
    );

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Offline — queue research for later/i })
      ).toBeTruthy();
    });
    // The deterministic answer is available fully offline
    expect(screen.getByRole('heading', { name: /Your overtime looks underpaid by \$76\.50/i })).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Offline — queue research for later/i })
    );
    await waitFor(() => {
      expect(screen.getByText(/Queued — will offer research when online/i)).toBeTruthy();
    });

    fireEvent(window, new Event('online'));
    await waitFor(() => {
      expect(screen.getByText(/You’re back online\./i)).toBeTruthy();
    });
  });

  it('opens Chrome AI Setup dialog and Purge Vault dialog cleanly', async () => {
    await openWorkspaceFromLanding();

    fireEvent.click(
      screen.getByRole('button', { name: /How to turn on Gemini Nano in Chrome/i })
    );
    const guideDialog = document.querySelector('dialog[aria-labelledby="chrome-ai-guide-title"]')!;
    expect(guideDialog.hasAttribute('open')).toBe(true);
    fireEvent(guideDialog, new Event('close'));

    fireEvent.click(screen.getByRole('button', { name: /Erase everything/i }));
    const purgeDialog = document.querySelector(
      'dialog[aria-labelledby="purge-dialog-title"]'
    ) as HTMLDialogElement;
    expect(purgeDialog.hasAttribute('open')).toBe(true);

    purgeDialog.returnValue = 'purge';
    fireEvent(purgeDialog, new Event('close'));

    await waitFor(() => {
      expect(screen.getByDisplayValue(/^My case$/i)).toBeTruthy();
    });
  });

  it('toggles PII chips interactively in Privacy Airlock and toggles Hybrid Inspector & Public PC Mode', async () => {
    await openWorkspaceFromLanding();

    const inspectorToggle = screen.getByRole('button', { name: /Hide privacy ledger/i });
    expect(document.getElementById('hybrid-inspector-aside')).toBeTruthy();
    fireEvent.click(inspectorToggle);
    expect(document.getElementById('hybrid-inspector-aside')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Privacy ledger$/i }));
    expect(document.getElementById('hybrid-inspector-aside')).toBeTruthy();

    const publicBtn = screen.getByRole('button', { name: /Shared computer\?/i });
    expect(publicBtn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(publicBtn);
    expect(screen.getByRole('button', { name: /Shared computer: on/i }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /Check my documents/i }));
    await waitFor(() => {
      expect(screen.getByText(/Privacy check — what the cloud would see/i)).toBeTruthy();
    });

    const personChip = screen.getAllByRole('button', { name: /Maria L\. Alvarez/i })[0];
    expect(personChip.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(personChip);
    expect(personChip.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(personChip);
    expect(personChip.getAttribute('aria-pressed')).toBe('true');
  });

  it('guides users on locked steps, invalidates stale triage after pasted-doc edits, and verifies Benefits addressee & Public PC badge', async () => {
    await openWorkspaceFromLanding();

    // P1-4: Clicking locked Step 2 shows clear inline guidance + Dismiss works
    const step2Btn = screen.getByRole('button', { name: /2\s*Your answer/i });
    expect(step2Btn.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(step2Btn);
    await waitFor(() => {
      expect(document.querySelector('.step-nudge-banner')?.textContent).toContain('First add your documents');
    });
    fireEvent.click(screen.getByRole('button', { name: /^Dismiss$/i }));
    await waitFor(() => {
      expect(document.querySelector('.step-nudge-banner')).toBeNull();
    });

    // P1-2: Public PC Mode shows persistent context bar badge
    fireEvent.click(screen.getByRole('button', { name: /Shared computer\?/i }));
    expect(document.querySelector('.case-context-bar')?.textContent).toContain('Shared computer · not saved');

    // Run initial Local Airlock & check P1-1 Benefits recipient on Step 4
    fireEvent.click(screen.getByRole('button', { name: /Check my documents/i }));
    await waitFor(() => {
      expect(screen.getByText(/Privacy check — what the cloud would see/i)).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /4\s*Response letter/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Your response letter/i })).toBeTruthy();
    });
    const packetSheet = document.querySelector('.print-letter-sheet');
    expect(packetSheet?.textContent).toContain('State Department of Medicaid Services');
    expect(packetSheet?.textContent).toContain('Eligibility Processing Center');
    expect(packetSheet?.textContent).not.toContain('To Riverside Grocery Co-op');

    // P0-1: Return to Step 1 and paste a new PII doc -> invalidates stale triage until re-run
    fireEvent.click(screen.getByRole('button', { name: /1\s*Documents/i }));
    fireEvent.change(screen.getByLabelText(/Or paste text — give it a name/i), {
      target: { value: 'Secret Verification Addendum' },
    });
    fireEvent.change(screen.getByLabelText(/^Text$/i), {
      target: { value: 'Applicant SSN 999-88-7777 urgent update.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add this text/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /2\s*Your answer/i }).getAttribute('aria-disabled')).toBe('true');
    });

    // Re-running Airlock scrubs newly pasted SSN cleanly before cloud payload construction
    fireEvent.click(screen.getByRole('button', { name: /Check my documents/i }));
    await waitFor(() => {
      expect(screen.getByText(/Privacy check — what the cloud would see/i)).toBeTruthy();
    });
    const clearedPane = document.querySelector('.diff-box.cloud-cleared');
    expect(clearedPane?.textContent).not.toContain('999-88-7777');
    expect(clearedPane?.textContent).toContain('[SSN_');
  });

  it('renders Empty Vault recovery state when all cases are deleted and restores via sample CTA', async () => {
    await openWorkspaceFromLanding();

    while (true) {
      const deleteBtns = screen.queryAllByRole('button', { name: /^Delete case /i });
      if (deleteBtns.length === 0) break;
      const beforeCount = deleteBtns.length;
      fireEvent.click(deleteBtns[0]);
      await waitFor(() => {
        expect(screen.queryAllByRole('button', { name: /^Delete case /i }).length).toBeLessThan(beforeCount);
      });
    }

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Start with your own notice, or try an example/i })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Example: eviction notice/i }));
    await waitFor(() => {
      expect(screen.getByDisplayValue(/3-Day Notice & Lease Fee Review/i)).toBeTruthy();
    });
  });

  it('warns on street addresses in City & State, surfaces clipboard copy failures safely, and provides ?intake= retry/recovery', async () => {
    await openWorkspaceFromLanding();

    // City & State street-address warning
    const jurisdictionInput = screen.getByLabelText(/City & state/i);
    fireEvent.change(jurisdictionInput, { target: { value: '1884 Oak Hollow Dr, Columbus, OH 43211' } });
    expect(screen.getByText(/This looks like an address or ID number/i)).toBeTruthy();
    fireEvent.change(jurisdictionInput, { target: { value: 'Columbus, Ohio' } });

    // Clipboard failure graceful handling on Step 4
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(async () => { throw new Error('Permission denied'); }) },
      configurable: true,
    });
    fireEvent.click(screen.getByRole('button', { name: /Check my documents/i }));
    await waitFor(() => {
      expect(screen.getByText(/Privacy check — what the cloud would see/i)).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Make my response packet/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Your response letter/i })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Copy text/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Copy failed/i })).toBeTruthy();
    });
  });

  it('handles unconfigured or failing ?intake= deep links cleanly with Retry Lookup & local fallback intact', async () => {
    window.history.replaceState(null, '', '/?intake=sd_1234567890abcdef');
    try {
      render(<App />);
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Retry Lookup/i })).toBeTruthy();
      });
      expect(screen.getByText(/Your own cases on this device are not affected/i)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: /Close Viewer/i }));
      await waitFor(() => {
        expect(screen.getByDisplayValue(/Ohio Medicaid Verification/i)).toBeTruthy();
      });
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});
