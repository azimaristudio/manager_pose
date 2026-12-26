import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  ChevronDown,
  Download,
  ExternalLink,
  FileDown,
  FileSignature,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { logActivity, resolveActorName } from '../../services/auditLogService';
import {
  DOCUMENT_ACCEPT_ATTR,
  deleteMediaFromR2,
  uploadDocumentToR2,
} from '../../services/storageService';
import { stripEmojis } from '../../utils/fichaValidation';
import {
  createCalendarEvent,
  deleteCalendarEvent,
  isoToDateKey,
  updateCalendarEvent,
} from '../../services/calendarEventsService';
import {
  ACTIVE_AGENCY_DEFAULT,
  CONTRACT_CURRENCY_OPTIONS,
  CONTRACT_STATUS_OPTIONS,
  CONTRACT_TYPE_OPTIONS,
  evaluateContractAlert,
  formatContractCurrency,
  formatContractDateBr,
  getContractCategoryBucket,
  parseContractAmount,
} from '../../utils/talentContractsUtils';

const SEVERITY_BADGE_MAP = {
  danger: 'bg-red-500/15 border-red-500/35 text-red-400',
  warning: 'bg-amber-500/15 border-amber-500/35 text-amber-400',
  info: 'bg-sky-500/15 border-sky-500/35 text-sky-400',
  success: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400',
  neutral: 'bg-[#09090B] border-[#27272A] text-[#A1A1AA]',
};

function createEmptyFormState(mode = 'builder') {
  return {
    id: null,
    mode,
    title: '',
    contractor: '',
    type: 'Permanência',
    status: 'Vigente',
    startDate: '',
    endDate: '',
    amountToPay: '',
    amountToReceive: '',
    currency: 'BRL',
    commissionPercent: '',
    notes: '',
    fileUrl: null,
    fileName: null,
    fileKey: null,
    fileContentType: null,
    fileSize: null,
  };
}

function generateContractSummaryPdf(contract, talentName) {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const cleanTalent = stripEmojis(talentName || 'Talento').trim();
  const cleanTitle = stripEmojis(contract.title || 'Contrato de Agência').trim();
  const cleanContractor = stripEmojis(
    contract.contractor || ACTIVE_AGENCY_DEFAULT
  ).trim();

  pdf.setFillColor(9, 9, 11);
  pdf.rect(0, 0, 210, 34, 'F');
  pdf.setTextColor(250, 250, 250);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text('ÉVORA MODELS', 16, 16);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(161, 161, 170);
  pdf.text('RESUMO CONTRATUAL DO TALENTO', 16, 24);

  pdf.setTextColor(17, 17, 17);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.text(cleanTitle, 16, 48);

  pdf.setDrawColor(228, 228, 231);
  pdf.line(16, 53, 194, 53);

  const rows = [
    ['Talento', cleanTalent],
    ['Contratante', cleanContractor || '—'],
    ['Tipo de Contrato', contract.type || 'Permanência'],
    ['Status', contract.status || 'Vigente'],
    ['Data de Início', formatContractDateBr(contract.startDate)],
    ['Data de Término', formatContractDateBr(contract.endDate)],
    [
      'Valor a ser Pago',
      formatContractCurrency(contract.amountToPay, contract.currency),
    ],
    [
      'Valor a Receber',
      formatContractCurrency(contract.amountToReceive, contract.currency),
    ],
  ];

  if (contract.commissionPercent) {
    rows.push(['Comissão', `${contract.commissionPercent}%`]);
  }

  let y = 64;
  rows.forEach(([label, val]) => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(82, 82, 91);
    pdf.text(`${label}:`, 16, y);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(9, 9, 11);
    pdf.text(String(val || '—'), 64, y);
    y += 9;
  });

  if (contract.notes) {
    y += 4;
    pdf.setDrawColor(228, 228, 231);
    pdf.line(16, y, 194, y);
    y += 9;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(82, 82, 91);
    pdf.text('Cláusulas / Observações:', 16, y);
    y += 6;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(39, 39, 42);
    const wrapped = pdf.splitTextToSize(stripEmojis(contract.notes), 178);
    pdf.text(wrapped, 16, y);
  }

  const safeSlug = cleanTalent
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  pdf.save(`contrato-${safeSlug || 'talento'}.pdf`);
}

export default function TalentContractsTab({
  talent,
  contracts = [],
  calendarEvents = [],
  onContractAdded,
  onContractUpdated,
  onContractDeleted,
  onContractDeleteRevert,
}) {
  const { user } = useAuth();
  const fileInputRef = useRef(null);

  const [formOpen, setFormOpen] = useState(false);
  const [formState, setFormState] = useState(() => createEmptyFormState('builder'));
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const enrichedContracts = useMemo(() => {
    return (Array.isArray(contracts) ? contracts : []).map((ctr) => ({
      ...ctr,
      alert: evaluateContractAlert(ctr),
    }));
  }, [contracts]);

  if (!talent) return null;

  const talentDisplayName =
    stripEmojis(talent.stageName || talent.fullName || 'Talento').trim() ||
    'Talento';

  const openCreateMode = (mode) => {
    setErrorMsg('');
    setConfirmDeleteId(null);
    setSelectedFile(null);
    setUploadProgress(0);
    setFormState(createEmptyFormState(mode));
    setFormOpen(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openEditMode = (ctr) => {
    setErrorMsg('');
    setConfirmDeleteId(null);
    setSelectedFile(null);
    setUploadProgress(0);
    setFormState({
      id: ctr.id,
      mode: ctr.mode || (ctr.fileUrl ? 'upload' : 'builder'),
      title: ctr.title || '',
      contractor: ctr.contractor || '',
      type: ctr.type || 'Permanência',
      status: ctr.status || 'Vigente',
      startDate: ctr.startDate || '',
      endDate: ctr.endDate || '',
      amountToPay:
        ctr.amountToPay > 0 ? String(ctr.amountToPay).replace('.', ',') : '',
      amountToReceive:
        ctr.amountToReceive > 0
          ? String(ctr.amountToReceive).replace('.', ',')
          : '',
      currency: ctr.currency || 'BRL',
      commissionPercent: ctr.commissionPercent || '',
      notes: ctr.notes || '',
      fileUrl: ctr.fileUrl || null,
      fileName: ctr.fileName || null,
      fileKey: ctr.fileKey || null,
      fileContentType: ctr.fileContentType || null,
      fileSize: ctr.fileSize || null,
    });
    setFormOpen(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const closeForm = () => {
    if (isSaving) return;
    setFormOpen(false);
    setSelectedFile(null);
    setUploadProgress(0);
    setErrorMsg('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const persistContractsList = async (nextList) => {
    const cleanList = nextList.map((item) => ({
      id: item.id,
      title: item.title,
      contractor: item.contractor || '',
      type: item.type || 'Permanência',
      status: item.status || 'Vigente',
      startDate: item.startDate || '',
      endDate: item.endDate || '',
      amountToPay: Number(item.amountToPay) || 0,
      amountToReceive: Number(item.amountToReceive) || 0,
      currency: item.currency || 'BRL',
      commissionPercent: item.commissionPercent || '',
      notes: item.notes || '',
      mode: item.mode || 'builder',
      fileUrl: item.fileUrl || null,
      fileName: item.fileName || null,
      fileKey: item.fileKey || null,
      fileContentType: item.fileContentType || null,
      fileSize: typeof item.fileSize === 'number' ? item.fileSize : null,
      createdAt: item.createdAt || new Date().toISOString(),
      updatedAt: item.updatedAt || new Date().toISOString(),
      createdBy: item.createdBy || resolveActorName(user),
      linkedCalendarEventId: item.linkedCalendarEventId || null,
      agencyName: item.agencyName || ACTIVE_AGENCY_DEFAULT,
    }));

    const talentRef = doc(db, 'talents', talent.id);
    await updateDoc(talentRef, {
      contracts: cleanList,
      'overview.contratos': cleanList,
      updatedAt: serverTimestamp(),
      updatedAtIso: new Date().toISOString(),
    });
  };

  const findLinkedContractEvents = (contract) => {
    if (!contract) return [];
    const ctrId = contract.id ? String(contract.id) : '';
    const calId = contract.linkedCalendarEventId
      ? String(contract.linkedCalendarEventId)
      : '';
    return (Array.isArray(calendarEvents) ? calendarEvents : []).filter(
      (ev) =>
        ev &&
        !ev.readOnly &&
        ((ctrId && String(ev.linkedContractId || '') === ctrId) ||
          (calId && String(ev.id || '') === calId))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;

    const cleanContractor = stripEmojis(formState.contractor).trim();
    const cleanTitle = stripEmojis(formState.title).trim();

    if (!cleanContractor && !cleanTitle) {
      setErrorMsg('Informe o contratante ou um título para o contrato.');
      return;
    }

    if (!formState.startDate) {
      setErrorMsg('Informe a data de início do contrato.');
      return;
    }

    if (formState.endDate && formState.endDate < formState.startDate) {
      setErrorMsg('A data de término não pode ser anterior à data de início.');
      return;
    }

    if (
      formState.mode === 'upload' &&
      !selectedFile &&
      !formState.fileUrl
    ) {
      setErrorMsg('Anexe o arquivo do contrato para concluir o envio.');
      return;
    }

    setErrorMsg('');
    setIsSaving(true);
    setUploadProgress(0);

    try {
      let uploadedMeta = null;
      if (selectedFile) {
        uploadedMeta = await uploadDocumentToR2(
          selectedFile,
          `talents/${talent.id}/contracts`,
          {
            onProgress: (pct) => setUploadProgress(pct),
          }
        );
      }

      const nowIso = new Date().toISOString();
      const existingEntry = formState.id
        ? contracts.find((c) => c.id === formState.id)
        : null;

      const resolvedTitle =
        cleanTitle ||
        `${formState.type || 'Permanência'} — ${cleanContractor || talentDisplayName}`;

      const entry = {
        id:
          formState.id ||
          `ctr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: resolvedTitle,
        contractor: cleanContractor,
        type: formState.type || 'Permanência',
        status: formState.status || 'Vigente',
        startDate: formState.startDate,
        endDate: formState.endDate || '',
        amountToPay: parseContractAmount(formState.amountToPay),
        amountToReceive: parseContractAmount(formState.amountToReceive),
        currency: formState.currency || 'BRL',
        commissionPercent: stripEmojis(formState.commissionPercent).trim(),
        notes: stripEmojis(formState.notes).trim(),
        mode: formState.mode,
        fileUrl: uploadedMeta?.publicUrl || formState.fileUrl || null,
        fileName: uploadedMeta?.fileName || formState.fileName || null,
        fileKey: uploadedMeta?.key || formState.fileKey || null,
        fileContentType:
          uploadedMeta?.contentType || formState.fileContentType || null,
        fileSize: uploadedMeta?.size || formState.fileSize || null,
        createdAt: existingEntry?.createdAt || nowIso,
        updatedAt: nowIso,
        createdBy: existingEntry?.createdBy || resolveActorName(user),
        linkedCalendarEventId: existingEntry?.linkedCalendarEventId || null,
        agencyName: `${talent.officeName || 'ÉVORA'} ${
          talent.officeSubtitle || 'MODELS'
        }`.trim(),
      };

      const shouldSyncToCalendar =
        getContractCategoryBucket(entry) === 'internacional' &&
        Boolean(entry.startDate) &&
        entry.status !== 'Cancelado' &&
        entry.status !== 'Rascunho';

      const existingLinkedEvents = findLinkedContractEvents(entry);

      if (shouldSyncToCalendar) {
        const calPayload = {
          type: 'Contratos Internacionais',
          categoryKey: 'contrato_internacional',
          dotColor: 'bg-lime-400',
          title: entry.title,
          talentId: String(talent.id),
          talentName: talentDisplayName,
          client: entry.contractor || '',
          dateIso: entry.startDate,
          dateKey: isoToDateKey(entry.startDate),
          endDateIso: entry.endDate || entry.startDate,
          endDateKey: isoToDateKey(entry.endDate || entry.startDate),
          budgetAmount:
            entry.amountToReceive > 0 ? String(entry.amountToReceive) : '',
          budgetCurrency: entry.currency || 'BRL',
          notes: entry.notes || '',
          closed: entry.status === 'Vigente' || entry.status === 'Encerrado',
          source: 'contract_sync',
          linkedContractId: entry.id,
        };

        try {
          if (existingLinkedEvents.length > 0) {
            const primaryEv = existingLinkedEvents[0];
            await updateCalendarEvent(
              primaryEv.id,
              { ...primaryEv, ...calPayload },
              user
            );
            entry.linkedCalendarEventId = String(primaryEv.id);
          } else {
            const createdEv = await createCalendarEvent(calPayload, user);
            if (createdEv?.id) {
              entry.linkedCalendarEventId = String(createdEv.id);
            }
          }
        } catch {
          // Non-blocking: calendar sync failure must not prevent contract save
        }
      } else if (existingLinkedEvents.length > 0) {
        await Promise.allSettled(
          existingLinkedEvents.map((ev) => deleteCalendarEvent(ev.id))
        );
        entry.linkedCalendarEventId = null;
      }

      const nextList = formState.id
        ? contracts.map((c) => (c.id === formState.id ? entry : c))
        : [entry, ...contracts];

      await persistContractsList(nextList);

      if (formState.id) {
        onContractUpdated?.(entry);
      } else {
        onContractAdded?.(entry);
      }

      try {
        await logActivity({
          action: 'talent_updated',
          talentId: talent.id,
          talentName: talentDisplayName,
          actorName: resolveActorName(user),
          details: `${
            formState.id ? 'Atualizou' : 'Cadastrou'
          } o contrato "${resolvedTitle}" de ${talentDisplayName}.`,
        });
      } catch {
        // Logging failure must not block contract save
      }

      setFormOpen(false);
      setSelectedFile(null);
      setUploadProgress(0);
    } catch (err) {
      setErrorMsg(
        err?.message || 'Não foi possível salvar o contrato. Tente novamente.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteContract = async (ctr) => {
    if (!ctr || deletingId) return;
    setErrorMsg('');
    setDeletingId(ctr.id);
    setConfirmDeleteId(null);
    onContractDeleted?.(ctr.id);

    try {
      const remaining = contracts.filter((c) => c.id !== ctr.id);
      await persistContractsList(remaining);

      const linkedEvents = findLinkedContractEvents(ctr);
      if (linkedEvents.length > 0) {
        await Promise.allSettled(
          linkedEvents.map((ev) => deleteCalendarEvent(ev.id))
        );
      }

      if (ctr.fileKey || ctr.fileUrl) {
        await deleteMediaFromR2([ctr.fileKey || ctr.fileUrl]);
      }

      try {
        await logActivity({
          action: 'talent_updated',
          talentId: talent.id,
          talentName: talentDisplayName,
          actorName: resolveActorName(user),
          details: `Removeu o contrato "${ctr.title}" de ${talentDisplayName}.`,
        });
      } catch {
        // ignore logging failure
      }
    } catch (err) {
      onContractDeleteRevert?.(ctr.id);
      setErrorMsg(
        err?.message || 'Não foi possível excluir o contrato. Tente novamente.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#F4F4F5]">
            Contratos do Talento
          </h3>
          <p className="text-xs text-[#A1A1AA]">
            Crie contratos pelo construtor da agência ou envie arquivos assinados com alertas de vigência.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openCreateMode('upload')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] bg-[#141417] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Enviar arquivo</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateMode('builder')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo contrato</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-3.5 py-2.5 flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <p className="text-xs text-red-400 leading-relaxed">{errorMsg}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            aria-label="Fechar aviso"
            className="text-red-400 hover:text-red-300 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Formulário: Construtor ou Upload */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#27272A]">
            <div className="flex items-center gap-2">
              <FileSignature className="w-4 h-4 text-[#FAFAFA]" />
              <span className="text-xs font-semibold text-[#F4F4F5]">
                {formState.id
                  ? 'Editar Contrato'
                  : formState.mode === 'upload'
                  ? 'Enviar Documento de Contrato'
                  : 'Construtor de Contrato da Agência'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg bg-[#09090B] border border-[#27272A] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setFormState((prev) => ({ ...prev, mode: 'builder' }))
                  }
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    formState.mode === 'builder'
                      ? 'bg-[#FAFAFA] text-[#09090B]'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  Construtor
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFormState((prev) => ({ ...prev, mode: 'upload' }))
                  }
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    formState.mode === 'upload'
                      ? 'bg-[#FAFAFA] text-[#09090B]'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  Upload
                </button>
              </div>

              <button
                type="button"
                onClick={closeForm}
                disabled={isSaving}
                className="text-xs text-[#A1A1AA] hover:text-[#F4F4F5] disabled:opacity-50 cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-200">
                Contratante *
              </label>
              <input
                type="text"
                value={formState.contractor}
                disabled={isSaving}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    contractor: stripEmojis(e.target.value),
                  }))
                }
                placeholder="Ex.: Évora Models, Campanha Verão, Agência Parceira"
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-200">
                Título / Identificação
              </label>
              <input
                type="text"
                value={formState.title}
                disabled={isSaving}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    title: stripEmojis(e.target.value),
                  }))
                }
                placeholder="Ex.: Contrato de Permanência 2026"
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-200">
                Tipo *
              </label>
              <div className="relative">
                <select
                  value={formState.type}
                  disabled={isSaving}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, type: e.target.value }))
                  }
                  className="w-full appearance-none px-3 py-2 pr-8 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
                >
                  {CONTRACT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-200">
                Status *
              </label>
              <div className="relative">
                <select
                  value={formState.status}
                  disabled={isSaving}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, status: e.target.value }))
                  }
                  className="w-full appearance-none px-3 py-2 pr-8 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
                >
                  {CONTRACT_STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1 min-w-0 w-full overflow-hidden">
              <label className="block text-[11px] font-medium text-zinc-200">
                Data de Início *
              </label>
              <input
                type="date"
                value={formState.startDate}
                disabled={isSaving}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    startDate: e.target.value,
                  }))
                }
                className="block w-full min-w-0 max-w-full box-border appearance-none px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div className="space-y-1 min-w-0 w-full overflow-hidden">
              <label className="block text-[11px] font-medium text-zinc-200">
                Data de Término
              </label>
              <input
                type="date"
                value={formState.endDate}
                disabled={isSaving}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    endDate: e.target.value,
                  }))
                }
                className="block w-full min-w-0 max-w-full box-border appearance-none px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-200">
                Moeda
              </label>
              <div className="relative">
                <select
                  value={formState.currency}
                  disabled={isSaving}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      currency: e.target.value,
                    }))
                  }
                  className="w-full appearance-none px-3 py-2 pr-8 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
                >
                  {CONTRACT_CURRENCY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-200">
                Valor a ser Pago
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={formState.amountToPay}
                disabled={isSaving}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    amountToPay: stripEmojis(e.target.value),
                  }))
                }
                placeholder="0,00"
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder:text-[#71717A] tabular-nums focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-200">
                Valor a Receber
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={formState.amountToReceive}
                disabled={isSaving}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    amountToReceive: stripEmojis(e.target.value),
                  }))
                }
                placeholder="0,00"
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder:text-[#71717A] tabular-nums focus:outline-none focus:border-zinc-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-200">
                Comissão (%)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={formState.commissionPercent}
                disabled={isSaving}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    commissionPercent: stripEmojis(e.target.value),
                  }))
                }
                placeholder="Ex.: 20"
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder:text-[#71717A] tabular-nums focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-[11px] font-medium text-zinc-200">
                Observações / Cláusulas
              </label>
              <input
                type="text"
                value={formState.notes}
                disabled={isSaving}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    notes: stripEmojis(e.target.value),
                  }))
                }
                placeholder="Território, exclusividade, condições de pagamento..."
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-zinc-500"
              />
            </div>
          </div>

          {/* Arquivo anexo */}
          <div className="space-y-2 pt-1">
            <label className="block text-[11px] font-medium text-zinc-200">
              Arquivo do Contrato{' '}
              {formState.mode === 'upload' ? '*' : '(opcional)'}
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept={DOCUMENT_ACCEPT_ATTR}
              disabled={isSaving}
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                setSelectedFile(file);
              }}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] bg-[#09090B] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
              >
                <Paperclip className="w-3.5 h-3.5 text-[#A1A1AA]" />
                <span>
                  {selectedFile || formState.fileName
                    ? 'Substituir arquivo'
                    : 'Anexar PDF / Documento'}
                </span>
              </button>
              {(selectedFile?.name || formState.fileName) && (
                <span className="text-xs text-[#A1A1AA] truncate max-w-[260px]">
                  {selectedFile?.name || formState.fileName}
                </span>
              )}
            </div>
          </div>

          {isSaving && selectedFile && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
                <span>Enviando documento...</span>
                <span className="tabular-nums font-medium text-[#F4F4F5]">
                  {uploadProgress}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#27272A] overflow-hidden">
                <div
                  className="h-full bg-[#FAFAFA] transition-all duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#27272A]">
            <button
              type="button"
              disabled={isSaving}
              onClick={() =>
                generateContractSummaryPdf(
                  {
                    ...formState,
                    amountToPay: parseContractAmount(formState.amountToPay),
                    amountToReceive: parseContractAmount(
                      formState.amountToReceive
                    ),
                  },
                  talentDisplayName
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] bg-[#09090B] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Pré-visualizar PDF</span>
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-50 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Salvando...</span>
                </>
              ) : (
                <span>{formState.id ? 'Salvar alterações' : 'Salvar contrato'}</span>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Lista de Contratos */}
      {enrichedContracts.length > 0 ? (
        <div className="space-y-3">
          {enrichedContracts.map((ctr) => {
            const badgeClass =
              SEVERITY_BADGE_MAP[ctr.alert?.severity] ||
              SEVERITY_BADGE_MAP.neutral;
            const isConfirmingDelete = confirmDeleteId === ctr.id;
            const isDeleting = deletingId === ctr.id;

            return (
              <div
                key={ctr.id}
                className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-[#F4F4F5] truncate">
                        {ctr.title}
                      </h4>
                      <span className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-medium text-[#A1A1AA]">
                        {ctr.type}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${badgeClass}`}
                      >
                        {ctr.alert?.badgeLabel || ctr.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#A1A1AA]">
                      {ctr.contractor
                        ? `Contratante: ${ctr.contractor}`
                        : 'Sem contratante informado'}
                      {ctr.alert?.detailLabel ? ` • ${ctr.alert.detailLabel}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        generateContractSummaryPdf(ctr, talentDisplayName)
                      }
                      title="Exportar resumo em PDF"
                      className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 transition-colors cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditMode(ctr)}
                      title="Editar contrato"
                      className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(deletingId)}
                      onClick={() =>
                        setConfirmDeleteId((prev) =>
                          prev === ctr.id ? null : ctr.id
                        )
                      }
                      title="Excluir contrato"
                      className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-red-400 hover:border-red-500/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Vigência e Valores */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <div className="bg-[#09090B] border border-[#27272A] rounded-lg px-3 py-2">
                    <span className="text-[10px] uppercase tracking-wider text-[#71717A] flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      Vigência
                    </span>
                    <p className="text-xs font-medium text-[#F4F4F5] mt-0.5 tabular-nums">
                      {formatContractDateBr(ctr.startDate)} →{' '}
                      {ctr.endDate ? formatContractDateBr(ctr.endDate) : 'Indeterminado'}
                    </p>
                  </div>

                  <div className="bg-[#09090B] border border-[#27272A] rounded-lg px-3 py-2">
                    <span className="text-[10px] uppercase tracking-wider text-[#71717A]">
                      Valor a ser Pago
                    </span>
                    <p className="text-xs font-semibold text-rose-400 mt-0.5 tabular-nums">
                      {formatContractCurrency(ctr.amountToPay, ctr.currency)}
                    </p>
                  </div>

                  <div className="bg-[#09090B] border border-[#27272A] rounded-lg px-3 py-2">
                    <span className="text-[10px] uppercase tracking-wider text-[#71717A]">
                      Valor a Receber
                    </span>
                    <p className="text-xs font-semibold text-emerald-400 mt-0.5 tabular-nums">
                      {formatContractCurrency(ctr.amountToReceive, ctr.currency)}
                    </p>
                  </div>
                </div>

                {ctr.notes && (
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">
                    {ctr.notes}
                  </p>
                )}

                {ctr.fileUrl && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#27272A]">
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA] truncate max-w-[260px]">
                      <Paperclip className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {ctr.fileName || 'Documento anexo'}
                      </span>
                    </span>

                    <div className="flex items-center gap-3">
                      <a
                        href={ctr.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#F4F4F5] hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir</span>
                      </a>
                      <a
                        href={ctr.fileUrl}
                        download={ctr.fileName || 'contrato'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Baixar</span>
                      </a>
                    </div>
                  </div>
                )}

                {isConfirmingDelete && (
                  <div className="pt-2 border-t border-[#27272A] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-red-400">
                      Remover este contrato permanentemente?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-lg bg-[#09090B] border border-[#27272A] text-xs text-[#F4F4F5] cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => handleDeleteContract(ctr)}
                        className="theme-dark-preserve inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        {isDeleting ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Trash2 className="w-3 h-3" />
                        )}
                        <span>Excluir</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[#141417] border border-[#27272A] rounded-xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
            <FileSignature className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">
              Contratos — Sem registros
            </h3>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Nenhum contrato vinculado até o momento. Use o construtor da agência ou envie um documento assinado.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
