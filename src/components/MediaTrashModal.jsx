import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Folder,
  Loader2,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import SmartImage from './ui/SmartImage';
import { useMediaTrash } from '../context/MediaTrashContext';
import {
  ORIGINAL_SECTION_META,
  getRemainingTrashDays,
  permanentlyDeleteTrashMedia,
  purgeExpiredTrashMedia,
  restoreMediaFromTrash,
} from '../services/mediaTrashService';
import { formatTitleCase, getTalentInitials } from './talents/TalentCard';
import { stripEmojis } from '../utils/fichaValidation';

function normalizeFolderKey(item) {
  if (item?.talentId) return `id:${item.talentId}`;
  const normalizedName = String(item?.talentName || 'talento')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
  return `name:${normalizedName || 'talento'}`;
}

function formatDatePtBr(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR');
}

function formatExpiryBadge(days) {
  if (days <= 0) return 'Expira hoje';
  if (days === 1) return 'Expira em 1 dia';
  return `Expira em ${days} dias`;
}

function formatFolderExpiryCountdown(days) {
  if (days <= 0) return 'Próxima expiração hoje';
  if (days === 1) return 'Próxima expiração em 1 dia';
  return `Próxima expiração em ${days} dias`;
}

export default function MediaTrashModal({ isOpen, onClose, talents = [] }) {
  const { trashItems, trashLoading } = useMediaTrash();

  const [activeFolderKey, setActiveFolderKey] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [busyAction, setBusyAction] = useState(false);
  const [confirmPermanent, setConfirmPermanent] = useState(null);
  const [profileOverwritePrompt, setProfileOverwritePrompt] = useState(null);
  const [lightboxItem, setLightboxItem] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setActiveFolderKey(null);
      setSearchQuery('');
      setSelectedIds([]);
      setConfirmPermanent(null);
      setProfileOverwritePrompt(null);
      setLightboxItem(null);
      setToast(null);
      return;
    }
    purgeExpiredTrashMedia(trashItems);
  }, [isOpen, trashItems]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const talentsById = useMemo(() => {
    const map = new Map();
    (Array.isArray(talents) ? talents : []).forEach((t) => {
      if (t?.id) map.set(String(t.id), t);
    });
    return map;
  }, [talents]);

  const folders = useMemo(() => {
    const groups = new Map();
    trashItems.forEach((item) => {
      const key = normalizeFolderKey(item);
      const liveTalent = item.talentId
        ? talentsById.get(String(item.talentId))
        : null;
      const daysLeft = getRemainingTrashDays(item.expiresAt);

      if (!groups.has(key)) {
        groups.set(key, {
          key,
          talentId: item.talentId || '',
          talentName: formatTitleCase(
            liveTalent?.stageName ||
              liveTalent?.fullName ||
              item.talentName ||
              'Talento'
          ),
          talentCode: liveTalent?.code || item.talentCode || '',
          talentPhoto:
            liveTalent?.photoUrl ||
            liveTalent?.coverUrl ||
            item.talentPhoto ||
            null,
          items: [],
          minRemainingDays: daysLeft,
          latestDeletedAtMs: Date.parse(item.deletedAt || '') || 0,
        });
      }

      const group = groups.get(key);
      group.items.push(item);
      if (daysLeft < group.minRemainingDays) {
        group.minRemainingDays = daysLeft;
      }
      const deletedMs = Date.parse(item.deletedAt || '') || 0;
      if (deletedMs > group.latestDeletedAtMs) {
        group.latestDeletedAtMs = deletedMs;
      }
    });

    return Array.from(groups.values()).sort(
      (a, b) => b.latestDeletedAtMs - a.latestDeletedAtMs
    );
  }, [trashItems, talentsById]);

  const filteredFolders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return folders;
    return folders.filter((f) => {
      const hay = `${f.talentName} ${f.talentCode}`.toLowerCase();
      return hay.includes(q);
    });
  }, [folders, searchQuery]);

  const activeFolder = useMemo(() => {
    if (!activeFolderKey) return null;
    return folders.find((f) => f.key === activeFolderKey) || null;
  }, [folders, activeFolderKey]);

  useEffect(() => {
    if (activeFolderKey && !activeFolder && !trashLoading) {
      setActiveFolderKey(null);
      setSelectedIds([]);
    }
  }, [activeFolderKey, activeFolder, trashLoading]);

  useEffect(() => {
    if (!activeFolder) {
      setSelectedIds([]);
      return;
    }
    const valid = new Set(activeFolder.items.map((i) => i.id));
    setSelectedIds((prev) => prev.filter((id) => valid.has(id)));
  }, [activeFolder]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (lightboxItem) {
        event.stopPropagation();
        setLightboxItem(null);
      } else if (profileOverwritePrompt) {
        event.stopPropagation();
        setProfileOverwritePrompt(null);
      } else if (confirmPermanent) {
        event.stopPropagation();
        setConfirmPermanent(null);
      } else if (activeFolderKey) {
        event.stopPropagation();
        setActiveFolderKey(null);
        setSelectedIds([]);
      } else {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isOpen,
    lightboxItem,
    profileOverwritePrompt,
    confirmPermanent,
    activeFolderKey,
    onClose,
  ]);

  if (!isOpen) return null;

  const selectedSet = new Set(selectedIds);
  const allFolderSelected =
    Boolean(activeFolder?.items?.length) &&
    activeFolder.items.every((item) => selectedSet.has(item.id));

  const toggleSelectItem = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (!activeFolder) return;
    if (allFolderSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(activeFolder.items.map((i) => i.id));
    }
  };

  const executeRestore = async (itemsToRestore, { overwriteProfile = false } = {}) => {
    if (!Array.isArray(itemsToRestore) || itemsToRestore.length === 0 || busyAction) {
      return;
    }
    setBusyAction(true);
    try {
      const result = await restoreMediaFromTrash(itemsToRestore, {
        overwriteProfile,
      });

      if (result.skippedProfileOverwrite?.length > 0 && !overwriteProfile) {
        setProfileOverwritePrompt(result.skippedProfileOverwrite);
      }

      if (result.missingTalents?.length > 0) {
        const names = result.missingTalents
          .map((m) => m.talentName)
          .filter(Boolean)
          .join(', ');
        setToast({
          type: 'warning',
          message: `Não foi possível restaurar: o perfil de ${
            names || 'talento'
          } não existe mais no Firestore.`,
        });
      } else if (result.restoredCount > 0) {
        setSelectedIds((prev) =>
          prev.filter((id) => !result.restoredIds.includes(id))
        );
        setToast({
          type: 'success',
          message:
            result.restoredCount === 1
              ? 'Imagem restaurada para o álbum original com sucesso.'
              : `${result.restoredCount} imagens restauradas para os álbuns originais com sucesso.`,
        });
      }
    } catch (err) {
      console.error('Erro ao restaurar mídias da Lixeira:', err);
      setToast({
        type: 'error',
        message:
          err?.message || 'Não foi possível restaurar as imagens selecionadas.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const executePermanentDelete = async (itemsToDelete) => {
    if (!Array.isArray(itemsToDelete) || itemsToDelete.length === 0 || busyAction) {
      return;
    }
    setBusyAction(true);
    setConfirmPermanent(null);
    try {
      const { deletedCount, r2Result } = await permanentlyDeleteTrashMedia(
        itemsToDelete
      );
      const deletedIdSet = new Set(itemsToDelete.map((i) => i.id));
      setSelectedIds((prev) => prev.filter((id) => !deletedIdSet.has(id)));
      const hasR2PartialFailure =
        r2Result && !r2Result.ok && !r2Result.unavailable && !r2Result.skipped;
      setToast({
        type: 'success',
        message:
          deletedCount === 1
            ? hasR2PartialFailure
              ? 'Imagem excluída da Lixeira (alguns arquivos no storage não puderam ser removidos).'
              : 'Imagem excluída permanentemente da Lixeira.'
            : hasR2PartialFailure
            ? `${deletedCount} imagens excluídas da Lixeira (alguns arquivos no storage não puderam ser removidos).`
            : `${deletedCount} imagens excluídas permanentemente da Lixeira.`,
      });
    } catch (err) {
      console.error('Erro ao excluir permanentemente da Lixeira:', err);
      setToast({
        type: 'error',
        message:
          err?.message ||
          'Não foi possível excluir permanentemente as imagens selecionadas.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Lixeira de Mídias"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-content-fade"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[calc(100vw-1.5rem)] sm:w-full max-w-5xl min-w-0 max-h-[90vh] bg-[#09090B] border border-[#27272A] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Header */}
        <div className="px-5 py-4 bg-[#141417] border-b border-[#27272A] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {activeFolder ? (
              <button
                type="button"
                onClick={() => {
                  setActiveFolderKey(null);
                  setSelectedIds([]);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Voltar para pastas</span>
              </button>
            ) : (
              <div className="w-9 h-9 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#FAFAFA] truncate">
                  {activeFolder ? activeFolder.talentName : 'Lixeira'}
                </h2>
                {activeFolder?.talentCode && (
                  <span className="px-2 py-0.5 rounded-md bg-[#09090B] border border-[#27272A] text-[11px] font-mono text-[#A1A1AA]">
                    {activeFolder.talentCode}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#A1A1AA] tabular-nums">
                  {activeFolder
                    ? `${activeFolder.items.length} ${
                        activeFolder.items.length === 1 ? 'imagem' : 'imagens'
                      }`
                    : `${trashItems.length} ${
                        trashItems.length === 1 ? 'imagem' : 'imagens'
                      }`}
                </span>
              </div>
              <p className="text-xs text-[#A1A1AA] mt-0.5">
                Itens na Lixeira são excluídos permanentemente após 30 dias
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!activeFolder && trashItems.length > 0 && (
              <button
                type="button"
                disabled={busyAction}
                onClick={() =>
                  setConfirmPermanent({
                    title: 'Esvaziar toda a Lixeira?',
                    description: `Todas as ${trashItems.length} imagens de ${folders.length} ${
                      folders.length === 1 ? 'modelo' : 'modelos'
                    } serão excluídas permanentemente e não poderão mais ser restauradas.`,
                    confirmLabel: 'Esvaziar lixeira',
                    items: [...trashItems],
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/30 text-xs font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Esvaziar lixeira</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Lixeira"
              className="p-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-toolbar: Search (Level 1) or Folder Bulk Controls (Level 2) */}
        {!activeFolder ? (
          trashItems.length > 0 && (
            <div className="px-5 py-3 bg-[#141417]/60 border-b border-[#27272A] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(stripEmojis(e.target.value))}
                  placeholder="Buscar pasta por nome do modelo..."
                  className="w-full pl-9 pr-9 py-2 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-xl text-base sm:text-sm text-[#F4F4F5] placeholder:text-[#71717A] outline-none transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Limpar busca"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <span className="text-[11px] text-[#A1A1AA] tabular-nums shrink-0">
                {folders.length}{' '}
                {folders.length === 1 ? 'pasta de modelo' : 'pastas de modelos'}
              </span>
            </div>
          )
        ) : (
          <div className="px-5 py-3 bg-[#141417]/60 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleSelectAll}
                className="px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
              >
                {allFolderSelected ? 'Desmarcar todas' : 'Selecionar todas'}
              </button>

              {selectedIds.length > 0 && (
                <>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() =>
                      executeRestore(
                        activeFolder.items.filter((i) => selectedSet.has(i.id))
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-50 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restaurar selecionadas ({selectedIds.length})</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => {
                      const targets = activeFolder.items.filter((i) =>
                        selectedSet.has(i.id)
                      );
                      setConfirmPermanent({
                        title: `Excluir permanentemente ${targets.length} ${
                          targets.length === 1 ? 'imagem' : 'imagens'
                        }?`,
                        description:
                          'Esta ação não pode ser desfeita. As imagens serão removidas definitivamente da Lixeira.',
                        confirmLabel: `Excluir (${targets.length})`,
                        items: targets,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/30 text-xs font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Excluir permanentemente ({selectedIds.length})</span>
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              disabled={busyAction}
              onClick={() =>
                setConfirmPermanent({
                  title: `Esvaziar pasta de ${activeFolder.talentName}?`,
                  description: `Todas as ${activeFolder.items.length} imagens desta pasta serão excluídas permanentemente.`,
                  confirmLabel: 'Esvaziar pasta',
                  items: [...activeFolder.items],
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/30 text-xs font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Esvaziar pasta</span>
            </button>
          </div>
        )}

        {/* Toast Banner */}
        {toast && (
          <div className="px-5 pt-3 shrink-0">
            <div
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs ${
                toast.type === 'error'
                  ? 'bg-red-500/10 border-red-500/30 text-red-400'
                  : toast.type === 'warning'
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                  : 'bg-[#141417] border-[#27272A] text-[#F4F4F5]'
              }`}
            >
              <span className="flex items-center gap-2">
                {toast.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{toast.message}</span>
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer shrink-0"
                aria-label="Fechar notificação"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {trashLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-6 h-6 text-[#F4F4F5] animate-spin" />
              <p className="text-xs text-[#A1A1AA]">
                Carregando itens da Lixeira...
              </p>
            </div>
          ) : trashItems.length === 0 ? (
            <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-12 text-center space-y-3 max-w-md mx-auto my-6">
              <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#F4F4F5]">
                  Lixeira vazia
                </h3>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  Nenhuma foto ou imagem excluída nos últimos 30 dias. Quando um
                  booker remover uma imagem, ela aparecerá aqui organizada por
                  modelo.
                </p>
              </div>
            </div>
          ) : !activeFolder ? (
            filteredFolders.length === 0 ? (
              <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-10 text-center space-y-2 max-w-md mx-auto my-6">
                <p className="text-sm font-semibold text-[#F4F4F5]">
                  Nenhuma pasta encontrada
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  Nenhum modelo na Lixeira corresponde a "{searchQuery}".
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredFolders.map((folder) => {
                  const previewItems = folder.items.slice(0, 4);
                  const isUrgent = folder.minRemainingDays <= 5;
                  return (
                    <button
                      key={folder.key}
                      type="button"
                      onClick={() => {
                        setActiveFolderKey(folder.key);
                        setSelectedIds([]);
                      }}
                      className="group text-left bg-[#141417] border border-[#27272A] hover:border-zinc-500 rounded-2xl p-4 space-y-3.5 transition-all cursor-pointer"
                    >
                      {/* Mini 2x2 Thumbnail Grid */}
                      <div className="relative aspect-[4/3] rounded-xl bg-[#09090B] border border-[#27272A] overflow-hidden">
                        {previewItems.length === 1 ? (
                          <SmartImage
                            src={previewItems[0].url}
                            alt={folder.talentName}
                            className="w-full h-full object-cover object-top group-hover:scale-[1.02]"
                          />
                        ) : (
                          <div className="grid grid-cols-2 grid-rows-2 gap-0.5 w-full h-full bg-[#27272A]">
                            {[0, 1, 2, 3].map((slotIdx) => {
                              const thumb = previewItems[slotIdx];
                              return (
                                <div
                                  key={slotIdx}
                                  className="relative bg-[#09090B] overflow-hidden"
                                >
                                  {thumb ? (
                                    <SmartImage
                                      src={thumb.url}
                                      alt={folder.talentName}
                                      className="w-full h-full object-cover object-top"
                                    />
                                  ) : folder.talentPhoto && slotIdx === 3 ? (
                                    <SmartImage
                                      src={folder.talentPhoto}
                                      alt={folder.talentName}
                                      className="w-full h-full object-cover object-top opacity-35"
                                    />
                                  ) : (
                                    <div className="w-full h-full bg-[#141417]" />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <span className="photo-overlay-badge absolute top-2 left-2 inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/75 border border-white/10 text-[10px] font-medium text-[#F4F4F5]">
                          <Folder className="w-3 h-3" />
                          <span>Pasta</span>
                        </span>

                        <span className="photo-overlay-badge absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/75 border border-white/10 text-[10px] font-semibold tabular-nums text-[#F4F4F5]">
                          {folder.items.length}{' '}
                          {folder.items.length === 1 ? 'imagem' : 'imagens'}
                        </span>
                      </div>

                      {/* Folder Meta */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {folder.talentPhoto ? (
                              <SmartImage
                                src={folder.talentPhoto}
                                alt={folder.talentName}
                                wrapperClassName="w-6 h-6 rounded-full border border-[#27272A] shrink-0 overflow-hidden"
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <div className="w-6 h-6 rounded-full bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[10px] font-semibold text-[#F4F4F5] shrink-0">
                                {getTalentInitials({
                                  stageName: folder.talentName,
                                })}
                              </div>
                            )}
                            <h3 className="text-sm font-semibold text-[#F4F4F5] truncate group-hover:underline">
                              {folder.talentName}
                            </h3>
                          </div>
                          {folder.talentCode && (
                            <span className="px-1.5 py-0.5 rounded bg-[#09090B] border border-[#27272A] text-[10px] font-mono text-[#A1A1AA] shrink-0">
                              {folder.talentCode}
                            </span>
                          )}
                        </div>

                        <p
                          data-trash-expiry={isUrgent ? 'urgent' : 'normal'}
                          className={`inline-flex items-center gap-1.5 text-[11px] tabular-nums ${
                            isUrgent
                              ? 'text-red-400 font-medium'
                              : 'text-[#A1A1AA]'
                          }`}
                        >
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>
                            {formatFolderExpiryCountdown(
                              folder.minRemainingDays
                            )}
                          </span>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {activeFolder.items.map((item) => {
                const isSelected = selectedSet.has(item.id);
                const daysLeft = getRemainingTrashDays(item.expiresAt);
                const isUrgent = daysLeft <= 5;
                const sectionLabel =
                  ORIGINAL_SECTION_META[item.originalSection]?.label ||
                  'Portfolio';

                return (
                  <div
                    key={item.id}
                    data-media-selected={isSelected ? 'true' : undefined}
                    className={`group bg-[#141417] border rounded-xl overflow-hidden flex flex-col transition-all ${
                      isSelected
                        ? 'border-[#FAFAFA] ring-2 ring-[#FAFAFA]'
                        : 'border-[#27272A] hover:border-zinc-500'
                    }`}
                  >
                    <div className="relative aspect-[3/4] bg-[#09090B] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setLightboxItem(item)}
                        className="w-full h-full block text-left cursor-pointer"
                      >
                        <SmartImage
                          src={item.url}
                          alt={`${activeFolder.talentName} • ${sectionLabel}`}
                          className="w-full h-full object-cover object-top group-hover:scale-[1.02]"
                        />
                      </button>

                      {/* Selection Checkbox */}
                      <button
                        type="button"
                        data-card-checkbox={isSelected ? 'checked' : 'unchecked'}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSelectItem(item.id);
                        }}
                        aria-label={
                          isSelected
                            ? 'Desmarcar imagem'
                            : 'Selecionar imagem'
                        }
                        className={`absolute top-2 left-2 z-10 w-5 h-5 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                            : 'bg-[#09090B]/75 border-white/25 text-transparent hover:border-[#FAFAFA]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                      </button>

                      {/* Original Album Pill */}
                      <span className="photo-overlay-badge z-10 pointer-events-none absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/75 border border-white/10 text-[10px] font-medium text-[#F4F4F5]">
                        {sectionLabel}
                      </span>

                      {/* Remaining Days Badge */}
                      <span
                        data-trash-expiry={isUrgent ? 'urgent' : 'normal'}
                        className={`z-10 pointer-events-none absolute bottom-2 left-2 px-2 py-0.5 rounded-md border text-[10px] font-semibold tabular-nums ${
                          isUrgent
                            ? 'theme-dark-preserve bg-red-600/90 border-red-400/50 text-white'
                            : 'photo-overlay-badge bg-black/75 border-white/10 text-[#F4F4F5]'
                        }`}
                      >
                        {formatExpiryBadge(daysLeft)}
                      </span>
                    </div>

                    {/* Attribution + Quick Actions */}
                    <div className="p-2.5 space-y-2 border-t border-[#27272A] flex-1 flex flex-col justify-between">
                      <p
                        className="text-[11px] text-[#A1A1AA] truncate"
                        title={`Excluída por ${item.deletedBy} • ${formatDatePtBr(
                          item.deletedAt
                        )}`}
                      >
                        Excluída por {item.deletedBy} •{' '}
                        {formatDatePtBr(item.deletedAt)}
                      </p>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => executeRestore([item])}
                          className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-50 text-[#09090B] text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3 shrink-0" />
                          <span>Restaurar</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() =>
                            setConfirmPermanent({
                              title: 'Excluir imagem permanentemente?',
                              description:
                                'Esta ação não pode ser desfeita. A imagem será removida definitivamente da Lixeira.',
                              confirmLabel: 'Excluir',
                              items: [item],
                            })
                          }
                          className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-red-500/25 text-red-400 hover:bg-red-500/10 disabled:opacity-50 text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3 shrink-0" />
                          <span>Excluir</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Confirm Permanent Delete Modal */}
      {confirmPermanent && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !busyAction && setConfirmPermanent(null)}
        >
          <div
            className="w-full max-w-sm bg-[#141417] border border-[#27272A] rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-[#F4F4F5]">
                  {confirmPermanent.title}
                </h4>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  {confirmPermanent.description}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => setConfirmPermanent(null)}
                className="px-3.5 py-2 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#1C1C21] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => executePermanentDelete(confirmPermanent.items)}
                className="theme-dark-preserve inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-60 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                {busyAction && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{confirmPermanent.confirmLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Profile Photo Overwrite Confirmation */}
      {profileOverwritePrompt && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !busyAction && setProfileOverwritePrompt(null)}
        >
          <div
            className="w-full max-w-sm bg-[#141417] border border-[#27272A] rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-[#F4F4F5]">
                  Substituir foto de perfil atual?
                </h4>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  Este talento já possui uma foto de perfil ativa. Deseja
                  substituí-la pela imagem restaurada?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => setProfileOverwritePrompt(null)}
                className="px-3.5 py-2 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#1C1C21] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => {
                  const targets = [...profileOverwritePrompt];
                  setProfileOverwritePrompt(null);
                  executeRestore(targets, { overwriteProfile: true });
                }}
                className="px-3.5 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-xs font-semibold text-[#09090B] transition-colors cursor-pointer"
              >
                Substituir foto
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Full-Size Preview */}
      {lightboxItem && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setLightboxItem(null);
          }}
          className="fixed inset-0 z-[75] bg-black/90 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6 theme-dark-preserve"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between gap-3 max-w-4xl w-full mx-auto"
          >
            <span className="px-2.5 py-1 rounded-lg bg-[#141417] border border-[#27272A] text-xs font-medium text-[#F4F4F5] truncate">
              {lightboxItem.talentName} •{' '}
              {ORIGINAL_SECTION_META[lightboxItem.originalSection]?.label ||
                'Portfolio'}
            </span>
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              aria-label="Fechar visualização"
              className="p-2 rounded-lg bg-[#141417] hover:bg-[#27272A] border border-[#27272A] text-[#F4F4F5] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="flex-1 flex items-center justify-center max-w-4xl w-full mx-auto my-4 min-h-0"
          >
            <img
              src={lightboxItem.url}
              alt={lightboxItem.talentName}
              className="max-h-[80vh] max-w-full rounded-xl border border-[#27272A] object-contain shadow-2xl"
            />
          </div>

          <div className="h-2" />
        </div>
      )}
    </div>
  );
}
