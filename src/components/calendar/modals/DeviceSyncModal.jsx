import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Smartphone,
  ExternalLink,
  Download,
  Copy,
  Check,
  Info,
  FilterX,
  ChevronDown,
  Calendar,
} from 'lucide-react';
import {
  buildEventsSummaryText,
  buildGoogleCalendarUrl,
  buildIcsCalendar,
  downloadIcsFile,
  normalizeEventForSync,
  sanitizeCalendarText,
} from '../../../utils/calendarDeviceSync';

const GOOGLE_IMPORT_URL =
  'https://calendar.google.com/calendar/u/0/r/settings/import';

async function copyTextSafely(text) {
  const value = String(text || '');
  if (!value) return false;
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function DeviceSyncModal({
  isOpen,
  onClose,
  events = [],
  activeFilters = {},
  hasActiveFilters = false,
  onClearFilters,
  onNotify,
}) {
  const [selectedEventKey, setSelectedEventKey] = useState('');
  const [copiedTarget, setCopiedTarget] = useState('');

  const validEvents = useMemo(() => {
    const safeList = Array.isArray(events) ? events : [];
    const seenBirthdays = new Set();
    const items = [];

    safeList.forEach((rawEv, index) => {
      const normalized = normalizeEventForSync(rawEv);
      if (!normalized) return;

      if (normalized.isBirthday && normalized.birthdayDedupeKey) {
        if (seenBirthdays.has(normalized.birthdayDedupeKey)) return;
        seenBirthdays.add(normalized.birthdayDedupeKey);
      }

      items.push({
        key: `${normalized.uid}-${index}`,
        raw: rawEv,
        normalized,
      });
    });

    return items;
  }, [events]);

  const icsBundle = useMemo(
    () => buildIcsCalendar(validEvents.map((item) => item.raw)),
    [validEvents]
  );

  const summaryText = useMemo(
    () => buildEventsSummaryText(events, activeFilters),
    [events, activeFilters]
  );

  const activeFilterPills = useMemo(() => {
    const pills = [];
    if (activeFilters?.talent) {
      pills.push(`Talento: ${sanitizeCalendarText(activeFilters.talent)}`);
    }
    if (activeFilters?.activity) {
      pills.push(`Atividade: ${sanitizeCalendarText(activeFilters.activity)}`);
    }
    if (activeFilters?.user) {
      pills.push(`Usuário: ${sanitizeCalendarText(activeFilters.user)}`);
    }
    if (activeFilters?.division) {
      pills.push(`Divisão: ${sanitizeCalendarText(activeFilters.division)}`);
    }
    if (activeFilters?.search) {
      pills.push(`Busca: ${sanitizeCalendarText(activeFilters.search)}`);
    }
    return pills;
  }, [activeFilters]);

  useEffect(() => {
    if (validEvents.length === 0) {
      setSelectedEventKey('');
      return;
    }
    const stillExists = validEvents.some((item) => item.key === selectedEventKey);
    if (!stillExists) {
      setSelectedEventKey(validEvents[0].key);
    }
  }, [validEvents, selectedEventKey]);

  useEffect(() => {
    if (!isOpen) {
      setCopiedTarget('');
      return undefined;
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectedEntry =
    validEvents.find((item) => item.key === selectedEventKey) ||
    validEvents[0] ||
    null;

  const handleOpenGoogleEvent = () => {
    if (!selectedEntry) return;
    const url = buildGoogleCalendarUrl(selectedEntry.raw);
    if (!url) {
      onNotify?.('Não foi possível montar o link deste evento.', 'error');
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
    onNotify?.('Evento aberto no Google Calendar em nova aba.');
  };

  const handleDownloadAndOpenGoogleImport = () => {
    if (icsBundle.validCount === 0) return;
    downloadIcsFile(icsBundle.icsContent, 'calendario-evora.ics');
    window.open(GOOGLE_IMPORT_URL, '_blank', 'noopener,noreferrer');
    onNotify?.(
      'Arquivo .ics baixado e página de importação do Google Calendar aberta.'
    );
  };

  const handleDownloadPhoneIcs = () => {
    if (icsBundle.validCount === 0) return;
    downloadIcsFile(icsBundle.icsContent, 'calendario-evora.ics');
    onNotify?.(
      `Arquivo .ics gerado com ${icsBundle.validCount} evento(s) para iPhone / Samsung.`
    );
  };

  const handleCopy = async (target, text, successMessage) => {
    const ok = await copyTextSafely(text);
    if (!ok) {
      onNotify?.('Não foi possível copiar para a área de transferência.', 'error');
      return;
    }
    setCopiedTarget(target);
    onNotify?.(successMessage);
    setTimeout(() => {
      setCopiedTarget((prev) => (prev === target ? '' : prev));
    }, 2200);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-content-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-sync-modal-title"
    >
      <div
        data-calendar-popover="true"
        className="bg-[#141417] w-full max-w-lg rounded-2xl shadow-2xl border border-[#27272A] overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#27272A] shrink-0">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center shrink-0 mt-0.5">
              <Smartphone className="w-4 h-4 text-[#F4F4F5]" />
            </div>
            <div className="min-w-0">
              <h2
                id="device-sync-modal-title"
                className="font-serif text-xl font-medium text-[#F4F4F5] leading-tight"
              >
                Sincronizar com dispositivo
              </h2>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                {validEvents.length === 0
                  ? 'Nenhum evento nos filtros atuais'
                  : `${validEvents.length} ${
                      validEvents.length === 1
                        ? 'evento encontrado'
                        : 'eventos encontrados'
                    } nos filtros atuais`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto text-xs flex-1">
          {/* Active filters summary */}
          {activeFilterPills.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {activeFilterPills.map((pill) => (
                <span
                  key={pill}
                  className="px-2.5 py-1 rounded-full bg-[#09090B] border border-[#27272A] text-[11px] text-[#A1A1AA]"
                >
                  {pill}
                </span>
              ))}
            </div>
          )}

          {/* Option 1: Google Calendar */}
          <div className="rounded-xl bg-[#09090B] border border-[#27272A] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-[#F4F4F5] flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#A1A1AA]" />
                  <span>Google Calendar</span>
                </h3>
                <p className="text-[11px] text-[#A1A1AA]">
                  Abre o evento preenchido em nova aba no fuso America/Recife.
                </p>
              </div>
            </div>

            {validEvents.length === 0 ? (
              <button
                type="button"
                disabled
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#FAFAFA] text-[#09090B] text-xs font-semibold opacity-40 cursor-not-allowed"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir no Google Calendar</span>
              </button>
            ) : validEvents.length === 1 ? (
              <button
                type="button"
                onClick={handleOpenGoogleEvent}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir no Google Calendar</span>
              </button>
            ) : (
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#A1A1AA]">
                    Selecionar evento para abrir no Google Calendar
                  </label>
                  <div className="relative">
                    <select
                      value={selectedEventKey}
                      onChange={(e) => setSelectedEventKey(e.target.value)}
                      className="w-full h-9 px-3 pr-8 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
                    >
                      {validEvents.map((item) => {
                        const { normalized } = item;
                        const label = `${normalized.displayDate} • ${
                          normalized.title
                        }${normalized.isBirthday ? ' (Aniversário anual)' : ''}`;
                        return (
                          <option key={item.key} value={item.key}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={handleOpenGoogleEvent}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Abrir evento no Google Calendar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadAndOpenGoogleImport}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#27272A] bg-transparent hover:bg-[#27272A]/60 text-[#F4F4F5] text-xs font-medium transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    <span>Importar lote (.ics)</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Option 2: Phone Calendar (iPhone / Samsung) */}
          <div className="rounded-xl bg-[#09090B] border border-[#27272A] p-4 space-y-3">
            <div className="space-y-0.5">
              <h3 className="text-sm font-semibold text-[#F4F4F5] flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#A1A1AA]" />
                <span>Calendário do telefone (iPhone / Samsung)</span>
              </h3>
              <p className="text-[11px] text-[#A1A1AA]">
                Gera um arquivo .ics padrão RFC 5545 no fuso America/Recife com
                todos os eventos filtrados.
              </p>
            </div>

            {icsBundle.birthdayCount > 0 && (
              <div className="px-3 py-2 rounded-lg bg-[#141417] border border-[#27272A] text-[11px] text-[#A1A1AA]">
                Inclui {icsBundle.birthdayCount}{' '}
                {icsBundle.birthdayCount === 1
                  ? 'aniversário de talento'
                  : 'aniversários de talentos'}{' '}
                com repetição anual automática.
              </div>
            )}

            <button
              type="button"
              onClick={handleDownloadPhoneIcs}
              disabled={validEvents.length === 0}
              className={`w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                validEvents.length === 0
                  ? 'bg-[#FAFAFA] text-[#09090B] opacity-40 cursor-not-allowed'
                  : 'bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] cursor-pointer'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar arquivo .ics (iPhone / Samsung)</span>
            </button>
          </div>

          {/* Empty Filter Fallback / Copyable .ics & Summary */}
          {validEvents.length === 0 ? (
            <div className="rounded-xl bg-[#09090B] border border-[#27272A] p-4 space-y-3">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#F4F4F5]">
                  Nenhum evento corresponde aos filtros selecionados
                </p>
                <p className="text-[11px] text-[#A1A1AA]">
                  Você pode copiar o resumo dos filtros ativos, copiar o modelo
                  .ics vazio ou limpar os filtros para sincronizar toda a agenda.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      'summary',
                      summaryText,
                      'Resumo dos filtros copiado.'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#27272A] hover:bg-[#27272A]/60 text-[#F4F4F5] text-xs font-medium transition-colors cursor-pointer"
                >
                  {copiedTarget === 'summary' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  )}
                  <span>
                    {copiedTarget === 'summary'
                      ? 'Resumo copiado'
                      : 'Copiar resumo dos filtros'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      'ics',
                      icsBundle.icsContent,
                      'Modelo .ics copiado para a área de transferência.'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#27272A] hover:bg-[#27272A]/60 text-[#F4F4F5] text-xs font-medium transition-colors cursor-pointer"
                >
                  {copiedTarget === 'ics' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  )}
                  <span>
                    {copiedTarget === 'ics'
                      ? 'Modelo .ics copiado'
                      : 'Copiar modelo .ics'}
                  </span>
                </button>

                {hasActiveFilters && typeof onClearFilters === 'function' && (
                  <button
                    type="button"
                    onClick={onClearFilters}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#27272A] hover:bg-[#27272A]/60 text-[#F4F4F5] text-xs font-medium transition-colors cursor-pointer"
                  >
                    <FilterX className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    <span>Limpar filtros</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    'ics',
                    icsBundle.icsContent,
                    'Conteúdo .ics copiado para a área de transferência.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] bg-transparent hover:bg-[#27272A]/60 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
              >
                {copiedTarget === 'ics' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#A1A1AA]" />
                )}
                <span>
                  {copiedTarget === 'ics'
                    ? 'Conteúdo .ics copiado'
                    : 'Copiar conteúdo .ics'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    'summary',
                    summaryText,
                    'Resumo da agenda copiado para a área de transferência.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] bg-transparent hover:bg-[#27272A]/60 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
              >
                {copiedTarget === 'summary' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#A1A1AA]" />
                )}
                <span>
                  {copiedTarget === 'summary'
                    ? 'Resumo copiado'
                    : 'Copiar resumo da agenda'}
                </span>
              </button>
            </div>
          )}

          {/* Browser / OS Behavior Notice */}
          <div className="rounded-xl bg-[#09090B] border border-[#27272A] p-3.5 flex items-start gap-2.5 text-[11px] text-[#A1A1AA] leading-relaxed">
            <Info className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
            <p>
              Por segurança do navegador e do sistema operacional, aplicativos web
              e PWAs não gravam eventos silenciosamente em segundo plano. Ao
              abrir o arquivo <span className="text-[#F4F4F5]">.ics</span>{' '}
              baixado no iPhone (Safari/Arquivos) ou no Samsung/Android, o app de
              calendário padrão será aberto para confirmar e salvar os
              compromissos.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#27272A] flex items-center justify-end shrink-0 bg-[#141417]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#27272A] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
