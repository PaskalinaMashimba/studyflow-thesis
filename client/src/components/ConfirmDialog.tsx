import { useEffect, useId, useRef } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Native <dialog> modal following Modern Web Guidance:
 * - No redundant role="dialog" or aria-modal
 * - aria-labelledby references level-1 modal heading
 * - autofocus placed on safe Cancel action for destructive confirmations
 * - returnValue read and cleared on close
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      const value = dialog.returnValue;
      dialog.returnValue = '';
      if (value === 'confirm') {
        onConfirm();
      } else {
        onCancel();
      }
    };

    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onConfirm, onCancel]);

  return (
    <dialog ref={dialogRef} className="sf-dialog" aria-labelledby={titleId}>
      <h1 id={titleId} className="sf-dialog-title">
        {title}
      </h1>
      <p style={{ margin: '0.4rem 0 0', color: 'var(--text-muted)' }}>{description}</p>
      <form method="dialog" className="sf-dialog-actions">
        <button type="submit" value="cancel" className="btn btn-secondary" autoFocus={destructive}>
          {cancelLabel}
        </button>
        <button
          type="submit"
          value="confirm"
          className={`btn ${destructive ? 'btn-danger' : 'btn-primary'}`}
          autoFocus={!destructive}
        >
          {confirmLabel}
        </button>
      </form>
    </dialog>
  );
}
