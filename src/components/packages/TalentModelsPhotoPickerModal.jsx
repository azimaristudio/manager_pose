import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  Minus,
  Square,
  X,
} from 'lucide-react';
import { collectTalentPhotoFolders } from '../talents/TalentPhotosManager';
import { collectTalentPolaFolders } from '../talents/TalentCuratedPolasTab';
import { toBrazilianTitleCase } from '../../utils/textFormatters';
import SmartImage from '../ui/SmartImage';

function getTalentDisplayName(talent) {
  const raw = talent?.stageName || talent?.artisticName || talent?.fullName || '';
  return toBrazilianTitleCase(raw) || 'Talento';
}

function getTalentInitials(talent) {
  const parts = String(getTalentDisplayName(talent))
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function TalentModelsPhotoPickerModal({
  isOpen,
  onClose,
  talent,
  mediaKind = 'MODELS',
  globalAlbums = [],
  initialSelection = null,
  onConfirm,
}) {
  const isPola = mediaKind === 'POLA';

  const { folders, photosByFolder, allPhotos } = useMemo(
    () =>
      isPola
        ? collectTalentPolaFolders(talent)
        : collectTalentPhotoFolders(talent, globalAlbums),
    [isPola, talent, globalAlbums]
  );

  const nonEmptyFolders = useMemo(
    () => folders.filter((f) => Array.isArray(f.photos) && f.photos.length > 0),
    [folders]
  );

  const [activeFolderId, setActiveFolderId] = useState('ALL');
  const [selectedUrlSet, setSelectedUrlSet] = useState(() => new Set());
  const lastSessionKeyRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !talent) {
      lastSessionKeyRef.current = null;
      return;
    }

    const sessionKey = `${String(talent.id || '')}::${mediaKind}`;
    if (lastSessionKeyRef.current === sessionKey) {
      return;
    }
    lastSessionKeyRef.current = sessionKey;

    const allUrls = allPhotos.map((p) => p.url).filter(Boolean);
    const allSet = new Set(allUrls);

    if (initialSelection && Array.isArray(initialSelection.urls)) {
      const validInitial = initialSelection.urls.filter((u) => allSet.has(u));
      setSelectedUrlSet(new Set(validInitial));
    } else {
      setSelectedUrlSet(new Set());
    }

    if (nonEmptyFolders.length === 1) {
      setActiveFolderId(nonEmptyFolders[0].id);
    } else {
      setActiveFolderId('ALL');
    }
  }, [isOpen, talent?.id, mediaKind, initialSelection, allPhotos, nonEmptyFolders]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  const activeFolder = useMemo(
    () => nonEmptyFolders.find((f) => f.id === activeFolderId) || null,
    [nonEmptyFolders, activeFolderId]
  );

  const displayedPhotos = useMemo(() => {
    if (activeFolderId === 'ALL' || !activeFolder) {
      return allPhotos;
    }
    return photosByFolder[activeFolder.id] || [];
  }, [activeFolderId, activeFolder, allPhotos, photosByFolder]);

  const totalCount = allPhotos.length;
  const selectedCount = useMemo(
    () => allPhotos.filter((p) => selectedUrlSet.has(p.url)).length,
    [allPhotos, selectedUrlSet]
  );

  const activeFolderAllSelected = useMemo(() => {
    if (!activeFolder || activeFolder.photos.length === 0) return false;
    return activeFolder.photos.every((p) => selectedUrlSet.has(p.url));
  }, [activeFolder, selectedUrlSet]);

  const completeFoldersCount = useMemo(
    () =>
      nonEmptyFolders.filter(
        (f) =>
          f.photos.length > 0 &&
          f.photos.every((p) => selectedUrlSet.has(p.url))
      ).length,
    [nonEmptyFolders, selectedUrlSet]
  );

  if (!isOpen || !talent) return null;

  const displayName = getTalentDisplayName(talent);
  const avatar = talent.photoUrl || talent.coverUrl;

  const selectedCounterLabel = isPola
    ? selectedCount === 0
      ? 'Nenhuma pola selecionada'
      : selectedCount === 1
      ? '1 pola selecionada'
      : `${selectedCount} polas selecionadas`
    : selectedCount === 0
    ? 'Nenhuma foto selecionada'
    : selectedCount === 1
    ? '1 foto selecionada'
    : `${selectedCount} fotos selecionadas`;

  const handleTogglePhoto = (url) => {
    if (!url) return;
    setSelectedUrlSet((prev) => {
      const next = new Set(prev);
      if (next.has(url)) {
        next.delete(url);
      } else {
        next.add(url);
      }
      return next;
    });
  };

  const handleToggleFolderAll = (folderOrId) => {
    const folderId =
      typeof folderOrId === 'string'
        ? folderOrId
        : String(folderOrId?.id || '');
    if (!folderId) return;

    const folderItems =
      Array.isArray(photosByFolder[folderId]) &&
      photosByFolder[folderId].length > 0
        ? photosByFolder[folderId]
        : allPhotos.filter((p) => String(p.folderId || '') === folderId);
    const folderUrls = Array.from(
      new Set(folderItems.map((p) => p.url).filter(Boolean))
    );
    if (folderUrls.length === 0) return;

    setSelectedUrlSet((prev) => {
      const allInFolderSelected = folderUrls.every((u) => prev.has(u));
      const next = new Set(prev);
      if (allInFolderSelected) {
        folderUrls.forEach((u) => next.delete(u));
      } else {
        folderUrls.forEach((u) => next.add(u));
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedUrlSet(new Set(allPhotos.map((p) => p.url).filter(Boolean)));
  };

  const handleClearSelection = () => {
    setSelectedUrlSet(new Set());
  };

  const handleConfirm = () => {
    const orderedUrls = allPhotos
      .filter((p) => selectedUrlSet.has(p.url))
      .map((p) => p.url);
    const folderIds = [];
    const folderNames = [];

    nonEmptyFolders.forEach((f) => {
      const hasAny = f.photos.some((p) => selectedUrlSet.has(p.url));
      if (hasAny) {
        folderIds.push(f.id);
        folderNames.push(f.name);
      }
    });

    onConfirm?.({
      urls: orderedUrls,
      folderIds,
      folderNames,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 animate-content-fade"
      onClick={(e) => {
        e.stopPropagation();
        onClose?.();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="models-photo-picker-title"
    >
      <div
        className="w-[calc(100vw-1.25rem)] sm:w-full max-w-4xl max-h-[92vh] flex flex-col min-w-0 bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 pt-4 pb-3.5 border-b border-[#27272A] shrink-0 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[#09090B] border border-[#27272A] overflow-hidden flex items-center justify-center shrink-0">
                {avatar ? (
                  <SmartImage
                    src={avatar}
                    alt={displayName}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <span className="text-xs font-semibold text-[#F4F4F5]">
                    {getTalentInitials(talent)}
                  </span>
                )}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3
                    id="models-photo-picker-title"
                    className="font-serif text-lg sm:text-xl font-medium text-[#F4F4F5] tracking-tight truncate"
                  >
                    {displayName}
                  </h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums border ${
                      selectedCount > 0
                        ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA]'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/35'
                    }`}
                  >
                    {selectedCounterLabel}
                  </span>
                </div>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  {isPola
                    ? 'Selecione pastas inteiras ou polas individuais para incluir no pacote POLA.'
                    : 'Selecione pastas inteiras ou fotos individuais para incluir no pacote MODELS.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar seletor de fotos"
              className="p-2 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Actions Bar */}
          {totalCount > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {activeFolder && (
                <button
                  type="button"
                  onClick={() => handleToggleFolderAll(activeFolder.id)}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  {activeFolderAllSelected ? (
                    <>
                      <Square className="w-3.5 h-3.5 text-[#A1A1AA]" />
                      <span>Desmarcar pasta</span>
                    </>
                  ) : (
                    <>
                      <CheckSquare className="w-3.5 h-3.5 text-[#F4F4F5]" />
                      <span>Selecionar pasta inteira</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                disabled={selectedCount === totalCount}
                onClick={handleSelectAll}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Selecionar todas ({totalCount})</span>
              </button>

              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={handleClearSelection}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Limpar seleção</span>
              </button>
            </div>
          )}
        </div>

        {/* Main Content: Folder Sidebar (Desktop) / Pills (Mobile) + Photo Grid */}
        {totalCount === 0 ? (
          <div className="p-10 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
            <div className="w-11 h-11 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#71717A]">
              <ImageIcon className="w-5 h-5" />
            </div>
            <p className="text-sm font-medium text-[#F4F4F5]">
              {isPola
                ? 'Nenhuma pola encontrada'
                : 'Nenhuma foto de portfólio encontrada'}
            </p>
            <p className="text-xs text-[#A1A1AA] max-w-sm">
              {isPola
                ? 'Este talento ainda não possui Polas (Estúdio) cadastradas na aba Polas.'
                : 'Este talento ainda não possui fotos cadastradas na aba Fotos.'}
            </p>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
            {/* Mobile Horizontal Folder Pills */}
            <div className="md:hidden px-4 py-2.5 border-b border-[#27272A] bg-[#09090B]/60 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
              <button
                type="button"
                onClick={() => setActiveFolderId('ALL')}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium shrink-0 transition-colors cursor-pointer ${
                  activeFolderId === 'ALL'
                    ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                    : 'bg-[#141417] border-[#27272A] text-[#F4F4F5]'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Todas</span>
                <span className="text-[10px] opacity-75 tabular-nums">
                  ({selectedCount}/{totalCount})
                </span>
              </button>

              {nonEmptyFolders.map((folder) => {
                const folderTotal = folder.photos.length;
                const folderSelected = folder.photos.filter((p) =>
                  selectedUrlSet.has(p.url)
                ).length;
                const isAll = folderSelected === folderTotal && folderTotal > 0;
                const isPartial =
                  folderSelected > 0 && folderSelected < folderTotal;
                const isActive = activeFolderId === folder.id;

                return (
                  <div
                    key={folder.id}
                    className={`inline-flex items-center min-h-[40px] rounded-xl border shrink-0 overflow-hidden transition-colors ${
                      isActive
                        ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                        : 'bg-[#141417] border-[#27272A] text-[#F4F4F5]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleFolderAll(folder.id);
                      }}
                      aria-label={`Alternar seleção da pasta ${folder.name}`}
                      className="pl-2.5 pr-1.5 py-2 flex items-center justify-center cursor-pointer"
                    >
                      <span
                        data-card-checkbox={
                          isAll ? 'checked' : 'unchecked'
                        }
                        className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                          isAll
                            ? isActive
                              ? 'bg-[#09090B] border-[#09090B] text-[#FAFAFA]'
                              : 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                            : isPartial
                            ? isActive
                              ? 'bg-[#09090B]/20 border-[#09090B] text-[#09090B]'
                              : 'bg-[#27272A] border-zinc-400 text-[#F4F4F5]'
                            : 'border-zinc-500 text-transparent'
                        }`}
                      >
                        {isAll ? (
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        ) : isPartial ? (
                          <Minus className="w-2.5 h-2.5 stroke-[3]" />
                        ) : null}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveFolderId(folder.id)}
                      className="pr-3 py-2 flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                    >
                      <span className="truncate max-w-[140px]">
                        {folder.name}
                      </span>
                      <span className="text-[10px] opacity-75 tabular-nums">
                        {folderSelected}/{folderTotal}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Desktop Left Folder Sidebar */}
            <aside className="hidden md:flex md:w-64 lg:w-72 flex-col border-r border-[#27272A] bg-[#09090B]/50 p-3 space-y-1.5 overflow-y-auto shrink-0">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                Pastas / Álbuns ({nonEmptyFolders.length})
              </p>

              <button
                type="button"
                onClick={() => setActiveFolderId('ALL')}
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  activeFolderId === 'ALL'
                    ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                    : 'bg-[#141417] border-[#27272A] text-[#F4F4F5] hover:border-zinc-500'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FolderOpen className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-semibold truncate">
                    {isPola ? 'Todas as polas' : 'Todas as fotos'}
                  </span>
                </div>
                <span className="text-[11px] font-medium tabular-nums opacity-80 shrink-0">
                  {selectedCount}/{totalCount}
                </span>
              </button>

              <div className="space-y-1.5 pt-1">
                {nonEmptyFolders.map((folder) => {
                  const folderTotal = folder.photos.length;
                  const folderSelected = folder.photos.filter((p) =>
                    selectedUrlSet.has(p.url)
                  ).length;
                  const isAll = folderSelected === folderTotal && folderTotal > 0;
                  const isPartial =
                    folderSelected > 0 && folderSelected < folderTotal;
                  const isActive = activeFolderId === folder.id;

                  return (
                    <div
                      key={folder.id}
                      className={`w-full min-h-[42px] rounded-xl border flex items-center gap-1 transition-colors ${
                        isActive
                          ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                          : 'bg-[#141417] border-[#27272A] text-[#F4F4F5] hover:border-zinc-500'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleFolderAll(folder.id);
                        }}
                        title={
                          isAll
                            ? `Desmarcar todas de ${folder.name}`
                            : `Selecionar pasta ${folder.name}`
                        }
                        aria-label={`Selecionar pasta ${folder.name}`}
                        className="pl-2.5 pr-1 py-2.5 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <span
                          data-card-checkbox={isAll ? 'checked' : 'unchecked'}
                          className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                            isAll
                              ? isActive
                                ? 'bg-[#09090B] border-[#09090B] text-[#FAFAFA]'
                                : 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                              : isPartial
                              ? isActive
                                ? 'bg-[#09090B]/20 border-[#09090B] text-[#09090B]'
                                : 'bg-[#27272A] border-zinc-400 text-[#F4F4F5]'
                              : 'border-zinc-500 text-transparent'
                          }`}
                        >
                          {isAll ? (
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          ) : isPartial ? (
                            <Minus className="w-2.5 h-2.5 stroke-[3]" />
                          ) : null}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveFolderId(folder.id)}
                        className="flex-1 min-w-0 pr-2.5 py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Folder className="w-3.5 h-3.5 shrink-0 opacity-75" />
                          <span className="text-xs font-medium truncate">
                            {folder.name}
                          </span>
                        </div>
                        <span className="text-[11px] tabular-nums opacity-75 shrink-0">
                          {folderSelected}/{folderTotal}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Photo Grid */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 sm:p-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3">
                {displayedPhotos.map((photo, idx) => {
                  const isChecked = selectedUrlSet.has(photo.url);
                  const handleCardClick = () => {
                    if (activeFolderId === 'ALL' && photo.folderId) {
                      handleToggleFolderAll(photo.folderId);
                    } else {
                      handleTogglePhoto(photo.url);
                    }
                  };
                  return (
                    <div
                      key={`${photo.url}-${idx}`}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isChecked}
                      onClick={handleCardClick}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleCardClick();
                        }
                      }}
                      className={`group relative aspect-[3/4] rounded-xl overflow-hidden border text-left transition-all cursor-pointer focus:outline-none ${
                        isChecked
                          ? 'border-[#FAFAFA] ring-2 ring-[#FAFAFA]/40'
                          : 'border-[#27272A] opacity-70 hover:opacity-100 hover:border-zinc-500'
                      }`}
                    >
                      <SmartImage
                        src={photo.url}
                        alt={photo.label || photo.folderName || `Foto ${idx + 1}`}
                        className="w-full h-full object-cover object-top"
                      />

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTogglePhoto(photo.url);
                        }}
                        aria-label={`Selecionar foto individual ${idx + 1}`}
                        data-card-checkbox={isChecked ? 'checked' : 'unchecked'}
                        className={`absolute top-2 right-2 w-6 h-6 rounded-md border flex items-center justify-center shadow-sm transition-colors cursor-pointer ${
                          isChecked
                            ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                            : 'bg-black/60 border-white/50 text-transparent group-hover:border-white'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </button>

                      {activeFolderId === 'ALL' && photo.folderName && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFolderAll(photo.folderId);
                          }}
                          title={`Selecionar/desmarcar pasta ${photo.folderName}`}
                          aria-label={`Selecionar/desmarcar pasta ${photo.folderName}`}
                          className="photo-overlay-badge absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer hover:scale-[1.03] hover:brightness-110 transition-all"
                        >
                          {photo.folderName}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#141417] border-t border-[#27272A] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-[#A1A1AA] tabular-nums">
            <span className="font-semibold text-[#F4F4F5]">{selectedCount}</span>{' '}
            de {totalCount}{' '}
            {isPola
              ? totalCount === 1
                ? 'pola selecionada'
                : 'polas selecionadas'
              : totalCount === 1
              ? 'foto selecionada'
              : 'fotos selecionadas'}
            {completeFoldersCount > 0 && (
              <span className="ml-1.5 text-[#71717A]">
                • {completeFoldersCount}{' '}
                {completeFoldersCount === 1
                  ? 'pasta completa'
                  : 'pastas completas'}
              </span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-5 py-2 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Confirmar seleção</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
