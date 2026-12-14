import React from 'react';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';
import { formatTitleCase } from './TalentCard';

export default function ConfirmDeleteModal({
  isOpen = false,
  targets = [],
  isDeleting = false,
  error = '',
  onCancel,
  onConfirm,
}) {
  if (!isOpen || !Array.isArray(targets) || targets.length === 0) return null;

  const isBulk = targets.length > 1;
  const singleTarget = targets[0];
  const displayName = formatTitleCase(
    singleTarget?.stageName || singleTarget?.fullName || 'Talento'
  );

  const title = isBulk
    ? `Excluir ${targets.length} talentos selecionados?`
    : `Excluir ${displayName}?`;

  const description = isBulk
    ? `Os ${targets.length} perfis selecionados serão ocultados do elenco imediatamente e permanecerão em quarentena por 24 horas para revisão ou cancelamento pelo Dashboard antes da exclusão definitiva.`
    : `O perfil de ${displayName} será ocultado do elenco imediatamente e permanecerá em quarentena por 24 horas para revisão ou cancelamento pelo Dashboard antes da exclusão definitiva.`;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-content-fade"
      onClick={() => {
        if (!isDeleting) onCancel?.();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
    >
      <div
        className="w-full max-w-md bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-[#EF4444]" />
            </div>
            <div className="min-w-0">
              <h3
                id="confirm-delete-title"
                className="font-serif text-lg font-medium text-[#F4F4F5] leading-snug break-words"
              >
                {title}
              </h3>
              <p className="mt-1 text-xs text-[#A1A1AA] leading-relaxed">
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
            aria-label="Fechar modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Bulk preview pills when deleting multiple */}
        {isBulk && (
          <div className="px-6 pb-4">
            <div className="p-3 rounded-xl bg-[#09090B] border border-[#27272A] max-h-28 overflow-y-auto flex flex-wrap gap-1.5">
              {targets.map((talent) => (
                <span
                  key={talent.id}
                  className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] bg-[#141417] border border-[#27272A] text-[#F4F4F5]"
                >
                  {formatTitleCase(
                    talent.stageName || talent.fullName || 'Sem nome'
                  )}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Inline error feedback */}
        {error && (
          <div className="px-6 pb-4">
            <div className="px-3.5 py-2.5 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-400">
              {error}
            </div>
          </div>
        )}

        {/* Footer actions */}
        <div className="px-6 py-4 bg-[#09090B]/60 border-t border-[#27272A] flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="px-4 py-2 rounded-lg bg-transparent border border-[#27272A] text-xs font-medium text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors disabled:opacity-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#EF4444] hover:bg-red-600 text-white theme-dark-preserve text-xs font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Excluindo...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Confirmar exclusão</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
