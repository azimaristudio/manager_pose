import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Paperclip } from 'lucide-react';
import {
  ACCOUNTING_CURRENCIES,
  ACCOUNTING_DATE_INPUT_CLASS,
  ACCOUNTING_INPUT_CLASS,
  ACCOUNTING_LABEL_CLASS,
  ACCOUNTING_SELECT_CLASS,
  ACCOUNTING_TEXTAREA_CLASS,
  AccountingModalShell,
} from './AccountingModalShared';
import { useAccounting } from '../../../context/AccountingContext';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  isoFromFlexibleDate,
  parseAccountingAmount,
} from '../../../utils/accountingLedger';
import { stripEmojis } from '../../../utils/fichaValidation';

export default function DirectEntryModal({
  isOpen,
  onClose,
  mode = 'entrada', // 'entrada' | 'saida'
  targetEntry = null, // When recording a payment on an existing entry
  initialAccountId = '',
  initialTalentId = '',
  talents = [],
  onSuccess,
}) {
  const { accounts, addEntry, editEntry } = useAccounting();
  const fileInputRef = useRef(null);

  const effectiveMode = targetEntry?.type || mode;
  const categories =
    effectiveMode === 'saida' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const [category, setCategory] = useState(categories[0] || 'Cachê');
  const [subCategory, setSubCategory] = useState('Padrão');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('BRL');
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [paymentStatus, setPaymentStatus] = useState('Pago');
  const [accountId, setAccountId] = useState('');
  const [talentId, setTalentId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Transferência Bancária');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (targetEntry) {
      const remaining = Math.max(
        0,
        parseAccountingAmount(targetEntry.amountBilled) -
          parseAccountingAmount(targetEntry.amountSettled)
      );
      setCategory(targetEntry.category || categories[0]);
      setSubCategory(targetEntry.subCategory || 'Padrão');
      setAmount(remaining > 0 ? String(remaining) : String(targetEntry.amountBilled || ''));
      setCurrency(targetEntry.currency || 'BRL');
      setPaymentDate(
        isoFromFlexibleDate(targetEntry.paymentDate) ||
          new Date().toISOString().slice(0, 10)
      );
      setPaymentStatus('Pago');
      setAccountId(targetEntry.accountId || accounts[0]?.id || 'default-account');
      setTalentId(targetEntry.talentId || '');
      setPaymentMethod(targetEntry.paymentMethod || 'Transferência Bancária');
      setDescription(targetEntry.description || '');
      setNotes(targetEntry.notes || '');
      setReceiptFile(targetEntry.attachmentName || '');
    } else {
      setCategory(categories[0] || 'Cachê');
      setSubCategory('Padrão');
      setAmount('');
      setCurrency('BRL');
      setPaymentDate(new Date().toISOString().slice(0, 10));
      setPaymentStatus('Pago');
      setAccountId(initialAccountId || accounts[0]?.id || 'default-account');
      setTalentId(initialTalentId || '');
      setPaymentMethod('Transferência Bancária');
      setDescription('');
      setNotes('');
      setReceiptFile('');
    }
  }, [isOpen, targetEntry, initialAccountId, initialTalentId, accounts, effectiveMode]);

  const handleSubmit = async () => {
    setErrorMsg('');
    const parsedAmount = parseAccountingAmount(amount);
    if (parsedAmount <= 0) {
      setErrorMsg('Informe um montante válido maior que zero.');
      return;
    }
    if (!accountId) {
      setErrorMsg('Selecione uma conta bancária.');
      return;
    }
    if (!paymentDate) {
      setErrorMsg('Informe a data de pagamento.');
      return;
    }

    const selectedAccount = accounts.find((a) => a.id === accountId) || accounts[0];
    const selectedTalent = (Array.isArray(talents) ? talents : []).find(
      (t) => String(t.id) === String(talentId)
    );
    const resolvedTalentName =
      selectedTalent?.stageName ||
      selectedTalent?.personal?.stageName ||
      selectedTalent?.fullName ||
      targetEntry?.talentName ||
      '';

    setBusy(true);
    try {
      if (targetEntry?.id) {
        const nextSettled =
          parseAccountingAmount(targetEntry.amountSettled) + parsedAmount;
        const billed = parseAccountingAmount(targetEntry.amountBilled);
        const nextStatus =
          paymentStatus === 'Pago' || nextSettled >= billed - 0.009
            ? 'Pago'
            : 'Parcial - Na Hora';
        await editEntry(targetEntry.id, {
          amountSettled: nextSettled,
          paymentDate,
          paymentMethod,
          accountId: selectedAccount?.id || accountId,
          accountName: selectedAccount?.name || targetEntry.accountName,
          attachmentName: stripEmojis(receiptFile).trim() || targetEntry.attachmentName,
          notes: stripEmojis(notes).trim(),
          status: nextStatus,
        });
        onSuccess?.('Pagamento registrado e lançamento atualizado.');
      } else {
        await addEntry({
          type: effectiveMode,
          category,
          subCategory: stripEmojis(subCategory).trim() || 'Padrão',
          amountBilled: parsedAmount,
          amountSettled: paymentStatus === 'Pago' ? parsedAmount : 0,
          currency,
          referenceDate: paymentDate,
          dueDate: paymentDate,
          paymentDate: paymentStatus === 'Pago' ? paymentDate : '',
          status: paymentStatus,
          accountId: selectedAccount?.id || accountId,
          accountName: selectedAccount?.name || 'Conta Principal — Évora Models',
          talentId: talentId || '',
          talentName: stripEmojis(resolvedTalentName).trim(),
          paymentMethod,
          description: stripEmojis(description).trim() || category,
          notes: stripEmojis(notes).trim(),
          attachmentName: stripEmojis(receiptFile).trim(),
        });
        onSuccess?.('Lançamento direto salvo com sucesso.');
      }
      onClose?.();
    } catch (err) {
      console.error('[DirectEntryModal] Erro ao salvar:', err);
      setErrorMsg(
        err?.message || 'Não foi possível registrar o pagamento. Tente novamente.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AccountingModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={targetEntry ? 'Registro de pagamento' : 'Lançamento direto'}
      subtitle={
        targetEntry
          ? `Baixa financeira para: ${targetEntry.description || targetEntry.category}`
          : 'Liquidação imediata na conta bancária selecionada'
      }
      maxWidth="max-w-lg"
      errorMsg={errorMsg}
      busy={busy}
      onSubmit={handleSubmit}
      cancelLabel="Cancelar"
      submitLabel="Salvar"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Categoria *</label>
          <div className="relative">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={Boolean(targetEntry)}
              className={ACCOUNTING_SELECT_CLASS}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Subcategoria</label>
          <input
            type="text"
            value={subCategory}
            onChange={(e) => setSubCategory(stripEmojis(e.target.value))}
            disabled={Boolean(targetEntry)}
            placeholder="Padrão"
            className={ACCOUNTING_INPUT_CLASS}
          />
        </div>

        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Montante *</label>
          <input
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(stripEmojis(e.target.value))}
            placeholder="0,00"
            className={`${ACCOUNTING_INPUT_CLASS} text-right tabular-nums font-medium`}
          />
        </div>

        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Moeda</label>
          <div className="relative">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              disabled={Boolean(targetEntry)}
              className={ACCOUNTING_SELECT_CLASS}
            >
              {ACCOUNTING_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="min-w-0 w-full overflow-hidden">
          <label className={ACCOUNTING_LABEL_CLASS}>Data de pagamento *</label>
          <input
            type="date"
            value={paymentDate}
            onChange={(e) => setPaymentDate(e.target.value)}
            className={ACCOUNTING_DATE_INPUT_CLASS}
          />
        </div>

        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Status do pagamento</label>
          <div className="relative">
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value)}
              className={ACCOUNTING_SELECT_CLASS}
            >
              <option value="Pago">Pago</option>
              <option value="Pendente">Pendente</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Conta *</label>
          <div className="relative">
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className={ACCOUNTING_SELECT_CLASS}
            >
              <option value="">Selecione uma conta</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Método de pagamento</label>
          <div className="relative">
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className={ACCOUNTING_SELECT_CLASS}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {!targetEntry && (
          <div className="sm:col-span-2">
            <label className={ACCOUNTING_LABEL_CLASS}>Talento (opcional)</label>
            <div className="relative">
              <select
                value={talentId}
                onChange={(e) => setTalentId(e.target.value)}
                className={ACCOUNTING_SELECT_CLASS}
              >
                <option value="">Nenhum talento</option>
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
        )}

        <div className="sm:col-span-2">
          <label className={ACCOUNTING_LABEL_CLASS}>Descrição</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(stripEmojis(e.target.value))}
            placeholder="Descrição do pagamento"
            className={ACCOUNTING_INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2">
          <label className={ACCOUNTING_LABEL_CLASS}>Notas</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(stripEmojis(e.target.value))}
            placeholder="Observações..."
            className={ACCOUNTING_TEXTAREA_CLASS}
          />
        </div>

        <div className="sm:col-span-2 flex items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setReceiptFile(stripEmojis(file.name));
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] text-xs font-medium text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
          >
            <Paperclip className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Anexar comprovante</span>
          </button>
          {receiptFile ? (
            <span className="text-[11px] text-[#A1A1AA] truncate max-w-[200px]">
              {receiptFile}
            </span>
          ) : null}
        </div>
      </div>
    </AccountingModalShell>
  );
}
