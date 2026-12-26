import React, { useEffect, useMemo, useState } from 'react';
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
  locked: {
    bar: 'bg-zinc-500/15 border border-zinc-500/25',
    cap: 'bg-zinc-400/60',
    dot: 'bg-zinc-500',
  },
};

function resolveBarTone(metric, isRevealed = true) {
  if (!isRevealed) return 'locked';
  if (metric?.key === 'balance') {
    return Number(metric.value) < 0 ? 'balance-negative' : 'balance';
  }
  if (metric?.key === 'incomes') return 'incomes';
  if (metric?.key === 'expenses') return 'expenses';
  return 'pending';
}

export default function DashboardFinancialChart({
  mode = 'composition',
  metrics = [],
  buckets = [],
  seriesMode = 'fluxo',
  period = '6m',
  rangeLabel = '',
  headerLeft = null,
  headerRight = null,
  animationKey = '',
  isRevealed = false,
  activeMetricKey = null,
  onActiveMetricChange,
  currency = 'BRL',
  compact = false,
}) {
  const isTimeSeries = mode === 'timeseries';
  const [internalHoveredKey, setInternalHoveredKey] = useState(null);

  useEffect(() => {
    setInternalHoveredKey(null);
  }, [period, seriesMode, currency, mode]);

  const showIncomes = seriesMode === 'fluxo' || seriesMode === 'entradas';
  const showExpenses = seriesMode === 'fluxo' || seriesMode === 'saidas';
  const showBalance = seriesMode === 'saldo';
  const showPending = seriesMode === 'a_receber';

  const { maxAbsValue, hasData, yAxisTicks } = useMemo(() => {
    const peak = !isRevealed
      ? 0
      : isTimeSeries
      ? buckets.reduce((acc, b) => {
          let next = acc;
          if (showIncomes && (Number(b?.incomes) || 0) > next) {
            next = Number(b.incomes) || 0;
          }
          if (showExpenses && (Number(b?.expenses) || 0) > next) {
            next = Number(b.expenses) || 0;
          }
          if (showBalance) {
            const absNet = Math.abs(Number(b?.net) || 0);
            if (absNet > next) next = absNet;
          }
          if (showPending && (Number(b?.pendingIncomes) || 0) > next) {
            next = Number(b.pendingIncomes) || 0;
          }
          return next;
        }, 0)
      : metrics.reduce((acc, item) => {
          const absVal = Math.abs(Number(item?.value) || 0);
          return absVal > acc ? absVal : acc;
        }, 0);

    const hasValues = isRevealed && peak > 0;
    const ticks = [1, 0.66, 0.33, 0].map((ratio) => {
      const raw = isRevealed && hasValues ? peak * ratio : 0;
      return formatCompactCurrency(raw, currency);
    });

    return {
      maxAbsValue: peak,
      hasData: hasValues,
      yAxisTicks: ticks,
    };
  }, [
    isTimeSeries,
    buckets,
    metrics,
    showIncomes,
    showExpenses,
    showBalance,
    showPending,
    isRevealed,
    currency,
  ]);

  const triggerKey = useMemo(() => {
    if (!isRevealed) return 'locked';
    if (isTimeSeries) {
      return (
        animationKey ||
        `${period}|${seriesMode}|${currency}|${buckets
          .map(
            (b) =>
              `${b.key}:${b.incomes}:${b.expenses}:${b.net}:${b.pendingIncomes || 0}`
          )
          .join(',')}`
      );
    }
    return metrics
      .map((m) => `${m?.key || ''}:${Number(m?.value) || 0}`)
      .join('|');
  }, [isRevealed, isTimeSeries, animationKey, period, seriesMode, currency, buckets, metrics]);

  const { barsRisen, reducedMotion } = useFinancialBarAnimation({
    active: isRevealed,
    triggerKey,
  });

  const activeMetric = useMemo(() => {
    if (isTimeSeries || !isRevealed || !activeMetricKey) return null;
    return metrics.find((m) => m.key === activeMetricKey) || null;
  }, [isTimeSeries, isRevealed, activeMetricKey, metrics]);

  const activeBucket = useMemo(() => {
    if (!isTimeSeries || !isRevealed || !internalHoveredKey) return null;
    return buckets.find((b) => b.key === internalHoveredKey) || null;
  }, [isTimeSeries, isRevealed, internalHoveredKey, buckets]);

  const handleSetActive = (key) => {
    if (!isRevealed) return;
    if (isTimeSeries) {
      setInternalHoveredKey(key);
    } else if (typeof onActiveMetricChange === 'function') {
      onActiveMetricChange(key);
    }
  };

  const headerStatusText = useMemo(() => {
    if (!isRevealed) return 'Valores protegidos';
    if (isTimeSeries) {
      if (activeBucket) {
        if (seriesMode === 'entradas') {
          return `${activeBucket.fullLabel} • Entradas: ${formatCurrencyByCode(
            activeBucket.incomes,
            currency
          )}`;
        }
        if (seriesMode === 'saidas') {
          return `${activeBucket.fullLabel} • Saídas: ${formatCurrencyByCode(
            activeBucket.expenses,
            currency
          )}`;
        }
        if (seriesMode === 'saldo') {
          return `${activeBucket.fullLabel} • Saldo: ${formatCurrencyByCode(
            activeBucket.net,
            currency
          )}`;
        }
        if (seriesMode === 'a_receber') {
          return `${activeBucket.fullLabel} • A receber: ${formatCurrencyByCode(
            activeBucket.pendingIncomes || 0,
            currency
          )}`;
        }
        return `${activeBucket.fullLabel} • +${formatCompactCurrency(
          activeBucket.incomes,
          currency
        )} / -${formatCompactCurrency(
          activeBucket.expenses,
          currency
        )} (Saldo: ${formatCurrencyByCode(activeBucket.net, currency)})`;
      }
      if (!hasData) return 'Sem lançamentos neste período';
      return rangeLabel || 'Passe o cursor nas colunas';
    }
    if (activeMetric) {
      return `${stripEmojis(activeMetric.label)}: ${formatCurrencyByCode(
        activeMetric.value,
        currency
      )}`;
    }
    if (!hasData) return 'Sem movimentação no mês';
    return 'Passe o cursor nas colunas';
  }, [
    isRevealed,
    isTimeSeries,
    activeBucket,
    seriesMode,
    currency,
    hasData,
    rangeLabel,
    activeMetric,
  ]);

  const computeHeightPct = (value) => {
    if (!isRevealed) return 0;
    const absVal = Math.abs(Number(value) || 0);
    if (absVal <= 0 || maxAbsValue <= 0) return 0;
    return Math.max(6, Math.round((absVal / maxAbsValue) * 100));
  };

  return (
    <div
      data-financial-chart-canvas="true"
      className={`bg-[#09090B] border border-[#27272A] rounded-xl ${
        compact ? 'p-3 sm:p-4' : 'p-4 sm:p-5'
      } h-full flex flex-col justify-between min-w-0`}
    >
      {/* Editorial Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#27272A]">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          {headerLeft || (
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
              Composição Mensal ({currency})
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-xs font-medium text-[#F4F4F5] tabular-nums truncate">
            {headerStatusText}
          </span>
          {headerRight}
        </div>
      </div>

      {/* Plot Area */}
      <div
        className={`${compact ? 'pt-4' : 'pt-6'} pb-0.5 flex items-stretch gap-3 min-w-0`}
      >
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

        {/* Grid + Columns */}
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

          {isTimeSeries ? (
            <div
              style={{
                gridTemplateColumns: `repeat(${Math.max(
                  buckets.length,
                  1
                )}, minmax(0, 1fr))`,
              }}
              className={`relative z-[1] grid items-end ${
                compact
                  ? 'gap-1.5 sm:gap-2.5'
                  : period === '1y'
                  ? 'gap-1.5 sm:gap-2.5'
                  : 'gap-2.5 sm:gap-4'
              }`}
            >
              {buckets.map((bucket, idx) => {
                const incomePct = isRevealed ? computeHeightPct(bucket.incomes) : 0;
                const expensePct = isRevealed ? computeHeightPct(bucket.expenses) : 0;
                const balancePct = isRevealed ? computeHeightPct(bucket.net) : 0;
                const pendingPct = isRevealed
                  ? computeHeightPct(bucket.pendingIncomes || 0)
                  : 0;
                const balanceTone =
                  Number(bucket.net) < 0 ? 'balance-negative' : 'balance';
                const balanceStyle = BAR_STYLES[balanceTone];
                const isActive = isRevealed && internalHoveredKey === bucket.key;
                const isDimmed =
                  isRevealed &&
                  internalHoveredKey !== null &&
                  internalHoveredKey !== bucket.key;

                const singleValue =
                  seriesMode === 'entradas'
                    ? bucket.incomes
                    : seriesMode === 'saidas'
                    ? bucket.expenses
                    : seriesMode === 'a_receber'
                    ? bucket.pendingIncomes || 0
                    : bucket.net;

                const showTopValueLabel =
                  isRevealed &&
                  !compact &&
                  hasData &&
                  buckets.length <= 6 &&
                  (seriesMode === 'saldo'
                    ? bucket.net !== 0
                    : seriesMode !== 'fluxo'
                    ? singleValue > 0
                    : bucket.incomes > 0 || bucket.expenses > 0);

                const tooltipAlignClass =
                  idx === 0
                    ? 'left-0'
                    : idx === buckets.length - 1
                    ? 'right-0'
                    : 'left-1/2 -translate-x-1/2';

                return (
                  <button
                    key={bucket.key}
                    type="button"
                    tabIndex={isRevealed ? 0 : -1}
                    onMouseEnter={() => handleSetActive(bucket.key)}
                    onMouseLeave={() => handleSetActive(null)}
                    onFocus={() => handleSetActive(bucket.key)}
                    onBlur={() => handleSetActive(null)}
                    className={`group relative flex flex-col items-center justify-end gap-1.5 min-w-0 cursor-pointer transition-opacity duration-200 focus:outline-none ${
                      isDimmed ? 'opacity-45' : 'opacity-100'
                    }`}
                  >
                    <span
                      className={`text-[10px] sm:text-[11px] font-medium tabular-nums truncate max-w-full transition-colors ${
                        showTopValueLabel
                          ? isActive
                            ? 'text-[#FAFAFA]'
                            : 'text-[#A1A1AA]'
                          : 'text-transparent select-none'
                      }`}
                    >
                      {isRevealed && showTopValueLabel
                        ? formatCompactCurrency(singleValue, currency)
                        : '—'}
                    </span>

                    <div
                      className={`${
                        compact ? 'h-24 sm:h-28' : 'h-32 sm:h-36'
                      } w-full max-w-[56px] flex items-end justify-center gap-1 relative`}
                    >
                      {isActive && (
                        <div
                          role="tooltip"
                          data-financial-tooltip="true"
                          className={`absolute bottom-full mb-2 z-20 pointer-events-none bg-[#141417] border border-[#27272A] rounded-lg px-3 py-2 shadow-xl whitespace-nowrap text-left ${tooltipAlignClass}`}
                        >
                          <p className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                            {bucket.fullLabel}
                          </p>
                          {showIncomes && (
                            <div className="flex items-center justify-between gap-3 mt-1">
                              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${BAR_STYLES.incomes.dot}`}
                                />
                                <span>Entradas</span>
                              </span>
                              <span className="text-xs font-semibold tabular-nums text-[#FAFAFA]">
                                {formatCurrencyByCode(bucket.incomes, currency)}
                              </span>
                            </div>
                          )}
                          {showExpenses && (
                            <div className="flex items-center justify-between gap-3 mt-0.5">
                              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${BAR_STYLES.expenses.dot}`}
                                />
                                <span>Saídas</span>
                              </span>
                              <span className="text-xs font-semibold tabular-nums text-[#FAFAFA]">
                                {formatCurrencyByCode(bucket.expenses, currency)}
                              </span>
                            </div>
                          )}
                          {seriesMode === 'fluxo' && (
                            <div className="flex items-center justify-between gap-3 mt-1 pt-1 border-t border-[#27272A]">
                              <span className="text-[10px] text-[#71717A]">
                                Saldo
                              </span>
                              <span className="text-[11px] font-semibold tabular-nums text-[#FAFAFA]">
                                {formatCurrencyByCode(bucket.net, currency)}
                              </span>
                            </div>
                          )}
                          {showBalance && (
                            <>
                              <div className="flex items-center justify-between gap-3 mt-1">
                                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${balanceStyle.dot}`}
                                  />
                                  <span>Saldo</span>
                                </span>
                                <span className="text-xs font-semibold tabular-nums text-[#FAFAFA]">
                                  {formatCurrencyByCode(bucket.net, currency)}
                                </span>
                              </div>
                              <div className="mt-1 pt-1 border-t border-[#27272A] space-y-0.5">
                                <div className="flex items-center justify-between gap-3">
                                  <span className="text-[10px] text-[#71717A]">
                                    Entradas
                                  </span>
                                  <span className="text-[10px] font-medium tabular-nums text-[#A1A1AA]">
                                    {formatCurrencyByCode(bucket.incomes, currency)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                  <span className="text-[10px] text-[#71717A]">
                                    Saídas
                                  </span>
                                  <span className="text-[10px] font-medium tabular-nums text-[#A1A1AA]">
                                    {formatCurrencyByCode(bucket.expenses, currency)}
                                  </span>
                                </div>
                              </div>
                            </>
                          )}
                          {showPending && (
                            <div className="flex items-center justify-between gap-3 mt-1">
                              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${BAR_STYLES.pending.dot}`}
                                />
                                <span>A receber</span>
                              </span>
                              <span className="text-xs font-semibold tabular-nums text-[#FAFAFA]">
                                {formatCurrencyByCode(
                                  bucket.pendingIncomes || 0,
                                  currency
                                )}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {showIncomes && (
                        <div
                          data-dashboard-fin-bar={isRevealed ? 'incomes' : 'locked'}
                          style={{
                            height: `${incomePct}%`,
                            transform:
                              isRevealed && barsRisen
                                ? 'scaleY(1)'
                                : 'scaleY(0)',
                            transformOrigin: 'bottom',
                            transitionProperty:
                              'transform, opacity, border-color, background-color',
                            transitionDuration:
                              !isRevealed || reducedMotion ? '0ms' : '620ms',
                            transitionTimingFunction:
                              'cubic-bezier(0.22, 1, 0.36, 1)',
                            transitionDelay:
                              isRevealed && barsRisen && !reducedMotion
                                ? `${idx * 45}ms`
                                : '0ms',
                          }}
                          className={`${
                            showExpenses
                              ? 'w-1/2 max-w-[22px]'
                              : 'w-full max-w-[40px]'
                          } rounded-t-[3px] relative overflow-hidden ${
                            isRevealed ? BAR_STYLES.incomes.bar : BAR_STYLES.locked.bar
                          }`}
                        >
                          <div
                            data-dashboard-fin-bar-cap={isRevealed ? 'incomes' : 'locked'}
                            className={`absolute inset-x-0 top-0 h-[2px] ${
                              isRevealed ? BAR_STYLES.incomes.cap : BAR_STYLES.locked.cap
                            }`}
                          />
                        </div>
                      )}

                      {showExpenses && (
                        <div
                          data-dashboard-fin-bar={isRevealed ? 'expenses' : 'locked'}
                          style={{
                            height: `${expensePct}%`,
                            transform:
                              isRevealed && barsRisen
                                ? 'scaleY(1)'
                                : 'scaleY(0)',
                            transformOrigin: 'bottom',
                            transitionProperty:
                              'transform, opacity, border-color, background-color',
                            transitionDuration:
                              !isRevealed || reducedMotion ? '0ms' : '620ms',
                            transitionTimingFunction:
                              'cubic-bezier(0.22, 1, 0.36, 1)',
                            transitionDelay:
                              isRevealed && barsRisen && !reducedMotion
                                ? `${idx * 45 + (showIncomes ? 25 : 0)}ms`
                                : '0ms',
                          }}
                          className={`${
                            showIncomes
                              ? 'w-1/2 max-w-[22px]'
                              : 'w-full max-w-[40px]'
                          } rounded-t-[3px] relative overflow-hidden ${
                            isRevealed ? BAR_STYLES.expenses.bar : BAR_STYLES.locked.bar
                          }`}
                        >
                          <div
                            data-dashboard-fin-bar-cap={isRevealed ? 'expenses' : 'locked'}
                            className={`absolute inset-x-0 top-0 h-[2px] ${
                              isRevealed ? BAR_STYLES.expenses.cap : BAR_STYLES.locked.cap
                            }`}
                          />
                        </div>
                      )}

                      {showBalance && (
                        <div
                          data-dashboard-fin-bar={isRevealed ? balanceTone : 'locked'}
                          style={{
                            height: `${balancePct}%`,
                            transform:
                              isRevealed && barsRisen
                                ? 'scaleY(1)'
                                : 'scaleY(0)',
                            transformOrigin: 'bottom',
                            transitionProperty:
                              'transform, opacity, border-color, background-color',
                            transitionDuration:
                              !isRevealed || reducedMotion ? '0ms' : '620ms',
                            transitionTimingFunction:
                              'cubic-bezier(0.22, 1, 0.36, 1)',
                            transitionDelay:
                              isRevealed && barsRisen && !reducedMotion
                                ? `${idx * 45}ms`
                                : '0ms',
                          }}
                          className={`w-full max-w-[40px] rounded-t-[3px] relative overflow-hidden ${
                            isRevealed ? balanceStyle.bar : BAR_STYLES.locked.bar
                          }`}
                        >
                          <div
                            data-dashboard-fin-bar-cap={
                              isRevealed ? balanceTone : 'locked'
                            }
                            className={`absolute inset-x-0 top-0 h-[2px] ${
                              isRevealed ? balanceStyle.cap : BAR_STYLES.locked.cap
                            }`}
                          />
                        </div>
                      )}

                      {showPending && (
                        <div
                          data-dashboard-fin-bar={isRevealed ? 'pending' : 'locked'}
                          style={{
                            height: `${pendingPct}%`,
                            transform:
                              isRevealed && barsRisen
                                ? 'scaleY(1)'
                                : 'scaleY(0)',
                            transformOrigin: 'bottom',
                            transitionProperty:
                              'transform, opacity, border-color, background-color',
                            transitionDuration:
                              !isRevealed || reducedMotion ? '0ms' : '620ms',
                            transitionTimingFunction:
                              'cubic-bezier(0.22, 1, 0.36, 1)',
                            transitionDelay:
                              isRevealed && barsRisen && !reducedMotion
                                ? `${idx * 45}ms`
                                : '0ms',
                          }}
                          className={`w-full max-w-[40px] rounded-t-[3px] relative overflow-hidden ${
                            isRevealed ? BAR_STYLES.pending.bar : BAR_STYLES.locked.bar
                          }`}
                        >
                          <div
                            data-dashboard-fin-bar-cap={
                              isRevealed ? 'pending' : 'locked'
                            }
                            className={`absolute inset-x-0 top-0 h-[2px] ${
                              isRevealed ? BAR_STYLES.pending.cap : BAR_STYLES.locked.cap
                            }`}
                          />
                        </div>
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
          ) : (
            /* 4 Monthly Columns (Dashboard Composition Mode) */
            <div className="relative z-[1] grid grid-cols-4 gap-3 sm:gap-5 items-end">
              {metrics.map((metric, idx) => {
                const barTone = resolveBarTone(metric, isRevealed);
                const toneStyle = BAR_STYLES[barTone] || BAR_STYLES.locked;
                const rawVal = isRevealed ? Number(metric?.value) || 0 : 0;
                const heightPct = isRevealed ? computeHeightPct(rawVal) : 0;

                const isActive = isRevealed && activeMetricKey === metric.key;
                const isDimmed =
                  isRevealed &&
                  activeMetricKey !== null &&
                  activeMetricKey !== metric.key;

                const showTopValueLabel = isRevealed;
                const displayCompact = showTopValueLabel
                  ? formatCompactCurrency(metric.animatedValue ?? 0, currency)
                  : '—';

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
                        showTopValueLabel
                          ? isActive
                            ? 'text-[#FAFAFA]'
                            : 'text-[#A1A1AA]'
                          : 'text-transparent select-none'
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
                            isRevealed && barsRisen
                              ? 'scaleY(1)'
                              : 'scaleY(0)',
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
          )}
        </div>
      </div>
    </div>
  );
}
