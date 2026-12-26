import React from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Maximize2,
  Minimize2,
  Package,
} from 'lucide-react';
import { Skeleton } from '../ui/Skeleton';
import SmartImage from '../ui/SmartImage';
import { formatTitleCase, getTalentInitials } from '../talents/TalentCard';
import { formatPackageTypesLabel } from '../../services/packagesService';

function toDateSafe(value) {
  if (!value) return null;
  if (typeof value?.toDate === 'function') {
    const d = value.toDate();
    return Number.isNaN(d?.getTime?.()) ? null : d;
  }
  if (typeof value === 'object' && typeof value.seconds === 'number') {
    const d = new Date(value.seconds * 1000);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatDatePtBr(value) {
  const d = toDateSafe(value);
  if (!d) return '—';
  return d.toLocaleDateString('pt-BR');
}

export default function DashboardPendingWidget({
  isLoading = false,
  pendingPackageReviews = [],
  pendingUpdates = [],
  standbyList = [],
  onEvaluatePackage,
  onNavigate,
  density = 'compact',
  isExpanded = false,
  onToggleExpand,
  isEditMode = false,
}) {
  const totalPending =
    pendingUpdates.length + standbyList.length + pendingPackageReviews.length;
  const hasAnyPendingInbox = totalPending > 0;

  const cap = isExpanded ? Infinity : density === 'tall' ? 4 : 2;
  const visiblePackages = pendingPackageReviews.slice(0, cap);
  const visiblePolas = pendingUpdates.slice(0, cap);
  const visibleStandby = standbyList.slice(0, cap);

  const hiddenCount =
    Math.max(0, pendingPackageReviews.length - visiblePackages.length) +
    Math.max(0, pendingUpdates.length - visiblePolas.length) +
    Math.max(0, standbyList.length - visibleStandby.length);

  const isCompact = !isExpanded && density === 'compact';

  return (
    <div
      className={`h-full flex flex-col bg-[#141417] border border-[#27272A] rounded-2xl ${
        isCompact ? 'p-4 sm:p-5 space-y-3.5' : 'p-5 sm:p-6 space-y-5'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#27272A]">
        <button
          type="button"
          onClick={() => onNavigate?.('/talentos')}
          className="text-left group cursor-pointer min-w-0 flex-1"
        >
          <h2 className="font-serif text-lg font-medium text-[#FAFAFA] leading-snug group-hover:underline decoration-zinc-500 underline-offset-4">
            Pendências &amp; Avaliações
          </h2>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            Atualizações semanais e novos cadastros aguardando revisão
          </p>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {!isLoading && hasAnyPendingInbox && (
            <span className="px-2.5 py-1 rounded-full bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5] tabular-nums">
              {totalPending} pendente{totalPending === 1 ? '' : 's'}
            </span>
          )}

          {!isEditMode && typeof onToggleExpand === 'function' && (
            <button
              type="button"
              data-dashboard-expand-btn="true"
              onClick={(e) => {
                e.stopPropagation();
                onToggleExpand();
              }}
              aria-expanded={isExpanded}
              title={isExpanded ? 'Recolher módulo' : 'Expandir módulo'}
              className="dashboard-touch-expand-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              {isExpanded ? (
                <>
                  <Minimize2 className="w-3 h-3" />
                  <span className="hidden sm:inline">Recolher</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3 h-3" />
                  <span className="hidden sm:inline">Expandir</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-[#09090B] border border-[#27272A] rounded-xl p-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-36" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <Skeleton className="h-7 w-16 rounded-lg" />
            </div>
          ))}
        </div>
      ) : !hasAnyPendingInbox ? (
        <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-6 text-center space-y-2">
          <div className="w-10 h-10 rounded-xl bg-[#141417] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-[#F4F4F5]">
            Tudo em dia — nenhuma pendência no momento
          </p>
          <p className="text-xs text-[#71717A]">
            Novas fichas online e envios de Polas aparecerão aqui em tempo real.
          </p>
        </div>
      ) : (
        <div className={isCompact ? 'space-y-3.5' : 'space-y-5'}>
          {visiblePackages.length > 0 && (
            <div className="space-y-2 pb-2 border-b border-[#27272A]">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] flex items-center gap-2">
                  <Package className="w-3.5 h-3.5 text-sky-400" />
                  <span>Avaliação de Pacotes</span>
                </h3>
                <span className="text-[11px] text-[#71717A] tabular-nums">
                  {pendingPackageReviews.length}
                </span>
              </div>

              <div className="space-y-2">
                {visiblePackages.map((pkg) => {
                  const totalCount = Array.isArray(pkg.talents)
                    ? pkg.talents.length
                    : 0;
                  const selectedCount = Array.isArray(
                    pkg.clientSelection?.selectedTalentIds
                  )
                    ? pkg.clientSelection.selectedTalentIds.length
                    : 0;
                  const submittedCompany =
                    pkg.clientSelection?.clientCompanyName ||
                    pkg.clientSelection?.clientContactName ||
                    '';

                  return (
                    <div
                      key={pkg.token || pkg.id}
                      className="bg-[#09090B] border border-sky-500/30 hover:border-sky-400/60 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#F4F4F5] truncate">
                            {pkg.clientName} — {pkg.title}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] font-semibold text-[#A1A1AA]">
                            {formatPackageTypesLabel(pkg)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#71717A]">
                          <span className="text-sky-300 font-medium">
                            {selectedCount} de {totalCount} talentos
                            selecionados
                          </span>
                          {submittedCompany && (
                            <span>• Enviado por {submittedCompany}</span>
                          )}
                          {pkg.clientSelection?.submittedAt && (
                            <span>
                              •{' '}
                              {formatDatePtBr(pkg.clientSelection.submittedAt)}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onEvaluatePackage?.(pkg)}
                        className="px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer shrink-0"
                      >
                        Revisar seleção
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(visiblePolas.length > 0 || isExpanded) && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] flex items-center gap-2">
                  <Camera className="w-3.5 h-3.5 text-amber-400" />
                  <span>Atualizações de Polas &amp; Medidas Pendentes</span>
                </h3>
                <span className="text-[11px] text-[#71717A] tabular-nums">
                  {pendingUpdates.length}
                </span>
              </div>

              {visiblePolas.length > 0 ? (
                <div className="space-y-2">
                  {visiblePolas.map((item) => (
                    <div
                      key={item.id}
                      className="bg-[#09090B] border border-[#27272A] hover:border-zinc-600 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#F4F4F5] truncate">
                            {formatTitleCase(item.talentName)}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-medium text-amber-400">
                            Pendente
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#71717A]">
                          <span>
                            Enviado em{' '}
                            {formatDatePtBr(
                              item.createdAt || item.createdAtIso
                            )}
                          </span>
                          {item.photosCount > 0 && (
                            <span>
                              • {item.photosCount}{' '}
                              {item.photosCount === 1 ? 'foto' : 'fotos'}
                            </span>
                          )}
                          {item.measCount > 0 && (
                            <span>
                              • {item.measCount}{' '}
                              {item.measCount === 1 ? 'medida' : 'medidas'}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onNavigate?.(
                            item.talentId
                              ? `/talentos?talent=${encodeURIComponent(
                                  String(item.talentId)
                                )}`
                              : '/talentos'
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer shrink-0"
                      >
                        Revisar
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5 text-xs text-[#71717A]">
                  Nenhuma atualização de Polas pendente no momento.
                </div>
              )}
            </div>
          )}

          {(visibleStandby.length > 0 || isExpanded) && (
            <div
              className={`space-y-2 ${
                visiblePackages.length > 0 || visiblePolas.length > 0 || isExpanded
                  ? 'pt-2 border-t border-[#27272A]'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#F4F4F5]" />
                  <span>Novos Cadastros (Stand by / Ficha Online)</span>
                </h3>
                <span className="text-[11px] text-[#71717A] tabular-nums">
                  {standbyList.length}
                </span>
              </div>

              {visibleStandby.length > 0 ? (
                <div className="space-y-2">
                  {visibleStandby.map((talent) => (
                    <div
                      key={talent.id}
                      className="bg-[#09090B] border border-[#27272A] hover:border-zinc-600 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {talent.photoUrl ? (
                          <SmartImage
                            src={talent.photoUrl}
                            alt={talent.stageName}
                            wrapperClassName="w-9 h-9 rounded-full border border-[#27272A] shrink-0"
                            className="w-full h-full object-cover object-top"
                            fallbackIcon="user"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[#141417] border border-[#27272A] flex items-center justify-center text-xs font-semibold text-[#F4F4F5] shrink-0">
                            {getTalentInitials(talent)}
                          </div>
                        )}

                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-[#F4F4F5] truncate">
                              {formatTitleCase(talent.stageName)}
                            </span>
                            {talent.source === 'ficha_online' && (
                              <span className="px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] text-[#A1A1AA]">
                                Ficha Online
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#71717A] truncate">
                            {talent.code ? `${talent.code} • ` : ''}
                            Recebido em{' '}
                            {formatDatePtBr(
                              talent.createdAt || talent.createdAtIso
                            )}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onNavigate?.(
                            talent.id
                              ? `/talentos?talent=${encodeURIComponent(
                                  String(talent.id)
                                )}`
                              : '/talentos?status=Stand%20by'
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#141417] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer shrink-0"
                      >
                        Avaliar
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5 text-xs text-[#71717A]">
                  Nenhum talento em Stand by aguardando avaliação.
                </div>
              )}
            </div>
          )}

          {!isExpanded && hiddenCount > 0 && typeof onNavigate === 'function' && (
            <button
              type="button"
              onClick={() => onNavigate('/talentos')}
              className="w-full pt-1 text-center text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
            >
              Ver todas as pendências em Talentos (+{hiddenCount}) →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
