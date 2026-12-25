import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, Loader2, X } from 'lucide-react';
export { ACCOUNTING_CURRENCIES } from '../../../utils/accountingLedger';

export const ACCOUNTING_LABEL_CLASS =
  'block text-[11px] font-medium text-zinc-200 mb-1.5';

export const ACCOUNTING_INPUT_CLASS =
  'w-full h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 focus:ring-2 focus:ring-zinc-400/20 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors';

export const ACCOUNTING_SELECT_CLASS =
  'w-full h-10 px-3 pr-8 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 focus:ring-2 focus:ring-zinc-400/20 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer transition-colors';

export const ACCOUNTING_DATE_INPUT_CLASS =
  'block w-full min-w-0 max-w-full box-border appearance-none h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 focus:ring-2 focus:ring-zinc-400/20 rounded-lg text-base sm:text-xs text-[#F4F4F5] outline-none transition-colors';

export const ACCOUNTING_TEXTAREA_CLASS =
  'w-full p-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 focus:ring-2 focus:ring-zinc-400/20 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none resize-y transition-colors';

/**
 * Standardized modal shell matching Pose Manager's design system:
 * #141417 surface, #27272A border, rounded-2xl, Dark/Light Mode parity,
 * Escape handling, and portal rendering.
 */
export function AccountingModalShell({
  isOpen,
  onClose,
  title,
  subtitle = '',
  maxWidth = 'max-w-lg',
  errorMsg = '',
  busy = false,
  onSubmit,
  cancelLabel = 'Cancelar',
  submitLabel = 'Salvar',
  submitDisabled = false,
  extraFooterLeft = null,
  hideFooter = false,
  children,
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setVisible(false);
      return undefined;
    }
    const raf = requestAnimationFrame(() => setVisible(true));
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !busy) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, busy, onClose]);

  if (!isOpen) return null;

  const content = (
    <div
      className={`fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 transition-opacity duration-200 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      onClick={() => {
        if (!busy) onClose?.();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`bg-[#141417] w-full ${maxWidth} rounded-2xl shadow-2xl border border-[#27272A] overflow-hidden max-h-[90vh] flex flex-col transition-all duration-200 ${
          visible ? 'scale-100 translate-y-0' : 'scale-95 translate-y-2'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#27272A] shrink-0">
          <div className="min-w-0">
            <h2 className="font-serif text-xl font-medium text-[#F4F4F5] truncate">
              {title}
            </h2>
            {subtitle ? (
              <p className="text-[11px] text-[#A1A1AA] mt-0.5 truncate">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => {
              if (!busy) onClose?.();
            }}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit?.(e);
          }}
          className="flex-1 overflow-hidden flex flex-col"
        >
          <div className="p-6 space-y-4 text-xs flex-1 overflow-y-auto">
            {errorMsg ? (
              <div className="px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            ) : null}
            {children}
          </div>

          {!hideFooter && (
            <div className="px-6 py-4 border-t border-[#27272A] flex flex-wrap items-center justify-between gap-2.5 shrink-0 bg-[#141417]">
              <div>{extraFooterLeft}</div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  className="px-4 py-2 rounded-lg border border-[#27272A] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {cancelLabel}
                </button>
                <button
                  type="submit"
                  disabled={busy || submitDisabled}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>{submitLabel}</span>
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
