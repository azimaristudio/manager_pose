import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  CheckCircle2,
  Landmark,
  Loader2,
  Plus,
  RefreshCw,
  Scale,
  X,
} from 'lucide-react';
import {
  SLIDE_OVER_BACKDROP_CLASS,
  SLIDE_OVER_PANEL_MOTION_CLASS,
  useSlideOverDrawer,
} from '../../../hooks/useSlideOverDrawer';
import { useAccounting } from '../../../context/AccountingContext';
import {
  formatCurrencyByCode,
  formatDateBrFromIso,
  parseAccountingAmount,
} from '../../../utils/accountingLedger';
import { stripEmojis } from '../../../utils/fichaValidation';

export default function BankStatementDetailDrawer({
  account,
  isOpen,
  onClose,
  onOpenNewEntry,
  onOpenTransfer,
  onNotify,
}) {
  const {
    accounts,
    toggleReconcile,
    adjustAccountBalance,
  } = useAccounting();

  const liveAccount =
    accounts.find((a) => String(a.id) === String(account?.id)) || account;

  const {
    isMounted,
    drawerState,
    activeData,
    requestClose,
  } = useSlideOverDrawer({
    isOpen: Boolean(isOpen && liveAccount),
    data: liveAccount,
    onClose,
  });

  const [adjustmentValue, setAdjustmentValue] = useState('');
  const [adjustmentNotes, setAdjustmentNotes] = useState('');
  const [adjusting, setAdjusting] = useState(false);
  const [reconcilingId, setReconcilingId] = useState('');
  const [bulkReconciling, setBulkReconciling] = useState(false);

  useEffect(() => {
    setAdjustmentValue('');
    setAdjustmentNotes('');
  }, [liveAccount?.id, isOpen]);

  if (!isMounted || !activeData) return null;

  const currency = activeData.currency || 'BRL';
  const linkedEntries = Array.isArray(activeData.entries)
    ? activeData.entries
    : [];
  const unreconciledIds = linkedEntries
    .filter((e) => !e.reconciled)
    .map((e) => e.id);

  const handleToggleEntryReconcile = async (entry) => {
    setReconcilingId(entry.id);
    try {
      await toggleReconcile([entry.id], !entry.reconciled);
      onNotify?.(
        !entry.reconciled
          ? 'Movimentação conciliada.'
          : 'Conciliação removida da movimentação.'
      );
    } catch (err) {
      onNotify?.(
        err?.message || 'Falha ao atualizar conciliação.',
        'error'
      );
    } finally {
      setReconcilingId('');
    }
  };

  const handleReconcileAll = async () => {
    if (unreconciledIds.length === 0) return;
    setBulkReconciling(true);
    try {
      await toggleReconcile(unreconciledIds, true);
      onNotify?.(`${unreconciledIds.length} movimentação(ões) conciliada(s).`);
    } catch (err) {
      onNotify?.(err?.message || 'Falha ao conciliar lançamentos.', 'error');
    } finally {
      setBulkReconciling(false);
    }
  };

  const handleBalanceAdjustment = async (e) => {
    e.preventDefault();
    const delta = parseAccountingAmount(adjustmentValue, {
      allowNegative: true,
    });
    if (!Number.isFinite(delta) || delta === 0) {
      onNotify?.('Informe um valor de ajuste diferente de zero.', 'error');
      return;
    }
    setAdjusting(true);
    try {
      await adjustAccountBalance({
        accountId: activeData.id,
        accountName: activeData.name,
        currency,
        delta,
        notes: stripEmojis(adjustmentNotes).trim(),
      });
      setAdjustmentValue('');
      setAdjustmentNotes('');
      onNotify?.('Ajuste de saldo registrado com sucesso.');
    } catch (err) {
      onNotify?.(err?.message || 'Não foi possível ajustar o saldo.', 'error');
    } finally {
      setAdjusting(false);
    }
  };

  return createPortal(
    <div
      className={SLIDE_OVER_BACKDROP_CLASS}
      data-state={drawerState}
      onClick={requestClose}
    >
      <div
        className={`${SLIDE_OVER_PANEL_MOTION_CLASS} w-full max-w-2xl bg-[#141417] border-l border-[#27272A] h-full flex flex-col shadow-2xl`}
        data-state={drawerState}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#27272A] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
              <Landmark className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-xl font-medium text-[#F4F4F5] truncate">
                {activeData.name}
              </h2>
              <p className="text-[11px] text-[#A1A1AA] truncate">
                {activeData.bankName || 'Conta Bancária'} • Moeda {currency} •{' '}
                {linkedEntries.length} movimentação(ões)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-[#09090B] border border-[#27272A]">
              <div className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                Saldo Inicial
              </div>
              <div className="text-sm font-semibold text-[#F4F4F5] mt-1 tabular-nums">
                {formatCurrencyByCode(activeData.initialBalance || 0, currency)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#09090B] border border-[#27272A]">
              <div className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                Créditos
              </div>
              <div className="text-sm font-semibold text-emerald-400 mt-1 tabular-nums">
                {formatCurrencyByCode(activeData.credits || 0, currency)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#09090B] border border-[#27272A]">
              <div className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                Débitos
              </div>
              <div className="text-sm font-semibold text-red-400 mt-1 tabular-nums">
                {formatCurrencyByCode(activeData.debits || 0, currency)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#09090B] border border-[#27272A]">
              <div className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                Balanço Geral
              </div>
              <div className="text-sm font-semibold text-[#F4F4F5] mt-1 tabular-nums">
                {formatCurrencyByCode(activeData.overallBalance || 0, currency)}
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenNewEntry?.('entrada', activeData.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>Adicionar entrada</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenNewEntry?.('saida', activeData.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#27272A] text-xs font-medium text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Adicionar saída</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenTransfer?.(activeData.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#27272A] text-xs font-medium text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Transferência</span>
            </button>
            <button
              type="button"
              onClick={handleReconcileAll}
              disabled={bulkReconciling || unreconciledIds.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#27272A] text-xs font-medium text-emerald-400 hover:bg-emerald-500/10 transition-colors cursor-pointer disabled:opacity-45"
            >
              {bulkReconciling ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>
                Conciliar ({unreconciledIds.length})
              </span>
            </button>
          </div>

          {/* Balance Adjustment Form */}
          <form
            onSubmit={handleBalanceAdjustment}
            className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-[#F4F4F5]">
              <Scale className="w-4 h-4 text-[#A1A1AA]" />
              <span>Ajuste rápido de saldo</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                inputMode="decimal"
                value={adjustmentValue}
                onChange={(e) => setAdjustmentValue(stripEmojis(e.target.value))}
                placeholder="Ex.: 250,00 ou -100,00"
                className="h-9 px-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] outline-none tabular-nums"
              />
              <input
                type="text"
                value={adjustmentNotes}
                onChange={(e) => setAdjustmentNotes(stripEmojis(e.target.value))}
                placeholder="Motivo do ajuste (opcional)"
                className="h-9 px-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] outline-none"
              />
              <button
                type="submit"
                disabled={adjusting}
                className="h-9 px-3 rounded-lg bg-[#27272A] hover:bg-zinc-700 text-xs font-medium text-[#F4F4F5] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {adjusting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>Aplicar ajuste</span>
              </button>
            </div>
          </form>

          {/* Linked Transactions */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Movimentações vinculadas
              </h3>
              <span className="text-[11px] text-[#A1A1AA]">
                {activeData.reconciledCount || 0} conciliada(s)
              </span>
            </div>

            {linkedEntries.length === 0 ? (
              <div className="p-8 rounded-xl bg-[#09090B] border border-[#27272A] text-center text-xs text-[#A1A1AA]">
                Nenhuma movimentação vinculada a esta conta até o momento.
              </div>
            ) : (
              <div className="space-y-2">
                {linkedEntries.map((entry) => {
                  const isCredit = (entry.credit || 0) > 0;
                  const val = isCredit ? entry.credit : entry.debit;
                  return (
                    <div
                      key={entry.id}
                      className="p-3 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-[#F4F4F5] truncate">
                            {entry.description || entry.category}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                              entry.reconciled
                                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                                : 'bg-zinc-500/15 text-zinc-300 border-zinc-500/25'
                            }`}
                          >
                            {entry.reconciled ? 'Conciliado' : 'Pendente'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#A1A1AA] mt-0.5">
                          {formatDateBrFromIso(
                            entry.paymentDate || entry.referenceDate
                          )}{' '}
                          • {entry.category} • {entry.paymentMethod}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <div
                            className={`text-xs font-semibold tabular-nums ${
                              isCredit ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            {isCredit ? '+' : '-'}{' '}
                            {formatCurrencyByCode(val || 0, entry.currency || currency)}
                          </div>
                          <div className="text-[10px] text-[#A1A1AA] tabular-nums">
                            Saldo:{' '}
                            {formatCurrencyByCode(
                              entry.runningBalance || 0,
                              currency
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleEntryReconcile(entry)}
                          disabled={reconcilingId === entry.id}
                          title={
                            entry.reconciled
                              ? 'Remover conciliação'
                              : 'Conciliar lançamento'
                          }
                          className="p-1.5 rounded-lg border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {reconcilingId === entry.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
