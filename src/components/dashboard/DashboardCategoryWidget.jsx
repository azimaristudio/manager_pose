import React from 'react';
import { Layers, Maximize2, Minimize2 } from 'lucide-react';
import { Skeleton } from '../ui/Skeleton';

export default function DashboardCategoryWidget({
  isLoading = false,
  totalTalents = 0,
  categoryDistribution = [],
  onNavigate,
  density = 'compact',
  isExpanded = false,
  onToggleExpand,
  isEditMode = false,
}) {
  const isCompact = !isExpanded && density === 'compact';
  const showBreakdown = isExpanded || density === 'tall';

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
            Distribuição por Categoria
          </h2>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            Composição atual do casting ({totalTalents}{' '}
            {totalTalents === 1 ? 'talento' : 'talentos'})
          </p>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {!isEditMode && typeof onToggleExpand === 'function' ? (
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
          ) : (
            <Layers className="w-4 h-4 text-[#A1A1AA] shrink-0" />
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="space-y-1.5">
              <div className="flex justify-between">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-3 w-12" />
              </div>
              <Skeleton className="h-2 w-full rounded-full" />
            </div>
          ))}
        </div>
      ) : (
        <div className={isCompact ? 'space-y-2.5' : 'space-y-3.5'}>
          {categoryDistribution.map((cat) => (
            <div key={cat.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-medium text-[#F4F4F5] truncate">
                  {cat.label}
                </span>
                <span className="text-[#A1A1AA] tabular-nums shrink-0">
                  {cat.count}{' '}
                  <span className="text-[#71717A]">({cat.percentage}%)</span>
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#09090B] border border-[#27272A] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#FAFAFA] transition-all duration-500"
                  style={{ width: `${cat.percentage}%` }}
                />
              </div>
              {showBreakdown && (
                <div className="flex items-center gap-3 text-[10px] text-[#71717A] tabular-nums pt-0.5">
                  <span>Ativos: {cat.activeCount ?? 0}</span>
                  <span>Stand by: {cat.standbyCount ?? 0}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
