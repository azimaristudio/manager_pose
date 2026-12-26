import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Paperclip } from 'lucide-react';
import {
  ACCOUNTING_CURRENCIES,
  ACCOUNTING_INPUT_CLASS,
  ACCOUNTING_LABEL_CLASS,
  ACCOUNTING_SELECT_CLASS,
  ACCOUNTING_DATE_INPUT_CLASS,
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
import { formatTitleCase } from '../../../utils/textFormatters';
import {
  formatFirestoreAccountingError,
  isTransientAbortError,
} from '../../../services/accountingService';

export default function NewEntryModal({
  isOpen,
  onClose,
  mode = 'entrada', // 'entrada' | 'saida'
  initialEntry = null,
  initialTalentId = '',
  initialAccountId = '',
  talents = [],
  onOpenDirectPayment,
  onSuccess,
  onError,
}) {
  const { accounts, addEntry, editEntry } = useAccounting();
  const fileInputRef = useRef(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const isEdit = Boolean(initialEntry?.id);
  const effectiveMode = initialEntry?.type || mode;
  const categories =
    effectiveMode === 'saida' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const [category, setCategory] = useState(categories[0] || 'Cachê');
  const [subCategory, setSubCategory] = useState('Padrão');
  const [referenceDate, setReferenceDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [dueDate, setDueDate] = useState('');
  const [repeat, setRepeat] = useState('Nunca');
  const [clientName, setClientName] = useState('');
  const [talentId, setTalentId] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('BRL');
  const [accountId, setAccountId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('PIX');
  const [paymentStatus, setPaymentStatus] = useState('Não pago');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [attachedFile, setAttachedFile] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (initialEntry) {
      setCategory(initialEntry.category || categories[0]);
      setSubCategory(initialEntry.subCategory || 'Padrão');
      setReferenceDate(
        isoFromFlexibleDate(initialEntry.referenceDate) ||
          new Date().toISOString().slice(0, 10)
      );
      setDueDate(isoFromFlexibleDate(initialEntry.dueDate) || '');
      setRepeat(initialEntry.repeat || 'Nunca');
      setClientName(initialEntry.clientName || '');
      setTalentId(initialEntry.talentId || '');
      setDescription(initialEntry.description || '');
      setAmount(
        initialEntry.amountBilled ? String(initialEntry.amountBilled) : ''
      );
      setCurrency(initialEntry.currency || 'BRL');
      setAccountId(initialEntry.accountId || accounts[0]?.id || 'default-account');
      setPaymentMethod(initialEntry.paymentMethod || 'PIX');
      setPaymentStatus(initialEntry.status === 'Pago' ? 'Pago' : 'Não pago');
      setInvoiceNumber(initialEntry.invoiceNumber || '');
      setAttachedFile(initialEntry.attachmentName || '');
      setNotes(initialEntry.notes || '');
    } else {
      setCategory(categories[0] || 'Cachê');
      setSubCategory('Padrão');
      setReferenceDate(new Date().toISOString().slice(0, 10));
      setDueDate('');
      setRepeat('Nunca');
      setClientName('');
      setTalentId(initialTalentId || '');
      setDescription('');
      setAmount('');
      setCurrency('BRL');
      setAccountId(initialAccountId || accounts[0]?.id || 'default-account');
      setPaymentMethod('PIX');
      setPaymentStatus('Não pago');
      setInvoiceNumber('');
      setAttachedFile('');
      setNotes('');
    }
  }, [isOpen, initialEntry?.id, initialTalentId, initialAccountId, effectiveMode]);

  const modalTitle = isEdit
    ? effectiveMode === 'saida'
      ? 'Editar saída'
      : 'Editar entrada'
    : effectiveMode === 'saida'
    ? 'Nova saída'
    : 'Nova entrada';

  const handleSubmit = async () => {
    if (busy) return;
    setErrorMsg('');
    const parsedAmount = parseAccountingAmount(amount);
    if (parsedAmount <= 0) {
      setErrorMsg('Informe um valor válido maior que zero.');
      return;
    }
    if (!referenceDate) {
      setErrorMsg('Informe a data de referência.');
      return;
    }

    const selectedAccount = accounts.find((a) => a.id === accountId) || accounts[0];
    const selectedTalent = (Array.isArray(talents) ? talents : []).find(
      (t) => String(t.id) === String(talentId)
    );
    const resolvedTalentName = talentId
      ? formatTitleCase(
          selectedTalent?.stageName ||
            selectedTalent?.personal?.stageName ||
            selectedTalent?.fullName ||
            (String(talentId) === String(initialEntry?.talentId || '')
              ? initialEntry?.talentName || ''
              : '')
        )
      : '';

    const isPaid = paymentStatus === 'Pago';

    const payload = {
      type: effectiveMode,
      category,
      subCategory,
      referenceDate,
      dueDate: dueDate || referenceDate,
      paymentDate: isPaid ? referenceDate : initialEntry?.paymentDate || '',
      repeat,
      clientName: formatTitleCase(clientName),
      talentId: talentId || '',
      talentName: resolvedTalentName,
      description: stripEmojis(description).trim() || category,
      amountBilled: parsedAmount,
      amountSettled: isPaid ? parsedAmount : initialEntry?.amountSettled || 0,
      currency,
      accountId: selectedAccount?.id || 'default-account',
      accountName: selectedAccount?.name || 'Conta Principal — Évora Models',
      paymentMethod,
      invoiceNumber: stripEmojis(invoiceNumber).trim(),
      attachmentName: stripEmojis(attachedFile).trim(),
      notes: stripEmojis(notes).trim(),
      status: isPaid ? 'Pago' : 'Pendente',
    };

    setBusy(true);
    try {
      if (isEdit) {
        await editEntry(initialEntry.id, payload);
        onSuccess?.('Lançamento atualizado com sucesso.');
      } else {
        await addEntry(payload);
        onSuccess?.(
          effectiveMode === 'saida'
            ? 'Saída registrada com sucesso.'
            : 'Entrada registrada com sucesso.'
        );
      }
      onClose?.();
    } catch (err) {
      if (!isTransientAbortError(err)) {
        console.error('[NewEntryModal] Erro ao salvar:', err);
      }
      const friendlyMsg = formatFirestoreAccountingError(err);
      if (isMountedRef.current) {
        setErrorMsg(friendlyMsg);
      }
      onError?.(friendlyMsg);
    } finally {
      if (isMountedRef.current) {
        setBusy(false);
      }
    }
  };

  return (
    <AccountingModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      subtitle={
        effectiveMode === 'saida'
          ? 'Repasse de talento, produção ou despesa operacional'
          : 'Fatura de cliente, cachê ou receita de agência'
      }
      maxWidth="max-w-xl"
      errorMsg={errorMsg}
      busy={busy}
      onSubmit={handleSubmit}
      cancelLabel="Fechar"
      submitLabel={isEdit ? 'Salvar alterações' : 'Salvar lançamento'}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Categoria *</label>
          <div className="relative">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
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
            placeholder="Ex.: Campanha, Diária, Taxa..."
            className={ACCOUNTING_INPUT_CLASS}
          />
        </div>

        <div className="min-w-0 w-full overflow-hidden">
          <label className={ACCOUNTING_LABEL_CLASS}>Data de referência *</label>
          <input
            type="date"
            value={referenceDate}
            onChange={(e) => setReferenceDate(e.target.value)}
            className={ACCOUNTING_DATE_INPUT_CLASS}
          />
        </div>

        <div className="min-w-0 w-full overflow-hidden">
          <label className={ACCOUNTING_LABEL_CLASS}>Data de vencimento</label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className={ACCOUNTING_DATE_INPUT_CLASS}
          />
        </div>

        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Valor *</label>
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

        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>
            {effectiveMode === 'saida' ? 'Fornecedor / Cliente' : 'Cliente'}
          </label>
          <input
            type="text"
            value={clientName}
            onChange={(e) => setClientName(stripEmojis(e.target.value))}
            placeholder="Nome do cliente ou fornecedor"
            className={ACCOUNTING_INPUT_CLASS}
          />
        </div>

        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Talento vinculado</label>
          <div className="relative">
            <select
              value={talentId}
              onChange={(e) => setTalentId(e.target.value)}
              className={ACCOUNTING_SELECT_CLASS}
            >
              <option value="">Nenhum talento</option>
              {(Array.isArray(talents) ? talents : []).map((t) => {
                const label = formatTitleCase(
                  t?.stageName ||
                    t?.personal?.stageName ||
                    t?.fullName ||
                    'Talento'
                );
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

        <div className="sm:col-span-2">
          <label className={ACCOUNTING_LABEL_CLASS}>Descrição</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(stripEmojis(e.target.value))}
            placeholder="Ex.: Cachê Campanha Inverno 2026"
            className={ACCOUNTING_INPUT_CLASS}
          />
        </div>

        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Conta bancária</label>
          <div className="relative">
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className={ACCOUNTING_SELECT_CLASS}
            >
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

        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Repetir</label>
          <div className="relative">
            <select
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
              className={ACCOUNTING_SELECT_CLASS}
            >
              <option value="Nunca">Nunca</option>
              <option value="Mensalmente">Mensalmente</option>
              <option value="Anualmente">Anualmente</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Invoice / NF</label>
          <input
            type="text"
            value={invoiceNumber}
            onChange={(e) => setInvoiceNumber(stripEmojis(e.target.value))}
            placeholder="Opcional"
            className={ACCOUNTING_INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setAttachedFile(stripEmojis(file.name));
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] text-xs font-medium text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            >
              <Paperclip className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Anexar comprovantes</span>
            </button>
            {attachedFile ? (
              <span className="text-[11px] text-[#A1A1AA] truncate max-w-[180px]">
                {attachedFile}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
                className={`h-9 pl-3 pr-7 rounded-lg text-xs font-medium appearance-none cursor-pointer outline-none border transition-colors ${
                  paymentStatus === 'Pago'
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-red-500/15 text-red-400 border-red-500/30'
                }`}
              >
                <option value="Não pago">Não pago</option>
                <option value="Pago">Pago</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-80" />
            </div>

            {onOpenDirectPayment ? (
              <button
                type="button"
                onClick={onOpenDirectPayment}
                className="h-9 px-3 rounded-lg border border-[#27272A] text-xs font-medium text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
              >
                Adicionar pagamento
              </button>
            ) : null}
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className={ACCOUNTING_LABEL_CLASS}>Notas</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(stripEmojis(e.target.value))}
            placeholder="Observações internas..."
            className={ACCOUNTING_TEXTAREA_CLASS}
          />
        </div>
      </div>
    </AccountingModalShell>
  );
}
