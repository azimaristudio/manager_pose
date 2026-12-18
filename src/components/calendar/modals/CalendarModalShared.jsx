import React from 'react';
import {
  X,
  Check,
  Loader2,
  AlertTriangle,
  ChevronDown,
  Plus,
  Trash2,
} from 'lucide-react';
import { stripEmojis } from '../../../utils/fichaValidation';

export const MODAL_LABEL_CLASS = 'block text-[11px] font-medium text-zinc-200';
export const MODAL_INPUT_CLASS =
  'w-full h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors';
export const MODAL_SELECT_CLASS =
  'w-full h-10 px-3 pr-8 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer transition-colors';
export const MODAL_DATE_INPUT_CLASS =
  'block w-full min-w-0 max-w-full box-border appearance-none h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] outline-none transition-colors';
export const MODAL_TEXTAREA_CLASS =
  'w-full p-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none resize-y transition-colors';
export const MODAL_SECTION_TITLE_CLASS =
  'text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA] border-b border-[#27272A] pb-1.5';

export function CalendarModalShell({
  isOpen,
  onClose,
  title,
  subtitle = 'Novo',
  dotColor = 'bg-zinc-400',
  maxWidth = 'max-w-lg',
  errorMsg = '',
  busy = false,
  onSubmit,
  submitLabel = 'Salvar',
  extraFooterAction = null,
  children,
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-content-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`bg-[#141417] w-full ${maxWidth} rounded-2xl shadow-2xl border border-[#27272A] overflow-hidden max-h-[90vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#27272A] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`} />
            <h2 className="font-serif text-xl font-medium text-[#F4F4F5] truncate">
              {title}
              {subtitle ? (
                <span className="font-sans text-xs font-normal text-[#A1A1AA] ml-2">
                  / {subtitle}
                </span>
              ) : null}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex-1 overflow-y-auto flex flex-col">
          <div className="p-5 space-y-4 text-xs flex-1 overflow-y-auto">
            {errorMsg && (
              <div className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {children}
          </div>

          <div className="px-5 py-4 border-t border-[#27272A] flex flex-wrap items-center justify-end gap-2.5 shrink-0 bg-[#141417]">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="px-3.5 py-2 rounded-lg border border-[#27272A] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            {extraFooterAction}
            <button
              type="submit"
              disabled={busy}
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
        </form>
      </div>
    </div>
  );
}

export function TalentSelectField({
  talentOptions = [],
  talentId = '',
  talentName = '',
  onChange,
  required = false,
  label = 'Talento',
}) {
  return (
    <div className="space-y-1">
      <label className={MODAL_LABEL_CLASS}>
        {label}
        {required ? ' *' : ''}
      </label>
      {talentOptions.length > 0 ? (
        <div className="relative">
          <select
            value={talentId}
            onChange={(e) => {
              const selectedId = e.target.value;
              const found = talentOptions.find((t) => t.id === selectedId);
              onChange({
                talentId: selectedId,
                talentName: found ? found.name : '',
              });
            }}
            className={MODAL_SELECT_CLASS}
          >
            <option value="">Selecione um talento</option>
            {talentOptions.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      ) : (
        <input
          type="text"
          value={talentName}
          onChange={(e) =>
            onChange({
              talentId: '',
              talentName: stripEmojis(e.target.value),
            })
          }
          placeholder="Nome do talento"
          className={MODAL_INPUT_CLASS}
        />
      )}
    </div>
  );
}

export function MultiDateRowsField({
  rows = [],
  onChangeRow,
  onAddRow,
  onRemoveRow,
  hideTime = false,
  label = 'Data(s)',
  required = false,
}) {
  return (
    <div className="space-y-2">
      <label className={MODAL_LABEL_CLASS}>
        {label}
        {required ? ' *' : ''}
      </label>
      <div className="space-y-2">
        {rows.map((row, idx) => (
          <div
            key={idx}
            className="grid grid-cols-12 items-center gap-2 bg-[#09090B]/50 border border-[#27272A] rounded-xl p-2"
          >
            <div
              className={`${
                hideTime ? 'col-span-10 sm:col-span-11' : 'col-span-12 sm:col-span-5'
              } min-w-0 w-full overflow-hidden`}
            >
              <input
                type="date"
                value={row.dateIso || ''}
                onChange={(e) => onChangeRow(idx, 'dateIso', e.target.value)}
                className={MODAL_DATE_INPUT_CLASS}
              />
            </div>

            {!hideTime && (
              <>
                <div className="col-span-5 sm:col-span-3 min-w-0 w-full overflow-hidden">
                  <input
                    type="time"
                    value={row.startTime || ''}
                    onChange={(e) =>
                      onChangeRow(idx, 'startTime', e.target.value)
                    }
                    className={MODAL_DATE_INPUT_CLASS}
                  />
                </div>
                <div className="col-span-5 sm:col-span-3 min-w-0 w-full overflow-hidden">
                  <input
                    type="time"
                    value={row.endTime || ''}
                    onChange={(e) => onChangeRow(idx, 'endTime', e.target.value)}
                    className={MODAL_DATE_INPUT_CLASS}
                  />
                </div>
              </>
            )}

            <div
              className={`${
                hideTime ? 'col-span-2 sm:col-span-1' : 'col-span-2 sm:col-span-1'
              } flex justify-end`}
            >
              {rows.length > 1 && (
                <button
                  type="button"
                  onClick={() => onRemoveRow(idx)}
                  title="Remover data"
                  className="p-2 rounded-lg text-[#A1A1AA] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onAddRow}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#27272A]/60 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Adicionar data</span>
      </button>
    </div>
  );
}
