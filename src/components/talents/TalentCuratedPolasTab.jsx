import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronRight,
  Folder,
  Loader2,
  MoreHorizontal,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { updateTalent } from '../../services/talentsService';
import SmartImage from '../ui/SmartImage';
import { uploadMediaToR2 } from '../../services/storageService';
import { resolvePhotoFolders } from './TalentPhotosManager';
import { logActivity } from '../../services/auditLogService';
import { moveMediaToTrash } from '../../services/mediaTrashService';
import {
  MediaBulkActionBar,
  MediaGridSizeToggle,
  useHoverSubmenu,
  useMediaGridSize,
} from './MediaGridControls';

const SOURCE_LABEL_MAP = {
  registro: 'Registro',
  upload: 'Estúdio',
};

export function extractCuratedPolas(
  talent,
  { addedItems = [], deletedUrls = new Set() } = {}
) {
  if (!talent) return [];

  const rawList = [
    ...(Array.isArray(talent.curatedPolas) ? talent.curatedPolas : []),
    ...(Array.isArray(addedItems) ? addedItems : []),
  ];

  const seen = new Set();
  const normalized = [];

  rawList.forEach((entry, idx) => {
    const rawUrl =
      typeof entry === 'string'
        ? entry
        : entry && typeof entry === 'object'
        ? entry.url || entry.src
        : '';
    if (typeof rawUrl !== 'string') return;
    const cleanUrl = rawUrl.trim();
    if (!cleanUrl || seen.has(cleanUrl) || deletedUrls.has(cleanUrl)) return;
    seen.add(cleanUrl);

    const source =
      entry && typeof entry === 'object' && entry.source
        ? String(entry.source)
        : 'upload';
    const createdAt =
      entry && typeof entry === 'object' ? entry.createdAt || '' : '';
    const tag = SOURCE_LABEL_MAP[source] || 'Estúdio';

    normalized.push({
      id: `curated-${idx}-${cleanUrl.slice(-10)}`,
      url: cleanUrl,
      source,
      createdAt,
      tag,
      label: `${tag} #${normalized.length + 1}`,
    });
  });

  return normalized;
}

/**
 * Groups a talent's curated Polas into folders (supporting both live talent docs
 * and `_snapshotFallback` objects) with the same shape as `collectTalentPhotoFolders`.
 */
export function collectTalentPolaFolders(talent) {
  const rawPolas = extractCuratedPolas(talent);
  const items =
    rawPolas.length > 0
      ? rawPolas
      : talent?._snapshotFallback
      ? Array.isArray(talent._snapshotFallback?.mediaByType?.POLA)
        ? talent._snapshotFallback.mediaByType.POLA
        : Array.isArray(talent._snapshotFallback?.mediaItems)
        ? talent._snapshotFallback.mediaItems.filter(
            (m) => m && String(m.type || '').trim().toUpperCase() === 'POLA'
          )
        : []
      : [];

  const folderMapById = new Map();
  const folders = [];
  const photosByFolder = {};
  const allPhotos = [];

  items.forEach((item, idx) => {
    const url =
      typeof item === 'string'
        ? item.trim()
        : String(item?.url || item?.src || '').trim();
    if (!url) return;

    const source = String(item?.source || '').trim().toLowerCase();
    const defaultFolderId = source === 'registro' ? 'registro' : 'studio';
    const defaultFolderName =
      source === 'registro' ? 'Registro' : 'Polas (Estúdio)';

    const folderId = String(item?.folderId || defaultFolderId).trim();
    const folderName = String(item?.folderName || defaultFolderName).trim();

    if (!folderMapById.has(folderId)) {
      const folderEntry = {
        id: folderId,
        name: folderName,
        isDefault: true,
        photos: [],
      };
      folderMapById.set(folderId, folderEntry);
      folders.push(folderEntry);
      photosByFolder[folderId] = folderEntry.photos;
    }

    const enriched = {
      id: item?.id || `pola-${idx}-${url.slice(-10)}`,
      url,
      tag: item?.tag || folderName,
      label: item?.label || `${folderName} #${idx + 1}`,
      name: item?.name || item?.label || `${folderName} #${idx + 1}`,
      source: source || 'upload',
      folderId,
      folderName,
    };

    folderMapById.get(folderId).photos.push(enriched);
    allPhotos.push(enriched);
  });

  return {
    folders,
    photosByFolder,
    allPhotos,
  };
}

export default function TalentCuratedPolasTab({
  talent,
  curatedPolas,
  onOpenLightbox,
  onCuratedPolasAdded,
  onCuratedPolaDeleted,
  onCuratedPolaDeleteRevert,
}) {
  const folders = useMemo(
    () => resolvePhotoFolders(talent?.photoFolders),
    [talent?.photoFolders]
  );

  const { gridSize, setGridSize, gridClass, isCompact } = useMediaGridSize();
  const moveSubmenu = useHoverSubmenu(200);

  const [folderMap, setFolderMap] = useState(() =>
    talent?.photoFolderMap && typeof talent.photoFolderMap === 'object'
      ? { ...talent.photoFolderMap }
      : {}
  );
  const [selectedUrls, setSelectedUrls] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [confirmDeleteUrls, setConfirmDeleteUrls] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const fileInputRef = useRef(null);
  const menuRef = useRef(null);
  const prevTalentIdRef = useRef(talent?.id);

  useEffect(() => {
    setFolderMap(
      talent?.photoFolderMap && typeof talent.photoFolderMap === 'object'
        ? { ...talent.photoFolderMap }
        : {}
    );

    if (prevTalentIdRef.current !== talent?.id) {
      prevTalentIdRef.current = talent?.id;
      setSelectedUrls([]);
      setUploadProgress(null);
      setUploadError(null);
      setContextMenu(null);
      moveSubmenu.reset();
      setConfirmDeleteUrls(null);
      setToast(null);
    }
  }, [talent?.id, talent?.photoFolderMap]);

  useEffect(() => {
    const validSet = new Set(curatedPolas.map((p) => p.url));
    setSelectedUrls((prev) => prev.filter((u) => validSet.has(u)));
  }, [curatedPolas]);

  const selectedUrlSet = useMemo(() => new Set(selectedUrls), [selectedUrls]);
  const allSelected =
    curatedPolas.length > 0 &&
    curatedPolas.every((item) => selectedUrlSet.has(item.url));

  const toggleSelectUrl = (url) => {
    setSelectedUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedUrls([]);
    } else {
      setSelectedUrls(curatedPolas.map((item) => item.url));
    }
  };

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  // Capture Escape when context menu or confirmation modal is open so Drawer stays open
  useEffect(() => {
    if (!contextMenu && !confirmDeleteUrls) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      event.preventDefault();
      if (confirmDeleteUrls) {
        setConfirmDeleteUrls(null);
      } else if (contextMenu) {
        setContextMenu(null);
        moveSubmenu.reset();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [contextMenu, confirmDeleteUrls, moveSubmenu]);

  useEffect(() => {
    if (!contextMenu) return undefined;
    const handlePointerDown = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setContextMenu(null);
        moveSubmenu.reset();
      }
    };
    const handleScroll = () => {
      setContextMenu(null);
      moveSubmenu.reset();
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [contextMenu, moveSubmenu]);

  const openCardContextMenu = (clientX, clientY, item) => {
    const menuWidth = 204;
    const menuHeight = 104;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;

    const x = Math.min(Math.max(8, clientX), vw - menuWidth - 8);
    const y = Math.min(Math.max(8, clientY), vh - menuHeight - 8);
    const openSubmenuLeft = x + menuWidth + 190 > vw;

    setContextMenu({
      x,
      y,
      item,
      openSubmenuLeft,
    });
    moveSubmenu.reset();
  };

  const handleFilesSelected = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length || !talent?.id || uploadProgress) return;

    setUploadError(null);
    const uploadedEntries = [];
    const failedFiles = [];
    const nowIso = new Date().toISOString();

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        setUploadProgress({ current: i + 1, total: files.length });
        try {
          const publicUrl = await uploadMediaToR2(file, 'polas');
          if (publicUrl) {
            uploadedEntries.push({
              url: publicUrl.trim(),
              source: 'upload',
              createdAt: nowIso,
            });
          }
        } catch (err) {
          console.error(`Erro no upload de Pola (${file.name}):`, err);
          failedFiles.push({
            name: file.name,
            message: err?.message || 'Falha no envio da imagem.',
          });
        }
      }

      if (uploadedEntries.length > 0) {
        const existingCurated = Array.isArray(talent.curatedPolas)
          ? [...talent.curatedPolas]
          : [];
        const existingUrls = new Set(
          existingCurated
            .map((e) =>
              typeof e === 'string' ? e.trim() : String(e?.url || '').trim()
            )
            .filter(Boolean)
        );
        curatedPolas.forEach((item) => {
          if (item?.url) existingUrls.add(item.url);
        });

        const nextCurated = [...existingCurated];
        const newlyAdded = [];
        uploadedEntries.forEach((entry) => {
          if (!existingUrls.has(entry.url)) {
            existingUrls.add(entry.url);
            nextCurated.push(entry);
            newlyAdded.push(entry);
          }
        });

        try {
          await updateTalent(talent.id, { curatedPolas: nextCurated });
          await logActivity({
            action: 'media_updated',
            talentId: talent.id,
            talentName: talent.stageName || talent.fullName || 'Talento',
            talentCode: talent.code || '',
            talentPhoto: talent.photoUrl || talent.coverUrl || null,
            details: `Adicionou ${newlyAdded.length} ${
              newlyAdded.length === 1
                ? 'pola de estúdio'
                : 'polas de estúdio'
            }`,
          });
          onCuratedPolasAdded?.(newlyAdded);
          setToast({
            type: 'success',
            message: `${newlyAdded.length} ${
              newlyAdded.length === 1
                ? 'pola de estúdio adicionada'
                : 'polas de estúdio adicionadas'
            }.`,
          });
        } catch (err) {
          console.error('Erro ao salvar Polas (Estúdio):', err);
          setUploadError(
            'As imagens foram enviadas ao armazenamento, mas não foi possível salvar na ficha do talento.'
          );
        }
      }

      if (failedFiles.length > 0) {
        const reason = failedFiles[0].message;
        if (uploadedEntries.length > 0) {
          setUploadError(
            `${uploadedEntries.length} enviada(s), mas ${failedFiles.length} falhou(aram): ${reason}`
          );
        } else {
          setUploadError(
            `Não foi possível enviar ${
              failedFiles.length === 1
                ? `"${failedFiles[0].name}"`
                : `${failedFiles.length} polas`
            }: ${reason}`
          );
        }
      }
    } finally {
      setUploadProgress(null);
    }
  };

  const handleSendUrlsToFolder = async (urls, targetFolder) => {
    const cleanUrls = (Array.isArray(urls) ? urls : [])
      .map((u) => String(u || '').trim())
      .filter(Boolean);
    if (!talent?.id || cleanUrls.length === 0 || !targetFolder?.id) return;

    const cleanSet = new Set(cleanUrls);
    setContextMenu(null);
    moveSubmenu.reset();

    const existingPhotos = Array.isArray(talent.photos) ? [...talent.photos] : [];
    const existingUrls = new Set(
      existingPhotos
        .map((item) =>
          typeof item === 'string' ? item.trim() : String(item?.url || '').trim()
        )
        .filter(Boolean)
    );

    const nextPhotos = [...existingPhotos];
    const nextFolderMap = { ...folderMap };
    cleanUrls.forEach((cleanUrl) => {
      if (!existingUrls.has(cleanUrl)) {
        existingUrls.add(cleanUrl);
        nextPhotos.push(cleanUrl);
      }
      nextFolderMap[cleanUrl] = targetFolder.id;
    });

    const payload = {
      photos: nextPhotos,
      photoFolderMap: nextFolderMap,
    };

    if (
      Array.isArray(talent.deletedPhotoUrls) &&
      talent.deletedPhotoUrls.some((u) => cleanSet.has(String(u || '').trim()))
    ) {
      payload.deletedPhotoUrls = talent.deletedPhotoUrls.filter(
        (u) => !cleanSet.has(String(u || '').trim())
      );
    }

    const previousMap = folderMap;
    setFolderMap(nextFolderMap);
    setSaving(true);
    try {
      await updateTalent(talent.id, payload);
      await logActivity({
        action: 'media_updated',
        talentId: talent.id,
        talentName: talent.stageName || talent.fullName || 'Talento',
        talentCode: talent.code || '',
        talentPhoto: talent.photoUrl || talent.coverUrl || null,
        details: `Enviou ${cleanUrls.length} ${
          cleanUrls.length === 1 ? 'pola de estúdio' : 'polas de estúdio'
        } para ${targetFolder.name}`,
      });
      setSelectedUrls([]);
      setToast({
        type: 'success',
        message: `${cleanUrls.length} ${
          cleanUrls.length === 1 ? 'pola enviada' : 'polas enviadas'
        } para ${targetFolder.name}.`,
      });
    } catch (err) {
      console.error('Erro ao enviar polas para pasta:', err);
      setFolderMap(previousMap);
      setToast({
        type: 'error',
        message: `Não foi possível enviar para ${targetFolder.name}.`,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteUrls = async (urls) => {
    const cleanUrls = (Array.isArray(urls) ? urls : [])
      .map((u) => String(u || '').trim())
      .filter(Boolean);
    if (!talent?.id || cleanUrls.length === 0) return;

    const deleteSet = new Set(cleanUrls);
    setConfirmDeleteUrls(null);
    setContextMenu(null);
    moveSubmenu.reset();
    setSelectedUrls([]);
    onCuratedPolaDeleted?.(cleanUrls);

    const existingCurated = Array.isArray(talent.curatedPolas)
      ? talent.curatedPolas
      : [];
    const galleryMediaList = Array.isArray(talent.galleryMedia)
      ? talent.galleryMedia
      : [];

    const trashItemsPayload = cleanUrls.map((url) => {
      const matchedCurated = existingCurated.find((entry) => {
        const candidate =
          typeof entry === 'string'
            ? entry.trim()
            : String(entry?.url || entry?.src || '').trim();
        return candidate === url;
      });
      const galleryMediaEntry =
        galleryMediaList.find((m) => String(m?.url || '').trim() === url) ||
        null;
      const baseObj =
        matchedCurated && typeof matchedCurated === 'object'
          ? { ...matchedCurated, url }
          : { url, source: 'upload' };
      return {
        url,
        originalItem: {
          ...baseObj,
          galleryMediaEntry,
        },
      };
    });

    const nextCurated = existingCurated.filter((entry) => {
      const candidate =
        typeof entry === 'string'
          ? entry.trim()
          : String(entry?.url || entry?.src || '').trim();
      return !deleteSet.has(candidate);
    });

    setSaving(true);
    try {
      await moveMediaToTrash({
        talent,
        items: trashItemsPayload,
        originalSection: 'polas',
      });
      await updateTalent(talent.id, { curatedPolas: nextCurated });
      setToast({
        type: 'success',
        message:
          cleanUrls.length === 1
            ? 'Imagem movida para a Lixeira (mantida por 30 dias).'
            : `${cleanUrls.length} imagens movidas para a Lixeira (mantidas por 30 dias).`,
      });
    } catch (err) {
      console.error('Erro ao mover pola(s) de estúdio para a Lixeira:', err);
      onCuratedPolaDeleteRevert?.(cleanUrls);
      setToast({
        type: 'error',
        message: 'Não foi possível mover as Polas de estúdio para a Lixeira.',
      });
    } finally {
      setSaving(false);
    }
  };

  const bulkDestinations = useMemo(
    () => folders.map((f) => ({ id: f.id, label: f.name })),
    [folders]
  );

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFilesSelected}
        className="hidden"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">
              Polas (Estúdio)
            </h3>
            {saving && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#A1A1AA]">
                <Loader2 className="w-3 h-3 animate-spin" />
                Salvando...
              </span>
            )}
          </div>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            Polas prontas para clientes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {curatedPolas.length > 0 && (
            <button
              type="button"
              onClick={handleToggleSelectAll}
              className="px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              {allSelected ? 'Desmarcar' : 'Selecionar todas'}
            </button>
          )}
          <MediaGridSizeToggle gridSize={gridSize} onChange={setGridSize} />
          <button
            type="button"
            disabled={Boolean(uploadProgress)}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-60 disabled:cursor-not-allowed text-xs font-semibold text-[#09090B] transition-colors cursor-pointer shrink-0"
          >
            {uploadProgress ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>
                  Enviando {uploadProgress.current}/{uploadProgress.total}...
                </span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                <span>Adicionar Polas</span>
              </>
            )}
          </button>
        </div>
      </div>

      <MediaBulkActionBar
        selectedCount={selectedUrls.length}
        destinations={bulkDestinations}
        actionLabel="Enviar"
        disabled={saving}
        onClearSelection={() => setSelectedUrls([])}
        onBulkMove={(targetFolderId) => {
          const folder = folders.find((f) => f.id === targetFolderId);
          if (folder) handleSendUrlsToFolder(selectedUrls, folder);
        }}
        onBulkDelete={() => setConfirmDeleteUrls([...selectedUrls])}
      />

      {uploadError && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-red-300 hover:text-white cursor-pointer shrink-0"
            aria-label="Fechar aviso"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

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

      {curatedPolas.length > 0 ? (
        <div className={`grid ${gridClass}`}>
          {curatedPolas.map((item, idx) => {
            const isSelected = selectedUrlSet.has(item.url);
            return (
              <div
                key={item.id}
                data-media-selected={isSelected ? 'true' : undefined}
                onContextMenu={(e) => {
                  e.preventDefault();
                  openCardContextMenu(e.clientX, e.clientY, item);
                }}
                className={`group relative aspect-[3/4] bg-[#09090B] border rounded-xl overflow-hidden transition-all ${
                  isSelected
                    ? 'border-[#FAFAFA] ring-2 ring-[#FAFAFA]'
                    : 'border-[#27272A] hover:border-zinc-500'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onOpenLightbox(curatedPolas, idx)}
                  className="w-full h-full block text-left cursor-pointer"
                >
                  <SmartImage
                    src={item.url}
                    alt={item.label}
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
                      ? `Desmarcar ${item.label}`
                      : `Selecionar ${item.label}`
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

                <span
                  className={`photo-overlay-badge z-10 pointer-events-none absolute rounded-md bg-black/75 border border-white/10 font-medium text-[#F4F4F5] truncate ${
                    isCompact
                      ? 'bottom-1.5 left-1.5 px-1.5 py-0.5 text-[9px] max-w-[82%]'
                      : 'bottom-2 left-2 px-2 py-0.5 text-[10px]'
                  }`}
                >
                  {item.tag}
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    openCardContextMenu(rect.right - 190, rect.bottom + 6, item);
                  }}
                  title="Opções da Pola"
                  aria-label="Opções da Pola"
                  className={`photo-overlay-badge z-10 absolute rounded-lg bg-black/75 hover:bg-[#141417] border border-white/10 text-[#F4F4F5] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer ${
                    isCompact
                      ? 'top-1.5 right-1.5 p-1'
                      : 'top-2 right-2 p-1.5'
                  }`}
                >
                  <MoreHorizontal
                    className={isCompact ? 'w-3 h-3' : 'w-3.5 h-3.5'}
                  />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[#141417] border border-[#27272A] rounded-xl p-8 text-center space-y-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
            <Camera className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h4 className="text-sm font-semibold text-[#F4F4F5]">
              Polas (Estúdio) — Sem registros
            </h4>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Nenhuma pola de estúdio adicionada ainda. Envie fotos diretamente
              aqui para disponibilizá-las nos pacotes de clientes.
            </p>
          </div>
          <div>
            <button
              type="button"
              disabled={Boolean(uploadProgress)}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-60 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              {uploadProgress ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>
                    Enviando {uploadProgress.current}/{uploadProgress.total}...
                  </span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Adicionar Polas</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Fixed Monochrome Context Menu */}
      {contextMenu && (
        <div
          ref={menuRef}
          style={{ top: `${contextMenu.y}px`, left: `${contextMenu.x}px` }}
          className="fixed z-[65] bg-[#141417] border border-[#27272A] rounded-xl shadow-2xl py-1.5 min-w-[196px] text-xs"
          onContextMenu={(e) => e.preventDefault()}
        >
          <div
            className="relative"
            onMouseEnter={moveSubmenu.open}
            onMouseLeave={moveSubmenu.scheduleClose}
          >
            <button
              type="button"
              onClick={moveSubmenu.togglePin}
              className="w-full px-3 py-2 flex items-center justify-between gap-3 text-left text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Folder className="w-3.5 h-3.5 text-[#A1A1AA]" />
                Enviar para
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-[#71717A]" />
            </button>

            {moveSubmenu.isOpen && (
              <div
                onMouseEnter={moveSubmenu.cancelClose}
                onMouseLeave={moveSubmenu.scheduleClose}
                className={`absolute top-0 ${
                  contextMenu.openSubmenuLeft
                    ? 'right-full pr-1.5'
                    : 'left-full pl-1.5'
                }`}
              >
                <div className="bg-[#141417] border border-[#27272A] rounded-xl shadow-2xl py-1.5 min-w-[185px] max-h-60 overflow-y-auto">
                  {folders.map((targetFolder) => {
                    const isAssignedHere =
                      folderMap[contextMenu.item.url] === targetFolder.id;
                    return (
                      <button
                        key={targetFolder.id}
                        type="button"
                        onClick={() =>
                          handleSendUrlsToFolder(
                            [contextMenu.item.url],
                            targetFolder
                          )
                        }
                        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Folder className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
                          <span className="truncate">{targetFolder.name}</span>
                        </span>
                        {isAssignedHere && (
                          <Check className="w-3.5 h-3.5 text-[#FAFAFA] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="my-1 border-t border-[#27272A]" />

          <button
            type="button"
            onClick={() => {
              const targetUrl = contextMenu.item.url;
              setContextMenu(null);
              moveSubmenu.reset();
              setConfirmDeleteUrls([targetUrl]);
            }}
            className="w-full px-3 py-2 flex items-center gap-2 text-left text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Excluir
          </button>
        </div>
      )}

      {/* Confirmation Modal (Delete Curated Pola / Bulk) */}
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
                    ? `Remover ${confirmDeleteUrls.length} Polas de estúdio?`
                    : 'Remover esta Pola de estúdio?'}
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
                className="px-3.5 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                {confirmDeleteUrls.length > 1
                  ? `Excluir (${confirmDeleteUrls.length})`
                  : 'Excluir Pola'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
