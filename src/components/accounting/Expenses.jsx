import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Download,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import DirectEntryModal from './modals/DirectEntryModal';
import NewEntryModal from './modals/NewEntryModal';
import TransferModal from './modals/TransferModal';
import ColumnsConfigModal, {
  DEFAULT_ENTRY_COLUMNS,
} from './modals/ColumnsConfigModal';
import AccountingImportModal from './modals/AccountingImportModal';
import { TableRowSkeleton } from '../ui/Skeleton';
import { useAccounting } from '../../context/AccountingContext';
import {
  ACCOUNTING_STATUS_OPTIONS,
  formatCurrencyByCode,
  formatDateBrFromIso,
  formatMonthYearShort,
  getStatusMeta,
} from '../../utils/accountingLedger';
import { exportFilteredAccountingToXlsx } from '../../utils/accountingExcel';
import { stripEmojis } from '../../utils/fichaValidation';
import { formatTitleCase } from '../../utils/textFormatters';
import { formatFirestoreAccountingError } from '../../services/accountingService';

export default function Expenses({
  isLoading: externalLoading,
  talents = [],
  onNotify,
  onFilterChange,
}) {
  const { entries, loading, removeEntry, toggleReconcile } = useAccounting();

  const [activeModal, setActiveModal] = useState(null);
  const [editingEntry, setEditingEntry] = useState(null);
  const [paymentTargetEntry, setPaymentTargetEntry] = useState(null);
  const [selectedStatus, setSelectedStatus] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_ENTRY_COLUMNS);
  const [deletingId, setDeletingId] = useState('');

  useEffect(() => {
    if (typeof onFilterChange === 'function') {
      onFilterChange({ status: selectedStatus, searchQuery });
    }
  }, [selectedStatus, searchQuery, onFilterChange]);

  const isLoading = externalLoading ?? loading;

  const filteredEntries = useMemo(() => {
    const q = stripEmojis(searchQuery).trim().toLowerCase();
    return entries.filter((entry) => {
      if (entry.type !== 'saida') return false;
      if (selectedStatus !== 'Todos' && entry.status !== selectedStatus) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        entry.category,
        entry.subCategory,
        entry.description,
        entry.clientName,
        entry.talentName,
        entry.invoiceNumber,
        entry.accountName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [entries, selectedStatus, searchQuery]);

  const handleExportExcel = () => {
    if (filteredEntries.length === 0) {
      onNotify?.('Nenhuma saída filtrada para exportar.', 'error');
      return;
    }
    const columns = [
      { key: 'status', header: 'Status' },
      { key: 'periodo', header: 'Período' },
      { key: 'category', header: 'Categoria' },
      { key: 'subCategory', header: 'Subcategoria' },
      { key: 'description', header: 'Descrição' },
      { key: 'clientName', header: 'Fornecedor / Cliente' },
      { key: 'talentName', header: 'Talento' },
      { key: 'invoiceNumber', header: 'Invoice' },
      { key: 'currency', header: 'Moeda' },
      { key: 'amountBilled', header: 'Valor Faturado' },
      { key: 'amountSettled', header: 'Pago' },
      { key: 'dueDate', header: 'Vencimento' },
      { key: 'paymentDate', header: 'Dt. Pagamento' },
      { key: 'paymentMethod', header: 'Método' },
      { key: 'accountName', header: 'Conta Bancária' },
    ];
    const rows = filteredEntries.map((e) => ({
      status: e.status,
      periodo: formatMonthYearShort(e.referenceDate),
      category: e.category,
      subCategory: e.subCategory,
      description: e.description,
      clientName: formatTitleCase(e.clientName),
      talentName: formatTitleCase(e.talentName),
      invoiceNumber: e.invoiceNumber,
      currency: e.currency,
      amountBilled: e.amountBilled,
      amountSettled: e.amountSettled,
      dueDate: formatDateBrFromIso(e.dueDate),
      paymentDate: formatDateBrFromIso(e.paymentDate),
      paymentMethod: e.paymentMethod,
      accountName: e.accountName,
    }));
    exportFilteredAccountingToXlsx({
      filename: `saidas-evora-${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: 'Saídas',
      columns,
      rows,
    });
    onNotify?.(`${rows.length} saída(s) exportada(s) para Excel.`);
  };

  const handleDelete = async (entry) => {
    if (!entry?.id || deletingId) return;
    setDeletingId(entry.id);
    try {
      await removeEntry(entry);
      onNotify?.('Saída removida com sucesso.');
    } catch (err) {
      onNotify?.(
        formatFirestoreAccountingError(err) || 'Erro ao remover saída.',
        'error'
      );
    } finally {
      setDeletingId('');
    }
  };

  return (
    <div className="space-y-4 select-none">
      {/* Toolbar Card */}
      <div className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-52">
              <Search className="w-3.5 h-3.5 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(stripEmojis(e.target.value))}
                placeholder="Buscar saída..."
                className="w-full h-9 pl-8 pr-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setActiveModal('columns')}
              title="Configurar colunas"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Colunas</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('import')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Importar Excel</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Exportar Excel</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveModal('transfer')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Transferência</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPaymentTargetEntry(null);
                setActiveModal('direct');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
            >
              <span>Lançamento direto</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingEntry(null);
                setActiveModal('new');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
              <span>Nova saída</span>
            </button>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="pt-3 border-t border-[#27272A] flex flex-wrap items-center gap-2">
          {ACCOUNTING_STATUS_OPTIONS.map((st) => {
            const isActive = selectedStatus === st.value;
            return (
              <button
                key={st.value}
                type="button"
                onClick={() => setSelectedStatus(st.value)}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border transition-all cursor-pointer ${
                  st.pill
                } ${
                  isActive
                    ? 'ring-1 ring-[#FAFAFA]/50'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                <span>{st.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Expenses Data Table */}
      <div className="bg-[#141417] border border-[#27272A] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto whitespace-nowrap">
          <table className="w-full min-w-[960px] border-collapse text-left">
            <thead>
              <tr className="bg-[#09090B]/70 border-b border-[#27272A] text-[11px] uppercase tracking-wider text-[#A1A1AA] font-medium">
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-center">Período</th>
                {visibleColumns.tipo && <th className="py-3 px-3">Tipo</th>}
                {visibleColumns.categoria && (
                  <th className="py-3 px-3">Categoria</th>
                )}
                {visibleColumns.subCategoria && (
                  <th className="py-3 px-3">Subcategoria</th>
                )}
                {visibleColumns.descricao && (
                  <th className="py-3 px-3">Descrição</th>
                )}
                {visibleColumns.cliente && (
                  <th className="py-3 px-3">Fornecedor / Cliente</th>
                )}
                {visibleColumns.usuario && (
                  <th className="py-3 px-3">Usuário</th>
                )}
                {visibleColumns.talento && (
                  <th className="py-3 px-3">Talento</th>
                )}
                {visibleColumns.brutoExtra && (
                  <th className="py-3 px-3 text-right">Bruto / Extra</th>
                )}
                {visibleColumns.fatura && (
                  <th className="py-3 px-3 text-center">Invoice</th>
                )}
                {visibleColumns.valorFaturado && (
                  <th className="py-3 px-3 text-right">Valor Faturado</th>
                )}
                {visibleColumns.dataVencimento && (
                  <th className="py-3 px-3 text-center">Vencimento</th>
                )}
                {visibleColumns.pagamentoRecebido && (
                  <th className="py-3 px-3 text-right">Pago</th>
                )}
                {visibleColumns.metodosPagamento && (
                  <th className="py-3 px-3 text-center">Método</th>
                )}
                {visibleColumns.dataPagamento && (
                  <th className="py-3 px-3 text-center">Dt. Pagamento</th>
                )}
                {visibleColumns.contasBancarias && (
                  <th className="py-3 px-3">Conta Bancária</th>
                )}
                <th className="py-3 px-3 text-right">Ações</th>
              </tr>
            </thead>
            {isLoading ? (
              <tbody>
                <TableRowSkeleton columns={12} rows={5} />
              </tbody>
            ) : filteredEntries.length > 0 ? (
              <tbody className="divide-y divide-[#27272A]/70 text-xs text-[#F4F4F5]">
                {filteredEntries.map((entry) => {
                  const statusMeta = getStatusMeta(entry.status);
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => {
                        setEditingEntry(entry);
                        setActiveModal('new');
                      }}
                      className="hover:bg-white/[0.02] transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${statusMeta.pill}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`}
                          />
                          <span>{entry.status}</span>
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center text-[#A1A1AA] tabular-nums">
                        {formatMonthYearShort(entry.referenceDate)}
                      </td>
                      {visibleColumns.tipo && (
                        <td className="py-3 px-3 text-[#A1A1AA]">
                          {entry.entryKind}
                        </td>
                      )}
                      {visibleColumns.categoria && (
                        <td className="py-3 px-3 font-medium">
                          {entry.category}
                        </td>
                      )}
                      {visibleColumns.subCategoria && (
                        <td className="py-3 px-3 text-[#A1A1AA]">
                          {entry.subCategory || '—'}
                        </td>
                      )}
                      {visibleColumns.descricao && (
                        <td className="py-3 px-3 max-w-[200px] truncate">
                          {entry.description || '—'}
                        </td>
                      )}
                      {visibleColumns.cliente && (
                        <td className="py-3 px-3 text-[#A1A1AA]">
                          {entry.clientName
                            ? formatTitleCase(entry.clientName)
                            : '—'}
                        </td>
                      )}
                      {visibleColumns.usuario && (
                        <td className="py-3 px-3 text-[#A1A1AA]">
                          {entry.createdBy || '—'}
                        </td>
                      )}
                      {visibleColumns.talento && (
                        <td className="py-3 px-3 text-[#F4F4F5]">
                          {entry.talentName
                            ? formatTitleCase(entry.talentName)
                            : '—'}
                        </td>
                      )}
                      {visibleColumns.brutoExtra && (
                        <td className="py-3 px-3 text-right tabular-nums text-[#A1A1AA]">
                          {formatCurrencyByCode(
                            entry.grossAmount,
                            entry.currency
                          )}
                        </td>
                      )}
                      {visibleColumns.fatura && (
                        <td className="py-3 px-3 text-center text-[#A1A1AA]">
                          {entry.invoiceNumber || '—'}
                        </td>
                      )}
                      {visibleColumns.valorFaturado && (
                        <td className="py-3 px-3 text-right font-semibold tabular-nums">
                          {formatCurrencyByCode(
                            entry.amountBilled,
                            entry.currency
                          )}
                        </td>
                      )}
                      {visibleColumns.dataVencimento && (
                        <td className="py-3 px-3 text-center text-[#A1A1AA] tabular-nums">
                          {formatDateBrFromIso(entry.dueDate)}
                        </td>
                      )}
                      {visibleColumns.pagamentoRecebido && (
                        <td className="py-3 px-3 text-right text-red-400 tabular-nums font-medium">
                          {formatCurrencyByCode(
                            entry.amountSettled,
                            entry.currency
                          )}
                        </td>
                      )}
                      {visibleColumns.metodosPagamento && (
                        <td className="py-3 px-3 text-center text-[#A1A1AA]">
                          {entry.paymentMethod || '—'}
                        </td>
                      )}
                      {visibleColumns.dataPagamento && (
                        <td className="py-3 px-3 text-center text-[#A1A1AA] tabular-nums">
                          {formatDateBrFromIso(entry.paymentDate)}
                        </td>
                      )}
                      {visibleColumns.contasBancarias && (
                        <td className="py-3 px-3 text-[#A1A1AA]">
                          {entry.accountName || '—'}
                        </td>
                      )}
                      <td
                        className="py-3 px-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          {entry.status !== 'Pago' && (
                            <button
                              type="button"
                              onClick={() => {
                                setPaymentTargetEntry(entry);
                                setActiveModal('direct');
                              }}
                              title="Registrar pagamento"
                              className="p-1.5 rounded-lg border border-[#27272A] text-emerald-400 hover:bg-emerald-500/10 transition-colors cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await toggleReconcile(
                                  [entry.id],
                                  !entry.reconciled
                                );
                              } catch (err) {
                                onNotify?.(
                                  formatFirestoreAccountingError(err),
                                  'error'
                                );
                              }
                            }}
                            title={
                              entry.reconciled
                                ? 'Conciliado'
                                : 'Marcar como conciliado'
                            }
                            className={`p-1.5 rounded-lg border border-[#27272A] transition-colors cursor-pointer ${
                              entry.reconciled
                                ? 'text-emerald-400 bg-emerald-500/10'
                                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                            }`}
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEntry(entry);
                              setActiveModal('new');
                            }}
                            title="Editar"
                            className="p-1.5 rounded-lg border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === entry.id}
                            onClick={() => handleDelete(entry)}
                            title="Excluir"
                            className="p-1.5 rounded-lg border border-[#27272A] text-[#A1A1AA] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            ) : null}
          </table>
        </div>

        {/* Centered Empty State OUTSIDE overflow-x-auto */}
        {!isLoading && filteredEntries.length === 0 && (
          <div className="py-16 px-6 flex flex-col items-center justify-center text-center animate-content-fade">
            <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] mb-4">
              <Receipt className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-lg font-medium text-[#F4F4F5]">
              Nenhuma saída registrada
            </h3>
            <p className="text-xs text-[#A1A1AA] mt-1.5 max-w-md leading-relaxed">
              Registre repasses de talentos, custos operacionais e despesas ou
              importe uma planilha para manter o controle em dia.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingEntry(null);
                setActiveModal('new');
              }}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nova saída</span>
            </button>
          </div>
        )}
      </div>

      {/* Modais */}
      <DirectEntryModal
        isOpen={activeModal === 'direct'}
        onClose={() => {
          setActiveModal(null);
          setPaymentTargetEntry(null);
        }}
        mode="saida"
        targetEntry={paymentTargetEntry}
        talents={talents}
        onSuccess={(msg) => onNotify?.(msg)}
      />

      <NewEntryModal
        isOpen={activeModal === 'new'}
        onClose={() => {
          setActiveModal(null);
          setEditingEntry(null);
        }}
        mode="saida"
        initialEntry={editingEntry}
        talents={talents}
        onOpenDirectPayment={() => setActiveModal('direct')}
        onSuccess={(msg) => onNotify?.(msg)}
        onError={(msg) => onNotify?.(msg, 'error')}
      />

      <TransferModal
        isOpen={activeModal === 'transfer'}
        onClose={() => setActiveModal(null)}
        onSuccess={(msg) => onNotify?.(msg)}
      />

      <ColumnsConfigModal
        isOpen={activeModal === 'columns'}
        onClose={() => setActiveModal(null)}
        titleLabel="Colunas de Saídas"
        visibleColumns={visibleColumns}
        onSaveColumns={(cols) => setVisibleColumns(cols)}
      />

      <AccountingImportModal
        isOpen={activeModal === 'import'}
        onClose={() => setActiveModal(null)}
        targetType="saidas"
        talents={talents}
        onSuccess={(msg) => onNotify?.(msg)}
      />
    </div>
  );
}
