import { stripEmojis } from './fichaValidation';
import {
  dateKeyToIso,
  parseDateToLocal,
} from '../services/calendarEventsService';

export const CALENDAR_TIMEZONE = 'America/Recife';

function normalizeTypeToken(val) {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Strips emojis and trims whitespace from calendar strings.
 */
export function sanitizeCalendarText(value) {
  if (value === null || value === undefined) return '';
  return stripEmojis(String(value)).trim();
}

/**
 * Escapes special characters per RFC 5545 TEXT value rules.
 */
export function escapeIcsText(value) {
  return sanitizeCalendarText(value)
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Folds an iCalendar content line at 75 characters using CRLF + SPACE per RFC 5545 §3.1.
 */
export function foldIcsLine(line) {
  const raw = String(line || '');
  if (raw.length <= 75) return raw;

  const chunks = [];
  let offset = 0;
  chunks.push(raw.slice(0, 75));
  offset = 75;
  while (offset < raw.length) {
    chunks.push(` ${raw.slice(offset, offset + 74)}`);
    offset += 74;
  }
  return chunks.join('\r\n');
}

/**
 * Identifies virtual or stored talent birthday events.
 */
export function isBirthdayEvent(ev) {
  if (!ev || typeof ev !== 'object') return false;
  if (ev.source === 'birthday') return true;
  if (ev.categoryKey === 'aniversario') return true;
  return normalizeTypeToken(ev.type) === 'aniversario';
}

/**
 * Parses HH:MM (24h) time strings into { hours, minutes }, or null when invalid.
 */
export function parseTimeHHMM(value) {
  const raw = sanitizeCalendarText(value);
  if (!raw) return null;
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(raw);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  return { hours, minutes };
}

export function addDaysToLocalDate(date, days) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

export function formatIcsDate(date) {
  const yyyy = String(date.getFullYear()).padStart(4, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

export function formatIcsDateTime(date, hours, minutes) {
  const hh = String(hours).padStart(2, '0');
  const min = String(minutes).padStart(2, '0');
  return `${formatIcsDate(date)}T${hh}${min}00`;
}

function formatIcsUtcStamp(date = new Date()) {
  const yyyy = String(date.getUTCFullYear()).padStart(4, '0');
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const min = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}${mm}${dd}T${hh}${min}${ss}Z`;
}

function formatBrDateFromLocal(date) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = String(date.getFullYear()).padStart(4, '0');
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Normalizes a calendar event (including virtual birthdays and legacy items)
 * into safe sync metadata, returning null if the event is missing or has no valid start date.
 */
export function normalizeEventForSync(ev) {
  if (!ev || typeof ev !== 'object') return null;

  const startRaw = ev.dateIso || dateKeyToIso(ev.dateKey) || ev.dateKey;
  const startDate = parseDateToLocal(startRaw);
  if (!startDate) return null;

  const endRaw = ev.endDateIso || dateKeyToIso(ev.endDateKey) || ev.endDateKey;
  const parsedEnd = endRaw ? parseDateToLocal(endRaw) : null;
  const endDate =
    parsedEnd && parsedEnd.getTime() >= startDate.getTime()
      ? parsedEnd
      : startDate;

  const isBirthday = isBirthdayEvent(ev);
  const startParsedTime = parseTimeHHMM(ev.startTime);
  const endParsedTime = parseTimeHHMM(ev.endTime);
  const isAllDay = isBirthday || ev.allDay === true || !startParsedTime;

  let startToken = '';
  let endToken = '';
  let displayTime = '';

  if (isAllDay) {
    const exclusiveEnd = addDaysToLocalDate(endDate, 1);
    startToken = formatIcsDate(startDate);
    endToken = formatIcsDate(exclusiveEnd);
    displayTime = 'Dia inteiro';
  } else {
    startToken = formatIcsDateTime(
      startDate,
      startParsedTime.hours,
      startParsedTime.minutes
    );

    const startDt = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate(),
      startParsedTime.hours,
      startParsedTime.minutes,
      0
    );

    let endDt;
    if (endParsedTime) {
      endDt = new Date(
        endDate.getFullYear(),
        endDate.getMonth(),
        endDate.getDate(),
        endParsedTime.hours,
        endParsedTime.minutes,
        0
      );
      if (endDt.getTime() <= startDt.getTime()) {
        endDt = new Date(startDt.getTime() + 60 * 60 * 1000);
      }
    } else {
      endDt = new Date(startDt.getTime() + 60 * 60 * 1000);
    }

    endToken = formatIcsDateTime(
      endDt,
      endDt.getHours(),
      endDt.getMinutes()
    );

    const startLabel = `${String(startParsedTime.hours).padStart(2, '0')}:${String(
      startParsedTime.minutes
    ).padStart(2, '0')}`;
    const endLabel = `${String(endDt.getHours()).padStart(2, '0')}:${String(
      endDt.getMinutes()
    ).padStart(2, '0')}`;
    displayTime = `${startLabel} - ${endLabel}`;
  }

  const type = sanitizeCalendarText(ev.type) || 'Compromisso';
  const talentName = sanitizeCalendarText(ev.talentName);
  const client = sanitizeCalendarText(ev.client);
  const division = sanitizeCalendarText(ev.division);
  const location = sanitizeCalendarText(ev.location);
  const notes = sanitizeCalendarText(ev.notes);
  const title =
    sanitizeCalendarText(ev.title) ||
    (talentName ? `${type} - ${talentName}` : type);

  const safeIdBase = sanitizeCalendarText(ev.id || `${startToken}-${title}`)
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '') || `${startToken}-evt`;

  const descriptionParts = [];
  if (type) descriptionParts.push(`Categoria: ${type}`);
  if (talentName) descriptionParts.push(`Talento: ${talentName}`);
  if (client) descriptionParts.push(`Cliente: ${client}`);
  if (division) descriptionParts.push(`Divisão: ${division}`);
  if (notes) descriptionParts.push(`Observações: ${notes}`);

  const birthdayDedupeKey = isBirthday
    ? `${sanitizeCalendarText(ev.talentId) || talentName.toLowerCase()}-${
        ev.birthMonth || startDate.getMonth() + 1
      }-${ev.birthDay || startDate.getDate()}`
    : '';

  return {
    id: String(ev.id || safeIdBase),
    uid: `${safeIdBase}@posemanager`,
    title,
    type,
    talentName,
    client,
    division,
    location,
    notes,
    description: descriptionParts.join('\n'),
    isBirthday,
    birthdayDedupeKey,
    isAllDay,
    startToken,
    endToken,
    displayDate: formatBrDateFromLocal(startDate),
    displayTime,
  };
}

/**
 * Generates an RFC 5545 compliant .ics calendar string in America/Recife.
 * Deduplicates adjacent-year virtual birthdays so each talent gets one annual RRULE:FREQ=YEARLY event.
 */
export function buildIcsCalendar(events = [], options = {}) {
  const safeList = Array.isArray(events) ? events : [];
  const dtStamp = formatIcsUtcStamp(options.now instanceof Date ? options.now : new Date());
  const calName = sanitizeCalendarText(options.calendarName) || 'Calendario Evora Models';

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Evora Models//Pose Manager//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
    `X-WR-TIMEZONE:${CALENDAR_TIMEZONE}`,
    'BEGIN:VTIMEZONE',
    `TZID:${CALENDAR_TIMEZONE}`,
    `X-LIC-LOCATION:${CALENDAR_TIMEZONE}`,
    'BEGIN:STANDARD',
    'TZOFFSETFROM:-0300',
    'TZOFFSETTO:-0300',
    'TZNAME:-03',
    'DTSTART:19700101T000000',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];

  const seenBirthdays = new Set();
  const seenUids = new Set();
  let validCount = 0;
  let birthdayCount = 0;

  safeList.forEach((rawEv) => {
    const ev = normalizeEventForSync(rawEv);
    if (!ev) return;

    if (ev.isBirthday && ev.birthdayDedupeKey) {
      if (seenBirthdays.has(ev.birthdayDedupeKey)) return;
      seenBirthdays.add(ev.birthdayDedupeKey);
    }

    let uid = ev.uid;
    if (seenUids.has(uid)) {
      uid = `${ev.uid.replace(/@posemanager$/, '')}-${validCount + 1}@posemanager`;
    }
    seenUids.add(uid);

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${uid}`);
    lines.push(`DTSTAMP:${dtStamp}`);

    if (ev.isAllDay) {
      lines.push(`DTSTART;VALUE=DATE:${ev.startToken}`);
      lines.push(`DTEND;VALUE=DATE:${ev.endToken}`);
    } else {
      lines.push(`DTSTART;TZID=${CALENDAR_TIMEZONE}:${ev.startToken}`);
      lines.push(`DTEND;TZID=${CALENDAR_TIMEZONE}:${ev.endToken}`);
    }

    if (ev.isBirthday) {
      lines.push('RRULE:FREQ=YEARLY');
      birthdayCount += 1;
    }

    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    if (ev.location) {
      lines.push(`LOCATION:${escapeIcsText(ev.location)}`);
    }
    if (ev.description) {
      lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`);
    }
    if (ev.type) {
      lines.push(`CATEGORIES:${escapeIcsText(ev.type)}`);
    }
    lines.push('END:VEVENT');

    validCount += 1;
  });

  lines.push('END:VCALENDAR');

  const folded = lines.map(foldIcsLine).join('\r\n');
  return {
    icsContent: `${folded}\r\n`,
    validCount,
    birthdayCount,
  };
}

/**
 * Builds a Google Calendar event creation template URL in America/Recife.
 */
export function buildGoogleCalendarUrl(ev) {
  const normalized = normalizeEventForSync(ev);
  if (!normalized) return '';

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: normalized.title,
    dates: `${normalized.startToken}/${normalized.endToken}`,
    ctz: CALENDAR_TIMEZONE,
  });

  if (normalized.isBirthday) {
    params.set('recur', 'RRULE:FREQ=YEARLY');
  }
  if (normalized.location) {
    params.set('location', normalized.location);
  }
  if (normalized.description) {
    params.set('details', normalized.description);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Builds a clean, emoji-free PT-BR summary of active filters and events for clipboard sharing.
 */
export function buildEventsSummaryText(events = [], activeFilters = {}) {
  const safeList = Array.isArray(events) ? events : [];
  const filterEntries = [];
  if (activeFilters.talent) filterEntries.push(`Talento: ${sanitizeCalendarText(activeFilters.talent)}`);
  if (activeFilters.activity) filterEntries.push(`Atividade: ${sanitizeCalendarText(activeFilters.activity)}`);
  if (activeFilters.user) filterEntries.push(`Usuário: ${sanitizeCalendarText(activeFilters.user)}`);
  if (activeFilters.division) filterEntries.push(`Divisão: ${sanitizeCalendarText(activeFilters.division)}`);
  if (activeFilters.search) filterEntries.push(`Busca: ${sanitizeCalendarText(activeFilters.search)}`);

  const headerLines = [
    'Évora Models — Resumo do Calendário',
    `Fuso horário: ${CALENDAR_TIMEZONE}`,
    filterEntries.length > 0
      ? `Filtros ativos: ${filterEntries.join(' | ')}`
      : 'Filtros ativos: Nenhum (agenda completa)',
  ];

  const seenBirthdays = new Set();
  const normalizedItems = [];
  safeList.forEach((rawEv) => {
    const ev = normalizeEventForSync(rawEv);
    if (!ev) return;
    if (ev.isBirthday && ev.birthdayDedupeKey) {
      if (seenBirthdays.has(ev.birthdayDedupeKey)) return;
      seenBirthdays.add(ev.birthdayDedupeKey);
    }
    normalizedItems.push(ev);
  });

  if (normalizedItems.length === 0) {
    return [
      ...headerLines,
      '',
      'Nenhum evento encontrado para os filtros selecionados.',
    ].join('\n');
  }

  const eventLines = normalizedItems.map((ev) => {
    const meta = [ev.displayDate, ev.displayTime];
    if (ev.isBirthday) meta.push('Anual');
    if (ev.location) meta.push(ev.location);
    return `- [${meta.join(' • ')}] ${ev.title}`;
  });

  return [
    ...headerLines,
    `Total de eventos: ${normalizedItems.length}`,
    '',
    ...eventLines,
  ].join('\n');
}

/**
 * Triggers a browser download of an RFC 5545 .ics file.
 */
export function downloadIcsFile(icsContent, filename = 'calendario-evora.ics') {
  if (!icsContent) return;
  const blob = new Blob([icsContent], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }, 1000);
}
