import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Paperclip,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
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
  formatContractDateBr,
  parseContractDateToLocal,
} from '../../utils/talentContractsUtils';

export const DOC_CATEGORY_OPTIONS = [
  'Contrato',
  'Identidade (RG / CPF)',
  'Passaporte',
  'Visto',
  'Autorização / Release',
  'DRT / Registro',
  'Fiscal / Comprovante',
  'Outro',
];

function formatFileSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num < 1024 * 1024) {
    return `${Math.max(1, Math.round(num / 1024))} KB`;
  }
  return `${(num / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

function normalizeDocumentEntry(entry, idx = 0) {
  if (!entry || typeof entry !== 'object') return null;

  const cleanStr = (v) => stripEmojis(String(v ?? '')).trim();
  const url = cleanStr(entry.url || entry.fileUrl || '');
  const title =
    cleanStr(entry.title || entry.name || entry.fileName) ||
    `Documento #${idx + 1}`;
  const id =
    cleanStr(entry.id) || `doc-${idx}-${(url || title).slice(-8)}`;

  return {
    id,
    title,
    category: cleanStr(entry.category) || 'Outro',
    documentNumber: cleanStr(entry.documentNumber || ''),
    expiresAt: cleanStr(entry.expiresAt || ''),
    notes: cleanStr(entry.notes || ''),
    fileName: cleanStr(entry.fileName || entry.name || title),
    contentType: cleanStr(entry.contentType || ''),
    size: typeof entry.size === 'number' ? entry.size : null,
    url: url || null,
    key: cleanStr(entry.key || '') || null,
    createdAt: entry.createdAt || new Date().toISOString(),
    uploadedBy: cleanStr(entry.uploadedBy || ''),
  };
}

export function extractTalentDocuments(
  talent,
  { addedItems = [], deletedIds = new Set() } = {}
) {
  if (!talent || typeof talent !== 'object') return [];
  const byId = new Map();

  const pushRaw = (entry, idx) => {
    const normalized = normalizeDocumentEntry(entry, idx);
    if (!normalized) return;
    if (deletedIds.has(normalized.id)) return;
    byId.set(normalized.id, normalized);
  };

  if (Array.isArray(talent.overview?.docs)) {
    talent.overview.docs.forEach((item, idx) => pushRaw(item, idx));
  }
  if (Array.isArray(talent.documents)) {
    talent.documents.forEach((item, idx) => pushRaw(item, idx));
  }
  if (Array.isArray(addedItems)) {
    addedItems.forEach((item, idx) => pushRaw(item, idx));
  }

  return Array.from(byId.values()).sort((a, b) => {
    const msA = Date.parse(a.createdAt || '') || 0;
    const msB = Date.parse(b.createdAt || '') || 0;
    return msB - msA;
  });
}

function getExpirationBadge(expiresAt) {
  if (!expiresAt) return null;
  const expDate = parseContractDateToLocal(expiresAt);
  if (!expDate) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round(
    (expDate.getTime() - today.getTime()) / (24 * 60 * 60 * 1000)
  );
  if (diffDays < 0) {
    return {
      label: 'Vencido',
      className: 'bg-red-500/15 border-red-500/35 text-red-400',
    };
  }
  if (diffDays <= 45) {
    return {
      label: diffDays === 0 ? 'Vence hoje' : `Vence em ${diffDays}d`,
      className: 'bg-amber-500/15 border-amber-500/35 text-amber-400',
    };
  }
  return {
    label: `Validade: ${formatContractDateBr(expiresAt)}`,
    className: 'bg-[#09090B] border-[#27272A] text-[#A1A1AA]',
  };
}

export default function TalentDocsTab({
  talent,
  documents = [],
  contracts = [],
  onDocAdded,
  onDocDeleted,
  onDocDeleteRevert,
  onPreviewOpenChange,
}) {
  const { user } = useAuth();
  const fileInputRef = useRef(null);

  const [formOpen, setFormOpen] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [categoryInput, setCategoryInput] = useState('Identidade (RG / CPF)');
  const [docNumberInput, setDocNumberInput] = useState('');
  const [expiresAtInput, setExpiresAtInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState('Todos');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const filteredDocuments = useMemo(() => {
    const list = Array.isArray(documents) ? documents : [];
    if (activeCategoryFilter === 'Todos') return list;
    return list.filter((d) => d.category === activeCategoryFilter);
  }, [documents, activeCategoryFilter]);

  const contractAttachments = useMemo(() => {
    return (Array.isArray(contracts) ? contracts : []).filter(
      (c) => c && c.fileUrl
    );
  }, [contracts]);

  if (!talent) return null;

  const talentDisplayName =
    stripEmojis(talent.stageName || talent.fullName || 'Talento').trim() ||
    'Talento';

  const resetForm = () => {
    setFormOpen(false);
    setTitleInput('');
    setCategoryInput('Identidade (RG / CPF)');
    setDocNumberInput('');
    setExpiresAtInput('');
    setNotesInput('');
    setSelectedFile(null);
    setUploadProgress(0);
    setErrorMsg('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openPreview = (docItem) => {
    setPreviewDoc(docItem);
    onPreviewOpenChange?.(Boolean(docItem));
  };

  const closePreview = () => {
    setPreviewDoc(null);
    onPreviewOpenChange?.(false);
  };

  const persistDocumentsList = async (nextList) => {
    const cleanList = nextList.map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category || 'Outro',
      documentNumber: item.documentNumber || '',
      expiresAt: item.expiresAt || '',
      notes: item.notes || '',
      fileName: item.fileName || item.title,
      contentType: item.contentType || '',
      size: typeof item.size === 'number' ? item.size : null,
      url: item.url || null,
      key: item.key || null,
      createdAt: item.createdAt || new Date().toISOString(),
      uploadedBy: item.uploadedBy || resolveActorName(user),
    }));

    const talentRef = doc(db, 'talents', talent.id);
    await updateDoc(talentRef, {
      documents: cleanList,
      'overview.docs': cleanList,
      updatedAt: serverTimestamp(),
      updatedAtIso: new Date().toISOString(),
    });
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (isUploading) return;

    if (!selectedFile) {
      setErrorMsg('Selecione um arquivo (PDF, DOC, imagem, etc.) para enviar.');
      return;
    }

    setErrorMsg('');
    setIsUploading(true);
    setUploadProgress(0);

    try {
      const uploaded = await uploadDocumentToR2(
        selectedFile,
        `talents/${talent.id}/docs`,
        {
          onProgress: (pct) => setUploadProgress(pct),
        }
      );

      const cleanTitle =
        stripEmojis(titleInput).trim() ||
        stripEmojis(selectedFile.name.replace(/\.[^.]+$/, '')).trim() ||
        categoryInput;

      const newEntry = {
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: cleanTitle,
        category: categoryInput || 'Outro',
        documentNumber: stripEmojis(docNumberInput).trim(),
        expiresAt: expiresAtInput || '',
        notes: stripEmojis(notesInput).trim(),
        fileName: uploaded.fileName || selectedFile.name,
        contentType: uploaded.contentType || selectedFile.type || '',
        size: uploaded.size || selectedFile.size || null,
        url: uploaded.publicUrl,
        key: uploaded.key || null,
        createdAt: new Date().toISOString(),
        uploadedBy: resolveActorName(user),
      };

      const nextList = [newEntry, ...documents];
      await persistDocumentsList(nextList);
      onDocAdded?.(newEntry);

      try {
        await logActivity({
          action: 'talent_updated',
          talentId: talent.id,
          talentName: talentDisplayName,
          actorName: resolveActorName(user),
          details: `Anexou o documento "${cleanTitle}" (${newEntry.category}) para ${talentDisplayName}.`,
        });
      } catch {
        // Logging failure must not block document save
      }

      resetForm();
    } catch (err) {
      setErrorMsg(
        err?.message || 'Não foi possível enviar o documento. Tente novamente.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDocument = async (item) => {
    if (!item || deletingId) return;
    setErrorMsg('');
    setDeletingId(item.id);
    setConfirmDeleteId(null);
    onDocDeleted?.(item.id);

    try {
      const remaining = documents.filter((d) => d.id !== item.id);
      await persistDocumentsList(remaining);

      if (item.key || item.url) {
        await deleteMediaFromR2([item.key || item.url]);
      }

      try {
        await logActivity({
          action: 'talent_updated',
          talentId: talent.id,
          talentName: talentDisplayName,
          actorName: resolveActorName(user),
          details: `Removeu o documento "${item.title}" de ${talentDisplayName}.`,
        });
      } catch {
        // ignore
      }
    } catch (err) {
      onDocDeleteRevert?.(item.id);
      setErrorMsg(
        err?.message || 'Não foi possível excluir o documento. Tente novamente.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const isPreviewableImage = (item) => {
    const type = String(item?.contentType || '').toLowerCase();
    const url = String(item?.url || '').toLowerCase();
    return (
      type.startsWith('image/') ||
      /\.(jpg|jpeg|png|webp)(\?|$)/.test(url)
    );
  };

  const isPreviewablePdf = (item) => {
    const type = String(item?.contentType || '').toLowerCase();
    const url = String(item?.url || '').toLowerCase();
    return type === 'application/pdf' || /\.pdf(\?|$)/.test(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#F4F4F5]">
            Documentos do Talento
          </h3>
          <p className="text-xs text-[#A1A1AA]">
            Passaportes, vistos, RGs, autorizações, releases e contratos em PDF, DOC ou imagem (até 25 MB).
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMsg('');
            setFormOpen((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Enviar documento</span>
        </button>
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

      {/* Formulário de Upload */}
      {formOpen && (
        <form
          onSubmit={handleUploadSubmit}
          className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F4F4F5]">
              Anexar documento ao prontuário
            </span>
            <button
              type="button"
              onClick={resetForm}
              disabled={isUploading}
              className="text-xs text-[#A1A1AA] hover:text-[#F4F4F5] disabled:opacity-50 cursor-pointer"
            >
              Cancelar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-200">
                Categoria *
              </label>
              <div className="relative">
                <select
                  value={categoryInput}
                  disabled={isUploading}
                  onChange={(e) => setCategoryInput(e.target.value)}
                  className="w-full appearance-none px-3 py-2 pr-8 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
                >
                  {DOC_CATEGORY_OPTIONS.map((opt) => (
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
                Título / Descrição (opcional)
              </label>
              <input
                type="text"
                value={titleInput}
                disabled={isUploading}
                onChange={(e) => setTitleInput(stripEmojis(e.target.value))}
                placeholder="Ex.: Passaporte Italiano, Autorização de Imagem"
                maxLength={80}
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-200">
                Número / Referência (opcional)
              </label>
              <input
                type="text"
                value={docNumberInput}
                disabled={isUploading}
                onChange={(e) => setDocNumberInput(stripEmojis(e.target.value))}
                placeholder="Ex.: AB123456"
                maxLength={40}
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div className="space-y-1 min-w-0 w-full overflow-hidden">
              <label className="block text-[11px] font-medium text-zinc-200">
                Validade / Vencimento (opcional)
              </label>
              <input
                type="date"
                value={expiresAtInput}
                disabled={isUploading}
                onChange={(e) => setExpiresAtInput(e.target.value)}
                className="block w-full min-w-0 max-w-full box-border appearance-none px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-zinc-200">
              Observações (opcional)
            </label>
            <input
              type="text"
              value={notesInput}
              disabled={isUploading}
              onChange={(e) => setNotesInput(stripEmojis(e.target.value))}
              placeholder="Notas internas sobre o documento..."
              maxLength={140}
              className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-zinc-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-medium text-zinc-200">
              Arquivo (PDF, DOC, DOCX, XLS, XLSX, TXT, CSV, JPG, PNG, WebP) *
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept={DOCUMENT_ACCEPT_ATTR}
              disabled={isUploading}
              onChange={(e) => {
                setErrorMsg('');
                setSelectedFile(e.target.files?.[0] || null);
              }}
              className="block w-full text-xs text-[#A1A1AA] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#27272A] file:bg-[#09090B] file:text-xs file:font-medium file:text-[#F4F4F5] hover:file:bg-[#27272A]/60 cursor-pointer"
            />
            {selectedFile && (
              <p className="text-[11px] text-[#A1A1AA]">
                Selecionado:{' '}
                <span className="text-[#F4F4F5] font-medium">
                  {selectedFile.name}
                </span>{' '}
                ({formatFileSize(selectedFile.size)})
              </p>
            )}
          </div>

          {isUploading && (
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

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isUploading || !selectedFile}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Enviando...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Confirmar envio</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Filtro por categoria */}
      {documents.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {['Todos', ...DOC_CATEGORY_OPTIONS].map((cat) => {
            const count =
              cat === 'Todos'
                ? documents.length
                : documents.filter((d) => d.category === cat).length;
            if (cat !== 'Todos' && count === 0) return null;
            const active = activeCategoryFilter === cat;

            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded-full border text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                    : 'bg-[#141417] border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Lista de Documentos */}
      {filteredDocuments.length > 0 ? (
        <div className="space-y-2.5">
          {filteredDocuments.map((item) => {
            const expBadge = getExpirationBadge(item.expiresAt);
            const sizeLabel = formatFileSize(item.size);
            const isConfirmingDelete = confirmDeleteId === item.id;
            const isDeleting = deletingId === item.id;
            const canPreview =
              Boolean(item.url) &&
              (isPreviewableImage(item) || isPreviewablePdf(item));

            return (
              <div
                key={item.id}
                className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-[#F4F4F5] truncate">
                        {item.title}
                      </h4>
                      <span className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] text-[#A1A1AA]">
                        {item.category}
                      </span>
                      {expBadge && (
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-medium ${expBadge.className}`}
                        >
                          {expBadge.label}
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-[#A1A1AA] tabular-nums">
                      {[
                        item.documentNumber ? `Nº ${item.documentNumber}` : '',
                        sizeLabel,
                        item.createdAt
                          ? `Enviado em ${formatContractDateBr(item.createdAt)}`
                          : '',
                        item.uploadedBy ? `Por ${item.uploadedBy}` : '',
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                    </p>

                    {item.notes && (
                      <p className="text-xs text-[#71717A]">{item.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {canPreview && (
                      <button
                        type="button"
                        onClick={() => openPreview(item)}
                        title="Visualizar documento"
                        className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {item.url && (
                      <>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Abrir em nova aba"
                          className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={item.url}
                          download={item.fileName || item.title}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Baixar arquivo"
                          className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={Boolean(deletingId)}
                      onClick={() =>
                        setConfirmDeleteId((prev) =>
                          prev === item.id ? null : item.id
                        )
                      }
                      title="Excluir documento"
                      className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-red-400 hover:border-red-500/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isConfirmingDelete && (
                  <div className="pt-2 border-t border-[#27272A] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-red-400">
                      Remover este documento permanentemente?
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
                        onClick={() => handleDeleteDocument(item)}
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
            <FileText className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">
              Docs — Sem registros
            </h3>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Nenhum documento anexado ao prontuário do talento. Envie passaportes, RGs, vistos ou autorizações.
            </p>
          </div>
        </div>
      )}

      {/* Anexos vinculados em Contratos */}
      {contractAttachments.length > 0 && (
        <div className="pt-2 border-t border-[#27272A] space-y-2">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
            Anexos de Contratos ({contractAttachments.length})
          </h4>
          <div className="space-y-1.5">
            {contractAttachments.map((ctr) => (
              <div
                key={`ctr-doc-${ctr.id}`}
                className="bg-[#09090B] border border-[#27272A] rounded-lg px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Paperclip className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
                  <span className="text-xs text-[#F4F4F5] truncate">
                    {ctr.fileName || ctr.title}
                  </span>
                </div>
                <a
                  href={ctr.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] shrink-0"
                >
                  Abrir →
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal de Pré-visualização de Documento */}
      {previewDoc && (
        <div
          onClick={closePreview}
          className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-content-fade theme-dark-preserve"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl h-[85vh] bg-[#141417] border border-[#27272A] rounded-2xl overflow-hidden flex flex-col shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-[#27272A] flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[#F4F4F5] truncate">
                {previewDoc.title}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#09090B] border border-[#27272A] text-xs text-[#F4F4F5]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir em nova aba</span>
                </a>
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label="Fechar visualização"
                  className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-[#09090B] overflow-auto flex items-center justify-center p-3">
              {isPreviewableImage(previewDoc) ? (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.title}
                  className="max-w-full max-h-full object-contain rounded-lg"
                />
              ) : (
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.title}
                  className="w-full h-full border-0 rounded-lg bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
