import React, { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  Clock,
  Loader2,
  Ruler,
  Trash2,
  X,
} from 'lucide-react';
import {
  MEASUREMENT_FIELD_META,
  POLA_SLOT_DEFS,
  applyTalentUpdate,
  formatMeasurementDisplay,
  rejectTalentUpdate,
} from '../../services/talentUpdatesService';
import { toBrazilianTitleCase } from '../../utils/textFormatters';

function formatSubmissionDate(item) {
  const iso = item?.createdAtIso;
  if (!iso) return 'Recente';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recente';
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getTalentOptionLabel(talent) {
  const rawName =
    talent?.artisticName || talent?.stageName || talent?.fullName || '';
  return toBrazilianTitleCase(rawName) || 'Sem nome';
}

export default function PendingUpdatesModal({
  isOpen,
  onClose,
  updates = [],
  focusTalentId = null,
  onClearFocus,
  talents = [],
  onApplied,
  onRejected,
}) {
  const [selectedTalentMap, setSelectedTalentMap] = useState({});
  const [busyId, setBusyId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const sortedTalents = useMemo(() => {
    return [...talents].sort((a, b) =>
      getTalentOptionLabel(a).localeCompare(getTalentOptionLabel(b), 'pt-BR')
    );
  }, [talents]);

  const focusedUpdates = useMemo(() => {
    if (!focusTalentId) return updates;
    const matched = updates.filter(
      (item) => String(item?.talentId || '') === String(focusTalentId)
    );
    return matched.length > 0 ? matched : updates;
  }, [updates, focusTalentId]);

  const isFilteredByFocus =
    Boolean(focusTalentId) &&
    focusedUpdates.length > 0 &&
    focusedUpdates.length < updates.length;

  if (!isOpen) return null;

  const resolveTargetTalent = (updateItem) => {
    const manualId = selectedTalentMap[updateItem.id];
    const targetId = manualId || updateItem.talentId || '';
    if (!targetId) return null;
    return talents.find((t) => t.id === targetId) || null;
  };

  const handleApply = async (updateItem) => {
    const targetTalent = resolveTargetTalent(updateItem);
    if (!targetTalent) {
      setErrorMessage(
        'Selecione o talento correspondente antes de aplicar a atualização.'
      );
      return;
    }

    setBusyId(updateItem.id);
    setErrorMessage('');
    try {
      await applyTalentUpdate({ updateItem, targetTalent });
      onApplied?.({
        updateItem,
        targetTalent,
      });
    } catch (err) {
      console.error('Erro ao aplicar atualização semanal:', err);
      setErrorMessage(
        err?.message || 'Não foi possível aplicar esta atualização.'
      );
    } finally {
      setBusyId('');
    }
  };

  const handleReject = async (updateItem) => {
    setBusyId(updateItem.id);
    setErrorMessage('');
    try {
      await rejectTalentUpdate(updateItem.id);
      onRejected?.(updateItem);
    } catch (err) {
      console.error('Erro ao descartar atualização:', err);
      setErrorMessage(
        err?.message || 'Não foi possível descartar esta atualização.'
      );
    } finally {
      setBusyId('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-content-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pending-updates-title"
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#27272A] flex items-start justify-between gap-4">
          <div className="border-l-2 border-[#FAFAFA] pl-3.5">
            <div className="flex items-center gap-2.5">
              <h2
                id="pending-updates-title"
                className="font-serif text-xl sm:text-2xl font-medium text-[#F4F4F5] tracking-tight"
              >
                Atualizações de Polas &amp; Medidas
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[11px] font-medium tabular-nums">
                {updates.length}{' '}
                {updates.length === 1 ? 'pendente' : 'pendentes'}
              </span>
            </div>
            <p className="text-xs text-[#A1A1AA] mt-1">
              Revise medidas e polas enviadas pelas modelos, vincule ao perfil
              quando necessário e aplique em 1 clique.
            </p>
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
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {isFilteredByFocus && (
            <div
              data-pending-banner="true"
              className="bg-amber-500/10 border border-amber-500/35 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <span
                data-pending-banner-title="true"
                className="text-amber-300 font-medium"
              >
                Exibindo apenas pendências do talento selecionado (
                {focusedUpdates.length} de {updates.length}).
              </span>
              {onClearFocus && (
                <button
                  type="button"
                  data-pending-btn="inactive"
                  onClick={onClearFocus}
                  className="px-2.5 py-1 rounded-lg bg-[#141417] border border-amber-500/40 text-amber-200 hover:bg-amber-500/20 text-[11px] font-medium cursor-pointer transition-colors"
                >
                  Ver todas ({updates.length})
                </button>
              )}
            </div>
          )}

          {errorMessage && (
            <div className="bg-[#09090B] border border-red-500/30 rounded-xl px-4 py-3 text-xs text-red-400">
              {errorMessage}
            </div>
          )}

          {focusedUpdates.length === 0 ? (
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-10 text-center space-y-2">
              <Check className="w-6 h-6 text-emerald-400 mx-auto" />
              <p className="text-sm font-medium text-[#F4F4F5]">
                Nenhuma atualização pendente
              </p>
              <p className="text-xs text-[#A1A1AA]">
                Todas as submissões recentes já foram revisadas.
              </p>
            </div>
          ) : (
            focusedUpdates.map((item) => {
              const targetTalent = resolveTargetTalent(item);
              const measurementEntries = Object.entries(
                item.measurements || {}
              ).filter(([, v]) => Boolean(v));
              const polasList = Array.isArray(item.polas)
                ? item.polas.filter(Boolean)
                : [];
              const isBusy = busyId === item.id;

              return (
                <article
                  key={item.id}
                  className="bg-[#09090B] border border-[#27272A] rounded-xl p-5 space-y-4"
                >
                  {/* Topo do Card */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#27272A]">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F4F4F5] truncate">
                          {toBrazilianTitleCase(item.talentName) ||
                            (targetTalent
                              ? getTalentOptionLabel(targetTalent)
                              : 'Talento não identificado')}
                        </h3>
                        {!targetTalent && (
                          <span
                            data-pending-pill="true"
                            className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-[10px] font-semibold text-amber-300"
                          >
                            Aguardando vínculo
                          </span>
                        )}
                        {item.instagram && (
                          <span className="text-xs text-[#A1A1AA]">
                            {item.instagram}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#A1A1AA]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatSubmissionDate(item)}
                        </span>
                        <span>•</span>
                        <span>{item.unit || 'ÉVORA MODELS'}</span>
                      </div>
                    </div>

                    {/* Vínculo com o talento do Firestore */}
                    <div className="sm:w-64 shrink-0">
                      {item.talentId && targetTalent ? (
                        <div className="px-3 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] text-xs text-[#F4F4F5] flex items-center justify-between gap-2">
                          <span className="text-[#A1A1AA]">Perfil:</span>
                          <span className="font-medium truncate">
                            {getTalentOptionLabel(targetTalent)}
                          </span>
                        </div>
                      ) : (
                        <div className="relative">
                          <select
                            value={selectedTalentMap[item.id] || ''}
                            onChange={(e) =>
                              setSelectedTalentMap((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            aria-label="Vincular talento para aplicar"
                            className="w-full h-9 px-3 pr-8 bg-[#141417] border border-[#27272A] focus:border-zinc-500 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
                          >
                            <option value="">Selecionar talento...</option>
                            {sortedTalents.map((t) => (
                              <option key={t.id} value={t.id}>
                                {getTalentOptionLabel(t)}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Medidas enviadas */}
                  {measurementEntries.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                        <Ruler className="w-3.5 h-3.5" />
                        <span>Novas Medidas ({measurementEntries.length})</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {measurementEntries.map(([field, val]) => (
                          <span
                            key={field}
                            className="px-2.5 py-1 rounded-lg bg-[#141417] border border-[#27272A] text-xs text-[#A1A1AA]"
                          >
                            {MEASUREMENT_FIELD_META[field]?.label || field}:{' '}
                            <strong className="font-semibold text-[#F4F4F5]">
                              {formatMeasurementDisplay(field, val)}
                            </strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Polas enviadas (com rótulo de ângulo quando disponível) */}
                  {polasList.length > 0 && (() => {
                    const slotThumbs =
                      item.polaSlots && typeof item.polaSlots === 'object'
                        ? POLA_SLOT_DEFS.map((def) => ({
                            key: def.key,
                            label: def.label,
                            url: item.polaSlots[def.key],
                          })).filter((entry) => Boolean(entry.url))
                        : polasList.map((url, idx) => ({
                            key: `${url}-${idx}`,
                            label: `Pola #${idx + 1}`,
                            url,
                          }));

                    return (
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                          <Camera className="w-3.5 h-3.5" />
                          <span>Polas Recebidas ({slotThumbs.length})</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {slotThumbs.map((thumb) => (
                            <a
                              key={thumb.key}
                              href={thumb.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group relative aspect-[3/4] rounded-lg overflow-hidden bg-[#141417] border border-[#27272A] hover:border-zinc-400 transition-colors"
                            >
                              <img
                                src={thumb.url}
                                alt={thumb.label}
                                className="w-full h-full object-cover object-top"
                                loading="lazy"
                              />
                              <span className="photo-overlay-badge absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-medium text-white">
                                {thumb.label}
                              </span>
                            </a>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Observações */}
                  {item.notes && (
                    <div className="px-3.5 py-2.5 rounded-lg bg-[#141417] border border-[#27272A] text-xs text-[#A1A1AA]">
                      <span className="font-medium text-[#F4F4F5]">
                        Observações:
                      </span>{' '}
                      {item.notes}
                    </div>
                  )}

                  {/* Ações */}
                  <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleReject(item)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-transparent hover:bg-red-500/10 border border-[#27272A] hover:border-red-500/30 text-xs font-medium text-[#A1A1AA] hover:text-red-400 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Descartar</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || !targetTalent}
                      onClick={() => handleApply(item)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-50 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      )}
                      <span>
                        {isBusy ? 'Aplicando...' : 'Aplicar atualização'}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#141417] border-t border-[#27272A] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
