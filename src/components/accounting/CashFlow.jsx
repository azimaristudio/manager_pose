import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Download, Scale } from 'lucide-react';
import { useAccounting } from '../../context/AccountingContext';
import {
  computeCashFlowSeries,
  formatCurrencyByCode,
} from '../../utils/accountingLedger';
import { exportFilteredAccountingToXlsx } from '../../utils/accountingExcel';

const MONTHS = [
  { value: 'Todos', label: 'Todos os meses' },
  { value: 'Jan', label: 'Janeiro' },
  { value: 'Fev', label: 'Fevereiro' },
  { value: 'Mar', label: 'Março' },
  { value: 'Abr', label: 'Abril' },
  { value: 'Mai', label: 'Maio' },
  { value: 'Jun', label: 'Junho' },
  { value: 'Jul', label: 'Julho' },
  { value: 'Ago', label: 'Agosto' },
  { value: 'Set', label: 'Setembro' },
  { value: 'Out', label: 'Outubro' },
  { value: 'Nov', label: 'Novembro' },
  { value: 'Dez', label: 'Dezembro' },
];

export default function CashFlow({ onNotify, onFilterChange }) {
  const { entries, accounts } = useAccounting();

  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [month, setMonth] = useState('Todos');
  const [flowType, setFlowType] = useState('Realizado');
  const [currency, setCurrency] = useState('BRL');
  const [bankAccountId, setBankAccountId] = useState('Todas as contas');
  const [showGroups, setShowGroups] = useState(false);

  useEffect(() => {
    if (typeof onFilterChange === 'function') {
      onFilterChange({ year, month, flowType, currency, bankAccountId });
    }
  }, [year, month, flowType, currency, bankAccountId, onFilterChange]);

  const series = useMemo(
    () =>
      computeCashFlowSeries({
        entries,
        year,
        month,
        flowType,
        currency,
        bankAccountId,
        showGroups,
      }),
    [entries, year, month, flowType, currency, bankAccountId, showGroups]
  );

  const handleExport = () => {
    if (series.rows.length === 0) {
      onNotify?.('Nenhum lançamento de fluxo de caixa para exportar.', 'error');
      return;
    }
    const columns = [
      { key: 'date', header: 'Data' },
      { key: 'category', header: 'Categoria' },
      { key: 'subCategory', header: 'Subcategoria' },
      { key: 'description', header: 'Descrição' },
      { key: 'inflow', header: 'Entradas' },
      { key: 'outflow', header: 'Saídas' },
    ];
    exportFilteredAccountingToXlsx({
      filename: `fluxo-de-caixa-${year}-${currency}.xlsx`,
      sheetName: 'Fluxo de Caixa',
      columns,
      rows: series.rows,
    });
    onNotify?.(`${series.rows.length} linha(s) exportada(s) para Excel.`);
  };

  return (
    <div className="space-y-4 select-none">
      {/* Filter Card */}
      <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Ano
            </label>
            <div className="relative">
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer tabular-nums"
              >
                <option value="2027">2027</option>
                <option value="2026">2026</option>
                <option value="2025">2025</option>
                <option value="2024">2024</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Mês
            </label>
            <div className="relative">
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
              >
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Tipo
            </label>
            <div className="relative">
              <select
                value={flowType}
                onChange={(e) => setFlowType(e.target.value)}
                className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
              >
                <option value="Realizado">Realizado</option>
                <option value="Previsto">Previsto</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Moeda
            </label>
            <div className="relative">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
              >
                <option value="BRL">BRL</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5 lg:col-span-2">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Conta bancária
            </label>
            <div className="relative">
              <select
                value={bankAccountId}
                onChange={(e) => setBankAccountId(e.target.value)}
                className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
              >
                <option value="Todas as contas">Todas as contas</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-[#27272A] flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer">
            <input
              type="checkbox"
              checked={showGroups}
              onChange={(e) => setShowGroups(e.target.checked)}
              className="w-4 h-4 rounded accent-[#FAFAFA] cursor-pointer"
            />
            <span>Mostrar grupos por categoria</span>
          </label>

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Exportar Excel</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-[#141417] border border-[#27272A] rounded-xl p-4">
          <div className="text-[11px] text-[#A1A1AA]">
            Entradas ({flowType})
          </div>
          <div className="text-lg font-semibold text-emerald-400 mt-1 tabular-nums">
            {formatCurrencyByCode(series.totalIncomes, currency)}
          </div>
        </div>
        <div className="bg-[#141417] border border-[#27272A] rounded-xl p-4">
          <div className="text-[11px] text-[#A1A1AA]">
            Saídas ({flowType})
          </div>
          <div className="text-lg font-semibold text-red-400 mt-1 tabular-nums">
            {formatCurrencyByCode(series.totalExpenses, currency)}
          </div>
        </div>
        <div className="bg-[#141417] border border-[#27272A] rounded-xl p-4">
          <div className="text-[11px] text-[#A1A1AA]">Resultado líquido</div>
          <div
            className={`text-lg font-semibold mt-1 tabular-nums ${
              series.netFlow >= 0 ? 'text-[#F4F4F5]' : 'text-red-400'
            }`}
          >
            {formatCurrencyByCode(series.netFlow, currency)}
          </div>
        </div>
      </div>

      {series.rows.length === 0 ? (
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl py-16 px-6 flex flex-col items-center justify-center text-center animate-content-fade">
          <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] mb-4">
            <Scale className="w-5 h-5" />
          </div>
          <h3 className="font-serif text-lg font-medium text-[#F4F4F5]">
            Nenhum lançamento de fluxo de caixa
          </h3>
          <p className="text-xs text-[#A1A1AA] mt-1.5 max-w-md leading-relaxed">
            Não há movimentações financeiras {flowType.toLowerCase()}s para o
            período e conta selecionados.
          </p>
        </div>
      ) : (
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto whitespace-nowrap">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="bg-[#09090B]/70 border-b border-[#27272A] text-[11px] uppercase tracking-wider text-[#A1A1AA] font-medium">
                  <th className="py-3 px-4">Data</th>
                  <th className="py-3 px-4">Categoria</th>
                  <th className="py-3 px-4">Subcategoria</th>
                  <th className="py-3 px-4">Descrição</th>
                  <th className="py-3 px-4 text-right">Entradas</th>
                  <th className="py-3 px-4 text-right">Saídas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272A]/70 text-xs text-[#F4F4F5]">
                {series.rows.map((row) => (
                  <tr
                    key={row.key}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3 px-4 text-[#A1A1AA] tabular-nums">
                      {showGroups ? `${row.count} lanç.` : row.date}
                    </td>
                    <td className="py-3 px-4 font-medium">{row.category}</td>
                    <td className="py-3 px-4 text-[#A1A1AA]">
                      {row.subCategory}
                    </td>
                    <td className="py-3 px-4 max-w-[260px] truncate">
                      {row.description}
                    </td>
                    <td className="py-3 px-4 text-right text-emerald-400 tabular-nums font-medium">
                      {row.inflow > 0
                        ? formatCurrencyByCode(row.inflow, currency)
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right text-red-400 tabular-nums font-medium">
                      {row.outflow > 0
                        ? formatCurrencyByCode(row.outflow, currency)
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
