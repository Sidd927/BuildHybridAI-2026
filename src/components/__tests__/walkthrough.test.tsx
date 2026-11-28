import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { App } from '../../App';

// Valid minimal 1x1 transparent PNG bytes (no node:fs dependency so strict browser tsconfig passes)
const MINIMAL_PNG_BYTES = new Uint8Array([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0,
  0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 10, 73, 68, 65, 84, 120,
  156, 99, 0, 1, 0, 0, 5, 0, 1, 13, 10, 45, 180, 0, 0, 0, 0, 73, 69, 78, 68,
  174, 66, 96, 130,
]);

beforeEach(() => {
  window.location.hash = '';
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (typeof url === 'string' && url.startsWith('/fixtures/')) {
        return {
          ok: true,
          blob: async () => new Blob([MINIMAL_PNG_BYTES], { type: 'image/png' }),
        };
      }
      return { ok: false, blob: async () => new Blob() };
    })
  );

  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: vi.fn(async () => undefined) },
    configurable: true,
  });
  vi.stubGlobal('print', vi.fn());

  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (val?: string) {
    if (val !== undefined) this.returnValue = val;
    this.removeAttribute('open');
  };
});

describe('Phase L Full Local Walkthrough Across All 3 Sample Scenarios', () => {
  it('completes Sample 1 (Medicaid + Paystub + Volunteer PNGs) end-to-end with zero PII leaks, zoom modal, honest cloud error, copy & print', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Open ShieldDocket Workspace/i })[0]);

    // Real PNG image previews should load from public/fixtures/
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /Zoom preview/i })).toHaveLength(3);
    });

    // Zoom modal open/close
    fireEvent.click(screen.getAllByRole('button', { name: /Zoom preview/i })[0]);
    const zoomDialog = document.querySelector('dialog[aria-labelledby="zoom-doc-title"]')!;
    expect(zoomDialog.hasAttribute('open')).toBe(true);
    fireEvent(zoomDialog, new Event('close'));

    // Run Local Airlock
    fireEvent.click(screen.getByRole('button', { name: /Check my documents/i }));
    await waitFor(() => {
      expect(screen.getByText(/Privacy check — what the cloud would see/i)).toBeTruthy();
    });

    // Check Sanitized Brief has ZERO PII leaks
    const clearedPane = document.querySelector('.diff-box.cloud-cleared')!;
    expect(clearedPane.textContent).not.toContain('Maria L. Alvarez');
    expect(clearedPane.textContent).not.toContain('Alvarez');
    expect(clearedPane.textContent).not.toContain('XXX-XX-4821');
    expect(clearedPane.textContent).not.toContain('044000037');
    expect(clearedPane.textContent).not.toContain('P.O. Box 18820');
    expect(clearedPane.textContent).not.toContain('3307-118-2290');

    // Verify math reconciliation
    expect(screen.getByText(/68.50 hrs/i)).toBeTruthy();
    expect(screen.getByText(/\$705\.39 gross pay/i)).toBeTruthy();

    // The on-device / cloud handoff is visible, built from the ledger: nothing has left yet
    const handoff = document.querySelector('.handoff')!;
    expect(handoff.textContent).toMatch(/Nothing has left this device/);
    expect(handoff.querySelector('[data-zone="cloud"]')?.getAttribute('data-state')).toBe('skipped');
    expect(handoff.querySelector('[data-zone="gate"]')?.getAttribute('data-state')).toBe('waiting');

    // Exemptions: a tick goes into the person's own letter
    fireEvent.click(screen.getByLabelText(/child 13 or younger/i));
    expect(document.querySelector('.exemption-next')?.textContent).toMatch(/Your response letter now says you believe you’re exempt/);

    // Cloud research is honestly disabled when Firebase is not configured
    expect(
      (screen.getByRole('button', { name: /Approve & research my rules with Gemini/i }) as HTMLButtonElement).disabled
    ).toBe(true);

    // Proceed directly to Step 4 Action Packet offline
    fireEvent.click(screen.getByRole('button', { name: /Make my response packet/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Your response letter/i })).toBeTruthy();
    });
    // Figure check: every figure in the letter traces back to the documents
    expect(document.querySelector('.figure-check.ok')?.textContent).toMatch(/Figure check passed/);

    const letterSheet = document.querySelector('.print-letter-sheet')!;
    expect(letterSheet.textContent).toContain('Maria L. Alvarez');
    expect(letterSheet.textContent).toContain('3307-118-2290');
    expect(letterSheet.textContent).toMatch(/I believe I am exempt from the community engagement requirement because I am a parent or caregiver/);

    // Toggle to anonymized copy
    fireEvent.click(screen.getByRole('button', { name: /Show placeholder version/i }));
    expect(letterSheet.textContent).not.toContain('Maria L. Alvarez');

    // Toggle back, Copy & Print
    fireEvent.click(screen.getByRole('button', { name: /Show my details/i }));
    fireEvent.click(screen.getByRole('button', { name: /Copy text/i }));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
    });
    fireEvent.click(screen.getByRole('button', { name: /Print \/ save as PDF/i }));
    expect(window.print).toHaveBeenCalled();

    // The person can edit the letter; the check re-runs on their words and catches an unverifiable reference
    fireEvent.click(screen.getByRole('button', { name: /Edit letter/i }));
    const editor = screen.getByLabelText(/Your letter — edit anything/i) as HTMLTextAreaElement;
    expect(editor.value).toContain('Maria L. Alvarez');
    fireEvent.change(editor, { target: { value: `${editor.value}\nPlease call me back at 1-800-555-0123 under 42 C.F.R. § 435.916.` } });
    const warn = document.querySelector('.figure-check.warn')!;
    expect(warn.textContent).toMatch(/1-800-555-0123 \(phone number\)/);
    expect(warn.textContent).toMatch(/legal citation/);
    expect(document.querySelector('.print-letter-sheet')!.textContent).toContain('1-800-555-0123');
    fireEvent.click(screen.getByRole('button', { name: /Discard my edits/i }));
    expect(document.querySelector('.figure-check.ok')).toBeTruthy();
  });

  it('completes Sample 2 (3-Day Housing Notice & Lease Fee) with zero PII leaks and late-fee discrepancy', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Open ShieldDocket Workspace/i })[0]);
    await waitFor(() => {
      expect(screen.getByDisplayValue(/Ohio Medicaid Verification/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /3-day eviction notice/i }));
    await waitFor(() => {
      expect(screen.getByDisplayValue(/3-Day Notice & Lease Fee Review/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Check my documents/i }));
    await waitFor(() => {
      expect(screen.getByText(/Lease Late-Fee Ratio Check/i)).toBeTruthy();
    });

    expect(screen.getAllByText(/23\.91%/i).length).toBeGreaterThanOrEqual(1);
    const clearedPane = document.querySelector('.diff-box.cloud-cleared')!;
    expect(clearedPane.textContent).not.toContain('Jordan M. Reyes');
    expect(clearedPane.textContent).not.toContain('Reyes');
    expect(clearedPane.textContent).not.toContain('jordan.reyes@example.org');
    expect(clearedPane.textContent).not.toContain('2145 Brookside Ln');
    expect(clearedPane.textContent).not.toContain('(216) 555-0184');
  });

  it('completes Sample 3 (Warehouse Overtime Audit) with zero PII leaks and $76.50 shortfall check', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /Open ShieldDocket Workspace/i })[0]);
    await waitFor(() => {
      expect(screen.getByDisplayValue(/Ohio Medicaid Verification/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Overtime pay stub/i }));
    await waitFor(() => {
      expect(screen.getByDisplayValue(/Warehouse Overtime & Paystub Audit/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Check my documents/i }));
    await waitFor(() => {
      expect(screen.getByText(/Overtime Rate & Earnings Check/i)).toBeTruthy();
    });

    expect(screen.getAllByText(/76\.50/i).length).toBeGreaterThanOrEqual(1);
    const clearedPane = document.querySelector('.diff-box.cloud-cleared')!;
    expect(clearedPane.textContent).not.toContain('Devon K. Brooks');
    expect(clearedPane.textContent).not.toContain('Brooks');
    expect(clearedPane.textContent).not.toContain('123-45-6789');
    expect(clearedPane.textContent).not.toContain('071000013');
    expect(clearedPane.textContent).not.toContain('742 W Fulton St');
    expect(clearedPane.textContent).not.toContain('MIDWEST LOGISTICS');
    expect(clearedPane.textContent).toContain('[ORG_1]');

    fireEvent.click(screen.getByRole('button', { name: /Make my response packet/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Your response letter/i })).toBeTruthy();
    });
    const wageLetter = document.querySelector('.print-letter-sheet')!;
    expect(wageLetter.textContent).toContain('Payroll Department');
    expect(wageLetter.textContent).toContain('MIDWEST LOGISTICS & FULFILLMENT INC.');
    expect(wageLetter.textContent).toContain('a difference of $76.50');
    expect(wageLetter.textContent).not.toContain('[ORG_1]');
  });
});
