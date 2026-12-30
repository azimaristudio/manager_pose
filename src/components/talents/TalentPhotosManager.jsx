import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronRight,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Loader2,
  MoreHorizontal,
  Pencil,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { updateTalent } from '../../services/talentsService';
import SmartImage from '../ui/SmartImage';
import { uploadMediaToR2 } from '../../services/storageService';
import { POLA_SLOT_DEFS } from '../../services/talentUpdatesService';
import { logActivity } from '../../services/auditLogService';
import { moveMediaToTrash } from '../../services/mediaTrashService';
import { stripEmojis } from '../../utils/fichaValidation';
import {
  MediaBulkActionBar,
  MediaGridSizeToggle,
  useHoverSubmenu,
  useMediaGridSize,
} from './MediaGridControls';
import { useTalentSettings } from '../../context/TalentSettingsContext';

export const DEFAULT_PHOTO_FOLDERS = [
  { id: 'portfolio', name: 'Portfolio', isDefault: true },
  { id: 'unselected', name: 'Não selecionadas', isDefault: true },
];

const DEFAULT_FOLDER_IDS = new Set(DEFAULT_PHOTO_FOLDERS.map((f) => f.id));

/**
 * Ensures the default folders ('portfolio' and 'unselected') always exist
 * alongside any custom folders saved on the Firestore talent document.
 * Legacy auto-saved default `{ id: 'book', isDefault: true }` entries are
 * consolidated into 'portfolio'.
 */
export function resolvePhotoFolders(rawFolders, globalAlbums = []) {
  const seenIds = new Set(DEFAULT_FOLDER_IDS);
  const globalCustom = Array.isArray(globalAlbums)
    ? globalAlbums
        .filter(
          (f) =>
            f &&
            typeof (f.id || f.value) === 'string' &&
            String(f.id || f.value).trim() &&
            !DEFAULT_FOLDER_IDS.has(String(f.id || f.value))
        )
        .map((f) => {
          const id = String(f.id || f.value).trim();
          seenIds.add(id);
          return {
            id,
            name: String(f.label || f.name || id).trim(),
            isDefault: Boolean(f.isDefault),
          };
        })
    : [];

  const custom = Array.isArray(rawFolders)
    ? rawFolders.filter(
        (f) =>
          f &&
          typeof f.id === 'string' &&
          f.id.trim() &&
          typeof f.name === 'string' &&
          f.name.trim() &&
          !seenIds.has(f.id) &&
          !(f.id === 'book' && f.isDefault !== false)
      )
    : [];

  const portfolioOverride = Array.isArray(rawFolders)
    ? rawFolders.find((f) => f?.id === 'portfolio')
    : null;
  const unselectedOverride = Array.isArray(rawFolders)
    ? rawFolders.find((f) => f?.id === 'unselected')
    : null;

  return [
    {
      id: 'portfolio',
      name: portfolioOverride?.name || 'Portfolio',
      isDefault: true,
    },
    {
      id: 'unselected',
      name: unselectedOverride?.name || 'Não selecionadas',
      isDefault: true,
    },
    ...globalCustom,
    ...custom.map((f) => ({
      id: f.id,
      name: f.name.trim(),
      isDefault: false,
    })),
  ];
}

export function resolveTalentPhotoFolderId(
  photoOrUrl,
  folderMap = {},
  validFolderIds = DEFAULT_FOLDER_IDS,
  legacyPortfolioUrlSet = new Set()
) {
  const url =
    typeof photoOrUrl === 'string'
      ? photoOrUrl.trim()
      : extractSafeUrl(photoOrUrl);
  const tag =
    photoOrUrl && typeof photoOrUrl === 'object' ? photoOrUrl.tag : '';
  const assigned = url && folderMap && typeof folderMap === 'object' ? folderMap[url] : '';

  if (assigned && validFolderIds.has(assigned)) {
    return assigned;
  }
  if (assigned === 'book' && !validFolderIds.has('book')) {
    return 'portfolio';
  }
  if (
    (url && legacyPortfolioUrlSet instanceof Set && legacyPortfolioUrlSet.has(url)) ||
    tag === 'Book'
  ) {
    return 'portfolio';
  }
  return 'unselected';
}

/**
 * Collects and deduplicates talent portfolio/book/profile photo URLs for the Fotos tab,
 * excluding Composites (`compositeUrl`, `composites`, `overview.compo`, '/composites/'),
 * raw weekly Polas (`polas`, `polaHistory`, `registroPolas`), curated `curatedPolas`,
 * and `deletedPhotoUrls`.
 */
function extractSafeUrl(item) {
  if (typeof item === 'string') return item.trim();
  if (!item || typeof item !== 'object') return '';
  const candidate = item.url || item.src || item.imageUrl || item.compositeUrl;
  return typeof candidate === 'string' ? candidate.trim() : '';
}

export function collectTalentPhotos(talent) {
  if (!talent || typeof talent !== 'object') return [];

  const deletedSet = new Set(
    Array.isArray(talent.deletedPhotoUrls)
      ? talent.deletedPhotoUrls
          .map(extractSafeUrl)
          .filter(Boolean)
      : []
  );

  const compositeUrls = new Set();
  const trackComposite = (item) => {
    const clean = extractSafeUrl(item);
    if (clean) compositeUrls.add(clean);
  };
  trackComposite(talent.compositeUrl);
  trackComposite(talent.compositeImageUrl);
  trackComposite(talent.compositeData?.compositeImageUrl);
  trackComposite(talent.lastComposite?.compositeImageUrl);
  if (Array.isArray(talent.composites)) {
    talent.composites.forEach(trackComposite);
  }
  if (Array.isArray(talent.overview?.compo)) {
    talent.overview.compo.forEach(trackComposite);
  }
  if (Array.isArray(talent.galleryMedia)) {
    talent.galleryMedia.forEach((m) => {
      if (!m || typeof m !== 'object') return;
      const cat = String(m.category || '').toLowerCase();
      const id = String(m.id || '').toLowerCase();
      const name = String(m.name || '').toLowerCase();
      if (
        cat.includes('composite') ||
        id.startsWith('compo-') ||
        name.startsWith('composite_')
      ) {
        trackComposite(m);
      }
    });
  }

  const isCompositeUrl = (cleanUrl) =>
    compositeUrls.has(cleanUrl) ||
    cleanUrl.toLowerCase().includes('/composites/');

  const explicitFotosUrls = new Set();
  if (Array.isArray(talent.photos)) {
    talent.photos.forEach((item) => {
      const u = extractSafeUrl(item);
      if (u) explicitFotosUrls.add(u);
    });
  }
  if (talent.photoFolderMap && typeof talent.photoFolderMap === 'object') {
    Object.keys(talent.photoFolderMap).forEach((u) => {
      if (typeof u === 'string' && u.trim()) explicitFotosUrls.add(u.trim());
    });
  }

  const rawRegistroUrls = new Set();
  const trackRegistro = (item) => {
    const clean = extractSafeUrl(item);
    if (clean) rawRegistroUrls.add(clean);
  };
  if (Array.isArray(talent.polaHistory)) {
    talent.polaHistory.forEach((entry) => {
      if (!entry || typeof entry !== 'object') return;
      if (entry.slots && typeof entry.slots === 'object') {
        Object.values(entry.slots).forEach(trackRegistro);
      }
      if (Array.isArray(entry.polas)) {
        entry.polas.forEach(trackRegistro);
      }
      if (Array.isArray(entry.urls)) {
        entry.urls.forEach(trackRegistro);
      }
    });
  }
  if (talent.polaSlots && typeof talent.polaSlots === 'object') {
    Object.values(talent.polaSlots).forEach(trackRegistro);
  }
  if (Array.isArray(talent.polas)) {
    talent.polas.forEach(trackRegistro);
  }
  if (Array.isArray(talent.registroPolas)) {
    talent.registroPolas.forEach(trackRegistro);
  }

  const seen = new Set();
  const photos = [];

  const addPhoto = (rawUrl, tag, label) => {
    const clean = extractSafeUrl(rawUrl);
    if (
      !clean ||
      seen.has(clean) ||
      deletedSet.has(clean) ||
      isCompositeUrl(clean)
    ) {
      return;
    }
    seen.add(clean);
    photos.push({
      id: `${tag}-${photos.length}-${clean.slice(-12)}`,
      url: clean,
      tag,
      label: label || tag,
    });
  };

  addPhoto(talent.photoUrl, 'Perfil', 'Foto de Perfil');
  addPhoto(talent.coverUrl, 'Perfil', 'Foto de Perfil');
  addPhoto(talent.avatar, 'Perfil', 'Avatar');

  if (Array.isArray(talent.photos)) {
    talent.photos.forEach((item, idx) => {
      if (typeof item === 'string') {
        addPhoto(item, 'Galeria', 'Foto da Galeria');
      } else if (item && typeof item === 'object') {
        const typeStr = String(item.type || item.resourceType || '').toLowerCase();
        if (typeStr.includes('video')) return;
        addPhoto(
          extractSafeUrl(item),
          'Galeria',
          item.title || item.name || item.label || `Foto da Galeria ${idx + 1}`
        );
      }
    });
  }

  if (Array.isArray(talent.gallery)) {
    talent.gallery.forEach((item, idx) => {
      if (typeof item === 'string') {
        addPhoto(item, 'Galeria', 'Foto da Galeria');
      } else if (item && typeof item === 'object') {
        const typeStr = String(item.type || item.resourceType || '').toLowerCase();
        if (typeStr.includes('video')) return;
        addPhoto(
          extractSafeUrl(item),
          'Galeria',
          item.title || item.name || item.label || `Foto da Galeria ${idx + 1}`
        );
      }
    });
  }

  if (Array.isArray(talent.galleryMedia)) {
    talent.galleryMedia.forEach((m) => {
      if (!m || typeof m !== 'object') return;
      const cat = String(m.category || '').toLowerCase();
      const typeStr = String(m.type || m.resourceType || '').toLowerCase();
      const url = extractSafeUrl(m);
      if (!url || typeStr.includes('video') || cat.includes('composite')) return;
      const isRegistroPola =
        cat.includes('polaroid') ||
        cat.includes('snap') ||
        String(m.id || '').startsWith('pola-') ||
        rawRegistroUrls.has(url);
      if (isRegistroPola && !explicitFotosUrls.has(url)) return;
      addPhoto(url, 'Galeria', m.name || 'Galeria');
    });
  }

  if (Array.isArray(talent.galleryUrls)) {
    talent.galleryUrls.forEach((rawUrl) => {
      const url = extractSafeUrl(rawUrl);
      if (!url) return;
      if (rawRegistroUrls.has(url) && !explicitFotosUrls.has(url)) return;
      addPhoto(url, 'Galeria', 'Foto da Galeria');
    });
  }

  if (Array.isArray(talent.overview?.book)) {
    talent.overview.book.forEach((b) => {
      const url = extractSafeUrl(b);
      if (!url) return;
      if (rawRegistroUrls.has(url) && !explicitFotosUrls.has(url)) return;
      addPhoto(url, 'Book', (typeof b === 'object' && b?.title) || 'Book');
    });
  }

  return photos;
}

/**
 * Groups a talent's non-trashed portfolio photos into their resolved folders.
 * Supports both live talent documents and `_snapshotFallback` objects.
 */
export function collectTalentPhotoFolders(talent, globalAlbums = []) {
  const baseFolders = resolvePhotoFolders(talent?.photoFolders, globalAlbums);
  const validFolderIds = new Set(baseFolders.map((f) => f.id));
  const folderMap =
    talent?.photoFolderMap && typeof talent.photoFolderMap === 'object'
      ? talent.photoFolderMap
      : {};

  const rawPhotos = collectTalentPhotos(talent);

  if (rawPhotos.length === 0 && talent?._snapshotFallback) {
    const snap = talent._snapshotFallback;
    const snapModels = Array.isArray(snap?.mediaByType?.MODELS)
      ? snap.mediaByType.MODELS
      : Array.isArray(snap?.mediaItems)
      ? snap.mediaItems.filter(
          (item) =>
            item &&
            (!item.type || String(item.type).trim().toUpperCase() === 'MODELS')
        )
      : [];

    const folderMapById = new Map();
    const fallbackFolders = [];
    const photosByFolder = {};
    const allPhotos = [];

    snapModels.forEach((item, idx) => {
      const url = extractSafeUrl(item);
      if (!url) return;
      const folderId = String(item.folderId || 'portfolio').trim() || 'portfolio';
      const folderName =
        String(item.folderName || '').trim() ||
        (folderId === 'unselected' ? 'Não selecionadas' : 'Portfolio');

      if (!folderMapById.has(folderId)) {
        const folderEntry = {
          id: folderId,
          name: folderName,
          isDefault: folderId === 'portfolio' || folderId === 'unselected',
          photos: [],
        };
        folderMapById.set(folderId, folderEntry);
        fallbackFolders.push(folderEntry);
        photosByFolder[folderId] = folderEntry.photos;
      }

      const enriched = {
        id: item.id || `snap-${idx}-${url.slice(-12)}`,
        url,
        tag: folderName,
        label: item.label || item.name || folderName,
        name: item.name || item.label || folderName,
        folderId,
        folderName,
      };
      folderMapById.get(folderId).photos.push(enriched);
      allPhotos.push(enriched);
    });

    return {
      folders: fallbackFolders,
      photosByFolder,
      allPhotos,
    };
  }

  const legacyBookUrlSet = new Set();
  if (Array.isArray(talent?.overview?.book)) {
    talent.overview.book.forEach((entry) => {
      const clean = extractSafeUrl(entry);
      if (clean) legacyBookUrlSet.add(clean);
    });
  }
  rawPhotos.forEach((p) => {
    if (p?.tag === 'Book' && p?.url) legacyBookUrlSet.add(p.url);
  });

  const folderNameById = new Map(baseFolders.map((f) => [f.id, f.name]));
  const photosByFolder = {};
  baseFolders.forEach((f) => {
    photosByFolder[f.id] = [];
  });

  const allPhotos = [];
  rawPhotos.forEach((photo) => {
    const targetId = resolveTalentPhotoFolderId(
      photo,
      folderMap,
      validFolderIds,
      legacyBookUrlSet
    );
    const folderName = folderNameById.get(targetId) || 'Portfolio';
    const enriched = {
      ...photo,
      folderId: targetId,
      folderName,
    };
    if (!photosByFolder[targetId]) {
      photosByFolder[targetId] = [];
    }
    photosByFolder[targetId].push(enriched);
    allPhotos.push(enriched);
  });

  const folders = baseFolders.map((f) => ({
    ...f,
    photos: photosByFolder[f.id] || [],
  }));

  return {
    folders,
    photosByFolder,
    allPhotos,
  };
}

function removeUrlsFromList(list, targetUrlSet) {
  if (!Array.isArray(list)) return list;
  return list.filter((item) => {
    const candidate = extractSafeUrl(item);
    return !candidate || !targetUrlSet.has(candidate);
  });
}

function buildDeletedPhotoPayload(talent, targetUrlOrList, nextFolderMap) {
  const targetUrls = Array.isArray(targetUrlOrList)
    ? targetUrlOrList.map(extractSafeUrl).filter(Boolean)
    : [extractSafeUrl(targetUrlOrList)].filter(Boolean);
  const targetSet = new Set(targetUrls);

  const payload = {
    photoFolderMap: nextFolderMap,
    deletedPhotoUrls: Array.from(
      new Set([
        ...(Array.isArray(talent?.deletedPhotoUrls) ? talent.deletedPhotoUrls : []),
        ...targetUrls,
      ])
    ),
  };

  if (typeof talent?.photoUrl === 'string' && targetSet.has(talent.photoUrl.trim())) {
    payload.photoUrl = '';
  }
  if (typeof talent?.avatar === 'string' && targetSet.has(talent.avatar.trim())) {
    payload.avatar = '';
  }
  if (typeof talent?.coverUrl === 'string' && targetSet.has(talent.coverUrl.trim())) {
    payload.coverUrl = '';
  }
  if (
    typeof talent?.compositeImageUrl === 'string' &&
    targetSet.has(talent.compositeImageUrl.trim())
  ) {
    payload.compositeImageUrl = '';
  }

  ['galleryUrls', 'galleryMedia', 'photos', 'gallery'].forEach((key) => {
    if (Array.isArray(talent?.[key])) {
      payload[key] = removeUrlsFromList(talent[key], targetSet);
    }
  });

  if (
    talent?.overview &&
    typeof talent.overview === 'object' &&
    Array.isArray(talent.overview.book)
  ) {
    const filteredBook = removeUrlsFromList(talent.overview.book, targetSet);
    if (filteredBook.length !== talent.overview.book.length) {
      payload.overview = {
        ...talent.overview,
        book: filteredBook,
      };
    }
  }

  return payload;
}

export default function TalentPhotosManager({
  talent,
  photos,
  onOpenLightbox,
  onSentToCuratedPolas,
}) {
  const { gridSize, setGridSize, gridClass, isCompact } = useMediaGridSize();
  const moveSubmenu = useHoverSubmenu(200);
  const { albumOptions } = useTalentSettings();

  const [folders, setFolders] = useState(() =>
    resolvePhotoFolders(talent?.photoFolders, albumOptions)
  );
  const [folderMap, setFolderMap] = useState(() =>
    talent?.photoFolderMap && typeof talent.photoFolderMap === 'object'
      ? { ...talent.photoFolderMap }
      : {}
  );
  const [locallyDeletedUrls, setLocallyDeletedUrls] = useState(() => new Set());
  const [locallyUploadedPhotos, setLocallyUploadedPhotos] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const [activeFolderId, setActiveFolderId] = useState(() => {
    const initialFolders = resolvePhotoFolders(talent?.photoFolders, albumOptions);
    const initialValidIds = new Set(initialFolders.map((f) => f.id));
    const map = talent?.photoFolderMap || {};
    const hasPortfolio = photos.some(
      (p) =>
        resolveTalentPhotoFolderId(p, map, initialValidIds) === 'portfolio'
    );
    return hasPortfolio ? 'portfolio' : 'unselected';
  });
  const [selectedUrls, setSelectedUrls] = useState([]);
  const [toast, setToast] = useState(null);

  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingFolderId, setRenamingFolderId] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  const [contextMenu, setContextMenu] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const menuRef = useRef(null);
  const createInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const prevTalentIdRef = useRef(talent?.id);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  // Clear selection when switching folders
  useEffect(() => {
    setSelectedUrls([]);
  }, [activeFolderId]);

  // Sync from Firestore talent document updates
  useEffect(() => {
    setFolders(resolvePhotoFolders(talent?.photoFolders, albumOptions));
    setFolderMap(
      talent?.photoFolderMap && typeof talent.photoFolderMap === 'object'
        ? { ...talent.photoFolderMap }
        : {}
    );

    if (prevTalentIdRef.current !== talent?.id) {
      prevTalentIdRef.current = talent?.id;
      setLocallyDeletedUrls(new Set());
      setLocallyUploadedPhotos([]);
      setSelectedUrls([]);
      setToast(null);
      setUploadProgress(null);
      setUploadError(null);
      setCreatingFolder(false);
      setNewFolderName('');
      setRenamingFolderId(null);
      setContextMenu(null);
      moveSubmenu.reset();
      setConfirmModal(null);
      setErrorMsg(null);
      const nextFolders = resolvePhotoFolders(talent?.photoFolders, albumOptions);
      const nextValidIds = new Set(nextFolders.map((f) => f.id));
      const map = talent?.photoFolderMap || {};
      const hasPortfolio = photos.some(
        (p) =>
          resolveTalentPhotoFolderId(p, map, nextValidIds) === 'portfolio'
      );
      setActiveFolderId(hasPortfolio ? 'portfolio' : 'unselected');
    }
  }, [talent?.id, talent?.photoFolders, talent?.photoFolderMap, photos, albumOptions]);

  useEffect(() => {
    const deletedInDoc = new Set(
      Array.isArray(talent?.deletedPhotoUrls)
        ? talent.deletedPhotoUrls.map(extractSafeUrl).filter(Boolean)
        : []
    );
    setLocallyDeletedUrls((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Set();
      prev.forEach((url) => {
        if (deletedInDoc.has(url)) {
          next.add(url);
        } else {
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [talent?.deletedPhotoUrls]);

  // Focus inline folder input on open
  useEffect(() => {
    if (creatingFolder && createInputRef.current) {
      createInputRef.current.focus();
    }
  }, [creatingFolder]);

  // Capture Escape when overlays/inputs inside Fotos tab are active so Drawer doesn't close
  useEffect(() => {
    const hasOverlay =
      Boolean(contextMenu) ||
      Boolean(confirmModal) ||
      Boolean(renamingFolderId) ||
      creatingFolder;
    if (!hasOverlay) return undefined;

    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      event.preventDefault();
      if (confirmModal) {
        setConfirmModal(null);
      } else if (contextMenu) {
        setContextMenu(null);
        moveSubmenu.reset();
      } else if (renamingFolderId) {
        setRenamingFolderId(null);
      } else if (creatingFolder) {
        setCreatingFolder(false);
        setNewFolderName('');
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [contextMenu, confirmModal, renamingFolderId, creatingFolder]);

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

  const validFolderIds = useMemo(
    () => new Set(folders.map((f) => f.id)),
    [folders]
  );

  const visiblePhotos = useMemo(() => {
    const baseUrls = new Set(photos.map((p) => p.url));
    const merged = [
      ...photos,
      ...locallyUploadedPhotos.filter((p) => !baseUrls.has(p.url)),
    ];
    return merged.filter((p) => !locallyDeletedUrls.has(p.url));
  }, [photos, locallyUploadedPhotos, locallyDeletedUrls]);

  const legacyBookUrlSet = useMemo(() => {
    const set = new Set();
    if (Array.isArray(talent?.overview?.book)) {
      talent.overview.book.forEach((entry) => {
        const clean = extractSafeUrl(entry);
        if (clean) set.add(clean);
      });
    }
    visiblePhotos.forEach((p) => {
      if (p?.tag === 'Book' && p?.url) set.add(p.url);
    });
    return set;
  }, [talent?.overview?.book, visiblePhotos]);

  // Map every photo to a valid folder ('portfolio' for legacy Book items, 'unselected' fallback)
  const photosByFolder = useMemo(() => {
    const grouped = {};
    folders.forEach((f) => {
      grouped[f.id] = [];
    });
    visiblePhotos.forEach((photo) => {
      const targetId = resolveTalentPhotoFolderId(
        photo,
        folderMap,
        validFolderIds,
        legacyBookUrlSet
      );
      grouped[targetId].push(photo);
    });
    return grouped;
  }, [folders, visiblePhotos, folderMap, validFolderIds, legacyBookUrlSet]);

  const resolvedActiveFolder = useMemo(
    () => folders.find((f) => f.id === activeFolderId) || folders[0],
    [folders, activeFolderId]
  );

  const activePhotos = photosByFolder[resolvedActiveFolder?.id] || [];
  const selectedUrlSet = useMemo(() => new Set(selectedUrls), [selectedUrls]);
  const allActiveSelected =
    activePhotos.length > 0 &&
    activePhotos.every((photo) => selectedUrlSet.has(photo.url));

  useEffect(() => {
    const activeSet = new Set(activePhotos.map((p) => p.url));
    setSelectedUrls((prev) => prev.filter((u) => activeSet.has(u)));
  }, [activePhotos]);

  const toggleSelectPhotoUrl = (url) => {
    setSelectedUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  const handleToggleSelectAllActive = () => {
    if (allActiveSelected) {
      setSelectedUrls([]);
    } else {
      setSelectedUrls(activePhotos.map((p) => p.url));
    }
  };

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    const trimmed = stripEmojis(newFolderName).trim();
    if (!trimmed || !talent?.id) return;

    const duplicate = folders.some(
      (f) => f.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setErrorMsg('Já existe uma pasta com esse nome.');
      return;
    }

    const newFolder = {
      id: `folder_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      isDefault: false,
    };
    const nextFolders = [...folders, newFolder];

    setErrorMsg(null);
    setFolders(nextFolders);
    setActiveFolderId(newFolder.id);
    setCreatingFolder(false);
    setNewFolderName('');
    setSaving(true);
    try {
      await updateTalent(talent.id, { photoFolders: nextFolders });
    } catch (err) {
      console.error('Erro ao criar pasta:', err);
      setErrorMsg('Não foi possível salvar a nova pasta.');
      setFolders(folders);
    } finally {
      setSaving(false);
    }
  };

  const handleCommitRename = async (folderId) => {
    const trimmed = stripEmojis(renameValue).trim();
    setRenamingFolderId(null);
    if (!trimmed || !talent?.id) return;

    const target = folders.find((f) => f.id === folderId);
    if (!target || target.isDefault || target.name === trimmed) return;

    const nextFolders = folders.map((f) =>
      f.id === folderId ? { ...f, name: trimmed } : f
    );
    setErrorMsg(null);
    setFolders(nextFolders);
    setSaving(true);
    try {
      await updateTalent(talent.id, { photoFolders: nextFolders });
    } catch (err) {
      console.error('Erro ao renomear pasta:', err);
      setErrorMsg('Não foi possível renomear a pasta.');
      setFolders(folders);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteFolder = async (folder) => {
    if (!folder || folder.isDefault || !talent?.id) return;

    const nextFolders = folders.filter((f) => f.id !== folder.id);
    const nextMap = { ...folderMap };
    Object.keys(nextMap).forEach((url) => {
      if (nextMap[url] === folder.id) {
        nextMap[url] = 'unselected';
      }
    });

    setConfirmModal(null);
    setErrorMsg(null);
    setFolders(nextFolders);
    setFolderMap(nextMap);
    if (activeFolderId === folder.id) {
      setActiveFolderId('unselected');
    }
    setSaving(true);
    try {
      await updateTalent(talent.id, {
        photoFolders: nextFolders,
        photoFolderMap: nextMap,
      });
    } catch (err) {
      console.error('Erro ao excluir pasta:', err);
      setErrorMsg('Não foi possível excluir a pasta.');
      setFolders(folders);
      setFolderMap(folderMap);
    } finally {
      setSaving(false);
    }
  };

  const handleMovePhotosToTarget = async (urls, targetId) => {
    if (!talent?.id || !Array.isArray(urls) || urls.length === 0 || !targetId) {
      return;
    }

    setContextMenu(null);
    moveSubmenu.reset();
    setErrorMsg(null);

    if (targetId === '__curated_polas__') {
      const nowIso = new Date().toISOString();
      const existingCurated = Array.isArray(talent.curatedPolas)
        ? [...talent.curatedPolas]
        : [];
      const existingUrls = new Set(
        existingCurated.map((e) => extractSafeUrl(e)).filter(Boolean)
      );
      const newlyAdded = [];
      urls.forEach((rawUrl) => {
        const cleanUrl = extractSafeUrl(rawUrl);
        if (cleanUrl && !existingUrls.has(cleanUrl)) {
          existingUrls.add(cleanUrl);
          newlyAdded.push({
            url: cleanUrl,
            source: 'upload',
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
          details: `Enviou ${urls.length} ${
            urls.length === 1 ? 'foto' : 'fotos'
          } para Polas (Estúdio)`,
        });
        if (newlyAdded.length > 0) {
          onSentToCuratedPolas?.(newlyAdded);
        }
        setSelectedUrls([]);
        setToast(
          `${urls.length} ${
            urls.length === 1 ? 'foto enviada' : 'fotos enviadas'
          } para Polas (Estúdio).`
        );
      } catch (err) {
        console.error('Erro ao enviar fotos para Polas (Estúdio):', err);
        setErrorMsg('Não foi possível enviar para Polas (Estúdio).');
      } finally {
        setSaving(false);
      }
      return;
    }

    const targetFolder = folders.find((f) => f.id === targetId);
    const nextMap = { ...folderMap };
    urls.forEach((u) => {
      nextMap[u] = targetId;
    });

    const previousMap = folderMap;
    setFolderMap(nextMap);
    setSaving(true);
    try {
      await updateTalent(talent.id, { photoFolderMap: nextMap });
      await logActivity({
        action: 'media_updated',
        talentId: talent.id,
        talentName: talent.stageName || talent.fullName || 'Talento',
        talentCode: talent.code || '',
        talentPhoto: talent.photoUrl || talent.coverUrl || null,
        details: `Moveu ${urls.length} ${
          urls.length === 1 ? 'foto' : 'fotos'
        } para ${targetFolder?.name || 'pasta'}`,
      });
      setSelectedUrls([]);
      setToast(
        `${urls.length} ${
          urls.length === 1 ? 'foto movida' : 'fotos movidas'
        } para ${targetFolder?.name || 'a pasta'}.`
      );
    } catch (err) {
      console.error('Erro ao mover fotos:', err);
      setErrorMsg('Não foi possível mover as fotos para a pasta selecionada.');
      setFolderMap(previousMap);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeletePhotos = async (urlsToDelete) => {
    const cleanList = (Array.isArray(urlsToDelete) ? urlsToDelete : [])
      .map(extractSafeUrl)
      .filter(Boolean);
    if (cleanList.length === 0 || !talent?.id) return;

    const nextMap = { ...folderMap };
    cleanList.forEach((u) => delete nextMap[u]);
    const previousMap = folderMap;

    setConfirmModal(null);
    setContextMenu(null);
    moveSubmenu.reset();
    setErrorMsg(null);
    setFolderMap(nextMap);
    setSelectedUrls([]);
    setLocallyDeletedUrls((prev) => {
      const next = new Set(prev);
      cleanList.forEach((u) => next.add(u));
      return next;
    });

    const payload = buildDeletedPhotoPayload(talent, cleanList, nextMap);
    const galleryMediaList = Array.isArray(talent?.galleryMedia)
      ? talent.galleryMedia
      : [];
    const trashItemsPayload = cleanList.map((url) => {
      const photoMeta = visiblePhotos.find((p) => p.url === url);
      const galleryMediaEntry =
        galleryMediaList.find((m) => extractSafeUrl(m) === url) || null;
      return {
        url,
        originalItem: {
          url,
          folderId: previousMap[url] || 'unselected',
          tag: photoMeta?.tag || 'Galeria',
          label: photoMeta?.label || 'Foto da Galeria',
          wasProfilePhoto:
            typeof talent?.photoUrl === 'string' &&
            talent.photoUrl.trim() === url,
          galleryMediaEntry,
        },
      };
    });

    setSaving(true);
    try {
      await moveMediaToTrash({
        talent,
        items: trashItemsPayload,
        originalSection: 'portfolio',
      });
      await updateTalent(talent.id, payload);
      setToast(
        cleanList.length === 1
          ? 'Imagem movida para a Lixeira (mantida por 30 dias).'
          : `${cleanList.length} imagens movidas para a Lixeira (mantidas por 30 dias).`
      );
    } catch (err) {
      console.error('Erro ao mover foto(s) para a Lixeira:', err);
      setErrorMsg('Não foi possível mover as fotos selecionadas para a Lixeira.');
      setFolderMap(previousMap);
      setLocallyDeletedUrls((prev) => {
        const next = new Set(prev);
        cleanList.forEach((u) => next.delete(u));
        return next;
      });
    } finally {
      setSaving(false);
    }
  };

  const handleFilesSelected = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length || !talent?.id || uploadProgress) return;

    const targetFolderId = resolvedActiveFolder?.id || 'unselected';
    setUploadError(null);

    const uploadedItems = [];
    const failedItems = [];

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        setUploadProgress({ current: i + 1, total: files.length });
        try {
          const publicUrl = await uploadMediaToR2(file, 'talents');
          if (publicUrl) {
            uploadedItems.push({ url: publicUrl.trim(), name: file.name });
          }
        } catch (err) {
          console.error(`Erro no upload de ${file.name}:`, err);
          failedItems.push({
            name: file.name,
            message: err?.message || 'Falha no envio do arquivo.',
          });
        }
      }

      if (uploadedItems.length > 0) {
        const existingPhotos = Array.isArray(talent.photos) ? [...talent.photos] : [];
        const existingUrls = new Set(
          existingPhotos
            .map((item) =>
              typeof item === 'string' ? item.trim() : String(item?.url || '').trim()
            )
            .filter(Boolean)
        );

        const nextPhotos = [...existingPhotos];
        locallyUploadedPhotos.forEach((item) => {
          if (
            item?.url &&
            !locallyDeletedUrls.has(item.url) &&
            !existingUrls.has(item.url)
          ) {
            existingUrls.add(item.url);
            nextPhotos.push(item.url);
          }
        });
        const nextFolderMap = { ...folderMap };
        const newLocalEntries = [];

        uploadedItems.forEach((item, idx) => {
          if (!existingUrls.has(item.url)) {
            existingUrls.add(item.url);
            nextPhotos.push(item.url);
          }
          nextFolderMap[item.url] = targetFolderId;
          newLocalEntries.push({
            id: `Upload-${Date.now()}-${idx}-${item.url.slice(-10)}`,
            url: item.url,
            tag: 'Galeria',
            label: item.name || 'Foto da Galeria',
          });
        });

        try {
          await updateTalent(talent.id, {
            photos: nextPhotos,
            photoFolderMap: nextFolderMap,
          });
          await logActivity({
            action: 'media_updated',
            talentId: talent.id,
            talentName: talent.stageName || talent.fullName || 'Talento',
            talentCode: talent.code || '',
            talentPhoto: talent.photoUrl || talent.coverUrl || null,
            details: `Adicionou ${uploadedItems.length} ${
              uploadedItems.length === 1 ? 'foto' : 'fotos'
            } em ${resolvedActiveFolder?.name || 'Galeria'}`,
          });
          setFolderMap(nextFolderMap);
          setLocallyUploadedPhotos((prev) => [...prev, ...newLocalEntries]);
        } catch (err) {
          console.error('Erro ao salvar fotos no Firestore:', err);
          setUploadError(
            'As imagens foram enviadas ao armazenamento, mas não foi possível salvar na ficha do talento.'
          );
        }
      }

      if (failedItems.length > 0) {
        const firstReason = failedItems[0].message;
        if (uploadedItems.length > 0) {
          setUploadError(
            `${uploadedItems.length} ${
              uploadedItems.length === 1 ? 'foto enviada' : 'fotos enviadas'
            }, mas ${failedItems.length} ${
              failedItems.length === 1 ? 'falhou' : 'falharam'
            }: ${firstReason}`
          );
        } else {
          setUploadError(
            `Não foi possível enviar ${
              failedItems.length === 1
                ? `"${failedItems[0].name}"`
                : `${failedItems.length} fotos`
            }: ${firstReason}`
          );
        }
      }
    } finally {
      setUploadProgress(null);
    }
  };

  const openPhotoContextMenu = (clientX, clientY, photo, currentFolderId) => {
    const menuWidth = 216;
    const menuHeight = 112;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;

    const x = Math.min(Math.max(8, clientX), vw - menuWidth - 8);
    const y = Math.min(Math.max(8, clientY), vh - menuHeight - 8);
    const openSubmenuLeft = x + menuWidth + 190 > vw;

    setContextMenu({
      x,
      y,
      photo,
      currentFolderId,
      openSubmenuLeft,
    });
    moveSubmenu.reset();
  };

  const moveTargetFolders = contextMenu
    ? folders.filter((f) => f.id !== contextMenu.currentFolderId)
    : [];

  const bulkMoveDestinations = useMemo(() => {
    const folderOptions = folders
      .filter((f) => f.id !== resolvedActiveFolder?.id)
      .map((f) => ({ id: f.id, label: f.name }));
    return [
      ...folderOptions,
      { id: '__curated_polas__', label: 'Polas (Estúdio)' },
    ];
  }, [folders, resolvedActiveFolder?.id]);

  return (
    <div className="space-y-5">
      {/* Top Pastas Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-widest text-[#71717A]">
              Pastas
            </h3>
            {saving && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#A1A1AA]">
                <Loader2 className="w-3 h-3 animate-spin" />
                Salvando...
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setCreatingFolder((prev) => !prev);
              setErrorMsg(null);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#141417] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            Nova pasta
          </button>
        </div>

        {/* Inline New Folder Input */}
        {creatingFolder && (
          <form
            onSubmit={handleCreateFolder}
            className="flex items-center gap-2 bg-[#09090B] border border-[#27272A] rounded-xl p-2"
          >
            <Folder className="w-4 h-4 text-[#A1A1AA] ml-1.5 shrink-0" />
            <input
              ref={createInputRef}
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(stripEmojis(e.target.value))}
              placeholder="Nome da nova pasta (ex: Editorial Vogue)"
              maxLength={40}
              className="flex-1 bg-transparent text-base sm:text-xs text-[#F4F4F5] placeholder-[#52525B] focus:outline-none px-1 py-1"
            />
            <button
              type="submit"
              disabled={!newFolderName.trim()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAFAFA] hover:bg-[#E4E4E7] disabled:opacity-40 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Criar
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingFolder(false);
                setNewFolderName('');
              }}
              className="p-1.5 rounded-lg text-[#71717A] hover:text-[#F4F4F5] hover:bg-[#141417] transition-colors cursor-pointer"
              aria-label="Cancelar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </form>
        )}

        {errorMsg && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-red-300 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 3-Column Folder Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {folders.map((folder) => {
            const count = (photosByFolder[folder.id] || []).length;
            const isActive = resolvedActiveFolder?.id === folder.id;
            const isRenaming = renamingFolderId === folder.id;

            return (
              <div
                key={folder.id}
                onClick={() => {
                  if (!isRenaming) setActiveFolderId(folder.id);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isRenaming) {
                    e.preventDefault();
                    setActiveFolderId(folder.id);
                  }
                }}
                className={`group relative rounded-xl p-3 border transition-colors cursor-pointer select-none ${
                  isActive
                    ? 'bg-[#1C1C21] border-[#FAFAFA]/60'
                    : 'bg-[#141417] border-[#27272A] hover:border-zinc-500'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Folder
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'
                      }`}
                    />
                    {isRenaming ? (
                      <input
                        type="text"
                        value={renameValue}
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setRenameValue(stripEmojis(e.target.value))}
                        onBlur={() => handleCommitRename(folder.id)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCommitRename(folder.id);
                          } else if (e.key === 'Escape') {
                            setRenamingFolderId(null);
                          }
                        }}
                        className="w-full bg-[#09090B] border border-[#27272A] rounded px-1.5 py-0.5 text-xs text-[#F4F4F5] focus:outline-none focus:border-zinc-500"
                      />
                    ) : (
                      <span className="text-xs font-semibold text-[#F4F4F5] truncate">
                        {folder.name}
                      </span>
                    )}
                  </div>

                  {!folder.isDefault && !isRenaming && (
                    <div
                      className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingFolderId(folder.id);
                          setRenameValue(folder.name);
                        }}
                        title="Renomear pasta"
                        aria-label={`Renomear pasta ${folder.name}`}
                        className="p-1 rounded text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#27272A] transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmModal({ type: 'delete-folder', folder })
                        }
                        title="Excluir pasta"
                        aria-label={`Excluir pasta ${folder.name}`}
                        className="p-1 rounded text-[#A1A1AA] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] text-[#71717A]">
                  <span>
                    {count} {count === 1 ? 'foto' : 'fotos'}
                  </span>
                  {isActive && (
                    <span className="text-[10px] uppercase tracking-wider font-medium text-[#A1A1AA]">
                      Aberta
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Divider & Active Folder Header */}
      <div className="pt-2 border-t border-[#27272A] space-y-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFilesSelected}
          className="hidden"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h4 className="text-xs font-semibold text-[#F4F4F5] truncate">
              {resolvedActiveFolder?.name}
            </h4>
            <span className="text-xs text-[#71717A] tabular-nums">
              • {activePhotos.length}{' '}
              {activePhotos.length === 1 ? 'foto' : 'fotos'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activePhotos.length > 0 && (
              <button
                type="button"
                onClick={handleToggleSelectAllActive}
                className="px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
              >
                {allActiveSelected ? 'Desmarcar' : 'Selecionar todas'}
              </button>
            )}
            <MediaGridSizeToggle gridSize={gridSize} onChange={setGridSize} />
            <button
              type="button"
              disabled={Boolean(uploadProgress)}
              onClick={() => fileInputRef.current?.click()}
              className="bg-[#FAFAFA] text-[#09090B] hover:bg-zinc-200 disabled:opacity-60 disabled:cursor-not-allowed text-xs font-medium px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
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
                  <span>+ Enviar fotos</span>
                </>
              )}
            </button>
          </div>
        </div>

        {toast && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#141417] border border-[#27272A] text-xs text-[#F4F4F5]">
            <span className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{toast}</span>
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

        <MediaBulkActionBar
          selectedCount={selectedUrls.length}
          destinations={bulkMoveDestinations}
          actionLabel="Mover"
          disabled={saving}
          onClearSelection={() => setSelectedUrls([])}
          onBulkMove={(targetId) =>
            handleMovePhotosToTarget(selectedUrls, targetId)
          }
          onBulkDelete={() =>
            setConfirmModal({
              type: 'delete-photos-bulk',
              urls: [...selectedUrls],
            })
          }
        />

        {uploadError && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
            <span>{uploadError}</span>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              className="text-red-300 hover:text-white cursor-pointer shrink-0"
              aria-label="Fechar aviso de erro"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active Folder Photo Grid */}
        {activePhotos.length > 0 ? (
          <div className={`grid ${gridClass}`}>
            {activePhotos.map((photo, idx) => {
              const isSelected = selectedUrlSet.has(photo.url);
              return (
                <div
                  key={photo.id}
                  data-media-selected={isSelected ? 'true' : undefined}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    openPhotoContextMenu(
                      e.clientX,
                      e.clientY,
                      photo,
                      resolvedActiveFolder.id
                    );
                  }}
                  className={`group relative aspect-[3/4] bg-[#09090B] border rounded-xl overflow-hidden transition-all ${
                    isSelected
                      ? 'border-[#FAFAFA] ring-2 ring-[#FAFAFA]'
                      : 'border-[#27272A] hover:border-zinc-500'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenLightbox(activePhotos, idx)}
                    className="w-full h-full block text-left cursor-pointer"
                  >
                    <SmartImage
                      src={photo.url}
                      alt={photo.label}
                      className="w-full h-full object-cover object-top group-hover:scale-[1.02]"
                    />
                  </button>

                  <button
                    type="button"
                    data-card-checkbox={isSelected ? 'checked' : 'unchecked'}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelectPhotoUrl(photo.url);
                    }}
                    aria-label={
                      isSelected
                        ? `Desmarcar ${photo.label}`
                        : `Selecionar ${photo.label}`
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
                    {photo.tag}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      openPhotoContextMenu(
                        rect.right - 200,
                        rect.bottom + 6,
                        photo,
                        resolvedActiveFolder.id
                      );
                    }}
                    title="Opções da foto"
                    aria-label="Opções da foto"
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
          <div className="bg-[#141417] border border-[#27272A] rounded-xl p-8 text-center space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#71717A]">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-xs mx-auto">
              <p className="text-xs font-semibold text-[#F4F4F5]">
                Nenhuma foto em {resolvedActiveFolder?.name}
              </p>
              <p className="text-[11px] text-[#71717A] leading-relaxed">
                {visiblePhotos.length > 0
                  ? 'Use o clique direito ou o botão ⋯ em qualquer foto de outra pasta para enviá-la para cá, ou envie novas imagens abaixo.'
                  : 'Nenhuma fotografia de perfil, galeria ou pola cadastrada para este talento ainda.'}
              </p>
            </div>
            <div>
              <button
                type="button"
                disabled={Boolean(uploadProgress)}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#1C1C21] hover:border-zinc-500 disabled:opacity-60 disabled:cursor-not-allowed text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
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
                    <Upload className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    <span>Enviar fotos para esta pasta</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Fixed Monochrome Context Menu */}
      {contextMenu && (
        <div
          ref={menuRef}
          style={{ top: `${contextMenu.y}px`, left: `${contextMenu.x}px` }}
          className="fixed z-[65] bg-[#141417] border border-[#27272A] rounded-xl shadow-2xl py-1.5 min-w-[208px] text-xs"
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
                  {moveTargetFolders.map((targetFolder) => (
                    <button
                      key={targetFolder.id}
                      type="button"
                      onClick={() =>
                        handleMovePhotosToTarget(
                          [contextMenu.photo.url],
                          targetFolder.id
                        )
                      }
                      className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors cursor-pointer"
                    >
                      <Folder className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
                      <span className="truncate">{targetFolder.name}</span>
                    </button>
                  ))}

                  <div className="my-1 border-t border-[#27272A]" />

                  <button
                    type="button"
                    onClick={() =>
                      handleMovePhotosToTarget(
                        [contextMenu.photo.url],
                        '__curated_polas__'
                      )
                    }
                    className="w-full px-3 py-2 flex items-center gap-2 text-left text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
                    <span className="truncate">Polas (Estúdio)</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="my-1 border-t border-[#27272A]" />

          <button
            type="button"
            onClick={() => {
              const targetPhoto = contextMenu.photo;
              setContextMenu(null);
              moveSubmenu.reset();
              setConfirmModal({ type: 'delete-photo', photo: targetPhoto });
            }}
            className="w-full px-3 py-2 flex items-center gap-2 text-left text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Excluir
          </button>
        </div>
      )}

      {/* Confirmation Modal (Delete Photo / Bulk Delete / Delete Custom Folder) */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmModal(null)}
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
                  {confirmModal.type === 'delete-folder'
                    ? `Excluir pasta "${confirmModal.folder.name}"?`
                    : confirmModal.type === 'delete-photos-bulk'
                    ? `Excluir ${confirmModal.urls.length} ${
                        confirmModal.urls.length === 1
                          ? 'foto selecionada'
                          : 'fotos selecionadas'
                      }?`
                    : 'Excluir esta foto do talento?'}
                </h4>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  {confirmModal.type === 'delete-folder'
                    ? 'As fotos desta pasta não serão apagadas — elas serão movidas automaticamente para "Não selecionadas".'
                    : 'A imagem será movida para a Lixeira e permanecerá disponível para restauração por 30 dias.'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-3.5 py-2 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#1C1C21] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() =>
                  confirmModal.type === 'delete-folder'
                    ? handleConfirmDeleteFolder(confirmModal.folder)
                    : confirmModal.type === 'delete-photos-bulk'
                    ? handleConfirmDeletePhotos(confirmModal.urls)
                    : handleConfirmDeletePhotos([confirmModal.photo.url])
                }
                className="px-3.5 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-xs font-semibold text-white theme-dark-preserve transition-colors cursor-pointer"
              >
                {confirmModal.type === 'delete-folder'
                  ? 'Excluir pasta'
                  : confirmModal.type === 'delete-photos-bulk'
                  ? `Excluir (${confirmModal.urls.length})`
                  : 'Excluir foto'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
