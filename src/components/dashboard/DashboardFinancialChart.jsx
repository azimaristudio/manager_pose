import React, { useMemo } from 'react';
import { formatCurrencyByCode } from '../../utils/accountingLedger';
import { formatCompactCurrency } from '../../utils/accountingTimeSeries';
import { useFinancialBarAnimation } from '../../hooks/useFinancialAnimations';
import { stripEmojis } from '../../utils/fichaValidation';

const BAR_STYLES = {
  balance: {
    bar: 'bg-slate-400/20 border border-slate-400/35',
    cap: 'bg-slate-300',
    dot: 'bg-slate-300',
  },
  'balance-negative': {
    bar: 'bg-rose-500/18 border border-rose-500/35',
    cap: 'bg-rose-400/90',
    dot: 'bg-rose-400',
  },
  incomes: {
    bar: 'bg-emerald-500/18 border border-emerald-500/35',
    cap: 'bg-emerald-400/90',
    dot: 'bg-emerald-400',
  },
  expenses: {
    bar: 'bg-rose-500/18 border border-rose-500/35',
    cap: 'bg-rose-400/90',
    dot: 'bg-rose-400',
  },
  pending: {
    bar: 'bg-amber-500/18 border border-amber-500/35',
    cap: 'bg-amber-400/90',
    dot: 'bg-amber-400',
  },
};

function resolveBarTone(metric) {
  if (metric?.key === 'balance') {
    return Number(metric.value) < 0 ? 'balance-negative' : 'balance';
  }
  if (metric?.key === 'incomes') return 'incomes';
  if (metric?.key === 'expenses') return 'expenses';
  return 'pending';
}

export default function DashboardFinancialChart({
  metrics = [],
  isRevealed = false,
  activeMetricKey = null,
  onActiveMetricChange,
  currency = 'BRL',
  compact = false,
}) {
  const { maxAbsValue, hasData, yAxisTicks } = useMemo(() => {
    const peak = metrics.reduce((acc, item) => {
      const absVal = Math.abs(Number(item?.value) || 0);
      return absVal > acc ? absVal : acc;
    }, 0);

    const hasValues = peak > 0;
    const ticks = [1, 0.66, 0.33, 0].map((ratio) => {
      const raw = isRevealed && hasValues ? peak * ratio : 0;
      return formatCompactCurrency(raw, currency);
    });

    return {
      maxAbsValue: peak,
      hasData: hasValues,
      yAxisTicks: ticks,
    };
  }, [metrics, isRevealed, currency]);

  const triggerKey = useMemo(
    () =>
      metrics
        .map((m) => `${m?.key || ''}:${Number(m?.value) || 0}`)
        .join('|'),
    [metrics]
  );

  const { barsRisen, reducedMotion } = useFinancialBarAnimation({
    active: isRevealed,
    triggerKey,
  });

  const activeMetric = useMemo(() => {
    if (!isRevealed || !activeMetricKey) return null;
    return metrics.find((m) => m.key === activeMetricKey) || null;
  }, [isRevealed, activeMetricKey, metrics]);

  const handleSetActive = (key) => {
    if (!isRevealed || typeof onActiveMetricChange !== 'function') return;
    onActiveMetricChange(key);
  };

  const headerStatusText = useMemo(() => {
    if (!isRevealed) return 'Valores protegidos';
    if (activeMetric) {
      return `${stripEmojis(activeMetric.label)}: ${formatCurrencyByCode(
        activeMetric.value,
        currency
      )}`;
    }
    if (!hasData) return 'Sem movimentação no mês';
    return 'Passe o cursor nas colunas';
  }, [isRevealed, activeMetric, hasData, currency]);

  return (
    <div
      data-financial-chart-canvas="true"
      className={`bg-[#09090B] border border-[#27272A] rounded-xl ${
        compact ? 'p-3 sm:p-4' : 'p-4 sm:p-5'
      } h-full flex flex-col justify-between min-w-0`}
    >
      {/* Editorial Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#27272A]">
        <span className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
          Composição Mensal ({currency})
        </span>
        <span className="text-xs font-medium text-[#F4F4F5] tabular-nums truncate">
          {headerStatusText}
        </span>
      </div>

      {/* Plot Area */}
      <div className={`${compact ? 'pt-4' : 'pt-6'} pb-0.5 flex items-stretch gap-3 min-w-0`}>
        {/* Left Y-Axis Scale */}
        <div
          aria-hidden="true"
          className="hidden sm:flex flex-col justify-between items-end pb-6 pt-5 pr-1 shrink-0 select-none"
        >
          {yAxisTicks.map((tick, idx) => (
            <span
              key={idx}
              className="text-[10px] leading-none text-[#71717A] tabular-nums whitespace-nowrap"
            >
              {tick}
            </span>
          ))}
        </div>

        {/* Grid + 4 Columns */}
        <div className="relative flex-1 min-w-0">
          {/* Horizontal Reference Gridlines */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-5 bottom-6 flex flex-col justify-between pointer-events-none"
          >
            <div
              data-financial-gridline="true"
              className="border-t border-dashed border-[#27272A] opacity-65"
            />
            <div
              data-financial-gridline="true"
              className="border-t border-dashed border-[#27272A] opacity-55"
            />
            <div
              data-financial-gridline="true"
              className="border-t border-dashed border-[#27272A] opacity-55"
            />
            <div
              data-financial-gridline="true"
              className="border-t border-[#27272A]"
            />
          </div>

          {/* 4 Monthly Columns */}
          <div className="relative z-[1] grid grid-cols-4 gap-3 sm:gap-5 items-end">
            {metrics.map((metric, idx) => {
              const barTone = resolveBarTone(metric);
              const toneStyle = BAR_STYLES[barTone] || BAR_STYLES.balance;
              const rawVal = Number(metric?.value) || 0;
              const absVal = Math.abs(rawVal);
              const heightPct =
                absVal <= 0 || maxAbsValue <= 0
                  ? 0
                  : Math.max(6, Math.round((absVal / maxAbsValue) * 100));

              const isActive = isRevealed && activeMetricKey === metric.key;
              const isDimmed =
                isRevealed &&
                activeMetricKey !== null &&
                activeMetricKey !== metric.key;

              const displayCompact = formatCompactCurrency(
                isRevealed ? metric.animatedValue ?? 0 : 0,
                currency
              );

              const tooltipAlignClass =
                idx === 0
                  ? 'left-0'
                  : idx === metrics.length - 1
                  ? 'right-0'
                  : 'left-1/2 -translate-x-1/2';

              return (
                <button
                  key={metric.key}
                  type="button"
                  tabIndex={isRevealed ? 0 : -1}
                  onMouseEnter={() => handleSetActive(metric.key)}
                  onMouseLeave={() => handleSetActive(null)}
                  onFocus={() => handleSetActive(metric.key)}
                  onBlur={() => handleSetActive(null)}
                  className={`group relative flex flex-col items-center justify-end gap-1.5 min-w-0 cursor-pointer transition-opacity duration-200 focus:outline-none ${
                    isDimmed ? 'opacity-45' : 'opacity-100'
                  }`}
                >
                  {/* Top Compact Value Label */}
                  <span
                    className={`text-[10px] sm:text-[11px] font-medium tabular-nums truncate max-w-full transition-colors ${
                      isActive ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'
                    }`}
                  >
                    {displayCompact}
                  </span>

                  {/* Bar Column Container */}
                  <div
                    className={`${
                      compact ? 'h-24 sm:h-28' : 'h-32 sm:h-36'
                    } w-full max-w-[56px] flex items-end justify-center relative transition-all duration-200`}
                  >
                    {/* Clean Hover Tooltip */}
                    {isActive && (
                      <div
                        role="tooltip"
                        data-financial-tooltip="true"
                        className={`absolute bottom-full mb-2 z-20 pointer-events-none bg-[#141417] border border-[#27272A] rounded-lg px-3 py-2 shadow-xl whitespace-nowrap text-left ${tooltipAlignClass}`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${toneStyle.dot}`}
                          />
                          <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                            {stripEmojis(metric.label)}
                          </span>
                        </div>
                        <p className="text-xs font-semibold tabular-nums text-[#FAFAFA] mt-0.5">
                          {formatCurrencyByCode(rawVal, currency)}
                        </p>
                        {metric.detailLabel && (
                          <p className="text-[10px] text-[#71717A] mt-0.5">
                            {stripEmojis(metric.detailLabel)}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Architectural Bar */}
                    <div
                      data-dashboard-fin-bar={barTone}
                      style={{
                        height: `${heightPct}%`,
                        transform:
                          isRevealed && barsRisen ? 'scaleY(1)' : 'scaleY(0)',
                        transformOrigin: 'bottom',
                        transitionProperty:
                          'transform, opacity, border-color, background-color',
                        transitionDuration:
                          !isRevealed || reducedMotion ? '0ms' : '640ms',
                        transitionTimingFunction:
                          'cubic-bezier(0.22, 1, 0.36, 1)',
                        transitionDelay:
                          isRevealed && barsRisen && !reducedMotion
                            ? `${idx * 65}ms`
                            : '0ms',
                      }}
                      className={`w-full rounded-t-[3px] relative overflow-hidden ${toneStyle.bar}`}
                    >
                      <div
                        data-dashboard-fin-bar-cap={barTone}
                        className={`absolute inset-x-0 top-0 h-[2px] ${toneStyle.cap}`}
                      />
                    </div>
                  </div>

                  {/* Bottom Label */}
                  <span
                    className={`text-[11px] font-medium truncate max-w-full transition-colors ${
                      isActive ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'
                    }`}
                  >
                    {stripEmojis(metric.label)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
