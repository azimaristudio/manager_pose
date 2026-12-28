import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { logActivity } from './auditLogService';
import { resolveCategoryMeta } from './calendarEventsService';

const SETTINGS_COLLECTION = 'app_settings';
const SETTINGS_DOC_ID = 'calendar';

export const CALENDAR_COLOR_PALETTE = [
  '#fbbf24',
  '#A855F7',
  '#fb923c',
  '#34d399',
  '#60a5fa',
  '#D97706',
  '#EF4444',
  '#38bdf8',
  '#2dd4bf',
  '#FB7185',
  '#22d3ee',
  '#a3e635',
  '#EC4899',
  '#a1a1aa',
];

export const DEFAULT_CALENDAR_EVENT_TYPES = [
  {
    id: 'casting',
    key: 'casting',
    label: 'Casting',
    color: '#fbbf24',
    dotColor: 'bg-amber-400',
    modalKey: null,
    active: true,
    isSystem: false,
    order: 0,
  },
  {
    id: 'callback',
    key: 'callback',
    label: 'Callback',
    color: '#A855F7',
    dotColor: 'bg-[#A855F7]',
    modalKey: null,
    active: true,
    isSystem: false,
    order: 1,
  },
  {
    id: 'opcao',
    key: 'opcao',
    label: 'Opção',
    color: '#fb923c',
    dotColor: 'bg-orange-400',
    modalKey: 'opcao',
    active: true,
    isSystem: false,
    order: 2,
  },
  {
    id: 'proupa',
    key: 'proupa',
    label: 'P. Roupa',
    color: '#34d399',
    dotColor: 'bg-emerald-400',
    modalKey: 'proupa',
    active: true,
    isSystem: false,
    order: 3,
  },
  {
    id: 'trabalho',
    key: 'trabalho',
    label: 'Trabalho',
    color: '#60a5fa',
    dotColor: 'bg-blue-400',
    modalKey: 'trabalho',
    active: true,
    isSystem: false,
    order: 4,
  },
  {
    id: 'ensaio',
    key: 'ensaio',
    label: 'Ensaio fotográfico',
    color: '#D97706',
    dotColor: 'bg-[#D97706]',
    modalKey: null,
    active: true,
    isSystem: false,
    order: 5,
  },
  {
    id: 'fora',
    key: 'fora',
    label: 'Fora',
    color: '#EF4444',
    dotColor: 'bg-[#EF4444]',
    modalKey: 'fora',
    active: true,
    isSystem: false,
    order: 6,
  },
  {
    id: 'ferias',
    key: 'ferias',
    label: 'Férias',
    color: '#38bdf8',
    dotColor: 'bg-sky-400',
    modalKey: 'ferias',
    active: true,
    isSystem: false,
    order: 7,
  },
  {
    id: 'compromisso',
    key: 'compromisso',
    label: 'Compromisso',
    color: '#a1a1aa',
    dotColor: 'calendar-dot-compromisso',
    modalKey: null,
    active: true,
    isSystem: false,
    order: 8,
  },
  {
    id: 'visita',
    key: 'visita',
    label: 'Visita',
    color: '#2dd4bf',
    dotColor: 'bg-teal-400',
    modalKey: 'visita',
    active: true,
    isSystem: false,
    order: 9,
  },
  {
    id: 'evento',
    key: 'evento',
    label: 'Evento',
    color: '#FB7185',
    dotColor: 'bg-[#FB7185]',
    modalKey: null,
    active: true,
    isSystem: false,
    order: 10,
  },
  {
    id: 'voo',
    key: 'voo',
    label: 'Voo',
    color: '#22d3ee',
    dotColor: 'bg-cyan-400',
    modalKey: 'voo',
    active: true,
    isSystem: false,
    order: 11,
  },
  {
    id: 'contrato_internacional',
    key: 'contrato_internacional',
    label: 'Contratos Internacionais',
    color: '#a3e635',
    dotColor: 'bg-lime-400',
    modalKey: null,
    active: true,
    isSystem: false,
    order: 12,
  },
  {
    id: 'aniversario',
    key: 'aniversario',
    label: 'Aniversário',
    color: '#EC4899',
    dotColor: 'bg-[#EC4899]',
    modalKey: null,
    active: true,
    isSystem: true,
    order: 13,
  },
];

export const DEFAULT_CALENDAR_SETTINGS = {
  schemaVersion: 1,
  eventTypes: DEFAULT_CALENDAR_EVENT_TYPES,
  notifications: {
    email: {
      enabled: true,
      categories: {
        aniversarios: true,
        voos: true,
        castingsCallbacks: true,
        trabalhosEnsaios: true,
      },
      leadTime: '1d',
      messageTemplate:
        'Lembrete Évora Models: {evento} em {data} às {hora} ({talento}).',
    },
    whatsapp: {
      enabled: true,
      categories: {
        aniversarios: true,
        voos: true,
        castingsCallbacks: true,
        trabalhosEnsaios: true,
      },
      leadTime: '2h',
      messageTemplate:
        'Olá! Lembrete de agenda Évora Models: {evento} — {data} {hora}.',
    },
  },
  view: {
    defaultView: 'mes',
    weekStartsOn: 'monday',
    showWeekends: true,
    showBirthdaysByDefault: true,
    showFlightsByDefault: true,
  },
};

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeText(val) {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function slugifyEventTypeKey(label) {
  const base = normalizeText(label)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return base || `evento_${Date.now()}`;
}

export function normalizeEventTypesList(list) {
  if (!Array.isArray(list) || list.length === 0) {
    return cloneValue(DEFAULT_CALENDAR_EVENT_TYPES);
  }

  const defaultByKey = new Map(
    DEFAULT_CALENDAR_EVENT_TYPES.map((item) => [item.key, item])
  );

  return list
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => {
      const key = String(item.key || item.id || slugifyEventTypeKey(item.label)).trim();
      const def = defaultByKey.get(key);
      return {
        id: String(item.id || key),
        key,
        label: String(item.label || def?.label || key).trim(),
        color: String(item.color || def?.color || '#a1a1aa').trim(),
        dotColor: String(item.dotColor || def?.dotColor || 'bg-zinc-400').trim(),
        modalKey:
          item.modalKey !== undefined ? item.modalKey : def?.modalKey ?? null,
        active: item.active !== false,
        isSystem: Boolean(item.isSystem ?? def?.isSystem ?? false),
        order: Number.isFinite(Number(item.order)) ? Number(item.order) : idx,
      };
    })
    .sort((a, b) => a.order - b.order)
    .map((item, idx) => ({ ...item, order: idx }));
}

export function resolveEventTypeVisual(
  eventOrKey,
  eventTypes = DEFAULT_CALENDAR_EVENT_TYPES
) {
  const list =
    Array.isArray(eventTypes) && eventTypes.length > 0
      ? eventTypes
      : DEFAULT_CALENDAR_EVENT_TYPES;

  const isObj = eventOrKey && typeof eventOrKey === 'object';
  const rawKey = isObj
    ? String(eventOrKey.categoryKey || '').trim()
    : String(eventOrKey || '').trim();
  const rawLabel = isObj
    ? String(eventOrKey.type || '').trim()
    : String(eventOrKey || '').trim();

  const normKey = normalizeText(rawKey);
  const normLabel = normalizeText(rawLabel === 'Vôo' ? 'Voo' : rawLabel);

  const match =
    list.find((item) => normKey && normalizeText(item.key) === normKey) ||
    list.find((item) => normLabel && normalizeText(item.label) === normLabel) ||
    list.find((item) => normLabel && normalizeText(item.key) === normLabel);

  if (match) {
    return {
      key: match.key,
      label: match.label,
      color: match.color || '#a1a1aa',
      dotColor: match.dotColor || 'bg-zinc-400',
      modalKey: match.modalKey ?? null,
    };
  }

  const fallbackMeta = resolveCategoryMeta(rawKey || rawLabel);
  const fallbackDefault = DEFAULT_CALENDAR_EVENT_TYPES.find(
    (d) => d.key === fallbackMeta?.key
  );
  return {
    key: fallbackMeta?.key || 'compromisso',
    label: fallbackMeta?.label || rawLabel || 'Compromisso',
    color:
      (isObj && eventOrKey.color) ||
      fallbackDefault?.color ||
      '#a1a1aa',
    dotColor:
      (isObj && eventOrKey.dotColor) ||
      fallbackMeta?.dotColor ||
      'bg-zinc-400',
    modalKey: fallbackMeta?.modalKey ?? null,
  };
}

export function mergeWithDefaultCalendarSettings(rawData) {
  const base = cloneValue(DEFAULT_CALENDAR_SETTINGS);
  if (!rawData || typeof rawData !== 'object') {
    return base;
  }

  if (Array.isArray(rawData.eventTypes)) {
    base.eventTypes = normalizeEventTypesList(rawData.eventTypes);
  }

  if (rawData.notifications && typeof rawData.notifications === 'object') {
    ['email', 'whatsapp'].forEach((channel) => {
      const incomingChannel = rawData.notifications[channel];
      if (incomingChannel && typeof incomingChannel === 'object') {
        base.notifications[channel] = {
          ...base.notifications[channel],
          ...incomingChannel,
          categories: {
            ...base.notifications[channel].categories,
            ...(incomingChannel.categories &&
            typeof incomingChannel.categories === 'object'
              ? incomingChannel.categories
              : {}),
          },
        };
      }
    });
  }

  if (rawData.view && typeof rawData.view === 'object') {
    base.view = {
      ...base.view,
      ...rawData.view,
    };
  }

  return base;
}

export async function seedCalendarSettingsIfNeeded(user) {
  if (!user?.uid) return;
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, SETTINGS_DOC_ID);
    const snap = await getDoc(docRef);
    const actorLabel = user.displayName || user.email || user.uid;

    if (!snap.exists()) {
      await setDoc(
        docRef,
        {
          ...cloneValue(DEFAULT_CALENDAR_SETTINGS),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          updatedBy: actorLabel,
        },
        { merge: true }
      );
      return;
    }

    const existing = snap.data() || {};
    const missingPatch = {};
    ['eventTypes', 'notifications', 'view'].forEach((key) => {
      if (existing[key] === undefined) {
        missingPatch[key] = cloneValue(DEFAULT_CALENDAR_SETTINGS[key]);
      }
    });

    if (Object.keys(missingPatch).length > 0) {
      await setDoc(
        docRef,
        {
          ...missingPatch,
          schemaVersion: 1,
          updatedAt: serverTimestamp(),
          updatedBy: actorLabel,
        },
        { merge: true }
      );
    }
  } catch (err) {
    console.warn('Não foi possível inicializar configurações de Calendário:', err);
  }
}

export function subscribeToCalendarSettings(onData, onError) {
  const docRef = doc(db, SETTINGS_COLLECTION, SETTINGS_DOC_ID);
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        onData(cloneValue(DEFAULT_CALENDAR_SETTINGS));
        return;
      }
      onData(mergeWithDefaultCalendarSettings(snap.data()));
    },
    (err) => {
      console.warn(
        'Erro ao sincronizar configurações de Calendário, usando padrões:',
        err
      );
      onData(cloneValue(DEFAULT_CALENDAR_SETTINGS));
      if (typeof onError === 'function') onError(err);
    }
  );
}

export async function saveCalendarSettingsSection(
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
      talentId: 'app_settings_calendar',
      talentName: `Configurações de Calendário (${sectionKey})`,
      details: `${actorLabel} atualizou as configurações de Calendário (${sectionKey})`,
      actorOverride: actorLabel,
    });
  } catch {
    // Logging must never block settings updates
  }
}

export async function resetCalendarSettingsSection(sectionKey, actor = null) {
  const defaultVal = DEFAULT_CALENDAR_SETTINGS[sectionKey];
  if (defaultVal === undefined) return undefined;
  const cloned = cloneValue(defaultVal);
  await saveCalendarSettingsSection(sectionKey, cloned, actor);
  return cloned;
}
