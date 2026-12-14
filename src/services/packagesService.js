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
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { logActivity } from './auditLogService';
import { stripEmojis } from '../utils/fichaValidation';
import { collectTalentPhotos } from '../components/talents/TalentPhotosManager';
import { extractCuratedPolas } from '../components/talents/TalentCuratedPolasTab';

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
    description: 'Pastas com o portfólio completo de fotos de cada modelo',
    emptyWarning: 'não possui fotos de portfólio cadastradas',
    mediaNounSingular: 'foto',
    mediaNounPlural: 'fotos',
  },
  POLA: {
    id: 'POLA',
    label: 'POLA',
    title: 'POLA',
    description: 'Pastas com as Polas (Estúdio) de cada modelo',
    emptyWarning: 'não possui Polas (Estúdio) cadastradas',
    mediaNounSingular: 'pola',
    mediaNounPlural: 'polas',
  },
};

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
  const typeMeta = PACKAGE_TYPES[pkg.type] || PACKAGE_TYPES.MODELS;
  const count = Array.isArray(pkg.talents) ? pkg.talents.length : 0;
  const greeting = pkg.clientName ? `Olá, ${pkg.clientName}!` : 'Olá!';
  const text = `${greeting} Preparamos o pacote de casting "${pkg.title || 'Casting'}" (${typeMeta.label} • ${count} ${count === 1 ? 'talento' : 'talentos'}) para sua avaliação.\n\nAcesse o link exclusivo abaixo para visualizar o material e selecionar os talentos:\n${url}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function formatPackageDateTime(tsOrDate) {
  if (!tsOrDate) return '—';
  let ms = NaN;
  if (typeof tsOrDate.toMillis === 'function') {
    ms = tsOrDate.toMillis();
  } else if (typeof tsOrDate.toDate === 'function') {
    ms = tsOrDate.toDate().getTime();
  } else if (typeof tsOrDate.seconds === 'number') {
    ms = tsOrDate.seconds * 1000;
  } else {
    ms = new Date(tsOrDate).getTime();
  }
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

    const item = {
      url,
      label:
        (isObj &&
          typeof (entry.title || entry.name || entry.label) === 'string' &&
          (entry.title || entry.name || entry.label).trim()) ||
        fallbackLabel,
      type: 'COMPO',
    };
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

/**
 * Extracts strictly the media matching packageType ('COMPO' | 'MODELS' | 'POLA').
 */
export function extractTalentMediaForPackage(talent, packageType = 'MODELS') {
  if (!talent || typeof talent !== 'object') return [];

  if (packageType === 'COMPO') {
    return extractCompositesForPackage(talent);
  }

  if (packageType === 'POLA') {
    const curated = extractCuratedPolas(talent);
    return curated.map((item, idx) => ({
      url: item.url,
      label: item.label || `Pola Estúdio #${idx + 1}`,
      type: 'POLA',
    }));
  }

  // MODELS: full non-trashed portfolio photos (Fotos tab)
  const portfolio = collectTalentPhotos(talent);
  return portfolio.map((item, idx) => ({
    url: item.url,
    label: item.name || item.folderName || `Foto #${idx + 1}`,
    type: 'MODELS',
  }));
}

/**
 * Builds a ZERO-PII public talent snapshot for packages/{token}.
 * Never includes CPF, RG, phone, email, address, PIX, bank details, or private notes.
 */
export function buildTalentPackageSnapshot(talent, packageType = 'MODELS') {
  const info = talent?.overview?.info || {};
  const attrs = talent?.attributes || {};
  const meas = talent?.measurements || {};

  const mediaItems = extractTalentMediaForPackage(talent, packageType);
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

  return {
    talentId: String(talent?.id || ''),
    nomeArtistico:
      cleanPublicField(talent?.stageName) ||
      cleanPublicField(talent?.artisticName) ||
      cleanPublicField(talent?.fullName) ||
      'Talento',
    codigo: cleanPublicField(talent?.code),
    coverPhoto,
    measurements: {
      altura: ensureCm(alturaRaw),
      busto: ensureCm(bustoRaw),
      cintura: ensureCm(cinturaRaw),
      quadril: ensureCm(quadrilRaw),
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
  };
}

export async function createPackage({
  title,
  clientName,
  type = 'MODELS',
  talents = [],
  agencyUnit = 'ÉVORA MODELS',
  user = null,
}) {
  const cleanTitle = stripEmojis(title).trim();
  const cleanClient = stripEmojis(clientName).trim();
  const validType = PACKAGE_TYPES[type] ? type : 'MODELS';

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

  const snapshots = talents.map((t) => buildTalentPackageSnapshot(t, validType));

  const pkgDoc = {
    token,
    title: cleanTitle,
    clientName: cleanClient,
    type: validType,
    agencyUnit: stripEmojis(agencyUnit).trim() || 'ÉVORA MODELS',
    talents: snapshots,
    status: 'awaiting_client',
    clientSelection: null,
    needsBookerReview: false,
    createdAt: nowTs,
    updatedAt: nowTs,
    createdBy,
    createdByUid,
  };

  await setDoc(doc(db, 'packages', token), pkgDoc);

  try {
    await logActivity({
      action: 'package_created',
      talentId: null,
      talentName: `${cleanClient} — ${cleanTitle}`,
      talentCode: validType,
      talentPhoto: snapshots[0]?.coverPhoto || null,
      details: `Criou pacote ${validType} para ${cleanClient} (${snapshots.length} ${snapshots.length === 1 ? 'talento' : 'talentos'})`,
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

export async function addTalentsToPackage(token, newTalents = []) {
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
  const existingTalents = Array.isArray(existing.talents)
    ? existing.talents
    : [];
  const existingIds = new Set(existingTalents.map((t) => String(t.talentId)));
  const pkgType = PACKAGE_TYPES[existing.type] ? existing.type : 'MODELS';

  const additions = [];
  let skippedCount = 0;

  newTalents.forEach((talent) => {
    const tid = String(talent?.id || '');
    if (!tid || existingIds.has(tid)) {
      skippedCount += 1;
      return;
    }
    existingIds.add(tid);
    additions.push(buildTalentPackageSnapshot(talent, pkgType));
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

export async function refreshPackageMedia(token, latestTalents = []) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return;

  const ref = doc(db, 'packages', cleanToken);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const existing = snap.data() || {};
  const pkgType = PACKAGE_TYPES[existing.type] ? existing.type : 'MODELS';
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
    return fresh ? buildTalentPackageSnapshot(fresh, pkgType) : item;
  });

  await updateDoc(ref, {
    talents: nextTalents,
    updatedAt: serverTimestamp(),
  });
}

export async function deletePackage(token) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) throw new Error('Token do pacote inválido.');
  await deleteDoc(doc(db, 'packages', cleanToken));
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
  if (!cleanToken) throw new Error('Link do pacote inválido.');

  const uniqueIds = Array.from(
    new Set(
      (Array.isArray(selectedTalentIds) ? selectedTalentIds : [])
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    )
  );
  if (uniqueIds.length === 0) {
    throw new Error('Selecione pelo menos um talento antes de enviar.');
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
      talentCode: isObj ? pkgOrToken.type || '' : '',
      talentPhoto: null,
      details: `Marcou avaliação de pacote como revisada (${labelName})`,
    });
  } catch {
    // Audit log failure must never block review completion
  }
}

export function subscribePackages(onData, onError, maxItems = 60) {
  if (!auth.currentUser) {
    return () => {};
  }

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
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}
