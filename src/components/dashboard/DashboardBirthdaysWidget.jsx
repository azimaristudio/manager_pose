import React from 'react';
import { Cake, Maximize2, MessageCircle, Minimize2 } from 'lucide-react';
import { Skeleton } from '../ui/Skeleton';
import SmartImage from '../ui/SmartImage';
import { formatTitleCase, getTalentInitials } from '../talents/TalentCard';

export default function DashboardBirthdaysWidget({
  isLoading = false,
  birthdaysThisMonth = [],
  todayBirthdaysCount = 0,
  onNavigate,
  density = 'compact',
  isExpanded = false,
  onToggleExpand,
  isEditMode = false,
  colSpan = 4,
}) {
  const isCompact = !isExpanded && density === 'compact';
  const maxItems = isExpanded ? birthdaysThisMonth.length : density === 'tall' ? 6 : 3;
  const visibleBirthdays = birthdaysThisMonth.slice(0, maxItems);
  const hiddenCount = Math.max(
    0,
    birthdaysThisMonth.length - visibleBirthdays.length
  );
  const useTwoColumns = isExpanded && colSpan >= 8 && visibleBirthdays.length > 3;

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
          className="flex items-start gap-2.5 text-left group cursor-pointer min-w-0 flex-1"
        >
          <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0 mt-0.5 group-hover:border-zinc-500 transition-colors">
            <Cake className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-medium text-[#FAFAFA] leading-snug group-hover:underline decoration-zinc-500 underline-offset-4">
              Aniversariantes do Mês
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Talentos celebrando aniversário neste mês
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isLoading && todayBirthdaysCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-medium text-amber-400">
              {todayBirthdaysCount} hoje
            </span>
          )}
          {!isLoading && (
            <span className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-medium text-[#F4F4F5] tabular-nums">
              {birthdaysThisMonth.length}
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
              className="dashboard-touch-expand-btn inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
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
                <Skeleton className="w-8 h-8 rounded-full shrink-0" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              <Skeleton className="h-7 w-20 rounded-lg" />
            </div>
          ))}
        </div>
      ) : visibleBirthdays.length === 0 ? (
        <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-5 text-center space-y-1">
          <p className="text-xs font-medium text-[#A1A1AA]">
            Nenhum aniversariante cadastrado neste mês
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <div
            className={
              useTwoColumns
                ? 'grid grid-cols-1 md:grid-cols-2 gap-2.5'
                : 'space-y-2'
            }
          >
            {visibleBirthdays.map((talent) => (
              <div
                key={talent.id}
                className={`bg-[#09090B] border rounded-xl px-3 py-2 flex items-center justify-between gap-2.5 transition-colors ${
                  talent.isToday
                    ? 'border-amber-500/40'
                    : 'border-[#27272A] hover:border-zinc-600'
                }`}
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
                    <div className="w-8 h-8 rounded-full bg-[#141417] border border-[#27272A] flex items-center justify-center text-[10px] font-semibold text-[#F4F4F5] shrink-0">
                      {getTalentInitials(talent)}
                    </div>
                  )}

                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-medium text-[#F4F4F5] truncate">
                        {formatTitleCase(talent.stageName)}
                      </span>
                      {talent.isToday && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[9px] font-medium text-amber-400">
                          Hoje
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#71717A] tabular-nums truncate">
                      {talent.dateLabel}
                      {talent.turningAge !== null && talent.turningAge >= 0
                        ? ` • ${talent.turningAge} ${
                            talent.turningAge === 1 ? 'ano' : 'anos'
                          }`
                        : ''}
                    </p>
                  </div>
                </div>

                {talent.whatsappUrl ? (
                  <a
                    href={talent.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Parabenizar no WhatsApp"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-[11px] font-semibold transition-colors shrink-0"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span className={colSpan <= 4 ? 'hidden xl:inline' : ''}>
                      Parabenizar
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate?.('/talentos')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#141417] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer shrink-0"
                  >
                    <span>Ver</span>
                  </button>
                )}
              </div>
            ))}
          </div>

          {!isExpanded && hiddenCount > 0 && typeof onNavigate === 'function' && (
            <button
              type="button"
              onClick={() => onNavigate('/talentos')}
              className="w-full pt-1 text-center text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
            >
              Ver todos os aniversariantes em Talentos (+{hiddenCount}) →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
