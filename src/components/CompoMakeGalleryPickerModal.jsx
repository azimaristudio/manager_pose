import React, { useEffect, useMemo, useState } from 'react';
import { Check, Folder, Image as ImageIcon, X } from 'lucide-react';
import {
  collectTalentPhotos,
  resolvePhotoFolders,
} from './talents/TalentPhotosManager';
import { extractCuratedPolas } from './talents/TalentCuratedPolasTab';
import SmartImage from './ui/SmartImage';

export const COMPOMAKE_STRIP_LIMIT = 12;
export const GALLERY_PAGE_SIZE = 36;

/**
 * Coleta, deduplica e organiza todas as fotos existentes do talento
 * (Capa, Portfólio/Pastas e Polas) para uso no CompoMake.
 */
export function buildTalentCompoGallery(talent) {
  if (!talent || typeof talent !== 'object') {
    return {
      allItems: [],
      stripItems: [],
      filterTabs: [],
      totalCount: 0,
      urls: [],
    };
  }

  const folders = resolvePhotoFolders(talent.photoFolders);
  const validFolderIds = new Set(folders.map((f) => f.id));
  const folderMap =
    talent.photoFolderMap && typeof talent.photoFolderMap === 'object'
      ? talent.photoFolderMap
      : {};

  const deletedSet = new Set(
    Array.isArray(talent.deletedPhotoUrls)
      ? talent.deletedPhotoUrls
          .map((u) => (typeof u === 'string' ? u.trim() : ''))
          .filter(Boolean)
      : []
  );

  const coverUrl =
    [talent.photoUrl, talent.coverUrl, talent.avatar]
      .find((u) => typeof u === 'string' && u.trim())
      ?.trim() || '';

  const byUrl = new Map();

  const talentPhotos = collectTalentPhotos(talent);
  talentPhotos.forEach((photo) => {
    const url = photo?.url;
    if (!url || byUrl.has(url)) return;

    const assignedFolder = folderMap[url];
    const folderId =
      assignedFolder && validFolderIds.has(assignedFolder)
        ? assignedFolder
        : 'unselected';
    const folderObj = folders.find((f) => f.id === folderId);

    byUrl.set(url, {
      id: photo.id,
      url,
      label: photo.label || 'Foto',
      isCover: Boolean(coverUrl && url === coverUrl),
      isPola: false,
      folderId,
      folderName: folderObj?.name || 'Não selecionadas',
      filterIds: new Set(['all', folderId]),
    });
  });

  const curatedPolas = extractCuratedPolas(talent, { deletedUrls: deletedSet });
  curatedPolas.forEach((pola) => {
    const url = pola?.url;
    if (!url) return;

    const existing = byUrl.get(url);
    if (existing) {
      existing.isPola = true;
      existing.filterIds.add('polas');
      return;
    }

    byUrl.set(url, {
      id: pola.id,
      url,
      label: pola.label || 'Pola',
      isCover: Boolean(coverUrl && url === coverUrl),
      isPola: true,
      folderId: 'polas',
      folderName: 'Polas',
      filterIds: new Set(['all', 'polas']),
    });
  });

  const collected = Array.from(byUrl.values());
  const coverItem = collected.find((item) => item.isCover) || null;
  const nonCoverMostRecentFirst = collected
    .filter((item) => !item.isCover)
    .reverse();

  const allItems = (
    coverItem ? [coverItem, ...nonCoverMostRecentFirst] : nonCoverMostRecentFirst
  ).map((item) => ({
    ...item,
    filterIds: Array.from(item.filterIds),
  }));

  const stripItems = allItems.slice(0, COMPOMAKE_STRIP_LIMIT);

  const countForFilter = (filterId) =>
    allItems.filter((item) => item.filterIds.includes(filterId)).length;

  const filterTabs = [
    { id: 'all', label: 'Todas', count: allItems.length },
  ];

  const portfolioFolder = folders.find((f) => f.id === 'portfolio');
  if (portfolioFolder) {
    filterTabs.push({
      id: 'portfolio',
      label:
        portfolioFolder.name === 'Portfolio'
          ? 'Portfólio'
          : portfolioFolder.name,
      count: countForFilter('portfolio'),
    });
  }

  filterTabs.push({
    id: 'polas',
    label: 'Polas',
    count: countForFilter('polas'),
  });

  const unselectedFolder = folders.find((f) => f.id === 'unselected');
  const unselectedCount = countForFilter('unselected');
  if (unselectedFolder && unselectedCount > 0) {
    filterTabs.push({
      id: 'unselected',
      label: unselectedFolder.name || 'Não selecionadas',
      count: unselectedCount,
    });
  }

  folders
    .filter((f) => !f.isDefault)
    .forEach((customFolder) => {
      filterTabs.push({
        id: customFolder.id,
        label: customFolder.name,
        count: countForFilter(customFolder.id),
      });
    });

  return {
    allItems,
    stripItems,
    filterTabs,
    totalCount: allItems.length,
    urls: allItems.map((i) => i.url),
  };
}

export default function CompoMakeGalleryPickerModal({
  isOpen,
  onClose,
  talentDisplayName,
  gallery,
  slots = [],
  activeSlotIndex = 0,
  onSelectSlot,
  onSelectPhoto,
}) {
  const [activeTab, setActiveTab] = useState('all');
  const [visibleCount, setVisibleCount] = useState(GALLERY_PAGE_SIZE);

  useEffect(() => {
    if (isOpen) {
      setActiveTab('all');
      setVisibleCount(GALLERY_PAGE_SIZE);
    }
  }, [isOpen, talentDisplayName]);

  useEffect(() => {
    setVisibleCount(GALLERY_PAGE_SIZE);
  }, [activeTab]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const activeSlot = slots[activeSlotIndex] || slots[0];

  const filteredItems = useMemo(() => {
    const items = gallery?.allItems || [];
    if (activeTab === 'all') return items;
    return items.filter((item) => item.filterIds.includes(activeTab));
  }, [gallery?.allItems, activeTab]);

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount]
  );

  if (!isOpen) return null;

  const remainingCount = Math.max(0, filteredItems.length - visibleItems.length);
  const totalCount = gallery?.totalCount || 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Galeria de ${talentDisplayName}`}
        className="bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="px-5 py-4 border-b border-[#27272A] flex items-start justify-between gap-4 shrink-0">
          <div className="border-l-2 border-[#FAFAFA] pl-3.5 min-w-0">
            <h3 className="font-serif text-xl sm:text-2xl font-medium text-[#F4F4F5] truncate">
              Galeria de {talentDisplayName}
            </h3>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Aplicando em:{' '}
              <strong className="text-[#F4F4F5]">
                {activeSlot?.label || 'Slot'}
              </strong>{' '}
              • {totalCount} {totalCount === 1 ? 'foto' : 'fotos'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar galeria"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Seletor rápido de Slot + Filtros de Pasta */}
        <div className="px-5 py-3 border-b border-[#27272A] space-y-2.5 shrink-0 bg-[#09090B]/40">
          {slots.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA] shrink-0 mr-1">
                Slot:
              </span>
              {slots.map((slot, idx) => {
                const isSelected = idx === activeSlotIndex;
                return (
                  <button
                    key={slot.id || idx}
                    type="button"
                    onClick={() => onSelectSlot?.(idx)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold'
                        : 'bg-[#141417] text-[#A1A1AA] border-[#27272A] hover:text-[#F4F4F5] hover:border-zinc-500'
                    }`}
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {(gallery?.filterTabs || []).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold'
                      : 'bg-[#09090B] text-[#A1A1AA] border-[#27272A] hover:text-[#F4F4F5] hover:border-zinc-500'
                  }`}
                >
                  {tab.id !== 'all' && tab.id !== 'polas' && (
                    <Folder className="w-3 h-3 opacity-75" />
                  )}
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded-md ${
                      isActive
                        ? 'bg-black/15 text-[#09090B]'
                        : 'bg-[#141417] text-[#A1A1AA]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Grade de Thumbnails */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {visibleItems.length > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3">
                {visibleItems.map((item, idx) => {
                  const isCurrentActive = activeSlot?.imageUrl === item.url;
                  const assignedLabels = slots
                    .filter((s) => s.imageUrl === item.url)
                    .map((s) => s.label);

                  return (
                    <button
                      key={`${item.id}-${idx}`}
                      type="button"
                      onClick={() => onSelectPhoto?.(item)}
                      className={`group relative aspect-[3/4] rounded-xl overflow-hidden border bg-[#09090B] transition-all cursor-pointer text-left ${
                        isCurrentActive
                          ? 'border-white ring-2 ring-white/40'
                          : 'border-[#27272A] hover:border-zinc-400'
                      }`}
                    >
                      <SmartImage
                        src={item.url}
                        alt={item.label || `Foto ${idx + 1}`}
                        className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                        wrapperClassName="w-full h-full"
                      />

                      {item.isCover && (
                        <span className="photo-overlay-badge absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-semibold text-white uppercase tracking-wider">
                          Capa
                        </span>
                      )}

                      {item.isPola && (
                        <span className="photo-overlay-badge absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-semibold text-white uppercase tracking-wider">
                          Pola
                        </span>
                      )}

                      {assignedLabels.length > 0 && (
                        <span className="photo-overlay-badge absolute bottom-1.5 left-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/85 text-[9px] font-semibold text-white flex items-center justify-center gap-1 truncate">
                          {isCurrentActive && (
                            <Check className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                          )}
                          <span className="truncate">
                            {assignedLabels.length === 1
                              ? assignedLabels[0]
                              : `${assignedLabels[0]} +${assignedLabels.length - 1}`}
                          </span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {remainingCount > 0 && (
                <div className="mt-5 pt-4 border-t border-[#27272A] flex flex-col sm:flex-row items-center justify-between gap-3">
                  <span className="text-xs text-[#A1A1AA] tabular-nums">
                    Exibindo {visibleItems.length} de {filteredItems.length}{' '}
                    fotos
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleCount((prev) => prev + GALLERY_PAGE_SIZE)
                    }
                    className="px-4 py-2 rounded-xl bg-[#09090B] hover:bg-[#27272A]/70 border border-[#27272A] hover:border-zinc-500 text-xs font-semibold text-[#F4F4F5] transition-colors cursor-pointer"
                  >
                    Carregar mais ({remainingCount}{' '}
                    {remainingCount === 1 ? 'restante' : 'restantes'})
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="py-16 text-center flex flex-col items-center justify-center gap-2 text-[#A1A1AA]">
              <ImageIcon className="w-7 h-7 opacity-40" />
              <p className="text-xs">
                Nenhuma foto encontrada nesta pasta.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
