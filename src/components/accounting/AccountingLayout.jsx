import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FileText,
  Scale,
  Wallet,
  X,
} from 'lucide-react';
import Incomes from './Incomes';
import Expenses from './Expenses';
import CashFlow from './CashFlow';
import BankStatements from './BankStatements';
import TalentStatements from './TalentStatements';
import { useAccounting } from '../../context/AccountingContext';
import { formatCurrencyByCode } from '../../utils/accountingLedger';
import { stripEmojis } from '../../utils/fichaValidation';

const LEFT_TABS = [
  { key: 'entradas', label: 'Entradas', Icon: ArrowDown },
  { key: 'saidas', label: 'Saídas', Icon: ArrowUp },
  { key: 'fluxo', label: 'Fluxo de Caixa', Icon: Scale },
];

const RIGHT_TABS = [
  { key: 'extratos-bancarios', label: 'Extratos Bancários', Icon: FileText },
  { key: 'extratos-talentos', label: 'Extratos Talentos', Icon: FileText },
];

export default function AccountingLayout({
  talents = [],
  contactsData = null,
}) {
  const { ledger, loading } = useAccounting();
  const [activeTab, setActiveTab] = useState('entradas');
  const [kpiCurrency, setKpiCurrency] = useState('BRL');
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const notify = useCallback((message, type = 'success') => {
    const clean = stripEmojis(String(message || '')).trim();
    if (!clean) return;
    setToast({ message: clean, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 4000);
  }, []);

  const totals =
    ledger?.totalsByCurrency?.[kpiCurrency] ||
    ledger?.totalsByCurrency?.BRL || {
      currentBalance: 0,
      totalIncomes: 0,
      totalExpenses: 0,
    };

  return (
    <div className="w-full space-y-6 pb-12 select-none">
      {/* Editorial Header + Live Balance & KPI Cards */}
      <header className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="border-l-2 border-white pl-4">
          <h1 className="font-serif text-3xl text-[#F4F4F5] tracking-tight">
            Contabilidade
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Entradas, saídas, fluxo de caixa e extratos sincronizados em tempo real
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="bg-[#141417] border border-[#27272A] rounded-xl px-4 py-2.5 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-bold text-[#F4F4F5] leading-none tabular-nums">
                  {formatCurrencyByCode(totals.currentBalance || 0, kpiCurrency)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setKpiCurrency((prev) =>
                      prev === 'BRL' ? 'USD' : prev === 'USD' ? 'EUR' : 'BRL'
                    )
                  }
                  title="Alternar moeda dos KPIs"
                  className="px-1.5 py-0.5 rounded bg-[#09090B] border border-[#27272A] text-[10px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                >
                  {kpiCurrency}
                </button>
              </div>
              <div className="text-[11px] text-[#A1A1AA] mt-1">Saldo atual</div>
            </div>
          </div>

          <div className="bg-[#141417] border border-[#27272A] rounded-xl px-4 py-2.5 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-emerald-400 shrink-0">
              <ArrowDown className="w-4 h-4" />
            </div>
            <div>
              <div className="text-lg font-bold text-[#F4F4F5] leading-none tabular-nums">
                {formatCurrencyByCode(totals.totalIncomes || 0, kpiCurrency)}
              </div>
              <div className="text-[11px] text-[#A1A1AA] mt-1">Entradas</div>
            </div>
          </div>

          <div className="bg-[#141417] border border-[#27272A] rounded-xl px-4 py-2.5 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-red-400 shrink-0">
              <ArrowUp className="w-4 h-4" />
            </div>
            <div>
              <div className="text-lg font-bold text-[#F4F4F5] leading-none tabular-nums">
                {formatCurrencyByCode(totals.totalExpenses || 0, kpiCurrency)}
              </div>
              <div className="text-[11px] text-[#A1A1AA] mt-1">Saídas</div>
            </div>
          </div>
        </div>
      </header>

      {/* Sub-navigation Pills */}
      <nav className="bg-[#141417] border border-[#27272A] p-1 rounded-xl flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {LEFT_TABS.map(({ key, label, Icon }) => {
            const isActive = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-3.5 py-2 rounded-lg inline-flex items-center gap-2 text-xs transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#27272A] text-white border border-zinc-600/60 font-medium'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.03] border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {RIGHT_TABS.map(({ key, label, Icon }) => {
            const isActive = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-3.5 py-2 rounded-lg inline-flex items-center gap-2 text-xs transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#27272A] text-white border border-zinc-600/60 font-medium'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.03] border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Active Accounting Submodule */}
      {activeTab === 'entradas' && (
        <Incomes
          isLoading={loading}
          talents={talents}
          contactsData={contactsData}
          onNotify={notify}
        />
      )}
      {activeTab === 'saidas' && (
        <Expenses
          isLoading={loading}
          talents={talents}
          contactsData={contactsData}
          onNotify={notify}
        />
      )}
      {activeTab === 'fluxo' && (
        <CashFlow isLoading={loading} onNotify={notify} />
      )}
      {activeTab === 'extratos-bancarios' && (
        <BankStatements
          isLoading={loading}
          talents={talents}
          onNotify={notify}
        />
      )}
      {activeTab === 'extratos-talentos' && (
        <TalentStatements
          isLoading={loading}
          talents={talents}
          onNotify={notify}
        />
      )}

      {/* Toast Notification */}
      {toast ? (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl border shadow-2xl flex items-center gap-2.5 text-xs font-medium animate-content-fade ${
            toast.type === 'error'
              ? 'bg-[#141417] border-red-500/40 text-red-400'
              : 'bg-[#141417] border-emerald-500/40 text-emerald-400'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span className="flex-1 text-[#F4F4F5]">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
