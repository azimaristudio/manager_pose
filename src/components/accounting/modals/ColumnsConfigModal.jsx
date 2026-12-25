import React, { useEffect, useState } from 'react';
import { AccountingModalShell } from './AccountingModalShared';

export const DEFAULT_ENTRY_COLUMNS = {
  tipo: true,
  categoria: true,
  subCategoria: true,
  descricao: true,
  cliente: true,
  usuario: true,
  talento: true,
  brutoExtra: true,
  fatura: true,
  valorFaturado: true,
  dataVencimento: true,
  pagamentoRecebido: true,
  metodosPagamento: true,
  dataPagamento: true,
  contasBancarias: true,
};

const COLUMN_GROUPS = [
  [
    { key: 'tipo', label: 'Tipo' },
    { key: 'categoria', label: 'Categoria' },
    { key: 'subCategoria', label: 'Subcategoria' },
    { key: 'descricao', label: 'Descrição' },
    { key: 'cliente', label: 'Cliente / Fornecedor' },
  ],
  [
    { key: 'usuario', label: 'Usuário' },
    { key: 'talento', label: 'Talento' },
    { key: 'brutoExtra', label: 'Bruto / Extra' },
    { key: 'fatura', label: 'Invoice / NF' },
    { key: 'valorFaturado', label: 'Valor Faturado' },
  ],
  [
    { key: 'dataVencimento', label: 'Vencimento' },
    { key: 'pagamentoRecebido', label: 'Recebido / Pago' },
    { key: 'metodosPagamento', label: 'Método' },
    { key: 'dataPagamento', label: 'Dt. Pagamento' },
    { key: 'contasBancarias', label: 'Conta Bancária' },
  ],
];

export default function ColumnsConfigModal({
  isOpen,
  onClose,
  titleLabel = 'Configurar colunas',
  visibleColumns,
  onSaveColumns,
}) {
  const [cols, setCols] = useState(visibleColumns || DEFAULT_ENTRY_COLUMNS);

  useEffect(() => {
    if (isOpen) {
      setCols(visibleColumns || DEFAULT_ENTRY_COLUMNS);
    }
  }, [isOpen, visibleColumns]);

  const toggleCol = (key) => {
    setCols((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSubmit = () => {
    onSaveColumns?.(cols);
    onClose?.();
  };

  return (
    <AccountingModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={titleLabel}
      subtitle="Escolha quais colunas ficam visíveis na tabela"
      maxWidth="max-w-2xl"
      onSubmit={handleSubmit}
      cancelLabel="Fechar"
      submitLabel="Aplicar colunas"
      extraFooterLeft={
        <button
          type="button"
          onClick={() => setCols(DEFAULT_ENTRY_COLUMNS)}
          className="text-xs text-[#A1A1AA] hover:text-[#F4F4F5] underline cursor-pointer"
        >
          Restaurar padrão
        </button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {COLUMN_GROUPS.map((group, idx) => (
          <div key={idx} className="space-y-2.5">
            {group.map((item) => (
              <label
                key={item.key}
                className="flex items-center gap-2.5 text-xs text-[#F4F4F5] cursor-pointer select-none"
              >
                <input
                  type="checkbox"
                  checked={Boolean(cols[item.key])}
                  onChange={() => toggleCol(item.key)}
                  className="w-4 h-4 rounded accent-[#FAFAFA] cursor-pointer"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        ))}
      </div>
    </AccountingModalShell>
  );
}
