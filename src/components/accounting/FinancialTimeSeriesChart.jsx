import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import DashboardFinancialChart from '../dashboard/DashboardFinancialChart';
import { formatCurrencyByCode } from '../../utils/accountingLedger';
import {
  aggregateFinancialTimeSeries,
  FINANCIAL_PERIOD_OPTIONS,
} from '../../utils/accountingTimeSeries';
import { useRollingCurrencyCounters } from '../../hooks/useFinancialAnimations';
import { stripEmojis } from '../../utils/fichaValidation';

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

  const activePeriod = controlledPeriod ?? internalPeriod;
  const handleSelectPeriod = (nextPeriod) => {
    if (typeof onPeriodChange === 'function') {
      onPeriodChange(nextPeriod);
    } else {
      setInternalPeriod(nextPeriod);
    }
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
      pendingIncomes: summarySeries.totals.pendingIncomes || 0,
    }),
    [
      summarySeries.totals.incomes,
      summarySeries.totals.expenses,
      summarySeries.totals.net,
      summarySeries.totals.pendingIncomes,
    ]
  );

  const animatedCounters = useRollingCurrencyCounters(counterTargets, {
    active: active && !compact,
    durationMs: 700,
    staggerMs: 75,
  });

  const animationTriggerKey = `${activePeriod}|${currency}|${flowType}|${seriesMode}|${series.totals.incomes}|${series.totals.expenses}`;
  const showIncomes = seriesMode === 'fluxo' || seriesMode === 'entradas';
  const showExpenses = seriesMode === 'fluxo' || seriesMode === 'saidas';

  const headerLeftNode = compact ? (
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
          <span className="w-2 h-2 rounded-full bg-rose-400 shrink-0" />
          <span>Saídas</span>
        </span>
      )}
    </div>
  );

  const compactHeaderRightNode = compact ? (
    showPeriodSelector ? (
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
    )
  ) : null;

  const chartCanvas = (
    <DashboardFinancialChart
      mode="timeseries"
      buckets={series.buckets}
      seriesMode={seriesMode}
      period={activePeriod}
      rangeLabel={series.rangeLabel}
      headerLeft={headerLeftNode}
      headerRight={compactHeaderRightNode}
      animationKey={animationTriggerKey}
      isRevealed={active}
      currency={series.currency}
      compact={compact}
    />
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

      {/* Period Summary Counters (Entradas, Saídas, Saldo, A receber) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div
          className={`bg-[#09090B] border rounded-xl px-3.5 py-2.5 transition-colors ${
            seriesMode === 'entradas'
              ? 'border-emerald-500/40'
              : 'border-[#27272A]'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA] truncate">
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
              ? 'border-rose-500/40'
              : 'border-[#27272A]'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
            <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA] truncate">
              Saídas no período
            </span>
          </div>
          <p className="text-sm sm:text-base font-semibold text-rose-400 mt-1 tabular-nums truncate">
            {formatCurrencyByCode(animatedCounters.expenses ?? 0, series.currency)}
          </p>
        </div>

        <div
          className={`bg-[#09090B] border rounded-xl px-3.5 py-2.5 transition-colors ${
            seriesMode === 'fluxo' ? 'border-zinc-500/50' : 'border-[#27272A]'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" />
            <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA] truncate">
              Saldo no período
            </span>
          </div>
          <p
            className={`text-sm sm:text-base font-semibold mt-1 tabular-nums truncate ${
              summarySeries.totals.net >= 0 ? 'text-[#F4F4F5]' : 'text-rose-400'
            }`}
          >
            {formatCurrencyByCode(animatedCounters.net ?? 0, series.currency)}
          </p>
        </div>

        <div className="bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5 transition-colors">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
            <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA] truncate">
              A receber
            </span>
          </div>
          <p className="text-sm sm:text-base font-semibold text-amber-400 mt-1 tabular-nums truncate">
            {formatCurrencyByCode(
              animatedCounters.pendingIncomes ?? 0,
              series.currency
            )}
          </p>
        </div>
      </div>

      {chartCanvas}
    </section>
  );
}
