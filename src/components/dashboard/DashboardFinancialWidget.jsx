import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Wallet } from 'lucide-react';
import { formatCurrencyByCode } from '../../utils/accountingLedger';

const PREVIEW_BAR_HEIGHTS = {
  balance: 68,
  incomes: 82,
  expenses: 46,
  pending: 34,
};

const ZERO_VALUES = {
  balance: 0,
  incomes: 0,
  expenses: 0,
  pending: 0,
};

const METRIC_KEYS = ['balance', 'incomes', 'expenses', 'pending'];
const COUNTER_DURATION_MS = 700;
const STAGGER_DELAY_MS = 75;

function getPrefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function formatCompactBrl(value) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  if (abs >= 1000000) {
    return `${num < 0 ? '-' : ''}R$ ${(abs / 1000000).toFixed(1).replace('.', ',')}M`;
  }
  if (abs >= 1000) {
    return `${num < 0 ? '-' : ''}R$ ${(abs / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return formatCurrencyByCode(num, 'BRL');
}

export default function DashboardFinancialWidget({
  ledger,
  onOpenAccounting,
}) {
  const [isRevealed, setIsRevealed] = useState(false);
  const [activeMetricKey, setActiveMetricKey] = useState(null);
  const [barsRisen, setBarsRisen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [animatedValues, setAnimatedValues] = useState(ZERO_VALUES);
  const counterRafRef = useRef(null);
  const barRafRef = useRef(null);

  const { currentBalance, totalIncomes, totalExpenses, pendingIncomes } =
    useMemo(() => {
      const brl = ledger?.totalsByCurrency?.BRL || {};
      return {
        currentBalance: Number(brl.currentBalance) || 0,
        totalIncomes: Number(brl.totalIncomes) || 0,
        totalExpenses: Number(brl.totalExpenses) || 0,
        pendingIncomes: Number(brl.pendingIncomes) || 0,
      };
    }, [ledger]);

  const cancelAnimations = useCallback(() => {
    if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      if (counterRafRef.current !== null) {
        window.cancelAnimationFrame(counterRafRef.current);
      }
      if (barRafRef.current !== null) {
        window.cancelAnimationFrame(barRafRef.current);
      }
    }
    counterRafRef.current = null;
    barRafRef.current = null;
  }, []);

  useEffect(() => {
    cancelAnimations();

    if (!isRevealed) {
      setBarsRisen(false);
      setAnimatedValues(ZERO_VALUES);
      return cancelAnimations;
    }

    const prefersReduced = getPrefersReducedMotion();
    setReducedMotion(prefersReduced);

    const targets = {
      balance: currentBalance,
      incomes: totalIncomes,
      expenses: totalExpenses,
      pending: pendingIncomes,
    };

    if (prefersReduced || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      setBarsRisen(true);
      setAnimatedValues(targets);
      return cancelAnimations;
    }

    barRafRef.current = window.requestAnimationFrame(() => {
      barRafRef.current = null;
      setBarsRisen(true);
    });

    let startTime = null;
    const step = (timestamp) => {
      if (startTime === null) {
        startTime = timestamp;
      }
      const elapsed = timestamp - startTime;
      const next = {};
      let allDone = true;

      for (let idx = 0; idx < METRIC_KEYS.length; idx += 1) {
        const key = METRIC_KEYS[idx];
        const localElapsed = Math.max(0, elapsed - idx * STAGGER_DELAY_MS);
        const progress = Math.min(1, localElapsed / COUNTER_DURATION_MS);
        const eased = 1 - Math.pow(1 - progress, 3);
        next[key] = targets[key] * eased;
        if (progress < 1) {
          allDone = false;
        }
      }

      if (allDone) {
        counterRafRef.current = null;
        setAnimatedValues(targets);
      } else {
        setAnimatedValues(next);
        counterRafRef.current = window.requestAnimationFrame(step);
      }
    };

    counterRafRef.current = window.requestAnimationFrame(step);

    return cancelAnimations;
  }, [
    isRevealed,
    currentBalance,
    totalIncomes,
    totalExpenses,
    pendingIncomes,
    cancelAnimations,
  ]);

  const handleHide = useCallback(() => {
    cancelAnimations();
    setIsRevealed(false);
    setActiveMetricKey(null);
    setBarsRisen(false);
    setAnimatedValues(ZERO_VALUES);
  }, [cancelAnimations]);

  const { metrics, hasLedgerData, activeMetric } = useMemo(() => {
    const hasData = Boolean(
      (Array.isArray(ledger?.entries) && ledger.entries.length > 0) ||
        currentBalance !== 0 ||
        totalIncomes !== 0 ||
        totalExpenses !== 0 ||
        pendingIncomes !== 0
    );

    const maxAbs = Math.max(
      Math.abs(currentBalance),
      Math.abs(totalIncomes),
      Math.abs(totalExpenses),
      Math.abs(pendingIncomes),
      1
    );

    const computeBarHeight = (key, value) => {
      if (!hasData) return PREVIEW_BAR_HEIGHTS[key] || 30;
      const absVal = Math.abs(value);
      if (absVal === 0) return 6;
      return Math.max(12, Math.round((absVal / maxAbs) * 100));
    };

    const items = [
      {
        key: 'balance',
        label: 'Saldo atual',
        shortLabel: 'Saldo',
        value: currentBalance,
        formatted: formatCurrencyByCode(currentBalance, 'BRL'),
        compact: formatCompactBrl(currentBalance),
        heightPct: computeBarHeight('balance', currentBalance),
        kpiValueClass: 'text-[#F4F4F5]',
        barClass: 'bg-sky-400/90',
        barActiveClass: 'bg-sky-300',
        dotClass: 'bg-sky-400',
      },
      {
        key: 'incomes',
        label: 'Entradas',
        shortLabel: 'Entradas',
        value: totalIncomes,
        formatted: formatCurrencyByCode(totalIncomes, 'BRL'),
        compact: formatCompactBrl(totalIncomes),
        heightPct: computeBarHeight('incomes', totalIncomes),
        kpiValueClass: 'text-emerald-400',
        barClass: 'bg-emerald-400/90',
        barActiveClass: 'bg-emerald-300',
        dotClass: 'bg-emerald-400',
      },
      {
        key: 'expenses',
        label: 'Saídas',
        shortLabel: 'Saídas',
        value: totalExpenses,
        formatted: formatCurrencyByCode(totalExpenses, 'BRL'),
        compact: formatCompactBrl(totalExpenses),
        heightPct: computeBarHeight('expenses', totalExpenses),
        kpiValueClass: 'text-red-400',
        barClass: 'bg-red-400/90',
        barActiveClass: 'bg-red-300',
        dotClass: 'bg-red-400',
      },
      {
        key: 'pending',
        label: 'A receber',
        shortLabel: 'A receber',
        value: pendingIncomes,
        formatted: formatCurrencyByCode(pendingIncomes, 'BRL'),
        compact: formatCompactBrl(pendingIncomes),
        heightPct: computeBarHeight('pending', pendingIncomes),
        kpiValueClass: 'text-amber-400',
        barClass: 'bg-amber-400/90',
        barActiveClass: 'bg-amber-300',
        dotClass: 'bg-amber-400',
      },
    ];

    const selected = items.find((item) => item.key === activeMetricKey) || null;

    return {
      metrics: items,
      hasLedgerData: hasData,
      activeMetric: selected,
    };
  }, [
    ledger,
    currentBalance,
    totalIncomes,
    totalExpenses,
    pendingIncomes,
    activeMetricKey,
  ]);

  return (
    <section
      aria-label="Resumo Financeiro"
      className="bg-[#141417] border border-[#27272A] rounded-2xl p-4 sm:p-5 space-y-4"
    >
      {/* Header Row (always crisp and accessible) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-medium text-[#FAFAFA] leading-tight">
              Resumo Financeiro
            </h2>
            <p className="text-xs text-[#A1A1AA] truncate">
              Totais sincronizados com Contabilidade (BRL)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isRevealed && (
            <button
              type="button"
              onClick={handleHide}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Ocultar</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAccounting}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#27272A] text-xs font-medium text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
          >
            <span>Abrir Contabilidade</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Protected Body with Privacy Shield */}
      <div className="relative rounded-xl">
        <div
          aria-hidden={!isRevealed}
          className={`grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch transition-all duration-300 ${
            isRevealed
              ? 'grayscale-0 blur-0 opacity-100'
              : 'grayscale blur-sm select-none pointer-events-none opacity-80'
          }`}
        >
          {/* Left 2x2 KPI Readouts */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-2.5">
            {metrics.map((metric) => {
              const isActive = activeMetricKey === metric.key;
              return (
                <button
                  key={metric.key}
                  type="button"
                  tabIndex={isRevealed ? 0 : -1}
                  onMouseEnter={() => isRevealed && setActiveMetricKey(metric.key)}
                  onMouseLeave={() => isRevealed && setActiveMetricKey(null)}
                  onFocus={() => isRevealed && setActiveMetricKey(metric.key)}
                  onBlur={() => isRevealed && setActiveMetricKey(null)}
                  className={`text-left bg-[#09090B] border rounded-xl px-3.5 py-3 transition-colors flex flex-col justify-between min-w-0 cursor-default ${
                    isActive
                      ? 'border-zinc-500'
                      : 'border-[#27272A] hover:border-zinc-600'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${metric.dotClass}`}
                    />
                    <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA] truncate">
                      {metric.label}
                    </span>
                  </div>
                  <p
                    className={`text-sm sm:text-base font-semibold mt-1.5 tabular-nums truncate ${metric.kpiValueClass}`}
                  >
                    {formatCurrencyByCode(
                      isRevealed ? animatedValues[metric.key] : 0,
                      'BRL'
                    )}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Compact Interactive Comparison Chart */}
          <div className="lg:col-span-7 bg-[#09090B] border border-[#27272A] rounded-xl p-3.5 sm:p-4 flex flex-col justify-between min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#27272A]">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                Comparativo Financeiro (BRL)
              </span>
              <span className="text-xs font-medium text-[#F4F4F5] tabular-nums">
                {activeMetric
                  ? `${activeMetric.label}: ${activeMetric.formatted}`
                  : hasLedgerData
                  ? 'Passe o cursor para detalhar'
                  : 'Prévia sem lançamentos'}
              </span>
            </div>

            <div className="relative pt-4 pb-1">
              {/* Subtle horizontal reference lines */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-4 bottom-7 flex flex-col justify-between pointer-events-none"
              >
                <div className="border-t border-dashed border-[#27272A] opacity-70" />
                <div className="border-t border-dashed border-[#27272A] opacity-50" />
                <div className="border-t border-[#27272A]" />
              </div>

              <div className="relative z-[1] grid grid-cols-4 gap-3 sm:gap-4 items-end h-28">
                {metrics.map((metric, idx) => {
                  const isActive = activeMetricKey === metric.key;
                  const isDimmed =
                    activeMetricKey !== null && activeMetricKey !== metric.key;
                  const displayCompact = formatCompactBrl(
                    isRevealed ? animatedValues[metric.key] : 0
                  );

                  return (
                    <button
                      key={metric.key}
                      type="button"
                      tabIndex={isRevealed ? 0 : -1}
                      onMouseEnter={() =>
                        isRevealed && setActiveMetricKey(metric.key)
                      }
                      onMouseLeave={() => isRevealed && setActiveMetricKey(null)}
                      onFocus={() =>
                        isRevealed && setActiveMetricKey(metric.key)
                      }
                      onBlur={() => isRevealed && setActiveMetricKey(null)}
                      className={`group h-full flex flex-col justify-end items-center gap-1.5 min-w-0 cursor-pointer transition-opacity duration-200 ${
                        isDimmed ? 'opacity-45' : 'opacity-100'
                      }`}
                    >
                      <span
                        className={`text-[10px] font-medium tabular-nums truncate max-w-full transition-colors ${
                          isActive ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'
                        }`}
                      >
                        {displayCompact}
                      </span>
                      <div className="w-full max-w-[44px] h-16 flex items-end justify-center">
                        <div
                          data-financial-bar={metric.key}
                          style={{
                            height: `${metric.heightPct}%`,
                            transform:
                              isRevealed && barsRisen ? 'scaleY(1)' : 'scaleY(0)',
                            transformOrigin: 'bottom',
                            transitionProperty: 'transform, background-color',
                            transitionDuration:
                              !isRevealed || reducedMotion ? '0ms' : '620ms',
                            transitionTimingFunction:
                              'cubic-bezier(0.22, 1, 0.36, 1)',
                            transitionDelay:
                              isRevealed && barsRisen && !reducedMotion
                                ? `${idx * STAGGER_DELAY_MS}ms`
                                : '0ms',
                          }}
                          className={`w-full rounded-t-lg ${
                            isActive ? metric.barActiveClass : metric.barClass
                          }`}
                        />
                      </div>
                      <span
                        className={`text-[11px] font-medium truncate max-w-full transition-colors ${
                          isActive ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'
                        }`}
                      >
                        {metric.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Privacy Shield Overlay */}
        <div
          data-financial-shield="true"
          aria-hidden={isRevealed}
          className={`absolute inset-0 z-10 flex items-center justify-center rounded-xl backdrop-blur-md bg-[#09090B]/35 transition-opacity duration-300 ${
            isRevealed
              ? 'opacity-0 pointer-events-none'
              : 'opacity-100'
          }`}
        >
          <button
            type="button"
            tabIndex={isRevealed ? -1 : 0}
            onClick={() => setIsRevealed(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold shadow-lg transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Visualizar</span>
          </button>
        </div>
      </div>
    </section>
  );
}
