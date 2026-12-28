import {
  Timestamp,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { logActivity } from './auditLogService';
import {
  hasInviteNameMismatch,
  stripEmojis,
} from '../utils/fichaValidation';

export { hasInviteNameMismatch };

export const INVITE_EXPIRATION_OPTIONS = [
  { hours: 24, label: '24 horas' },
  { hours: 48, label: '48 horas' },
  { hours: 168, label: '7 dias' },
];

export const INVITE_MAX_USES_PRESETS = [1, 5, 10, 20, 50];
export const INVITE_MIN_USES = 1;
export const INVITE_MAX_USES_LIMIT = 200;

export function getInviteQuota(invite) {
  const rawMax = Number(invite?.maxUses);
  const maxUses =
    Number.isInteger(rawMax) && rawMax >= INVITE_MIN_USES
      ? Math.min(rawMax, INVITE_MAX_USES_LIMIT)
      : 1;

  const rawUses = Number(invite?.usesCount);
  const usesCount =
    Number.isInteger(rawUses) && rawUses >= 0
      ? rawUses
      : invite?.status === 'used'
      ? maxUses
      : 0;

  return {
    maxUses,
    usesCount,
    remaining: Math.max(0, maxUses - usesCount),
    isBatch: maxUses > 1,
  };
}

const URL_SAFE_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';

/**
 * Generates a cryptographically secure, URL-safe token (24 chars by default).
 */
export function generateSecureInviteToken(byteLength = 18) {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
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

export function buildInviteUrl(token, origin) {
  const baseOrigin =
    origin || (typeof window !== 'undefined' ? window.location.origin : '');
  const cleanToken = String(token || '').trim();
  return `${baseOrigin}/ficha-online?convite=${encodeURIComponent(cleanToken)}`;
}

export function toInviteMillis(tsOrDate) {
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
  const ms = new Date(tsOrDate).getTime();
  return Number.isFinite(ms) ? ms : NaN;
}

export function formatInviteDateTime(tsOrDate) {
  const ms = toInviteMillis(tsOrDate);
  if (!Number.isFinite(ms)) return '—';
  const date = new Date(ms);
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} às ${hh}:${min}`;
}

export function resolveInviteEffectiveStatus(invite, nowMs = Date.now()) {
  if (!invite) return 'expired';
  const rawStatus = String(invite.status || '').trim().toLowerCase();

  if (
    rawStatus === 'revoked' ||
    rawStatus === 'closed' ||
    rawStatus === 'cancelled' ||
    rawStatus === 'canceled' ||
    rawStatus === 'encerrado' ||
    rawStatus === 'cancelado'
  ) {
    return 'revoked';
  }

  const { maxUses, usesCount } = getInviteQuota(invite);
  if (
    rawStatus === 'used' ||
    rawStatus === 'utilized' ||
    rawStatus === 'consumed' ||
    rawStatus === 'submitted' ||
    rawStatus === 'completed' ||
    rawStatus === 'utilizado' ||
    rawStatus === 'concluido' ||
    usesCount >= maxUses
  ) {
    return 'used';
  }

  if (rawStatus === 'expired' || rawStatus === 'expirado') {
    return 'expired';
  }

  const expMs = toInviteMillis(invite.expiresAt);
  if (!Number.isFinite(expMs) || expMs <= nowMs) return 'expired';
  if (usesCount > 0 && usesCount < maxUses) return 'active';
  return 'pending';
}

export async function createTalentInvite({
  recipientName = '',
  batchLabel = '',
  maxUses = 1,
  expiresInHours = 48,
  agencyUnit = 'ÉVORA MODELS',
  user = null,
}) {
  const parsedMaxUses = Math.floor(Number(maxUses));
  if (
    !Number.isInteger(parsedMaxUses) ||
    parsedMaxUses < INVITE_MIN_USES ||
    parsedMaxUses > INVITE_MAX_USES_LIMIT
  ) {
    throw new Error(
      `Informe uma quantidade de envios entre ${INVITE_MIN_USES} e ${INVITE_MAX_USES_LIMIT}.`
    );
  }

  const isBatch = parsedMaxUses > 1;
  const cleanBatchLabel = stripEmojis(batchLabel).trim();
  const cleanRecipientName = stripEmojis(recipientName).trim();

  const finalLabel = isBatch
    ? cleanBatchLabel || cleanRecipientName || `Lote (${parsedMaxUses} envios)`
    : cleanRecipientName || 'Convite único';

  const parsedHours = Number(expiresInHours);
  const validHours =
    Number.isFinite(parsedHours) && parsedHours > 0 ? parsedHours : 48;
  const optionMeta = INVITE_EXPIRATION_OPTIONS.find(
    (opt) => opt.hours === validHours
  );
  const hoursLabel = optionMeta ? optionMeta.label : `${validHours} horas`;

  const cleanUnit = stripEmojis(agencyUnit).trim() || 'ÉVORA MODELS';
  const token = generateSecureInviteToken(18);
  const nowMs = Date.now();
  const createdAt = Timestamp.fromMillis(nowMs);
  const expiresAt = Timestamp.fromMillis(nowMs + validHours * 60 * 60 * 1000);

  const actor = user || auth.currentUser;
  const createdBy = actor?.displayName || actor?.email || 'Booker';
  const createdByUid = actor?.uid || '';

  const inviteDoc = {
    token,
    recipientName: finalLabel,
    batchLabel: isBatch ? cleanBatchLabel || cleanRecipientName || null : null,
    maxUses: parsedMaxUses,
    usesCount: 0,
    expectedEmail: null,
    agencyUnit: cleanUnit,
    status: 'pending',
    createdAt,
    expiresAt,
    createdBy,
    createdByUid,
    usedAt: null,
    lastUsedAt: null,
    usedByTalentId: null,
    submittedName: null,
  };

  await setDoc(doc(db, 'talent_invites', token), inviteDoc);

  try {
    await logActivity({
      action: 'invite_created',
      talentId: null,
      talentName: finalLabel,
      talentCode: '',
      talentPhoto: null,
      details: isBatch
        ? `Gerou convite em lote "${finalLabel}" (${parsedMaxUses} envios • validade: ${hoursLabel})`
        : cleanRecipientName
        ? `Gerou convite único para ${cleanRecipientName} (validade: ${hoursLabel})`
        : `Gerou convite único (validade: ${hoursLabel})`,
    });
  } catch {
    // Audit log failure must never break invite creation
  }

  return {
    token,
    url: buildInviteUrl(token),
    invite: inviteDoc,
  };
}

export async function getInviteByToken(token) {
  const trimmedToken = String(token || '').trim();
  if (!trimmedToken || !/^[A-Za-z0-9_-]{8,128}$/.test(trimmedToken)) {
    return {
      valid: false,
      reason: trimmedToken ? 'not_found' : 'missing',
      invite: null,
    };
  }

  const snap = await getDoc(doc(db, 'talent_invites', trimmedToken));
  if (!snap.exists()) {
    return { valid: false, reason: 'not_found', invite: null };
  }

  const data = { id: snap.id, ...snap.data() };
  if (data.status === 'revoked') {
    return { valid: false, reason: 'revoked', invite: data };
  }

  const { maxUses, usesCount } = getInviteQuota(data);
  if (data.status === 'used' || usesCount >= maxUses) {
    return { valid: false, reason: 'used', invite: data };
  }

  const expMs = toInviteMillis(data.expiresAt);
  if (!Number.isFinite(expMs) || expMs <= Date.now()) {
    return { valid: false, reason: 'expired', invite: data };
  }

  if (
    data.status !== 'pending' &&
    data.status !== 'active' &&
    data.status !== 'partial'
  ) {
    return { valid: false, reason: 'revoked', invite: data };
  }

  return { valid: true, reason: null, invite: data };
}

export function subscribeTalentInvites(onData, onError, maxItems = 40) {
  if (!auth.currentUser) {
    onData?.([]);
    return () => {};
  }

  const q = query(
    collection(db, 'talent_invites'),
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

export async function revokeTalentInvite(
  token,
  recipientName = '',
  maxUses = 1
) {
  const trimmedToken = String(token || '').trim();
  if (!trimmedToken) {
    throw new Error('Token do convite inválido.');
  }

  await updateDoc(doc(db, 'talent_invites', trimmedToken), {
    status: 'revoked',
  });

  try {
    const labelName = stripEmojis(recipientName).trim() || 'Talento convidado';
    const isBatch = Number(maxUses) > 1;
    await logActivity({
      action: 'invite_revoked',
      talentId: null,
      talentName: labelName,
      talentCode: '',
      talentPhoto: null,
      details: isBatch
        ? `Encerrou convite em lote "${labelName}"`
        : `Revogou convite único de ${labelName}`,
    });
  } catch {
    // Audit log failure must never break invite revocation
  }
}
