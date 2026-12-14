import React, { useEffect, useMemo, useState } from 'react';
import { History, Search, Trash2, X } from 'lucide-react';
import {
  formatActivityDateTime,
  getActivityActionMeta,
  resolveActivityLogTarget,
} from '../../services/auditLogService';
import ActivityActionBadge from './ActivityActionBadge';
import { formatTitleCase, getTalentInitials } from '../talents/TalentCard';
import SmartImage from '../ui/SmartImage';
import { stripEmojis } from '../../utils/fichaValidation';

const FILTER_OPTIONS = [
  { id: 'all', label: 'Todos' },
  { id: 'created', label: 'Criações' },
  { id: 'updated', label: 'Edições' },
  { id: 'status', label: 'Status' },
  { id: 'media', label: 'Mídia' },
  { id: 'deleted', label: 'Exclusões' },
];

export default function ActivityLogModal({
  isOpen,
  onClose,
  logs = [],
  talentsById = null,
  packagesByToken = null,
  onSelectTalent,
  onReviewDeletedTalent,
  onReviewTrashedPackage,
  onSelectPackage,
  onPurgedTalentClick,
}) {
  const [filterGroup, setFilterGroup] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      setFilterGroup('all');
      setSearchQuery('');
    }
  }, [isOpen]);

  const filteredLogs = useMemo(() => {
    const queryText = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      const meta = getActivityActionMeta(log.action);
      if (filterGroup !== 'all' && meta.filterGroup !== filterGroup) {
        return false;
      }
      if (!queryText) return true;

      const haystack = [
        log.talentName,
        log.talentCode,
        log.actorName,
        log.details,
        meta.label,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(queryText);
    });
  }, [logs, filterGroup, searchQuery]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Log de Modificações"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-content-fade"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[85vh] bg-[#141417] border border-[#27272A] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#27272A] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-serif text-lg sm:text-xl font-medium text-[#FAFAFA]">
                  Log de Modificações
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#A1A1AA] tabular-nums">
                  {filteredLogs.length}{' '}
                  {filteredLogs.length === 1 ? 'registro' : 'registros'}
                </span>
              </div>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                Histórico completo de criações, edições, mídia, status e
                exclusões
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar log de modificações"
            className="p-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Filter Controls */}
        <div className="px-5 py-3.5 border-b border-[#27272A] bg-[#09090B]/60 space-y-3 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(stripEmojis(e.target.value))}
              placeholder="Buscar por talento, autor ou alteração..."
              className="w-full pl-9 pr-9 py-2 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-xl text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_OPTIONS.map((opt) => {
              const isActive = filterGroup === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterGroup(opt.id)}
                  data-filter-preset={isActive ? 'active' : 'inactive'}
                  className={`px-3 py-1 rounded-full border text-xs transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B] font-semibold'
                      : 'bg-[#09090B] border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 font-medium'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Logs List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {filteredLogs.length === 0 ? (
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-8 text-center space-y-1.5">
              <p className="text-sm font-medium text-[#F4F4F5]">
                Nenhum registro encontrado
              </p>
              <p className="text-xs text-[#71717A]">
                Tente ajustar os filtros ou o termo de busca.
              </p>
            </div>
          ) : (
            filteredLogs.map((log) => {
              const meta = getActivityActionMeta(log.action);
              const target = resolveActivityLogTarget(
                log,
                talentsById,
                packagesByToken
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
                (isReviewDeletion || isReviewPackageDeletion) && target.pillLabel
                  ? target.pillLabel
                  : meta.label;
              const canClick =
                (isReviewDeletion && Boolean(onReviewDeletedTalent)) ||
                (isReviewPackageDeletion && Boolean(onReviewTrashedPackage)) ||
                (target.mode === 'navigate_packages_trash' &&
                  Boolean(onReviewTrashedPackage)) ||
                (target.mode === 'open_package' && Boolean(onSelectPackage)) ||
                (isPurged && Boolean(onPurgedTalentClick)) ||
                ((target.mode === 'open_active' || target.mode === 'navigate') &&
                  Boolean(onSelectTalent));

              const content = (
                <div className="flex items-start justify-between gap-3 w-full">
                  <div className="flex items-start gap-3 min-w-0">
                    {isDeletedLog ? (
                      <div className="w-9 h-9 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0 mt-0.5">
                        <Trash2 className="w-4 h-4" />
                      </div>
                    ) : log.talentPhoto ? (
                      <SmartImage
                        src={log.talentPhoto}
                        alt={displayName}
                        wrapperClassName="w-9 h-9 rounded-full border border-[#27272A] shrink-0 mt-0.5"
                        className="w-full h-full object-cover object-top"
                        fallbackIcon="user"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-[#141417] border border-[#27272A] flex items-center justify-center text-[11px] font-semibold text-[#F4F4F5] shrink-0 mt-0.5">
                        {getTalentInitials({ stageName: log.talentName })}
                      </div>
                    )}

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-medium text-[#F4F4F5] truncate ${
                            isPurged ? 'line-through opacity-75' : ''
                          }`}
                        >
                          {displayName}
                        </span>
                        {log.talentCode && (
                          <span className="px-1.5 py-0.5 rounded bg-[#141417] border border-[#27272A] text-[10px] font-mono text-[#A1A1AA]">
                            {log.talentCode}
                          </span>
                        )}
                        <ActivityActionBadge
                          action={isReviewDeletion ? 'deleted' : log.action}
                          label={badgeLabel}
                        />
                      </div>

                      <p className="text-xs text-[#A1A1AA] leading-snug">
                        {log.details}
                      </p>

                      <p className="text-[11px] text-[#71717A] tabular-nums">
                        Por{' '}
                        <span className="text-[#A1A1AA] font-medium">
                          {log.actorName}
                        </span>{' '}
                        • {formattedWhen}
                        {isPurged ? ' • Exclusão definitiva concluída' : ''}
                      </p>
                    </div>
                  </div>

                  {(isReviewDeletion || isReviewPackageDeletion) && (
                    <span className="px-2.5 py-1 rounded-lg bg-[#141417] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5] shrink-0 mt-0.5">
                      Revisar
                    </span>
                  )}
                </div>
              );

              if (canClick) {
                return (
                  <button
                    key={log.id}
                    type="button"
                    onClick={() => {
                      if (isReviewDeletion) {
                        onReviewDeletedTalent(target.talent);
                      } else if (isReviewPackageDeletion) {
                        onReviewTrashedPackage(target.pkg);
                      } else if (target.mode === 'navigate_packages_trash') {
                        onReviewTrashedPackage(null);
                      } else if (target.mode === 'open_package') {
                        onSelectPackage(target.pkg);
                      } else if (isPurged) {
                        onPurgedTalentClick?.(target.mode);
                      } else {
                        onSelectTalent(log.talentId);
                      }
                      onClose?.();
                    }}
                    className={`w-full text-left bg-[#09090B] border rounded-xl px-4 py-3 transition-colors cursor-pointer ${
                      isReviewDeletion || isReviewPackageDeletion
                        ? 'border-red-500/30 hover:border-red-400/60'
                        : 'border-[#27272A] hover:border-zinc-500'
                    }`}
                  >
                    {content}
                  </button>
                );
              }

              return (
                <div
                  key={log.id}
                  title={isPurged ? 'Exclusão definitiva concluída' : undefined}
                  className="w-full bg-[#09090B] border border-[#27272A] rounded-xl px-4 py-3 opacity-85"
                >
                  {content}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
