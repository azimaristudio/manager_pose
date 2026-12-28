import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Maximize2, Minimize2, Wallet } from 'lucide-react';
import {
  formatCurrencyByCode,
  normalizeCurrencyCode,
} from '../../utils/accountingLedger';
import { useRollingCurrencyCounters } from '../../hooks/useFinancialAnimations';
import DashboardFinancialChart from './DashboardFinancialChart';

const CURRENCY_ORDER = ['BRL', 'USD', 'EUR'];

function getMaskedCurrencyLabel(code) {
  if (code === 'USD') return '$ ••••';
  if (code === 'EUR') return '€ ••••';
  return 'R$ ••••';
}

export default function DashboardFinancialWidget({
  ledger,
  defaultCurrency = 'BRL',
  agencyName = 'Évora Models',
  onOpenAccounting,
  colSpan = 12,
  density = 'compact',
  isExpanded = false,
  onToggleExpand,
  isEditMode = false,
}) {
  const [isRevealed, setIsRevealed] = useState(false);
  const [activeMetricKey, setActiveMetricKey] = useState(null);
  const [currency, setCurrency] = useState(() =>
    normalizeCurrencyCode(defaultCurrency)
  );

  useEffect(() => {
    setCurrency(normalizeCurrencyCode(defaultCurrency));
  }, [defaultCurrency]);

  const handleCycleCurrency = useCallback(() => {
    setCurrency((prev) => {
      const idx = CURRENCY_ORDER.indexOf(prev);
      return CURRENCY_ORDER[(idx + 1) % CURRENCY_ORDER.length];
    });
  }, []);

  const { currentBalance, totalIncomes, totalExpenses, pendingIncomes } =
    useMemo(() => {
      const bucket =
        ledger?.totalsByCurrency?.[currency] ||
        ledger?.totalsByCurrency?.BRL ||
        {};
      return {
        currentBalance: Number(bucket.currentBalance) || 0,
        totalIncomes: Number(bucket.totalIncomes) || 0,
        totalExpenses: Number(bucket.totalExpenses) || 0,
        pendingIncomes: Number(bucket.pendingIncomes) || 0,
      };
    }, [ledger, currency]);

  const counterTargets = useMemo(
    () => ({
      balance: currentBalance,
      incomes: totalIncomes,
      expenses: totalExpenses,
      pending: pendingIncomes,
    }),
    [currentBalance, totalIncomes, totalExpenses, pendingIncomes]
  );

  const animatedValues = useRollingCurrencyCounters(counterTargets, {
    active: isRevealed,
    durationMs: 700,
    staggerMs: 75,
  });

  const handleHide = useCallback(() => {
    setIsRevealed(false);
    setActiveMetricKey(null);
  }, []);

  const metrics = useMemo(
    () => [
      {
        key: 'balance',
        label: 'Saldo atual',
        detailLabel: 'Saldo consolidado',
        value: isRevealed ? currentBalance : 0,
        animatedValue: isRevealed ? animatedValues.balance ?? 0 : 0,
        kpiValueClass: !isRevealed
          ? 'text-[#A1A1AA]'
          : currentBalance < 0
          ? 'text-rose-400'
          : 'text-[#F4F4F5]',
        dotClass: !isRevealed
          ? 'bg-zinc-500'
          : currentBalance < 0
          ? 'bg-rose-400'
          : 'bg-slate-300',
      },
      {
        key: 'incomes',
        label: 'Entradas',
        detailLabel: 'Receitas confirmadas',
        value: isRevealed ? totalIncomes : 0,
        animatedValue: isRevealed ? animatedValues.incomes ?? 0 : 0,
        kpiValueClass: !isRevealed ? 'text-[#A1A1AA]' : 'text-emerald-400',
        dotClass: !isRevealed ? 'bg-zinc-500' : 'bg-emerald-400',
      },
      {
        key: 'expenses',
        label: 'Saídas',
        detailLabel: 'Despesas registradas',
        value: isRevealed ? totalExpenses : 0,
        animatedValue: isRevealed ? animatedValues.expenses ?? 0 : 0,
        kpiValueClass: !isRevealed ? 'text-[#A1A1AA]' : 'text-rose-400',
        dotClass: !isRevealed ? 'bg-zinc-500' : 'bg-rose-400',
      },
      {
        key: 'pending',
        label: 'A receber',
        detailLabel: 'Previsto em aberto',
        value: isRevealed ? pendingIncomes : 0,
        animatedValue: isRevealed ? animatedValues.pending ?? 0 : 0,
        kpiValueClass: !isRevealed ? 'text-[#A1A1AA]' : 'text-amber-400',
        dotClass: !isRevealed ? 'bg-zinc-500' : 'bg-amber-400',
      },
    ],
    [
      currentBalance,
      totalIncomes,
      totalExpenses,
      pendingIncomes,
      isRevealed,
      animatedValues,
    ]
  );

  const isWide = colSpan >= 8;
  const isCompact = !isExpanded && density === 'compact';

  return (
    <section
      aria-label="Resumo Financeiro"
      className={`h-full flex flex-col bg-[#141417] border border-[#27272A] rounded-2xl ${
        isCompact ? 'p-4 space-y-3' : 'p-4 sm:p-5 space-y-4'
      }`}
    >
      {/* Header Row (always crisp and accessible) */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <button
          type="button"
          onClick={onOpenAccounting}
          className="flex items-center gap-3 min-w-0 text-left group cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0 group-hover:border-zinc-500 transition-colors">
            <Wallet className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-medium text-[#FAFAFA] leading-snug group-hover:underline decoration-zinc-500 underline-offset-4">
              Resumo Financeiro
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              {agencyName} • Totais sincronizados com Contabilidade ({currency})
            </p>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCycleCurrency}
            title="Alternar moeda exibida"
            data-financial-currency-toggle="true"
            className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-semibold text-[#F4F4F5] tabular-nums transition-colors cursor-pointer"
          >
            {currency}
          </button>

          {isRevealed && (
            <button
              type="button"
              onClick={handleHide}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Ocultar</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAccounting}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] text-xs font-medium text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
          >
            <span>Abrir Contabilidade</span>
            <ArrowRight className="w-3.5 h-3.5" />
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

      {/* Protected Body with Privacy Shield */}
      <div className="relative rounded-xl flex-1">
        <div
          aria-hidden={!isRevealed}
          className={`grid ${
            isWide ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'
          } gap-3.5 items-stretch transition-all duration-300 ${
            isRevealed
              ? 'grayscale-0 blur-0 opacity-100'
              : 'grayscale blur-sm select-none pointer-events-none opacity-80'
          }`}
        >
          {/* Left 2x2 KPI Readouts */}
          <div className={`${isWide ? 'lg:col-span-5' : ''} grid grid-cols-2 gap-2.5`}>
            {metrics.map((metric) => {
              const isActive = isRevealed && activeMetricKey === metric.key;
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
                    {isRevealed
                      ? formatCurrencyByCode(
                          animatedValues[metric.key] ?? 0,
                          currency
                        )
                      : getMaskedCurrencyLabel(currency)}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Executive 4-Column Monthly Chart */}
          <div className={`${isWide ? 'lg:col-span-7' : ''} min-w-0`}>
            <DashboardFinancialChart
              metrics={metrics}
              isRevealed={isRevealed}
              activeMetricKey={activeMetricKey}
              onActiveMetricChange={setActiveMetricKey}
              currency={currency}
              compact={isCompact}
            />
          </div>
        </div>

        {/* Privacy Shield Overlay */}
        <div
          data-financial-shield="true"
          data-no-card-nav="true"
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
