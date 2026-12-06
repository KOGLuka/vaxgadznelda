import React, { useEffect } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  message,
  confirmLabel = 'წაშლა',
  cancelLabel = 'გაუქმება',
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1050] flex items-center justify-center p-4"
      style={{ background: 'rgba(10, 12, 16, 0.72)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="dl-modal-panel w-full max-w-md overflow-hidden">
        <div className="dl-modal-header flex items-start justify-between gap-3 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
              style={{
                background: danger ? 'var(--bad-bg)' : 'var(--subj-soft)',
                color: danger ? 'var(--bad)' : 'var(--subj-text)',
              }}
            >
              <AlertTriangle size={18} />
            </div>
            <h3 id="confirm-modal-title" className="m-0 text-base font-bold">
              {title}
            </h3>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="ep-btn !p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center"
            aria-label="დახურვა"
          >
            <X size={15} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="m-0 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            {message}
          </p>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="ep-btn !py-2 !px-4 text-xs font-semibold"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className={`ep-btn ep-oct-btn !py-2 !px-4 text-xs font-bold inline-flex items-center gap-1.5 ${
                danger ? 'danger-btn' : 'primary'
              }`}
            >
              {danger && <Trash2 size={13} />}
              <span>{busy ? 'იშლება...' : confirmLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
