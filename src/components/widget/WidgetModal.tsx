'use client';

import { useEffect } from 'react';
import { X } from 'lucide-react';

interface WidgetModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Compact modal overlay sized for the Retion PC 395 x 300 iframe viewport
 * so secondary workflows stay on one route without an internal router.
 */
export function WidgetModal({
  open,
  title,
  onClose,
  children,
}: WidgetModalProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) {
        return;
      }
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="widget-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-1.5"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="widget-modal-panel flex max-h-[calc(100vh-12px)] w-full max-w-[383px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-slate-50 px-2.5 py-1.5">
          <h2 className="truncate text-xs font-semibold text-slate-800">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="widget-pressable rounded-md p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2.5">{children}</div>
      </div>
    </div>
  );
}
