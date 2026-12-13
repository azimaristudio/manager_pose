import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { normalizeEthnicity } from '../constants/ethnicityOptions';

export const ACTIVITY_ACTION_META = {
  deleted: {
    label: 'Excluído',
    filterGroup: 'deleted',
    badgeClass: 'bg-red-500/10 border-red-500/30 text-red-400',
  },
  restored: {
    label: 'Restaurado',
    filterGroup: 'status',
    badgeClass: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
  },
  created: {
    label: 'Criado',
    filterGroup: 'created',
    badgeClass: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
  },
  ficha_online: {
    label: 'Ficha Online',
    filterGroup: 'created',
    badgeClass: 'bg-sky-500/10 border-sky-500/30 text-sky-400',
  },
  pola_submitted: {
    label: 'Polas enviadas',
    filterGroup: 'media',
    badgeClass: 'bg-sky-500/10 border-sky-500/30 text-sky-400',
  },
  status_changed: {
    label: 'Status',
    filterGroup: 'status',
    badgeClass: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
  },
  updated: {
    label: 'Editado',
    filterGroup: 'updated',
    badgeClass: 'bg-[#141417] border-[#27272A] text-[#A1A1AA]',
  },
  media_updated: {
    label: 'Mídia',
    filterGroup: 'media',
    badgeClass: 'bg-[#141417] border-[#27272A] text-[#A1A1AA]',
  },
  media_trashed: {
    label: 'Lixeira',
    filterGroup: 'media',
    badgeClass: 'bg-amber-500/10 border-amber-500/30 text-amber-400',
  },
  media_restored: {
    label: 'Mídia restaurada',
    filterGroup: 'media',
    badgeClass: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
  },
  media_deleted_permanently: {
    label: 'Mídia excluída',
    filterGroup: 'deleted',
    badgeClass: 'bg-red-500/10 border-red-500/30 text-red-400',
  },
};

export function resolveActorName(actorOverride = null) {
  if (typeof actorOverride === 'string' && actorOverride.trim()) {
    return actorOverride.trim();
  }

  const currentUser = auth.currentUser;
  if (currentUser?.displayName && currentUser.displayName.trim()) {
    return currentUser.displayName.trim();
  }

  if (currentUser?.email) {
    const localPart = String(currentUser.email.split('@')[0] || '').trim();
    if (localPart) {
      return localPart
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
  }

  return 'Usuário';
}

export function toActivityDate(log) {
  const candidates = [log?.createdAt, log?.createdAtIso];
  for (let i = 0; i < candidates.length; i += 1) {
    const val = candidates[i];
    if (!val) continue;
    if (typeof val?.toDate === 'function') {
      const d = val.toDate();
      if (d && !Number.isNaN(d.getTime())) return d;
    }
    if (typeof val === 'object' && typeof val.seconds === 'number') {
      const d = new Date(val.seconds * 1000);
      if (!Number.isNaN(d.getTime())) return d;
    }
    if (val instanceof Date && !Number.isNaN(val.getTime())) {
      return val;
    }
    if (typeof val === 'string' || typeof val === 'number') {
      const d = new Date(val);
      if (!Number.isNaN(d.getTime())) return d;
    }
  }
  return null;
}

export function getActivityTimestampMs(log) {
  const date = toActivityDate(log);
  return date ? date.getTime() : 0;
}

export function formatActivityDateTime(log) {
  const date = toActivityDate(log);
  if (!date) return 'Agora';
  const datePart = date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} às ${timePart}`;
}

function stableComparable(value) {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) {
    return value.map(stableComparable);
  }
  if (typeof value === 'object') {
    const sortedKeys = Object.keys(value).sort();
    const out = {};
    sortedKeys.forEach((key) => {
      out[key] = stableComparable(value[key]);
    });
    return out;
  }
  return String(value).trim();
}

function hasFieldChanged(a, b) {
  return JSON.stringify(stableComparable(a)) !== JSON.stringify(stableComparable(b));
}

export function summarizeTalentChanges(previousTalent, nextTalent) {
  if (!previousTalent || !nextTalent) {
    return 'Atualizou informações do perfil';
  }

  const prevStatus = String(previousTalent.status || '').trim();
  const nextStatus = String(nextTalent.status || '').trim();
  const statusChanged = prevStatus !== nextStatus;

  const changedLabels = [];

  if (
    hasFieldChanged(previousTalent.stageName, nextTalent.stageName) ||
    hasFieldChanged(previousTalent.fullName, nextTalent.fullName)
  ) {
    changedLabels.push('Nome');
  }

  if (statusChanged) {
    changedLabels.push('Status');
  }

  if (
    hasFieldChanged(previousTalent.officeName, nextTalent.officeName) ||
    hasFieldChanged(previousTalent.categories, nextTalent.categories)
  ) {
    changedLabels.push('Unidade / Categorias');
  }

  const prevMeasurements = {
    height: previousTalent.attributes?.height || '',
    weight: previousTalent.attributes?.weight || '',
    bust: previousTalent.attributes?.bust || '',
    waist: previousTalent.attributes?.waist || '',
    hips: previousTalent.attributes?.hips || '',
    manequim: previousTalent.attributes?.manequim || '',
    sapato: previousTalent.attributes?.sapato || '',
    shirt: previousTalent.attributes?.shirt || '',
    eyesLabel: previousTalent.attributes?.eyesLabel || '',
    hairLabel: previousTalent.attributes?.hairLabel || '',
    measurements: previousTalent.measurements || {},
  };
  const nextMeasurements = {
    height: nextTalent.attributes?.height || '',
    weight: nextTalent.attributes?.weight || '',
    bust: nextTalent.attributes?.bust || '',
    waist: nextTalent.attributes?.waist || '',
    hips: nextTalent.attributes?.hips || '',
    manequim: nextTalent.attributes?.manequim || '',
    sapato: nextTalent.attributes?.sapato || '',
    shirt: nextTalent.attributes?.shirt || '',
    eyesLabel: nextTalent.attributes?.eyesLabel || '',
    hairLabel: nextTalent.attributes?.hairLabel || '',
    measurements: nextTalent.measurements || {},
  };
  if (hasFieldChanged(prevMeasurements, nextMeasurements)) {
    changedLabels.push('Medidas');
  }

  const prevChars = {
    skinTone: previousTalent.attributes?.skinTone || '',
    ethnicity: normalizeEthnicity(
      previousTalent.attributes?.ethnicity || previousTalent.personal?.ethnicity || ''
    ),
    tattoos: previousTalent.attributes?.tattoos || '',
    piercing: previousTalent.attributes?.piercing || '',
  };
  const nextChars = {
    skinTone: nextTalent.attributes?.skinTone || '',
    ethnicity: normalizeEthnicity(
      nextTalent.attributes?.ethnicity || nextTalent.personal?.ethnicity || ''
    ),
    tattoos: nextTalent.attributes?.tattoos || '',
    piercing: nextTalent.attributes?.piercing || '',
  };
  if (hasFieldChanged(prevChars, nextChars)) {
    changedLabels.push('Características');
  }

  if (
    hasFieldChanged(previousTalent.address, nextTalent.address) ||
    hasFieldChanged(previousTalent.attributes?.city, nextTalent.attributes?.city)
  ) {
    changedLabels.push('Endereço');
  }

  const prevContact = {
    email: previousTalent.attributes?.email || '',
    phone: previousTalent.attributes?.phone || '',
    phones: previousTalent.personal?.phones || [],
    social: previousTalent.social || previousTalent.personal?.social || {},
    instagram: previousTalent.instagram || '',
    tiktok: previousTalent.tiktok || '',
  };
  const nextContact = {
    email: nextTalent.attributes?.email || '',
    phone: nextTalent.attributes?.phone || '',
    phones: nextTalent.personal?.phones || [],
    social: nextTalent.social || nextTalent.personal?.social || {},
    instagram: nextTalent.instagram || '',
    tiktok: nextTalent.tiktok || '',
  };
  if (hasFieldChanged(prevContact, nextContact)) {
    changedLabels.push('Contato');
  }

  if (
    hasFieldChanged(
      previousTalent.emergencyContacts || [],
      nextTalent.emergencyContacts || []
    )
  ) {
    changedLabels.push('Contatos de Emergência');
  }

  if (
    hasFieldChanged(
      previousTalent.paymentInfo || null,
      nextTalent.paymentInfo || null
    )
  ) {
    changedLabels.push('Dados Bancários');
  }

  if (hasFieldChanged(previousTalent.photoUrl || '', nextTalent.photoUrl || '')) {
    changedLabels.push('Foto de Perfil');
  }

  const prevMedia = {
    photos: previousTalent.photos || [],
    galleryMedia: previousTalent.galleryMedia || [],
    curatedPolas: previousTalent.curatedPolas || [],
    composites: previousTalent.composites || [],
  };
  const nextMedia = {
    photos: nextTalent.photos || [],
    galleryMedia: nextTalent.galleryMedia || [],
    curatedPolas: nextTalent.curatedPolas || [],
    composites: nextTalent.composites || [],
  };
  if (hasFieldChanged(prevMedia, nextMedia)) {
    changedLabels.push('Fotos / Mídia');
  }

  if (
    statusChanged &&
    changedLabels.length === 1 &&
    changedLabels[0] === 'Status'
  ) {
    return `Status alterado: ${prevStatus || '—'} → ${nextStatus || '—'}`;
  }

  if (changedLabels.length === 0) {
    return 'Atualizou informações do perfil';
  }

  if (changedLabels.length <= 5) {
    return `Editou: ${changedLabels.join(', ')}`;
  }

  return `Editou: ${changedLabels.slice(0, 4).join(', ')} e +${
    changedLabels.length - 4
  } seções`;
}

export async function logActivity({
  action = 'updated',
  talentId = '',
  talentName = '',
  talentCode = '',
  talentPhoto = null,
  details = '',
  actorOverride = null,
  scheduledDeleteAt = null,
} = {}) {
  try {
    const hasOverride =
      typeof actorOverride === 'string' && actorOverride.trim().length > 0;
    const payload = {
      action: String(action || 'updated').trim() || 'updated',
      talentId: String(talentId || '').trim(),
      talentName: String(talentName || 'Talento').trim() || 'Talento',
      talentCode: String(talentCode || '').trim(),
      talentPhoto:
        typeof talentPhoto === 'string' && talentPhoto.trim()
          ? talentPhoto.trim()
          : null,
      details:
        String(details || '').trim() || 'Atualização registrada',
      actorName: resolveActorName(actorOverride),
      actorEmail: hasOverride ? null : auth.currentUser?.email || null,
      actorUid: hasOverride ? null : auth.currentUser?.uid || null,
      ...(scheduledDeleteAt ? { scheduledDeleteAt } : {}),
      createdAt: serverTimestamp(),
      createdAtIso: new Date().toISOString(),
    };

    const docRef = await addDoc(collection(db, 'activity_logs'), payload);
    return docRef.id;
  } catch (err) {
    console.warn('[AuditLog] Falha ao registrar atividade:', err);
    return null;
  }
}

function normalizeActivityDoc(snap) {
  const data = snap.data() || {};
  return {
    id: snap.id,
    action: data.action || 'updated',
    talentId: data.talentId || '',
    talentName: data.talentName || 'Talento',
    talentCode: data.talentCode || '',
    talentPhoto: data.talentPhoto || null,
    details: data.details || '',
    actorName: data.actorName || 'Usuário',
    actorEmail: data.actorEmail || null,
    actorUid: data.actorUid || null,
    scheduledDeleteAt: data.scheduledDeleteAt || null,
    createdAt: data.createdAt || null,
    createdAtIso: data.createdAtIso || '',
  };
}

export function subscribeToRecentActivityLogs(
  onData,
  onError,
  maxItems = 50
) {
  if (!auth.currentUser) {
    onData?.([]);
    return () => {};
  }

  const logsQuery = query(
    collection(db, 'activity_logs'),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  );

  return onSnapshot(
    logsQuery,
    (snapshot) => {
      const list = snapshot.docs
        .map(normalizeActivityDoc)
        .sort((a, b) => getActivityTimestampMs(b) - getActivityTimestampMs(a));
      onData?.(list);
    },
    (err) => {
      console.error('Erro ao assinar activity_logs:', err);
      onError?.(err);
    }
  );
}

export function subscribeToTalentActivityLogs(
  talentId,
  onData,
  onError,
  maxItems = 80
) {
  if (!talentId || !auth.currentUser) {
    onData?.([]);
    return () => {};
  }

  // Consulta sem orderBy combinado com where para evitar necessidade de índice composto no Firestore
  const talentLogsQuery = query(
    collection(db, 'activity_logs'),
    where('talentId', '==', String(talentId)),
    limit(maxItems)
  );

  return onSnapshot(
    talentLogsQuery,
    (snapshot) => {
      const list = snapshot.docs
        .map(normalizeActivityDoc)
        .sort((a, b) => getActivityTimestampMs(b) - getActivityTimestampMs(a));
      onData?.(list);
    },
    (err) => {
      console.error('Erro ao assinar logs do talento:', err);
      onError?.(err);
    }
  );
}

export function resolveActivityLogTarget(log, talentsById) {
  const talentId = log?.talentId ? String(log.talentId) : '';
  const liveTalent =
    talentId && talentsById instanceof Map ? talentsById.get(talentId) : null;

  if (log?.action === 'deleted') {
    if (liveTalent?.isDeleted === true) {
      const scheduledMs = liveTalent.scheduledDeleteAt
        ? new Date(liveTalent.scheduledDeleteAt).getTime()
        : 0;
      if (Number.isFinite(scheduledMs) && scheduledMs > Date.now()) {
        return {
          mode: 'review_deletion',
          talent: liveTalent,
          pillLabel: liveTalent.deletionConfirmed
            ? 'Exclusão confirmada'
            : 'Exclusão em 24h',
        };
      }
      return { mode: 'purged', talent: null, pillLabel: 'Excluído' };
    }
    if (liveTalent && liveTalent.isDeleted !== true) {
      return { mode: 'open_active', talent: liveTalent, pillLabel: null };
    }
    return { mode: 'purged', talent: null, pillLabel: 'Excluído' };
  }

  if (liveTalent?.isDeleted === true) {
    const scheduledMs = liveTalent.scheduledDeleteAt
      ? new Date(liveTalent.scheduledDeleteAt).getTime()
      : 0;
    if (Number.isFinite(scheduledMs) && scheduledMs > Date.now()) {
      return {
        mode: 'review_deletion',
        talent: liveTalent,
        pillLabel: liveTalent.deletionConfirmed
          ? 'Exclusão confirmada'
          : 'Exclusão em 24h',
      };
    }
    return { mode: 'purged', talent: null, pillLabel: null };
  }

  if (liveTalent) {
    return { mode: 'open_active', talent: liveTalent, pillLabel: null };
  }

  if (talentId) {
    return { mode: 'navigate', talent: null, pillLabel: null };
  }

  return { mode: 'none', talent: null, pillLabel: null };
}
