import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  Download,
  FileText,
  Landmark,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import TransferModal from './modals/TransferModal';
import NewEntryModal from './modals/NewEntryModal';
import AccountingImportModal from './modals/AccountingImportModal';
import BankStatementDetailDrawer from './modals/BankStatementDetailDrawer';
import {
  ACCOUNTING_CURRENCIES,
  ACCOUNTING_INPUT_CLASS,
  ACCOUNTING_LABEL_CLASS,
  ACCOUNTING_SELECT_CLASS,
  AccountingModalShell,
} from './modals/AccountingModalShared';
import { useAccounting } from '../../context/AccountingContext';
import {
  formatCurrencyByCode,
  formatDateBrFromIso,
  parseAccountingAmount,
  parseFlexibleAccountingDate,
} from '../../utils/accountingLedger';
import { exportFilteredAccountingToXlsx } from '../../utils/accountingExcel';
import { stripEmojis } from '../../utils/fichaValidation';

const STATEMENT_COLUMNS = [
  'Data',
  'Categoria',
  'Subcategoria',
  'Descrição',
  'Cliente / Fornecedor',
  'Método',
  'Status',
  'Crédito',
  'Débito',
  'Saldo',
];

export default function BankStatements({ talents = [], onNotify }) {
  const { accounts, saveAccount } = useAccounting();

  const [selectedAccountId, setSelectedAccountId] = useState('Todas as contas');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [currency, setCurrency] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');

  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [newEntryState, setNewEntryState] = useState({
    open: false,
    mode: 'entrada',
    accountId: '',
  });
  const [drawerAccount, setDrawerAccount] = useState(null);

  // New Bank Account modal form state
  const [accName, setAccName] = useState('');
  const [accBankName, setAccBankName] = useState('');
  const [accCurrency, setAccCurrency] = useState('BRL');
  const [accInitialBalance, setAccInitialBalance] = useState('0');
  const [accSaving, setAccSaving] = useState(false);
  const [accError, setAccError] = useState('');

  const filteredAccounts = useMemo(() => {
    return (Array.isArray(accounts) ? accounts : []).filter((acc) => {
      if (
        selectedAccountId !== 'Todas as contas' &&
        String(acc.id) !== String(selectedAccountId)
      ) {
        return false;
      }
      if (currency !== 'Todos' && (acc.currency || 'BRL') !== currency) {
        return false;
      }
      return true;
    });
  }, [accounts, selectedAccountId, currency]);

  const movementRows = useMemo(() => {
    const q = stripEmojis(searchQuery).trim().toLowerCase();
    const fromDate = parseFlexibleAccountingDate(dateFrom);
    const toDate = parseFlexibleAccountingDate(dateTo);
    const rows = [];

    filteredAccounts.forEach((acc) => {
      const accCurrency = acc.currency || 'BRL';
      (Array.isArray(acc.entries) ? acc.entries : []).forEach((entry) => {
        if (currency !== 'Todos' && (entry.currency || accCurrency) !== currency) {
          return;
        }
        const entryDate = parseFlexibleAccountingDate(
          entry.paymentDate || entry.referenceDate
        );
        if (fromDate && (!entryDate || entryDate < fromDate)) return;
        if (toDate && (!entryDate || entryDate > toDate)) return;
        if (q) {
          const hay = [
            entry.category,
            entry.subCategory,
            entry.description,
            entry.clientName,
            entry.paymentMethod,
            acc.name,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return;
        }
        rows.push({
          ...entry,
          accountObj: acc,
          resolvedCurrency: entry.currency || accCurrency,
        });
      });
    });

    return rows;
  }, [filteredAccounts, currency, dateFrom, dateTo, searchQuery]);

  const periodBalance = useMemo(
    () =>
      movementRows.reduce(
        (acc, row) => acc + (row.credit || 0) - (row.debit || 0),
        0
      ),
    [movementRows]
  );

  const overallBalance = useMemo(
    () =>
      filteredAccounts.reduce(
        (acc, item) => acc + (Number(item.overallBalance) || 0),
        0
      ),
    [filteredAccounts]
  );

  const displayCurrency = currency === 'Todos' ? 'BRL' : currency;

  const handleExportExcel = () => {
    if (movementRows.length === 0) {
      onNotify?.('Nenhuma movimentação filtrada para exportar.', 'error');
      return;
    }
    const columns = [
      { key: 'date', header: 'Data' },
      { key: 'accountName', header: 'Conta' },
      { key: 'category', header: 'Categoria' },
      { key: 'subCategory', header: 'Subcategoria' },
      { key: 'description', header: 'Descrição' },
      { key: 'clientName', header: 'Cliente / Fornecedor' },
      { key: 'paymentMethod', header: 'Método' },
      { key: 'reconciled', header: 'Conciliado' },
      { key: 'credit', header: 'Crédito' },
      { key: 'debit', header: 'Débito' },
      { key: 'runningBalance', header: 'Saldo' },
    ];
    const rows = movementRows.map((r) => ({
      date: formatDateBrFromIso(r.paymentDate || r.referenceDate),
      accountName: r.accountName || r.accountObj?.name || '',
      category: r.category,
      subCategory: r.subCategory,
      description: r.description,
      clientName: r.clientName,
      paymentMethod: r.paymentMethod,
      reconciled: r.reconciled ? 'Sim' : 'Não',
      credit: r.credit || 0,
      debit: r.debit || 0,
      runningBalance: r.runningBalance || 0,
    }));
    exportFilteredAccountingToXlsx({
      filename: `extratos-bancarios-${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: 'Extratos Bancários',
      columns,
      rows,
    });
    onNotify?.(`${rows.length} movimentação(ões) exportada(s) para Excel.`);
  };

  const handleSaveNewAccount = async () => {
    setAccError('');
    if (!accName.trim()) {
      setAccError('Informe o nome da conta bancária.');
      return;
    }
    setAccSaving(true);
    try {
      await saveAccount({
        name: stripEmojis(accName).trim(),
        bankName: stripEmojis(accBankName).trim(),
        currency: accCurrency,
        initialBalance: parseAccountingAmount(accInitialBalance, {
          allowNegative: true,
        }),
      });
      setAccName('');
      setAccBankName('');
      setAccInitialBalance('0');
      setIsAccountModalOpen(false);
      onNotify?.('Conta bancária cadastrada com sucesso.');
    } catch (err) {
      setAccError(err?.message || 'Erro ao cadastrar conta bancária.');
    } finally {
      setAccSaving(false);
    }
  };

  return (
    <div className="space-y-4 select-none">
      {/* Clickable Account Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {accounts.map((acc) => {
          const curr = acc.currency || 'BRL';
          return (
            <button
              key={acc.id}
              type="button"
              onClick={() => setDrawerAccount(acc)}
              className="text-left bg-[#141417] border border-[#27272A] hover:border-zinc-500/70 rounded-xl p-4 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
                    <Landmark className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F4F4F5] truncate group-hover:underline">
                      {acc.name}
                    </div>
                    <div className="text-[11px] text-[#A1A1AA]">
                      {curr} • {(acc.entries || []).length} movimentação(ões)
                    </div>
                  </div>
                </div>
                <span className="text-sm font-bold text-[#F4F4F5] tabular-nums">
                  {formatCurrencyByCode(acc.overallBalance ?? 0, curr)}
                </span>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#27272A]/80 flex items-center justify-between text-[11px] text-[#A1A1AA]">
                <span>
                  Conciliadas: {acc.reconciledCount ?? 0} • Pendentes:{' '}
                  {acc.pendingCount ?? 0}
                </span>
                <span className="text-[#F4F4F5]">Abrir detalhes →</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Card */}
      <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Conta
            </label>
            <div className="relative">
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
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

          <div className="flex flex-col gap-1.5 min-w-0 w-full overflow-hidden">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              De
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="block w-full min-w-0 max-w-full box-border appearance-none h-9 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] outline-none tabular-nums"
            />
          </div>

          <div className="flex flex-col gap-1.5 min-w-0 w-full overflow-hidden">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Até
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="block w-full min-w-0 max-w-full box-border appearance-none h-9 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] outline-none tabular-nums"
            />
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
                <option value="Todos">Todos</option>
                <option value="BRL">BRL</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Buscar
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(stripEmojis(e.target.value))}
                placeholder="Descrição ou categoria..."
                className="w-full h-9 pl-8 pr-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
              />
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-[#27272A] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsAccountModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova conta bancária</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsTransferModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Transferência</span>
            </button>

            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Importar Excel</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Exportar Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Statements Table & Summary */}
      <div className="bg-[#141417] border border-[#27272A] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto whitespace-nowrap">
          <table className="w-full min-w-[920px] border-collapse text-left">
            <thead>
              <tr className="bg-[#09090B]/70 border-b border-[#27272A] text-[11px] uppercase tracking-wider text-[#A1A1AA] font-medium">
                {STATEMENT_COLUMNS.map((col, idx) => (
                  <th
                    key={col}
                    className={`py-3 px-4 ${idx >= 7 ? 'text-right' : ''}`}
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            {movementRows.length > 0 ? (
              <tbody className="divide-y divide-[#27272A]/70 text-xs text-[#F4F4F5]">
                {movementRows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setDrawerAccount(row.accountObj)}
                    className="hover:bg-white/[0.02] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 text-[#A1A1AA] tabular-nums">
                      {formatDateBrFromIso(row.paymentDate || row.referenceDate)}
                    </td>
                    <td className="py-3 px-4 font-medium">{row.category}</td>
                    <td className="py-3 px-4 text-[#A1A1AA]">
                      {row.subCategory || '—'}
                    </td>
                    <td className="py-3 px-4 max-w-[220px] truncate">
                      {row.description || '—'}
                    </td>
                    <td className="py-3 px-4 text-[#A1A1AA]">
                      {row.clientName || '—'}
                    </td>
                    <td className="py-3 px-4 text-[#A1A1AA]">
                      {row.paymentMethod || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                          row.reconciled
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                            : 'bg-zinc-500/15 text-zinc-300 border-zinc-500/25'
                        }`}
                      >
                        {row.reconciled ? 'Conciliado' : 'Pendente'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right text-emerald-400 tabular-nums">
                      {row.credit > 0
                        ? formatCurrencyByCode(row.credit, row.resolvedCurrency)
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right text-red-400 tabular-nums">
                      {row.debit > 0
                        ? formatCurrencyByCode(row.debit, row.resolvedCurrency)
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">
                      {formatCurrencyByCode(
                        row.runningBalance ?? 0,
                        row.resolvedCurrency
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            ) : null}
          </table>
        </div>

        {/* Centered Empty State OUTSIDE overflow-x-auto */}
        {movementRows.length === 0 && (
          <div className="py-14 px-6 flex flex-col items-center justify-center text-center animate-content-fade">
            <div className="w-11 h-11 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] mb-3">
              <FileText className="w-5 h-5" />
            </div>
            <p className="text-xs font-medium text-[#F4F4F5]">
              Nenhuma movimentação encontrada para esta conta no período.
            </p>
            <p className="text-[11px] text-[#A1A1AA] mt-1">
              Clique em uma conta acima ou importe um extrato para começar.
            </p>
          </div>
        )}

        {/* Summary Footer */}
        <div className="p-5 border-t border-[#27272A] flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#09090B]/30">
          <span className="text-xs text-[#A1A1AA]">
            * Clique em qualquer conta ou movimentação para conciliar e ajustar saldos
          </span>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[#A1A1AA]">Saldo do período:</span>
              <span className="font-semibold text-[#F4F4F5] tabular-nums">
                {formatCurrencyByCode(periodBalance, displayCurrency)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#A1A1AA]">Balanço geral:</span>
              <span
                className={`font-semibold tabular-nums ${
                  overallBalance >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {formatCurrencyByCode(overallBalance, displayCurrency)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Drawers & Modals */}
      <BankStatementDetailDrawer
        account={drawerAccount}
        isOpen={Boolean(drawerAccount)}
        onClose={() => setDrawerAccount(null)}
        onOpenNewEntry={(mode, accId) =>
          setNewEntryState({ open: true, mode, accountId: accId })
        }
        onOpenTransfer={() => setIsTransferModalOpen(true)}
        onNotify={onNotify}
      />

      <NewEntryModal
        isOpen={newEntryState.open}
        onClose={() =>
          setNewEntryState({ open: false, mode: 'entrada', accountId: '' })
        }
        mode={newEntryState.mode}
        initialAccountId={newEntryState.accountId}
        talents={talents}
        onSuccess={(msg) => onNotify?.(msg)}
      />

      <TransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        initialSourceAccountId={drawerAccount?.id || ''}
        onSuccess={(msg) => onNotify?.(msg)}
      />

      <AccountingImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        targetType="extratos-bancarios"
        talents={talents}
        onSuccess={(msg) => onNotify?.(msg)}
      />

      <AccountingModalShell
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        title="Nova conta bancária"
        subtitle="Cadastre uma conta para conciliação e transferências"
        maxWidth="max-w-md"
        errorMsg={accError}
        busy={accSaving}
        onSubmit={handleSaveNewAccount}
        submitLabel="Salvar conta"
      >
        <div className="space-y-4">
          <div>
            <label className={ACCOUNTING_LABEL_CLASS}>Nome da conta *</label>
            <input
              type="text"
              value={accName}
              onChange={(e) => setAccName(stripEmojis(e.target.value))}
              placeholder="Ex.: Itaú — Évora Models"
              className={ACCOUNTING_INPUT_CLASS}
            />
          </div>
          <div>
            <label className={ACCOUNTING_LABEL_CLASS}>Banco / Instituição</label>
            <input
              type="text"
              value={accBankName}
              onChange={(e) => setAccBankName(stripEmojis(e.target.value))}
              placeholder="Ex.: Banco Itaú"
              className={ACCOUNTING_INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={ACCOUNTING_LABEL_CLASS}>Moeda</label>
              <div className="relative">
                <select
                  value={accCurrency}
                  onChange={(e) => setAccCurrency(e.target.value)}
                  className={ACCOUNTING_SELECT_CLASS}
                >
                  {ACCOUNTING_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
            <div>
              <label className={ACCOUNTING_LABEL_CLASS}>Saldo inicial</label>
              <input
                type="text"
                inputMode="decimal"
                value={accInitialBalance}
                onChange={(e) =>
                  setAccInitialBalance(stripEmojis(e.target.value))
                }
                className={`${ACCOUNTING_INPUT_CLASS} text-right tabular-nums`}
              />
            </div>
          </div>
        </div>
      </AccountingModalShell>
    </div>
  );
}
