import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { logActivity, resolveActorName } from './auditLogService';
import { deleteMediaFromR2 } from './storageService';
import { updateTalent } from './talentsService';

export const MEDIA_TRASH_COLLECTION = 'media_trash';
export const MEDIA_TRASH_RETENTION_DAYS = 30;
export const MEDIA_TRASH_RETENTION_MS =
  MEDIA_TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export const ORIGINAL_SECTION_META = {
  portfolio: { label: 'Portfolio' },
  polas: { label: 'Polas' },
  composites: { label: 'Composite' },
  profile: { label: 'Perfil' },
};

const purgingTrashIds = new Set();

export function extractSafeUrl(item) {
  if (typeof item === 'string') return item.trim();
  if (!item || typeof item !== 'object') return '';
  const candidate = item.url || item.src || item.imageUrl || item.compositeUrl;
  return typeof candidate === 'string' ? candidate.trim() : '';
}

export function deriveStorageKeyFromUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (
    !trimmed ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:') ||
    trimmed.toLowerCase().includes('cloudinary.com')
  ) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    const key = decodeURIComponent(parsed.pathname || '').replace(/^\/+/, '');
    return key || null;
  } catch {
    return null;
  }
}

export function sanitizeForFirestore(value) {
  if (value === null || value === undefined) return null;
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (
    typeof File !== 'undefined' &&
    (value instanceof File || value instanceof Blob)
  ) {
    return null;
  }
  if (typeof value === 'function') {
    return null;
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeForFirestore(item))
      .filter((item) => item !== undefined);
  }
  if (typeof value === 'object') {
    const out = {};
    Object.keys(value).forEach((key) => {
      const raw = value[key];
      if (
        raw === undefined ||
        typeof raw === 'function' ||
        (typeof File !== 'undefined' &&
          (raw instanceof File || raw instanceof Blob))
      ) {
        return;
      }
      out[key] = sanitizeForFirestore(raw);
    });
    return out;
  }
  return null;
}

function formatDisplayName(talent) {
  const raw = String(
    talent?.stageName ||
      talent?.fullName ||
      talent?.personal?.stageName ||
      talent?.personal?.fullName ||
      'Talento'
  ).trim();
  if (!raw) return 'Talento';
  return raw
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function resolveDeletedByName() {
  const currentUser = auth.currentUser;
  if (currentUser?.displayName && currentUser.displayName.trim()) {
    return currentUser.displayName.trim();
  }
  if (currentUser?.email && currentUser.email.trim()) {
    return currentUser.email.trim();
  }
  return resolveActorName();
}

export function getRemainingTrashDays(expiresAt) {
  if (!expiresAt) return 0;
  const targetMs = new Date(expiresAt).getTime();
  if (!Number.isFinite(targetMs)) return 0;
  const remainingMs = targetMs - Date.now();
  if (remainingMs <= 0) return 0;
  return Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
}

export function normalizeTrashDoc(docSnap) {
  const data = typeof docSnap.data === 'function' ? docSnap.data() : docSnap;
  const id = docSnap.id || data.id || '';
  const url = extractSafeUrl(data.url || data.originalItem);
  return {
    id,
    talentId: String(data.talentId || ''),
    talentName: String(data.talentName || 'Talento'),
    talentCode: String(data.talentCode || ''),
    talentPhoto:
      typeof data.talentPhoto === 'string' && data.talentPhoto.trim()
        ? data.talentPhoto.trim()
        : null,
    url,
    storageKey:
      typeof data.storageKey === 'string' && data.storageKey.trim()
        ? data.storageKey.trim()
        : deriveStorageKeyFromUrl(url),
    originalSection: ORIGINAL_SECTION_META[data.originalSection]
      ? data.originalSection
      : 'portfolio',
    originalItem:
      data.originalItem && typeof data.originalItem === 'object'
        ? data.originalItem
        : { url },
    deletedAt: data.deletedAt || new Date().toISOString(),
    expiresAt:
      data.expiresAt ||
      new Date(Date.now() + MEDIA_TRASH_RETENTION_MS).toISOString(),
    deletedBy: String(data.deletedBy || 'Usuário'),
    deletedByUid: data.deletedByUid || null,
  };
}

export function subscribeToMediaTrash(onData, onError) {
  if (!auth.currentUser) {
    onData?.([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, MEDIA_TRASH_COLLECTION),
    (snapshot) => {
      const items = snapshot.docs
        .map(normalizeTrashDoc)
        .sort((a, b) => {
          const msA = Date.parse(a.deletedAt || '') || 0;
          const msB = Date.parse(b.deletedAt || '') || 0;
          return msB - msA;
        });
      onData?.(items);
    },
    (err) => {
      console.error('Erro ao assinar media_trash:', err);
      onError?.(err);
    }
  );
}

/**
 * Move one or more talent media items into the 30-day Firestore Trash (`media_trash`).
 * IMPORTANT: Never deletes the underlying Cloudflare R2 file.
 */
export async function moveMediaToTrash({
  talent,
  items,
  originalSection = 'portfolio',
} = {}) {
  if (!talent?.id) {
    throw new Error('Talento inválido para mover mídia para a Lixeira.');
  }

  const rawList = Array.isArray(items) ? items : [items];
  const validSection = ORIGINAL_SECTION_META[originalSection]
    ? originalSection
    : 'portfolio';

  const seenUrls = new Set();
  const normalizedEntries = [];

  rawList.forEach((entry) => {
    const url = extractSafeUrl(entry);
    if (!url || url.startsWith('blob:') || url.startsWith('data:')) return;
    if (seenUrls.has(url)) return;
    seenUrls.add(url);

    const isObj = entry && typeof entry === 'object';
    const rawOriginal = isObj && entry.originalItem ? entry.originalItem : entry;
    const originalItemObj =
      rawOriginal && typeof rawOriginal === 'object'
        ? { ...rawOriginal, url }
        : { url };

    const storageKey =
      (isObj && (entry.storageKey || entry.key)) ||
      originalItemObj.storageKey ||
      originalItemObj.key ||
      deriveStorageKeyFromUrl(url) ||
      null;

    normalizedEntries.push({
      url,
      storageKey,
      originalItem: sanitizeForFirestore(originalItemObj),
    });
  });

  if (normalizedEntries.length === 0) {
    return { movedCount: 0, createdIds: [], items: [] };
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const expiresIso = new Date(nowMs + MEDIA_TRASH_RETENTION_MS).toISOString();
  const talentName = formatDisplayName(talent);
  const talentCode = String(talent.code || '');
  const talentPhoto =
    typeof (talent.photoUrl || talent.coverUrl) === 'string' &&
    (talent.photoUrl || talent.coverUrl).trim()
      ? (talent.photoUrl || talent.coverUrl).trim()
      : null;
  const deletedBy = resolveDeletedByName();
  const deletedByUid = auth.currentUser?.uid || null;

  const createdIds = [];
  const createdDocs = [];
  const CHUNK_SIZE = 450;

  for (let i = 0; i < normalizedEntries.length; i += CHUNK_SIZE) {
    const chunk = normalizedEntries.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);

    chunk.forEach((entry) => {
      const ref = doc(collection(db, MEDIA_TRASH_COLLECTION));
      const payload = {
        talentId: String(talent.id),
        talentName,
        talentCode,
        talentPhoto,
        url: entry.url,
        storageKey: entry.storageKey,
        originalSection: validSection,
        originalItem: entry.originalItem,
        deletedAt: nowIso,
        expiresAt: expiresIso,
        deletedBy,
        deletedByUid,
      };
      batch.set(ref, payload);
      createdIds.push(ref.id);
      createdDocs.push({ id: ref.id, ...payload });
    });

    await batch.commit();
  }

  const sectionLabel = ORIGINAL_SECTION_META[validSection]?.label || 'Galeria';
  try {
    await logActivity({
      action: 'media_trashed',
      talentId: String(talent.id),
      talentName,
      talentCode,
      talentPhoto,
      details: `Moveu ${normalizedEntries.length} ${
        normalizedEntries.length === 1 ? 'imagem' : 'imagens'
      } (${sectionLabel}) para a Lixeira`,
    });
  } catch {
    // Logging must never break media trash operations
  }

  return {
    movedCount: normalizedEntries.length,
    createdIds,
    items: createdDocs,
  };
}

function listContainsUrl(list, targetUrl) {
  if (!Array.isArray(list)) return false;
  return list.some((entry) => extractSafeUrl(entry) === targetUrl);
}

/**
 * Restores one or more `media_trash` items back to their original talent album/slot
 * without duplicating URLs, removes the restored `media_trash` docs, and logs activity.
 */
export async function restoreMediaFromTrash(
  trashItems,
  { overwriteProfile = false } = {}
) {
  const list = (Array.isArray(trashItems) ? trashItems : [trashItems]).filter(
    (item) => item && item.id && item.url
  );
  if (list.length === 0) {
    return {
      restoredCount: 0,
      restoredIds: [],
      missingTalents: [],
      skippedProfileOverwrite: [],
    };
  }

  const byTalentId = new Map();
  list.forEach((item) => {
    const key = String(item.talentId || '');
    if (!byTalentId.has(key)) byTalentId.set(key, []);
    byTalentId.get(key).push(item);
  });

  const restoredIds = [];
  const missingTalents = [];
  const skippedProfileOverwrite = [];

  for (const [talentId, itemsForTalent] of byTalentId.entries()) {
    if (!talentId) {
      missingTalents.push({
        talentId: '',
        talentName: itemsForTalent[0]?.talentName || 'Talento',
        count: itemsForTalent.length,
      });
      continue;
    }

    const talentRef = doc(db, 'talents', talentId);
    const snap = await getDoc(talentRef);

    if (!snap.exists()) {
      missingTalents.push({
        talentId,
        talentName: itemsForTalent[0]?.talentName || 'Talento',
        count: itemsForTalent.length,
      });
      continue;
    }

    const talentData = snap.data() || {};
    const nowIso = new Date().toISOString();

    const nextDeletedPhotoUrls = Array.isArray(talentData.deletedPhotoUrls)
      ? [...talentData.deletedPhotoUrls]
      : [];
    const nextPhotos = Array.isArray(talentData.photos)
      ? [...talentData.photos]
      : [];
    const nextFolderMap =
      talentData.photoFolderMap && typeof talentData.photoFolderMap === 'object'
        ? { ...talentData.photoFolderMap }
        : {};
    const validFolderIds = new Set([
      'portfolio',
      'unselected',
      ...(Array.isArray(talentData.photoFolders)
        ? talentData.photoFolders.map((f) => f?.id).filter(Boolean)
        : []),
    ]);

    const nextGalleryMedia = Array.isArray(talentData.galleryMedia)
      ? [...talentData.galleryMedia]
      : [];
    const nextGalleryUrls = Array.isArray(talentData.galleryUrls)
      ? [...talentData.galleryUrls]
      : [];
    const nextOverview =
      talentData.overview && typeof talentData.overview === 'object'
        ? { ...talentData.overview }
        : {};
    const nextOverviewBook = Array.isArray(nextOverview.book)
      ? [...nextOverview.book]
      : null;
    const nextOverviewCompo = Array.isArray(nextOverview.compo)
      ? [...nextOverview.compo]
      : [];

    const nextCuratedPolas = Array.isArray(talentData.curatedPolas)
      ? [...talentData.curatedPolas]
      : [];
    const nextPolaHistory = Array.isArray(talentData.polaHistory)
      ? talentData.polaHistory.map((e) => ({
          ...e,
          slots: e?.slots ? { ...e.slots } : undefined,
          urls: Array.isArray(e?.urls) ? [...e.urls] : undefined,
          polas: Array.isArray(e?.polas) ? [...e.polas] : undefined,
        }))
      : [];
    const nextPolas = Array.isArray(talentData.polas)
      ? [...talentData.polas]
      : [];

    const nextComposites = Array.isArray(talentData.composites)
      ? [...talentData.composites]
      : [];

    let nextPhotoUrl = talentData.photoUrl || '';
    let nextCoverUrl = talentData.coverUrl || '';
    let nextAvatar = talentData.avatar || '';
    let nextCompositeUrl = talentData.compositeUrl || '';
    let nextCompositeImageUrl = talentData.compositeImageUrl || '';

    const updatePayload = {};
    const restoredForThisTalent = [];

    itemsForTalent.forEach((trashItem) => {
      const cleanUrl = extractSafeUrl(trashItem.url);
      if (!cleanUrl) return;
      const orig =
        trashItem.originalItem && typeof trashItem.originalItem === 'object'
          ? trashItem.originalItem
          : {};

      const removeFromDeletedList = () => {
        const idx = nextDeletedPhotoUrls.findIndex(
          (u) => extractSafeUrl(u) === cleanUrl
        );
        if (idx !== -1) {
          nextDeletedPhotoUrls.splice(idx, 1);
          updatePayload.deletedPhotoUrls = [...nextDeletedPhotoUrls];
        }
      };

      if (trashItem.originalSection === 'portfolio') {
        removeFromDeletedList();

        if (!listContainsUrl(nextPhotos, cleanUrl)) {
          nextPhotos.push(cleanUrl);
        }
        updatePayload.photos = nextPhotos;

        const resolvedOrigFolder =
          orig.folderId === 'book' && !validFolderIds.has('book')
            ? 'portfolio'
            : orig.folderId;
        const targetFolderId =
          resolvedOrigFolder && validFolderIds.has(resolvedOrigFolder)
            ? resolvedOrigFolder
            : 'portfolio';
        nextFolderMap[cleanUrl] = targetFolderId;
        updatePayload.photoFolderMap = nextFolderMap;

        if (!listContainsUrl(nextGalleryMedia, cleanUrl)) {
          const restoredEntry =
            orig.galleryMediaEntry && typeof orig.galleryMediaEntry === 'object'
              ? { ...orig.galleryMediaEntry, url: cleanUrl }
              : {
                  id:
                    orig.id ||
                    `restored-${Date.now()}-${Math.random()
                      .toString(36)
                      .slice(2, 6)}`,
                  name: orig.label || orig.name || 'Foto restaurada',
                  category: 'Book',
                  sizeKB: orig.sizeKB || 0,
                  mimeType: orig.mimeType || 'image/jpeg',
                  url: cleanUrl,
                };
          nextGalleryMedia.push(restoredEntry);
          updatePayload.galleryMedia = nextGalleryMedia;
        }

        if (!listContainsUrl(nextGalleryUrls, cleanUrl)) {
          nextGalleryUrls.push(cleanUrl);
          updatePayload.galleryUrls = nextGalleryUrls;
        }

        if (nextOverviewBook && !listContainsUrl(nextOverviewBook, cleanUrl)) {
          nextOverviewBook.push({
            id: orig.id || `book-${Date.now()}`,
            title: orig.label || orig.name || 'Book / Portfolio',
            subtitle: 'Book / Portfolio',
            url: cleanUrl,
          });
          nextOverview.book = nextOverviewBook;
          updatePayload.overview = nextOverview;
        }

        if (orig.wasProfilePhoto && !nextPhotoUrl) {
          nextPhotoUrl = cleanUrl;
          nextCoverUrl = cleanUrl;
          nextAvatar = cleanUrl;
          updatePayload.photoUrl = cleanUrl;
          updatePayload.coverUrl = cleanUrl;
          updatePayload.avatar = cleanUrl;
        }

        restoredForThisTalent.push(trashItem);
      } else if (trashItem.originalSection === 'polas') {
        if (orig.fromTab === 'registro') {
          let attachedToHistory = false;
          if (orig.entryId) {
            const targetHistory = nextPolaHistory.find(
              (h) => h?.id === orig.entryId
            );
            if (targetHistory) {
              if (orig.slotKey) {
                targetHistory.slots = targetHistory.slots || {};
                targetHistory.slots[orig.slotKey] = cleanUrl;
                attachedToHistory = true;
              } else {
                targetHistory.urls = Array.isArray(targetHistory.urls)
                  ? targetHistory.urls
                  : [];
                if (!listContainsUrl(targetHistory.urls, cleanUrl)) {
                  targetHistory.urls.push(cleanUrl);
                }
                attachedToHistory = true;
              }
            }
          }

          if (!attachedToHistory) {
            const newHistoryEntry = {
              id:
                orig.entryId ||
                `restored-pola-${Date.now()}-${Math.random()
                  .toString(36)
                  .slice(2, 6)}`,
              date: orig.date || trashItem.deletedAt || nowIso,
              notes: orig.notes || '',
              ...(orig.slotKey
                ? { slots: { [orig.slotKey]: cleanUrl } }
                : { urls: [cleanUrl] }),
            };
            nextPolaHistory.unshift(newHistoryEntry);
          }
          updatePayload.polaHistory = nextPolaHistory;

          if (!listContainsUrl(nextPolas, cleanUrl)) {
            nextPolas.push(cleanUrl);
            updatePayload.polas = nextPolas;
          }
        } else {
          if (!listContainsUrl(nextCuratedPolas, cleanUrl)) {
            nextCuratedPolas.push({
              url: cleanUrl,
              source: orig.source || 'upload',
              createdAt: orig.createdAt || nowIso,
            });
          }
          updatePayload.curatedPolas = nextCuratedPolas;

          if (
            orig.galleryMediaEntry &&
            !listContainsUrl(nextGalleryMedia, cleanUrl)
          ) {
            nextGalleryMedia.push({
              ...orig.galleryMediaEntry,
              url: cleanUrl,
            });
            updatePayload.galleryMedia = nextGalleryMedia;
          }
        }

        restoredForThisTalent.push(trashItem);
      } else if (trashItem.originalSection === 'composites') {
        const restoredName =
          orig.compositeName || orig.name || orig.title || 'Composite';
        const compoObj = {
          id:
            orig.id ||
            `compo-restored-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 6)}`,
          name: restoredName,
          title: restoredName,
          compositeName: restoredName,
          subtitle: orig.subtitle || 'Composite',
          url: cleanUrl,
          status: orig.status || 'Salvo',
          ...(typeof orig.frontUrl === 'string' && orig.frontUrl.trim()
            ? { frontUrl: orig.frontUrl.trim() }
            : {}),
          ...(typeof orig.backUrl === 'string' && orig.backUrl.trim()
            ? { backUrl: orig.backUrl.trim() }
            : {}),
          ...(orig.layoutId ? { layoutId: orig.layoutId } : {}),
          ...(orig.layoutLabel ? { layoutLabel: orig.layoutLabel } : {}),
          ...(orig.cardLanguage ? { cardLanguage: orig.cardLanguage } : {}),
          ...(orig.unitConfig ? { unitConfig: orig.unitConfig } : {}),
          ...(orig.createdAt ? { createdAt: orig.createdAt } : {}),
        };

        if (!listContainsUrl(nextComposites, cleanUrl)) {
          nextComposites.push(compoObj);
        }
        updatePayload.composites = nextComposites;

        if (!listContainsUrl(nextOverviewCompo, cleanUrl)) {
          nextOverviewCompo.push(compoObj);
        }
        nextOverview.compo = nextOverviewCompo;
        updatePayload.overview = nextOverview;

        if (!nextCompositeUrl) {
          nextCompositeUrl = cleanUrl;
          nextCompositeImageUrl = cleanUrl;
          updatePayload.compositeUrl = cleanUrl;
          updatePayload.compositeImageUrl = cleanUrl;
        }

        if (
          orig.galleryMediaEntry &&
          !listContainsUrl(nextGalleryMedia, cleanUrl)
        ) {
          nextGalleryMedia.push({
            ...orig.galleryMediaEntry,
            url: cleanUrl,
          });
          updatePayload.galleryMedia = nextGalleryMedia;
        }

        restoredForThisTalent.push(trashItem);
      } else if (trashItem.originalSection === 'profile') {
        if (nextPhotoUrl && nextPhotoUrl !== cleanUrl && !overwriteProfile) {
          skippedProfileOverwrite.push(trashItem);
          return;
        }
        removeFromDeletedList();
        nextPhotoUrl = cleanUrl;
        nextCoverUrl = cleanUrl;
        nextAvatar = cleanUrl;
        updatePayload.photoUrl = cleanUrl;
        updatePayload.coverUrl = cleanUrl;
        updatePayload.avatar = cleanUrl;
        restoredForThisTalent.push(trashItem);
      }
    });

    if (restoredForThisTalent.length === 0) {
      continue;
    }

    if (Object.keys(updatePayload).length > 0) {
      updatePayload.updatedAtIso = nowIso;
      await updateTalent(talentId, updatePayload);
    }

    const CHUNK_SIZE = 450;
    for (let i = 0; i < restoredForThisTalent.length; i += CHUNK_SIZE) {
      const chunk = restoredForThisTalent.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((item) => {
        batch.delete(doc(db, MEDIA_TRASH_COLLECTION, String(item.id)));
        restoredIds.push(item.id);
      });
      await batch.commit();
    }

    try {
      await logActivity({
        action: 'media_restored',
        talentId,
        talentName:
          talentData.stageName ||
          talentData.fullName ||
          restoredForThisTalent[0]?.talentName ||
          'Talento',
        talentCode:
          talentData.code || restoredForThisTalent[0]?.talentCode || '',
        talentPhoto:
          nextPhotoUrl ||
          talentData.photoUrl ||
          talentData.coverUrl ||
          restoredForThisTalent[0]?.talentPhoto ||
          null,
        details: `Restaurou ${restoredForThisTalent.length} ${
          restoredForThisTalent.length === 1 ? 'imagem' : 'imagens'
        } da Lixeira`,
      });
    } catch {
      // Logging must never break restore
    }
  }

  return {
    restoredCount: restoredIds.length,
    restoredIds,
    missingTalents,
    skippedProfileOverwrite,
  };
}

async function tryDeleteR2Objects(items) {
  const targets = [];
  items.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    if (typeof item.storageKey === 'string' && item.storageKey.trim()) {
      targets.push(item.storageKey.trim());
    }
    if (typeof item.url === 'string' && item.url.trim()) {
      targets.push(item.url.trim());
    }
    const orig = item.originalItem;
    if (orig && typeof orig === 'object') {
      [orig.url, orig.frontUrl, orig.backUrl].forEach((candidate) => {
        if (typeof candidate === 'string' && candidate.trim()) {
          targets.push(candidate.trim());
        }
      });
    }
  });

  return await deleteMediaFromR2(targets);
}

/**
 * Permanently deletes `media_trash` documents, invokes optional R2 cleanup,
 * and logs via `logActivity`.
 */
export async function permanentlyDeleteTrashMedia(
  trashItems,
  { isAutoPurge = false } = {}
) {
  const list = (Array.isArray(trashItems) ? trashItems : [trashItems]).filter(
    (item) => item && item.id
  );
  if (list.length === 0) {
    return { deletedCount: 0, r2Result: null };
  }

  const r2Result = await tryDeleteR2Objects(list);

  const CHUNK_SIZE = 450;
  for (let i = 0; i < list.length; i += CHUNK_SIZE) {
    const chunk = list.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((item) => {
      batch.delete(doc(db, MEDIA_TRASH_COLLECTION, String(item.id)));
    });
    await batch.commit();
  }

  const byTalent = new Map();
  list.forEach((item) => {
    const key = String(item.talentId || item.talentName || 'unknown');
    if (!byTalent.has(key)) byTalent.set(key, []);
    byTalent.get(key).push(item);
  });

  await Promise.allSettled(
    Array.from(byTalent.values()).map(async (group) => {
      const sample = group[0];
      try {
        await logActivity({
          action: 'media_deleted_permanently',
          talentId: sample.talentId || '',
          talentName: sample.talentName || 'Talento',
          talentCode: sample.talentCode || '',
          talentPhoto: sample.talentPhoto || null,
          details: isAutoPurge
            ? `Removeu automaticamente ${group.length} ${
                group.length === 1 ? 'imagem expirada' : 'imagens expiradas'
              } da Lixeira (30 dias)`
            : `Excluiu permanentemente ${group.length} ${
                group.length === 1 ? 'imagem' : 'imagens'
              } da Lixeira`,
        });
      } catch {
        // Logging must never break permanent deletion
      }
    })
  );

  return { deletedCount: list.length, r2Result };
}

/**
 * Automatically purges any `media_trash` items whose 30-day retention window has expired.
 */
export async function purgeExpiredTrashMedia(trashItems = []) {
  if (!Array.isArray(trashItems) || trashItems.length === 0) return;

  const nowMs = Date.now();
  const expired = trashItems.filter((item) => {
    if (!item?.id || !item?.expiresAt) return false;
    const id = String(item.id);
    if (purgingTrashIds.has(id)) return false;
    const expMs = new Date(item.expiresAt).getTime();
    return Number.isFinite(expMs) && expMs <= nowMs;
  });

  if (expired.length === 0) return;

  expired.forEach((item) => purgingTrashIds.add(String(item.id)));
  try {
    await permanentlyDeleteTrashMedia(expired, { isAutoPurge: true });
  } catch (err) {
    console.warn('[MediaTrash] Erro ao purgar mídias expiradas:', err);
  } finally {
    expired.forEach((item) => purgingTrashIds.delete(String(item.id)));
  }
}
