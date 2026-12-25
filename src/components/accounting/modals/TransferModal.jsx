import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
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
  TRANSFER_CATEGORIES,
  parseAccountingAmount,
} from '../../../utils/accountingLedger';
import { stripEmojis } from '../../../utils/fichaValidation';

export default function TransferModal({
  isOpen,
  onClose,
  initialSourceAccountId = '',
  onSuccess,
}) {
  const { accounts, addTransfer } = useAccounting();

  const [sourceAccountId, setSourceAccountId] = useState('');
  const [targetAccountId, setTargetAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('BRL');
  const [category, setCategory] = useState(TRANSFER_CATEGORIES[0]);
  const [subCategory, setSubCategory] = useState('Padrão');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setSourceAccountId(initialSourceAccountId || accounts[0]?.id || '');
    setTargetAccountId(accounts[1]?.id || '');
    setAmount('');
    setCurrency('BRL');
    setCategory(TRANSFER_CATEGORIES[0]);
    setSubCategory('Padrão');
    setDate(new Date().toISOString().slice(0, 10));
    setDescription('');
    setNotes('');
  }, [isOpen, initialSourceAccountId, accounts]);

  const handleSubmit = async () => {
    setErrorMsg('');
    const parsedAmount = parseAccountingAmount(amount);
    if (!sourceAccountId || !targetAccountId) {
      setErrorMsg('Selecione a conta de origem e a conta de destino.');
      return;
    }
    if (String(sourceAccountId) === String(targetAccountId)) {
      setErrorMsg('A conta de destino deve ser diferente da conta de origem.');
      return;
    }
    if (parsedAmount <= 0) {
      setErrorMsg('Informe um valor válido maior que zero.');
      return;
    }

    const sourceAcc = accounts.find((a) => a.id === sourceAccountId);
    const targetAcc = accounts.find((a) => a.id === targetAccountId);

    setBusy(true);
    try {
      await addTransfer({
        sourceAccountId,
        sourceAccountName: sourceAcc?.name || 'Conta Origem',
        targetAccountId,
        targetAccountName: targetAcc?.name || 'Conta Destino',
        amount: parsedAmount,
        currency,
        category,
        subCategory: stripEmojis(subCategory).trim() || 'Padrão',
        date,
        description: stripEmojis(description).trim(),
        notes: stripEmojis(notes).trim(),
      });
      onSuccess?.('Transferência entre contas registrada com sucesso.');
      onClose?.();
    } catch (err) {
      console.error('[TransferModal] Erro ao transferir:', err);
      setErrorMsg(
        err?.message || 'Não foi possível registrar a transferência.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AccountingModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Transferência entre contas"
      subtitle="Movimentação interna entre contas bancárias da agência"
      maxWidth="max-w-lg"
      errorMsg={errorMsg}
      busy={busy}
      onSubmit={handleSubmit}
      cancelLabel="Fechar"
      submitLabel="Salvar transferência"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Conta de origem *</label>
          <div className="relative">
            <select
              value={sourceAccountId}
              onChange={(e) => setSourceAccountId(e.target.value)}
              className={ACCOUNTING_SELECT_CLASS}
            >
              <option value="">Selecionar uma conta</option>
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
          <label className={ACCOUNTING_LABEL_CLASS}>Conta de destino *</label>
          <div className="relative">
            <select
              value={targetAccountId}
              onChange={(e) => setTargetAccountId(e.target.value)}
              className={ACCOUNTING_SELECT_CLASS}
            >
              <option value="">Selecionar uma conta</option>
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
          <label className={ACCOUNTING_LABEL_CLASS}>Categoria</label>
          <div className="relative">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={ACCOUNTING_SELECT_CLASS}
            >
              {TRANSFER_CATEGORIES.map((cat) => (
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
            placeholder="Padrão"
            className={ACCOUNTING_INPUT_CLASS}
          />
        </div>

        <div className="min-w-0 w-full overflow-hidden">
          <label className={ACCOUNTING_LABEL_CLASS}>Data *</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={ACCOUNTING_DATE_INPUT_CLASS}
          />
        </div>

        <div>
          <label className={ACCOUNTING_LABEL_CLASS}>Descrição</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(stripEmojis(e.target.value))}
            placeholder="Motivo da transferência"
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
      </div>

      {accounts.length < 2 && (
        <p className="text-[11px] text-amber-400 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">
          Cadastre uma segunda conta bancária em Extratos Bancários para realizar
          transferências entre contas diferentes.
        </p>
      )}
    </AccountingModalShell>
  );
}
