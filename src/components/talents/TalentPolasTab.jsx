import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronRight,
  Folder,
  Loader2,
  MoreHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { updateTalent } from '../../services/talentsService';
import SmartImage from '../ui/SmartImage';
import { resolvePhotoFolders } from './TalentPhotosManager';
import { logActivity } from '../../services/auditLogService';
import { moveMediaToTrash } from '../../services/mediaTrashService';
import {
  MediaBulkActionBar,
  MediaGridSizeToggle,
  useHoverSubmenu,
  useMediaGridSize,
} from './MediaGridControls';

function removeUrlsFromList(list, targetUrlSet) {
  if (!Array.isArray(list)) return list;
  return list.filter((item) => {
    if (typeof item === 'string') return !targetUrlSet.has(item.trim());
    if (item && typeof item === 'object') {
      const candidate = String(item.url || item.src || '').trim();
      return !targetUrlSet.has(candidate);
    }
    return true;
  });
}

function buildDeletedPolaPayload(talent, targetUrlOrList) {
  const targetUrls = (
    Array.isArray(targetUrlOrList) ? targetUrlOrList : [targetUrlOrList]
  )
    .map((u) => String(u || '').trim())
    .filter(Boolean);
  const targetUrlSet = new Set(targetUrls);
  const payload = {};

  if (Array.isArray(talent?.polas)) {
    payload.polas = removeUrlsFromList(talent.polas, targetUrlSet);
  }

  if (Array.isArray(talent?.registroPolas)) {
    payload.registroPolas = removeUrlsFromList(
      talent.registroPolas,
      targetUrlSet
    );
  }

  if (Array.isArray(talent?.polaHistory)) {
    payload.polaHistory = talent.polaHistory
      .map((entry) => {
        if (!entry || typeof entry !== 'object') return entry;
        const nextEntry = { ...entry };

        if (entry.slots && typeof entry.slots === 'object') {
          const nextSlots = { ...entry.slots };
          Object.keys(nextSlots).forEach((slotKey) => {
            if (
              typeof nextSlots[slotKey] === 'string' &&
              targetUrlSet.has(nextSlots[slotKey].trim())
            ) {
              delete nextSlots[slotKey];
            }
          });
          nextEntry.slots = nextSlots;
        }

        if (Array.isArray(entry.urls)) {
          nextEntry.urls = removeUrlsFromList(entry.urls, targetUrlSet);
        }

        if (Array.isArray(entry.polas)) {
          nextEntry.polas = removeUrlsFromList(entry.polas, targetUrlSet);
        }

        return nextEntry;
      })
      .filter((entry) => {
        if (!entry || typeof entry !== 'object') return false;
        const hasSlotUrls =
          entry.slots &&
          typeof entry.slots === 'object' &&
          Object.values(entry.slots).some(
            (val) => typeof val === 'string' && val.trim().length > 0
          );
        const hasUrls = Array.isArray(entry.urls) && entry.urls.length > 0;
        const hasPolas = Array.isArray(entry.polas) && entry.polas.length > 0;
        return Boolean(hasSlotUrls || hasUrls || hasPolas);
      });
  }

  if (talent?.polaSlots && typeof talent.polaSlots === 'object') {
    const nextSlots = { ...talent.polaSlots };
    let changed = false;
    Object.keys(nextSlots).forEach((slotKey) => {
      if (
        typeof nextSlots[slotKey] === 'string' &&
        targetUrlSet.has(nextSlots[slotKey].trim())
      ) {
        delete nextSlots[slotKey];
        changed = true;
      }
    });
    if (changed) {
      payload.polaSlots = nextSlots;
    }
  }

  if (
    talent?.overview &&
    typeof talent.overview === 'object' &&
    Array.isArray(talent.overview.snaps)
  ) {
    const filteredSnaps = removeUrlsFromList(
      talent.overview.snaps,
      targetUrlSet
    );
    if (filteredSnaps.length !== talent.overview.snaps.length) {
      payload.overview = {
        ...talent.overview,
        snaps: filteredSnaps,
      };
    }
  }

  return payload;
}

export default function TalentPolasTab({
  talent,
  polaGroups,
  allPolasFlat,
  onOpenLightbox,
  onSharePolas,
  onPolaDeleted,
  onPolaDeleteRevert,
  onSentToCuratedPolas,
}) {
  const { gridSize, setGridSize, gridClass, isCompact } = useMediaGridSize();
  const moveSubmenu = useHoverSubmenu(200);

  const folders = useMemo(
    () => resolvePhotoFolders(talent?.photoFolders),
    [talent?.photoFolders]
  );

  const [folderMap, setFolderMap] = useState(() =>
    talent?.photoFolderMap && typeof talent.photoFolderMap === 'object'
      ? { ...talent.photoFolderMap }
      : {}
  );
  const [selectedUrls, setSelectedUrls] = useState([]);
  const [contextMenu, setContextMenu] = useState(null);
  const [confirmDeleteUrls, setConfirmDeleteUrls] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const menuRef = useRef(null);
  const prevTalentIdRef = useRef(talent?.id);

  // Sync folderMap from Firestore updates & reset transient UI on talent change
  useEffect(() => {
    setFolderMap(
      talent?.photoFolderMap && typeof talent.photoFolderMap === 'object'
        ? { ...talent.photoFolderMap }
        : {}
    );

    if (prevTalentIdRef.current !== talent?.id) {
      prevTalentIdRef.current = talent?.id;
      setSelectedUrls([]);
      setContextMenu(null);
      moveSubmenu.reset();
      setConfirmDeleteUrls(null);
      setToast(null);
    }
  }, [talent?.id, talent?.photoFolderMap]);

  useEffect(() => {
    const validSet = new Set(allPolasFlat.map((p) => p.url));
    setSelectedUrls((prev) => prev.filter((u) => validSet.has(u)));
  }, [allPolasFlat]);

  const selectedUrlSet = useMemo(() => new Set(selectedUrls), [selectedUrls]);
  const allSelected =
    allPolasFlat.length > 0 &&
    allPolasFlat.every((item) => selectedUrlSet.has(item.url));

  const toggleSelectUrl = (url) => {
    setSelectedUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedUrls([]);
    } else {
      setSelectedUrls(Array.from(new Set(allPolasFlat.map((item) => item.url))));
    }
  };

  // Auto-dismiss confirmation/error toast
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

  // Close context menu on outside click or scroll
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

  const openPolaContextMenu = (clientX, clientY, item) => {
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
          cleanUrls.length === 1 ? 'pola do registro' : 'polas do registro'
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

  const handleSendUrlsToCuratedPolas = async (urls) => {
    const cleanUrls = (Array.isArray(urls) ? urls : [])
      .map((u) => String(u || '').trim())
      .filter(Boolean);
    if (!talent?.id || cleanUrls.length === 0) return;

    const nowIso = new Date().toISOString();
    setContextMenu(null);
    moveSubmenu.reset();

    const existingCurated = Array.isArray(talent.curatedPolas)
      ? [...talent.curatedPolas]
      : [];
    const existingSet = new Set(
      existingCurated
        .map((entry) =>
          typeof entry === 'string'
            ? entry.trim()
            : String(entry?.url || entry?.src || '').trim()
        )
        .filter(Boolean)
    );

    const newlyAdded = [];
    cleanUrls.forEach((cleanUrl) => {
      if (!existingSet.has(cleanUrl)) {
        existingSet.add(cleanUrl);
        newlyAdded.push({
          url: cleanUrl,
          source: 'registro',
          createdAt: nowIso,
        });
      }
    });

    const nextCurated = [...existingCurated, ...newlyAdded];

    setSaving(true);
    try {
      await updateTalent(talent.id, { curatedPolas: nextCurated });
      await logActivity({
        action: 'media_updated',
        talentId: talent.id,
        talentName: talent.stageName || talent.fullName || 'Talento',
        talentCode: talent.code || '',
        talentPhoto: talent.photoUrl || talent.coverUrl || null,
        details: `Enviou ${cleanUrls.length} ${
          cleanUrls.length === 1 ? 'pola do registro' : 'polas do registro'
        } para Polas (Estúdio)`,
      });
      if (newlyAdded.length > 0) {
        onSentToCuratedPolas?.(newlyAdded);
      }
      setSelectedUrls([]);
      setToast({
        type: 'success',
        message: `${cleanUrls.length} ${
          cleanUrls.length === 1 ? 'pola enviada' : 'polas enviadas'
        } para Polas (Estúdio).`,
      });
    } catch (err) {
      console.error('Erro ao enviar polas para Polas (Estúdio):', err);
      setToast({
        type: 'error',
        message: 'Não foi possível enviar para Polas (Estúdio).',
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

    setConfirmDeleteUrls(null);
    setContextMenu(null);
    moveSubmenu.reset();
    setSelectedUrls([]);
    onPolaDeleted?.(cleanUrls);

    const payload = buildDeletedPolaPayload(talent, cleanUrls);
    const trashItemsPayload = cleanUrls.map((url) => {
      let matchedMeta = null;
      if (Array.isArray(talent?.polaHistory)) {
        for (const entry of talent.polaHistory) {
          if (!entry || typeof entry !== 'object') continue;
          if (entry.slots && typeof entry.slots === 'object') {
            const slotKey = Object.keys(entry.slots).find(
              (k) => String(entry.slots[k] || '').trim() === url
            );
            if (slotKey) {
              matchedMeta = {
                entryId: entry.id || null,
                date: entry.date || null,
                notes: entry.notes || '',
                slotKey,
              };
              break;
            }
          }
          if (
            Array.isArray(entry.urls) &&
            entry.urls.some((u) => String(u || '').trim() === url)
          ) {
            matchedMeta = {
              entryId: entry.id || null,
              date: entry.date || null,
              notes: entry.notes || '',
              slotKey: null,
            };
            break;
          }
        }
      }
      const flatItem = allPolasFlat.find((p) => p.url === url);
      return {
        url,
        originalItem: {
          url,
          fromTab: 'registro',
          label: flatItem?.label || 'Pola',
          ...(matchedMeta || {}),
        },
      };
    });

    setSaving(true);
    try {
      await moveMediaToTrash({
        talent,
        items: trashItemsPayload,
        originalSection: 'polas',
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
      console.error('Erro ao mover pola(s) para a Lixeira:', err);
      onPolaDeleteRevert?.(cleanUrls);
      setToast({
        type: 'error',
        message: 'Não foi possível mover as Polas selecionadas para a Lixeira.',
      });
    } finally {
      setSaving(false);
    }
  };

  const bulkDestinations = useMemo(
    () => [
      { id: '__curated_polas__', label: 'Polas (Estúdio)' },
      ...folders.map((f) => ({ id: f.id, label: f.name })),
    ],
    [folders]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">
              Registro de Polas &amp; Medidas
            </h3>
            {saving && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#A1A1AA]">
                <Loader2 className="w-3 h-3 animate-spin" />
                Salvando...
              </span>
            )}
          </div>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            {allPolasFlat.length > 0
              ? `${allPolasFlat.length} ${
                  allPolasFlat.length === 1
                    ? 'pola arquivada'
                    : 'polas arquivadas'
                } em ordem cronológica`
              : 'Nenhuma atualização semanal recebida até o momento'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {allPolasFlat.length > 0 && (
            <button
              type="button"
              onClick={handleToggleSelectAll}
              className="px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              {allSelected ? 'Desmarcar' : 'Selecionar todas'}
            </button>
          )}
          <MediaGridSizeToggle gridSize={gridSize} onChange={setGridSize} />
          {onSharePolas && (
            <button
              type="button"
              onClick={() => onSharePolas(talent)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Pedir novas Polas</span>
            </button>
          )}
        </div>
      </div>

      <MediaBulkActionBar
        selectedCount={selectedUrls.length}
        destinations={bulkDestinations}
        actionLabel="Enviar"
        disabled={saving}
        onClearSelection={() => setSelectedUrls([])}
        onBulkMove={(targetId) => {
          if (targetId === '__curated_polas__') {
            handleSendUrlsToCuratedPolas(selectedUrls);
          } else {
            const folder = folders.find((f) => f.id === targetId);
            if (folder) handleSendUrlsToFolder(selectedUrls, folder);
          }
        }}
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

      {polaGroups.length > 0 ? (
        <div className="space-y-5">
          {polaGroups.map((group) => (
            <div
              key={group.id}
              className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#27272A]">
                <span className="text-xs font-semibold text-[#F4F4F5]">
                  {group.dateLabel}
                </span>
                <span className="text-[11px] text-[#A1A1AA] tabular-nums">
                  {group.items.length}{' '}
                  {group.items.length === 1 ? 'foto' : 'fotos'}
                </span>
              </div>

              {group.notes && (
                <p className="text-xs text-[#A1A1AA] bg-[#09090B] border border-[#27272A] rounded-lg px-3 py-2">
                  <span className="font-medium text-[#F4F4F5]">Obs:</span>{' '}
                  {group.notes}
                </p>
              )}

              <div className={`grid ${gridClass}`}>
                {group.items.map((item) => {
                  const flatIdx = allPolasFlat.findIndex(
                    (p) => p.url === item.url && p.id === item.id
                  );
                  const isSelected = selectedUrlSet.has(item.url);
                  return (
                    <div
                      key={item.id}
                      data-media-selected={isSelected ? 'true' : undefined}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        openPolaContextMenu(e.clientX, e.clientY, item);
                      }}
                      className={`group relative aspect-[3/4] bg-[#09090B] border rounded-xl overflow-hidden transition-all ${
                        isSelected
                          ? 'border-[#FAFAFA] ring-2 ring-[#FAFAFA]'
                          : 'border-[#27272A] hover:border-zinc-500'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onOpenLightbox(
                            allPolasFlat,
                            flatIdx >= 0 ? flatIdx : 0
                          )
                        }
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
                        {item.label}
                      </span>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          openPolaContextMenu(
                            rect.right - 190,
                            rect.bottom + 6,
                            item
                          );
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
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-[#141417] border border-[#27272A] rounded-xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
            <Camera className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">
              Registro — Sem registros
            </h3>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Envie o link semanal para o talento mandar as 4 fotos guiadas
              (Frente, Costas, Lado Esquerdo e Lado Direito).
            </p>
          </div>
          {onSharePolas && (
            <button
              type="button"
              onClick={() => onSharePolas(talent)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium transition-colors cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Pedir novas Polas</span>
            </button>
          )}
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
                <div className="bg-[#141417] border border-[#27272A] rounded-xl shadow-2xl py-1.5 min-w-[185px] max-h-64 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() =>
                      handleSendUrlsToCuratedPolas([contextMenu.item.url])
                    }
                    className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Camera className="w-3.5 h-3.5 text-[#FAFAFA] shrink-0" />
                      <span className="truncate font-medium">Polas (Estúdio)</span>
                    </span>
                    {Array.isArray(talent?.curatedPolas) &&
                      talent.curatedPolas.some((e) => {
                        const u =
                          typeof e === 'string' ? e.trim() : e?.url?.trim();
                        return u === contextMenu.item.url;
                      }) && (
                        <Check className="w-3.5 h-3.5 text-[#FAFAFA] shrink-0" />
                      )}
                  </button>

                  <div className="my-1 border-t border-[#27272A]" />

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

      {/* Confirmation Modal (Delete Pola / Bulk) */}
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
                    ? `Excluir ${confirmDeleteUrls.length} Polas selecionadas?`
                    : 'Excluir esta Pola?'}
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
