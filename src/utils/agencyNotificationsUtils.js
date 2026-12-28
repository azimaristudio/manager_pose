import {
  dateKeyToIso,
  extractTalentBirthdayEvents,
  formatDateIsoFromDate,
  isFlightCalendarEvent,
  parseDateToLocal,
  resolveCategoryMeta,
} from '../services/calendarEventsService';
import { toMillisSafe } from './dispatchLogUtils';
import { toBrazilianTitleCase } from './textFormatters';

const READ_STORAGE_PREFIX = 'pose_agency_notifications_read_v1:';
const MAX_STORED_READ_IDS = 500;

export function getLocalTodayDate(now = new Date()) {
  const base =
    now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  return new Date(base.getFullYear(), base.getMonth(), base.getDate());
}

export function getLocalTodayIso(now = new Date()) {
  return formatDateIsoFromDate(getLocalTodayDate(now));
}

function normalizeLookupText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function parseTimeToLocalTimestamp(localDate, timeStr) {
  const base = getLocalTodayDate(localDate);
  const raw = String(timeStr || '').trim();
  const match = /^(\d{1,2}):(\d{2})/.exec(raw);
  if (match) {
    const hours = Math.min(23, Math.max(0, Number(match[1])));
    const minutes = Math.min(59, Math.max(0, Number(match[2])));
    return new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate(),
      hours,
      minutes,
      0,
      0
    ).getTime();
  }
  return base.getTime();
}

function buildTalentNameLookup(activeTalents = []) {
  const byName = new Map();
  (Array.isArray(activeTalents) ? activeTalents : []).forEach((talent) => {
    if (!talent?.id || talent.isDeleted === true) return;
    const candidates = [
      talent.stageName,
      talent.nomeArtistico,
      talent.fullName,
      talent.nomeCompleto,
    ];
    candidates.forEach((candidate) => {
      const key = normalizeLookupText(candidate);
      if (key && !byName.has(key)) {
        byName.set(key, talent);
      }
    });
  });
  return byName;
}

function resolveFlightRoute(ev) {
  const origin = String(ev?.departureFrom || '').trim();
  const dest = String(ev?.destination || '').trim();
  if (origin && dest) return `${origin} → ${dest}`;
  if (dest) return dest;
  if (origin) return origin;
  return String(ev?.location || ev?.subtitle || '').trim();
}

function collectTodayBirthdays({
  activeTalents = [],
  calendarEvents = [],
  deletedTalentIds = new Set(),
  todayDate,
  todayIso,
  talentByName,
}) {
  const results = [];
  const seenKeys = new Set();

  // 1. Derived from active talents' birth dates (local calendar date, no UTC shift)
  const talentBirthdays = extractTalentBirthdayEvents(
    activeTalents,
    todayDate.getFullYear()
  ).filter((ev) => ev?.dateIso === todayIso);

  talentBirthdays.forEach((ev) => {
    const talentId = ev.talentId ? String(ev.talentId) : '';
    const nameKey = normalizeLookupText(ev.talentName || ev.title);
    const dedupKey = talentId
      ? `bday:talent:${talentId}:${todayIso}`
      : `bday:name:${nameKey}:${todayIso}`;
    if (seenKeys.has(dedupKey)) return;
    seenKeys.add(dedupKey);
    if (nameKey) seenKeys.add(`bday:name:${nameKey}:${todayIso}`);

    results.push({
      ...ev,
      _notifId: talentId
        ? `bday_${talentId}_${todayIso}`
        : `bday_${ev.id}_${todayIso}`,
    });
  });

  // 2. Any manual calendar_events marked as Aniversário falling on local todayIso
  (Array.isArray(calendarEvents) ? calendarEvents : []).forEach((ev) => {
    if (!ev) return;
    const meta = resolveCategoryMeta(ev.categoryKey || ev.type);
    if (meta.key !== 'aniversario') return;

    const rawTalentId = ev.talentId ? String(ev.talentId) : '';
    if (rawTalentId && deletedTalentIds.has(rawTalentId)) return;

    const startIso = dateKeyToIso(
      ev.dateIso || ev.dateKey || ev.startDate || ev.date
    );
    if (startIso !== todayIso) return;

    const matchedTalent =
      !rawTalentId && ev.talentName
        ? talentByName.get(normalizeLookupText(ev.talentName))
        : null;
    const resolvedTalentId =
      rawTalentId || (matchedTalent?.id ? String(matchedTalent.id) : '');
    const talentName = toBrazilianTitleCase(
      ev.talentName || matchedTalent?.stageName || matchedTalent?.fullName || ''
    );
    const nameKey = normalizeLookupText(talentName || ev.title);

    if (
      (resolvedTalentId &&
        seenKeys.has(`bday:talent:${resolvedTalentId}:${todayIso}`)) ||
      (nameKey && seenKeys.has(`bday:name:${nameKey}:${todayIso}`))
    ) {
      return;
    }

    if (resolvedTalentId) {
      seenKeys.add(`bday:talent:${resolvedTalentId}:${todayIso}`);
    }
    if (nameKey) {
      seenKeys.add(`bday:name:${nameKey}:${todayIso}`);
    }

    results.push({
      ...ev,
      talentId: resolvedTalentId,
      talentName: talentName || ev.title || 'Aniversário',
      dateIso: todayIso,
      _notifId: resolvedTalentId
        ? `bday_${resolvedTalentId}_${todayIso}`
        : `bday_ev_${ev.id || nameKey}_${todayIso}`,
    });
  });

  return results;
}

function collectTodayFlights({
  activeTalents = [],
  calendarEvents = [],
  deletedTalentIds = new Set(),
  todayIso,
  talentByName,
}) {
  const results = [];
  const seenSignatures = new Set();

  const tryPushFlight = (rawEv, sourceTag) => {
    if (!rawEv || typeof rawEv !== 'object') return;
    const rawTalentId = rawEv.talentId ? String(rawEv.talentId) : '';
    if (rawTalentId && deletedTalentIds.has(rawTalentId)) return;

    const startIso = dateKeyToIso(
      rawEv.dateIso ||
        rawEv.departureDate ||
        rawEv.dateKey ||
        rawEv.startDate ||
        rawEv.date
    );
    const endIso = dateKeyToIso(
      rawEv.endDateIso ||
        rawEv.returnDate ||
        rawEv.endDateKey ||
        rawEv.endDate
    );

    const extraDates = Array.isArray(rawEv.dates)
      ? rawEv.dates
      : Array.isArray(rawEv.workDates)
      ? rawEv.workDates
      : [];
    const hasExtraLegToday = extraDates.some(
      (row) => dateKeyToIso(row?.date) === todayIso
    );

    const isDepartureToday = startIso === todayIso;
    const isReturnToday = Boolean(
      endIso && endIso === todayIso && endIso !== startIso
    );

    if (!isDepartureToday && !isReturnToday && !hasExtraLegToday) {
      return;
    }

    const matchedTalent =
      !rawTalentId && rawEv.talentName
        ? talentByName.get(normalizeLookupText(rawEv.talentName))
        : null;
    const resolvedTalentId =
      rawTalentId || (matchedTalent?.id ? String(matchedTalent.id) : '');
    const talentName = toBrazilianTitleCase(
      rawEv.talentName ||
        matchedTalent?.stageName ||
        matchedTalent?.fullName ||
        ''
    );

    const leg = isReturnToday && !isDepartureToday ? 'volta' : 'ida';
    const legTime =
      leg === 'volta'
        ? String(rawEv.returnTime || rawEv.endTime || '').trim()
        : String(rawEv.departureTime || rawEv.startTime || '').trim();
    const route = resolveFlightRoute(rawEv);

    const semanticSig = [
      resolvedTalentId || normalizeLookupText(talentName) || 'agency',
      todayIso,
      leg,
      normalizeLookupText(route || rawEv.title || 'voo'),
      legTime,
    ].join('|');

    if (seenSignatures.has(semanticSig)) return;
    seenSignatures.add(semanticSig);

    const stableKey = rawEv.id
      ? `${sourceTag}_${String(rawEv.id)}`
      : `${sourceTag}_${resolvedTalentId || normalizeLookupText(talentName) || 'voo'}_${normalizeLookupText(route || rawEv.title)}`;

    results.push({
      ...rawEv,
      talentId: resolvedTalentId,
      talentName,
      route,
      leg,
      legTime,
      dateIso: todayIso,
      _notifId: `voo_${stableKey}_${todayIso}_${leg}`,
    });
  };

  // 1. Primary source: Firestore calendar_events (synced with CalendarView & TalentFlightsTab)
  (Array.isArray(calendarEvents) ? calendarEvents : []).forEach((ev) => {
    if (!isFlightCalendarEvent(ev)) return;
    tryPushFlight(ev, 'cal');
  });

  // 2. Legacy talent.overview.voos & flight entries in talent.overview.agenda
  (Array.isArray(activeTalents) ? activeTalents : []).forEach((talent) => {
    if (
      !talent ||
      talent.isDeleted === true ||
      talent.trashed === true ||
      talent.deleted === true
    ) {
      return;
    }

    const talentName = toBrazilianTitleCase(
      talent.stageName ||
        talent.nomeArtistico ||
        talent.fullName ||
        talent.nomeCompleto ||
        ''
    );

    const legacyVoos = Array.isArray(talent.overview?.voos)
      ? talent.overview.voos
      : [];
    legacyVoos.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      tryPushFlight(
        {
          ...item,
          id: item.id || `${talent.id}_legacy_${idx}`,
          talentId: String(talent.id),
          talentName,
        },
        'legacy'
      );
    });

    const legacyAgenda = Array.isArray(talent.overview?.agenda)
      ? talent.overview.agenda
      : [];
    legacyAgenda.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      if (!isFlightCalendarEvent(item)) return;
      tryPushFlight(
        {
          ...item,
          id: item.id || `${talent.id}_agenda_${idx}`,
          talentId: String(talent.id),
          talentName,
        },
        'agenda'
      );
    });
  });

  return results;
}

export function buildAgencyNotifications({
  standByTalents = [],
  activePendingUpdates = [],
  evaluatedPackages = [],
  contractAlerts = [],
  activeTalents = [],
  deletedTalentIds = new Set(),
  calendarEvents = [],
  now = new Date(),
} = {}) {
  const todayDate = getLocalTodayDate(now);
  const todayIso = formatDateIsoFromDate(todayDate);
  const talentByName = buildTalentNameLookup(activeTalents);

  const todayBirthdayEvents = collectTodayBirthdays({
    activeTalents,
    calendarEvents,
    deletedTalentIds,
    todayDate,
    todayIso,
    talentByName,
  });

  const todayFlightEvents = collectTodayFlights({
    activeTalents,
    calendarEvents,
    deletedTalentIds,
    todayIso,
    talentByName,
  });

  const rawItems = [];

  // Today's Flights (Voo)
  todayFlightEvents.forEach((flight) => {
    const legLabel =
      flight.leg === 'volta'
        ? 'Retorno hoje'
        : flight.flightType === 'Ida e volta'
        ? 'Partida hoje'
        : 'Voo hoje';
    const title = flight.talentName
      ? flight.route
        ? `${flight.talentName} — ${flight.route}`
        : flight.talentName
      : flight.title || 'Voo agendado';

    const subtitleParts = [legLabel];
    if (flight.airline || flight.flightNumber) {
      subtitleParts.push(
        [flight.airline, flight.flightNumber].filter(Boolean).join(' ')
      );
    } else if (flight.flightType) {
      subtitleParts.push(flight.flightType);
    } else if (!flight.talentName && flight.route) {
      subtitleParts.push(flight.route);
    }

    const targetUrl = flight.talentId
      ? `/talentos?talent=${encodeURIComponent(String(flight.talentId))}&tab=Voos`
      : `/calendario?event=${encodeURIComponent(String(flight.id || ''))}&date=${todayIso}`;

    rawItems.push({
      id: flight._notifId,
      type: 'voo',
      iconKey: 'voo',
      badge: flight.leg === 'volta' ? 'Voo · Retorno hoje' : 'Voo hoje',
      badgeClass: 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35',
      title,
      subtitle: subtitleParts.filter(Boolean).join(' · '),
      dateLabel: flight.legTime ? `Hoje · ${flight.legTime}` : 'Hoje',
      timestampMs: parseTimeToLocalTimestamp(todayDate, flight.legTime || '12:00'),
      targetUrl,
    });
  });

  // Today's Birthdays (Aniversário)
  todayBirthdayEvents.forEach((bday) => {
    const name = toBrazilianTitleCase(bday.talentName || bday.title || 'Talento');
    const ageLabel =
      typeof bday.turningAge === 'number' && bday.turningAge > 0
        ? `Completa ${bday.turningAge} anos hoje`
        : 'Aniversário hoje';
    const subtitle = bday.division ? `${ageLabel} · ${bday.division}` : ageLabel;
    const targetUrl = bday.talentId
      ? `/talentos?talent=${encodeURIComponent(String(bday.talentId))}&tab=Info`
      : `/calendario?event=${encodeURIComponent(String(bday.id || ''))}&date=${todayIso}`;

    rawItems.push({
      id: bday._notifId,
      type: 'aniversario',
      iconKey: 'aniversario',
      badge: 'Aniversário hoje',
      badgeClass: 'bg-rose-500/15 text-rose-300 border border-rose-500/35',
      title: name,
      subtitle,
      dateLabel: 'Hoje',
      timestampMs: parseTimeToLocalTimestamp(todayDate, '09:00'),
      targetUrl,
    });
  });

  // Stand-by / New Ficha Online submissions
  if (Array.isArray(standByTalents)) {
    standByTalents.forEach((talent) => {
      if (!talent?.id) return;
      const name = toBrazilianTitleCase(
        talent.stageName || talent.fullName || 'Talento'
      );
      rawItems.push({
        id: `ficha_${talent.id}`,
        type: 'ficha',
        iconKey: 'ficha',
        badge: 'Nova ficha recebida',
        badgeClass: 'bg-amber-500/10 text-amber-400 border border-amber-500/35',
        title: name,
        subtitle:
          talent.source === 'ficha_online'
            ? 'Cadastro enviado pela Ficha Online'
            : 'Talento em Stand by aguardando aprovação',
        timestampMs: toMillisSafe(talent.createdAt || talent.createdAtIso),
        targetUrl: `/talentos?talent=${encodeURIComponent(String(talent.id))}`,
      });
    });
  }

  // Pending Polas & Measures updates
  if (Array.isArray(activePendingUpdates)) {
    activePendingUpdates.forEach((upd) => {
      if (!upd?.id) return;
      const name = toBrazilianTitleCase(upd.talentName || 'Talento');
      rawItems.push({
        id: `pola_${upd.id}`,
        type: 'polas',
        iconKey: 'polas',
        badge: 'Polas enviadas',
        badgeClass: 'bg-amber-500/10 text-amber-400 border border-amber-500/35',
        title: name,
        subtitle: 'Atualização semanal de Polas & Medidas pendente',
        timestampMs: toMillisSafe(upd.createdAt || upd.createdAtIso),
        targetUrl: upd.talentId
          ? `/talentos?talent=${encodeURIComponent(String(upd.talentId))}`
          : '/talentos',
      });
    });
  }

  // Evaluated Client Casting Packages
  if (Array.isArray(evaluatedPackages)) {
    evaluatedPackages.forEach((pkg) => {
      const token = pkg?.token || pkg?.id;
      if (!token) return;
      const clientDisplay = toBrazilianTitleCase(pkg.clientName || 'Cliente');
      const selectedCount = Array.isArray(
        pkg.clientSelection?.selectedTalentIds
      )
        ? pkg.clientSelection.selectedTalentIds.length
        : 0;
      rawItems.push({
        id: `pkg_${token}`,
        type: 'package',
        iconKey: 'package',
        badge: 'Cliente avaliou o pacote',
        badgeClass: 'bg-sky-500/15 text-sky-300 border border-sky-500/35',
        title: `${clientDisplay} — ${pkg.title || 'Pacote'}`,
        subtitle: `${selectedCount} ${
          selectedCount === 1
            ? 'talento selecionado'
            : 'talentos selecionados'
        }`,
        timestampMs: toMillisSafe(
          pkg.clientSelection?.submittedAt || pkg.updatedAt || pkg.createdAt
        ),
        targetUrl: `/pacotes?evaluate=${encodeURIComponent(String(token))}`,
      });
    });
  }

  // Contract Alerts
  if (Array.isArray(contractAlerts)) {
    contractAlerts.forEach((ctr) => {
      if (!ctr?.talentId || !ctr?.id) return;
      const name = toBrazilianTitleCase(ctr.talentName || 'Talento');
      const severity = ctr.alert?.severity;
      const badgeClass =
        severity === 'danger'
          ? 'bg-red-500/15 text-red-400 border border-red-500/35'
          : severity === 'warning'
          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/35'
          : 'bg-sky-500/15 text-sky-300 border border-sky-500/35';

      rawItems.push({
        id: `ctr_${ctr.talentId}_${ctr.id}`,
        type: 'contract',
        iconKey: 'contract',
        badge: ctr.alert?.badgeLabel || 'Alerta de Contrato',
        badgeClass,
        title: `${name} — ${ctr.contractor || ctr.type}`,
        subtitle: ctr.alert?.detailLabel || ctr.title,
        timestampMs: toMillisSafe(ctr.updatedAt || ctr.createdAt),
        targetUrl: `/talentos?talent=${encodeURIComponent(
          String(ctr.talentId)
        )}&tab=Contratos`,
      });
    });
  }

  // Final strict deduplication by canonical notification ID
  const deduped = [];
  const seenIds = new Set();
  rawItems.forEach((item) => {
    if (!item?.id || seenIds.has(item.id)) return;
    seenIds.add(item.id);
    deduped.push(item);
  });

  deduped.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));

  return {
    todayIso,
    todayBirthdayEvents,
    todayFlightEvents,
    notifications: deduped,
  };
}

export function getReadNotificationsStorageKey(userId) {
  return `${READ_STORAGE_PREFIX}${userId || 'anon'}`;
}

export function readStoredReadNotificationIds(userId) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return new Set();
    }
    const raw = window.localStorage.getItem(
      getReadNotificationsStorageKey(userId)
    );
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.ids)
      ? parsed.ids
      : [];
    return new Set(
      list
        .map((item) => String(item || '').trim())
        .filter(Boolean)
    );
  } catch {
    return new Set();
  }
}

export function writeStoredReadNotificationIds(userId, idsIterable) {
  const unique = Array.from(
    new Set(
      Array.from(idsIterable || [])
        .map((item) => String(item || '').trim())
        .filter(Boolean)
    )
  ).slice(-MAX_STORED_READ_IDS);

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        getReadNotificationsStorageKey(userId),
        JSON.stringify({ ids: unique, updatedAt: Date.now() })
      );
    }
  } catch {
    // Ignore storage quota / private-mode errors
  }

  return new Set(unique);
}

export function countUnreadNotifications(notifications = [], readIds = new Set()) {
  if (!Array.isArray(notifications) || notifications.length === 0) return 0;
  const readSet = readIds instanceof Set ? readIds : new Set(readIds || []);
  const seen = new Set();
  let count = 0;
  notifications.forEach((item) => {
    const id = item?.id;
    if (!id || seen.has(id)) return;
    seen.add(id);
    if (!readSet.has(id)) {
      count += 1;
    }
  });
  return count;
}

export function parseLocalDateSafe(value) {
  return parseDateToLocal(value);
}
