import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { formatCurrencyByCode } from '../../utils/accountingLedger';
import {
  aggregateFinancialTimeSeries,
  FINANCIAL_PERIOD_OPTIONS,
  formatCompactCurrency,
} from '../../utils/accountingTimeSeries';
import {
  useFinancialBarAnimation,
  useRollingCurrencyCounters,
} from '../../hooks/useFinancialAnimations';
import { stripEmojis } from '../../utils/fichaValidation';

const PREVIEW_HEIGHTS_INCOMES = [42, 68, 54, 82, 64, 90, 58, 76, 48, 84, 62, 72];
const PREVIEW_HEIGHTS_EXPENSES = [28, 44, 36, 52, 40, 58, 34, 48, 32, 54, 38, 46];
const BAR_STAGGER_MS = 45;
const PT_BR_MONTHS_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export default function FinancialTimeSeriesChart({
  entries = [],
  allEntries = null,
  period: controlledPeriod,
  onPeriodChange,
  showPeriodSelector = true,
  currency = 'BRL',
  flowType = 'all',
  referenceDate = null,
  seriesMode = 'fluxo',
  title = 'Evolução Financeira',
  subtitle = '',
  filterBadge = '',
  active = true,
  compact = false,
}) {
  const [internalPeriod, setInternalPeriod] = useState('6m');
  const [hoveredKey, setHoveredKey] = useState(null);

  const activePeriod = controlledPeriod ?? internalPeriod;
  const handleSelectPeriod = (nextPeriod) => {
    if (typeof onPeriodChange === 'function') {
      onPeriodChange(nextPeriod);
    } else {
      setInternalPeriod(nextPeriod);
    }
    setHoveredKey(null);
  };

  const cleanFilterBadge = useMemo(
    () => stripEmojis(String(filterBadge || '')).trim(),
    [filterBadge]
  );

  const resolvedRefDate = useMemo(
    () => referenceDate || new Date(),
    [referenceDate]
  );

  const currentMonthBadge = useMemo(() => {
    const d =
      resolvedRefDate instanceof Date && !Number.isNaN(resolvedRefDate.getTime())
        ? resolvedRefDate
        : new Date();
    const monthShort = PT_BR_MONTHS_SHORT[d.getMonth()] || 'Dez';
    const yearShort = String(d.getFullYear()).slice(-2);
    return `Mês atual • ${monthShort}/${yearShort}`;
  }, [resolvedRefDate]);

  const series = useMemo(
    () =>
      aggregateFinancialTimeSeries({
        entries,
        period: activePeriod,
        currency,
        flowType,
        referenceDate: resolvedRefDate,
      }),
    [entries, activePeriod, currency, flowType, resolvedRefDate]
  );

  const summarySeries = useMemo(() => {
    if (!Array.isArray(allEntries)) return series;
    return aggregateFinancialTimeSeries({
      entries: allEntries,
      period: activePeriod,
      currency,
      flowType,
      referenceDate: resolvedRefDate,
    });
  }, [allEntries, series, activePeriod, currency, flowType, resolvedRefDate]);

  const counterTargets = useMemo(
    () => ({
      incomes: summarySeries.totals.incomes,
      expenses: summarySeries.totals.expenses,
      net: summarySeries.totals.net,
    }),
    [
      summarySeries.totals.incomes,
      summarySeries.totals.expenses,
      summarySeries.totals.net,
    ]
  );

  const animatedCounters = useRollingCurrencyCounters(counterTargets, {
    active: active && !compact,
    durationMs: 700,
    staggerMs: 75,
  });

  const animationTriggerKey = `${activePeriod}|${currency}|${flowType}|${seriesMode}|${series.totals.incomes}|${series.totals.expenses}`;
  const { barsRisen, reducedMotion } = useFinancialBarAnimation({
    active,
    triggerKey: animationTriggerKey,
  });

  const activeBucket = useMemo(() => {
    if (!hoveredKey) return null;
    return series.buckets.find((b) => b.key === hoveredKey) || null;
  }, [hoveredKey, series.buckets]);

  const showIncomes = seriesMode === 'fluxo' || seriesMode === 'entradas';
  const showExpenses = seriesMode === 'fluxo' || seriesMode === 'saidas';

  const chartMax = useMemo(() => {
    if (!series.hasData) return 1;
    let peak = 0;
    series.buckets.forEach((b) => {
      if (showIncomes && b.incomes > peak) peak = b.incomes;
      if (showExpenses && b.expenses > peak) peak = b.expenses;
    });
    return Math.max(peak, 1);
  }, [series.hasData, series.buckets, showIncomes, showExpenses]);

  const computeBarPct = (value, idx, kind) => {
    if (!series.hasData) {
      const table =
        kind === 'incomes' ? PREVIEW_HEIGHTS_INCOMES : PREVIEW_HEIGHTS_EXPENSES;
      return table[idx % table.length];
    }
    const num = Number(value) || 0;
    if (num <= 0) return 4;
    return Math.max(10, Math.round((num / chartMax) * 100));
  };

  const renderHoverSummary = () => {
    if (activeBucket) {
      if (seriesMode === 'entradas') {
        return `${activeBucket.fullLabel} • Entradas: ${formatCurrencyByCode(
          activeBucket.incomes,
          series.currency
        )}`;
      }
      if (seriesMode === 'saidas') {
        return `${activeBucket.fullLabel} • Saídas: ${formatCurrencyByCode(
          activeBucket.expenses,
          series.currency
        )}`;
      }
      return `${activeBucket.fullLabel} • +${formatCompactCurrency(
        activeBucket.incomes,
        series.currency
      )} / -${formatCompactCurrency(
        activeBucket.expenses,
        series.currency
      )} (Saldo: ${formatCurrencyByCode(activeBucket.net, series.currency)})`;
    }
    if (!series.hasData) {
      return 'Sem lançamentos neste período';
    }
    return series.rangeLabel || 'Passe o cursor para detalhar';
  };

  const chartCanvas = (
    <div
      data-financial-chart-canvas="true"
      className={`bg-[#09090B] border border-[#27272A] rounded-xl flex flex-col justify-between min-w-0 ${
        compact ? 'p-3.5 sm:p-4 h-full' : 'p-4 sm:p-5'
      }`}
    >
      {/* Top Bar: Legend + Period Switcher (compact) or Hover Detail */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#27272A]">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          {compact ? (
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
              Evolução ({series.currency})
            </span>
          ) : (
            <div className="flex items-center gap-3 text-[11px] text-[#A1A1AA]">
              {showIncomes && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  <span>Entradas</span>
                </span>
              )}
              {showExpenses && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-red-400 shrink-0" />
                  <span>Saídas</span>
                </span>
              )}
            </div>
          )}

          <span className="text-xs font-medium text-[#F4F4F5] tabular-nums truncate">
            {renderHoverSummary()}
          </span>
        </div>

        {compact &&
          (showPeriodSelector ? (
            <div
              role="group"
              aria-label="Período do gráfico"
              className="inline-flex items-center gap-0.5 bg-[#141417] border border-[#27272A] rounded-lg p-0.5 shrink-0"
            >
              {FINANCIAL_PERIOD_OPTIONS.map((opt) => {
                const isSelected = activePeriod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    tabIndex={active ? 0 : -1}
                    aria-label={opt.label}
                    aria-pressed={isSelected}
                    data-period-pill={isSelected ? 'active' : 'idle'}
                    onClick={() => handleSelectPeriod(opt.id)}
                    className={`px-2 py-1 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#FAFAFA] text-[#09090B]'
                        : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#141417] border border-[#27272A] text-[10px] font-medium text-[#A1A1AA] tabular-nums shrink-0">
              {currentMonthBadge}
            </span>
          ))}
      </div>

      {/* Bars Canvas */}
      <div className={`relative ${compact ? 'pt-4 pb-1' : 'pt-6 pb-1'}`}>
        {/* Horizontal Dashed Reference Lines */}
        <div
          aria-hidden="true"
          className={`absolute inset-x-0 bottom-7 flex flex-col justify-between pointer-events-none ${
            compact ? 'top-4' : 'top-6'
          }`}
        >
          <div className="border-t border-dashed border-[#27272A] opacity-70" />
          <div className="border-t border-dashed border-[#27272A] opacity-50" />
          <div className="border-t border-[#27272A]" />
        </div>

        <div
          style={{
            gridTemplateColumns: `repeat(${series.buckets.length}, minmax(0, 1fr))`,
          }}
          className={`relative z-[1] grid items-end ${
            compact
              ? 'gap-1.5 sm:gap-2.5 h-28'
              : activePeriod === '1y'
              ? 'gap-1.5 sm:gap-2.5 h-44'
              : 'gap-2.5 sm:gap-4 h-44'
          }`}
        >
          {series.buckets.map((bucket, idx) => {
            const isActive = hoveredKey === bucket.key;
            const isDimmed = hoveredKey !== null && hoveredKey !== bucket.key;
            const incomePct = computeBarPct(bucket.incomes, idx, 'incomes');
            const expensePct = computeBarPct(bucket.expenses, idx, 'expenses');
            const singleValue =
              seriesMode === 'entradas'
                ? bucket.incomes
                : seriesMode === 'saidas'
                ? bucket.expenses
                : bucket.net;

            const showTopValueLabel =
              !compact &&
              series.hasData &&
              series.buckets.length <= 6 &&
              (seriesMode !== 'fluxo'
                ? singleValue > 0
                : bucket.incomes > 0 || bucket.expenses > 0);

            return (
              <button
                key={bucket.key}
                type="button"
                tabIndex={active ? 0 : -1}
                onMouseEnter={() => active && setHoveredKey(bucket.key)}
                onMouseLeave={() => active && setHoveredKey(null)}
                onFocus={() => active && setHoveredKey(bucket.key)}
                onBlur={() => active && setHoveredKey(null)}
                className={`group h-full flex flex-col justify-end items-center gap-1.5 min-w-0 cursor-pointer transition-opacity duration-200 ${
                  isDimmed ? 'opacity-45' : 'opacity-100'
                }`}
              >
                {showTopValueLabel && (
                  <span
                    className={`text-[10px] font-medium tabular-nums truncate max-w-full transition-colors ${
                      isActive ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'
                    }`}
                  >
                    {seriesMode === 'fluxo'
                      ? formatCompactCurrency(bucket.net, series.currency)
                      : formatCompactCurrency(singleValue, series.currency)}
                  </span>
                )}

                <div
                  className={`w-full flex items-end justify-center gap-1 ${
                    compact ? 'h-16 max-w-[36px]' : 'h-28 max-w-[54px]'
                  }`}
                >
                  {showIncomes && (
                    <div
                      data-financial-bar="incomes"
                      style={{
                        height: `${incomePct}%`,
                        transform:
                          active && barsRisen ? 'scaleY(1)' : 'scaleY(0)',
                        transformOrigin: 'bottom',
                        transitionProperty: 'transform, background-color, opacity',
                        transitionDuration:
                          !active || reducedMotion ? '0ms' : '620ms',
                        transitionTimingFunction:
                          'cubic-bezier(0.22, 1, 0.36, 1)',
                        transitionDelay:
                          active && barsRisen && !reducedMotion
                            ? `${idx * BAR_STAGGER_MS}ms`
                            : '0ms',
                      }}
                      className={`${
                        showExpenses ? 'w-1/2 max-w-[20px]' : 'w-full max-w-[36px]'
                      } rounded-t-md ${
                        !series.hasData
                          ? 'bg-emerald-400/20'
                          : isActive
                          ? 'bg-emerald-300'
                          : 'bg-emerald-400/90'
                      }`}
                    />
                  )}

                  {showExpenses && (
                    <div
                      data-financial-bar="expenses"
                      style={{
                        height: `${expensePct}%`,
                        transform:
                          active && barsRisen ? 'scaleY(1)' : 'scaleY(0)',
                        transformOrigin: 'bottom',
                        transitionProperty: 'transform, background-color, opacity',
                        transitionDuration:
                          !active || reducedMotion ? '0ms' : '620ms',
                        transitionTimingFunction:
                          'cubic-bezier(0.22, 1, 0.36, 1)',
                        transitionDelay:
                          active && barsRisen && !reducedMotion
                            ? `${idx * BAR_STAGGER_MS + 30}ms`
                            : '0ms',
                      }}
                      className={`${
                        showIncomes ? 'w-1/2 max-w-[20px]' : 'w-full max-w-[36px]'
                      } rounded-t-md ${
                        !series.hasData
                          ? 'bg-red-400/20'
                          : isActive
                          ? 'bg-red-300'
                          : 'bg-red-400/90'
                      }`}
                    />
                  )}
                </div>

                <span
                  className={`text-[10px] sm:text-[11px] font-medium truncate max-w-full transition-colors ${
                    isActive ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'
                  }`}
                >
                  {bucket.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  if (compact) {
    return chartCanvas;
  }

  return (
    <section
      aria-label={title}
      className="bg-[#141417] border border-[#27272A] rounded-2xl p-4 sm:p-5 space-y-4"
    >
      {/* Card Header + Period Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-base sm:text-lg font-medium text-[#FAFAFA] leading-tight">
                {title}
              </h2>
              {cleanFilterBadge && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-medium text-[#A1A1AA]">
                  {cleanFilterBadge}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-xs text-[#A1A1AA] truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Segmented Period Selector */}
        <div
          role="group"
          aria-label="Selecionar período do gráfico"
          className="inline-flex items-center gap-1 bg-[#09090B] border border-[#27272A] rounded-xl p-1 self-start md:self-auto shrink-0"
        >
          {FINANCIAL_PERIOD_OPTIONS.map((opt) => {
            const isSelected = activePeriod === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isSelected}
                data-period-pill={isSelected ? 'active' : 'idle'}
                onClick={() => handleSelectPeriod(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#FAFAFA] text-[#09090B]'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Period Summary Counters (Entradas, Saídas, Saldo / Fluxo) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div
          className={`bg-[#09090B] border rounded-xl px-3.5 py-2.5 transition-colors ${
            seriesMode === 'entradas'
              ? 'border-emerald-500/40'
              : 'border-[#27272A]'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
              Entradas no período
            </span>
          </div>
          <p className="text-sm sm:text-base font-semibold text-emerald-400 mt-1 tabular-nums truncate">
            {formatCurrencyByCode(animatedCounters.incomes ?? 0, series.currency)}
          </p>
        </div>

        <div
          className={`bg-[#09090B] border rounded-xl px-3.5 py-2.5 transition-colors ${
            seriesMode === 'saidas'
              ? 'border-red-500/40'
              : 'border-[#27272A]'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
            <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
              Saídas no período
            </span>
          </div>
          <p className="text-sm sm:text-base font-semibold text-red-400 mt-1 tabular-nums truncate">
            {formatCurrencyByCode(animatedCounters.expenses ?? 0, series.currency)}
          </p>
        </div>

        <div
          className={`bg-[#09090B] border rounded-xl px-3.5 py-2.5 transition-colors ${
            seriesMode === 'fluxo' ? 'border-zinc-500/50' : 'border-[#27272A]'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
            <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
              Saldo / Fluxo no período
            </span>
          </div>
          <p
            className={`text-sm sm:text-base font-semibold mt-1 tabular-nums truncate ${
              summarySeries.totals.net >= 0 ? 'text-[#F4F4F5]' : 'text-red-400'
            }`}
          >
            {formatCurrencyByCode(animatedCounters.net ?? 0, series.currency)}
          </p>
        </div>
      </div>

      {chartCanvas}
    </section>
  );
}
