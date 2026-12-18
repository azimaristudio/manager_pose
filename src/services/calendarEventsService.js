import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';

export const CALENDAR_COLLECTION = 'calendar_events';

export const CALENDAR_EVENT_CATEGORIES = [
  { key: 'casting', label: 'Casting', dotColor: 'bg-amber-400', modalKey: null },
  { key: 'callback', label: 'Callback', dotColor: 'bg-violet-400', modalKey: null },
  { key: 'opcao', label: 'Opção', dotColor: 'bg-orange-400', modalKey: 'opcao' },
  { key: 'proupa', label: 'P. Roupa', dotColor: 'bg-emerald-400', modalKey: 'proupa' },
  { key: 'trabalho', label: 'Trabalho', dotColor: 'bg-blue-400', modalKey: 'trabalho' },
  {
    key: 'ensaio',
    label: 'Ensaio fotográfico',
    dotColor: 'bg-purple-400',
    modalKey: null,
  },
  { key: 'fora', label: 'Fora', dotColor: 'bg-rose-400', modalKey: 'fora' },
  { key: 'ferias', label: 'Férias', dotColor: 'bg-sky-400', modalKey: 'ferias' },
  {
    key: 'compromisso',
    label: 'Compromisso',
    dotColor: 'bg-indigo-400',
    modalKey: null,
  },
  { key: 'visita', label: 'Visita', dotColor: 'bg-teal-400', modalKey: 'visita' },
  { key: 'evento', label: 'Evento', dotColor: 'bg-red-400', modalKey: null },
  { key: 'voo', label: 'Vôo', dotColor: 'bg-cyan-400', modalKey: 'voo' },
  {
    key: 'contrato_internacional',
    label: 'Contratos Internacionais',
    dotColor: 'bg-lime-400',
    modalKey: null,
  },
];

const CATEGORY_BY_KEY = new Map(
  CALENDAR_EVENT_CATEGORIES.map((c) => [c.key, c])
);
const CATEGORY_BY_LABEL = new Map(
  CALENDAR_EVENT_CATEGORIES.map((c) => [c.label.toLowerCase(), c])
);

export function resolveCategoryMeta(typeOrKey) {
  const raw = String(typeOrKey || '').trim();
  if (!raw) {
    return CATEGORY_BY_KEY.get('compromisso');
  }
  const lower = raw.toLowerCase();
  if (CATEGORY_BY_KEY.has(lower)) {
    return CATEGORY_BY_KEY.get(lower);
  }
  if (CATEGORY_BY_LABEL.has(lower)) {
    return CATEGORY_BY_LABEL.get(lower);
  }
  return {
    key: lower.replace(/[^a-z0-9]+/g, '_') || 'compromisso',
    label: raw,
    dotColor: 'bg-zinc-400',
    modalKey: null,
  };
}

export function formatDateKeyFromDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateIsoFromDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${yyyy}-${mm}-${dd}`;
}

export function parseDateToLocal(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  const str = String(value).trim();
  if (!str) return null;

  // YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const d = new Date(year, month, day);
    if (
      d.getFullYear() === year &&
      d.getMonth() === month &&
      d.getDate() === day
    ) {
      return d;
    }
    return null;
  }

  // DD/MM/YYYY
  const brMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(str);
  if (brMatch) {
    const day = Number(brMatch[1]);
    const month = Number(brMatch[2]) - 1;
    const year = Number(brMatch[3]);
    const d = new Date(year, month, day);
    if (
      d.getFullYear() === year &&
      d.getMonth() === month &&
      d.getDate() === day
    ) {
      return d;
    }
    return null;
  }

  return null;
}

export function dateKeyToIso(value) {
  const parsed = parseDateToLocal(value);
  return parsed ? formatDateIsoFromDate(parsed) : '';
}

export function isoToDateKey(value) {
  const parsed = parseDateToLocal(value);
  return parsed ? formatDateKeyFromDate(parsed) : '';
}

export function expandEventDateKeys(event) {
  const keys = new Set();
  if (!event || typeof event !== 'object') return [];

  const startRaw =
    event.dateIso || event.dateKey || event.startDate || event.date;
  const endRaw = event.endDateIso || event.endDateKey || event.endDate;

  const startDate = parseDateToLocal(startRaw);
  const endDate = parseDateToLocal(endRaw);

  if (startDate && endDate && endDate >= startDate) {
    const maxDays = 62;
    const cursor = new Date(startDate);
    let count = 0;
    while (cursor <= endDate && count < maxDays) {
      keys.add(formatDateKeyFromDate(cursor));
      cursor.setDate(cursor.getDate() + 1);
      count += 1;
    }
  } else if (startDate) {
    keys.add(formatDateKeyFromDate(startDate));
  } else if (typeof event.dateKey === 'string' && event.dateKey.trim()) {
    keys.add(event.dateKey.trim());
  }

  const extraRows = Array.isArray(event.workDates)
    ? event.workDates
    : Array.isArray(event.dates)
    ? event.dates
    : [];
  extraRows.forEach((row) => {
    const parsed = parseDateToLocal(row?.date);
    if (parsed) {
      keys.add(formatDateKeyFromDate(parsed));
    }
  });

  return Array.from(keys);
}

function sortEventsChronologically(events) {
  return [...events].sort((a, b) => {
    const isoA = a.dateIso || dateKeyToIso(a.dateKey) || '9999-99-99';
    const isoB = b.dateIso || dateKeyToIso(b.dateKey) || '9999-99-99';
    if (isoA !== isoB) return isoA.localeCompare(isoB);
    const timeA = String(a.startTime || '');
    const timeB = String(b.startTime || '');
    return timeA.localeCompare(timeB);
  });
}

function normalizeCalendarDoc(docSnap) {
  const data = docSnap.data() || {};
  const category = resolveCategoryMeta(data.categoryKey || data.type);
  const dateKey =
    isoToDateKey(data.dateIso || data.dateKey || data.startDate || data.date) ||
    data.dateKey ||
    '';
  const dateIso = dateKeyToIso(data.dateIso || dateKey);
  const endDateKey =
    isoToDateKey(data.endDateIso || data.endDateKey || data.endDate) ||
    dateKey;
  const endDateIso = dateKeyToIso(data.endDateIso || endDateKey) || dateIso;

  return {
    id: docSnap.id,
    ...data,
    type: data.type || category.label,
    categoryKey: data.categoryKey || category.key,
    dotColor: data.dotColor || category.dotColor,
    dateKey,
    dateIso,
    endDateKey,
    endDateIso,
    talentId: data.talentId ? String(data.talentId) : '',
    talentName: data.talentName || data.talent || '',
    readOnly: false,
  };
}

function buildActorFields(actor) {
  const actorName =
    actor?.displayName ||
    actor?.name ||
    actor?.email?.split('@')[0] ||
    'Booker';
  return {
    actorName,
    actorUid: actor?.uid || '',
  };
}

function buildNormalizedEventPayload(payload = {}) {
  const category = resolveCategoryMeta(payload.categoryKey || payload.type);
  const startRaw =
    payload.dateIso ||
    payload.dateKey ||
    payload.startDate ||
    payload.departureDate ||
    payload.date ||
    payload.workDates?.[0]?.date ||
    payload.dates?.[0]?.date ||
    formatDateKeyFromDate(new Date());

  const endRaw =
    payload.endDateIso ||
    payload.endDateKey ||
    payload.endDate ||
    payload.returnDate ||
    startRaw;

  const dateKey = isoToDateKey(startRaw) || formatDateKeyFromDate(new Date());
  const dateIso = dateKeyToIso(dateKey) || formatDateIsoFromDate(new Date());
  const endDateKey = isoToDateKey(endRaw) || dateKey;
  const endDateIso = dateKeyToIso(endDateKey) || dateIso;

  const startTime =
    payload.startTime ||
    payload.departureTime ||
    payload.workDates?.[0]?.startTime ||
    payload.dates?.[0]?.startTime ||
    '';
  const endTime =
    payload.endTime ||
    payload.returnTime ||
    payload.workDates?.[0]?.endTime ||
    payload.dates?.[0]?.endTime ||
    '';

  const talentName = String(payload.talentName || payload.talent || '').trim();
  const talentId = payload.talentId ? String(payload.talentId).trim() : '';
  const client = String(payload.client || '').trim();
  const location = String(
    payload.location || payload.address || payload.destination || payload.city || ''
  ).trim();
  const division = String(
    payload.division || payload.department || ''
  ).trim();
  const notes = String(
    payload.notes || payload.notesForTalents || payload.description || ''
  ).trim();

  const defaultTitle = talentName
    ? `${category.label} - ${talentName}`
    : category.label;

  return {
    type: category.label,
    categoryKey: category.key,
    dotColor: payload.dotColor || category.dotColor,
    title: String(payload.title || defaultTitle).trim() || defaultTitle,
    dateKey,
    dateIso,
    endDateKey,
    endDateIso,
    startTime: String(startTime || '').trim(),
    endTime: String(endTime || '').trim(),
    talentId,
    talentName,
    client,
    location,
    division,
    notes,
    workDates: Array.isArray(payload.workDates) ? payload.workDates : null,
    dates: Array.isArray(payload.dates) ? payload.dates : null,
    source: payload.source || 'calendar',
  };
}

export function subscribeToCalendarEvents(onData, onError) {
  const ref = collection(db, CALENDAR_COLLECTION);
  return onSnapshot(
    ref,
    (snapshot) => {
      const items = snapshot.docs.map(normalizeCalendarDoc);
      onData(sortEventsChronologically(items));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeToTalentCalendarEvents(talentId, onData, onError) {
  if (!talentId) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, CALENDAR_COLLECTION),
    where('talentId', '==', String(talentId))
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map(normalizeCalendarDoc);
      onData(sortEventsChronologically(items));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function createCalendarEvent(payload, actor) {
  const normalized = buildNormalizedEventPayload(payload);
  const { actorName, actorUid } = buildActorFields(actor);

  const docData = {
    ...normalized,
    bookerName: actorName,
    createdBy: actorName,
    createdByUid: actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const docRef = await addDoc(collection(db, CALENDAR_COLLECTION), docData);
  return { id: docRef.id, ...docData };
}

export async function updateCalendarEvent(eventId, updates, actor) {
  if (!eventId) throw new Error('ID do evento inválido.');
  const normalized = buildNormalizedEventPayload(updates);
  const { actorName } = buildActorFields(actor);

  const docRef = doc(db, CALENDAR_COLLECTION, String(eventId));
  await updateDoc(docRef, {
    ...normalized,
    updatedBy: actorName,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCalendarEvent(eventId) {
  if (!eventId) throw new Error('ID do evento inválido.');
  await deleteDoc(doc(db, CALENDAR_COLLECTION, String(eventId)));
}

export function extractLegacyTalentAgendaEvents(talents = []) {
  if (!Array.isArray(talents)) return [];
  const results = [];

  talents.forEach((talent) => {
    if (!talent || talent.isDeleted === true) return;
    const agendaList = talent.overview?.agenda;
    if (!Array.isArray(agendaList) || agendaList.length === 0) return;

    const talentName =
      talent.stageName ||
      talent.nomeArtistico ||
      talent.fullName ||
      talent.nomeCompleto ||
      'Talento';

    agendaList.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const rawDate = item.date || item.dateKey || item.startDate || '';
      const parsed = parseDateToLocal(rawDate);
      if (!parsed) return;

      const dateKey = formatDateKeyFromDate(parsed);
      const dateIso = formatDateIsoFromDate(parsed);
      const category = resolveCategoryMeta(item.type || item.category || 'compromisso');

      results.push({
        id: `legacy-${talent.id}-${item.id || idx}`,
        title: item.title || item.name || `${category.label} - ${talentName}`,
        type: category.label,
        categoryKey: category.key,
        dotColor: category.dotColor,
        dateKey,
        dateIso,
        endDateKey: dateKey,
        endDateIso: dateIso,
        startTime: item.startTime || '',
        endTime: item.endTime || '',
        talentId: String(talent.id),
        talentName,
        client: item.subtitle || item.client || '',
        location: item.location || '',
        division: talent.division || '',
        notes: item.notes || item.status || '',
        source: 'legacy_agenda',
        readOnly: true,
      });
    });
  });

  return sortEventsChronologically(results);
}
