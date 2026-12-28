import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  LayoutList,
  Filter,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  Download,
  X,
  Clock,
  MapPin,
  User,
  Briefcase,
  CheckCircle2,
  AlertTriangle,
  GripVertical,
  Smartphone,
} from 'lucide-react';
import AddForaModal from './modals/AddForaModal';
import AddFeriasModal from './modals/AddFeriasModal';
import AddVooModal from './modals/AddVooModal';
import AddOpcaoModal from './modals/AddOpcaoModal';
import AddPRoupaModal from './modals/AddPRoupaModal';
import AddTrabalhoModal from './modals/AddTrabalhoModal';
import AddVisitaModal from './modals/AddVisitaModal';
import EventDetailModal from './modals/EventDetailModal';
import DeviceSyncModal from './modals/DeviceSyncModal';
import PageHeader from '../ui/PageHeader';
import SlidingIndicator, { useSlidingIndicator } from '../ui/SlidingIndicator';
import { auth } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import {
  createCalendarEvent,
  dateKeyToIso,
  deleteCalendarEvent,
  expandEventIsoDates,
  extractLegacyTalentAgendaEvents,
  extractTalentBirthdayEvents,
  formatDateIsoFromDate,
  formatDateKeyFromDate,
  parseDateToLocal,
  subscribeToCalendarEvents,
  updateCalendarEvent,
} from '../../services/calendarEventsService';
import {
  DEFAULT_CALENDAR_SETTINGS,
  normalizeEventTypesList,
  resolveEventTypeVisual,
  seedCalendarSettingsIfNeeded,
  subscribeToCalendarSettings,
} from '../../services/calendarSettingsService';
import { stripEmojis } from '../../utils/fichaValidation';
import { toBrazilianTitleCase } from '../../utils/textFormatters';
import {
  buildIcsCalendar,
  downloadIcsFile,
} from '../../utils/calendarDeviceSync';

function normalizeCalendarText(val) {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

const WEEKDAY_HEADERS_MONDAY = [
  { label: 'Seg', dayOfWeek: 1 },
  { label: 'Ter', dayOfWeek: 2 },
  { label: 'Qua', dayOfWeek: 3 },
  { label: 'Qui', dayOfWeek: 4 },
  { label: 'Sex', dayOfWeek: 5 },
  { label: 'Sáb', dayOfWeek: 6 },
  { label: 'Dom', dayOfWeek: 0 },
];
const WEEKDAY_HEADERS_SUNDAY = [
  { label: 'Dom', dayOfWeek: 0 },
  { label: 'Seg', dayOfWeek: 1 },
  { label: 'Ter', dayOfWeek: 2 },
  { label: 'Qua', dayOfWeek: 3 },
  { label: 'Qui', dayOfWeek: 4 },
  { label: 'Sex', dayOfWeek: 5 },
  { label: 'Sáb', dayOfWeek: 6 },
];
const WEEKDAY_SHORT_BY_DAY = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const VIEW_KEY_TO_MODE = {
  mes: 'MÊS',
  semana: 'SEMANA',
  dia: 'DIA',
};
const WEEKDAY_FULL_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function buildMonthGrid(currentDate, todayKey, weekStartsOn = 'monday') {
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const firstDayOfMonth = new Date(year, month, 1);
  const startOffset =
    weekStartsOn === 'sunday'
      ? firstDayOfMonth.getDay()
      : (firstDayOfMonth.getDay() + 6) % 7;

  const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const prevMonthDate = new Date(year, month - 1, 1);
  const nextMonthDate = new Date(year, month + 1, 1);

  const cells = [];

  for (let i = startOffset - 1; i >= 0; i -= 1) {
    const dayNum = daysInPrevMonth - i;
    const m = prevMonthDate.getMonth();
    const y = prevMonthDate.getFullYear();
    const d = new Date(y, m, dayNum);
    const dateKey = formatDateKeyFromDate(d);
    const isoDate = formatDateIsoFromDate(d);
    cells.push({
      day: dayNum,
      month: m,
      year: y,
      dayOfWeek: d.getDay(),
      dateKey,
      isoDate,
      isCurrentMonth: false,
      isToday: dateKey === todayKey,
    });
  }

  for (let dayNum = 1; dayNum <= daysInCurrentMonth; dayNum += 1) {
    const d = new Date(year, month, dayNum);
    const dateKey = formatDateKeyFromDate(d);
    const isoDate = formatDateIsoFromDate(d);
    cells.push({
      day: dayNum,
      month,
      year,
      dayOfWeek: d.getDay(),
      dateKey,
      isoDate,
      isCurrentMonth: true,
      isToday: dateKey === todayKey,
    });
  }

  const remainingCells = 42 - cells.length;
  for (let dayNum = 1; dayNum <= remainingCells; dayNum += 1) {
    const m = nextMonthDate.getMonth();
    const y = nextMonthDate.getFullYear();
    const d = new Date(y, m, dayNum);
    const dateKey = formatDateKeyFromDate(d);
    const isoDate = formatDateIsoFromDate(d);
    cells.push({
      day: dayNum,
      month: m,
      year: y,
      dayOfWeek: d.getDay(),
      dateKey,
      isoDate,
      isCurrentMonth: false,
      isToday: dateKey === todayKey,
    });
  }

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  return weeks;
}

function buildWeekDays(currentDate, todayKey, weekStartsOn = 'monday') {
  const base = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    currentDate.getDate()
  );
  const dayOfWeekOffset =
    weekStartsOn === 'sunday' ? base.getDay() : (base.getDay() + 6) % 7;
  const weekStart = new Date(base);
  weekStart.setDate(base.getDate() - dayOfWeekOffset);

  const days = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    const dateKey = formatDateKeyFromDate(d);
    const isoDate = formatDateIsoFromDate(d);
    days.push({
      date: d,
      day: d.getDate(),
      month: d.getMonth(),
      year: d.getFullYear(),
      dayOfWeek: d.getDay(),
      weekdayShort: WEEKDAY_SHORT_BY_DAY[d.getDay()],
      weekdayFull: WEEKDAY_FULL_PT[d.getDay()],
      dateKey,
      isoDate,
      isToday: dateKey === todayKey,
    });
  }
  return days;
}

function getEventChipMeta(ev) {
  const type = String(ev?.type || '').trim();
  const title = String(ev?.title || '').trim();
  const talentName = String(ev?.talentName || '').trim();
  const startTime = String(ev?.startTime || '').trim();
  const endTime = String(ev?.endTime || '').trim();
  const client = String(ev?.client || '').trim();
  const location = String(ev?.location || '').trim();
  const isBirthday = ev?.source === 'birthday' || type === 'Aniversário';

  let label = title || type || 'Compromisso';
  if (isBirthday) {
    label = talentName ? `Aniversário · ${talentName}` : title || 'Aniversário';
  } else if (
    talentName &&
    !normalizeCalendarText(title).includes(normalizeCalendarText(talentName))
  ) {
    label = `${label} — ${talentName}`;
  }

  const timeRange = startTime
    ? endTime
      ? `${startTime} – ${endTime}`
      : startTime
    : '';
  const sublabel = [timeRange, talentName, client].filter(Boolean).join(' • ');
  const tooltip = [type, title, talentName, timeRange, client, location]
    .filter(Boolean)
    .join(' • ');

  return { label, sublabel, tooltip };
}

export default function CalendarView({ talents = [] }) {
  const { user, authLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [currentDate, setCurrentDate] = useState(() => new Date());

  const [talentSearch, setTalentSearch] = useState('');
  const [talentFilter, setTalentFilter] = useState('Todos os talentos');
  const [userFilter, setUserFilter] = useState('Todos');
  const [activityFilter, setActivityFilter] = useState('Todas as atividades');
  const [divisionFilter, setDivisionFilter] = useState('Todos selecionados');

  const [activeViewMode, setActiveViewMode] = useState('MÊS');
  const viewModeIndicator = useSlidingIndicator(activeViewMode);
  const [calendarSettings, setCalendarSettings] = useState(
    DEFAULT_CALENDAR_SETTINGS
  );
  const hasUserChangedViewRef = useRef(false);
  const [searchDateInput, setSearchDateInput] = useState('');

  const [isAddDropdownOpen, setIsAddDropdownOpen] = useState(false);
  const [isCategoryPopupOpen, setIsCategoryPopupOpen] = useState(false);
  const [isDeviceSyncModalOpen, setIsDeviceSyncModalOpen] = useState(false);
  const [isLegendOpen, setIsLegendOpen] = useState(true);
  const [activeModalKey, setActiveModalKey] = useState(null);
  const [selectedDateKey, setSelectedDateKey] = useState('');

  const [detailModalState, setDetailModalState] = useState({
    isOpen: false,
    mode: 'view',
    event: null,
  });

  const [firestoreEvents, setFirestoreEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState('');
  const [toast, setToast] = useState(null);

  const [draggedActivity, setDraggedActivity] = useState(null);
  const [dragOverDateKey, setDragOverDateKey] = useState('');
  const [touchDragging, setTouchDragging] = useState(false);

  const dropdownRef = useRef(null);
  const dragBadgeRef = useRef(null);
  const transparentDragImgRef = useRef(null);
  const pointerStartRef = useRef(null);
  const suppressNextClickRef = useRef(false);
  const handledDeepLinkRef = useRef('');

  const deepLinkTarget = useMemo(() => {
    const stateObj =
      location.state && typeof location.state === 'object' ? location.state : {};
    const eventId = String(
      stateObj.openEventId ||
        stateObj.focusEventId ||
        searchParams.get('event') ||
        searchParams.get('openEventId') ||
        searchParams.get('focusEventId') ||
        ''
    ).trim();
    const focusDateIso = String(
      stateObj.focusDateIso || searchParams.get('date') || ''
    ).trim();
    const requestKey =
      eventId || focusDateIso
        ? `${location.key || 'default'}:${eventId}:${focusDateIso}`
        : '';
    return { eventId, focusDateIso, requestKey };
  }, [location.key, location.state, searchParams]);

  const activeTalents = useMemo(
    () =>
      Array.isArray(talents)
        ? talents.filter(
            (t) =>
              t &&
              t.isDeleted !== true &&
              t.trashed !== true &&
              t.deleted !== true
          )
        : [],
    [talents]
  );

  const talentFilterOptions = useMemo(() => {
    const options = [];
    activeTalents.forEach((t) => {
      const id = String(t.id || '').trim();
      if (!id) return;
      const rawStage = stripEmojis(
        t.personalInfo?.stageName ||
          t.stageName ||
          t.name ||
          t.personalInfo?.fullName ||
          t.fullName ||
          ''
      ).trim();
      const rawFull = stripEmojis(
        t.personalInfo?.fullName || t.fullName || ''
      ).trim();
      const label = toBrazilianTitleCase(rawStage);
      if (!label) return;

      const normalizedNames = new Set();
      [label, rawStage, rawFull, t.name].forEach((candidate) => {
        const norm = normalizeCalendarText(stripEmojis(candidate || ''));
        if (norm) normalizedNames.add(norm);
      });

      options.push({ id, label, normalizedNames });
    });

    return options.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  }, [activeTalents]);

  const selectedTalentOption = useMemo(() => {
    if (talentFilter === 'Todos os talentos') return null;
    return talentFilterOptions.find((opt) => opt.id === talentFilter) || null;
  }, [talentFilter, talentFilterOptions]);

  const todayKey = useMemo(() => formatDateKeyFromDate(new Date()), []);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    if (!user || !auth.currentUser) {
      setFirestoreEvents([]);
      setEventsLoading(false);
      return undefined;
    }

    setEventsLoading(true);
    setEventsError('');
    const unsubscribe = subscribeToCalendarEvents(
      (items) => {
        setFirestoreEvents(Array.isArray(items) ? items : []);
        setEventsLoading(false);
      },
      (err) => {
        console.error('Erro ao carregar eventos do calendário:', err);
        setEventsError('Não foi possível carregar os eventos do calendário.');
        setEventsLoading(false);
      }
    );
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [user?.uid, authLoading]);

  useEffect(() => {
    if (authLoading || !user || !auth.currentUser) {
      return undefined;
    }

    seedCalendarSettingsIfNeeded(user);
    const unsubscribe = subscribeToCalendarSettings((nextSettings) => {
      setCalendarSettings(nextSettings);
      if (!hasUserChangedViewRef.current) {
        const mappedMode =
          VIEW_KEY_TO_MODE[nextSettings?.view?.defaultView] || 'MÊS';
        setActiveViewMode(mappedMode);
      }
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [user?.uid, authLoading]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsAddDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const img = new Image();
    img.src = canvas.toDataURL('image/png');
    transparentDragImgRef.current = img;
  }, []);

  useEffect(() => {
    if (!draggedActivity) return undefined;
    const handleWindowDragOver = (e) => {
      if (dragBadgeRef.current && (e.clientX || e.clientY)) {
        dragBadgeRef.current.style.transform = `translate3d(${e.clientX + 14}px, ${
          e.clientY + 14
        }px, 0)`;
      }
    };
    window.addEventListener('dragover', handleWindowDragOver);
    return () => window.removeEventListener('dragover', handleWindowDragOver);
  }, [draggedActivity]);

  const legacyAgendaEvents = useMemo(
    () => extractLegacyTalentAgendaEvents(activeTalents),
    [activeTalents]
  );

  const birthdayEvents = useMemo(
    () =>
      extractTalentBirthdayEvents(activeTalents, currentDate.getFullYear(), {
        includeAdjacentMonthsForMonth: currentDate.getMonth(),
      }),
    [activeTalents, currentDate]
  );

  const allEvents = useMemo(
    () => [...firestoreEvents, ...legacyAgendaEvents, ...birthdayEvents],
    [firestoreEvents, legacyAgendaEvents, birthdayEvents]
  );

  useEffect(() => {
    if (!deepLinkTarget.requestKey) return;
    if (handledDeepLinkRef.current === deepLinkTarget.requestKey) return;

    if (!deepLinkTarget.eventId && deepLinkTarget.focusDateIso) {
      const parsedDate = parseDateToLocal(deepLinkTarget.focusDateIso);
      if (parsedDate) {
        setCurrentDate(parsedDate);
      }
      handledDeepLinkRef.current = deepLinkTarget.requestKey;
      navigate('/calendario', { replace: true, state: null });
      return;
    }

    if (!deepLinkTarget.eventId) return;

    const targetDate = deepLinkTarget.focusDateIso
      ? parseDateToLocal(deepLinkTarget.focusDateIso)
      : null;

    if (
      targetDate &&
      (currentDate.getFullYear() !== targetDate.getFullYear() ||
        currentDate.getMonth() !== targetDate.getMonth())
    ) {
      setCurrentDate(targetDate);
      return;
    }

    const bdayYearMatch = /^bday-.+-(\d{4})$/.exec(deepLinkTarget.eventId);
    const bdayTargetYear = bdayYearMatch ? Number(bdayYearMatch[1]) : null;
    if (
      !targetDate &&
      bdayTargetYear &&
      currentDate.getFullYear() !== bdayTargetYear
    ) {
      setCurrentDate(new Date(bdayTargetYear, currentDate.getMonth(), 1));
      return;
    }

    const foundEvent = allEvents.find(
      (ev) => ev && String(ev.id) === deepLinkTarget.eventId
    );

    if (foundEvent) {
      handledDeepLinkRef.current = deepLinkTarget.requestKey;
      const eventDate = parseDateToLocal(
        foundEvent.dateIso || foundEvent.dateKey
      );
      if (eventDate) {
        setCurrentDate(eventDate);
      }
      setDetailModalState({
        isOpen: true,
        mode: 'view',
        event: foundEvent,
      });
      navigate('/calendario', { replace: true, state: null });
      return;
    }

    if (!eventsLoading) {
      handledDeepLinkRef.current = deepLinkTarget.requestKey;
      showToast('Evento não encontrado ou já removido do calendário.', 'error');
      navigate('/calendario', { replace: true, state: null });
    }
  }, [deepLinkTarget, allEvents, eventsLoading, currentDate, navigate]);

  const uniqueBookers = useMemo(() => {
    const names = new Set();
    firestoreEvents.forEach((ev) => {
      const name = String(ev.createdBy || ev.bookerName || '').trim();
      if (name) names.add(name);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [firestoreEvents]);

  const currentUserName = useMemo(
    () =>
      user?.displayName ||
      user?.email?.split('@')[0] ||
      '',
    [user]
  );

  const configuredEventTypes = useMemo(
    () => normalizeEventTypesList(calendarSettings?.eventTypes),
    [calendarSettings?.eventTypes]
  );

  const activeEventTypes = useMemo(
    () => configuredEventTypes.filter((item) => item.active !== false),
    [configuredEventTypes]
  );

  const creatableEventTypes = useMemo(
    () => activeEventTypes.filter((item) => !item.isSystem),
    [activeEventTypes]
  );

  const weekStartsOn =
    calendarSettings?.view?.weekStartsOn === 'sunday' ? 'sunday' : 'monday';
  const showWeekends = calendarSettings?.view?.showWeekends !== false;
  const showBirthdaysByDefault =
    calendarSettings?.view?.showBirthdaysByDefault !== false;
  const showFlightsByDefault =
    calendarSettings?.view?.showFlightsByDefault !== false;

  const visibleWeekdayHeaders = useMemo(() => {
    const base =
      weekStartsOn === 'sunday'
        ? WEEKDAY_HEADERS_SUNDAY
        : WEEKDAY_HEADERS_MONDAY;
    return showWeekends
      ? base
      : base.filter((d) => d.dayOfWeek !== 0 && d.dayOfWeek !== 6);
  }, [weekStartsOn, showWeekends]);

  const filteredEvents = useMemo(() => {
    const q = normalizeCalendarText(talentSearch);
    return allEvents.filter((ev) => {
      if (activityFilter === 'Todas as atividades') {
        const isBirthday =
          ev?.source === 'birthday' ||
          normalizeCalendarText(ev?.type) === 'aniversario';
        const isFlight =
          normalizeCalendarText(ev?.categoryKey) === 'voo' ||
          normalizeCalendarText(ev?.type) === 'voo';
        if (isBirthday && !showBirthdaysByDefault) return false;
        if (isFlight && !showFlightsByDefault) return false;
      }

      if (selectedTalentOption) {
        const evTalentId = String(ev.talentId || '').trim();
        if (evTalentId) {
          if (evTalentId !== selectedTalentOption.id) return false;
        } else {
          const candidateNames = [ev.talentName, ev.talentFullName, ev.talent]
            .map((n) => normalizeCalendarText(stripEmojis(n || '')))
            .filter(Boolean);
          const matchesName = candidateNames.some((n) =>
            selectedTalentOption.normalizedNames.has(n)
          );
          if (!matchesName) return false;
        }
      }

      if (q) {
        const haystack = normalizeCalendarText(
          [
            ev.title,
            ev.talentName,
            ev.talentFullName,
            ev.client,
            ev.location,
            ev?.type,
            ev.notes,
          ]
            .filter(Boolean)
            .join(' ')
        );
        if (!haystack.includes(q)) return false;
      }

      if (userFilter === 'Você') {
        const isMine =
          (user?.uid && ev.createdByUid === user.uid) ||
          (currentUserName &&
            String(ev.createdBy || '').toLowerCase() ===
              currentUserName.toLowerCase());
        if (!isMine) return false;
      } else if (userFilter !== 'Todos') {
        if (
          String(ev.createdBy || ev.bookerName || '').toLowerCase() !==
          userFilter.toLowerCase()
        ) {
          return false;
        }
      }

      if (activityFilter !== 'Todas as atividades') {
        if (
          normalizeCalendarText(ev?.type) !==
          normalizeCalendarText(activityFilter)
        ) {
          return false;
        }
      }

      if (divisionFilter !== 'Todos selecionados') {
        const divVal = String(ev.division || ev.department || '').toLowerCase();
        if (!divVal.includes(divisionFilter.toLowerCase())) {
          return false;
        }
      }

      return true;
    });
  }, [
    allEvents,
    selectedTalentOption,
    talentSearch,
    userFilter,
    currentUserName,
    user?.uid,
    activityFilter,
    divisionFilter,
    showBirthdaysByDefault,
    showFlightsByDefault,
  ]);

  const hasActiveSidebarFilters =
    talentFilter !== 'Todos os talentos' ||
    userFilter !== 'Todos' ||
    activityFilter !== 'Todas as atividades' ||
    divisionFilter !== 'Todos selecionados';

  const activeFilterChips = useMemo(() => {
    const chips = [];
    const trimmedSearch = talentSearch.trim();
    if (trimmedSearch) {
      chips.push({
        key: 'search',
        label: `Busca: "${trimmedSearch}"`,
        onRemove: () => setTalentSearch(''),
      });
    }
    if (selectedTalentOption) {
      chips.push({
        key: 'talent',
        label: `Talento: ${selectedTalentOption.label}`,
        onRemove: () => setTalentFilter('Todos os talentos'),
      });
    }
    if (userFilter !== 'Todos') {
      chips.push({
        key: 'user',
        label: `Usuário: ${userFilter}`,
        onRemove: () => setUserFilter('Todos'),
      });
    }
    if (activityFilter !== 'Todas as atividades') {
      chips.push({
        key: 'activity',
        label: `Atividade: ${activityFilter}`,
        onRemove: () => setActivityFilter('Todas as atividades'),
      });
    }
    if (divisionFilter !== 'Todos selecionados') {
      chips.push({
        key: 'division',
        label: `Divisão: ${divisionFilter}`,
        onRemove: () => setDivisionFilter('Todos selecionados'),
      });
    }
    return chips;
  }, [
    talentSearch,
    selectedTalentOption,
    userFilter,
    activityFilter,
    divisionFilter,
    showBirthdaysByDefault,
    showFlightsByDefault,
  ]);

  const hasAnyActiveFilter = activeFilterChips.length > 0;

  const handleClearAllFilters = useCallback(() => {
    setTalentSearch('');
    setTalentFilter('Todos os talentos');
    setUserFilter('Todos');
    setActivityFilter('Todas as atividades');
    setDivisionFilter('Todos selecionados');
  }, []);

  const allEventsByIsoDate = useMemo(() => {
    const map = new Map();
    allEvents.forEach((ev) => {
      if (!ev) return;
      const isoDates = expandEventIsoDates(ev);
      isoDates.forEach((iso) => {
        if (!map.has(iso)) map.set(iso, []);
        map.get(iso).push(ev);
      });
    });
    return map;
  }, [allEvents]);

  const eventsByIsoDate = useMemo(() => {
    const map = new Map();
    filteredEvents.forEach((ev) => {
      if (!ev) return;
      const isoDates = expandEventIsoDates(ev);
      isoDates.forEach((iso) => {
        if (!map.has(iso)) map.set(iso, []);
        map.get(iso).push(ev);
      });
    });
    return map;
  }, [filteredEvents]);

  const handlePrevPeriod = () => {
    setCurrentDate((prev) => {
      if (activeViewMode === 'SEMANA' || activeViewMode === 'LISTA SEMANA') {
        return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() - 7);
      }
      if (activeViewMode === 'DIA' || activeViewMode === 'LISTA DIA') {
        return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() - 1);
      }
      return new Date(prev.getFullYear(), prev.getMonth() - 1, 1);
    });
  };

  const handleNextPeriod = () => {
    setCurrentDate((prev) => {
      if (activeViewMode === 'SEMANA' || activeViewMode === 'LISTA SEMANA') {
        return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 7);
      }
      if (activeViewMode === 'DIA' || activeViewMode === 'LISTA DIA') {
        return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1);
      }
      return new Date(prev.getFullYear(), prev.getMonth() + 1, 1);
    });
  };

  const handleGoToToday = () => {
    setCurrentDate(new Date());
  };

  const handleSearchDate = () => {
    const parsed = parseDateToLocal(searchDateInput.trim());
    if (parsed) {
      setCurrentDate(parsed);
    }
  };

  const dynamicWeeksGrid = useMemo(() => {
    const weeks = buildMonthGrid(currentDate, todayKey, weekStartsOn);
    if (showWeekends) return weeks;
    return weeks.map((week) =>
      week.filter((cell) => cell.dayOfWeek !== 0 && cell.dayOfWeek !== 6)
    );
  }, [currentDate, todayKey, weekStartsOn, showWeekends]);

  const currentWeekDays = useMemo(() => {
    const days = buildWeekDays(currentDate, todayKey, weekStartsOn);
    if (showWeekends) return days;
    return days.filter((d) => d.dayOfWeek !== 0 && d.dayOfWeek !== 6);
  }, [currentDate, todayKey, weekStartsOn, showWeekends]);

  const currentDayKey = useMemo(
    () => formatDateKeyFromDate(currentDate),
    [currentDate]
  );

  const currentDayIso = useMemo(
    () => formatDateIsoFromDate(currentDate),
    [currentDate]
  );

  const formattedPeriodLabel = useMemo(() => {
    if (activeViewMode === 'DIA' || activeViewMode === 'LISTA DIA') {
      return `${currentDate.getDate()} de ${
        MONTH_NAMES_PT[currentDate.getMonth()]
      } ${currentDate.getFullYear()}`;
    }
    return `${MONTH_NAMES_PT[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
  }, [activeViewMode, currentDate]);

  const monthListGroups = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const groups = [];

    for (let dayNum = 1; dayNum <= daysInMonth; dayNum += 1) {
      const d = new Date(year, month, dayNum);
      const dateKey = formatDateKeyFromDate(d);
      const isoDate = formatDateIsoFromDate(d);
      const dayEvents = eventsByIsoDate.get(isoDate) || [];
      if (dayEvents.length > 0) {
        groups.push({
          dateKey,
          isoDate,
          label: `${WEEKDAY_FULL_PT[d.getDay()]}, ${dateKey}`,
          isToday: dateKey === todayKey,
          events: dayEvents,
        });
      }
    }
    return groups;
  }, [currentDate, eventsByIsoDate, todayKey]);

  const weekListGroups = useMemo(
    () =>
      currentWeekDays
        .map((dayObj) => ({
          dateKey: dayObj.dateKey,
          isoDate: dayObj.isoDate,
          label: `${dayObj.weekdayFull}, ${dayObj.dateKey}`,
          isToday: dayObj.isToday,
          events: eventsByIsoDate.get(dayObj.isoDate) || [],
        }))
        .filter((g) => g.events.length > 0),
    [currentWeekDays, eventsByIsoDate]
  );

  const handleSelectEventModal = useCallback((modalKey, explicitDateKey = '') => {
    setIsAddDropdownOpen(false);
    setIsCategoryPopupOpen(false);
    if (explicitDateKey) {
      setSelectedDateKey(explicitDateKey);
    }
    setActiveModalKey(modalKey);
  }, []);

  const findLinkedForaEvents = (flightId, flightObj = null) => {
    const targetId = flightId ? String(flightId) : '';
    const linkedForaId = flightObj?.linkedForaEventId
      ? String(flightObj.linkedForaEventId)
      : '';
    return firestoreEvents.filter(
      (ev) =>
        ev &&
        !ev.readOnly &&
        ((targetId && String(ev.linkedFlightEventId || '') === targetId) ||
          (linkedForaId && String(ev.id || '') === linkedForaId))
    );
  };

  const buildLinkedForaFromFlight = (eventPayload, flightId) => {
    const foraStartIso =
      eventPayload.dateIso || dateKeyToIso(eventPayload.departureDate);
    const foraEndIso =
      eventPayload.endDateIso ||
      dateKeyToIso(eventPayload.returnDate) ||
      foraStartIso;
    return {
      type: 'Fora',
      categoryKey: 'fora',
      dotColor: 'bg-[#EF4444]',
      title: eventPayload.talentName
        ? `Fora (${eventPayload.destination || 'Viagem'}) - ${eventPayload.talentName}`
        : 'Fora',
      dateIso: foraStartIso,
      dateKey: eventPayload.dateKey || eventPayload.departureDate,
      endDateIso: foraEndIso,
      endDateKey:
        eventPayload.endDateKey ||
        eventPayload.returnDate ||
        eventPayload.departureDate,
      startTime: eventPayload.departureTime || eventPayload.startTime || '',
      endTime: eventPayload.returnTime || eventPayload.endTime || '',
      talentId: eventPayload.talentId || '',
      talentName: eventPayload.talentName || '',
      location: eventPayload.destination || eventPayload.location || '',
      notes: `Criado automaticamente a partir do voo (${eventPayload.departureFrom || ''} → ${eventPayload.destination || ''})`,
      linkedFlightEventId: String(flightId),
      source: 'flight_sync',
    };
  };

  const handleSaveNewEvent = async (eventPayload) => {
    try {
      const created = await createCalendarEvent(eventPayload, user);
      if (
        (eventPayload?.categoryKey === 'voo' ||
          eventPayload?.type === 'Voo' ||
          eventPayload?.type === 'Vôo') &&
        eventPayload?.createFora &&
        created?.id
      ) {
        const foraPayload = buildLinkedForaFromFlight(eventPayload, created.id);
        const createdFora = await createCalendarEvent(foraPayload, user);
        if (createdFora?.id) {
          try {
            await updateCalendarEvent(
              created.id,
              {
                ...eventPayload,
                linkedForaEventId: String(createdFora.id),
              },
              user
            );
          } catch {
            // Non-blocking
          }
        }
      }
      showToast('Evento salvo no calendário.');
    } catch (err) {
      console.error('Erro ao salvar evento:', err);
      showToast(err?.message || 'Erro ao salvar evento no calendário.', 'error');
      throw err;
    }
  };

  const handleUpdateEvent = async (eventId, updates) => {
    const existing = firestoreEvents.find(
      (ev) => String(ev?.id || '') === String(eventId)
    );
    await updateCalendarEvent(eventId, updates, user);
    if (
      (updates?.categoryKey === 'voo' ||
        updates?.type === 'Voo' ||
        updates?.type === 'Vôo' ||
        existing?.categoryKey === 'voo' ||
        existing?.type === 'Voo' ||
        existing?.type === 'Vôo') &&
      eventId
    ) {
      const linkedForaEvents = findLinkedForaEvents(eventId, existing);
      if (linkedForaEvents.length > 0) {
        const foraPayload = buildLinkedForaFromFlight(
          { ...(existing || {}), ...(updates || {}) },
          eventId
        );
        await Promise.allSettled(
          linkedForaEvents.map((foraEv) =>
            updateCalendarEvent(foraEv.id, { ...foraEv, ...foraPayload }, user)
          )
        );
      }
    }
    showToast('Evento atualizado.');
  };

  const handleDeleteEvent = async (eventId) => {
    const existing = firestoreEvents.find(
      (ev) => String(ev?.id || '') === String(eventId)
    );
    const linkedForaEvents = findLinkedForaEvents(eventId, existing);
    await deleteCalendarEvent(eventId);
    if (linkedForaEvents.length > 0) {
      await Promise.allSettled(
        linkedForaEvents.map((foraEv) => deleteCalendarEvent(foraEv.id))
      );
    }
    showToast('Evento excluído do calendário.');
  };

  const openEventDetails = (ev) => {
    if (!ev) return;
    setDetailModalState({
      isOpen: true,
      mode: 'view',
      event: ev,
    });
  };

  const openQuickCreate = useCallback(
    (dateKeyOverride = '', categoryKeyOverride = '') => {
      setIsAddDropdownOpen(false);
      setIsCategoryPopupOpen(false);
      const targetDateKey = dateKeyOverride || selectedDateKey || currentDayKey;
      if (dateKeyOverride) {
        setSelectedDateKey(dateKeyOverride);
      }
      const iso = dateKeyToIso(targetDateKey);
      setDetailModalState({
        isOpen: true,
        mode: 'create',
        event: null,
        defaultDateIso: iso,
        defaultCategoryKey: categoryKeyOverride || 'compromisso',
      });
    },
    [selectedDateKey, currentDayKey]
  );

  const handleDropActivityOnDate = useCallback(
    (activity, dateKey) => {
      setDraggedActivity(null);
      setDragOverDateKey('');
      setTouchDragging(false);
      if (!activity || !dateKey) return;

      if (activity.modalKey) {
        handleSelectEventModal(activity.modalKey, dateKey);
      } else {
        openQuickCreate(dateKey, activity.key);
      }
    },
    [handleSelectEventModal, openQuickCreate]
  );

  useEffect(() => {
    if (!touchDragging) return undefined;

    const handlePointerMove = (e) => {
      const start = pointerStartRef.current;
      if (!start) return;

      const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      if (!start.moved && dist >= 6) {
        start.moved = true;
        suppressNextClickRef.current = true;
        setDraggedActivity(start.item);
      }

      if (!start.moved) return;

      if (dragBadgeRef.current) {
        dragBadgeRef.current.style.transform = `translate3d(${e.clientX + 14}px, ${
          e.clientY + 14
        }px, 0)`;
      }

      const elements = document.elementsFromPoint(e.clientX, e.clientY);
      const targetCell = elements.find((el) =>
        el?.hasAttribute?.('data-calendar-date-key')
      );
      const hoveredKey = targetCell
        ? targetCell.getAttribute('data-calendar-date-key') || ''
        : '';
      setDragOverDateKey((prev) => (prev === hoveredKey ? prev : hoveredKey));
    };

    const handlePointerUp = (e) => {
      const start = pointerStartRef.current;
      pointerStartRef.current = null;
      setTouchDragging(false);

      if (start?.moved && start.item) {
        const elements = document.elementsFromPoint(e.clientX, e.clientY);
        const targetCell = elements.find((el) =>
          el?.hasAttribute?.('data-calendar-date-key')
        );
        const dropKey = targetCell
          ? targetCell.getAttribute('data-calendar-date-key') || ''
          : '';
        if (dropKey) {
          handleDropActivityOnDate(start.item, dropKey);
        } else {
          setDraggedActivity(null);
          setDragOverDateKey('');
        }
        setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 120);
      } else {
        setDraggedActivity(null);
        setDragOverDateKey('');
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [touchDragging, handleDropActivityOnDate]);

  const activeListGroups =
    activeViewMode === 'LISTA SEMANA'
      ? weekListGroups
      : activeViewMode === 'LISTA DIA'
      ? [
          {
            dateKey: currentDayKey,
            isoDate: currentDayIso,
            label: `${WEEKDAY_FULL_PT[currentDate.getDay()]}, ${currentDayKey}`,
            isToday: currentDayKey === todayKey,
            events: eventsByIsoDate.get(currentDayIso) || [],
          },
        ].filter((g) => g.events.length > 0)
      : monthListGroups;

  return (
    <div
      data-calendar-light-surface="true"
      className="w-full space-y-6 pb-12 select-none"
    >
      {/* Toast Feedback */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-2xl flex items-center gap-2.5 text-xs font-medium animate-content-fade ${
            toast.type === 'error'
              ? 'bg-red-500/15 border-red-500/40 text-red-400'
              : 'bg-[#141417] border-[#27272A] text-[#F4F4F5]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Editorial Header */}
      <PageHeader
        title="Calendário"
        subtitle="Agenda integrada de castings, provas e trabalhos"
      >

        <div ref={dropdownRef} className="relative self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setIsAddDropdownOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] font-medium text-xs sm:text-sm transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.25]" />
            <span>Novo evento</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {isAddDropdownOpen && (
            <div
              data-calendar-popover="true"
              className="absolute right-0 mt-2 w-56 bg-[#141417] border border-[#27272A] rounded-xl shadow-2xl z-40 py-1.5"
            >
              <div className="px-3.5 py-2 border-b border-[#27272A] text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                Selecione o tipo de evento
              </div>
              {creatableEventTypes.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    const targetDate = formatDateKeyFromDate(currentDate);
                    if (opt.modalKey) {
                      handleSelectEventModal(opt.modalKey, targetDate);
                    } else {
                      openQuickCreate(targetDate, opt.key);
                    }
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs text-[#F4F4F5] hover:bg-[#27272A]/60 flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: opt.color || '#a1a1aa' }}
                  />
                  <span>{opt.label}</span>
                </button>
              ))}
              <div className="border-t border-[#27272A] mt-1 pt-1">
                <button
                  type="button"
                  onClick={() => openQuickCreate(currentDayKey)}
                  className="w-full px-3.5 py-2 text-left text-xs text-[#F4F4F5] hover:bg-[#27272A]/60 font-medium transition-colors cursor-pointer"
                >
                  Outro compromisso...
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddDropdownOpen(false);
                    setSelectedDateKey(currentDayKey);
                    setIsCategoryPopupOpen(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 font-medium transition-colors cursor-pointer"
                >
                  Abrir seletor de categoria...
                </button>
              </div>
            </div>
          )}
        </div>
      </PageHeader>

      {/* Main Two-Column Layout */}
      <div className="flex flex-col lg:flex-row items-start gap-6">
        {/* Left Sidebar */}
        <aside className="w-full lg:w-[264px] shrink-0 bg-[#141417] border border-[#27272A] rounded-2xl p-5 space-y-5">
          {/* Multi Horário / Busca */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[#F4F4F5]">
              <LayoutList className="w-4 h-4 text-[#A1A1AA]" />
              <h2 className="text-sm font-medium">Buscar na Agenda</h2>
            </div>

            <div className="relative">
              <input
                type="text"
                value={talentSearch}
                onChange={(e) => setTalentSearch(stripEmojis(e.target.value))}
                placeholder="Talento, cliente ou título..."
                className="w-full pl-3 pr-8 py-2 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
              />
              {talentSearch && (
                <button
                  type="button"
                  onClick={() => setTalentSearch('')}
                  title="Limpar busca"
                  aria-label="Limpar busca"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <hr className="border-[#27272A]" />

          {/* Filtros */}
          <div className="space-y-3.5">
            <div className="flex items-center gap-2 text-[#F4F4F5]">
              <Filter className="w-4 h-4 text-[#A1A1AA]" />
              <h2 className="text-sm font-medium">Filtros</h2>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Por talento
              </label>
              <div className="relative">
                <select
                  value={talentFilter}
                  onChange={(e) => setTalentFilter(e.target.value)}
                  className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
                >
                  <option value="Todos os talentos">Todos os talentos</option>
                  {talentFilterOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Por usuário
              </label>
              <div className="relative">
                <select
                  value={userFilter}
                  onChange={(e) => setUserFilter(e.target.value)}
                  className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
                >
                  <option value="Todos">Todos</option>
                  <option value="Você">Você</option>
                  {uniqueBookers.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Por atividade
              </label>
              <div className="relative">
                <select
                  value={activityFilter}
                  onChange={(e) => setActivityFilter(e.target.value)}
                  className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
                >
                  <option value="Todas as atividades">
                    Todas as atividades
                  </option>
                  {activeEventTypes.map((cat) => (
                    <option key={cat.key} value={cat.label}>
                      {cat.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#A1A1AA]">
                Por divisão
              </label>
              <div className="relative">
                <select
                  value={divisionFilter}
                  onChange={(e) => setDivisionFilter(e.target.value)}
                  className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
                >
                  <option value="Todos selecionados">
                    Todos selecionados
                  </option>
                  <option value="Fashion">Fashion</option>
                  <option value="Comercial">Comercial</option>
                  <option value="Editorial">Editorial</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {hasAnyActiveFilter && (
              <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#A1A1AA]">
                    Filtros ativos ({activeFilterChips.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleClearAllFilters}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-[#F4F4F5] hover:bg-[#27272A]/70 transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3 text-[#A1A1AA]" />
                    <span>Limpar</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeFilterChips.map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      onClick={chip.onRemove}
                      title={`Remover filtro: ${chip.label}`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-[10px] text-[#F4F4F5] max-w-full transition-colors cursor-pointer"
                    >
                      <span className="truncate">{chip.label}</span>
                      <X className="w-2.5 h-2.5 text-[#A1A1AA] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-1 space-y-2">
              <button
                type="button"
                onClick={() => {
                  const { icsContent, validCount } =
                    buildIcsCalendar(filteredEvents);
                  if (validCount === 0) {
                    showToast(
                      'Nenhum evento nos filtros atuais para exportar.',
                      'error'
                    );
                    return;
                  }
                  downloadIcsFile(icsContent, 'calendario-evora.ics');
                  showToast('Calendário exportado (.ics).');
                }}
                className="w-full h-9 px-3 inline-flex items-center justify-center gap-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
                <span>Exportar calendário</span>
              </button>

              <button
                type="button"
                onClick={() => setIsDeviceSyncModalOpen(true)}
                className="w-full h-9 px-3 inline-flex items-center justify-center gap-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
                <span>Sincronizar com dispositivo</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Right Main Calendar Area */}
        <main className="flex-1 min-w-0 w-full space-y-4">
          {eventsError && (
            <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{eventsError}</span>
            </div>
          )}

          {/* Calendar Toolbar Card */}
          <div className="bg-[#141417] border border-[#27272A] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrevPeriod}
                  title="Período anterior"
                  className="p-2 rounded-lg bg-transparent border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextPeriod}
                  title="Próximo período"
                  className="p-2 rounded-lg bg-transparent border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleGoToToday}
                title="Voltar para hoje"
                className="px-3 py-1.5 rounded-lg bg-transparent border border-[#27272A] text-xs font-medium text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
              >
                Hoje
              </button>

              <h2 className="font-serif text-xl sm:text-2xl text-[#F4F4F5] tracking-tight ml-1">
                {formattedPeriodLabel}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div
                ref={viewModeIndicator.containerRef}
                className="relative bg-[#09090B] border border-[#27272A] p-1 rounded-xl inline-flex flex-wrap items-center gap-0.5"
              >
                <SlidingIndicator
                  style={viewModeIndicator.indicatorStyle}
                  variant="pill"
                  className="border border-zinc-600/60"
                />
                {[
                  { key: 'LISTA MÊS', label: 'Lista Mês' },
                  { key: 'LISTA SEMANA', label: 'Lista Semana' },
                  { key: 'LISTA DIA', label: 'Lista Dia' },
                  { key: 'MÊS', label: 'Mês' },
                  { key: 'SEMANA', label: 'Semana' },
                  { key: 'DIA', label: 'Dia' },
                ].map((mode) => {
                  const isActive = activeViewMode === mode.key;
                  return (
                    <button
                      key={mode.key}
                      ref={viewModeIndicator.registerItem(mode.key)}
                      type="button"
                      data-calendar-view-tab={isActive ? 'active' : 'inactive'}
                      onClick={() => {
                        hasUserChangedViewRef.current = true;
                        setActiveViewMode(mode.key);
                      }}
                      className={`relative z-10 px-2.5 py-1 rounded-lg text-[11px] transition-colors cursor-pointer ${
                        isActive
                          ? 'text-white border border-transparent font-medium'
                          : 'text-[#A1A1AA] hover:text-[#F4F4F5] border border-transparent'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center bg-[#09090B] border border-[#27272A] focus-within:border-zinc-400 rounded-lg overflow-hidden h-9">
                <CalendarIcon className="w-3.5 h-3.5 text-[#A1A1AA] ml-2.5 shrink-0" />
                <input
                  type="text"
                  value={searchDateInput}
                  onChange={(e) => setSearchDateInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSearchDate();
                  }}
                  placeholder="dd/mm/aaaa"
                  className="w-24 h-full px-2 bg-transparent text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleSearchDate}
                  title="Ir para data"
                  className="px-2.5 h-full border-l border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Refined Monochrome Semantic Dot Legend (Compact & Collapsible) */}
          <div className="bg-[#141417] border border-[#27272A] rounded-xl px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-medium text-[#A1A1AA]">
                  Legenda de atividades
                </span>
                {activityFilter !== 'Todas as atividades' && (
                  <span className="px-2 py-0.5 rounded-full bg-[#27272A] text-[10px] font-medium text-white truncate">
                    Filtro: {activityFilter}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsLegendOpen((prev) => !prev)}
                aria-expanded={isLegendOpen}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0"
              >
                <span>{isLegendOpen ? 'Recolher' : 'Expandir'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    isLegendOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {isLegendOpen && (
              <div className="mt-2 flex flex-wrap items-center gap-1">
                {creatableEventTypes.map((item) => {
                  const isSelected =
                    activityFilter.toLowerCase() === item.label.toLowerCase();
                  const isDraggingThis = draggedActivity?.key === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      data-calendar-pill={isSelected ? 'active' : 'inactive'}
                      draggable
                      onPointerDown={(e) => {
                        suppressNextClickRef.current = false;
                        pointerStartRef.current = {
                          x: e.clientX,
                          y: e.clientY,
                          item,
                          pointerType: e.pointerType,
                          moved: false,
                        };
                        if (e.pointerType !== 'mouse') {
                          setTouchDragging(true);
                        }
                      }}
                      onPointerMove={(e) => {
                        if (e.pointerType !== 'mouse') return;
                        const start = pointerStartRef.current;
                        if (!start || start.moved) return;
                        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) >= 6) {
                          start.moved = true;
                          suppressNextClickRef.current = true;
                        }
                      }}
                      onDragStart={(e) => {
                        suppressNextClickRef.current = true;
                        setDraggedActivity(item);
                        if (e.dataTransfer) {
                          e.dataTransfer.effectAllowed = 'copy';
                          e.dataTransfer.setData(
                            'application/x-pose-activity',
                            JSON.stringify(item)
                          );
                          e.dataTransfer.setData('text/plain', item.label);
                          if (transparentDragImgRef.current) {
                            e.dataTransfer.setDragImage(
                              transparentDragImgRef.current,
                              0,
                              0
                            );
                          }
                        }
                        if (dragBadgeRef.current) {
                          dragBadgeRef.current.style.transform = `translate3d(${
                            e.clientX + 14
                          }px, ${e.clientY + 14}px, 0)`;
                        }
                      }}
                      onDragEnd={() => {
                        pointerStartRef.current = null;
                        setDraggedActivity(null);
                        setDragOverDateKey('');
                        setTimeout(() => {
                          suppressNextClickRef.current = false;
                        }, 120);
                      }}
                      onClick={() => {
                        if (suppressNextClickRef.current) {
                          suppressNextClickRef.current = false;
                          return;
                        }
                        setActivityFilter((prev) =>
                          prev === item.label ? 'Todas as atividades' : item.label
                        );
                      }}
                      title={`Clique para filtrar ou arraste para uma data para criar ${item.label}`}
                      className={`border text-[10px] font-medium px-2 py-0.5 rounded-full inline-flex items-center gap-1 transition-all cursor-grab active:cursor-grabbing ${
                        isDraggingThis
                          ? 'opacity-50 ring-1 ring-zinc-400 scale-[0.98]'
                          : ''
                      } ${
                        isSelected
                          ? 'bg-[#27272A] border-zinc-500 text-white'
                          : 'bg-[#09090B] border-[#27272A] text-[#F4F4F5] hover:border-zinc-500 hover:bg-[#27272A]/60'
                      }`}
                    >
                      <GripVertical className="w-2.5 h-2.5 text-[#71717A] shrink-0" />
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color || '#a1a1aa' }}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}

                {activeEventTypes
                  .filter((item) => item.isSystem)
                  .map((item) => {
                    const isSelected =
                      activityFilter.toLowerCase() === item.label.toLowerCase();
                    return (
                      <button
                        key={item.key}
                        type="button"
                        data-calendar-pill={isSelected ? 'active' : 'inactive'}
                        onClick={() =>
                          setActivityFilter((prev) =>
                            prev === item.label ? 'Todas as atividades' : item.label
                          )
                        }
                        title="Filtrar por Aniversário (sincronizado automaticamente do cadastro)"
                        className={`border text-[10px] font-medium px-2 py-0.5 rounded-full inline-flex items-center gap-1 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#27272A] border-zinc-500 text-white'
                            : 'bg-[#09090B] border-[#27272A] text-[#A1A1AA] hover:border-zinc-500'
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color || '#EC4899' }}
                        />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
              </div>
            )}
          </div>

          {/* View Mode Content */}
          {activeViewMode === 'MÊS' && (
            <div className="border border-[#27272A] rounded-2xl overflow-hidden bg-[#141417]">
              <div className="overflow-x-auto">
                <div className="min-w-[680px]">
                  <div
                    data-calendar-grid-header="true"
                    className={`grid ${
                      showWeekends ? 'grid-cols-7' : 'grid-cols-5'
                    } border-b border-[#27272A] bg-[#09090B]/70`}
                  >
                    {visibleWeekdayHeaders.map((weekday) => (
                      <div
                        key={weekday.label}
                        className="py-2.5 text-center text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA] border-r last:border-r-0 border-[#27272A]"
                      >
                        {weekday.label}
                      </div>
                    ))}
                  </div>

                  <div className="divide-y divide-[#27272A]">
                    {dynamicWeeksGrid.map((week, weekIdx) => (
                      <div
                        key={weekIdx}
                        className={`grid ${
                          showWeekends ? 'grid-cols-7' : 'grid-cols-5'
                        }`}
                      >
                        {week.map((cell) => {
                          const dayEvents = eventsByIsoDate.get(cell.isoDate) || [];
                          const isDropTarget =
                            Boolean(draggedActivity) && dragOverDateKey === cell.dateKey;
                          const accentHex = draggedActivity
                            ? resolveEventTypeVisual(
                                draggedActivity,
                                configuredEventTypes
                              ).color
                            : '#a1a1aa';

                          return (
                            <div
                              key={cell.dateKey}
                              data-calendar-date-key={cell.dateKey}
                              data-calendar-cell={cell.isCurrentMonth ? 'current' : 'muted'}
                              data-calendar-drop-target={isDropTarget ? 'active' : undefined}
                              style={
                                isDropTarget
                                  ? { '--cal-drop-accent': accentHex }
                                  : undefined
                              }
                              onDragOver={(e) => {
                                e.preventDefault();
                                if (e.dataTransfer) {
                                  e.dataTransfer.dropEffect = 'copy';
                                }
                                if (dragOverDateKey !== cell.dateKey) {
                                  setDragOverDateKey(cell.dateKey);
                                }
                              }}
                              onDragEnter={(e) => {
                                e.preventDefault();
                                setDragOverDateKey(cell.dateKey);
                              }}
                              onDragLeave={(e) => {
                                if (e.currentTarget.contains(e.relatedTarget)) return;
                                setDragOverDateKey((prev) =>
                                  prev === cell.dateKey ? '' : prev
                                );
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                let dropped = draggedActivity;
                                if (!dropped && e.dataTransfer) {
                                  try {
                                    const raw = e.dataTransfer.getData(
                                      'application/x-pose-activity'
                                    );
                                    if (raw) dropped = JSON.parse(raw);
                                  } catch {
                                    // ignore parse error
                                  }
                                }
                                handleDropActivityOnDate(dropped, cell.dateKey);
                              }}
                              onClick={() => {
                                setSelectedDateKey(cell.dateKey);
                                setIsCategoryPopupOpen(true);
                              }}
                              className={`min-h-[110px] p-2 border-r last:border-r-0 border-[#27272A] flex flex-col justify-between transition-colors cursor-pointer ${
                                isDropTarget
                                  ? ''
                                  : cell.isCurrentMonth
                                  ? 'bg-[#141417] hover:bg-white/[0.03]'
                                  : 'bg-[#09090B]/40 hover:bg-white/[0.02]'
                              }`}
                            >
                              <div className="flex justify-end">
                                <span
                                  data-calendar-today={cell.isToday ? 'true' : undefined}
                                  className={`text-xs leading-none tabular-nums flex items-center justify-center ${
                                    cell.isToday
                                      ? 'w-6 h-6 rounded-full bg-[#FAFAFA] text-[#09090B] font-semibold shadow-sm'
                                      : cell.isCurrentMonth
                                      ? 'text-[#F4F4F5] font-medium p-1'
                                      : 'text-zinc-600 font-normal p-1'
                                  }`}
                                >
                                  {cell.day}
                                </span>
                              </div>

                              {isDropTarget && draggedActivity && (
                                <div
                                  data-calendar-drop-hint="true"
                                  className="my-1 px-2 py-1 rounded-md border text-[10px] font-medium leading-tight flex items-center gap-1.5 pointer-events-none"
                                >
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{
                                      backgroundColor:
                                        draggedActivity.color || '#a1a1aa',
                                    }}
                                  />
                                  <span className="truncate">
                                    Soltar para criar {draggedActivity.label} em{' '}
                                    {cell.dateKey}
                                  </span>
                                </div>
                              )}

                              {dayEvents.length > 0 && (
                                <div
                                  className="mt-1.5 space-y-1"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {dayEvents.slice(0, 4).map((ev) => {
                                    const chipMeta = getEventChipMeta(ev);
                                    const evVisual = resolveEventTypeVisual(
                                      ev,
                                      configuredEventTypes
                                    );
                                    return (
                                      <button
                                        key={`${cell.dateKey}-${ev?.id || chipMeta.label}`}
                                        type="button"
                                        title={chipMeta.tooltip}
                                        data-calendar-event-chip="true"
                                        onClick={() => openEventDetails(ev)}
                                        className="w-full text-left bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[#F4F4F5] text-[10px] px-2 py-1 rounded-md font-medium flex items-center gap-1.5 min-w-0 cursor-pointer transition-colors"
                                      >
                                        <span
                                          className="w-1.5 h-1.5 rounded-full shrink-0"
                                          style={{
                                            backgroundColor: evVisual.color,
                                          }}
                                        />
                                        <span className="truncate min-w-0">
                                          {ev?.startTime ? `${ev.startTime} ` : ''}
                                          {chipMeta.label}
                                        </span>
                                      </button>
                                    );
                                  })}
                                  {dayEvents.length > 4 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCurrentDate(
                                          new Date(cell.year, cell.month, cell.day)
                                        );
                                        setActiveViewMode('DIA');
                                      }}
                                      className="w-full text-left px-2 py-0.5 text-[10px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                                    >
                                      +{dayEvents.length - 4} mais...
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeViewMode === 'SEMANA' && (
            <div className="border border-[#27272A] rounded-2xl overflow-hidden bg-[#141417]">
              <div className="overflow-x-auto">
                <div
                  className={`min-w-[680px] grid ${
                    showWeekends ? 'grid-cols-7' : 'grid-cols-5'
                  } divide-x divide-[#27272A]`}
                >
                  {currentWeekDays.map((dayObj) => {
                    const dayEvents = eventsByIsoDate.get(dayObj.isoDate) || [];
                    const isDropTarget =
                      Boolean(draggedActivity) && dragOverDateKey === dayObj.dateKey;
                    const accentHex = draggedActivity
                      ? resolveEventTypeVisual(
                          draggedActivity,
                          configuredEventTypes
                        ).color
                      : '#a1a1aa';
                    return (
                      <div
                        key={dayObj.dateKey}
                        data-calendar-date-key={dayObj.dateKey}
                        data-calendar-drop-target={isDropTarget ? 'active' : undefined}
                        style={
                          isDropTarget
                            ? { '--cal-drop-accent': accentHex }
                            : undefined
                        }
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (e.dataTransfer) {
                            e.dataTransfer.dropEffect = 'copy';
                          }
                          if (dragOverDateKey !== dayObj.dateKey) {
                            setDragOverDateKey(dayObj.dateKey);
                          }
                        }}
                        onDragEnter={(e) => {
                          e.preventDefault();
                          setDragOverDateKey(dayObj.dateKey);
                        }}
                        onDragLeave={(e) => {
                          if (e.currentTarget.contains(e.relatedTarget)) return;
                          setDragOverDateKey((prev) =>
                            prev === dayObj.dateKey ? '' : prev
                          );
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          let dropped = draggedActivity;
                          if (!dropped && e.dataTransfer) {
                            try {
                              const raw = e.dataTransfer.getData(
                                'application/x-pose-activity'
                              );
                              if (raw) dropped = JSON.parse(raw);
                            } catch {
                              // ignore parse error
                            }
                          }
                          handleDropActivityOnDate(dropped, dayObj.dateKey);
                        }}
                        onClick={() => {
                          setSelectedDateKey(dayObj.dateKey);
                          setIsCategoryPopupOpen(true);
                        }}
                        className={`min-h-[340px] flex flex-col cursor-pointer transition-colors ${
                          isDropTarget ? '' : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <div
                          data-calendar-grid-header="true"
                          className="px-2 py-2.5 border-b border-[#27272A] bg-[#09090B]/70 flex items-center justify-between"
                        >
                          <span className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                            {dayObj.weekdayShort}
                          </span>
                          <span
                            data-calendar-today={dayObj.isToday ? 'true' : undefined}
                            className={`text-xs tabular-nums flex items-center justify-center ${
                              dayObj.isToday
                                ? 'w-6 h-6 rounded-full bg-[#FAFAFA] text-[#09090B] font-semibold'
                                : 'text-[#F4F4F5] font-medium'
                            }`}
                          >
                            {dayObj.day}
                          </span>
                        </div>
                        <div
                          className="p-2 space-y-1.5 flex-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {isDropTarget && draggedActivity && (
                            <div
                              data-calendar-drop-hint="true"
                              className="px-2 py-1.5 rounded-lg border text-[10px] font-medium leading-tight flex items-center gap-1.5 pointer-events-none"
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${draggedActivity.dotColor}`}
                              />
                              <span className="truncate">
                                Soltar para criar {draggedActivity.label} em{' '}
                                {dayObj.dateKey}
                              </span>
                            </div>
                          )}
                          {dayEvents.map((ev) => {
                            const chipMeta = getEventChipMeta(ev);
                            const evVisual = resolveEventTypeVisual(
                              ev,
                              configuredEventTypes
                            );
                            return (
                              <button
                                key={`${dayObj.dateKey}-${ev?.id || chipMeta.label}`}
                                type="button"
                                title={chipMeta.tooltip}
                                data-calendar-event-chip="true"
                                onClick={() => openEventDetails(ev)}
                                className="w-full text-left bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[#F4F4F5] text-[11px] p-2 rounded-lg space-y-0.5 min-w-0 cursor-pointer transition-colors"
                              >
                                <div className="flex items-center gap-1.5 font-medium min-w-0">
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: evVisual.color }}
                                  />
                                  <span className="truncate min-w-0">{chipMeta.label}</span>
                                </div>
                                {chipMeta.sublabel && (
                                  <p className="text-[10px] text-[#A1A1AA] truncate pl-3">
                                    {chipMeta.sublabel}
                                  </p>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeViewMode === 'DIA' && (() => {
            const isDayDropTarget =
              Boolean(draggedActivity) && dragOverDateKey === currentDayKey;
            const dayAccentHex = draggedActivity
              ? resolveEventTypeVisual(
                  draggedActivity,
                  configuredEventTypes
                ).color
              : '#a1a1aa';
            return (
            <div
              data-calendar-date-key={currentDayKey}
              data-calendar-drop-target={isDayDropTarget ? 'active' : undefined}
              style={
                isDayDropTarget ? { '--cal-drop-accent': dayAccentHex } : undefined
              }
              onDragOver={(e) => {
                e.preventDefault();
                if (e.dataTransfer) {
                  e.dataTransfer.dropEffect = 'copy';
                }
                if (dragOverDateKey !== currentDayKey) {
                  setDragOverDateKey(currentDayKey);
                }
              }}
              onDragEnter={(e) => {
                e.preventDefault();
                setDragOverDateKey(currentDayKey);
              }}
              onDragLeave={(e) => {
                if (e.currentTarget.contains(e.relatedTarget)) return;
                setDragOverDateKey((prev) =>
                  prev === currentDayKey ? '' : prev
                );
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                let dropped = draggedActivity;
                if (!dropped && e.dataTransfer) {
                  try {
                    const raw = e.dataTransfer.getData(
                      'application/x-pose-activity'
                    );
                    if (raw) dropped = JSON.parse(raw);
                  } catch {
                    // ignore parse error
                  }
                }
                handleDropActivityOnDate(dropped, currentDayKey);
              }}
              className={`border border-[#27272A] rounded-2xl p-5 space-y-4 transition-colors ${
                isDayDropTarget ? '' : 'bg-[#141417]'
              }`}
            >
              {isDayDropTarget && draggedActivity && (
                <div
                  data-calendar-drop-hint="true"
                  className="px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 pointer-events-none"
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${draggedActivity.dotColor}`}
                  />
                  <span>
                    Soltar para criar {draggedActivity.label} em {currentDayKey}
                  </span>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#27272A] pb-3">
                <div>
                  <p className="text-xs text-[#A1A1AA]">
                    {WEEKDAY_FULL_PT[currentDate.getDay()]}
                  </p>
                  <h3 className="font-serif text-2xl text-[#F4F4F5]">
                    {currentDayKey}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => openQuickCreate(currentDayKey)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agendar neste dia</span>
                </button>
              </div>

              {(eventsByIsoDate.get(currentDayIso) || []).length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <CalendarIcon className="w-8 h-8 text-[#71717A] mx-auto" />
                  <p className="text-sm font-medium text-[#F4F4F5]">
                    Nenhum evento nesta data
                  </p>
                  <p className="text-xs text-[#A1A1AA]">
                    Clique em &ldquo;Agendar neste dia&rdquo; para criar um compromisso.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {(eventsByIsoDate.get(currentDayIso) || []).map((ev) => {
                    const chipMeta = getEventChipMeta(ev);
                    const evVisual = resolveEventTypeVisual(
                      ev,
                      configuredEventTypes
                    );
                    return (
                      <button
                        key={`day-${ev?.id || chipMeta.label}`}
                        type="button"
                        title={chipMeta.tooltip}
                        data-calendar-event-chip="true"
                        onClick={() => openEventDetails(ev)}
                        className="w-full text-left bg-[#09090B] border border-[#27272A] hover:border-zinc-500 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors cursor-pointer"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: evVisual.color }}
                            />
                            <span className="text-sm font-semibold text-[#F4F4F5] truncate min-w-0">
                              {chipMeta.label}
                            </span>
                            {ev?.type && (
                              <span className="px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] text-[#A1A1AA] shrink-0">
                                {ev.type}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-[#A1A1AA] pl-4">
                            {ev?.startTime && (
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Clock className="w-3.5 h-3.5" />
                                {ev.startTime}
                                {ev?.endTime ? ` – ${ev.endTime}` : ''}
                              </span>
                            )}
                            {ev?.talentName && (
                              <span className="inline-flex items-center gap-1">
                                <User className="w-3.5 h-3.5" />
                                {ev.talentName}
                              </span>
                            )}
                            {ev?.client && (
                              <span className="inline-flex items-center gap-1">
                                <Briefcase className="w-3.5 h-3.5" />
                                {ev.client}
                              </span>
                            )}
                            {ev?.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5" />
                                {ev.location}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            );
          })()}

          {(activeViewMode === 'LISTA MÊS' ||
            activeViewMode === 'LISTA SEMANA' ||
            activeViewMode === 'LISTA DIA') && (
            <div className="border border-[#27272A] rounded-2xl bg-[#141417] p-4 sm:p-5 space-y-4">
              {eventsLoading ? (
                <p className="text-xs text-[#A1A1AA] py-6 text-center">
                  Carregando eventos...
                </p>
              ) : activeListGroups.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <CalendarIcon className="w-8 h-8 text-[#71717A] mx-auto" />
                  <p className="text-sm font-medium text-[#F4F4F5]">
                    Nenhum evento encontrado para este período
                  </p>
                  <p className="text-xs text-[#A1A1AA]">
                    Ajuste os filtros ou clique em &ldquo;Novo evento&rdquo; para agendar.
                  </p>
                </div>
              ) : (
                activeListGroups.map((group) => (
                  <div key={group.dateKey} className="space-y-2">
                    <div className="flex items-center gap-2 pb-1 border-b border-[#27272A]">
                      <span
                        className={`text-xs font-semibold ${
                          group.isToday ? 'text-[#F4F4F5]' : 'text-[#A1A1AA]'
                        }`}
                      >
                        {group.label}
                      </span>
                      {group.isToday && (
                        <span
                          data-calendar-today="true"
                          className="px-2 py-0.5 rounded-full bg-[#FAFAFA] text-[#09090B] text-[10px] font-semibold"
                        >
                          Hoje
                        </span>
                      )}
                    </div>
                    <div className="space-y-2">
                      {group.events.map((ev) => {
                        const chipMeta = getEventChipMeta(ev);
                        const evVisual = resolveEventTypeVisual(
                          ev,
                          configuredEventTypes
                        );
                        return (
                          <button
                            key={`list-${group.dateKey}-${ev?.id || chipMeta.label}`}
                            type="button"
                            title={chipMeta.tooltip}
                            data-calendar-event-chip="true"
                            onClick={() => openEventDetails(ev)}
                            className="w-full text-left bg-[#09090B] border border-[#27272A] hover:border-zinc-500 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: evVisual.color }}
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#F4F4F5] truncate">
                                  {chipMeta.label}
                                </p>
                                <p className="text-[11px] text-[#A1A1AA] truncate">
                                  {[
                                    ev?.type,
                                    ev?.talentName,
                                    ev?.client,
                                    ev?.location,
                                  ]
                                    .filter(Boolean)
                                    .join(' • ')}
                                </p>
                              </div>
                            </div>
                            {ev?.startTime && (
                              <span className="text-[11px] font-medium text-[#A1A1AA] tabular-nums shrink-0 pl-4 sm:pl-0">
                                {ev.startTime}
                                {ev?.endTime ? ` – ${ev.endTime}` : ''}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </main>
      </div>

      {/* Category Selector Popup */}
      {isCategoryPopupOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-content-fade"
          onClick={() => setIsCategoryPopupOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            data-calendar-popover="true"
            className="bg-[#141417] w-full max-w-sm rounded-2xl shadow-2xl border border-[#27272A] ring-1 ring-inset ring-white/[0.06] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#27272A]">
              <div>
                <h3 className="font-serif text-lg font-medium text-[#F4F4F5]">
                  O que você gostaria de agendar?
                </h3>
                {selectedDateKey && (
                  <p className="text-[11px] text-[#A1A1AA] mt-0.5 tabular-nums">
                    Data selecionada: {selectedDateKey}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsCategoryPopupOpen(false)}
                className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3">
              <div className="relative">
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const selectedKey = e.target.value;
                    if (!selectedKey) return;
                    const found = creatableEventTypes.find(
                      (c) => c.key === selectedKey
                    );
                    if (found?.modalKey) {
                      handleSelectEventModal(found.modalKey);
                    } else {
                      openQuickCreate(selectedDateKey, selectedKey);
                    }
                  }}
                  className="w-full h-10 px-3 pr-8 border border-[#27272A] focus:border-zinc-400 rounded-lg bg-[#09090B] text-base sm:text-xs font-medium text-[#F4F4F5] appearance-none outline-none cursor-pointer"
                >
                  <option value="" disabled>
                    Selecione a categoria do evento
                  </option>
                  {creatableEventTypes.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <button
                type="button"
                onClick={() => openQuickCreate(selectedDateKey)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
              >
                Outro compromisso (Casting, Callback, Ensaio...)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Event Creation Modals */}
      <AddForaModal
        isOpen={activeModalKey === 'fora'}
        onClose={() => setActiveModalKey(null)}
        onSave={handleSaveNewEvent}
        defaultDate={selectedDateKey}
        talents={activeTalents}
      />

      <AddFeriasModal
        isOpen={activeModalKey === 'ferias'}
        onClose={() => setActiveModalKey(null)}
        onSave={handleSaveNewEvent}
        defaultDate={selectedDateKey}
        talents={activeTalents}
      />

      <AddVooModal
        isOpen={activeModalKey === 'voo'}
        onClose={() => setActiveModalKey(null)}
        onSave={handleSaveNewEvent}
        defaultDate={selectedDateKey}
        talents={activeTalents}
      />

      <AddOpcaoModal
        isOpen={activeModalKey === 'opcao'}
        onClose={() => setActiveModalKey(null)}
        onSave={handleSaveNewEvent}
        defaultDate={selectedDateKey}
        talents={activeTalents}
      />

      <AddPRoupaModal
        isOpen={activeModalKey === 'proupa'}
        onClose={() => setActiveModalKey(null)}
        onSave={handleSaveNewEvent}
        defaultDate={selectedDateKey}
        talents={activeTalents}
      />

      <AddTrabalhoModal
        isOpen={activeModalKey === 'trabalho'}
        onClose={() => setActiveModalKey(null)}
        onSave={handleSaveNewEvent}
        defaultDate={selectedDateKey}
        talents={activeTalents}
      />

      <AddVisitaModal
        isOpen={activeModalKey === 'visita'}
        onClose={() => setActiveModalKey(null)}
        onSave={handleSaveNewEvent}
        defaultDate={selectedDateKey}
        talents={activeTalents}
      />

      {/* Floating Drag Preview Badge */}
      {draggedActivity && (
        <div
          ref={dragBadgeRef}
          data-calendar-drag-preview="true"
          style={{
            '--cal-drop-accent': resolveEventTypeVisual(
              draggedActivity,
              configuredEventTypes
            ).color,
          }}
          className="fixed top-0 left-0 z-50 pointer-events-none px-3 py-1.5 rounded-full border shadow-2xl inline-flex items-center gap-2 text-xs font-medium will-change-transform"
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: draggedActivity.color || '#a1a1aa' }}
          />
          <span>{draggedActivity.label}</span>
          <span className="text-[11px] opacity-75 tabular-nums">
            {dragOverDateKey ? `→ ${dragOverDateKey}` : 'Arraste até uma data'}
          </span>
        </div>
      )}

      {/* Event Detail / Edit / Delete / Quick Create Modal */}
      <EventDetailModal
        isOpen={detailModalState.isOpen}
        mode={detailModalState.mode}
        event={detailModalState.event}
        talents={activeTalents}
        eventTypes={configuredEventTypes}
        eventsByIsoDate={allEventsByIsoDate}
        defaultDateIso={detailModalState.defaultDateIso || ''}
        defaultCategoryKey={detailModalState.defaultCategoryKey || ''}
        onClose={() =>
          setDetailModalState({ isOpen: false, mode: 'view', event: null })
        }
        onCreate={handleSaveNewEvent}
        onUpdate={handleUpdateEvent}
        onDelete={handleDeleteEvent}
      />

      {/* Device Sync Modal */}
      <DeviceSyncModal
        isOpen={isDeviceSyncModalOpen}
        onClose={() => setIsDeviceSyncModalOpen(false)}
        events={filteredEvents}
        activeFilters={{
          talent: selectedTalentOption?.label || '',
          user: userFilter !== 'Todos' ? userFilter : '',
          activity:
            activityFilter !== 'Todas as atividades' ? activityFilter : '',
          division:
            divisionFilter !== 'Todos selecionados' ? divisionFilter : '',
          search: talentSearch.trim(),
        }}
        hasActiveFilters={
          hasActiveSidebarFilters || Boolean(talentSearch.trim())
        }
        onClearFilters={() => {
          setTalentFilter('Todos os talentos');
          setUserFilter('Todos');
          setActivityFilter('Todas as atividades');
          setDivisionFilter('Todos selecionados');
          setTalentSearch('');
        }}
        onNotify={showToast}
      />
    </div>
  );
}
