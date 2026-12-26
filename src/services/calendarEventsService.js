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
import { auth, db } from '../firebase';
import { stripEmojis } from '../utils/fichaValidation';
import { toBrazilianTitleCase } from '../utils/textFormatters';

export const CALENDAR_COLLECTION = 'calendar_events';

export const CALENDAR_EVENT_CATEGORIES = [
  { key: 'casting', label: 'Casting', dotColor: 'bg-amber-400', modalKey: null },
  { key: 'callback', label: 'Callback', dotColor: 'bg-[#A855F7]', modalKey: null },
  { key: 'opcao', label: 'Opção', dotColor: 'bg-orange-400', modalKey: 'opcao' },
  { key: 'proupa', label: 'P. Roupa', dotColor: 'bg-emerald-400', modalKey: 'proupa' },
  { key: 'trabalho', label: 'Trabalho', dotColor: 'bg-blue-400', modalKey: 'trabalho' },
  {
    key: 'ensaio',
    label: 'Ensaio fotográfico',
    dotColor: 'bg-[#D97706]',
    modalKey: null,
  },
  { key: 'fora', label: 'Fora', dotColor: 'bg-[#EF4444]', modalKey: 'fora' },
  { key: 'ferias', label: 'Férias', dotColor: 'bg-sky-400', modalKey: 'ferias' },
  {
    key: 'compromisso',
    label: 'Compromisso',
    dotColor: 'calendar-dot-compromisso',
    modalKey: null,
  },
  { key: 'visita', label: 'Visita', dotColor: 'bg-teal-400', modalKey: 'visita' },
  { key: 'evento', label: 'Evento', dotColor: 'bg-[#FB7185]', modalKey: null },
  { key: 'voo', label: 'Voo', dotColor: 'bg-cyan-400', modalKey: 'voo' },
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
  if (lower === 'vôo') {
    return CATEGORY_BY_KEY.get('voo');
  }
  if (lower === 'aniversario' || lower === 'aniversário') {
    return {
      key: 'aniversario',
      label: 'Aniversário',
      dotColor: 'bg-[#EC4899]',
      modalKey: null,
    };
  }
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
  if (typeof value === 'object') {
    if (typeof value.toDate === 'function') {
      const d = value.toDate();
      if (d instanceof Date && !Number.isNaN(d.getTime())) {
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
      }
      return null;
    }
    if (typeof value.seconds === 'number') {
      const d = new Date(value.seconds * 1000);
      if (!Number.isNaN(d.getTime())) {
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
      }
      return null;
    }
  }
  const str = String(value).trim();
  if (!str) return null;

  // YYYY-M-D or YYYY-MM-DD (with optional T... / space suffix)
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/.exec(str);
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

  // DD/MM/YYYY or DD-MM-YYYY
  const brMatch = /^(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})$/.exec(str);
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

function parseBirthDateValue(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;

    // ISO YYYY-MM-DD or YYYY-M-D (avoids UTC midnight timezone shift)
    const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
    if (isoMatch) {
      const year = parseInt(isoMatch[1], 10);
      const month = parseInt(isoMatch[2], 10);
      const day = parseInt(isoMatch[3], 10);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return {
          day,
          month,
          year: year >= 1900 && year <= 2100 ? year : null,
        };
      }
    }

    // Brazilian DD/MM/YYYY, DD-MM-YYYY, or DD/MM
    const brMatch = trimmed.match(
      /^(\d{1,2})[/\-](\d{1,2})(?:[/\-](\d{2,4}))?$/
    );
    if (brMatch) {
      const day = parseInt(brMatch[1], 10);
      const month = parseInt(brMatch[2], 10);
      let year = brMatch[3] ? parseInt(brMatch[3], 10) : null;
      if (year !== null && year < 100) {
        year += year >= 30 ? 1900 : 2000;
      }
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return {
          day,
          month,
          year: year !== null && year >= 1900 && year <= 2100 ? year : null,
        };
      }
    }
  }

  const parsedDate = parseDateToLocal(raw);
  if (parsedDate) {
    const year = parsedDate.getFullYear();
    return {
      day: parsedDate.getDate(),
      month: parsedDate.getMonth() + 1,
      year: year >= 1900 && year <= 2100 ? year : null,
    };
  }
  return null;
}

export function parseTalentBirthDate(talent) {
  if (!talent || typeof talent !== 'object') return null;

  const rawDay = talent.personal?.birthDay ?? talent.birthDay;
  const rawMonth = talent.personal?.birthMonth ?? talent.birthMonth;
  const rawYear = talent.personal?.birthYear ?? talent.birthYear;

  const dayNum = parseInt(String(rawDay || ''), 10);
  const monthNum = parseInt(String(rawMonth || ''), 10);
  const yearNum = parseInt(String(rawYear || ''), 10);

  if (
    Number.isFinite(dayNum) &&
    Number.isFinite(monthNum) &&
    monthNum >= 1 &&
    monthNum <= 12 &&
    dayNum >= 1 &&
    dayNum <= 31
  ) {
    return {
      day: dayNum,
      month: monthNum,
      year:
        Number.isFinite(yearNum) && yearNum >= 1900 && yearNum <= 2100
          ? yearNum
          : null,
    };
  }

  const candidates = [
    talent.personal?.birthDate,
    talent.birthDate,
    talent.dataNascimento,
    talent.nascimento,
    talent.aniversario,
    talent.personal?.aniversario,
    talent.birthday,
    talent.overview?.info?.dataNascimento,
    talent.overview?.info?.nascimento,
    talent.overview?.info?.aniversario,
    talent.overview?.info?.birthDate,
  ];

  for (let i = 0; i < candidates.length; i += 1) {
    const parsed = parseBirthDateValue(candidates[i]);
    if (parsed) return parsed;
  }

  return null;
}

export function extractTalentBirthdayEvents(
  talents = [],
  year,
  { includeAdjacentMonthsForMonth = null } = {}
) {
  if (!Array.isArray(talents) || !year) return [];
  const results = [];

  const targetYears = [year];
  if (includeAdjacentMonthsForMonth === 0) {
    targetYears.push(year - 1);
  } else if (includeAdjacentMonthsForMonth === 11) {
    targetYears.push(year + 1);
  }

  talents.forEach((talent) => {
    if (
      !talent ||
      talent.isDeleted === true ||
      talent.trashed === true ||
      talent.deleted === true
    ) {
      return;
    }

    const birth = parseTalentBirthDate(talent);
    if (!birth) return;

    const { day, month, year: birthYear } = birth;
    const rawStage =
      talent.stageName ||
      talent.nomeArtistico ||
      talent.fullName ||
      talent.nomeCompleto ||
      'Talento';
    const talentName = toBrazilianTitleCase(rawStage) || 'Talento';
    const talentFullName = toBrazilianTitleCase(
      talent.fullName || talent.nomeCompleto || ''
    );
    const talentPhoto =
      talent.photo ||
      talent.profilePhoto ||
      talent.avatar ||
      talent.photos?.[0]?.url ||
      '';
    const division = stripEmojis(
      String(talent.division || talent.category || '')
    ).trim();

    targetYears.forEach((targetYear) => {
      if (targetYear !== year) {
        if (includeAdjacentMonthsForMonth === 0 && month !== 12) return;
        if (includeAdjacentMonthsForMonth === 11 && month !== 1) return;
      }

      const maxDayInMonth = new Date(targetYear, month, 0).getDate();
      const clampedDay = Math.min(day, maxDayInMonth);
      const birthdayThisYear = new Date(targetYear, month - 1, clampedDay);
      const dateKey = formatDateKeyFromDate(birthdayThisYear);
      const dateIso = formatDateIsoFromDate(birthdayThisYear);

      results.push({
        id: `bday-${talent.id}-${targetYear}`,
        type: 'Aniversário',
        categoryKey: 'aniversario',
        dotColor: 'bg-[#EC4899]',
        title: `Aniversário — ${talentName}`,
        dateKey,
        dateIso,
        endDateKey: dateKey,
        endDateIso: dateIso,
        startTime: '',
        endTime: '',
        talentId: String(talent.id),
        talentName,
        talentFullName,
        talentPhoto,
        birthDay: day,
        birthMonth: month,
        birthYear,
        turningAge:
          birthYear && targetYear >= birthYear ? targetYear - birthYear : null,
        division,
        notes: `Aniversário de ${talentName}`,
        source: 'birthday',
        readOnly: true,
      });
    });
  });

  return sortEventsChronologically(results);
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

export function expandEventIsoDates(event) {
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
      keys.add(formatDateIsoFromDate(cursor));
      cursor.setDate(cursor.getDate() + 1);
      count += 1;
    }
  } else if (startDate) {
    keys.add(formatDateIsoFromDate(startDate));
  } else if (typeof event.dateKey === 'string' && event.dateKey.trim()) {
    const fallbackIso = dateKeyToIso(event.dateKey.trim());
    if (fallbackIso) keys.add(fallbackIso);
  }

  const extraRows = Array.isArray(event.workDates)
    ? event.workDates
    : Array.isArray(event.dates)
    ? event.dates
    : [];
  extraRows.forEach((row) => {
    const parsed = parseDateToLocal(row?.date);
    if (parsed) {
      keys.add(formatDateIsoFromDate(parsed));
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

  const rawTalentName = stripEmojis(data.talentName || data.talent || '').trim();
  const normalizedType =
    data.type === 'Vôo' ? 'Voo' : data.type || category.label;
  return {
    id: docSnap.id,
    ...data,
    type: normalizedType,
    categoryKey: data.categoryKey || category.key,
    dotColor: category.dotColor || data.dotColor,
    dateKey,
    dateIso,
    endDateKey,
    endDateIso,
    talentId: data.talentId ? String(data.talentId) : '',
    talentName: rawTalentName ? toBrazilianTitleCase(rawTalentName) : '',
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

  const cleanStr = (v) => stripEmojis(String(v ?? '')).trim();

  const rawTalentName = cleanStr(payload.talentName || payload.talent);
  const talentName = rawTalentName ? toBrazilianTitleCase(rawTalentName) : '';
  const talentId = payload.talentId ? String(payload.talentId).trim() : '';
  const client = cleanStr(payload.client);

  const cityCountry = [cleanStr(payload.city), cleanStr(payload.country)]
    .filter(Boolean)
    .join(', ');
  const flightRoute =
    cleanStr(payload.departureFrom) && cleanStr(payload.destination)
      ? `${cleanStr(payload.departureFrom)} → ${cleanStr(payload.destination)}`
      : cleanStr(payload.destination) || cleanStr(payload.departureFrom);

  const location =
    cleanStr(
      payload.location ||
        payload.address ||
        cityCountry ||
        flightRoute ||
        payload.destination ||
        payload.city
    ) || '';

  const division = cleanStr(payload.division || payload.department);
  const notes = cleanStr(
    payload.notes || payload.notesForTalents || payload.description
  );

  const defaultTitle = talentName
    ? `${category.label} - ${talentName}`
    : category.label;

  const basePayload = {
    type: category.label,
    categoryKey: category.key,
    dotColor: payload.dotColor || category.dotColor,
    title: cleanStr(payload.title) || defaultTitle,
    dateKey,
    dateIso,
    endDateKey,
    endDateIso,
    startTime: cleanStr(startTime),
    endTime: cleanStr(endTime),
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

  const optionalStringKeys = [
    'internalNotes',
    'project',
    'projectName',
    'jobName',
    'fittingName',
    'visitTitle',
    'producer',
    'casting',
    'optionType',
    'medias',
    'workType',
    'products',
    'product',
    'periodCount',
    'periodUnit',
    'usageStartDate',
    'usageEndDate',
    'territory',
    'budgetAmount',
    'budgetCurrency',
    'budgetExtraPercent',
    'flightType',
    'departureFrom',
    'destination',
    'airline',
    'flightNumber',
    'bookingCode',
    'eTicketUrl',
    'eTicketKey',
    'eTicketContentType',
    'country',
    'city',
    'attachedFileName',
    'eTicketFileName',
    'linkedFlightEventId',
    'linkedForaEventId',
    'linkedContractId',
  ];
  optionalStringKeys.forEach((key) => {
    if (payload[key] !== undefined && payload[key] !== null) {
      const cleaned = cleanStr(payload[key]);
      if (cleaned) {
        basePayload[key] = cleaned;
      }
    }
  });

  const optionalBoolKeys = ['exclusivity', 'allDay', 'checkSchedule', 'closed'];
  optionalBoolKeys.forEach((key) => {
    if (typeof payload[key] === 'boolean') {
      basePayload[key] = payload[key];
    }
  });

  return basePayload;
}

export function isFlightCalendarEvent(ev) {
  if (!ev || typeof ev !== 'object') return false;
  if (ev.categoryKey === 'voo') return true;
  const typeLower = String(ev.type || '').trim().toLowerCase();
  return typeLower === 'vôo' || typeLower === 'voo' || typeLower.includes('voo');
}

export function subscribeToCalendarEvents(onData, onError) {
  if (!auth.currentUser) {
    onData?.([]);
    return () => {};
  }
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
  if (!talentId || !auth.currentUser) {
    onData?.([]);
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
