import React from 'react';
import { Maximize2, Minimize2, Trash2 } from 'lucide-react';
import { Skeleton } from '../ui/Skeleton';
import SmartImage from '../ui/SmartImage';
import {
  STATUS_BADGE_MAP,
  formatTitleCase,
  getTalentInitials,
} from '../talents/TalentCard';
import ActivityActionBadge from './ActivityActionBadge';
import {
  formatActivityDateTime,
  getActivityActionMeta,
  resolveActivityLogTarget,
} from '../../services/auditLogService';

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

export default function DashboardActivityWidget({
  isLoading = false,
  logsLoading = false,
  activityLogs = [],
  recentTalents = [],
  allTalentsById,
  allPackagesByToken,
  onOpenFullLog,
  onReviewTalent,
  onEvaluatePackage,
  onNavigate,
  onShowToast,
  density = 'compact',
  isExpanded = false,
  onToggleExpand,
  isEditMode = false,
  colSpan = 4,
}) {
  const isCompact = !isExpanded && density === 'compact';
  const maxItems = isExpanded ? 16 : density === 'tall' ? 8 : colSpan >= 8 ? 6 : 3;
  const visibleLogs = activityLogs.slice(0, maxItems);
  const hiddenLogsCount = Math.max(0, activityLogs.length - visibleLogs.length);
  const useTwoColumns = colSpan >= 8 && visibleLogs.length > 2;

  return (
    <div
      className={`h-full flex flex-col bg-[#141417] border border-[#27272A] rounded-2xl ${
        isCompact ? 'p-4 sm:p-5 space-y-3' : 'p-5 sm:p-6 space-y-4'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#27272A]">
        <button
          type="button"
          onClick={() => onNavigate?.('/talentos')}
          className="text-left group cursor-pointer min-w-0 flex-1"
        >
          <h2 className="font-serif text-lg font-medium text-[#FAFAFA] leading-snug group-hover:underline decoration-zinc-500 underline-offset-4">
            Últimas Atualizações do Elenco
          </h2>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            Criações, edições e exclusões recentes com autor e horário
          </p>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenFullLog}
            className="text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer shrink-0"
          >
            Ver log completo
          </button>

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

      {isLoading || logsLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-3 py-1.5"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="w-8 h-8 rounded-full shrink-0" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-2.5 w-24" />
                </div>
              </div>
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      ) : visibleLogs.length > 0 ? (
        <div className="space-y-2">
          <div
            className={
              useTwoColumns
                ? 'grid grid-cols-1 md:grid-cols-2 gap-2.5'
                : 'divide-y divide-[#27272A]'
            }
          >
            {visibleLogs.map((log) => {
              const meta = getActivityActionMeta(log.action);
              const target = resolveActivityLogTarget(
                log,
                allTalentsById,
                allPackagesByToken
              );
              const isReviewDeletion = target.mode === 'review_deletion';
              const isReviewPackageDeletion =
                target.mode === 'review_package_deletion';
              const isPurged =
                target.mode === 'purged' || target.mode === 'purged_package';
              const isDeletedLog =
                log.action === 'deleted' ||
                log.action === 'talent_purged' ||
                log.action === 'package_purged' ||
                log.action === 'package_expired' ||
                isReviewDeletion;
              const displayName = formatTitleCase(log.talentName || 'Talento');
              const formattedWhen = formatActivityDateTime(log);
              const badgeLabel =
                (isReviewDeletion || isReviewPackageDeletion) &&
                target.pillLabel
                  ? target.pillLabel
                  : meta.label;
              const canClick =
                isReviewDeletion ||
                isReviewPackageDeletion ||
                target.mode === 'navigate_packages_trash' ||
                target.mode === 'open_package' ||
                isPurged ||
                target.mode === 'open_active' ||
                target.mode === 'navigate';

              const rowInner = (
                <>
                  <div className="flex items-start gap-2.5 min-w-0">
                    {isDeletedLog ? (
                      <div className="w-8 h-8 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0 mt-0.5">
                        <Trash2 className="w-3.5 h-3.5" />
                      </div>
                    ) : log.talentPhoto ? (
                      <SmartImage
                        src={log.talentPhoto}
                        alt={displayName}
                        wrapperClassName="w-8 h-8 rounded-full border border-[#27272A] shrink-0 mt-0.5"
                        className="w-full h-full object-cover object-top"
                        fallbackIcon="user"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[10px] font-semibold text-[#F4F4F5] shrink-0 mt-0.5">
                        {getTalentInitials({ stageName: log.talentName })}
                      </div>
                    )}

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-xs sm:text-sm font-medium text-[#F4F4F5] truncate ${
                            isPurged ? 'line-through opacity-75' : ''
                          }`}
                        >
                          {displayName}
                        </span>
                        <ActivityActionBadge
                          action={isReviewDeletion ? 'deleted' : log.action}
                          label={badgeLabel}
                        />
                      </div>
                      <p className="text-[11px] text-[#A1A1AA] truncate">
                        {log.details}
                      </p>
                      <p className="text-[10px] text-[#71717A] truncate tabular-nums">
                        Por {log.actorName} • {formattedWhen}
                        {isPurged ? ' • Exclusão definitiva concluída' : ''}
                      </p>
                    </div>
                  </div>

                  {(isReviewDeletion || isReviewPackageDeletion) && (
                    <span className="px-2 py-1 rounded-lg bg-[#09090B] border border-[#27272A] text-[10px] font-medium text-[#F4F4F5] shrink-0">
                      Revisar
                    </span>
                  )}
                </>
              );

              const rowClass = useTwoColumns
                ? 'w-full bg-[#09090B] border border-[#27272A] hover:border-zinc-500 rounded-xl px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer'
                : 'w-full py-2 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-3 text-left hover:opacity-90 transition-opacity cursor-pointer';

              if (canClick) {
                return (
                  <button
                    key={log.id}
                    type="button"
                    onClick={() => {
                      if (isReviewDeletion) {
                        if (target.talent?.id) {
                          onReviewTalent?.(target.talent.id);
                        }
                      } else if (isReviewPackageDeletion) {
                        const tok = target.pkg?.token || target.pkg?.id;
                        onNavigate?.(
                          tok
                            ? `/pacotes?view=trash&review=${encodeURIComponent(
                                tok
                              )}`
                            : '/pacotes?view=trash'
                        );
                      } else if (target.mode === 'navigate_packages_trash') {
                        onNavigate?.('/pacotes?view=trash');
                      } else if (target.mode === 'open_package') {
                        onEvaluatePackage?.(target.pkg);
                      } else if (target.mode === 'purged_package') {
                        onShowToast?.({
                          type: 'info',
                          title:
                            'Este pacote já foi excluído definitivamente do sistema.',
                        });
                      } else if (isPurged) {
                        onShowToast?.({
                          type: 'info',
                          title:
                            'Este perfil já foi excluído definitivamente do sistema.',
                        });
                      } else {
                        onNavigate?.(
                          log.talentId
                            ? `/talentos?talent=${encodeURIComponent(
                                log.talentId
                              )}`
                            : '/talentos'
                        );
                      }
                    }}
                    className={rowClass}
                  >
                    {rowInner}
                  </button>
                );
              }

              return (
                <div
                  key={log.id}
                  title={
                    isPurged ? 'Exclusão definitiva concluída' : undefined
                  }
                  className={`${rowClass} cursor-default opacity-85`}
                >
                  {rowInner}
                </div>
              );
            })}
          </div>

          {!isExpanded && hiddenLogsCount > 0 && typeof onOpenFullLog === 'function' && (
            <button
              type="button"
              onClick={onOpenFullLog}
              className="w-full pt-1 text-center text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
            >
              Ver log completo (+{hiddenLogsCount} atualizações) →
            </button>
          )}
        </div>
      ) : recentTalents.length === 0 ? (
        <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-5 text-center text-xs text-[#71717A]">
          Nenhum talento cadastrado no Firestore ainda.
        </div>
      ) : (
        <div className="divide-y divide-[#27272A]">
          {recentTalents.slice(0, maxItems).map((talent) => {
            const statusBadge =
              STATUS_BADGE_MAP[talent.status] || STATUS_BADGE_MAP.Ativo;
            const formattedDate = formatDatePtBr(
              talent.updatedAt || talent.createdAt || talent.createdAtIso
            );

            return (
              <button
                key={talent.id}
                type="button"
                onClick={() =>
                  onNavigate?.(
                    `/talentos?talent=${encodeURIComponent(talent.id)}`
                  )
                }
                className="w-full py-2 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-3 text-left hover:opacity-90 transition-opacity cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {talent.photoUrl ? (
                    <SmartImage
                      src={talent.photoUrl}
                      alt={talent.stageName}
                      wrapperClassName="w-8 h-8 rounded-full border border-[#27272A] shrink-0"
                      className="w-full h-full object-cover object-top"
                      fallbackIcon="user"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[10px] font-semibold text-[#F4F4F5] shrink-0">
                      {getTalentInitials(talent)}
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-medium text-[#F4F4F5] truncate">
                      {formatTitleCase(talent.stageName)}
                    </p>
                    <p className="text-[11px] text-[#71717A] truncate">
                      Atualizado em {formattedDate}
                    </p>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-medium shrink-0 ${statusBadge.wrapper}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${statusBadge.dot}`}
                  />
                  <span>{talent.status}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
