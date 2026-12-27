import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { logActivity } from './auditLogService';

const SETTINGS_COLLECTION = 'app_settings';
const SETTINGS_DOC_ID = 'envios';

export const DEFAULT_ENVIOS_SETTINGS = {
  schemaVersion: 1,
  sender: {
    serverMode: 'internal', // 'internal' | 'smtp'
    senderName: 'Évora Models',
    replyToEmail: '',
    smtpHost: '',
    smtpPort: '587',
    smtpUser: '',
    smtpSecure: true,
  },
  links: {
    defaultInviteExpirationHours: 48,
    defaultInviteMaxUses: 1,
    defaultPackageExpectsReply: true,
    includeReplyNoticeByDefault: true,
  },
  templates: {
    packageIntro:
      'Olá!\n\nPreparamos uma seleção especial de talentos para avaliação.',
    directMessageIntro:
      'Olá!\n\nEntramos em contato pela equipe da Évora Models.',
    whatsappIntro: 'Olá! Segue o link da Évora Models para você conferir:',
    signature: 'Atenciosamente,\nEquipe Évora Models',
  },
  notifications: {
    notifyNewSubmissions: true,
    notifyPolaUpdates: true,
    notifyPackageViews: true,
    notifyPackageReviews: true,
  },
};

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value));
}

export function mergeWithDefaultEnviosSettings(rawData) {
  const base = cloneValue(DEFAULT_ENVIOS_SETTINGS);
  if (!rawData || typeof rawData !== 'object') {
    return base;
  }

  ['sender', 'links', 'templates', 'notifications'].forEach((sectionKey) => {
    const incoming = rawData[sectionKey];
    if (incoming && typeof incoming === 'object' && !Array.isArray(incoming)) {
      base[sectionKey] = {
        ...base[sectionKey],
        ...incoming,
      };
    }
  });

  return base;
}

export function subscribeToEnviosSettings(onData, onError) {
  const docRef = doc(db, SETTINGS_COLLECTION, SETTINGS_DOC_ID);
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        onData(cloneValue(DEFAULT_ENVIOS_SETTINGS));
        return;
      }
      onData(mergeWithDefaultEnviosSettings(snap.data()));
    },
    (err) => {
      console.warn('Erro ao sincronizar configurações de Envios, usando padrões:', err);
      onData(cloneValue(DEFAULT_ENVIOS_SETTINGS));
      if (typeof onError === 'function') onError(err);
    }
  );
}

export async function saveEnviosSettingsSection(
  sectionKey,
  nextValue,
  actor = null
) {
  const docRef = doc(db, SETTINGS_COLLECTION, SETTINGS_DOC_ID);
  const actorLabel =
    actor?.displayName || actor?.email || actor?.uid || 'Booker';

  await setDoc(
    docRef,
    {
      [sectionKey]: nextValue,
      schemaVersion: 1,
      updatedAt: serverTimestamp(),
      updatedBy: actorLabel,
    },
    { merge: true }
  );

  try {
    await logActivity({
      action: 'settings_updated',
      talentId: 'app_settings_envios',
      talentName: `Configurações de Envios (${sectionKey})`,
      details: `${actorLabel} atualizou as configurações de Envios (${sectionKey})`,
      actorOverride: actorLabel,
    });
  } catch {
    // Logging must never block settings updates
  }
}

export async function resetEnviosSettingsSection(sectionKey, actor = null) {
  const defaultVal = DEFAULT_ENVIOS_SETTINGS[sectionKey];
  if (defaultVal === undefined) return undefined;
  const cloned = cloneValue(defaultVal);
  await saveEnviosSettingsSection(sectionKey, cloned, actor);
  return cloned;
}
