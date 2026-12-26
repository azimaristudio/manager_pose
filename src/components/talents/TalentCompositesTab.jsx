import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  ExternalLink,
  Eye,
  FileDown,
  LayoutGrid,
  Loader2,
  MoreHorizontal,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { updateTalent } from '../../services/talentsService';
import {
  extractSafeUrl,
  moveMediaToTrash,
} from '../../services/mediaTrashService';
import { logActivity } from '../../services/auditLogService';
import { stripEmojis } from '../../utils/fichaValidation';
import {
  normalizeCompositeName,
  resolveCompositeName,
} from '../../utils/compositeNaming';
import {
  exportSavedCompositeJpg,
  exportSavedCompositePdf,
  exportSavedCompositePng,
} from '../../utils/compositeExporter';
import SmartImage from '../ui/SmartImage';
import {
  MediaBulkActionBar,
  MediaGridSizeToggle,
  useMediaGridSize,
} from './MediaGridControls';

function removeUrlsFromCompoList(list, deleteSet) {
  if (!Array.isArray(list)) return list;
  return list.filter((entry) => {
    const candidate = extractSafeUrl(entry);
    return !candidate || !deleteSet.has(candidate);
  });
}

function buildDeletedCompoPayload(talent, urlsToDelete) {
  const deleteSet = new Set(urlsToDelete);
  const payload = {};

  let nextComposites = null;
  if (Array.isArray(talent?.composites)) {
    nextComposites = removeUrlsFromCompoList(talent.composites, deleteSet);
    payload.composites = nextComposites;
  }

  let nextOverviewCompo = null;
  if (
    talent?.overview &&
    typeof talent.overview === 'object' &&
    Array.isArray(talent.overview.compo)
  ) {
    nextOverviewCompo = removeUrlsFromCompoList(
      talent.overview.compo,
      deleteSet
    );
    payload.overview = {
      ...talent.overview,
      compo: nextOverviewCompo,
    };
  }

  if (Array.isArray(talent?.galleryMedia)) {
    const nextGalleryMedia = talent.galleryMedia.filter((item) => {
      const cat = String(item?.category || '').toLowerCase();
      if (!cat.includes('composite')) return true;
      const url = extractSafeUrl(item);
      return !url || !deleteSet.has(url);
    });
    if (nextGalleryMedia.length !== talent.galleryMedia.length) {
      payload.galleryMedia = nextGalleryMedia;
    }
  }

  const remainingPrimaryCandidate =
    extractSafeUrl((nextComposites || [])[0]) ||
    extractSafeUrl((nextOverviewCompo || [])[0]) ||
    '';

  if (
    typeof talent?.compositeUrl === 'string' &&
    deleteSet.has(talent.compositeUrl.trim())
  ) {
    payload.compositeUrl = remainingPrimaryCandidate;
  }

  if (
    typeof talent?.compositeImageUrl === 'string' &&
    deleteSet.has(talent.compositeImageUrl.trim())
  ) {
    payload.compositeImageUrl = remainingPrimaryCandidate;
  }

  if (
    typeof talent?.compositeData?.compositeImageUrl === 'string' &&
    deleteSet.has(talent.compositeData.compositeImageUrl.trim())
  ) {
    payload.compositeData = {
      ...talent.compositeData,
      compositeImageUrl: remainingPrimaryCandidate,
    };
  }

  return payload;
}

function isMatchingCompoEntry(entry, targetItem) {
  if (!entry || typeof entry !== 'object') return false;
  if (entry.id && targetItem?.id && entry.id === targetItem.id) return true;
  const candidate = extractSafeUrl(entry);
  return Boolean(candidate && targetItem?.url && candidate === targetItem.url);
}

function buildRenamedCompoPayload(talent, targetItem, nextName) {
  const payload = {};

  if (Array.isArray(talent?.composites)) {
    payload.composites = talent.composites.map((entry) => {
      if (typeof entry === 'string' && entry.trim() === targetItem.url) {
        return {
          id: targetItem.id || `compo-${Date.now()}`,
          url: targetItem.url,
          name: nextName,
          title: nextName,
          compositeName: nextName,
          status: 'Salvo',
        };
      }
      if (isMatchingCompoEntry(entry, targetItem)) {
        return {
          ...entry,
          name: nextName,
          title: nextName,
          compositeName: nextName,
        };
      }
      return entry;
    });
  }

  if (
    talent?.overview &&
    typeof talent.overview === 'object' &&
    Array.isArray(talent.overview.compo)
  ) {
    payload.overview = {
      ...talent.overview,
      compo: talent.overview.compo.map((entry) => {
        if (typeof entry === 'string' && entry.trim() === targetItem.url) {
          return {
            id: targetItem.id || `compo-${Date.now()}`,
            url: targetItem.url,
            name: nextName,
            title: nextName,
            compositeName: nextName,
            status: 'Salvo',
          };
        }
        if (isMatchingCompoEntry(entry, targetItem)) {
          return {
            ...entry,
            name: nextName,
            title: nextName,
            compositeName: nextName,
          };
        }
        return entry;
      }),
    };
  }

  if (Array.isArray(talent?.galleryMedia)) {
    let galleryChanged = false;
    const nextGalleryMedia = talent.galleryMedia.map((item) => {
      const cat = String(item?.category || '').toLowerCase();
      if (!cat.includes('composite')) return item;
      if (isMatchingCompoEntry(item, targetItem)) {
        galleryChanged = true;
        return {
          ...item,
          name: nextName,
          title: nextName,
          compositeName: nextName,
        };
      }
      return item;
    });
    if (galleryChanged) {
      payload.galleryMedia = nextGalleryMedia;
    }
  }

  if (
    talent?.compositeData &&
    typeof talent.compositeData === 'object' &&
    talent.compositeData.compositeImageUrl === targetItem.url
  ) {
    payload.compositeData = {
      ...talent.compositeData,
      name: nextName,
      title: nextName,
      compositeName: nextName,
    };
  }

  if (
    talent?.lastComposite &&
    typeof talent.lastComposite === 'object' &&
    talent.lastComposite.compositeImageUrl === targetItem.url
  ) {
    payload.lastComposite = {
      ...talent.lastComposite,
      name: nextName,
      title: nextName,
      compositeName: nextName,
    };
  }

  return payload;
}

export default function TalentCompositesTab({
  talent,
  compoItems = [],
  onOpenLightbox,
  onOpenCompoMake,
  onCompoDeleted,
  onCompoDeleteRevert,
  onCompoRenamed,
  onCompoRenameRevert,
}) {
  const { gridSize, setGridSize, gridClass, isCompact } = useMediaGridSize();

  const [selectedUrls, setSelectedUrls] = useState([]);
  const [contextMenu, setContextMenu] = useState(null);
  const [confirmDeleteUrls, setConfirmDeleteUrls] = useState(null);
  const [renamingItem, setRenamingItem] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');
  const [saving, setSaving] = useState(false);
  const [exportBusyKey, setExportBusyKey] = useState('');
  const [toast, setToast] = useState(null);

  const menuRef = useRef(null);
  const prevTalentIdRef = useRef(talent?.id);

  const talentDisplayName =
    talent?.stageName || talent?.fullName || talent?.name || 'Talent';

  const lightboxCompoList = useMemo(
    () =>
      compoItems.map((item) => ({
        ...item,
        isComposite: true,
        label: item.title || 'Composite',
        tag: item.layoutLabel || item.subtitle || 'Composite',
      })),
    [compoItems]
  );

  useEffect(() => {
    if (prevTalentIdRef.current !== talent?.id) {
      prevTalentIdRef.current = talent?.id;
      setSelectedUrls([]);
      setContextMenu(null);
      setConfirmDeleteUrls(null);
      setRenamingItem(null);
      setRenameValue('');
      setRenameError('');
      setToast(null);
      setExportBusyKey('');
    }
  }, [talent?.id]);

  useEffect(() => {
    const validSet = new Set(compoItems.map((c) => c.url));
    setSelectedUrls((prev) => prev.filter((u) => validSet.has(u)));
  }, [compoItems]);

  const selectedUrlSet = useMemo(() => new Set(selectedUrls), [selectedUrls]);
  const allSelected =
    compoItems.length > 0 &&
    compoItems.every((item) => selectedUrlSet.has(item.url));

  const toggleSelectUrl = (url) => {
    setSelectedUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedUrls([]);
    } else {
      setSelectedUrls(compoItems.map((item) => item.url));
    }
  };

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!contextMenu && !confirmDeleteUrls && !renamingItem) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      event.preventDefault();
      if (renamingItem) {
        setRenamingItem(null);
        setRenameError('');
      } else if (confirmDeleteUrls) {
        setConfirmDeleteUrls(null);
      } else if (contextMenu) {
        setContextMenu(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [contextMenu, confirmDeleteUrls, renamingItem]);

  useEffect(() => {
    if (!contextMenu) return undefined;
    const handlePointerDown = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setContextMenu(null);
      }
    };
    const handleScroll = () => setContextMenu(null);
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [contextMenu]);

  const openCardContextMenu = (clientX, clientY, item) => {
    const menuWidth = 232;
    const menuHeight = item?.frontUrl && item?.backUrl ? 236 : 200;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;

    const x = Math.min(Math.max(8, clientX), vw - menuWidth - 8);
    const y = Math.min(Math.max(8, clientY), vh - menuHeight - 8);
    setContextMenu({ x, y, item });
  };

  const handleExportCard = async (item, kind) => {
    const busyKey = `${item.id || item.url}:${kind}`;
    if (exportBusyKey) return;
    setExportBusyKey(busyKey);
    setContextMenu(null);

    try {
      if (kind === 'pdf') {
        const filename = await exportSavedCompositePdf(item, talentDisplayName);
        setToast({
          type: 'success',
          message: `PDF exportado: ${filename}`,
        });
      } else if (kind === 'png') {
        const filename = await exportSavedCompositePng(
          item,
          talentDisplayName,
          'spread'
        );
        setToast({
          type: 'success',
          message: `PNG baixado: ${filename}`,
        });
      } else if (kind === 'split') {
        await exportSavedCompositePng(item, talentDisplayName, 'split');
        setToast({
          type: 'success',
          message: 'Frente e Verso (PNG) baixados com sucesso.',
        });
      } else if (kind === 'jpg') {
        const filename = await exportSavedCompositeJpg(item, talentDisplayName);
        setToast({
          type: 'success',
          message: `JPG otimizado baixado: ${filename}`,
        });
      }
    } catch (err) {
      console.error('Erro ao exportar composite salvo:', err);
      setToast({
        type: 'error',
        message:
          err?.message || 'Não foi possível exportar este composite.',
      });
    } finally {
      setExportBusyKey('');
    }
  };

  const handleConfirmDeleteUrls = async (urls) => {
    const cleanUrls = (Array.isArray(urls) ? urls : [])
      .map((u) => String(u || '').trim())
      .filter(Boolean);
    if (!talent?.id || cleanUrls.length === 0) return;

    setConfirmDeleteUrls(null);
    setContextMenu(null);
    setSelectedUrls([]);
    onCompoDeleted?.(cleanUrls);

    const galleryMediaList = Array.isArray(talent.galleryMedia)
      ? talent.galleryMedia
      : [];
    const trashItemsPayload = cleanUrls.map((url) => {
      const matchedItem = compoItems.find((c) => c.url === url);
      const galleryMediaEntry =
        galleryMediaList.find((m) => extractSafeUrl(m) === url) || null;
      const resolvedItemName = resolveCompositeName(matchedItem, 'Composite');
      return {
        url,
        originalItem: {
          id: matchedItem?.id || undefined,
          name: resolvedItemName,
          title: resolvedItemName,
          compositeName: resolvedItemName,
          subtitle: matchedItem?.subtitle || 'Composite',
          status: matchedItem?.status || 'Salvo',
          url,
          frontUrl: matchedItem?.frontUrl || undefined,
          backUrl: matchedItem?.backUrl || undefined,
          layoutId: matchedItem?.layoutId || undefined,
          layoutLabel: matchedItem?.layoutLabel || undefined,
          cardLanguage: matchedItem?.cardLanguage || undefined,
          unitConfig: matchedItem?.unitConfig || undefined,
          createdAt: matchedItem?.createdAt || undefined,
          galleryMediaEntry,
        },
      };
    });

    const payload = buildDeletedCompoPayload(talent, cleanUrls);

    setSaving(true);
    try {
      await moveMediaToTrash({
        talent,
        items: trashItemsPayload,
        originalSection: 'composites',
      });
      await updateTalent(talent.id, payload);
      setToast({
        type: 'success',
        message:
          cleanUrls.length === 1
            ? 'Imagem movida para a Lixeira (mantida por 30 dias).'
            : `${cleanUrls.length} imagens movidas para a Lixeira (mantidas por 30 dias).`,
      });
    } catch (err) {
      console.error('Erro ao mover composite(s) para a Lixeira:', err);
      onCompoDeleteRevert?.(cleanUrls);
      setToast({
        type: 'error',
        message: 'Não foi possível mover os composites para a Lixeira.',
      });
    } finally {
      setSaving(false);
    }
  };

  const openRenameModal = (item) => {
    setContextMenu(null);
    setRenamingItem(item);
    setRenameValue(resolveCompositeName(item, 'Composite'));
    setRenameError('');
  };

  const handleConfirmRename = async (e) => {
    e.preventDefault();
    if (!renamingItem || !talent?.id || saving) return;

    const normalized = normalizeCompositeName(renameValue);
    if (!normalized) {
      setRenameError('Informe um nome válido para o composite.');
      return;
    }

    const targetItem = renamingItem;
    setRenamingItem(null);
    setRenameError('');
    onCompoRenamed?.(targetItem.url, normalized);

    const payload = buildRenamedCompoPayload(talent, targetItem, normalized);
    setSaving(true);
    try {
      await updateTalent(talent.id, payload);
      try {
        await logActivity({
          action: 'media_updated',
          talentId: talent.id,
          talentName: talentDisplayName,
          talentCode: talent.code || '',
          talentPhoto: talent.photoUrl || talent.coverUrl || null,
          details: `Renomeou Composite para "${normalized}"`,
        });
      } catch {
        // Audit log failure must never block rename
      }
      setToast({
        type: 'success',
        message: `Composite renomeado para "${normalized}".`,
      });
    } catch (err) {
      console.error('Erro ao renomear composite:', err);
      onCompoRenameRevert?.(targetItem.url);
      setToast({
        type: 'error',
        message: 'Não foi possível renomear o composite.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">Composites</h3>
            {saving && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#A1A1AA]">
                <Loader2 className="w-3 h-3 animate-spin" />
                Salvando...
              </span>
            )}
          </div>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            {compoItems.length > 0
              ? `${compoItems.length} ${
                  compoItems.length === 1
                    ? 'composite salvo'
                    : 'composites salvos'
                }`
              : 'Layouts gerados no CompositeMaker ou enviados na ficha'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {compoItems.length > 0 && (
            <button
              type="button"
              onClick={handleToggleSelectAll}
              className="px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              {allSelected ? 'Desmarcar' : 'Selecionar todas'}
            </button>
          )}
          <MediaGridSizeToggle gridSize={gridSize} onChange={setGridSize} />
          {onOpenCompoMake && (
            <button
              type="button"
              onClick={() => onOpenCompoMake(talent)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-xs font-semibold text-[#09090B] transition-colors cursor-pointer shrink-0"
            >
              <span className="inline-flex items-center justify-center w-[22px] h-[17px] overflow-hidden shrink-0">
                <img
                  src="/composite_maker.webp"
                  alt=""
                  aria-hidden="true"
                  data-header-icon-invert="inverted"
                  className="w-full h-full object-cover scale-[2.05]"
                />
              </span>
              <span>Abrir no CompositeMaker</span>
            </button>
          )}
        </div>
      </div>

      <MediaBulkActionBar
        selectedCount={selectedUrls.length}
        destinations={[]}
        disabled={saving}
        onClearSelection={() => setSelectedUrls([])}
        onBulkDelete={() => setConfirmDeleteUrls([...selectedUrls])}
      />

      {toast && (
        <div
          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
            toast.type === 'error'
              ? 'bg-red-500/10 border-red-500/30 text-red-400'
              : 'bg-[#141417] border-[#27272A] text-[#F4F4F5]'
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.type === 'success' && (
              <Check className="w-3.5 h-3.5 text-[#FAFAFA] shrink-0" />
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
      )}

      {compoItems.length > 0 ? (
        <div className={`grid ${gridClass}`}>
          {compoItems.map((item, idx) => {
            const isSelected = selectedUrlSet.has(item.url);
            const itemKey = item.id || item.url;
            const isPdfBusy = exportBusyKey === `${itemKey}:pdf`;
            const isPngBusy = exportBusyKey === `${itemKey}:png`;
            const isJpgBusy = exportBusyKey === `${itemKey}:jpg`;

            return (
              <div
                key={item.id || idx}
                data-media-selected={isSelected ? 'true' : undefined}
                onContextMenu={(e) => {
                  e.preventDefault();
                  openCardContextMenu(e.clientX, e.clientY, item);
                }}
                className={`group bg-[#09090B] border rounded-xl overflow-hidden flex flex-col transition-all ${
                  isSelected
                    ? 'border-[#FAFAFA] ring-2 ring-[#FAFAFA]'
                    : 'border-[#27272A] hover:border-zinc-500'
                }`}
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden">
                  <button
                    type="button"
                    onClick={() => onOpenLightbox(lightboxCompoList, idx)}
                    className="w-full h-full block text-left cursor-pointer"
                  >
                    <SmartImage
                      src={item.url}
                      alt={item.title || 'Composite'}
                      className="w-full h-full object-cover object-top group-hover:scale-[1.02]"
                    />
                  </button>

                  <button
                    type="button"
                    data-card-checkbox={isSelected ? 'checked' : 'unchecked'}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelectUrl(item.url);
                    }}
                    aria-label={
                      isSelected
                        ? `Desmarcar ${item.title || 'Composite'}`
                        : `Selecionar ${item.title || 'Composite'}`
                    }
                    className={`absolute z-10 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                      isCompact
                        ? 'top-1.5 left-1.5 w-4 h-4'
                        : 'top-2 left-2 w-5 h-5'
                    } ${
                      isSelected
                        ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                        : 'bg-[#09090B]/75 border-white/25 text-transparent hover:border-[#FAFAFA]'
                    }`}
                  >
                    <Check
                      className={`${
                        isCompact ? 'w-3 h-3' : 'w-3.5 h-3.5'
                      } stroke-[2.75]`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      openCardContextMenu(rect.right - 210, rect.bottom + 6, item);
                    }}
                    title="Opções do Composite"
                    aria-label="Opções do Composite"
                    className={`photo-overlay-badge z-10 absolute rounded-lg bg-black/75 hover:bg-[#141417] border border-white/10 text-[#F4F4F5] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer ${
                      isCompact ? 'top-1.5 right-1.5 p-1' : 'top-2 right-2 p-1.5'
                    }`}
                  >
                    <MoreHorizontal
                      className={isCompact ? 'w-3 h-3' : 'w-3.5 h-3.5'}
                    />
                  </button>
                </div>

                {/* Nome do Composite + Ação Rápida de Renomear */}
                <div className="px-2.5 py-2 bg-[#141417] border-t border-[#27272A] flex items-center justify-between gap-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      title={resolveCompositeName(item)}
                      className="text-xs font-semibold text-[#F4F4F5] truncate"
                    >
                      {resolveCompositeName(item)}
                    </span>
                    {(item.cardLanguage === 'en' || item.cardLanguage === 'pt') && (
                      <span className="px-1.5 py-0.5 rounded bg-[#09090B] border border-[#27272A] text-[9px] font-semibold uppercase tracking-wider text-[#A1A1AA] shrink-0">
                        {item.cardLanguage === 'pt' ? 'PT' : 'EN'}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openRenameModal(item)}
                    title="Renomear composite"
                    aria-label={`Renomear ${resolveCompositeName(item)}`}
                    className="p-1 rounded-md text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                </div>

                {/* Barra Rápida de Exportação (PDF / PNG / JPG) */}
                <div className="px-2 py-1.5 bg-[#141417] border-t border-[#27272A] grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    disabled={Boolean(exportBusyKey)}
                    onClick={() => handleExportCard(item, 'pdf')}
                    title="Exportar PDF (Frente e Verso)"
                    className="inline-flex items-center justify-center gap-1 py-1 rounded-md bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[10px] font-semibold text-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isPdfBusy ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <FileDown className="w-3 h-3 text-[#A1A1AA]" />
                    )}
                    <span>PDF</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(exportBusyKey)}
                    onClick={() => handleExportCard(item, 'png')}
                    title="Baixar PNG (Alta Resolução)"
                    className="inline-flex items-center justify-center gap-1 py-1 rounded-md bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[10px] font-semibold text-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isPngBusy ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Download className="w-3 h-3 text-[#A1A1AA]" />
                    )}
                    <span>PNG</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(exportBusyKey)}
                    onClick={() => handleExportCard(item, 'jpg')}
                    title="Baixar JPG (Leve para WhatsApp/E-mail)"
                    className="inline-flex items-center justify-center gap-1 py-1 rounded-md bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[10px] font-semibold text-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isJpgBusy ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Download className="w-3 h-3 text-[#A1A1AA]" />
                    )}
                    <span>JPG</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[#141417] border border-[#27272A] rounded-xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
            <LayoutGrid className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h4 className="text-sm font-semibold text-[#F4F4F5]">
              Compo — Sem registros
            </h4>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Nenhum composite salvo ainda. Crie um layout personalizado no
              CompositeMaker.
            </p>
          </div>
          {onOpenCompoMake && (
            <button
              type="button"
              onClick={() => onOpenCompoMake(talent)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center justify-center w-[22px] h-[17px] overflow-hidden shrink-0">
                <img
                  src="/composite_maker.webp"
                  alt=""
                  aria-hidden="true"
                  data-header-icon-invert="inverted"
                  className="w-full h-full object-cover scale-[2.05]"
                />
              </span>
              <span>Abrir no CompositeMaker</span>
            </button>
          )}
        </div>
      )}

      {contextMenu && (
        <div
          ref={menuRef}
          style={{ top: `${contextMenu.y}px`, left: `${contextMenu.x}px` }}
          className="fixed z-[65] bg-[#141417] border border-[#27272A] rounded-xl shadow-2xl py-1.5 min-w-[224px] text-xs"
          onContextMenu={(e) => e.preventDefault()}
        >
          <button
            type="button"
            onClick={() => {
              const idx = compoItems.findIndex(
                (c) => c.url === contextMenu.item.url
              );
              setContextMenu(null);
              onOpenLightbox(lightboxCompoList, idx >= 0 ? idx : 0);
            }}
            className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Visualizar</span>
          </button>

          <button
            type="button"
            onClick={() => openRenameModal(contextMenu.item)}
            className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Renomear</span>
          </button>

          <button
            type="button"
            onClick={() => handleExportCard(contextMenu.item, 'pdf')}
            className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Exportar PDF (Frente e Verso)</span>
          </button>

          <button
            type="button"
            onClick={() => handleExportCard(contextMenu.item, 'png')}
            className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Baixar PNG (Alta Resolução)</span>
          </button>

          {contextMenu.item?.frontUrl && contextMenu.item?.backUrl && (
            <button
              type="button"
              onClick={() => handleExportCard(contextMenu.item, 'split')}
              className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Baixar Frente e Verso (PNG)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleExportCard(contextMenu.item, 'jpg')}
            className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Baixar JPG (WhatsApp / E-mail)</span>
          </button>

          <a
            href={contextMenu.item.url}
            target="_blank"
            rel="noreferrer"
            onClick={() => setContextMenu(null)}
            className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Abrir em nova aba</span>
          </a>

          <div className="my-1 border-t border-[#27272A]" />

          <button
            type="button"
            onClick={() => {
              const targetUrl = contextMenu.item.url;
              setContextMenu(null);
              setConfirmDeleteUrls([targetUrl]);
            }}
            className="w-full px-3 py-2 flex items-center gap-2 text-left text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Mover para Lixeira</span>
          </button>
        </div>
      )}

      {renamingItem && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            setRenamingItem(null);
            setRenameError('');
          }}
        >
          <form
            onSubmit={handleConfirmRename}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#141417] border border-[#27272A] rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-[#F4F4F5]">
                  Renomear Composite
                </h4>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  Identifique a versão para facilitar o uso no perfil e nos pacotes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRenamingItem(null);
                  setRenameError('');
                }}
                aria-label="Fechar modal de renomear"
                className="p-1 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="rename-composite-input"
                className="block text-xs font-medium text-[#A1A1AA]"
              >
                Nome do composite
              </label>
              <input
                id="rename-composite-input"
                type="text"
                autoFocus
                maxLength={80}
                value={renameValue}
                onChange={(e) => {
                  setRenameValue(stripEmojis(e.target.value));
                  if (renameError) setRenameError('');
                }}
                placeholder="Ex.: Versão Inglês, Campanha Verão, Cliente X..."
                className="w-full px-3 py-2 text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 bg-[#09090B] border border-[#27272A] focus:border-zinc-500 rounded-xl outline-none transition-colors"
              />
              {renameError && (
                <p className="text-[11px] text-red-400">{renameError}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setRenamingItem(null);
                  setRenameError('');
                }}
                className="px-3.5 py-2 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#1C1C21] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
              >
                Salvar nome
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmDeleteUrls && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmDeleteUrls(null)}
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
                  {confirmDeleteUrls.length > 1
                    ? `Mover ${confirmDeleteUrls.length} Composites para a Lixeira?`
                    : 'Mover este Composite para a Lixeira?'}
                </h4>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  {confirmDeleteUrls.length > 1
                    ? 'As imagens selecionadas serão movidas para a Lixeira (mantidas por 30 dias).'
                    : 'A imagem será movida para a Lixeira (mantida por 30 dias).'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteUrls(null)}
                className="px-3.5 py-2 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#1C1C21] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDeleteUrls(confirmDeleteUrls)}
                className="theme-dark-preserve px-3.5 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                {confirmDeleteUrls.length > 1
                  ? `Excluir (${confirmDeleteUrls.length})`
                  : 'Excluir Composite'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
