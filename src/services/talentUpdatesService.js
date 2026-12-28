import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { deleteMediaFromR2, uploadMediaToR2 } from './storageService';
import { logActivity } from './auditLogService';
import {
  EYES_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIR_LENGTH_OPTIONS,
  HAIR_TYPE_OPTIONS,
} from '../data/talentFormOptions';

function lookupLabel(options, value, fallback = '') {
  const match = options.find((opt) => String(opt.value) === String(value));
  return match ? match.label : fallback;
}

export const POLA_SLOT_DEFS = [
  {
    key: 'frente',
    label: 'Frente',
    subtitle: 'Corpo inteiro de frente',
  },
  {
    key: 'costas',
    label: 'Costas',
    subtitle: 'Corpo inteiro de costas',
  },
  {
    key: 'ladoEsquerdo',
    label: 'Lado Esquerdo',
    subtitle: 'Perfil lateral esquerdo',
  },
  {
    key: 'ladoDireito',
    label: 'Lado Direito',
    subtitle: 'Perfil lateral direito',
  },
];

export const MEASUREMENT_FIELD_META = {
  height: { label: 'Altura' },
  weight: { label: 'Peso' },
  bust: { label: 'Busto / Tórax' },
  waist: { label: 'Cintura' },
  hips: { label: 'Quadril' },
  eyes: { label: 'Olhos' },
  hairColor: { label: 'Cabelo' },
  hairDye: { label: 'Cor de Cabelo' },
  hairLength: { label: 'Tamanho do Cabelo' },
  hairType: { label: 'Tipo de Cabelo' },
  shirt: { label: 'Camisa' },
  mannequin: { label: 'Manequim' },
  shoes: { label: 'Sapato' },
};

export function formatMeasurementDisplay(field, value) {
  if (value === null || value === undefined || value === '') return '';
  const str = String(value).trim();
  if (!str) return '';

  switch (field) {
    case 'height':
    case 'bust':
    case 'waist':
    case 'hips':
      return `${str} cm`;
    case 'weight':
      return `${str} kg`;
    case 'eyes':
      return lookupLabel(EYES_OPTIONS, str, str);
    case 'hairColor':
      return lookupLabel(HAIR_COLOR_OPTIONS, str, str);
    case 'hairLength':
      return lookupLabel(HAIR_LENGTH_OPTIONS, str, str);
    case 'hairType':
      return lookupLabel(HAIR_TYPE_OPTIONS, str, str);
    default:
      return str;
  }
}

export function buildPolasShareUrl({ talent = null, unit = 'ÉVORA MODELS' } = {}) {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const trimmedUnit = String(unit || '').trim();
  const params = new URLSearchParams();

  if (talent?.id) {
    const rawName =
      talent.artisticName || talent.stageName || talent.fullName || talent.name || '';
    if (rawName.trim()) {
      params.set('nome', rawName.trim());
    }

    const rawGender = String(
      talent.attributes?.gender ||
        talent.personal?.gender ||
        talent.genero ||
        talent.gender ||
        ''
    )
      .trim()
      .toLowerCase();

    if (rawGender.includes('masc') || rawGender === 'man') {
      params.set('genero', 'masculino');
    } else if (rawGender.includes('fem') || rawGender === 'woman') {
      params.set('genero', 'feminino');
    }
  }

  if (trimmedUnit && trimmedUnit.toUpperCase() !== 'ÉVORA MODELS') {
    params.set('unidade', trimmedUnit);
  }

  const basePath = talent?.id
    ? `/atualizar-polas/${encodeURIComponent(talent.id)}`
    : '/atualizar-polas';

  const qs = params.toString();
  return `${origin}${basePath}${qs ? `?${qs}` : ''}`;
}

function extractTalentWhatsappDigits(talent) {
  if (!talent || typeof talent !== 'object') return '';
  const candidates = [];

  if (Array.isArray(talent.personal?.phones)) {
    talent.personal.phones.forEach((p) => {
      if (p?.number) candidates.push(`${p.ddi || ''}${p.number}`);
    });
  }
  if (talent.attributes?.phone) candidates.push(talent.attributes.phone);
  if (talent.overview?.info?.telefone) candidates.push(talent.overview.info.telefone);
  if (talent.phone) candidates.push(talent.phone);

  for (let i = 0; i < candidates.length; i += 1) {
    const digits = String(candidates[i] || '').replace(/\D/g, '');
    if (digits.length < 8) continue;
    return digits.startsWith('55') && digits.length >= 12
      ? digits
      : `55${digits}`;
  }
  return '';
}

export function buildPolasWhatsappUrl({
  talent = null,
  unit = 'ÉVORA MODELS',
} = {}) {
  const shareUrl = buildPolasShareUrl({ talent, unit });
  const rawName =
    talent?.artisticName || talent?.stageName || talent?.fullName || '';
  const greeting = rawName
    ? `Olá, ${rawName.trim()}!`
    : 'Olá!';
  const text = `${greeting} Para manter seu material atualizado na agência, envie suas medidas recentes e Polas da semana pelo link abaixo:\n\n${shareUrl}`;
  const phoneDigits = extractTalentWhatsappDigits(talent);
  return phoneDigits
    ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export async function submitTalentPolasUpdate({
  talentId = null,
  talentName = '',
  instagram = '',
  unit = 'ÉVORA MODELS',
  measurements = {},
  polaSlots = null,
  polaFiles = [],
  notes = '',
  onProgress,
}) {
  let uploadedUrls = [];
  let structuredPolaSlots = null;

  if (polaSlots && typeof polaSlots === 'object') {
    const slotEntriesToUpload = POLA_SLOT_DEFS.map((def) => ({
      key: def.key,
      file: polaSlots[def.key] instanceof File ? polaSlots[def.key] : null,
    }));

    const filledEntries = slotEntriesToUpload.filter((entry) => Boolean(entry.file));
    const total = filledEntries.length;
    onProgress?.({
      stage: total > 0 ? 'uploading' : 'saving',
      completed: 0,
      total,
    });

    const uploadedBySlot = {
      frente: null,
      costas: null,
      ladoDireito: null,
      ladoEsquerdo: null,
    };

    let completed = 0;
    for (const entry of slotEntriesToUpload) {
      if (!entry.file) continue;
      const url = await uploadMediaToR2(entry.file, 'polas');
      uploadedBySlot[entry.key] = url;
      uploadedUrls.push(url);
      completed += 1;
      onProgress?.({
        stage: 'uploading',
        completed,
        total,
      });
    }

    structuredPolaSlots = uploadedBySlot;
    onProgress?.({ stage: 'saving', completed: total, total });
  } else {
    const filesToUpload = Array.isArray(polaFiles)
      ? polaFiles.filter((item) => item?.file instanceof File).slice(0, 6)
      : [];

    const total = filesToUpload.length;
    onProgress?.({
      stage: total > 0 ? 'uploading' : 'saving',
      completed: 0,
      total,
    });

    for (let i = 0; i < filesToUpload.length; i++) {
      const url = await uploadMediaToR2(filesToUpload[i].file, 'polas');
      uploadedUrls.push(url);
      onProgress?.({
        stage: 'uploading',
        completed: i + 1,
        total,
      });
    }

    onProgress?.({ stage: 'saving', completed: total, total });
  }

  const onlyFilledMeasurements = {};
  Object.entries(measurements || {}).forEach(([key, val]) => {
    if (val !== null && val !== undefined && String(val).trim() !== '') {
      onlyFilledMeasurements[key] = String(val).trim();
    }
  });

  const nowIso = new Date().toISOString();
  const payload = {
    talentId: talentId ? String(talentId) : null,
    talentName: String(talentName || '').trim(),
    instagram: String(instagram || '').trim(),
    unit: String(unit || 'ÉVORA MODELS').trim() || 'ÉVORA MODELS',
    measurements: onlyFilledMeasurements,
    polas: uploadedUrls,
    ...(structuredPolaSlots ? { polaSlots: structuredPolaSlots } : {}),
    notes: String(notes || '').trim(),
    status: 'pending',
    source: 'ficha_polas_medidas',
    createdAtIso: nowIso,
    createdAt: serverTimestamp(),
  };

  const ref = await addDoc(collection(db, 'talent_updates'), payload);
  const measCount = Object.keys(onlyFilledMeasurements).length;
  const polasCount = uploadedUrls.length;
  const summaryParts = [];
  if (measCount > 0) {
    summaryParts.push(`${measCount} ${measCount === 1 ? 'medida' : 'medidas'}`);
  }
  if (polasCount > 0) {
    summaryParts.push(`${polasCount} ${polasCount === 1 ? 'pola' : 'polas'}`);
  }
  await logActivity({
    action: 'pola_submitted',
    talentId: talentId ? String(talentId) : '',
    talentName: String(talentName || '').trim() || 'Talento',
    talentCode: '',
    talentPhoto: uploadedUrls[0] || null,
    details:
      summaryParts.length > 0
        ? `Enviou atualização semanal (${summaryParts.join(' e ')})`
        : 'Enviou atualização semanal de Polas & Medidas',
    actorOverride: 'Atualização de Polas (Talento)',
  });
  return { id: ref.id, ...payload };
}

function normalizeTimestampMs(docData) {
  if (typeof docData?.createdAt?.toMillis === 'function') {
    return docData.createdAt.toMillis();
  }
  if (docData?.createdAtIso) {
    const ms = Date.parse(docData.createdAtIso);
    if (!Number.isNaN(ms)) return ms;
  }
  return 0;
}

export function subscribeToPendingTalentUpdates(onData, onError) {
  if (!auth.currentUser) {
    onData?.([]);
    return () => {};
  }

  const updatesQuery = query(
    collection(db, 'talent_updates'),
    where('status', '==', 'pending')
  );

  return onSnapshot(
    updatesQuery,
    (snapshot) => {
      const items = snapshot.docs
        .map((snap) => {
          const data = snap.data() || {};
          return {
            id: snap.id,
            ...data,
            createdAtMs: normalizeTimestampMs(data),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function applyTalentUpdate({ updateItem, targetTalent }) {
  if (!updateItem?.id || !targetTalent?.id) {
    throw new Error('Selecione um talento válido para aplicar a atualização.');
  }

  const incomingMeas = updateItem.measurements || {};
  const mergedMeasurements = {
    ...(targetTalent.measurements || {}),
    ...incomingMeas,
  };

  const existingAttrs = targetTalent.attributes || {};
  const nextEyesLabel = incomingMeas.eyes
    ? lookupLabel(EYES_OPTIONS, incomingMeas.eyes, existingAttrs.eyesLabel || '—')
    : existingAttrs.eyesLabel || '—';
  const nextHairLabel = incomingMeas.hairColor
    ? lookupLabel(
        HAIR_COLOR_OPTIONS,
        incomingMeas.hairColor,
        existingAttrs.hairLabel || '—'
      )
    : existingAttrs.hairLabel || '—';
  const nextHairLength = incomingMeas.hairLength
    ? lookupLabel(
        HAIR_LENGTH_OPTIONS,
        incomingMeas.hairLength,
        existingAttrs.hairLength || ''
      )
    : existingAttrs.hairLength || '';
  const nextHairTypeLabel = incomingMeas.hairType
    ? lookupLabel(
        HAIR_TYPE_OPTIONS,
        incomingMeas.hairType,
        existingAttrs.hairTypeLabel || ''
      )
    : existingAttrs.hairTypeLabel || '';

  const mergedAttributes = {
    ...existingAttrs,
    eyes: incomingMeas.eyes || existingAttrs.eyes || '',
    eyesLabel: nextEyesLabel,
    hair: incomingMeas.hairColor || existingAttrs.hair || '',
    hairLabel: nextHairLabel,
    hairLength: nextHairLength,
    hairKind: incomingMeas.hairType || existingAttrs.hairKind || '',
    hairTypeLabel: nextHairTypeLabel,
    shirt: incomingMeas.shirt || existingAttrs.shirt || '',
    manequim:
      incomingMeas.mannequin ||
      incomingMeas.manequim ||
      existingAttrs.manequim ||
      targetTalent.manequim ||
      '',
    sapato: incomingMeas.shoes || existingAttrs.sapato || '',
    height: incomingMeas.height
      ? Number(incomingMeas.height)
      : existingAttrs.height ?? null,
    weight: incomingMeas.weight
      ? Number(incomingMeas.weight)
      : existingAttrs.weight ?? null,
  };

  const existingOverview = targetTalent.overview || {};
  const existingInfo = existingOverview.info || {};

  const mergedInfo = {
    ...existingInfo,
    altura: mergedMeasurements.height
      ? `${mergedMeasurements.height} cm`
      : existingInfo.altura || '—',
    peso: mergedMeasurements.weight
      ? `${mergedMeasurements.weight} kg`
      : existingInfo.peso || '—',
    busto: mergedMeasurements.bust
      ? `${mergedMeasurements.bust} cm`
      : existingInfo.busto || '—',
    cintura: mergedMeasurements.waist
      ? `${mergedMeasurements.waist} cm`
      : existingInfo.cintura || '—',
    quadril: mergedMeasurements.hips
      ? `${mergedMeasurements.hips} cm`
      : existingInfo.quadril || '—',
    olhos: nextEyesLabel,
    cabelo: nextHairLabel,
    manequim:
      mergedMeasurements.mannequin ||
      mergedMeasurements.manequim ||
      targetTalent.manequim ||
      existingInfo.manequim ||
      '—',
    sapato: mergedMeasurements.shoes || existingInfo.sapato || '—',
  };

  const nowIso = new Date().toISOString();
  const incomingPolas = Array.isArray(updateItem.polas)
    ? updateItem.polas.filter(Boolean)
    : [];

  const existingSnaps = Array.isArray(existingOverview.snaps)
    ? existingOverview.snaps
    : [];
  const nextSnaps = [...existingSnaps];

  const existingPolas = Array.isArray(targetTalent.polas)
    ? targetTalent.polas
    : [];
  const nextPolas = [...existingPolas];

  const existingRegistroPolas = Array.isArray(targetTalent.registroPolas)
    ? targetTalent.registroPolas
    : [];
  const nextRegistroPolas = [...existingRegistroPolas];

  const urlAngleMap = {};
  if (updateItem.polaSlots && typeof updateItem.polaSlots === 'object') {
    POLA_SLOT_DEFS.forEach((def) => {
      const slotUrl = updateItem.polaSlots[def.key];
      if (slotUrl) {
        urlAngleMap[slotUrl] = def.label;
      }
    });
  }

  incomingPolas.forEach((url, idx) => {
    const angleLabel = urlAngleMap[url];
    const displayTitle = angleLabel
      ? `Pola Semanal — ${angleLabel}`
      : `Pola Semanal #${idx + 1}`;
    const mediaId = `pola-${updateItem.id}-${idx + 1}`;

    if (!nextSnaps.some((s) => s?.url === url)) {
      nextSnaps.unshift({
        id: mediaId,
        title: displayTitle,
        subtitle: angleLabel ? `Ângulo: ${angleLabel}` : 'Atualização de Polas',
        url,
        status: 'Recente',
      });
    }

    if (!nextPolas.some((p) => (typeof p === 'string' ? p === url : p?.url === url))) {
      nextPolas.unshift({
        url,
        ...(angleLabel ? { angle: angleLabel } : {}),
        uploadedAt: nowIso,
        updateId: updateItem.id,
      });
    }

    if (
      !nextRegistroPolas.some((p) =>
        typeof p === 'string' ? p === url : p?.url === url
      )
    ) {
      nextRegistroPolas.unshift({
        url,
        ...(angleLabel ? { angle: angleLabel } : {}),
        uploadedAt: nowIso,
        updateId: updateItem.id,
      });
    }
  });

  const existingPolaHistory = Array.isArray(targetTalent.polaHistory)
    ? targetTalent.polaHistory
    : [];
  const hasSlotUrls =
    updateItem.polaSlots &&
    typeof updateItem.polaSlots === 'object' &&
    Object.values(updateItem.polaSlots).some(Boolean);
  const nextPolaHistory =
    incomingPolas.length > 0 || hasSlotUrls
      ? [
          {
            id: updateItem.id,
            date: nowIso,
            slots: updateItem.polaSlots || null,
            urls: incomingPolas,
            notes: updateItem.notes || '',
          },
          ...existingPolaHistory.filter((entry) => entry?.id !== updateItem.id),
        ]
      : existingPolaHistory;

  const talentRef = doc(db, 'talents', String(targetTalent.id));
  await updateDoc(talentRef, {
    measurements: mergedMeasurements,
    attributes: mergedAttributes,
    polas: nextPolas,
    registroPolas: nextRegistroPolas,
    polaHistory: nextPolaHistory,
    ...(hasSlotUrls ? { polaSlots: updateItem.polaSlots } : {}),
    'overview.info': mergedInfo,
    'overview.snaps': nextSnaps,
    lastPolasUpdateAtIso: nowIso,
    updatedAtIso: nowIso,
    updatedAt: serverTimestamp(),
  });

  const updateRef = doc(db, 'talent_updates', String(updateItem.id));
  await updateDoc(updateRef, {
    status: 'approved',
    appliedTalentId: String(targetTalent.id),
    appliedAt: serverTimestamp(),
  });

  await logActivity({
    action: 'updated',
    talentId: targetTalent.id,
    talentName:
      targetTalent.stageName ||
      targetTalent.fullName ||
      updateItem.talentName ||
      'Talento',
    talentCode: targetTalent.code || '',
    talentPhoto: targetTalent.photoUrl || targetTalent.coverUrl || null,
    details: 'Aprovou e aplicou atualização semanal de Medidas & Polas',
  });
}

export async function rejectTalentUpdate(updateId) {
  if (!updateId) return;
  const updateRef = doc(db, 'talent_updates', String(updateId));

  const mediaUrlsToDelete = [];
  try {
    const snap = await getDoc(updateRef);
    if (snap.exists()) {
      const data = snap.data() || {};
      const pushUrl = (val) => {
        if (typeof val === 'string' && val.trim()) {
          mediaUrlsToDelete.push(val.trim());
        } else if (val && typeof val === 'object') {
          [val.url, val.src, val.imageUrl].forEach((candidate) => {
            if (typeof candidate === 'string' && candidate.trim()) {
              mediaUrlsToDelete.push(candidate.trim());
            }
          });
        }
      };
      if (Array.isArray(data.polas)) data.polas.forEach(pushUrl);
      if (Array.isArray(data.photos)) data.photos.forEach(pushUrl);
      if (data.polaSlots && typeof data.polaSlots === 'object') {
        Object.values(data.polaSlots).forEach(pushUrl);
      }
    }
  } catch (readErr) {
    console.warn(
      '[rejectTalentUpdate] Não foi possível ler mídias antes de rejeitar:',
      readErr
    );
  }

  await updateDoc(updateRef, {
    status: 'rejected',
    rejectedAt: serverTimestamp(),
  });

  if (mediaUrlsToDelete.length > 0) {
    try {
      await deleteMediaFromR2(mediaUrlsToDelete);
    } catch (r2Err) {
      console.warn(
        '[rejectTalentUpdate] Falha ao remover polas rejeitadas do R2:',
        r2Err
      );
    }
  }
}
