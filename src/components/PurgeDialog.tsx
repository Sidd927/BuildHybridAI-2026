import { useEffect, useRef } from 'react';

interface PurgeDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirmPurge: () => void;
}

export function PurgeDialog({ open, onClose, onConfirmPurge }: PurgeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleClose() {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const action = dialog.returnValue;
    dialog.returnValue = '';
    if (action === 'purge') {
      onConfirmPurge();
    }
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="purge-dialog-title"
      onClose={handleClose}
    >
      <p className="stage-eyebrow" style={{ color: 'var(--danger-ink)' }}>
        Cannot be undone
      </p>
      <h2 id="purge-dialog-title" className="panel-title">
        Erase everything ShieldDocket stored?
      </h2>
      <p className="stage-lead" style={{ marginBottom: '1.25rem' }}>
        This permanently deletes every case, document, and hidden-detail map stored in this browser. Any share
        links you created are deleted from the cloud too (or queued for deletion if you&apos;re offline). Use this
        before leaving a shared or library computer.
      </p>
      <form
        method="dialog"
        style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}
      >
        <button type="submit" value="cancel" className="btn" autoFocus>
          Keep my cases
        </button>
        <button type="submit" value="purge" className="btn btn-danger">
          Erase everything
        </button>
      </form>
    </dialog>
  );
}
