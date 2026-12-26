import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { deleteMediaFromR2, uploadMediaToR2 } from './storageService';
import { logActivity, resolveActorName } from './auditLogService';
import { verifyCurrentUserIsAdmin } from '../utils/roleUtils';
import {
  BODY_DETAIL_ROWS,
  normalizeMeasurementsBodyDetails,
} from '../utils/bodyDetailsUtils';
import {
  EYES_OPTIONS,
  GENDER_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIR_LENGTH_OPTIONS,
  HAIR_TYPE_OPTIONS,
  LANGUAGE_OPTIONS,
  OFFICE_OPTIONS,
  SKIN_TONE_OPTIONS,
  STATUS_OPTIONS,
  TAG_OPTIONS,
  categoryIdsToLabels,
  extractContactRelation,
  extractTalentCategoryIds,
  normalizeCategoryIds,
  normalizeEthnicity,
} from '../data/talentFormOptions';

const MONTHS_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function lookupLabel(options, value, fallback = '') {
  const match = options.find((opt) => String(opt.value) === String(value));
  return match ? match.label : fallback;
}

function calculateAge(day, month, year) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isFinite(y) || y < 1900) return null;
  const now = new Date();
  let age = now.getFullYear() - y;
  if (Number.isFinite(m) && m >= 1 && m <= 12) {
    const birthDay = Number.isFinite(d) && d >= 1 ? d : 1;
    const currentMonth = now.getMonth() + 1;
    if (
      currentMonth < m ||
      (currentMonth === m && now.getDate() < birthDay)
    ) {
      age -= 1;
    }
  }
  return age >= 0 ? age : null;
}

function timestampToIso(value, fallbackIso = null) {
  if (!value) return fallbackIso;
  if (typeof value?.toDate === 'function') {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return fallbackIso;
}

function formatDateLabel(isoString) {
  if (!isoString) return 'Recente';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Recente';
  const day = String(date.getDate()).padStart(2, '0');
  const month = MONTHS_PT[date.getMonth()] || 'Jan';
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

function isSameCalendarMonth(isoString) {
  if (!isoString) return false;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return false;
  const now = new Date();
  return (
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  );
}

export function normalizeTalentDoc(docSnap) {
  const data = typeof docSnap.data === 'function' ? docSnap.data() : docSnap;
  const id = docSnap.id || data.id;
  const createdAt =
    timestampToIso(data.createdAt, data.createdAtIso) ||
    new Date().toISOString();
  const updatedAt =
    timestampToIso(data.updatedAt, data.updatedAtIso) || createdAt;
  const photoUrl = data.photoUrl || data.coverUrl || null;
  const normalizedCategoryIds = extractTalentCategoryIds(data, {
    fallback: ['1'],
  });
  const normalizedCategoryLabels = categoryIdsToLabels(normalizedCategoryIds);
  const categories =
    normalizedCategoryLabels.length > 0 ? normalizedCategoryLabels : ['Modelo'];

  return {
    ...data,
    id,
    code: data.code || `EV-${String(id).slice(0, 4).toUpperCase()}`,
    stageName: data.stageName || data.personal?.stageName || 'Sem nome',
    fullName: data.fullName || data.personal?.fullName || data.stageName || '',
    initial:
      data.initial ||
      String(data.stageName || data.fullName || 'T')
        .trim()
        .charAt(0)
        .toUpperCase(),
    officeId: String(data.officeId || data.personal?.office || '2848'),
    officeName: data.officeName || 'ÉVORA',
    officeSubtitle: data.officeSubtitle || 'MODELS',
    status: data.status || 'Ativo',
    isDeleted: Boolean(data.isDeleted),
    previousStatus: data.previousStatus || null,
    deletedAt: data.deletedAt || null,
    scheduledDeleteAt: data.scheduledDeleteAt || null,
    deletedBy: data.deletedBy || null,
    deletionConfirmed: Boolean(data.deletionConfirmed),
    deletionConfirmedBy: data.deletionConfirmedBy || null,
    deletionConfirmedAt: data.deletionConfirmedAt || null,
    category: categories[0] || 'Modelo',
    categories,
    categoria: categories[0] || 'Modelo',
    categorias: categories,
    photoUrl,
    coverUrl: photoUrl,
    galleryUrls: Array.isArray(data.galleryUrls) ? data.galleryUrls : [],
    galleryMedia: Array.isArray(data.galleryMedia) ? data.galleryMedia : [],
    createdAt,
    updatedAt,
    updatedAtLabel: data.updatedAtLabel || formatDateLabel(updatedAt),
    isNewThisMonth: isSameCalendarMonth(createdAt),
    attributes: data.attributes || {},
    overview: data.overview || {
      info: {},
      agenda: [],
      atividades: [],
      contratos: [],
      voos: [],
      compo: [],
      book: [],
      snaps: [],
      video: [],
      docs: [],
    },
  };
}

export function subscribeToTalents(onData, onError) {
  if (!auth.currentUser) {
    onData?.([]);
    return () => {};
  }

  const talentsQuery = query(
    collection(db, 'talents'),
    orderBy('updatedAt', 'desc')
  );

  return onSnapshot(
    talentsQuery,
    (snapshot) => {
      const items = snapshot.docs.map(normalizeTalentDoc);
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

function normalizeTalentMediaCategory(rawCategory) {
  const cat = String(rawCategory || '').trim();
  const lower = cat.toLowerCase();
  if (lower === 'fotos' || lower === 'portfolio' || lower === 'portfólio') {
    return 'Book';
  }
  if (lower === 'polas' || lower === 'snaps' || lower === 'polaroid') {
    return 'Polaroid / Snap';
  }
  return cat || 'Book';
}

async function processTalentMedia({
  profilePhotoFile,
  profilePhotoPreviewUrl,
  mediaItems = [],
  isEdit = false,
}) {
  const galleryItemsToProcess = Array.isArray(mediaItems) ? mediaItems : [];

  const profileUploadPromise =
    profilePhotoFile instanceof File
      ? uploadMediaToR2(profilePhotoFile, 'talents')
      : Promise.resolve(null);

  const galleryUploadPromises = galleryItemsToProcess.map(async (item) => {
    const itemCategory = normalizeTalentMediaCategory(item?.category);
    const r2Folder =
      itemCategory === 'Composite'
        ? 'composites'
        : itemCategory === 'Polaroid / Snap'
        ? 'polas'
        : 'talents';

    if (item?.file instanceof File) {
      const url = await uploadMediaToR2(item.file, r2Folder);
      return {
        id: item.id,
        name: item.name || item.file.name,
        category: itemCategory,
        sizeKB: item.sizeKB || Math.round(item.file.size / 1024),
        mimeType: item.mimeType || item.file.type || 'image/jpeg',
        previewUrl: item.previewUrl,
        url,
      };
    }
    if (item?.url) {
      return {
        id: item.id,
        name: item.name || 'Imagem',
        category: itemCategory,
        sizeKB: item.sizeKB || 0,
        mimeType: item.mimeType || 'image/jpeg',
        previewUrl: item.previewUrl || item.url,
        url: item.url,
      };
    }
    return null;
  });

  const [dedicatedProfileUrl, rawGalleryResults] = await Promise.all([
    profileUploadPromise,
    Promise.all(galleryUploadPromises),
  ]);

  const uploadedGalleryMedia = rawGalleryResults.filter(Boolean);

  let photoUrl = dedicatedProfileUrl;
  if (!photoUrl && profilePhotoPreviewUrl) {
    const matchedItem = uploadedGalleryMedia.find(
      (m) =>
        m.previewUrl === profilePhotoPreviewUrl ||
        m.url === profilePhotoPreviewUrl
    );
    if (matchedItem?.url) {
      photoUrl = matchedItem.url;
    } else if (!String(profilePhotoPreviewUrl).startsWith('blob:')) {
      photoUrl = profilePhotoPreviewUrl;
    }
  }

  if (!photoUrl) {
    const explicitProfileItem = uploadedGalleryMedia.find(
      (m) => m.category === 'Perfil'
    );
    if (explicitProfileItem?.url) {
      photoUrl = explicitProfileItem.url;
    }
  }

  if (!photoUrl && !isEdit && uploadedGalleryMedia.length > 0) {
    const firstBookItem = uploadedGalleryMedia.find(
      (m) => m.category === 'Book' || m.category === 'Perfil'
    );
    photoUrl = firstBookItem?.url || uploadedGalleryMedia[0].url;
  }

  const galleryMedia = uploadedGalleryMedia.map(
    ({ previewUrl: _unused, ...rest }) => rest
  );
  const galleryUrls = galleryMedia
    .filter((m) => m.category === 'Book' || m.category === 'Perfil')
    .map((m) => m.url)
    .filter(Boolean);

  return { photoUrl: photoUrl || null, galleryMedia, galleryUrls };
}

function buildTalentDocumentFields({
  talentId,
  formData,
  photoUrl,
  galleryMedia,
  galleryUrls,
  existingTalent = null,
  nowIso,
}) {
  const {
    personal,
    measurements: rawMeasurements,
    skills,
    career,
    admin,
    bankAccounts,
  } = formData;
  const normalizedBodyDetails = normalizeMeasurementsBodyDetails(rawMeasurements);
  BODY_DETAIL_ROWS.forEach((row) => {
    if (normalizedBodyDetails[row.flagField] === 'no') {
      normalizedBodyDetails[row.notesField] = '';
    }
  });
  const resolvedMannequin = String(
    rawMeasurements?.mannequin ||
      rawMeasurements?.manequim ||
      rawMeasurements?.clothingSize ||
      ''
  ).trim();
  const measurements = {
    ...(rawMeasurements || {}),
    ...normalizedBodyDetails,
    mannequin: resolvedMannequin,
    manequim: resolvedMannequin,
    clothingSize: resolvedMannequin,
  };
  const stageNameRaw =
    personal.stageName?.trim() || personal.fullName?.trim() || 'Novo Talento';
  const fullNameRaw = personal.fullName?.trim() || stageNameRaw;

  const officeLabel = lookupLabel(OFFICE_OPTIONS, personal.office, 'ÉVORA MODELS');
  const [officeFirst, ...officeRest] = officeLabel.split(' ');
  const officeName = officeFirst || 'ÉVORA';
  const officeSubtitle = officeRest.join(' ') || 'MODELS';

  const statusLabel = lookupLabel(STATUS_OPTIONS, personal.status, 'Ativo');
  const rawCategoryIds = normalizeCategoryIds(personal.categories);
  const finalCategoryIds = rawCategoryIds.length > 0 ? rawCategoryIds : ['1'];
  const categoryLabels = categoryIdsToLabels(finalCategoryIds);
  const finalCategories =
    categoryLabels.length > 0 ? categoryLabels : ['Modelo'];

  const age = calculateAge(
    personal.birthDay,
    personal.birthMonth,
    personal.birthYear
  );
  const eyesLabel = lookupLabel(EYES_OPTIONS, measurements.eyes, '');
  const hairLabel = lookupLabel(HAIR_COLOR_OPTIONS, measurements.hairColor, '');
  const hairLengthLabel = lookupLabel(
    HAIR_LENGTH_OPTIONS,
    measurements.hairLength,
    ''
  );
  const hairTypeLabel = lookupLabel(
    HAIR_TYPE_OPTIONS,
    measurements.hairType,
    ''
  );
  const skinToneLabel = lookupLabel(
    SKIN_TONE_OPTIONS,
    measurements.skinTone,
    ''
  );
  const tagLabel = lookupLabel(TAG_OPTIONS, personal.tag, '');

  const languageCodes = (personal.languages || [])
    .map((l) => l.language)
    .filter(Boolean);
  const languageLabels = languageCodes
    .map((code) => lookupLabel(LANGUAGE_OPTIONS, code, code))
    .filter(Boolean);

  const primaryPhoneObj = (personal.phones || []).find((p) => p.number?.trim());
  const formattedPhone = primaryPhoneObj
    ? `${primaryPhoneObj.ddi || '+55'} ${primaryPhoneObj.number}`.trim()
    : '';

  const drtParts = [
    admin.drtActor ? `Ator: ${admin.drtActor}` : '',
    admin.drtModel ? `Modelo: ${admin.drtModel}` : '',
    admin.drtPresenter ? `Apresentador: ${admin.drtPresenter}` : '',
  ].filter(Boolean);
  const hasDrt = drtParts.length > 0;

  const cityLocation = [personal.city?.trim(), personal.state?.trim()]
    .filter(Boolean)
    .join(', ');

  const allSkillsFlat = [
    ...(skills.sport || []),
    ...(skills.drive_pilot || []),
    ...(skills.music || []),
    ...(skills.other_skills || []),
  ];

  const existingOverview = existingTalent?.overview || {};

  const normalizedGalleryMedia = (Array.isArray(galleryMedia) ? galleryMedia : []).map(
    (m) => ({
      ...m,
      category: normalizeTalentMediaCategory(m?.category),
    })
  );

  // 1. Composite -> composites / compositeUrl / overview.compo (exclusivo da aba Compo)
  const existingCompoEntries = [
    ...(Array.isArray(existingTalent?.composites) ? existingTalent.composites : []),
    ...(Array.isArray(existingOverview.compo) ? existingOverview.compo : []),
  ];
  const compoItems = normalizedGalleryMedia
    .filter((m) => m.category === 'Composite')
    .map((m) => {
      const preserved = existingCompoEntries.find(
        (e) => (typeof e === 'string' ? e.trim() : e?.url?.trim()) === m.url
      );
      if (preserved && typeof preserved === 'object') {
        return preserved;
      }
      return {
        id: m.id,
        title: m.name,
        subtitle: 'Composite',
        url: m.url,
        status: `${m.sizeKB} KB`,
      };
    });

  // 2. Polaroid / Snap -> curatedPolas (exclusivo da aba Polas Estúdio, nunca misturado em Registro)
  const existingCuratedList = Array.isArray(existingTalent?.curatedPolas)
    ? existingTalent.curatedPolas
    : [];
  const curatedPolas = normalizedGalleryMedia
    .filter((m) => m.category === 'Polaroid / Snap')
    .map((m) => {
      const preserved = existingCuratedList.find(
        (e) => (typeof e === 'string' ? e.trim() : e?.url?.trim()) === m.url
      );
      if (preserved && typeof preserved === 'object') {
        return preserved;
      }
      return {
        url: m.url,
        source: 'upload',
        createdAt: nowIso,
      };
    });

  // 3. Fotos / Portfólio -> photos + photoFolderMap['portfolio'] + overview.book (legado)
  const bookMedia = normalizedGalleryMedia.filter((m) => m.category === 'Book');
  const photos = Array.from(
    new Set(bookMedia.map((m) => m.url).filter(Boolean))
  );
  const existingFolderMap =
    existingTalent?.photoFolderMap &&
    typeof existingTalent.photoFolderMap === 'object'
      ? { ...existingTalent.photoFolderMap }
      : {};
  const photoUrlSet = new Set(photos);
  const nextPhotoFolderMap = {};
  Object.keys(existingFolderMap).forEach((url) => {
    if (photoUrlSet.has(url)) {
      nextPhotoFolderMap[url] = existingFolderMap[url];
    }
  });
  photos.forEach((url) => {
    if (!nextPhotoFolderMap[url]) {
      nextPhotoFolderMap[url] = 'portfolio';
    }
  });

  const bookItems = normalizedGalleryMedia
    .filter((m) => m.category === 'Book' || m.category === 'Perfil')
    .map((m) => ({
      id: m.id,
      title: m.name,
      subtitle: m.category === 'Book' ? 'Book / Portfolio' : m.category,
      url: m.url,
      status: `${m.sizeKB} KB`,
    }));

  const primaryCompositeUrl =
    compoItems[0]?.url || (existingTalent ? '' : null);

  const code =
    existingTalent?.code || `EV-${String(talentId).slice(0, 4).toUpperCase()}`;
  const normalizedRelatedContacts = Array.isArray(personal.relatedContacts)
    ? personal.relatedContacts
        .map((c, idx) => {
          const rel = extractContactRelation(c);
          return {
            ...c,
            id: c?.id ?? idx + 1,
            relation: rel,
            relacao: rel,
          };
        })
        .filter((c) => c.relation || c.name || c.phone)
    : [];

  const normalizedEthnicity = normalizeEthnicity(personal.ethnicity || '');

  const normalizedPersonal = {
    ...personal,
    categories: finalCategoryIds,
    ethnicity: normalizedEthnicity,
    relatedContacts: normalizedRelatedContacts,
  };

  const emergencyContactsSource = Array.isArray(formData?.emergencyContacts)
    ? formData.emergencyContacts
    : normalizedRelatedContacts.length > 0
    ? normalizedRelatedContacts.map((c) => ({
        id: c.id,
        relation: c.relation,
        relacao: c.relacao,
        name: c.name || '',
        phone: c.phone
          ? `${c.ddi ? `${c.ddi} ` : ''}${c.phone}`.trim()
          : '',
      }))
    : Array.isArray(existingTalent?.emergencyContacts)
    ? existingTalent.emergencyContacts
    : [];

  const emergencyContacts = emergencyContactsSource.map((c) => {
    const rel = extractContactRelation(c);
    return {
      ...c,
      relation: rel,
      relacao: rel,
    };
  });
  const paymentInfo =
    formData?.paymentInfo !== undefined
      ? formData.paymentInfo
      : existingTalent?.paymentInfo ?? null;
  const bankingDataConsent =
    formData?.bankingDataConsent !== undefined
      ? Boolean(formData.bankingDataConsent)
      : existingTalent?.bankingDataConsent;
  const bankingDataConsentAt =
    formData?.bankingDataConsentAt !== undefined
      ? formData.bankingDataConsentAt
      : existingTalent?.bankingDataConsentAt;

  return {
    id: talentId,
    code,
    stageName: stageNameRaw.toLowerCase(),
    fullName: fullNameRaw.toLowerCase(),
    initial: stageNameRaw.charAt(0).toUpperCase(),
    officeId: String(personal.office || '2848'),
    officeName,
    officeSubtitle,
    category: finalCategories[0],
    categories: finalCategories,
    categoria: finalCategories[0],
    categorias: finalCategories,
    status: statusLabel,
    photoUrl,
    coverUrl: photoUrl,
    avatar: photoUrl,
    photos,
    photoFolderMap: nextPhotoFolderMap,
    curatedPolas,
    composites: compoItems,
    ...(primaryCompositeUrl !== null
      ? {
          compositeUrl: primaryCompositeUrl,
          compositeImageUrl: primaryCompositeUrl,
        }
      : {}),
    galleryUrls,
    galleryMedia,
    updatedAtIso: nowIso,
    updatedAtLabel: formatDateLabel(nowIso),
    personal: normalizedPersonal,
    measurements,
    manequim: resolvedMannequin,
    skills,
    career,
    admin,
    bankAccounts,
    emergencyContacts,
    paymentInfo,
    ...(bankingDataConsent !== undefined ? { bankingDataConsent } : {}),
    ...(bankingDataConsentAt ? { bankingDataConsentAt } : {}),
    attributes: {
      gender: personal.gender || '',
      genderIdentity: personal.genderIdentity || '',
      ethnicity: normalizedEthnicity,
      skinTone: skinToneLabel || measurements.skinTone || '',
      eyes: measurements.eyes || '',
      eyesLabel: eyesLabel || '—',
      hair: measurements.hairColor || '',
      hairLabel: hairLabel || '—',
      hairLength: hairLengthLabel || '',
      hairKind: measurements.hairType || '',
      hairTypeLabel: hairTypeLabel || '',
      shirt: measurements.shirt || '',
      manequim: resolvedMannequin,
      sapato: measurements.shoes || '',
      height: measurements.height ? Number(measurements.height) : null,
      weight: measurements.weight ? Number(measurements.weight) : null,
      bust: measurements.bust ? Number(measurements.bust) : null,
      waist: measurements.waist ? Number(measurements.waist) : null,
      hips: measurements.hips ? Number(measurements.hips) : null,
      age,
      city: cityLocation || '—',
      state: personal.state || '',
      country:
        personal.country === 'BR' || personal.country === 'Brasil'
          ? '30'
          : personal.country || '',
      drt: hasDrt ? drtParts.join(' • ') : 'Não informado',
      licensing: hasDrt ? '1' : '0',
      infosheet: '1',
      languages: languageCodes,
      languagesLabel: languageLabels,
      skills: allSkillsFlat,
      tags: personal.tag && personal.tag !== '0' ? [tagLabel || personal.tag] : [],
      email: personal.email || '—',
      phone: formattedPhone || '—',
    },
    overview: {
      info: {
        codigo: code,
        nomeArtistico: stageNameRaw,
        nomeCompleto: fullNameRaw,
        unidade: officeLabel,
        status: statusLabel,
        categorias: finalCategories.join(', '),
        cidade: cityLocation || '—',
        idade: age !== null ? `${age} anos` : '—',
        altura: measurements.height ? `${measurements.height} cm` : '—',
        peso: measurements.weight ? `${measurements.weight} kg` : '—',
        busto: measurements.bust ? `${measurements.bust} cm` : '—',
        cintura: measurements.waist ? `${measurements.waist} cm` : '—',
        quadril: measurements.hips ? `${measurements.hips} cm` : '—',
        olhos: eyesLabel || '—',
        cabelo: hairLabel || '—',
        camisa: measurements.shirt || '—',
        manequim: resolvedMannequin || '—',
        sapato: measurements.shoes || '—',
        drt: hasDrt ? drtParts.join(' • ') : 'Não informado',
        idiomas: languageLabels.join(', ') || '—',
        email: personal.email || '—',
        telefone: formattedPhone || '—',
        instagram: personal.socials?.instagram || '—',
        agenciaMae: career.motherAgency || '—',
      },
      agenda: Array.isArray(existingOverview.agenda) ? existingOverview.agenda : [],
      atividades: Array.isArray(existingOverview.atividades)
        ? existingOverview.atividades
        : [],
      contratos: Array.isArray(existingOverview.contratos)
        ? existingOverview.contratos
        : [],
      voos: Array.isArray(existingOverview.voos) ? existingOverview.voos : [],
      compo: compoItems,
      book: bookItems,
      snaps: Array.isArray(existingOverview.snaps) ? existingOverview.snaps : [],
      video: Array.isArray(existingOverview.video) ? existingOverview.video : [],
      docs: Array.isArray(existingOverview.docs) ? existingOverview.docs : [],
    },
  };
}

export async function getTalentById(talentId) {
  if (!talentId || !auth.currentUser) return null;
  const talentRef = doc(db, 'talents', String(talentId));
  const snap = await getDoc(talentRef);
  return snap.exists() ? normalizeTalentDoc(snap) : null;
}

export async function updateTalent(talentId, updatedData = {}) {
  if (!talentId) {
    throw new Error('ID do talento inválido para atualização.');
  }
  const talentRef = doc(db, 'talents', String(talentId));
  await updateDoc(talentRef, {
    ...updatedData,
    updatedAt: serverTimestamp(),
  });
}

export async function createTalentWithMedia({
  formData,
  profilePhotoFile,
  profilePhotoPreviewUrl,
  mediaItems = [],
}) {
  const talentRef = doc(collection(db, 'talents'));
  const talentId = talentRef.id;
  const nowIso = new Date().toISOString();

  const { photoUrl, galleryMedia, galleryUrls } = await processTalentMedia({
    profilePhotoFile,
    profilePhotoPreviewUrl,
    mediaItems,
    isEdit: false,
  });

  const baseFields = buildTalentDocumentFields({
    talentId,
    formData,
    photoUrl,
    galleryMedia,
    galleryUrls,
    nowIso,
  });

  const docPayload = {
    ...baseFields,
    createdAtIso: nowIso,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(talentRef, docPayload);

  return normalizeTalentDoc({
    ...docPayload,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
}

export async function updateTalentWithMedia({
  talentId,
  formData,
  profilePhotoFile,
  profilePhotoPreviewUrl,
  mediaItems = [],
  existingTalent = null,
}) {
  if (!talentId) {
    throw new Error('ID do talento inválido para atualização.');
  }

  const nowIso = new Date().toISOString();
  const { photoUrl, galleryMedia, galleryUrls } = await processTalentMedia({
    profilePhotoFile,
    profilePhotoPreviewUrl,
    mediaItems,
    isEdit: true,
  });

  const updatePayload = buildTalentDocumentFields({
    talentId,
    formData,
    photoUrl,
    galleryMedia,
    galleryUrls,
    existingTalent,
    nowIso,
  });

  await updateTalent(talentId, updatePayload);

  return normalizeTalentDoc({
    ...(existingTalent || {}),
    ...updatePayload,
    id: String(talentId),
    createdAt: existingTalent?.createdAt || nowIso,
    updatedAt: nowIso,
  });
}

export function formatRemainingDeleteTime(scheduledDeleteAt) {
  const targetMs = scheduledDeleteAt ? new Date(scheduledDeleteAt).getTime() : 0;
  const remainingMs = Number.isFinite(targetMs)
    ? Math.max(0, targetMs - Date.now())
    : 0;
  const hours = Math.floor(remainingMs / (1000 * 60 * 60));
  const minutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
  return `${hours}:${String(minutes).padStart(2, '0')}`;
}

const SOFT_DELETE_QUARANTINE_MS = 24 * 60 * 60 * 1000;
const purgingTalentIds = new Set();

export async function softDeleteTalent(talent) {
  if (!talent?.id) {
    throw new Error('ID do talento inválido para exclusão.');
  }
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const scheduledDeleteAt = new Date(
    nowMs + SOFT_DELETE_QUARANTINE_MS
  ).toISOString();
  const deletedBy = resolveActorName();

  const talentRef = doc(db, 'talents', String(talent.id));
  await updateDoc(talentRef, {
    isDeleted: true,
    previousStatus: talent.status || 'Ativo',
    deletedAt: nowIso,
    scheduledDeleteAt,
    deletedBy,
    deletionConfirmed: false,
    deletionConfirmedBy: null,
    deletionConfirmedAt: null,
    updatedAt: serverTimestamp(),
    updatedAtIso: nowIso,
  });

  return { deletedAt: nowIso, scheduledDeleteAt, deletedBy };
}

export async function softDeleteTalentsBatch(talents = []) {
  const validTargets = (Array.isArray(talents) ? talents : []).filter(
    (t) => t?.id
  );
  if (validTargets.length === 0) return null;

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const scheduledDeleteAt = new Date(
    nowMs + SOFT_DELETE_QUARANTINE_MS
  ).toISOString();
  const deletedBy = resolveActorName();

  const CHUNK_SIZE = 450;
  for (let i = 0; i < validTargets.length; i += CHUNK_SIZE) {
    const chunk = validTargets.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((talent) => {
      batch.update(doc(db, 'talents', String(talent.id)), {
        isDeleted: true,
        previousStatus: talent.status || 'Ativo',
        deletedAt: nowIso,
        scheduledDeleteAt,
        deletedBy,
        deletionConfirmed: false,
        deletionConfirmedBy: null,
        deletionConfirmedAt: null,
        updatedAt: serverTimestamp(),
        updatedAtIso: nowIso,
      });
    });
    await batch.commit();
  }

  return { deletedAt: nowIso, scheduledDeleteAt, deletedBy };
}

export async function restoreDeletedTalent(talent) {
  if (!talent?.id) {
    throw new Error('ID do talento inválido para restauração.');
  }

  const nowIso = new Date().toISOString();
  const restoredStatus = talent.previousStatus || 'Ativo';
  const statusOption = STATUS_OPTIONS.find(
    (item) => item.label.toLowerCase() === restoredStatus.toLowerCase()
  );

  const talentRef = doc(db, 'talents', String(talent.id));
  const payload = {
    isDeleted: false,
    status: restoredStatus,
    'overview.info.status': restoredStatus,
    deletedAt: null,
    scheduledDeleteAt: null,
    deletedBy: null,
    deletionConfirmed: false,
    deletionConfirmedBy: null,
    deletionConfirmedAt: null,
    updatedAt: serverTimestamp(),
    updatedAtIso: nowIso,
  };

  if (statusOption?.value) {
    payload['personal.status'] = statusOption.value;
  }

  await updateDoc(talentRef, payload);

  await logActivity({
    action: 'restored',
    talentId: talent.id,
    talentName: talent.stageName || talent.fullName || 'Talento',
    talentCode: talent.code || '',
    talentPhoto: talent.photoUrl || talent.coverUrl || null,
    details: 'Cancelou a exclusão e restaurou o perfil',
  });
}

export async function confirmScheduledDeletion(talent) {
  if (!talent?.id) {
    throw new Error('ID do talento inválido para confirmação.');
  }

  const nowIso = new Date().toISOString();
  const formattedRemaining = formatRemainingDeleteTime(
    talent.scheduledDeleteAt
  );
  const confirmedBy = resolveActorName();

  const talentRef = doc(db, 'talents', String(talent.id));
  await updateDoc(talentRef, {
    deletionConfirmed: true,
    deletionConfirmedBy: confirmedBy,
    deletionConfirmedAt: nowIso,
    updatedAt: serverTimestamp(),
    updatedAtIso: nowIso,
  });

  await logActivity({
    action: 'deleted',
    talentId: talent.id,
    talentName: talent.stageName || talent.fullName || 'Talento',
    talentCode: talent.code || '',
    talentPhoto: talent.photoUrl || talent.coverUrl || null,
    details: `Confirmou exclusão agendada (restam ${formattedRemaining} horas)`,
    scheduledDeleteAt: talent.scheduledDeleteAt || null,
  });

  return { formattedRemaining };
}

function collectUpdateMediaUrls(updateData) {
  if (!updateData || typeof updateData !== 'object') return [];
  const urls = new Set();
  const push = (val) => {
    if (typeof val === 'string' && val.trim()) {
      urls.add(val.trim());
    } else if (val && typeof val === 'object') {
      [val.url, val.src, val.imageUrl].forEach((candidate) => {
        if (typeof candidate === 'string' && candidate.trim()) {
          urls.add(candidate.trim());
        }
      });
    }
  };
  if (Array.isArray(updateData.polas)) updateData.polas.forEach(push);
  if (Array.isArray(updateData.photos)) updateData.photos.forEach(push);
  if (updateData.polaSlots && typeof updateData.polaSlots === 'object') {
    Object.values(updateData.polaSlots).forEach(push);
  }
  return Array.from(urls);
}

/**
 * Collects all persisted media URLs belonging to a talent document
 * (excluding `deletedPhotoUrls`, which are managed by the 30-day Media Trash).
 */
export function collectTalentR2MediaUrls(talent) {
  if (!talent || typeof talent !== 'object') return [];
  const urls = new Set();

  const pushUrl = (value) => {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed && !trimmed.startsWith('blob:') && !trimmed.startsWith('data:')) {
        urls.add(trimmed);
      }
    }
  };

  const pushEntry = (entry) => {
    if (!entry) return;
    if (typeof entry === 'string') {
      pushUrl(entry);
      return;
    }
    if (typeof entry === 'object') {
      [
        entry.url,
        entry.src,
        entry.imageUrl,
        entry.frontUrl,
        entry.backUrl,
        entry.compositeUrl,
      ].forEach(pushUrl);
    }
  };

  const pushList = (list) => {
    if (!Array.isArray(list)) return;
    list.forEach(pushEntry);
  };

  [
    talent.photoUrl,
    talent.coverUrl,
    talent.avatar,
    talent.compositeUrl,
    talent.compositeImageUrl,
  ].forEach(pushUrl);

  pushList(talent.photos);
  pushList(talent.galleryUrls);
  pushList(talent.galleryMedia);
  pushList(talent.curatedPolas);
  pushList(talent.polas);
  pushList(talent.registroPolas);
  pushList(talent.composites);
  pushList(talent.videos);

  if (talent.polaSlots && typeof talent.polaSlots === 'object') {
    Object.values(talent.polaSlots).forEach(pushEntry);
  }

  if (Array.isArray(talent.polaHistory)) {
    talent.polaHistory.forEach((entry) => {
      if (!entry || typeof entry !== 'object') return;
      if (entry.slots && typeof entry.slots === 'object') {
        Object.values(entry.slots).forEach(pushEntry);
      }
      pushList(entry.urls);
      pushList(entry.polas);
    });
  }

  if (talent.overview && typeof talent.overview === 'object') {
    pushList(talent.overview.book);
    pushList(talent.overview.compo);
    pushList(talent.overview.snaps);
    pushList(talent.overview.video);
    pushList(talent.overview.docs);
  }

  return Array.from(urls);
}

export async function permanentlyDeleteTalent(talent) {
  if (!talent?.id) {
    throw new Error('ID do talento inválido para exclusão definitiva.');
  }

  const callerIsAdmin = await verifyCurrentUserIsAdmin();
  if (!callerIsAdmin) {
    throw new Error(
      'Apenas administradores podem excluir talentos definitivamente.'
    );
  }

  const talentId = String(talent.id);
  const actorName =
    auth.currentUser?.displayName?.trim() ||
    auth.currentUser?.email?.trim() ||
    resolveActorName();

  // 1. Capture snapshot and media URLs before deleting from Firestore
  const snapshotName = talent.stageName || talent.fullName || 'Talento';
  const snapshotCode = talent.code || '';
  const snapshotPhoto = talent.photoUrl || talent.coverUrl || null;
  const mediaUrlsToDelete = new Set(collectTalentR2MediaUrls(talent));

  // 2. Permanently remove talent document from Firestore (never touches media_trash)
  await deleteDoc(doc(db, 'talents', talentId));

  // 3. Best-effort cleanup of pending talent_updates linked to this talentId
  try {
    const updatesSnap = await getDocs(
      query(collection(db, 'talent_updates'), where('talentId', '==', talentId))
    );
    if (!updatesSnap.empty) {
      const docs = updatesSnap.docs;
      docs.forEach((d) => {
        collectUpdateMediaUrls(d.data()).forEach((u) => mediaUrlsToDelete.add(u));
      });
      const CHUNK_SIZE = 450;
      for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
        const batch = writeBatch(db);
        docs.slice(i, i + CHUNK_SIZE).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
  } catch (cleanupErr) {
    console.warn(
      `[permanentlyDeleteTalent] Falha ao limpar talent_updates (${talentId}):`,
      cleanupErr
    );
  }

  // 4. Synchronized Cloudflare R2 cleanup (non-blocking if network/endpoint fails)
  if (mediaUrlsToDelete.size > 0) {
    try {
      await deleteMediaFromR2(Array.from(mediaUrlsToDelete));
    } catch (r2Err) {
      console.warn(
        `[permanentlyDeleteTalent] Falha ao remover mídias do R2 (${talentId}):`,
        r2Err
      );
    }
  }

  // 5. Record immutable audit log entry with talent snapshot
  try {
    await logActivity({
      action: 'talent_purged',
      talentId,
      talentName: snapshotName,
      talentCode: snapshotCode,
      talentPhoto: snapshotPhoto,
      details: `${actorName} realizou a exclusão do sistema`,
    });
  } catch {
    // Audit log failure must never block permanent deletion
  }
}

export async function purgeExpiredDeletedTalents(
  talents = [],
  { isAdmin = false } = {}
) {
  if (!isAdmin || !Array.isArray(talents) || talents.length === 0) return;

  const nowMs = Date.now();
  const expired = talents.filter((t) => {
    if (!t?.id || t?.isDeleted !== true || !t?.scheduledDeleteAt) return false;
    const scheduledMs = new Date(t.scheduledDeleteAt).getTime();
    return Number.isFinite(scheduledMs) && scheduledMs <= nowMs;
  });

  if (expired.length === 0) return;

  await Promise.allSettled(
    expired.map(async (talent) => {
      const id = String(talent.id);
      if (purgingTalentIds.has(id)) return;
      purgingTalentIds.add(id);
      try {
        const urls = collectTalentR2MediaUrls(talent);
        await deleteDoc(doc(db, 'talents', id));
        if (urls.length > 0) {
          try {
            await deleteMediaFromR2(urls);
          } catch (r2Err) {
            console.warn(
              `[Purge] Falha ao remover mídias do R2 (${id}):`,
              r2Err
            );
          }
        }
      } catch (err) {
        if (err?.code !== 'permission-denied') {
          console.warn(
            `[Purge] Erro ao remover talento expirado (${id}):`,
            err
          );
        }
      } finally {
        purgingTalentIds.delete(id);
      }
    })
  );
}

export async function deleteTalent(talentId) {
  if (!talentId) {
    throw new Error('ID do talento inválido para exclusão.');
  }
  const talentRef = doc(db, 'talents', String(talentId));
  let mediaUrls = [];
  try {
    const snap = await getDoc(talentRef);
    if (snap.exists()) {
      mediaUrls = collectTalentR2MediaUrls(snap.data());
    }
  } catch (readErr) {
    console.warn(
      `[deleteTalent] Não foi possível ler mídias antes da exclusão (${talentId}):`,
      readErr
    );
  }
  await deleteDoc(talentRef);
  if (mediaUrls.length > 0) {
    try {
      await deleteMediaFromR2(mediaUrls);
    } catch (r2Err) {
      console.warn(
        `[deleteTalent] Falha ao remover mídias do R2 (${talentId}):`,
        r2Err
      );
    }
  }
}

export async function deleteTalentsBatch(talentIds = []) {
  const uniqueIds = Array.from(
    new Set((Array.isArray(talentIds) ? talentIds : []).filter(Boolean).map(String))
  );
  if (uniqueIds.length === 0) return;

  const collectedUrls = new Set();
  await Promise.allSettled(
    uniqueIds.map(async (id) => {
      try {
        const snap = await getDoc(doc(db, 'talents', id));
        if (snap.exists()) {
          collectTalentR2MediaUrls(snap.data()).forEach((u) =>
            collectedUrls.add(u)
          );
        }
      } catch {
        // Best-effort media collection before batch delete
      }
    })
  );

  // Firestore writeBatch supports up to 500 operations per batch
  const CHUNK_SIZE = 450;
  for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
    const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((id) => {
      batch.delete(doc(db, 'talents', id));
    });
    await batch.commit();
  }

  if (collectedUrls.size > 0) {
    try {
      await deleteMediaFromR2(Array.from(collectedUrls));
    } catch (r2Err) {
      console.warn(
        '[deleteTalentsBatch] Falha ao remover mídias do R2 em lote:',
        r2Err
      );
    }
  }
}

export async function updateTalentStatus(talentId, newStatus = 'Inativo') {
  if (!talentId) {
    throw new Error('ID do talento inválido para atualização de status.');
  }

  const normalizedStatus = String(newStatus || 'Inativo').trim() || 'Inativo';
  const statusOption = STATUS_OPTIONS.find(
    (item) => item.label.toLowerCase() === normalizedStatus.toLowerCase()
  );

  const talentRef = doc(db, 'talents', String(talentId));
  const payload = {
    status: normalizedStatus,
    'overview.info.status': normalizedStatus,
    updatedAt: serverTimestamp(),
    updatedAtIso: new Date().toISOString(),
  };

  if (statusOption?.value) {
    payload['personal.status'] = statusOption.value;
  }

  await updateDoc(talentRef, payload);
}

function parseInviteSnapshotState(inviteData) {
  if (!inviteData) return null;
  const rawMax = Number(inviteData.maxUses);
  const maxUses =
    Number.isInteger(rawMax) && rawMax >= 1 ? Math.min(rawMax, 200) : 1;
  const rawUses = Number(inviteData.usesCount);
  const usesCount =
    Number.isInteger(rawUses) && rawUses >= 0
      ? rawUses
      : inviteData.status === 'used'
      ? maxUses
      : 0;
  const expMs =
    typeof inviteData.expiresAt?.toMillis === 'function'
      ? inviteData.expiresAt.toMillis()
      : typeof inviteData.expiresAt?.toDate === 'function'
      ? inviteData.expiresAt.toDate().getTime()
      : typeof inviteData.expiresAt?.seconds === 'number'
      ? inviteData.expiresAt.seconds * 1000
      : new Date(inviteData.expiresAt || 0).getTime();

  return { maxUses, usesCount, expMs };
}

function assertInviteUsable(snap) {
  if (!snap.exists()) {
    throw new Error(
      'Convite inválido ou não encontrado. Solicite um novo link à agência.'
    );
  }
  const data = snap.data() || {};
  if (data.status === 'revoked') {
    throw new Error(
      'Este convite foi encerrado pela agência. Solicite um novo link.'
    );
  }
  const state = parseInviteSnapshotState(data);
  if (data.status === 'used' || state.usesCount >= state.maxUses) {
    const err = new Error(
      'Este convite já atingiu o limite de envios liberados.'
    );
    err.code = 'invite-exhausted';
    throw err;
  }
  if (!Number.isFinite(state.expMs) || state.expMs <= Date.now()) {
    throw new Error(
      'Este convite expirou. Solicite um novo link à agência.'
    );
  }
  return state;
}

export async function createPublicTalentFromFichaOnline({
  formData,
  profilePhotoFile = null,
  galleryItems = [],
  unit = 'ÉVORA MODELS',
  inviteToken,
  inviteRecipientName = '',
  inviteBatchLabel = '',
  inviteMaxUses = 1,
  inviteNameMismatch = false,
  onProgress,
}) {
  const cleanInviteToken = String(inviteToken || '').trim();
  if (!cleanInviteToken) {
    throw new Error(
      'Convite exclusivo ausente ou inválido. Solicite um novo link à agência.'
    );
  }

  const inviteRef = doc(db, 'talent_invites', cleanInviteToken);
  const preflightSnap = await getDoc(inviteRef);
  assertInviteUsable(preflightSnap);

  const trimmedUnit = String(unit || '').trim() || 'ÉVORA MODELS';
  const [unitFirst, ...unitRest] = trimmedUnit.split(' ');
  const officeName = unitFirst || 'ÉVORA';
  const officeSubtitle = unitRest.join(' ') || 'MODELS';

  const itemsToUpload = Array.isArray(galleryItems) ? galleryItems : [];
  const totalUploads =
    (profilePhotoFile instanceof File ? 1 : 0) +
    itemsToUpload.filter((item) => item?.file instanceof File).length;
  let completedUploads = 0;

  onProgress?.({
    stage: totalUploads > 0 ? 'uploading' : 'saving',
    completed: 0,
    total: totalUploads,
  });

  let dedicatedProfileUrl = null;
  if (profilePhotoFile instanceof File) {
    dedicatedProfileUrl = await uploadMediaToR2(profilePhotoFile);
    completedUploads += 1;
    onProgress?.({
      stage: 'uploading',
      completed: completedUploads,
      total: totalUploads,
    });
  }

  const galleryMedia = [];
  for (const item of itemsToUpload) {
    if (item?.file instanceof File) {
      const url = await uploadMediaToR2(item.file);
      completedUploads += 1;
      onProgress?.({
        stage: 'uploading',
        completed: completedUploads,
        total: totalUploads,
      });
      galleryMedia.push({
        id: item.id,
        name: item.name || item.file.name,
        category: item.category || 'Polaroid / Snap',
        sizeKB: item.sizeKB || Math.round(item.file.size / 1024),
        mimeType: item.mimeType || item.file.type || 'image/jpeg',
        url,
      });
    } else if (item?.url) {
      galleryMedia.push({
        id: item.id,
        name: item.name || 'Imagem',
        category: item.category || 'Polaroid / Snap',
        sizeKB: item.sizeKB || 0,
        mimeType: item.mimeType || 'image/jpeg',
        url: item.url,
      });
    }
  }

  onProgress?.({
    stage: 'saving',
    completed: totalUploads,
    total: totalUploads,
  });

  const galleryUrls = galleryMedia.map((m) => m.url).filter(Boolean);
  const photoUrl = dedicatedProfileUrl || galleryUrls[0] || null;
  const nowIso = new Date().toISOString();
  const tempSeed = Math.random().toString(36).slice(2, 6).toUpperCase();
  const generatedCode = `FO-${tempSeed}`;

  const normalizedForm = {
    ...formData,
    personal: {
      ...(formData?.personal || {}),
      status: '-1',
      office: trimmedUnit.toUpperCase() === 'ÉVORA MODELS' ? '2848' : '0',
    },
  };

  const baseFields = buildTalentDocumentFields({
    talentId: tempSeed,
    formData: normalizedForm,
    photoUrl,
    galleryMedia,
    galleryUrls,
    nowIso,
  });

  const { id: _discardId, ...fieldsWithoutId } = baseFields;

  const freshInviteSnap = await getDoc(inviteRef);
  const freshState = assertInviteUsable(freshInviteSnap);
  const resolvedMaxUses = freshState.maxUses || Number(inviteMaxUses) || 1;
  const nextUsesCount = freshState.usesCount + 1;
  const nextInviteStatus = nextUsesCount >= resolvedMaxUses ? 'used' : 'active';
  const cleanBatchLabel = String(inviteBatchLabel || '').trim();

  const docPayload = {
    ...fieldsWithoutId,
    code: generatedCode,
    unit: trimmedUnit,
    officeName,
    officeSubtitle,
    status: 'Stand by',
    source: 'ficha_online',
    inviteToken: cleanInviteToken,
    inviteRecipientName: String(inviteRecipientName || '').trim(),
    inviteBatchLabel: cleanBatchLabel || null,
    inviteMaxUses: resolvedMaxUses,
    inviteNameMismatch: resolvedMaxUses > 1 ? false : Boolean(inviteNameMismatch),
    overview: {
      ...fieldsWithoutId.overview,
      info: {
        ...fieldsWithoutId.overview?.info,
        codigo: generatedCode,
        unidade: trimmedUnit,
        status: 'Stand by',
      },
    },
    createdAtIso: nowIso,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const newTalentRef = doc(collection(db, 'talents'));
  const submittedFullName =
    String(docPayload.fullName || docPayload.stageName || '').trim() ||
    'Novo Talento';

  const batch = writeBatch(db);
  batch.set(newTalentRef, docPayload);
  batch.update(inviteRef, {
    status: nextInviteStatus,
    usesCount: increment(1),
    usedAt: serverTimestamp(),
    lastUsedAt: serverTimestamp(),
    usedByTalentId: newTalentRef.id,
    submittedName: submittedFullName,
  });
  await batch.commit();

  try {
    await logActivity({
      action: 'ficha_online',
      talentId: newTalentRef.id,
      talentName: docPayload.stageName || docPayload.fullName || 'Novo Talento',
      talentCode: docPayload.code || '',
      talentPhoto: docPayload.photoUrl || null,
      details:
        resolvedMaxUses > 1
          ? `Enviou cadastro pela Ficha Online (${nextUsesCount}/${resolvedMaxUses}${
              cleanBatchLabel ? ` • ${cleanBatchLabel}` : ''
            })`
          : 'Enviou cadastro pela Ficha Online',
      actorOverride: 'Ficha Online (Público)',
    });
  } catch {
    // Audit log failure must never break public submission
  }

  return { id: newTalentRef.id, ...docPayload };
}

function normalizeCsvText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function parseCsvMeasurementNumber(raw, isHeight = false) {
  if (!raw) return '';
  const cleaned = String(raw)
    .toLowerCase()
    .replace(/cm|kg|m/g, '')
    .replace(',', '.')
    .replace(/[^0-9.]/g, '')
    .trim();
  if (!cleaned) return '';
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (isHeight && num > 1 && num < 2.5) {
    return String(Math.round(num * 100));
  }
  return String(Math.round(num));
}

function parseCsvBirthDate(raw) {
  const str = String(raw || '').trim();
  if (!str) return { birthDay: '', birthMonth: '', birthYear: '' };

  // YYYY-MM-DD
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return {
      birthYear: isoMatch[1],
      birthMonth: isoMatch[2].padStart(2, '0'),
      birthDay: isoMatch[3].padStart(2, '0'),
    };
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const brMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (brMatch) {
    return {
      birthDay: brMatch[1].padStart(2, '0'),
      birthMonth: brMatch[2].padStart(2, '0'),
      birthYear: brMatch[3],
    };
  }

  return { birthDay: '', birthMonth: '', birthYear: '' };
}

function matchOptionValue(options, rawValue, fallback = '') {
  const target = normalizeCsvText(rawValue);
  if (!target) return fallback;
  const exact = options.find(
    (opt) =>
      normalizeCsvText(opt.label) === target ||
      normalizeCsvText(opt.value) === target
  );
  if (exact) return exact.value;
  const partial = options.find((opt) =>
    normalizeCsvText(opt.label).includes(target)
  );
  return partial ? partial.value : fallback;
}

export async function importTalentsBatch(talentsArray = [], onProgress) {
  if (!auth.currentUser) {
    throw new Error('Usuário não autenticado para importar talentos.');
  }

  const list = Array.isArray(talentsArray) ? talentsArray : [];
  const totalCount = list.length;
  if (totalCount === 0) {
    return { importedCount: 0, totalCount: 0 };
  }

  const CHUNK_SIZE = 400;
  let importedCount = 0;

  for (let i = 0; i < totalCount; i += CHUNK_SIZE) {
    const chunk = list.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    const nowIso = new Date().toISOString();

    chunk.forEach((item) => {
      const talentRef = doc(collection(db, 'talents'));
      const talentId = talentRef.id;
      const trimmedUnit = String(item.unit || '').trim() || 'ÉVORA MODELS';
      const [unitFirst, ...unitRest] = trimmedUnit.split(' ');
      const officeName = unitFirst || 'ÉVORA';
      const officeSubtitle = unitRest.join(' ') || 'MODELS';

      const statusLabel = item.status === 'Stand by' ? 'Stand by' : 'Ativo';
      const statusValue = statusLabel === 'Stand by' ? '-1' : '1';

      const categoryTokens = String(item.categories || 'Modelo')
        .split(/[,;/|]+/)
        .map((c) => c.trim())
        .filter(Boolean);
      const mappedCategories = categoryTokens
        .map((token) => matchOptionValue(CATEGORY_OPTIONS, token))
        .filter(Boolean);
      const finalCategoryCodes =
        mappedCategories.length > 0 ? mappedCategories : ['1'];

      const genderValue = matchOptionValue(GENDER_OPTIONS, item.gender, 'woman');
      const genderIdentity =
        genderValue === 'man'
          ? 'Male'
          : genderValue === 'woman'
          ? 'Female'
          : 'NonBinary';

      const { birthDay, birthMonth, birthYear } = parseCsvBirthDate(
        item.birthDate
      );

      const formData = {
        personal: {
          office: trimmedUnit.toUpperCase() === 'ÉVORA MODELS' ? '2848' : '0',
          categories: finalCategoryCodes,
          tag: '0',
          status: statusValue,
          gender: genderValue,
          genderIdentity,
          pronoun: genderValue === 'man' ? 'ele_dele' : 'ela_dela',
          stageName: item.artisticName || item.fullName || 'Talento Importado',
          fullName: item.fullName || item.artisticName || 'Talento Importado',
          birthDay,
          birthMonth,
          birthYear,
          ethnicity: '',
          nationality: 'BR',
          birthCity: '',
          languages: [{ id: 1, language: 'PT', level: 'native' }],
          country: 'BR',
          state: item.state || '',
          city: item.city || '',
          currentAddress: '',
          street: '',
          streetNumber: '',
          neighborhood: '',
          zipCode: '',
          email: item.email || '',
          altEmails: [],
          phones: item.phone
            ? [
                {
                  id: 1,
                  type: 'Celular',
                  ddi: '+55',
                  number: item.phone,
                  notes: 'Importado CSV',
                },
              ]
            : [],
          socials: {
            instagram: item.instagram || '',
            tiktok: item.tiktok || '',
            youtube: '',
            facebook: '',
            modelsDotCom: '',
          },
          packageNotes: '',
          relatedContacts: [],
        },
        measurements: {
          height: parseCsvMeasurementNumber(item.height, true),
          weight: parseCsvMeasurementNumber(item.weight, false),
          bust: parseCsvMeasurementNumber(item.bust, false),
          waist: parseCsvMeasurementNumber(item.waist, false),
          hips: parseCsvMeasurementNumber(item.hips, false),
          eyes: matchOptionValue(EYES_OPTIONS, item.eyes, ''),
          hairColor: matchOptionValue(HAIR_COLOR_OPTIONS, item.hair, ''),
          hairDye: 'natural',
          hairLength: '',
          hairType: '',
          shirt: '',
          mannequin: String(item.clothingSize || '').trim(),
          shoes: String(item.shoeSize || '').trim(),
          skinTone: '',
          hasScar: 'no',
          scarNotes: '',
          scars: '',
          hasTattoo: 'no',
          tattooNotes: '',
          hasPiercing: 'no',
          piercingNotes: '',
          hasBirthmark: 'no',
          birthmarkNotes: '',
          birthmarks: '',
          hasBodyRestriction: 'no',
          bodyRestrictionNotes: '',
          bodyRestrictions: '',
          hasFoodRestriction: 'no',
          foodRestrictionNotes: '',
          toplessRestriction: 'no',
          fullNudityRestriction: 'no',
        },
        skills: {
          sport: [],
          drive_pilot: [],
          music: [],
          other_skills: [],
        },
        career: {
          careerNotes: '',
          motherAgency: trimmedUnit,
          startYear: '',
        },
        admin: {
          maritalStatus: '',
          children: '',
          rg: '',
          cpf: '',
          invoicesAsCompany: '',
          municipalRegistration: '',
          imageRightsAuthorized: 'no',
          drtActor: '',
          drtModel: '',
          drtPresenter: '',
        },
        bankAccounts: [],
      };

      const customCode =
        String(item.code || '').trim() ||
        `EV-${talentId.slice(0, 4).toUpperCase()}`;

      const baseFields = buildTalentDocumentFields({
        talentId,
        formData,
        photoUrl: item.photoUrl || null,
        galleryMedia: [],
        galleryUrls: [],
        nowIso,
      });

      const docPayload = {
        ...baseFields,
        code: customCode,
        unit: trimmedUnit,
        officeName,
        officeSubtitle,
        status: statusLabel,
        source: 'csv_import',
        overview: {
          ...baseFields.overview,
          info: {
            ...baseFields.overview?.info,
            codigo: customCode,
            unidade: trimmedUnit,
            status: statusLabel,
          },
        },
        createdAtIso: nowIso,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      batch.set(talentRef, docPayload);
    });

    await batch.commit();
    importedCount += chunk.length;
    onProgress?.(importedCount, totalCount);
  }

  return { importedCount, totalCount };
}
