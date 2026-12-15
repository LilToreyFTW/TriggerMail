import React from 'react';
import { Copy, X } from 'lucide-react';
import type { ToastItem } from '../types';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  onCopyOtp: (otp: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({
  toasts,
  onDismiss,
  onCopyOtp,
}) => {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack">
      {toasts.map((t) => {
        const borderColor =
          t.type === 'success'
            ? 'rgba(16, 185, 129, 0.55)'
            : t.type === 'warning'
              ? 'rgba(245, 158, 11, 0.55)'
              : t.type === 'error'
                ? 'rgba(244, 63, 94, 0.55)'
                : 'rgba(56, 189, 248, 0.5)';

        return (
          <div key={t.id} className="toast-card" style={{ borderColor }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <strong style={{ fontSize: 13 }}>{t.title}</strong>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: 2 }}
                onClick={() => onDismiss(t.id)}
              >
                <X size={14} />
              </button>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {t.message}
            </div>
            {t.otp && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                <span className="otp-pill">{t.otp}</span>
                <button
                  type="button"
                  className="btn btn-emerald btn-sm"
                  onClick={() => onCopyOtp(t.otp!)}
                >
                  <Copy size={12} /> Copy Code
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
