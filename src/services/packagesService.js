import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { logActivity, resolveActorName } from './auditLogService';
import { stripEmojis } from '../utils/fichaValidation';
import { verifyCurrentUserIsAdmin } from '../utils/roleUtils';
import { toBrazilianTitleCase } from '../utils/textFormatters';
import { resolveCompositeName } from '../utils/compositeNaming';
import {
  collectTalentPhotoFolders,
  collectTalentPhotos,
} from '../components/talents/TalentPhotosManager';
import {
  collectTalentPolaFolders,
  extractCuratedPolas,
} from '../components/talents/TalentCuratedPolasTab';

export const PACKAGE_TRASH_RETENTION_DAYS = 15;
export const PACKAGE_TRASH_RETENTION_MS =
  PACKAGE_TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;
const purgingPackageTokens = new Set();

export const PACKAGE_TYPE_ORDER = ['COMPO', 'MODELS', 'POLA'];

export const PACKAGE_LANGUAGE_OPTIONS = [
  { id: 'pt-BR', shortLabel: 'PT', label: 'Português (pt-BR)' },
  { id: 'en-US', shortLabel: 'EN', label: 'Inglês (en-US)' },
  { id: 'es-419', shortLabel: 'ES', label: 'Espanhol (es-419)' },
];

export const VALID_PACKAGE_LANGUAGES = ['pt-BR', 'en-US', 'es-419'];

export function normalizePackageLanguage(value, fallback = '') {
  const norm = String(value || '').trim().toLowerCase();
  if (norm === 'pt' || norm === 'pt-br') return 'pt-BR';
  if (norm === 'en' || norm === 'en-us') return 'en-US';
  if (norm === 'es' || norm === 'es-419' || norm === 'es-es') return 'es-419';
  return fallback;
}

export function getPackageLanguageMeta(value) {
  const normalized = normalizePackageLanguage(value, '');
  if (!normalized) return null;
  return PACKAGE_LANGUAGE_OPTIONS.find((opt) => opt.id === normalized) || null;
}

export const PACKAGE_TYPES = {
  COMPO: {
    id: 'COMPO',
    label: 'COMPO',
    title: 'COMPO',
    description: 'Pastas com os Composites de cada modelo',
    emptyWarning: 'não possui Composite cadastrado',
    mediaNounSingular: 'composite',
    mediaNounPlural: 'composites',
  },
  MODELS: {
    id: 'MODELS',
    label: 'MODELS',
    title: 'MODELS',
    description: 'Seleção de fotos ou pastas do portfólio de cada modelo',
    emptyWarning: 'não possui fotos de portfólio cadastradas',
    mediaNounSingular: 'foto',
    mediaNounPlural: 'fotos',
  },
  POLA: {
    id: 'POLA',
    label: 'POLA',
    title: 'POLA',
    description: 'Seleção de fotos ou pastas de Polas de cada modelo',
    emptyWarning: 'não possui Polas (Estúdio) cadastradas',
    mediaNounSingular: 'pola',
    mediaNounPlural: 'polas',
  },
};

export function normalizePackageTypes(input, fallback = ['MODELS']) {
  let raw = [];
  if (Array.isArray(input)) {
    raw = input;
  } else if (typeof input === 'string') {
    raw = [input];
  } else if (input && typeof input === 'object') {
    if (Array.isArray(input.packageTypes) && input.packageTypes.length > 0) {
      raw = input.packageTypes;
    } else if (Array.isArray(input.types) && input.types.length > 0) {
      raw = input.types;
    } else if (typeof input.packageType === 'string' && input.packageType) {
      raw = [input.packageType];
    } else if (typeof input.type === 'string' && input.type) {
      raw = [input.type];
    }
  }

  const validSet = new Set();
  raw.forEach((item) => {
    const key = String(item || '').trim().toUpperCase();
    if (PACKAGE_TYPES[key]) {
      validSet.add(key);
    }
  });

  if (validSet.size === 0) {
    return Array.isArray(fallback) ? [...fallback] : [];
  }

  return PACKAGE_TYPE_ORDER.filter((t) => validSet.has(t));
}

export function getPackageTypes(pkg) {
  return normalizePackageTypes(pkg, ['MODELS']);
}

export function formatPackageTypesLabel(pkgOrTypes, separator = ' + ') {
  return normalizePackageTypes(pkgOrTypes, ['MODELS'])
    .map((t) => PACKAGE_TYPES[t]?.label || t)
    .join(separator);
}

export function arePackageTypesEqual(a, b) {
  const normA = normalizePackageTypes(a, []);
  const normB = normalizePackageTypes(b, []);
  if (normA.length !== normB.length) return false;
  return normA.every((val, idx) => val === normB[idx]);
}

export function getTalentMediaByType(talentSnapshot, packageTypesOrPkg) {
  const types = Array.isArray(packageTypesOrPkg)
    ? normalizePackageTypes(packageTypesOrPkg, ['MODELS'])
    : getPackageTypes(packageTypesOrPkg);

  const result = {};
  types.forEach((t) => {
    result[t] = [];
  });

  if (!talentSnapshot || typeof talentSnapshot !== 'object') {
    return result;
  }

  const storedMap =
    talentSnapshot.mediaByType && typeof talentSnapshot.mediaByType === 'object'
      ? talentSnapshot.mediaByType
      : null;

  if (storedMap) {
    let hasAnyFromMap = false;
    types.forEach((t) => {
      if (Array.isArray(storedMap[t])) {
        result[t] = storedMap[t];
        hasAnyFromMap = true;
      }
    });
    if (hasAnyFromMap) {
      return result;
    }
  }

  const flatItems = Array.isArray(talentSnapshot.mediaItems)
    ? talentSnapshot.mediaItems
    : [];

  flatItems.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const itemType = String(item.type || '').trim().toUpperCase();
    if (result[itemType]) {
      result[itemType].push(item);
    } else if (types.length === 1) {
      result[types[0]].push(item);
    }
  });

  return result;
}

export const PACKAGE_STATUS_META = {
  awaiting_client: {
    label: 'Aguardando cliente',
    badgeClass: 'bg-zinc-800/70 text-zinc-300 border border-zinc-700',
  },
  client_responded: {
    label: 'Avaliado pelo cliente',
    badgeClass: 'bg-sky-500/15 text-sky-300 border border-sky-500/35',
  },
  reviewed: {
    label: 'Revisado',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/35',
  },
};

const URL_SAFE_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';

export function generateSecurePackageToken(byteLength = 18) {
  const bytes = new Uint8Array(byteLength);
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.getRandomValues === 'function'
  ) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }

  if (typeof btoa === 'function') {
    return btoa(binary)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
  }

  let fallback = '';
  for (let i = 0; i < bytes.length; i += 1) {
    fallback += URL_SAFE_ALPHABET[bytes[i] % URL_SAFE_ALPHABET.length];
  }
  return fallback;
}

export function buildPackagePublicUrl(token, origin) {
  const baseOrigin =
    origin || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${baseOrigin}/pacote/${encodeURIComponent(String(token || '').trim())}`;
}

export function buildPackageWhatsappUrl(pkg) {
  if (!pkg?.token) return 'https://wa.me/';
  const url = buildPackagePublicUrl(pkg.token);
  const typeLabel = formatPackageTypesLabel(pkg);
  const count = Array.isArray(pkg.talents) ? pkg.talents.length : 0;
  const greeting = pkg.clientName ? `Olá, ${pkg.clientName}!` : 'Olá!';
  const text = `${greeting} Preparamos o pacote de casting "${pkg.title || 'Casting'}" (${typeLabel} • ${count} ${count === 1 ? 'talento' : 'talentos'}) para sua avaliação.\n\nAcesse o link exclusivo abaixo para visualizar o material e selecionar os talentos:\n${url}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function toMillisSafe(tsOrDate) {
  if (!tsOrDate) return NaN;
  if (typeof tsOrDate.toMillis === 'function') {
    return tsOrDate.toMillis();
  }
  if (typeof tsOrDate.toDate === 'function') {
    return tsOrDate.toDate().getTime();
  }
  if (typeof tsOrDate.seconds === 'number') {
    return tsOrDate.seconds * 1000;
  }
  if (tsOrDate instanceof Date) {
    return tsOrDate.getTime();
  }
  if (typeof tsOrDate === 'number' || typeof tsOrDate === 'string') {
    return new Date(tsOrDate).getTime();
  }
  return NaN;
}

export function isPackageTrashExpired(pkg, nowMs = Date.now()) {
  if (!pkg || pkg.isDeleted !== true) return false;
  const expiresMs = toMillisSafe(pkg.trashExpiresAt);
  return Number.isFinite(expiresMs) && expiresMs <= nowMs;
}

export function getPackageTrashRemainingDays(pkg, nowMs = Date.now()) {
  if (!pkg || pkg.isDeleted !== true) return null;
  const expiresMs = toMillisSafe(pkg.trashExpiresAt);
  if (!Number.isFinite(expiresMs)) return null;
  const diffMs = expiresMs - nowMs;
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

export function splitPackagesByTrash(items = []) {
  const list = Array.isArray(items) ? items : [];
  return {
    active: list.filter((p) => p && p.isDeleted !== true),
    trashed: list.filter((p) => p && p.isDeleted === true),
  };
}

export function formatPackageDateTime(tsOrDate) {
  if (!tsOrDate) return '—';
  const ms = toMillisSafe(tsOrDate);
  if (!Number.isFinite(ms)) return '—';
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} às ${hh}:${min}`;
}

function cleanPublicField(val) {
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  if (!str || str === '—' || str === '-' || str === 'Não informado') return '';
  return str;
}

function extractCompositesForPackage(talent) {
  if (!talent || typeof talent !== 'object') return [];
  const seen = new Set();
  const list = [];

  const pushEntry = (entry, fallbackLabel = 'Composite') => {
    const isObj = entry && typeof entry === 'object';
    const rawUrl =
      typeof entry === 'string'
        ? entry
        : isObj
        ? entry.url || entry.imageUrl || entry.compositeUrl || entry.src
        : '';
    const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
    if (!url || seen.has(url)) return;
    seen.add(url);

    const resolvedLabel = resolveCompositeName(entry, fallbackLabel);
    const item = {
      url,
      label: resolvedLabel,
      name: resolvedLabel,
      title: resolvedLabel,
      compositeName: resolvedLabel,
      type: 'COMPO',
    };
    if (isObj && typeof entry.id === 'string' && entry.id.trim()) {
      item.id = entry.id.trim();
    }
    if (
      isObj &&
      (entry.cardLanguage === 'en' || entry.cardLanguage === 'pt')
    ) {
      item.cardLanguage = entry.cardLanguage;
    }
    if (isObj && typeof entry.frontUrl === 'string' && entry.frontUrl.trim()) {
      item.frontUrl = entry.frontUrl.trim();
    }
    if (isObj && typeof entry.backUrl === 'string' && entry.backUrl.trim()) {
      item.backUrl = entry.backUrl.trim();
    }
    list.push(item);
  };

  if (Array.isArray(talent.overview?.compo)) {
    talent.overview.compo.forEach((item) => pushEntry(item));
  }
  if (Array.isArray(talent.composites)) {
    talent.composites.forEach((item) => pushEntry(item));
  }
  if (Array.isArray(talent.galleryMedia)) {
    talent.galleryMedia.forEach((item) => {
      const cat = String(item?.category || '').toLowerCase();
      if (cat.includes('composite')) pushEntry(item);
    });
  }
  if (typeof talent.compositeUrl === 'string' && talent.compositeUrl.trim()) {
    pushEntry(talent.compositeUrl);
  }
  if (
    typeof talent.compositeImageUrl === 'string' &&
    talent.compositeImageUrl.trim()
  ) {
    pushEntry(talent.compositeImageUrl);
  }
  if (
    typeof talent.compositeData?.compositeImageUrl === 'string' &&
    talent.compositeData.compositeImageUrl.trim()
  ) {
    pushEntry(talent.compositeData.compositeImageUrl);
  }

  return list;
}

function normalizeSelectedModelsEntry(entry) {
  if (!entry) return null;
  if (Array.isArray(entry)) {
    const urls = Array.from(
      new Set(entry.map((u) => String(u || '').trim()).filter(Boolean))
    );
    return { urls, folderIds: [], folderNames: [] };
  }
  if (typeof entry === 'object') {
    const urls = Array.from(
      new Set(
        (Array.isArray(entry.urls) ? entry.urls : [])
          .map((u) => String(u || '').trim())
          .filter(Boolean)
      )
    );
    const folderIds = Array.from(
      new Set(
        (Array.isArray(entry.folderIds) ? entry.folderIds : [])
          .map((id) => String(id || '').trim())
          .filter(Boolean)
      )
    );
    const folderNames = Array.from(
      new Set(
        (Array.isArray(entry.folderNames) ? entry.folderNames : [])
          .map((n) => String(n || '').trim())
          .filter(Boolean)
      )
    );
    return { urls, folderIds, folderNames };
  }
  return null;
}

/**
 * Extracts strictly the media matching packageType ('COMPO' | 'MODELS' | 'POLA').
 */
export function extractTalentMediaForPackage(
  talent,
  packageType = 'MODELS',
  options = {}
) {
  if (!talent || typeof talent !== 'object') return [];

  if (packageType === 'COMPO') {
    return extractCompositesForPackage(talent);
  }

  if (packageType === 'POLA') {
    const { allPhotos } = collectTalentPolaFolders(talent);
    if (allPhotos.length > 0) {
      return allPhotos.map((item, idx) => ({
        url: item.url,
        label: item.label || `Pola Estúdio #${idx + 1}`,
        type: 'POLA',
        folderId: item.folderId || 'studio',
        folderName: item.folderName || 'Polas (Estúdio)',
      }));
    }
    const curated = extractCuratedPolas(talent);
    return curated.map((item, idx) => ({
      url: item.url,
      label: item.label || `Pola Estúdio #${idx + 1}`,
      type: 'POLA',
      folderId: item.source === 'registro' ? 'registro' : 'studio',
      folderName: item.source === 'registro' ? 'Registro' : 'Polas (Estúdio)',
    }));
  }

  // MODELS: non-trashed portfolio photos grouped with folder metadata (Fotos tab)
  const { allPhotos } = collectTalentPhotoFolders(
    talent,
    options?.globalAlbums || []
  );
  if (allPhotos.length > 0) {
    return allPhotos.map((item, idx) => ({
      url: item.url,
      label: item.name || item.label || item.folderName || `Foto #${idx + 1}`,
      type: 'MODELS',
      folderId: item.folderId || 'portfolio',
      folderName: item.folderName || 'Portfolio',
    }));
  }

  const portfolio = collectTalentPhotos(talent);
  return portfolio.map((item, idx) => ({
    url: item.url,
    label: item.name || item.folderName || `Foto #${idx + 1}`,
    type: 'MODELS',
    folderId: 'portfolio',
    folderName: 'Portfolio',
  }));
}

/**
 * Builds a ZERO-PII public talent snapshot for packages/{token}.
 * Never includes CPF, RG, phone, email, address, PIX, bank details, or private notes.
 */
export function buildTalentPackageSnapshot(
  talent,
  packageTypesOrType = ['MODELS'],
  options = {}
) {
  const info = talent?.overview?.info || {};
  const attrs = talent?.attributes || {};
  const meas = talent?.measurements || {};

  const types = normalizePackageTypes(packageTypesOrType, ['MODELS']);
  const mediaByType = {};
  const mediaItems = [];
  const talentIdKey = String(talent?.id || talent?.talentId || '');
  const selectedCompoMap =
    options?.selectedCompositeUrlsByTalent &&
    typeof options.selectedCompositeUrlsByTalent === 'object'
      ? options.selectedCompositeUrlsByTalent
      : null;
  const hasExplicitCompoSelection = Boolean(
    selectedCompoMap &&
      talentIdKey &&
      Object.prototype.hasOwnProperty.call(selectedCompoMap, talentIdKey)
  );
  const allowedCompoUrlSet = hasExplicitCompoSelection
    ? new Set(
        Array.isArray(selectedCompoMap[talentIdKey])
          ? selectedCompoMap[talentIdKey].map((u) => String(u || '').trim())
          : []
      )
    : null;

  const selectedModelsMap =
    options?.selectedModelsMediaByTalent &&
    typeof options.selectedModelsMediaByTalent === 'object'
      ? options.selectedModelsMediaByTalent
      : null;
  const hasExplicitModelsSelection = Boolean(
    selectedModelsMap &&
      talentIdKey &&
      Object.prototype.hasOwnProperty.call(selectedModelsMap, talentIdKey)
  );
  const normalizedModelsEntry = hasExplicitModelsSelection
    ? normalizeSelectedModelsEntry(selectedModelsMap[talentIdKey])
    : null;
  const allowedModelsUrlSet = normalizedModelsEntry
    ? new Set(normalizedModelsEntry.urls)
    : null;

  const selectedPolaMap =
    options?.selectedPolaMediaByTalent &&
    typeof options.selectedPolaMediaByTalent === 'object'
      ? options.selectedPolaMediaByTalent
      : null;
  const hasExplicitPolaSelection = Boolean(
    selectedPolaMap &&
      talentIdKey &&
      Object.prototype.hasOwnProperty.call(selectedPolaMap, talentIdKey)
  );
  const normalizedPolaEntry = hasExplicitPolaSelection
    ? normalizeSelectedModelsEntry(selectedPolaMap[talentIdKey])
    : null;
  const allowedPolaUrlSet = normalizedPolaEntry
    ? new Set(normalizedPolaEntry.urls)
    : null;

  let curatedModelsPhotoUrls = null;
  let curatedModelsFolders = null;
  let curatedPolaPhotoUrls = null;
  let curatedPolaFolders = null;

  types.forEach((pkgType) => {
    let items = extractTalentMediaForPackage(talent, pkgType, {
      globalAlbums: options?.globalAlbums || [],
    });
    if (pkgType === 'COMPO' && allowedCompoUrlSet !== null) {
      items = items.filter((item) => allowedCompoUrlSet.has(item.url));
    }
    if (pkgType === 'MODELS' && allowedModelsUrlSet !== null) {
      items = items.filter((item) => allowedModelsUrlSet.has(item.url));
      curatedModelsPhotoUrls = items.map((item) => item.url);
      const folderById = new Map();
      items.forEach((item) => {
        const fid = String(item.folderId || 'portfolio');
        const fname = String(item.folderName || 'Portfolio');
        if (!folderById.has(fid)) {
          folderById.set(fid, { id: fid, name: fname });
        }
      });
      curatedModelsFolders = Array.from(folderById.values());
    }
    if (pkgType === 'POLA' && allowedPolaUrlSet !== null) {
      items = items.filter((item) => allowedPolaUrlSet.has(item.url));
      curatedPolaPhotoUrls = items.map((item) => item.url);
      const folderById = new Map();
      items.forEach((item) => {
        const fid = String(item.folderId || 'studio');
        const fname = String(item.folderName || 'Polas (Estúdio)');
        if (!folderById.has(fid)) {
          folderById.set(fid, { id: fid, name: fname });
        }
      });
      curatedPolaFolders = Array.from(folderById.values());
    }
    mediaByType[pkgType] = items;
    mediaItems.push(...items);
  });

  const coverPhoto =
    cleanPublicField(talent?.photoUrl) ||
    cleanPublicField(talent?.coverUrl) ||
    mediaItems[0]?.url ||
    null;

  const alturaRaw =
    cleanPublicField(info.altura) ||
    cleanPublicField(meas.height) ||
    cleanPublicField(attrs.height);
  const bustoRaw = cleanPublicField(info.busto) || cleanPublicField(meas.bust);
  const cinturaRaw =
    cleanPublicField(info.cintura) || cleanPublicField(meas.waist);
  const quadrilRaw =
    cleanPublicField(info.quadril) || cleanPublicField(meas.hips);

  const ensureCm = (val) => {
    if (!val) return '';
    return /cm|m|ft|'|"/i.test(val) ? val : `${val} cm`;
  };

  const rawStageName =
    cleanPublicField(talent?.stageName) ||
    cleanPublicField(talent?.artisticName) ||
    cleanPublicField(talent?.fullName);

  return {
    talentId: String(talent?.id || ''),
    nomeArtistico: toBrazilianTitleCase(rawStageName) || 'Talent',
    codigo: cleanPublicField(talent?.code),
    coverPhoto,
    measurements: {
      genero:
        cleanPublicField(info.genero) ||
        cleanPublicField(talent?.personal?.gender) ||
        cleanPublicField(talent?.attributes?.gender) ||
        cleanPublicField(talent?.gender),
      altura: ensureCm(alturaRaw),
      busto: ensureCm(bustoRaw),
      cintura: ensureCm(cinturaRaw),
      quadril: ensureCm(quadrilRaw),
      manequim:
        cleanPublicField(talent?.manequim) ||
        cleanPublicField(talent?.dressSize) ||
        cleanPublicField(info.manequim) ||
        cleanPublicField(info.dressSize) ||
        cleanPublicField(meas.manequim) ||
        cleanPublicField(meas.mannequin) ||
        cleanPublicField(meas.dressSize) ||
        cleanPublicField(attrs.manequim) ||
        cleanPublicField(attrs.dressSize),
      sapato:
        cleanPublicField(info.sapato) ||
        cleanPublicField(meas.shoes) ||
        cleanPublicField(attrs.sapato),
      olhos:
        cleanPublicField(info.olhos) ||
        cleanPublicField(attrs.eyesLabel) ||
        cleanPublicField(meas.eyes),
      cabelo:
        cleanPublicField(info.cabelo) ||
        cleanPublicField(attrs.hairLabel) ||
        cleanPublicField(meas.hairColor),
      categoria:
        cleanPublicField(talent?.category) || cleanPublicField(info.categorias),
    },
    mediaItems,
    mediaByType,
    ...(curatedModelsPhotoUrls !== null
      ? {
          selectedModelsPhotoUrls: curatedModelsPhotoUrls,
          selectedModelsFolders: curatedModelsFolders || [],
        }
      : {}),
    ...(curatedPolaPhotoUrls !== null
      ? {
          selectedPolaPhotoUrls: curatedPolaPhotoUrls,
          selectedPolaFolders: curatedPolaFolders || [],
        }
      : {}),
  };
}

export async function createPackage({
  title,
  clientName,
  packageTypes,
  type = 'MODELS',
  language = '',
  talents = [],
  agencyUnit = 'ÉVORA MODELS',
  user = null,
  selectedCompositeUrlsByTalent = null,
  selectedModelsMediaByTalent = null,
  selectedPolaMediaByTalent = null,
  globalAlbums = [],
}) {
  const cleanTitle = stripEmojis(title).trim();
  const cleanClient = stripEmojis(clientName).trim();
  const validLanguage = normalizePackageLanguage(language, '');
  const validTypes = normalizePackageTypes(
    Array.isArray(packageTypes) ? packageTypes : [type],
    []
  );

  if (!validLanguage) {
    throw new Error(
      'Selecione o idioma do pacote (Português, Inglês ou Espanhol).'
    );
  }
  if (validTypes.length === 0) {
    throw new Error('Selecione pelo menos um tipo de pacote.');
  }
  if (!Array.isArray(talents) || talents.length === 0) {
    throw new Error('Selecione pelo menos um talento para criar o pacote.');
  }
  if (!cleanTitle) {
    throw new Error('Informe o nome do pacote.');
  }
  if (!cleanClient) {
    throw new Error('Informe o nome do cliente / marca.');
  }

  const token = generateSecurePackageToken(18);
  const nowTs = Timestamp.now();
  const actor = user || auth.currentUser;
  const createdBy = actor?.displayName || actor?.email || 'Booker';
  const createdByUid = actor?.uid || '';

  const snapshots = talents.map((t) =>
    buildTalentPackageSnapshot(t, validTypes, {
      selectedCompositeUrlsByTalent,
      selectedModelsMediaByTalent,
      selectedPolaMediaByTalent,
      globalAlbums,
    })
  );
  const typesLabel = formatPackageTypesLabel(validTypes);

  const pkgDoc = {
    token,
    title: cleanTitle,
    clientName: cleanClient,
    type: validTypes[0],
    packageTypes: validTypes,
    language: validLanguage,
    agencyUnit: stripEmojis(agencyUnit).trim() || 'ÉVORA MODELS',
    talents: snapshots,
    status: 'awaiting_client',
    dispatchStatus: 'link_gerado',
    sentAt: null,
    sentChannel: null,
    sentBy: null,
    sentByUid: null,
    clientSelection: null,
    needsBookerReview: false,
    isClosed: false,
    closedAt: null,
    isDeleted: false,
    createdAt: nowTs,
    updatedAt: nowTs,
    createdBy,
    createdByEmail: actor?.email || '',
    createdByUid,
  };

  await setDoc(doc(db, 'packages', token), pkgDoc);

  try {
    await logActivity({
      action: 'package_created',
      talentId: null,
      talentName: `${cleanClient} — ${cleanTitle}`,
      talentCode: typesLabel,
      talentPhoto: snapshots[0]?.coverPhoto || null,
      details: `Criou pacote ${typesLabel} para ${cleanClient} (${snapshots.length} ${snapshots.length === 1 ? 'talento' : 'talentos'})`,
      packageToken: token,
    });
  } catch {
    // Audit log failure must never block package creation
  }

  return {
    token,
    url: buildPackagePublicUrl(token),
    pkg: pkgDoc,
  };
}

export async function addTalentsToPackage(
  token,
  newTalents = [],
  userOrOptions = null
) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) throw new Error('Token do pacote inválido.');
  if (!Array.isArray(newTalents) || newTalents.length === 0) {
    throw new Error('Selecione pelo menos um talento.');
  }

  const ref = doc(db, 'packages', cleanToken);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error('Pacote não encontrado.');
  }

  const existing = snap.data() || {};
  if (existing.isDeleted === true) {
    throw new Error('Não é possível remover talentos de um pacote na lixeira.');
  }
  const existingTalents = Array.isArray(existing.talents)
    ? existing.talents
    : [];
  const existingIds = new Set(existingTalents.map((t) => String(t.talentId)));
  const pkgTypes = getPackageTypes(existing);

  const additions = [];
  let skippedCount = 0;

  const selectedCompositeUrlsByTalent =
    userOrOptions &&
    typeof userOrOptions === 'object' &&
    userOrOptions.selectedCompositeUrlsByTalent
      ? userOrOptions.selectedCompositeUrlsByTalent
      : null;
  const selectedModelsMediaByTalent =
    userOrOptions &&
    typeof userOrOptions === 'object' &&
    userOrOptions.selectedModelsMediaByTalent
      ? userOrOptions.selectedModelsMediaByTalent
      : null;
  const selectedPolaMediaByTalent =
    userOrOptions &&
    typeof userOrOptions === 'object' &&
    userOrOptions.selectedPolaMediaByTalent
      ? userOrOptions.selectedPolaMediaByTalent
      : null;
  const globalAlbums =
    userOrOptions &&
    typeof userOrOptions === 'object' &&
    Array.isArray(userOrOptions.globalAlbums)
      ? userOrOptions.globalAlbums
      : [];

  newTalents.forEach((talent) => {
    const tid = String(talent?.id || '');
    if (!tid || existingIds.has(tid)) {
      skippedCount += 1;
      return;
    }
    existingIds.add(tid);
    additions.push(
      buildTalentPackageSnapshot(talent, pkgTypes, {
        selectedCompositeUrlsByTalent,
        selectedModelsMediaByTalent,
        selectedPolaMediaByTalent,
        globalAlbums,
      })
    );
  });

  if (additions.length === 0) {
    return {
      addedCount: 0,
      skippedCount,
      totalCount: existingTalents.length,
    };
  }

  const nextTalents = [...existingTalents, ...additions];
  await updateDoc(ref, {
    talents: nextTalents,
    updatedAt: serverTimestamp(),
  });

  return {
    addedCount: additions.length,
    skippedCount,
    totalCount: nextTalents.length,
  };
}

export async function removeTalentFromPackage(token, talentId) {
  const cleanToken = String(token || '').trim();
  const targetId = String(talentId || '').trim();
  if (!cleanToken || !targetId) return;

  const ref = doc(db, 'packages', cleanToken);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const existing = snap.data() || {};
  if (existing.isDeleted === true) {
    throw new Error('Não é possível remover talentos de um pacote na lixeira.');
  }
  const existingTalents = Array.isArray(existing.talents)
    ? existing.talents
    : [];
  const nextTalents = existingTalents.filter(
    (t) => String(t.talentId) !== targetId
  );

  await updateDoc(ref, {
    talents: nextTalents,
    updatedAt: serverTimestamp(),
  });
}

export async function refreshPackageMedia(
  token,
  latestTalents = [],
  globalAlbums = []
) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return;

  const ref = doc(db, 'packages', cleanToken);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const existing = snap.data() || {};
  if (existing.isDeleted === true) return;
  const pkgTypes = getPackageTypes(existing);
  const byId = new Map(
    (Array.isArray(latestTalents) ? latestTalents : []).map((t) => [
      String(t.id),
      t,
    ])
  );

  const nextTalents = (
    Array.isArray(existing.talents) ? existing.talents : []
  ).map((item) => {
    const fresh = byId.get(String(item.talentId));
    if (!fresh) return item;
    const prevCompoUrls = (getTalentMediaByType(item, ['COMPO']).COMPO || [])
      .map((c) => c?.url)
      .filter(Boolean);
    const freshCompoUrls = new Set(
      extractTalentMediaForPackage(fresh, 'COMPO').map((c) => c.url)
    );
    const preservedCompoUrls = prevCompoUrls.filter((u) =>
      freshCompoUrls.has(u)
    );
    const selectedCompositeUrlsByTalent =
      preservedCompoUrls.length > 0 &&
      preservedCompoUrls.length < freshCompoUrls.size
        ? { [String(item.talentId)]: preservedCompoUrls }
        : null;

    const prevModelsUrls = Array.isArray(item.selectedModelsPhotoUrls)
      ? item.selectedModelsPhotoUrls.filter(Boolean)
      : (getTalentMediaByType(item, ['MODELS']).MODELS || [])
          .map((m) => m?.url)
          .filter(Boolean);
    const freshModelsUrls = new Set(
      extractTalentMediaForPackage(fresh, 'MODELS', { globalAlbums }).map(
        (m) => m.url
      )
    );
    const preservedModelsUrls = prevModelsUrls.filter((u) =>
      freshModelsUrls.has(u)
    );
    const hadExplicitModels =
      Array.isArray(item.selectedModelsPhotoUrls) ||
      (prevModelsUrls.length > 0 &&
        prevModelsUrls.length < freshModelsUrls.size);
    const selectedModelsMediaByTalent = hadExplicitModels
      ? { [String(item.talentId)]: { urls: preservedModelsUrls } }
      : null;

    const prevPolaUrls = Array.isArray(item.selectedPolaPhotoUrls)
      ? item.selectedPolaPhotoUrls.filter(Boolean)
      : (getTalentMediaByType(item, ['POLA']).POLA || [])
          .map((m) => m?.url)
          .filter(Boolean);
    const freshPolaUrls = new Set(
      extractTalentMediaForPackage(fresh, 'POLA').map((m) => m.url)
    );
    const preservedPolaUrls = prevPolaUrls.filter((u) => freshPolaUrls.has(u));
    const hadExplicitPola =
      Array.isArray(item.selectedPolaPhotoUrls) ||
      (prevPolaUrls.length > 0 && prevPolaUrls.length < freshPolaUrls.size);
    const selectedPolaMediaByTalent = hadExplicitPola
      ? { [String(item.talentId)]: { urls: preservedPolaUrls } }
      : null;

    return buildTalentPackageSnapshot(fresh, pkgTypes, {
      selectedCompositeUrlsByTalent,
      selectedModelsMediaByTalent,
      selectedPolaMediaByTalent,
      globalAlbums,
    });
  });

  await updateDoc(ref, {
    talents: nextTalents,
    updatedAt: serverTimestamp(),
  });
}

export async function updatePackage(token, updates = {}, user = null) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) throw new Error('Token do pacote inválido.');

  const ref = doc(db, 'packages', cleanToken);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error('Pacote não encontrado.');
  }

  const existing = snap.data() || {};
  if (existing.isDeleted === true) {
    throw new Error('Não é possível editar um pacote na lixeira.');
  }

  const cleanTitle = stripEmojis(updates.title ?? existing.title).trim();
  const cleanClient = stripEmojis(updates.clientName ?? existing.clientName).trim();
  if (!cleanTitle) {
    throw new Error('Informe o nome do pacote.');
  }
  if (!cleanClient) {
    throw new Error('Informe o nome do cliente / marca.');
  }

  const hasExplicitLanguage = updates.language !== undefined;
  const nextLanguage = hasExplicitLanguage
    ? normalizePackageLanguage(updates.language, '')
    : normalizePackageLanguage(existing.language, '');
  if (hasExplicitLanguage && !nextLanguage) {
    throw new Error(
      'Selecione o idioma do pacote (Português, Inglês ou Espanhol).'
    );
  }

  const existingTypes = getPackageTypes(existing);
  const hasExplicitTypes =
    Array.isArray(updates.packageTypes) || typeof updates.type === 'string';
  const nextTypes = hasExplicitTypes
    ? normalizePackageTypes(
        Array.isArray(updates.packageTypes)
          ? updates.packageTypes
          : [updates.type],
        []
      )
    : existingTypes;
  if (nextTypes.length === 0) {
    throw new Error('Selecione pelo menos um tipo de pacote.');
  }
  const typesChanged = !arePackageTypesEqual(existingTypes, nextTypes);

  const liveById = new Map(
    (Array.isArray(updates.liveTalents) ? updates.liveTalents : [])
      .filter((t) => t && t.id)
      .map((t) => [String(t.id), t])
  );

  const rawTalents = Array.isArray(updates.talents)
    ? updates.talents
    : Array.isArray(existing.talents)
    ? existing.talents
    : [];

  const seenIds = new Set();
  const nextTalents = [];

  rawTalents.forEach((item) => {
    const tid = String(item?.talentId || item?.id || '').trim();
    if (!tid || seenIds.has(tid)) return;
    seenIds.add(tid);

    const isSnapshot = Boolean(
      item?.talentId && Array.isArray(item?.mediaItems) && !item?.overview
    );

    const selectedCompositeUrlsByTalent =
      updates.selectedCompositeUrlsByTalent &&
      typeof updates.selectedCompositeUrlsByTalent === 'object'
        ? updates.selectedCompositeUrlsByTalent
        : null;
    const selectedModelsMediaByTalent =
      updates.selectedModelsMediaByTalent &&
      typeof updates.selectedModelsMediaByTalent === 'object'
        ? updates.selectedModelsMediaByTalent
        : null;
    const selectedPolaMediaByTalent =
      updates.selectedPolaMediaByTalent &&
      typeof updates.selectedPolaMediaByTalent === 'object'
        ? updates.selectedPolaMediaByTalent
        : null;
    const globalAlbums = Array.isArray(updates.globalAlbums)
      ? updates.globalAlbums
      : [];

    if (
      typesChanged ||
      updates.refreshMedia ||
      !isSnapshot ||
      (selectedCompositeUrlsByTalent &&
        Object.prototype.hasOwnProperty.call(
          selectedCompositeUrlsByTalent,
          tid
        )) ||
      (selectedModelsMediaByTalent &&
        Object.prototype.hasOwnProperty.call(
          selectedModelsMediaByTalent,
          tid
        )) ||
      (selectedPolaMediaByTalent &&
        Object.prototype.hasOwnProperty.call(selectedPolaMediaByTalent, tid))
    ) {
      const liveTalent =
        liveById.get(tid) || (!isSnapshot && item?.id ? item : null);
      if (liveTalent && !liveTalent._snapshotFallback) {
        nextTalents.push(
          buildTalentPackageSnapshot(liveTalent, nextTypes, {
            selectedCompositeUrlsByTalent,
            selectedModelsMediaByTalent,
            selectedPolaMediaByTalent,
            globalAlbums,
          })
        );
        return;
      }

      const fallbackSnap = item?._snapshotFallback || item;
      if (fallbackSnap && typeof fallbackSnap === 'object') {
        const preservedByType = getTalentMediaByType(fallbackSnap, nextTypes);
        if (
          selectedCompositeUrlsByTalent &&
          Object.prototype.hasOwnProperty.call(
            selectedCompositeUrlsByTalent,
            tid
          ) &&
          Array.isArray(preservedByType.COMPO)
        ) {
          const allowed = new Set(selectedCompositeUrlsByTalent[tid] || []);
          preservedByType.COMPO = preservedByType.COMPO.filter((c) =>
            allowed.has(c.url)
          );
        }
        let curatedModelsPhotoUrls = Array.isArray(
          fallbackSnap.selectedModelsPhotoUrls
        )
          ? fallbackSnap.selectedModelsPhotoUrls
          : null;
        let curatedModelsFolders = Array.isArray(
          fallbackSnap.selectedModelsFolders
        )
          ? fallbackSnap.selectedModelsFolders
          : null;
        if (
          selectedModelsMediaByTalent &&
          Object.prototype.hasOwnProperty.call(
            selectedModelsMediaByTalent,
            tid
          ) &&
          Array.isArray(preservedByType.MODELS)
        ) {
          const normalizedEntry = normalizeSelectedModelsEntry(
            selectedModelsMediaByTalent[tid]
          );
          const allowedModels = new Set(normalizedEntry?.urls || []);
          preservedByType.MODELS = preservedByType.MODELS.filter((m) =>
            allowedModels.has(m.url)
          );
          curatedModelsPhotoUrls = preservedByType.MODELS.map((m) => m.url);
          const folderMap = new Map();
          preservedByType.MODELS.forEach((m) => {
            const fid = String(m.folderId || 'portfolio');
            const fname = String(m.folderName || 'Portfolio');
            if (!folderMap.has(fid)) {
              folderMap.set(fid, { id: fid, name: fname });
            }
          });
          curatedModelsFolders = Array.from(folderMap.values());
        }
        let curatedPolaPhotoUrls = Array.isArray(
          fallbackSnap.selectedPolaPhotoUrls
        )
          ? fallbackSnap.selectedPolaPhotoUrls
          : null;
        let curatedPolaFolders = Array.isArray(
          fallbackSnap.selectedPolaFolders
        )
          ? fallbackSnap.selectedPolaFolders
          : null;
        if (
          selectedPolaMediaByTalent &&
          Object.prototype.hasOwnProperty.call(
            selectedPolaMediaByTalent,
            tid
          ) &&
          Array.isArray(preservedByType.POLA)
        ) {
          const normalizedPola = normalizeSelectedModelsEntry(
            selectedPolaMediaByTalent[tid]
          );
          const allowedPola = new Set(normalizedPola?.urls || []);
          preservedByType.POLA = preservedByType.POLA.filter((m) =>
            allowedPola.has(m.url)
          );
          curatedPolaPhotoUrls = preservedByType.POLA.map((m) => m.url);
          const folderMap = new Map();
          preservedByType.POLA.forEach((m) => {
            const fid = String(m.folderId || 'studio');
            const fname = String(m.folderName || 'Polas (Estúdio)');
            if (!folderMap.has(fid)) {
              folderMap.set(fid, { id: fid, name: fname });
            }
          });
          curatedPolaFolders = Array.from(folderMap.values());
        }
        const preservedFlat = nextTypes.flatMap(
          (t) => preservedByType[t] || []
        );
        nextTalents.push({
          ...fallbackSnap,
          talentId: String(fallbackSnap.talentId || tid),
          mediaByType: preservedByType,
          mediaItems: preservedFlat,
          ...(curatedModelsPhotoUrls !== null
            ? {
                selectedModelsPhotoUrls: curatedModelsPhotoUrls,
                selectedModelsFolders: curatedModelsFolders || [],
              }
            : {}),
          ...(curatedPolaPhotoUrls !== null
            ? {
                selectedPolaPhotoUrls: curatedPolaPhotoUrls,
                selectedPolaFolders: curatedPolaFolders || [],
              }
            : {}),
        });
      }
      return;
    }

    nextTalents.push(item);
  });

  if (nextTalents.length === 0) {
    throw new Error('Selecione pelo menos um talento para o pacote.');
  }

  const nextTypesLabel = formatPackageTypesLabel(nextTypes);

  const updatePayload = {
    title: cleanTitle,
    clientName: cleanClient,
    type: nextTypes[0],
    packageTypes: nextTypes,
    talents: nextTalents,
    updatedAt: serverTimestamp(),
  };
  if (hasExplicitLanguage) {
    updatePayload.language = nextLanguage;
  }

  await updateDoc(ref, updatePayload);

  try {
    const actor = user || auth.currentUser;
    const actorOverride =
      actor?.displayName?.trim() || actor?.email?.trim() || null;
    await logActivity({
      action: 'package_updated',
      talentId: '',
      talentName: `${cleanClient} — ${cleanTitle}`,
      talentCode: nextTypesLabel,
      talentPhoto: nextTalents[0]?.coverPhoto || null,
      details: `Editou o pacote "${cleanTitle}" (${cleanClient} • ${nextTypesLabel} • ${nextTalents.length} ${nextTalents.length === 1 ? 'talento' : 'talentos'})`,
      actorOverride,
      packageToken: cleanToken,
    });
  } catch {
    // Audit log failure must never block package update
  }

  return {
    token: cleanToken,
    title: cleanTitle,
    clientName: cleanClient,
    type: nextTypes[0],
    packageTypes: nextTypes,
    ...(nextLanguage ? { language: nextLanguage } : {}),
    talents: nextTalents,
  };
}

export async function setPackagesClosedStatus(
  tokensOrPkgs,
  isClosed,
  user = null
) {
  const rawList = Array.isArray(tokensOrPkgs) ? tokensOrPkgs : [tokensOrPkgs];
  const entries = [];
  const seen = new Set();

  rawList.forEach((item) => {
    const isObj = item && typeof item === 'object';
    const token = String(
      isObj ? item.token || item.id || '' : item || ''
    ).trim();
    if (!token || seen.has(token)) return;
    seen.add(token);
    entries.push({ token, pkg: isObj ? item : null });
  });

  const nextClosed = Boolean(isClosed);
  if (entries.length === 0) {
    return { updatedCount: 0, isClosed: nextClosed };
  }

  const batch = writeBatch(db);
  entries.forEach(({ token }) => {
    batch.update(doc(db, 'packages', token), {
      isClosed: nextClosed,
      closedAt: nextClosed ? serverTimestamp() : null,
      updatedAt: serverTimestamp(),
    });
  });

  await batch.commit();

  try {
    const actor = user || auth.currentUser;
    const actorOverride =
      actor?.displayName?.trim() || actor?.email?.trim() || null;
    const action = nextClosed ? 'package_closed' : 'package_reopened';

    if (entries.length === 1 && entries[0].pkg) {
      const single = entries[0].pkg;
      const title = single.title || 'Pacote';
      const clientName = single.clientName || 'Cliente';
      await logActivity({
        action,
        talentId: '',
        talentName: `${clientName} — ${title}`,
        talentCode: formatPackageTypesLabel(single),
        talentPhoto: single.talents?.[0]?.coverPhoto || null,
        details: nextClosed
          ? `Marcou o pacote "${title}" (${clientName}) como Fechado`
          : `Reabriu o pacote "${title}" (${clientName}) como Não fechado`,
        actorOverride,
        packageToken: entries[0].token,
      });
    } else {
      const count = entries.length;
      const label = count === 1 ? '1 pacote' : `${count} pacotes`;
      await logActivity({
        action,
        talentId: '',
        talentName: label,
        talentCode: '',
        talentPhoto: entries[0]?.pkg?.talents?.[0]?.coverPhoto || null,
        details: nextClosed
          ? `Marcou ${label} como Fechado`
          : `Reabriu ${label} como Não fechado`,
        actorOverride,
      });
    }
  } catch {
    // Audit log failure must never block closed status update
  }

  return {
    updatedCount: entries.length,
    isClosed: nextClosed,
  };
}

export async function movePackageToTrash(pkg, user = null) {
  const cleanToken = String(pkg?.token || pkg?.id || '').trim();
  if (!cleanToken) throw new Error('Token do pacote inválido.');

  const actor = user || auth.currentUser;
  const deletedBy =
    actor?.displayName?.trim() ||
    actor?.email?.trim() ||
    resolveActorName();
  const deletedByUid = actor?.uid || '';
  const trashExpiresAt = Timestamp.fromMillis(
    Date.now() + PACKAGE_TRASH_RETENTION_MS
  );

  await updateDoc(doc(db, 'packages', cleanToken), {
    isDeleted: true,
    deletedAt: serverTimestamp(),
    trashExpiresAt,
    deletedBy,
    deletedByUid,
    needsBookerReview: false,
    updatedAt: serverTimestamp(),
  });

  try {
    const title = pkg?.title || 'Pacote';
    const clientName = pkg?.clientName || 'Cliente';
    await logActivity({
      action: 'package_trashed',
      talentId: '',
      talentName: `${clientName} — ${title}`,
      talentCode: formatPackageTypesLabel(pkg),
      talentPhoto: pkg?.talents?.[0]?.coverPhoto || null,
      details: `Moveu o pacote "${title}" (${clientName}) para a lixeira (15 dias)`,
      actorOverride: deletedBy,
      packageToken: cleanToken,
    });
  } catch {
    // Audit log failure must never block moving package to trash
  }
}

export async function restorePackageFromTrash(pkg, user = null) {
  const cleanToken = String(pkg?.token || pkg?.id || '').trim();
  if (!cleanToken) throw new Error('Token do pacote inválido.');

  const restorePayload = {
    isDeleted: false,
    deletedAt: null,
    trashExpiresAt: null,
    deletedBy: null,
    deletedByUid: null,
    updatedAt: serverTimestamp(),
  };
  if (pkg?.status === 'client_responded') {
    restorePayload.needsBookerReview = true;
  }

  await updateDoc(doc(db, 'packages', cleanToken), restorePayload);

  try {
    const actor = user || auth.currentUser;
    const actorOverride =
      actor?.displayName?.trim() || actor?.email?.trim() || null;
    const title = pkg?.title || 'Pacote';
    const clientName = pkg?.clientName || 'Cliente';
    await logActivity({
      action: 'package_restored',
      talentId: '',
      talentName: `${clientName} — ${title}`,
      talentCode: formatPackageTypesLabel(pkg),
      talentPhoto: pkg?.talents?.[0]?.coverPhoto || null,
      details: `Restaurou o pacote "${title}" (${clientName}) da lixeira`,
      actorOverride,
      packageToken: cleanToken,
    });
  } catch {
    // Audit log failure must never block restoring package from trash
  }
}

export async function permanentlyDeletePackage(pkg, user = null) {
  const cleanToken = String(pkg?.token || pkg?.id || '').trim();
  if (!cleanToken) throw new Error('Token do pacote inválido.');

  const callerIsAdmin = await verifyCurrentUserIsAdmin();
  if (!callerIsAdmin) {
    throw new Error(
      'Apenas administradores podem excluir pacotes definitivamente.'
    );
  }

  await deleteDoc(doc(db, 'packages', cleanToken));

  const actor = user || auth.currentUser;
  const actorName =
    actor?.displayName?.trim() ||
    actor?.email?.trim() ||
    resolveActorName();
  const title = pkg?.title || 'Pacote';
  const clientName = pkg?.clientName || 'Cliente';

  try {
    await logActivity({
      action: 'package_purged',
      talentId: '',
      talentName: `${clientName} — ${title}`,
      talentCode: formatPackageTypesLabel(pkg),
      talentPhoto: null,
      details: `${actorName} realizou a exclusão definitiva do pacote "${title}" (${clientName})`,
      actorOverride: actorName,
      packageToken: cleanToken,
    });
  } catch {
    // Audit log failure must never block permanent deletion
  }
}

export async function purgeExpiredPackages(
  packages = [],
  { isAdmin = false } = {}
) {
  if (!isAdmin || !Array.isArray(packages) || packages.length === 0) return;

  const nowMs = Date.now();
  const expired = packages.filter((p) => {
    const token = String(p?.token || p?.id || '').trim();
    return Boolean(token) && isPackageTrashExpired(p, nowMs);
  });

  if (expired.length === 0) return;

  await Promise.allSettled(
    expired.map(async (pkg) => {
      const token = String(pkg?.token || pkg?.id || '').trim();
      if (!token || purgingPackageTokens.has(token)) return;
      purgingPackageTokens.add(token);
      try {
        await deleteDoc(doc(db, 'packages', token));
        try {
          const title = pkg?.title || 'Pacote';
          const clientName = pkg?.clientName || 'Cliente';
          await logActivity({
            action: 'package_expired',
            talentId: '',
            talentName: `${clientName} — ${title}`,
            talentCode: formatPackageTypesLabel(pkg),
            talentPhoto: null,
            details: `Pacote "${title}" (${clientName}) expirou após 15 dias na lixeira e foi excluído definitivamente`,
            packageToken: token,
          });
        } catch {
          // Audit log failure must never block expired purge
        }
      } catch (err) {
        if (err?.code !== 'permission-denied') {
          console.warn(
            `[Purge] Erro ao remover pacote expirado (${token}):`,
            err
          );
        }
      } finally {
        purgingPackageTokens.delete(token);
      }
    })
  );
}

export async function getPackageByToken(token) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken || !/^[A-Za-z0-9_-]{8,128}$/.test(cleanToken)) {
    return { exists: false, pkg: null };
  }

  const snap = await getDoc(doc(db, 'packages', cleanToken));
  if (!snap.exists()) {
    return { exists: false, pkg: null };
  }

  return {
    exists: true,
    pkg: { id: snap.id, ...snap.data() },
  };
}

/**
 * Updates ONLY the 4 keys permitted by firestore.rules for public client responses:
 * status, needsBookerReview, clientSelection, updatedAt.
 */
export async function submitClientPackageSelection(
  token,
  {
    selectedTalentIds = [],
    selectedTalentNames = [],
    clientNote = '',
    clientContactName = '',
    clientCompanyName = '',
  } = {}
) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) throw new Error('Invalid package link.');

  const uniqueIds = Array.from(
    new Set(
      (Array.isArray(selectedTalentIds) ? selectedTalentIds : [])
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    )
  );
  if (uniqueIds.length === 0) {
    throw new Error('Please select at least one talent before submitting.');
  }

  const cleanNames = (Array.isArray(selectedTalentNames) ? selectedTalentNames : [])
    .map((n) => stripEmojis(n).trim())
    .filter(Boolean);

  const cleanNote = stripEmojis(clientNote).trim();
  const cleanContact = stripEmojis(clientContactName || clientCompanyName).trim();

  await updateDoc(doc(db, 'packages', cleanToken), {
    status: 'client_responded',
    needsBookerReview: true,
    clientSelection: {
      selectedTalentIds: uniqueIds,
      selectedTalentNames: cleanNames,
      clientNote: cleanNote,
      clientContactName: cleanContact,
      clientCompanyName: cleanContact,
      submittedAt: Timestamp.now(),
    },
    updatedAt: serverTimestamp(),
  });
}

export function resolvePackageDispatchStatus(pkg) {
  if (!pkg || typeof pkg !== 'object') return 'link_gerado';
  if (
    pkg.status === 'client_responded' ||
    pkg.status === 'reviewed' ||
    pkg.needsBookerReview === true
  ) {
    return 'aberto';
  }
  if (pkg.dispatchStatus === 'enviado' || Boolean(pkg.sentAt)) {
    return 'enviado';
  }
  return 'link_gerado';
}

export async function markPackageAsSent(
  pkgOrToken,
  { channel = 'Manual', user = null } = {}
) {
  const isObj = pkgOrToken && typeof pkgOrToken === 'object';
  const cleanToken = String(
    isObj ? pkgOrToken.token || pkgOrToken.id || '' : pkgOrToken || ''
  ).trim();
  if (!cleanToken) throw new Error('Token do pacote inválido.');

  const actor = user || auth.currentUser;
  const sentBy =
    actor?.displayName?.trim() ||
    actor?.email?.trim() ||
    resolveActorName();
  const sentByUid = actor?.uid || '';
  const sentChannel =
    stripEmojis(String(channel || 'Manual')).trim() || 'Manual';

  await updateDoc(doc(db, 'packages', cleanToken), {
    dispatchStatus: 'enviado',
    sentAt: serverTimestamp(),
    sentChannel,
    sentBy,
    sentByUid,
    updatedAt: serverTimestamp(),
  });

  return {
    token: cleanToken,
    dispatchStatus: 'enviado',
    sentChannel,
  };
}

export async function markPackageReviewed(pkgOrToken) {
  const isObj = pkgOrToken && typeof pkgOrToken === 'object';
  const token = isObj ? pkgOrToken.token || pkgOrToken.id : pkgOrToken;
  const cleanToken = String(token || '').trim();
  if (!cleanToken) throw new Error('Token do pacote inválido.');

  await updateDoc(doc(db, 'packages', cleanToken), {
    status: 'reviewed',
    needsBookerReview: false,
    updatedAt: serverTimestamp(),
  });

  try {
    const labelName = isObj
      ? `${pkgOrToken.clientName || 'Cliente'} — ${pkgOrToken.title || 'Pacote'}`
      : 'Pacote de Casting';
    await logActivity({
      action: 'package_reviewed',
      talentId: null,
      talentName: labelName,
      talentCode: isObj ? formatPackageTypesLabel(pkgOrToken) : '',
      talentPhoto: null,
      details: `Marcou avaliação de pacote como revisada (${labelName})`,
      packageToken: cleanToken,
    });
  } catch {
    // Audit log failure must never block review completion
  }
}

export function subscribePackages(onData, onError, optionsOrMaxItems = 60) {
  if (!auth.currentUser) {
    onData?.([], { active: [], trashed: [] });
    return () => {};
  }

  const isOptsObj =
    optionsOrMaxItems && typeof optionsOrMaxItems === 'object';
  const maxItems = isOptsObj
    ? optionsOrMaxItems.maxItems ?? 60
    : optionsOrMaxItems;
  const includeDeleted = isOptsObj
    ? Boolean(optionsOrMaxItems.includeDeleted)
    : false;

  const q = query(
    collection(db, 'packages'),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      const split = splitPackagesByTrash(items);
      onData(includeDeleted ? items : split.active, split);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}
