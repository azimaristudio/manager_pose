import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { AccountingModalShell } from './AccountingModalShared';
import { useAccounting } from '../../../context/AccountingContext';
import {
  IMPORT_SCHEMAS,
  autoMapImportColumns,
  downloadImportTemplate,
  parseSpreadsheetFile,
  validateImportRows,
} from '../../../utils/accountingExcel';
import { formatCurrencyByCode } from '../../../utils/accountingLedger';

export default function AccountingImportModal({
  isOpen,
  onClose,
  targetType = 'entradas', // 'entradas' | 'saidas' | 'extratos-bancarios' | 'extratos-talentos'
  talents = [],
  onSuccess,
}) {
  const { accounts, importBatch } = useAccounting();
  const fileInputRef = useRef(null);

  const [step, setStep] = useState('upload'); // 'upload' | 'preview'
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [columnMap, setColumnMap] = useState({});
  const [skipInvalidRows, setSkipInvalidRows] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const schema = IMPORT_SCHEMAS[targetType] || IMPORT_SCHEMAS.entradas;

  const validatedRows = useMemo(() => {
    if (rawRows.length === 0) return [];
    return validateImportRows(targetType, rawRows, columnMap, {
      accounts,
      talents,
    });
  }, [targetType, rawRows, columnMap, accounts, talents]);

  const validCount = useMemo(
    () => validatedRows.filter((r) => r.isValid).length,
    [validatedRows]
  );
  const invalidCount = validatedRows.length - validCount;

  const resetState = () => {
    setStep('upload');
    setFileName('');
    setHeaders([]);
    setRawRows([]);
    setColumnMap({});
    setErrorMsg('');
    setBusy(false);
  };

  const handleClose = () => {
    if (busy) return;
    resetState();
    onClose?.();
  };

  const handleFileSelected = async (file) => {
    if (!file) return;
    setErrorMsg('');
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (!parsed.headers.length || !parsed.rows.length) {
        setErrorMsg(
          'A planilha está vazia ou não possui cabeçalhos na primeira linha.'
        );
        return;
      }
      setFileName(file.name);
      setHeaders(parsed.headers);
      setRawRows(parsed.rows);
      setColumnMap(autoMapImportColumns(parsed.headers, targetType));
      setStep('preview');
    } catch (err) {
      setErrorMsg(
        err?.message || 'Não foi possível ler o arquivo. Verifique o formato.'
      );
    }
  };

  const handleImportSubmit = async () => {
    setErrorMsg('');
    const rowsToImport = validatedRows
      .filter((r) => r.isValid)
      .map((r) => r.payload);

    if (rowsToImport.length === 0) {
      setErrorMsg('Nenhuma linha válida encontrada para importar.');
      return;
    }
    if (!skipInvalidRows && invalidCount > 0) {
      setErrorMsg(
        'Corrija as linhas inválidas ou marque a opção de importar apenas registros válidos.'
      );
      return;
    }

    setBusy(true);
    try {
      const count = await importBatch({
        targetType,
        rows: rowsToImport,
      });
      onSuccess?.(
        `${count} registro(s) importado(s) em ${schema.label} com sucesso.`
      );
      resetState();
      onClose?.();
    } catch (err) {
      console.error('[AccountingImportModal] Erro ao importar:', err);
      setErrorMsg(
        err?.message || 'Falha ao salvar os registros importados no Firestore.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AccountingModalShell
      isOpen={isOpen}
      onClose={handleClose}
      title={`Importar Excel — ${schema.label}`}
      subtitle="Envie arquivos .xlsx ou .csv com validação por linha antes de gravar"
      maxWidth="max-w-4xl"
      errorMsg={errorMsg}
      busy={busy}
      onSubmit={handleImportSubmit}
      submitLabel={
        step === 'preview'
          ? `Importar ${validCount} registro${validCount === 1 ? '' : 's'}`
          : 'Importar'
      }
      submitDisabled={step !== 'preview' || validCount === 0}
      extraFooterLeft={
        step === 'preview' ? (
          <button
            type="button"
            onClick={resetState}
            disabled={busy}
            className="text-xs text-[#A1A1AA] hover:text-[#F4F4F5] underline cursor-pointer"
          >
            Escolher outro arquivo
          </button>
        ) : null
      }
    >
      {step === 'upload' ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#F4F4F5]">
                Modelo de planilha ({schema.label})
              </p>
              <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                Baixe o modelo com as colunas esperadas para evitar erros de
                validação.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadImportTemplate(targetType, 'xlsx')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] text-xs font-medium text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
                <span>Modelo .xlsx</span>
              </button>
              <button
                type="button"
                onClick={() => downloadImportTemplate(targetType, 'csv')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] text-xs font-medium text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
                <span>Modelo .csv</span>
              </button>
            </div>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) handleFileSelected(dropped);
            }}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-[#27272A] hover:border-zinc-500 rounded-2xl p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-colors bg-[#09090B]/50"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.csv,.tsv,.txt"
              className="hidden"
              onChange={(e) => {
                const selected = e.target.files?.[0];
                if (selected) handleFileSelected(selected);
              }}
            />
            <div className="w-12 h-12 rounded-xl bg-[#141417] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] mb-3">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-sm font-medium text-[#F4F4F5]">
              Clique ou arraste sua planilha aqui
            </p>
            <p className="text-[11px] text-[#A1A1AA] mt-1">
              Suporta arquivos .xlsx (Excel) e .csv (UTF-8)
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* File & validation summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#09090B] border border-[#27272A]">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileSpreadsheet className="w-4 h-4 text-[#A1A1AA] shrink-0" />
              <span className="text-xs font-medium text-[#F4F4F5] truncate">
                {fileName}
              </span>
              <span className="text-[11px] text-[#A1A1AA] tabular-nums">
                ({validatedRows.length} linha{validatedRows.length === 1 ? '' : 's'})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                <CheckCircle2 className="w-3 h-3" />
                {validCount} válida{validCount === 1 ? '' : 's'}
              </span>
              {invalidCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-red-500/15 text-red-400 border border-red-500/25">
                  <AlertCircle className="w-3 h-3" />
                  {invalidCount} com erro
                </span>
              )}
            </div>
          </div>

          {/* Column mapping */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
              Mapeamento de Colunas
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {headers.map((header) => (
                <div
                  key={header}
                  className="p-2.5 rounded-xl bg-[#09090B] border border-[#27272A] space-y-1"
                >
                  <div className="text-[11px] text-[#A1A1AA] truncate">
                    {header}
                  </div>
                  <div className="relative">
                    <select
                      value={columnMap[header] || 'ignore'}
                      onChange={(e) =>
                        setColumnMap((prev) => ({
                          ...prev,
                          [header]: e.target.value,
                        }))
                      }
                      className="w-full h-8 px-2.5 pr-7 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
                    >
                      {schema.fields.map((f) => (
                        <option key={f.key} value={f.key}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Preview table */}
          <div className="border border-[#27272A] rounded-xl overflow-hidden bg-[#09090B]">
            <div className="max-h-64 overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-[#141417] border-b border-[#27272A] text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                  <tr>
                    <th className="py-2.5 px-3">Linha</th>
                    <th className="py-2.5 px-3">Validação</th>
                    <th className="py-2.5 px-3">
                      {targetType === 'extratos-talentos'
                        ? 'Talento'
                        : 'Descrição / Categoria'}
                    </th>
                    <th className="py-2.5 px-3 text-right">Valor</th>
                    <th className="py-2.5 px-3">Detalhes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272A]/70">
                  {validatedRows.slice(0, 60).map((row) => (
                    <tr
                      key={row.rowNumber}
                      className={
                        row.isValid ? 'hover:bg-white/[0.02]' : 'bg-red-500/[0.04]'
                      }
                    >
                      <td className="py-2 px-3 text-[#A1A1AA] tabular-nums">
                        #{row.rowNumber}
                      </td>
                      <td className="py-2 px-3">
                        {row.isValid ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                            Válido
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-red-500/15 text-red-400 border border-red-500/25">
                            Erro
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-[#F4F4F5] max-w-[220px] truncate">
                        {targetType === 'extratos-talentos'
                          ? row.payload.talentName || '—'
                          : row.payload.description || row.payload.category || '—'}
                      </td>
                      <td className="py-2 px-3 text-right text-[#F4F4F5] tabular-nums">
                        {targetType === 'extratos-talentos'
                          ? formatCurrencyByCode(
                              row.payload.initialBalance,
                              row.payload.currency
                            )
                          : formatCurrencyByCode(
                              row.payload.amountBilled,
                              row.payload.currency
                            )}
                      </td>
                      <td className="py-2 px-3 text-[11px]">
                        {row.isValid ? (
                          <span className="text-[#A1A1AA]">
                            {targetType === 'extratos-talentos'
                              ? row.payload.periodLabel
                              : `${row.payload.referenceDate || '—'} • ${
                                  row.payload.accountName || ''
                                }`}
                          </span>
                        ) : (
                          <span className="text-red-400">
                            {row.errors.join(' • ')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {invalidCount > 0 && (
            <label className="inline-flex items-center gap-2 text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer">
              <input
                type="checkbox"
                checked={skipInvalidRows}
                onChange={(e) => setSkipInvalidRows(e.target.checked)}
                className="w-4 h-4 rounded accent-[#FAFAFA] cursor-pointer"
              />
              <span>
                Ignorar linhas com erro e importar apenas os {validCount}{' '}
                registros válidos
              </span>
            </label>
          )}
        </div>
      )}
    </AccountingModalShell>
  );
}
