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
  // Pending / Action Required (Amber — reserved exclusively for items requiring booker review)
  ficha_online: {
    label: 'Ficha Online',
    filterGroup: 'created',
    variant: 'pending',
    iconName: 'Clock',
    badgeClass: 'bg-amber-500/10 text-amber-400 border border-amber-500/35',
  },
  pola_submitted: {
    label: 'Polas enviadas',
    filterGroup: 'media',
    variant: 'pending',
    iconName: 'Clock',
    badgeClass: 'bg-amber-500/10 text-amber-400 border border-amber-500/35',
  },
  stand_by: {
    label: 'Stand by',
    filterGroup: 'status',
    variant: 'pending',
    iconName: 'Clock',
    badgeClass: 'bg-amber-500/10 text-amber-400 border border-amber-500/35',
  },

  // Reversible Media Trash (Soft Rose + dashed border)
  media_trashed: {
    label: 'Lixeira',
    filterGroup: 'media',
    variant: 'trash',
    iconName: 'Trash2',
    badgeClass:
      'bg-rose-500/10 text-rose-300 border border-dashed border-rose-500/45',
  },
  package_trashed: {
    label: 'Lixeira',
    filterGroup: 'deleted',
    variant: 'trash',
    iconName: 'Trash2',
    badgeClass:
      'bg-rose-500/10 text-rose-300 border border-dashed border-rose-500/45',
  },

  // Permanent Deletion & 24h Talent Quarantine (Stronger Red + solid border)
  deleted: {
    label: 'Excluído',
    filterGroup: 'deleted',
    variant: 'danger',
    iconName: 'AlertTriangle',
    badgeClass: 'bg-red-500/15 text-red-400 border border-red-500/45',
  },
  talent_deleted: {
    label: 'Excluído',
    filterGroup: 'deleted',
    variant: 'danger',
    iconName: 'AlertTriangle',
    badgeClass: 'bg-red-500/15 text-red-400 border border-red-500/45',
  },
  talent_purged: {
    label: 'Exclusão definitiva',
    filterGroup: 'deleted',
    variant: 'danger',
    iconName: 'AlertTriangle',
    badgeClass: 'bg-red-500/15 text-red-400 border border-red-500/45',
  },
  media_deleted_permanently: {
    label: 'Exclusão permanente',
    filterGroup: 'deleted',
    variant: 'danger',
    iconName: 'AlertTriangle',
    badgeClass: 'bg-red-500/15 text-red-400 border border-red-500/45',
  },
  media_expired: {
    label: 'Expirada',
    filterGroup: 'deleted',
    variant: 'danger',
    iconName: 'AlertTriangle',
    badgeClass: 'bg-red-500/15 text-red-400 border border-red-500/45',
  },
  package_purged: {
    label: 'Exclusão definitiva',
    filterGroup: 'deleted',
    variant: 'danger',
    iconName: 'AlertTriangle',
    badgeClass: 'bg-red-500/15 text-red-400 border border-red-500/45',
  },
  package_expired: {
    label: 'Exclusão definitiva',
    filterGroup: 'deleted',
    variant: 'danger',
    iconName: 'AlertTriangle',
    badgeClass: 'bg-red-500/15 text-red-400 border border-red-500/45',
  },

  // Status Transitions (Subtle Sky / Slate-Blue)
  status_changed: {
    label: 'Status',
    filterGroup: 'status',
    variant: 'status',
    iconName: 'ArrowLeftRight',
    badgeClass: 'bg-sky-500/10 text-sky-300 border border-sky-500/30',
  },

  // Positive / Recovery / Creation (Emerald)
  restored: {
    label: 'Restaurado',
    filterGroup: 'status',
    variant: 'positive',
    iconName: 'RotateCcw',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/35',
  },
  talent_restored: {
    label: 'Restaurado',
    filterGroup: 'status',
    variant: 'positive',
    iconName: 'RotateCcw',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/35',
  },
  media_restored: {
    label: 'Mídia restaurada',
    filterGroup: 'media',
    variant: 'positive',
    iconName: 'RotateCcw',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/35',
  },
  created: {
    label: 'Novo',
    filterGroup: 'created',
    variant: 'positive',
    iconName: 'Plus',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/35',
  },
  invite_created: {
    label: 'Convite',
    filterGroup: 'created',
    variant: 'positive',
    iconName: 'Plus',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/35',
  },
  invite_revoked: {
    label: 'Convite cancelado',
    filterGroup: 'deleted',
    variant: 'neutral',
    iconName: 'Pencil',
    badgeClass: 'bg-zinc-800/70 text-zinc-300 border border-zinc-700',
  },
  package_created: {
    label: 'Pacote',
    filterGroup: 'created',
    variant: 'positive',
    iconName: 'Plus',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/35',
  },
  package_reviewed: {
    label: 'Pacote revisado',
    filterGroup: 'status',
    variant: 'positive',
    iconName: 'Check',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/35',
  },
  package_restored: {
    label: 'Restaurado',
    filterGroup: 'status',
    variant: 'positive',
    iconName: 'RotateCcw',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/35',
  },
  package_updated: {
    label: 'Pacote editado',
    filterGroup: 'updated',
    variant: 'neutral',
    iconName: 'Pencil',
    badgeClass: 'bg-zinc-800/70 text-zinc-300 border border-zinc-700',
  },
  package_closed: {
    label: 'Fechado',
    filterGroup: 'status',
    variant: 'positive',
    iconName: 'Check',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/35',
  },
  package_reopened: {
    label: 'Reaberto',
    filterGroup: 'status',
    variant: 'status',
    iconName: 'ArrowLeftRight',
    badgeClass: 'bg-sky-500/10 text-sky-300 border border-sky-500/30',
  },
  approved: {
    label: 'Aprovado',
    filterGroup: 'status',
    variant: 'positive',
    iconName: 'Check',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/35',
  },

  // Routine Edits & Default Fallback (Monochrome Zinc)
  updated: {
    label: 'Editado',
    filterGroup: 'updated',
    variant: 'neutral',
    iconName: 'Pencil',
    badgeClass: 'bg-zinc-800/70 text-zinc-300 border border-zinc-700',
  },
  talent_updated: {
    label: 'Editado',
    filterGroup: 'updated',
    variant: 'neutral',
    iconName: 'Pencil',
    badgeClass: 'bg-zinc-800/70 text-zinc-300 border border-zinc-700',
  },
  media_updated: {
    label: 'Mídia',
    filterGroup: 'media',
    variant: 'neutral',
    iconName: 'Pencil',
    badgeClass: 'bg-zinc-800/70 text-zinc-300 border border-zinc-700',
  },
  dispatch_logged: {
    label: 'Envio',
    filterGroup: 'updated',
    variant: 'status',
    iconName: 'ArrowLeftRight',
    badgeClass: 'bg-sky-500/10 text-sky-300 border border-sky-500/30',
  },

  // Contabilidade
  accounting_created: {
    label: 'Lançamento',
    filterGroup: 'created',
    variant: 'positive',
    iconName: 'Plus',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/35',
  },
  accounting_updated: {
    label: 'Contabilidade',
    filterGroup: 'updated',
    variant: 'neutral',
    iconName: 'Pencil',
    badgeClass: 'bg-zinc-800/70 text-zinc-300 border border-zinc-700',
  },
  accounting_deleted: {
    label: 'Estorno / Exclusão',
    filterGroup: 'deleted',
    variant: 'danger',
    iconName: 'AlertTriangle',
    badgeClass: 'bg-red-500/15 text-red-400 border border-red-500/45',
  },
  accounting_transfer: {
    label: 'Transferência',
    filterGroup: 'status',
    variant: 'status',
    iconName: 'ArrowLeftRight',
    badgeClass: 'bg-sky-500/10 text-sky-300 border border-sky-500/30',
  },
  accounting_imported: {
    label: 'Importação Excel',
    filterGroup: 'created',
    variant: 'positive',
    iconName: 'Plus',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/35',
  },
  accounting_reconciled: {
    label: 'Conciliado',
    filterGroup: 'status',
    variant: 'positive',
    iconName: 'Check',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/35',
  },
  accounting_balance_adjusted: {
    label: 'Ajuste de Saldo',
    filterGroup: 'updated',
    variant: 'status',
    iconName: 'ArrowLeftRight',
    badgeClass: 'bg-sky-500/10 text-sky-300 border border-sky-500/30',
  },
};

export function getActivityActionMeta(action) {
  return ACTIVITY_ACTION_META[action] || ACTIVITY_ACTION_META.updated;
}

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
  packageToken = '',
  dispatchMeta = null,
} = {}) {
  try {
    const hasOverride =
      typeof actorOverride === 'string' && actorOverride.trim().length > 0;
    const cleanPackageToken = String(packageToken || '').trim();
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
      ...(cleanPackageToken ? { packageToken: cleanPackageToken } : {}),
      ...(dispatchMeta && typeof dispatchMeta === 'object'
        ? { dispatchMeta }
        : {}),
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
    packageToken: data.packageToken || '',
    dispatchMeta: data.dispatchMeta || null,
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

export function resolveActivityLogTarget(
  log,
  talentsById,
  packagesByToken = null
) {
  const talentId = log?.talentId ? String(log.talentId) : '';
  const liveTalent =
    talentId && talentsById instanceof Map ? talentsById.get(talentId) : null;

  if (log?.action === 'talent_purged') {
    return { mode: 'purged', talent: null, pillLabel: 'Exclusão definitiva' };
  }

  if (log?.action === 'package_purged' || log?.action === 'package_expired') {
    return {
      mode: 'purged_package',
      talent: null,
      pillLabel: 'Exclusão definitiva',
    };
  }

  const PACKAGE_TOKEN_ACTIONS = new Set([
    'package_trashed',
    'package_restored',
    'package_created',
    'package_updated',
    'package_reviewed',
    'package_closed',
    'package_reopened',
  ]);

  if (PACKAGE_TOKEN_ACTIONS.has(log?.action)) {
    const pkgToken = log?.packageToken ? String(log.packageToken).trim() : '';
    const livePkg =
      pkgToken && packagesByToken instanceof Map
        ? packagesByToken.get(pkgToken)
        : null;
    if (livePkg?.isDeleted === true) {
      return {
        mode: 'review_package_deletion',
        pkg: livePkg,
        talent: null,
        pillLabel: 'Lixeira (15d)',
      };
    }
    if (livePkg && livePkg.isDeleted !== true) {
      return {
        mode: 'open_package',
        pkg: livePkg,
        talent: null,
        pillLabel: null,
      };
    }
    if (
      packagesByToken instanceof Map &&
      packagesByToken.size > 0 &&
      pkgToken &&
      !livePkg
    ) {
      return {
        mode: 'purged_package',
        talent: null,
        pillLabel: 'Exclusão definitiva',
      };
    }
    if (log?.action === 'package_trashed') {
      return {
        mode: 'navigate_packages_trash',
        pkg: null,
        talent: null,
        pillLabel: null,
      };
    }
    return { mode: 'none', pkg: null, talent: null, pillLabel: null };
  }

  if (log?.action === 'deleted' || log?.action === 'talent_deleted') {
    if (liveTalent?.isDeleted === true) {
      const scheduledMs = liveTalent.scheduledDeleteAt
        ? new Date(liveTalent.scheduledDeleteAt).getTime()
        : 0;
      if (Number.isFinite(scheduledMs) && scheduledMs > Date.now()) {
        return {
          mode: 'review_deletion',
          talent: liveTalent,
          pillLabel: 'Exclusão em 24h',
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
        pillLabel: 'Exclusão em 24h',
      };
    }
    return { mode: 'purged', talent: null, pillLabel: null };
  }

  if (liveTalent) {
    return { mode: 'open_active', talent: liveTalent, pillLabel: null };
  }

  if (talentsById instanceof Map && talentsById.size > 0 && talentId) {
    return { mode: 'purged', talent: null, pillLabel: null };
  }

  if (talentId) {
    return { mode: 'navigate', talent: null, pillLabel: null };
  }

  return { mode: 'none', talent: null, pillLabel: null };
}
