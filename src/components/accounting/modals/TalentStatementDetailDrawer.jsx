import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Save,
  User,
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

export default function TalentStatementDetailDrawer({
  statement,
  isOpen,
  onClose,
  onOpenNewEntry,
  onNotify,
}) {
  const {
    ledger,
    saveTalentStatement,
    toggleReconcile,
  } = useAccounting();

  const liveStatement =
    ledger.talentStatementSummariesById?.[statement?.talentId] || statement;

  const {
    isMounted,
    drawerState,
    activeData,
    requestClose,
  } = useSlideOverDrawer({
    isOpen: Boolean(isOpen && liveStatement),
    data: liveStatement,
    onClose,
  });

  const [periodLabel, setPeriodLabel] = useState('Período atual');
  const [initialBalance, setInitialBalance] = useState('0');
  const [otherIncomes, setOtherIncomes] = useState('0');
  const [taxAmount, setTaxAmount] = useState('0');
  const [directTalent, setDirectTalent] = useState('0');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [reconcilingAll, setReconcilingAll] = useState(false);

  useEffect(() => {
    if (!liveStatement) return;
    setPeriodLabel(liveStatement.periodo || 'Período atual');
    setInitialBalance(String(liveStatement.saldoInicial ?? 0));
    setOtherIncomes(String(liveStatement.outrasEntradas ?? 0));
    setTaxAmount(String(liveStatement.imposto ?? 0));
    setDirectTalent(String(liveStatement.directTalent ?? 0));
    setNotes(liveStatement.notes || '');
  }, [liveStatement?.talentId, isOpen]);

  if (!isMounted || !activeData) return null;

  const currency = activeData.moeda || 'BRL';
  const linkedEntries = Array.isArray(activeData.linkedEntries)
    ? activeData.linkedEntries
    : [];
  const unreconciledIds = linkedEntries
    .filter((e) => !e.reconciled)
    .map((e) => e.id);

  const handleSaveAdjustments = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveTalentStatement({
        talentId: activeData.talentId,
        talentName: activeData.talentName,
        currency,
        periodLabel: stripEmojis(periodLabel).trim() || 'Período atual',
        initialBalance: parseAccountingAmount(initialBalance, {
          allowNegative: true,
        }),
        otherIncomes: parseAccountingAmount(otherIncomes),
        taxAmount: parseAccountingAmount(taxAmount),
        directTalent: parseAccountingAmount(directTalent),
        notes: stripEmojis(notes).trim(),
        reconciled: Boolean(activeData.reconciled),
      });
      onNotify?.('Saldos do extrato atualizados com sucesso.');
    } catch (err) {
      onNotify?.(
        err?.message || 'Não foi possível atualizar o extrato.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReconcileAll = async () => {
    setReconcilingAll(true);
    try {
      if (unreconciledIds.length > 0) {
        await toggleReconcile(unreconciledIds, true);
      }
      await saveTalentStatement({
        talentId: activeData.talentId,
        talentName: activeData.talentName,
        currency,
        periodLabel,
        initialBalance: parseAccountingAmount(initialBalance, {
          allowNegative: true,
        }),
        otherIncomes: parseAccountingAmount(otherIncomes),
        taxAmount: parseAccountingAmount(taxAmount),
        directTalent: parseAccountingAmount(directTalent),
        notes,
        reconciled: true,
      });
      onNotify?.('Extrato do talento conciliado.');
    } catch (err) {
      onNotify?.(err?.message || 'Erro ao conciliar extrato.', 'error');
    } finally {
      setReconcilingAll(false);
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
            <div className="w-10 h-10 rounded-full bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-xl font-medium text-[#F4F4F5] truncate">
                {activeData.talentName}
              </h2>
              <p className="text-[11px] text-[#A1A1AA] truncate">
                {activeData.contasBancarias || 'Sem conta bancária'} • Moeda{' '}
                {currency}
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

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-[#09090B] border border-[#27272A]">
              <div className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                Líquido
              </div>
              <div className="text-sm font-semibold text-[#F4F4F5] mt-1 tabular-nums">
                {formatCurrencyByCode(activeData.liquido ?? 0, currency)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#09090B] border border-[#27272A]">
              <div className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                Recebido
              </div>
              <div className="text-sm font-semibold text-emerald-400 mt-1 tabular-nums">
                {formatCurrencyByCode(activeData.recebido ?? 0, currency)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#09090B] border border-[#27272A]">
              <div className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                Saídas
              </div>
              <div className="text-sm font-semibold text-red-400 mt-1 tabular-nums">
                {formatCurrencyByCode(activeData.saidas ?? 0, currency)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#09090B] border border-[#27272A]">
              <div className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                Pendente
              </div>
              <div className="text-sm font-semibold text-amber-400 mt-1 tabular-nums">
                {formatCurrencyByCode(activeData.pendente ?? 0, currency)}
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenNewEntry?.('entrada', activeData.talentId)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>Adicionar entrada</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenNewEntry?.('saida', activeData.talentId)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#27272A] text-xs font-medium text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Adicionar saída</span>
            </button>
            <button
              type="button"
              onClick={handleReconcileAll}
              disabled={reconcilingAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#27272A] text-xs font-medium text-emerald-400 hover:bg-emerald-500/10 transition-colors cursor-pointer disabled:opacity-50"
            >
              {reconcilingAll ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>Conciliar extrato</span>
            </button>
          </div>

          {/* Balance Adjustments Form */}
          <form
            onSubmit={handleSaveAdjustments}
            className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#F4F4F5]">
                Ajustes de saldo e período
              </span>
              <span className="text-[11px] text-[#A1A1AA]">
                {activeData.reconciled ? 'Extrato conciliado' : 'Em aberto'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] text-[#A1A1AA] mb-1">
                  Período
                </label>
                <input
                  type="text"
                  value={periodLabel}
                  onChange={(e) => setPeriodLabel(stripEmojis(e.target.value))}
                  className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#A1A1AA] mb-1">
                  Saldo inicial
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={initialBalance}
                  onChange={(e) =>
                    setInitialBalance(stripEmojis(e.target.value))
                  }
                  className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] text-right tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#A1A1AA] mb-1">
                  Outras entradas
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={otherIncomes}
                  onChange={(e) => setOtherIncomes(stripEmojis(e.target.value))}
                  className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] text-right tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#A1A1AA] mb-1">
                  Imposto
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={taxAmount}
                  onChange={(e) => setTaxAmount(stripEmojis(e.target.value))}
                  className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] text-right tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#A1A1AA] mb-1">
                  Direct Talent
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={directTalent}
                  onChange={(e) => setDirectTalent(stripEmojis(e.target.value))}
                  className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] text-right tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#A1A1AA] mb-1">
                  Notas
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(stripEmojis(e.target.value))}
                  placeholder="Observações..."
                  className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#27272A] hover:bg-zinc-700 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Atualizar saldos</span>
              </button>
            </div>
          </form>

          {/* Linked Entries */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
              Lançamentos vinculados ({linkedEntries.length})
            </h3>
            {linkedEntries.length === 0 ? (
              <div className="p-8 rounded-xl bg-[#09090B] border border-[#27272A] text-center text-xs text-[#A1A1AA]">
                Nenhum lançamento vinculado a este talento ainda.
              </div>
            ) : (
              <div className="space-y-2">
                {linkedEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-[#F4F4F5] truncate">
                          {entry.description || entry.category}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-500/15 text-zinc-300 border border-zinc-500/25">
                          {entry.status}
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
                            entry.type === 'entrada'
                              ? 'text-emerald-400'
                              : 'text-red-400'
                          }`}
                        >
                          {entry.type === 'entrada' ? '+' : '-'}{' '}
                          {formatCurrencyByCode(
                            entry.amountBilled || 0,
                            entry.currency || currency
                          )}
                        </div>
                        <div className="text-[10px] text-[#A1A1AA] tabular-nums">
                          {entry.reconciled ? 'Conciliado' : 'Pendente'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          toggleReconcile([entry.id], !entry.reconciled)
                        }
                        title={
                          entry.reconciled
                            ? 'Remover conciliação'
                            : 'Conciliar lançamento'
                        }
                        className="p-1.5 rounded-lg border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
