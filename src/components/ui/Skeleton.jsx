import React from 'react';

export function Skeleton({ className = '', ...props }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-md skeleton-shimmer ${className}`}
      {...props}
    />
  );
}

export function KpiCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="bg-[#141417] border border-[#27272A] rounded-xl p-5 shadow-md space-y-3"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="w-10 h-10 rounded-lg" />
        <Skeleton className="h-4 w-20 rounded-full" />
      </div>
      <Skeleton className="h-3 w-32" />
      <div className="flex items-baseline gap-2">
        <Skeleton className="h-7 w-16" />
        <Skeleton className="h-3 w-20" />
      </div>
      <Skeleton className="h-3 w-44" />
    </div>
  );
}

export function TalentCardSkeleton({ density = 'large' }) {
  const isMedium = density === 'medium';
  const isCompact = density === 'compact';

  return (
    <div
      aria-hidden="true"
      className={`bg-[#141417] border border-[#27272A] ${
        isCompact ? 'rounded-lg' : 'rounded-xl'
      } overflow-hidden flex flex-col`}
    >
      <div className="w-full aspect-[3/4] bg-[#09090B] border-b border-[#27272A]">
        <Skeleton className="w-full h-full rounded-none" />
      </div>

      <div
        className={`flex-1 flex flex-col justify-between ${
          isCompact
            ? 'p-2 gap-1.5'
            : isMedium
            ? 'p-2.5 gap-2'
            : 'p-3.5 gap-3'
        }`}
      >
        <div className={isCompact ? 'space-y-1.5' : 'space-y-2'}>
          <div className="space-y-1.5">
            <Skeleton className={isCompact ? 'h-3 w-4/5' : 'h-4 w-3/4'} />
            {!isCompact && <Skeleton className="h-2.5 w-24" />}
          </div>

          <div className="flex items-center gap-1.5 pt-0.5">
            <Skeleton className="h-4 w-16 rounded-full" />
            {!isCompact && <Skeleton className="h-4 w-14 rounded-md" />}
          </div>
        </div>

        {!isCompact && (
          <div
            className={`${
              isMedium ? 'pt-2' : 'pt-2.5'
            } border-t border-[#27272A] flex items-center justify-between gap-2`}
          >
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-3 w-11" />
          </div>
        )}
      </div>
    </div>
  );
}

const CELL_WIDTHS = ['w-8', 'w-28', 'w-20', 'w-24', 'w-16'];

export function TableRowSkeleton({ columns = 4, rows = 5, variant = 'default' }) {
  if (variant === 'talents') {
    return (
      <>
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <tr
            key={rowIdx}
            aria-hidden="true"
            className="border-b border-[#27272A] bg-[#141417]"
          >
            <td className="py-3.5 px-4 w-12">
              <Skeleton className="w-4 h-4 rounded-xs" />
            </td>
            <td className="py-3.5 px-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full shrink-0" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-2.5 w-20" />
                </div>
              </div>
            </td>
            <td className="py-3.5 px-4">
              <Skeleton className="h-5 w-16 rounded-full" />
            </td>
            <td className="py-3.5 px-4">
              <div className="flex items-center gap-1.5">
                <Skeleton className="h-5 w-14 rounded-md" />
                <Skeleton className="h-5 w-12 rounded-md" />
              </div>
            </td>
            <td className="py-3.5 px-4 text-right">
              <div className="inline-flex items-center justify-end gap-3">
                <Skeleton className="h-3.5 w-12" />
                <Skeleton className="h-3.5 w-10" />
                <Skeleton className="h-3.5 w-11" />
                <Skeleton className="h-6 w-6 rounded-md" />
              </div>
            </td>
          </tr>
        ))}
      </>
    );
  }

  return (
    <>
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <tr
          key={rowIdx}
          aria-hidden="true"
          className="border-b border-[#27272A] bg-[#09090B]"
        >
          {Array.from({ length: columns }).map((__, colIdx) => {
            const widthClass = CELL_WIDTHS[(rowIdx + colIdx) % CELL_WIDTHS.length];
            return (
              <td key={colIdx} className="py-3 px-3">
                <Skeleton className={`h-3.5 ${widthClass}`} />
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}

export function AgendaItemSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="p-3 rounded-lg bg-[#09090B] border border-[#27272A] flex items-start gap-3"
    >
      <div className="w-10 shrink-0 space-y-1.5 pt-0.5 flex flex-col items-center">
        <Skeleton className="h-3.5 w-9" />
        <Skeleton className="h-2.5 w-7" />
      </div>
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-16 rounded" />
          <Skeleton className="h-3.5 w-28" />
        </div>
        <Skeleton className="h-3 w-44" />
        <Skeleton className="h-2.5 w-36" />
      </div>
    </div>
  );
}

export default Skeleton;
