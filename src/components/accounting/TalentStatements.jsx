import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Upload,
} from 'lucide-react';
import { TableRowSkeleton } from '../ui/Skeleton';
import NewEntryModal from './modals/NewEntryModal';
import AccountingImportModal from './modals/AccountingImportModal';
import TalentStatementDetailDrawer from './modals/TalentStatementDetailDrawer';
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
  parseAccountingAmount,
} from '../../utils/accountingLedger';
import { exportFilteredAccountingToXlsx } from '../../utils/accountingExcel';
import { stripEmojis } from '../../utils/fichaValidation';

const PAGE_SIZE = 10;

function getInitials(name) {
  const clean = String(name || 'T').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function TalentStatements({
  isLoading: externalLoading,
  talents = [],
  onNotify,
}) {
  const { ledger, loading, saveTalentStatement } = useAccounting();

  const [talentStatus, setTalentStatus] = useState('Ativo');
  const [currency, setCurrency] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [drawerStatement, setDrawerStatement] = useState(null);
  const [isNewStatementOpen, setIsNewStatementOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [newEntryState, setNewEntryState] = useState({
    open: false,
    mode: 'entrada',
    talentId: '',
  });

  // New statement modal state
  const [stmtTalentId, setStmtTalentId] = useState('');
  const [stmtPeriod, setStmtPeriod] = useState('Período atual');
  const [stmtCurrency, setStmtCurrency] = useState('BRL');
  const [stmtInitialBalance, setStmtInitialBalance] = useState('0');
  const [stmtSaving, setStmtSaving] = useState(false);
  const [stmtError, setStmtError] = useState('');

  const isLoading = externalLoading ?? loading;

  const filteredStatements = useMemo(() => {
    const q = stripEmojis(searchQuery).trim().toLowerCase();
    const list = Array.isArray(ledger?.talentStatementSummaries)
      ? ledger.talentStatementSummaries
      : [];

    return list.filter((item) => {
      if (talentStatus !== 'Todos') {
        const st = String(item?.status || 'Ativo').toLowerCase();
        if (talentStatus === 'Ativo' && st !== 'ativo') return false;
        if (talentStatus === 'Inativo' && st === 'ativo') return false;
      }
      if (currency !== 'Todos' && (item?.moeda || 'BRL') !== currency) {
        return false;
      }
      if (!q) return true;
      const hay = [item?.talentName, item?.contasBancarias, item?.periodo]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [ledger?.talentStatementSummaries, talentStatus, currency, searchQuery]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredStatements.length / PAGE_SIZE)
  );
  const safePage = Math.min(page, totalPages);
  const pagedStatements = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredStatements.slice(start, start + PAGE_SIZE);
  }, [filteredStatements, safePage]);

  const startIdx =
    filteredStatements.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(safePage * PAGE_SIZE, filteredStatements.length);

  const handleExportExcel = () => {
    if (filteredStatements.length === 0) {
      onNotify?.('Nenhum extrato de talento filtrado para exportar.', 'error');
      return;
    }
    const columns = [
      { key: 'talentName', header: 'Talento' },
      { key: 'contasBancarias', header: 'Contas Bancárias' },
      { key: 'periodo', header: 'Período' },
      { key: 'moeda', header: 'Moeda' },
      { key: 'saldoInicial', header: 'Saldo Inicial' },
      { key: 'liquido', header: 'Líquido' },
      { key: 'outrasEntradas', header: 'Outras Entradas' },
      { key: 'imposto', header: 'Imposto' },
      { key: 'saidas', header: 'Saídas' },
      { key: 'directTalent', header: 'Direct Talent' },
      { key: 'recebido', header: 'Recebido' },
      { key: 'pendente', header: 'Pendente' },
    ];
    const rows = filteredStatements.map((s) => ({
      talentName: s.talentName || 'Talento',
      contasBancarias: s.contasBancarias || '—',
      periodo: s.periodo || '—',
      moeda: s.moeda || 'BRL',
      saldoInicial: s.saldoInicial ?? 0,
      liquido: s.liquido ?? 0,
      outrasEntradas: s.outrasEntradas ?? 0,
      imposto: s.imposto ?? 0,
      saidas: s.saidas ?? 0,
      directTalent: s.directTalent ?? 0,
      recebido: s.recebido ?? 0,
      pendente: s.pendente ?? 0,
    }));
    exportFilteredAccountingToXlsx({
      filename: `extratos-talentos-${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: 'Extratos Talentos',
      columns,
      rows,
    });
    onNotify?.(`${rows.length} extrato(s) exportado(s) para Excel.`);
  };

  const handleSaveNewStatement = async () => {
    setStmtError('');
    if (!stmtTalentId) {
      setStmtError('Selecione um talento.');
      return;
    }
    const selected = (Array.isArray(talents) ? talents : []).find(
      (t) => String(t.id) === String(stmtTalentId)
    );
    const talentName =
      selected?.stageName ||
      selected?.personal?.stageName ||
      selected?.fullName ||
      'Talento';

    setStmtSaving(true);
    try {
      await saveTalentStatement({
        talentId: stmtTalentId,
        talentName,
        periodLabel: stripEmojis(stmtPeriod).trim() || 'Período atual',
        currency: stmtCurrency,
        initialBalance: parseAccountingAmount(stmtInitialBalance, {
          allowNegative: true,
        }),
      });
      setIsNewStatementOpen(false);
      setStmtTalentId('');
      onNotify?.('Extrato do talento salvo com sucesso.');
    } catch (err) {
      setStmtError(err?.message || 'Erro ao criar extrato do talento.');
    } finally {
      setStmtSaving(false);
    }
  };

  return (
    <div className="space-y-4 select-none">
      {/* Toolbar Card */}
      <div className="bg-[#141417] border border-[#27272A] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsNewStatementOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
            <span>Novo extrato</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (pagedStatements[0]) {
                setDrawerStatement(pagedStatements[0]);
              } else {
                onNotify?.('Nenhum extrato disponível para ajustar.', 'error');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Atualizar saldos</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setNewEntryState({
                open: true,
                mode: 'entrada',
                talentId: pagedStatements[0]?.talentId || '',
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Adicionar entradas / saídas</span>
          </button>

          <button
            type="button"
            onClick={() => setIsImportOpen(true)}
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

        {/* Filters & Pagination */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#A1A1AA]">
          <div className="relative w-44">
            <Search className="w-3.5 h-3.5 text-[#A1A1AA] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(stripEmojis(e.target.value));
                setPage(1);
              }}
              placeholder="Buscar talento..."
              className="w-full h-9 pl-8 pr-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
            />
          </div>

          <span>Status</span>
          <div className="relative w-28">
            <select
              value={talentStatus}
              onChange={(e) => {
                setTalentStatus(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
            >
              <option value="Ativo">Ativo</option>
              <option value="Inativo">Inativo</option>
              <option value="Todos">Todos</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <span>Moeda</span>
          <div className="relative w-24">
            <select
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
            >
              <option value="Todos">Todos</option>
              <option value="BRL">BRL</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <span className="px-1 text-xs text-[#A1A1AA] tabular-nums">
            <strong className="text-[#F4F4F5]">{startIdx}</strong> -{' '}
            <strong className="text-[#F4F4F5]">{endIdx}</strong> de{' '}
            <strong className="text-[#F4F4F5]">
              {filteredStatements.length}
            </strong>
          </span>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Página anterior"
              className="p-1.5 rounded-lg border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Próxima página"
              className="p-1.5 rounded-lg border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer disabled:opacity-40"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Talent Statements Table */}
      <div className="bg-[#141417] border border-[#27272A] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto whitespace-nowrap">
          <table className="w-full min-w-[1040px] border-collapse text-left">
            <thead>
              <tr className="bg-[#09090B]/70 border-b border-[#27272A] text-[11px] uppercase tracking-wider text-[#A1A1AA] font-medium">
                <th className="py-3 px-4 w-56">Talento</th>
                <th className="py-3 px-3">Contas Bancárias</th>
                <th className="py-3 px-3">Período</th>
                <th className="py-3 px-3 text-right">Saldo Inicial</th>
                <th className="py-3 px-3 text-right">Líquido</th>
                <th className="py-3 px-3 text-right">Outras Entradas</th>
                <th className="py-3 px-3 text-right">Imposto</th>
                <th className="py-3 px-3 text-right">Saídas</th>
                <th className="py-3 px-3 text-right">Direct Talent</th>
                <th className="py-3 px-3 text-right">Recebido</th>
                <th className="py-3 px-4 text-right">Pendente</th>
              </tr>
            </thead>
            {isLoading ? (
              <tbody>
                <TableRowSkeleton columns={11} rows={5} />
              </tbody>
            ) : pagedStatements.length > 0 ? (
              <tbody className="divide-y divide-[#27272A]/70 text-xs text-[#F4F4F5]">
                {pagedStatements.map((item) => {
                  const curr = item?.moeda || 'BRL';
                  const contas = item?.contasBancarias || '—';
                  const recebido = Number(item?.recebido ?? 0);
                  const pendente = Number(item?.pendente ?? 0);

                  return (
                    <tr
                      key={item.talentId}
                      onClick={() => setDrawerStatement(item)}
                      className="hover:bg-white/[0.02] transition-colors cursor-pointer animate-content-fade"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full border border-[#27272A] bg-[#09090B] flex items-center justify-center shrink-0">
                            <span className="text-[11px] font-serif font-medium text-[#F4F4F5]">
                              {getInitials(item?.talentName)}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[#F4F4F5] truncate">
                              {item?.talentName || 'Talento'}
                            </div>
                            <div className="text-[10px] text-[#A1A1AA]">
                              {(item?.linkedEntries || []).length} lançamento(s)
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-[#A1A1AA] max-w-[200px] truncate">
                        {contas}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#A1A1AA] tabular-nums">
                        {item?.periodo || 'Período atual'}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[#A1A1AA] tabular-nums">
                        {formatCurrencyByCode(item?.saldoInicial ?? 0, curr)}
                      </td>
                      <td className="py-3.5 px-3 text-right tabular-nums">
                        {item?.liquido
                          ? formatCurrencyByCode(item.liquido, curr)
                          : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[#A1A1AA] tabular-nums">
                        {item?.outrasEntradas
                          ? formatCurrencyByCode(item.outrasEntradas, curr)
                          : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[#A1A1AA] tabular-nums">
                        {item?.imposto
                          ? formatCurrencyByCode(item.imposto, curr)
                          : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right text-red-400 tabular-nums">
                        {item?.saidas
                          ? formatCurrencyByCode(item.saidas, curr)
                          : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[#A1A1AA] tabular-nums">
                        {item?.directTalent
                          ? formatCurrencyByCode(item.directTalent, curr)
                          : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right text-emerald-400 tabular-nums font-medium">
                        {formatCurrencyByCode(recebido, curr)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-[#F4F4F5] tabular-nums">
                        {formatCurrencyByCode(pendente, curr)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            ) : null}
          </table>
        </div>

        {/* Centered Empty State OUTSIDE overflow-x-auto */}
        {!isLoading && pagedStatements.length === 0 && (
          <div className="py-14 px-6 flex flex-col items-center justify-center text-center animate-content-fade">
            <div className="w-11 h-11 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] mb-3">
              <FileText className="w-5 h-5" />
            </div>
            <p className="text-xs font-medium text-[#F4F4F5]">
              Nenhum extrato de talento encontrado para os filtros aplicados.
            </p>
          </div>
        )}

        <div className="px-5 py-4 bg-[#09090B]/30 border-t border-[#27272A] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#A1A1AA]">
          <span>* Clique em um talento para abrir o extrato completo e conciliar</span>
          <span>** Valor pago diretamente ao talento pelo cliente (Direct Talent)</span>
        </div>
      </div>

      {/* Drawers & Modals */}
      <TalentStatementDetailDrawer
        statement={drawerStatement}
        isOpen={Boolean(drawerStatement)}
        onClose={() => setDrawerStatement(null)}
        onOpenNewEntry={(mode, tId) =>
          setNewEntryState({ open: true, mode, talentId: tId })
        }
        onNotify={onNotify}
      />

      <NewEntryModal
        isOpen={newEntryState.open}
        onClose={() =>
          setNewEntryState({ open: false, mode: 'entrada', talentId: '' })
        }
        mode={newEntryState.mode}
        initialTalentId={newEntryState.talentId}
        talents={talents}
        onSuccess={(msg) => onNotify?.(msg)}
      />

      <AccountingImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        targetType="extratos-talentos"
        talents={talents}
        onSuccess={(msg) => onNotify?.(msg)}
      />

      <AccountingModalShell
        isOpen={isNewStatementOpen}
        onClose={() => setIsNewStatementOpen(false)}
        title="Novo extrato de talento"
        subtitle="Configure saldo inicial e período de fechamento do talento"
        maxWidth="max-w-md"
        errorMsg={stmtError}
        busy={stmtSaving}
        onSubmit={handleSaveNewStatement}
        submitLabel="Salvar extrato"
      >
        <div className="space-y-4">
          <div>
            <label className={ACCOUNTING_LABEL_CLASS}>Talento *</label>
            <div className="relative">
              <select
                value={stmtTalentId}
                onChange={(e) => setStmtTalentId(e.target.value)}
                className={ACCOUNTING_SELECT_CLASS}
              >
                <option value="">Selecione um talento</option>
                {(Array.isArray(talents) ? talents : []).map((t) => {
                  const label =
                    t?.stageName ||
                    t?.personal?.stageName ||
                    t?.fullName ||
                    'Talento';
                  return (
                    <option key={t.id} value={t.id}>
                      {label}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className={ACCOUNTING_LABEL_CLASS}>Período</label>
            <input
              type="text"
              value={stmtPeriod}
              onChange={(e) => setStmtPeriod(stripEmojis(e.target.value))}
              placeholder="Ex.: Out/2026"
              className={ACCOUNTING_INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={ACCOUNTING_LABEL_CLASS}>Moeda</label>
              <div className="relative">
                <select
                  value={stmtCurrency}
                  onChange={(e) => setStmtCurrency(e.target.value)}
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
                value={stmtInitialBalance}
                onChange={(e) =>
                  setStmtInitialBalance(stripEmojis(e.target.value))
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
