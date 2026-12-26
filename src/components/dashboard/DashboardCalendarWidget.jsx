import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';
import { auth } from '../../firebase';
import { Skeleton } from '../ui/Skeleton';
import { stripEmojis } from '../../utils/fichaValidation';
import { toBrazilianTitleCase } from '../../utils/textFormatters';
import {
  dateKeyToIso,
  expandEventDateKeys,
  extractLegacyTalentAgendaEvents,
  extractTalentBirthdayEvents,
  formatDateIsoFromDate,
  formatDateKeyFromDate,
  parseDateToLocal,
  resolveCategoryMeta,
  subscribeToCalendarEvents,
} from '../../services/calendarEventsService';

const WEEKDAY_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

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

function formatRelativeDateLabel(dateIso, todayIso, tomorrowIso) {
  if (!dateIso) return '—';
  if (dateIso === todayIso) return 'Hoje';
  if (dateIso === tomorrowIso) return 'Amanhã';
  const parsed = parseDateToLocal(dateIso);
  if (!parsed) return '—';
  const dd = String(parsed.getDate()).padStart(2, '0');
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

export default function DashboardCalendarWidget({
  talents = [],
  isParentLoading = false,
  colSpan = 4,
  density = 'compact',
  isExpanded = false,
  onToggleExpand,
  isEditMode = false,
}) {
  const navigate = useNavigate();
  const [firestoreEvents, setFirestoreEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState('');

  useEffect(() => {
    if (!auth.currentUser) {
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
        console.error('Erro ao carregar agenda no Dashboard:', err);
        setEventsError('Não foi possível sincronizar a agenda.');
        setEventsLoading(false);
      }
    );

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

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

  const { todayDate, todayIso, tomorrowIso, monthYearLabel } = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    return {
      todayDate: today,
      todayIso: formatDateIsoFromDate(today),
      tomorrowIso: formatDateIsoFromDate(tomorrow),
      monthYearLabel: `${MONTH_NAMES_PT[today.getMonth()]} ${today.getFullYear()}`,
    };
  }, []);

  const legacyAgendaEvents = useMemo(
    () => extractLegacyTalentAgendaEvents(activeTalents),
    [activeTalents]
  );

  const birthdayEvents = useMemo(
    () =>
      extractTalentBirthdayEvents(activeTalents, todayDate.getFullYear(), {
        includeAdjacentMonthsForMonth: todayDate.getMonth(),
      }),
    [activeTalents, todayDate]
  );

  const allEvents = useMemo(
    () => [...firestoreEvents, ...legacyAgendaEvents, ...birthdayEvents],
    [firestoreEvents, legacyAgendaEvents, birthdayEvents]
  );

  const eventsByDateKey = useMemo(() => {
    const map = new Map();
    allEvents.forEach((ev) => {
      if (!ev) return;
      const keys = expandEventDateKeys(ev);
      keys.forEach((key) => {
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(ev);
      });
    });
    return map;
  }, [allEvents]);

  const stripDays = useMemo(() => {
    const days = [];
    for (let offset = -1; offset <= 5; offset += 1) {
      const d = new Date(todayDate);
      d.setDate(todayDate.getDate() + offset);
      const dateKey = formatDateKeyFromDate(d);
      const dateIso = formatDateIsoFromDate(d);
      const dayEvents = eventsByDateKey.get(dateKey) || [];
      const seenDotColors = new Set();
      const dots = [];
      dayEvents.forEach((ev) => {
        const meta = resolveCategoryMeta(ev?.categoryKey || ev?.type);
        const dotColor = meta.dotColor || ev?.dotColor || 'bg-zinc-400';
        if (!seenDotColors.has(dotColor) && dots.length < 3) {
          seenDotColors.add(dotColor);
          dots.push(dotColor);
        }
      });

      days.push({
        date: d,
        dayNum: d.getDate(),
        weekdayShort: WEEKDAY_SHORT_PT[d.getDay()],
        dateKey,
        dateIso,
        isToday: dateIso === todayIso,
        dots,
        totalCount: dayEvents.length,
      });
    }
    return days;
  }, [todayDate, todayIso, eventsByDateKey]);

  const upcomingEvents = useMemo(() => {
    const list = [];
    allEvents.forEach((ev) => {
      if (!ev || !ev.id) return;
      const startIso = ev.dateIso || dateKeyToIso(ev.dateKey) || '';
      const endIso = ev.endDateIso || dateKeyToIso(ev.endDateKey) || startIso;
      if (!startIso && !endIso) return;
      const effectiveEnd = endIso || startIso;
      if (effectiveEnd < todayIso) return;

      const sortDateIso = startIso && startIso >= todayIso ? startIso : todayIso;
      list.push({
        ...ev,
        _sortDateIso: sortDateIso,
        _startIso: startIso || sortDateIso,
      });
    });

    list.sort((a, b) => {
      if (a._sortDateIso !== b._sortDateIso) {
        return a._sortDateIso.localeCompare(b._sortDateIso);
      }
      const timeA = String(a.startTime || '').trim();
      const timeB = String(b.startTime || '').trim();
      if (timeA && !timeB) return -1;
      if (!timeA && timeB) return 1;
      if (timeA !== timeB) return timeA.localeCompare(timeB);
      return String(a.title || '').localeCompare(String(b.title || ''), 'pt-BR');
    });

    return list;
  }, [allEvents, todayIso]);

  const isCompact = !isExpanded && density === 'compact';
  const maxEvents = isExpanded ? 12 : density === 'tall' ? 6 : 3;
  const upcomingCount = upcomingEvents.length;
  const visibleUpcomingEvents = upcomingEvents.slice(0, maxEvents);
  const hiddenCount = Math.max(0, upcomingCount - visibleUpcomingEvents.length);
  const useTwoColumns = isExpanded && colSpan >= 8 && visibleUpcomingEvents.length > 3;
  const isWidgetLoading = eventsLoading || isParentLoading;

  return (
    <div
      data-dashboard-calendar-widget="true"
      className={`bg-[#141417] border border-[#27272A] rounded-2xl ${
        isCompact ? 'p-4 sm:p-5 space-y-3' : 'p-5 sm:p-6 space-y-4'
      }`}
    >
      {/* Header */}
      <div className="flex items-start sm:items-center justify-between gap-2 pb-3 border-b border-[#27272A]">
        <button
          type="button"
          onClick={() => navigate('/calendario')}
          className="flex items-start gap-2.5 text-left group cursor-pointer min-w-0"
        >
          <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0 mt-0.5 group-hover:border-zinc-500 transition-colors">
            <Calendar className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-medium text-[#FAFAFA] group-hover:underline decoration-zinc-500 underline-offset-4 truncate">
              Agenda &amp; Próximos Eventos
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">{monthYearLabel}</p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isWidgetLoading && (
            <span className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-medium text-[#F4F4F5] tabular-nums">
              {upcomingCount}
            </span>
          )}
          <button
            type="button"
            onClick={() => navigate('/calendario')}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <span className={colSpan <= 4 ? 'hidden xl:inline' : ''}>Calendário</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
          </button>

          {!isEditMode && typeof onToggleExpand === 'function' && (
            <button
              type="button"
              data-dashboard-expand-btn="true"
              onClick={onToggleExpand}
              aria-expanded={isExpanded}
              title={isExpanded ? 'Recolher módulo' : 'Expandir módulo'}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              {isExpanded ? (
                <>
                  <Minimize2 className="w-3 h-3" />
                  <span className="hidden sm:inline">Recolher</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3 h-3" />
                  <span className="hidden sm:inline">Expandir</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* 7-Day Strip Around Today */}
      <div
        className="grid grid-cols-7 gap-1.5"
        role="group"
        aria-label="Resumo dos próximos dias"
      >
        {stripDays.map((day) => (
          <button
            key={day.dateIso}
            type="button"
            data-dashboard-calendar-day={day.isToday ? 'today' : 'idle'}
            onClick={() =>
              navigate('/calendario', {
                state: { focusDateIso: day.dateIso },
              })
            }
            title={`${day.weekdayShort}, ${day.dateKey} (${day.totalCount} ${
              day.totalCount === 1 ? 'evento' : 'eventos'
            })`}
            className={`rounded-xl py-2 px-1 flex flex-col items-center justify-between gap-1 border transition-colors cursor-pointer min-w-0 ${
              day.isToday
                ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                : 'bg-[#09090B] border-[#27272A] hover:border-zinc-500 text-[#F4F4F5]'
            }`}
          >
            <span
              className={`text-[10px] font-medium uppercase tracking-wide ${
                day.isToday ? 'text-[#09090B]/75' : 'text-[#71717A]'
              }`}
            >
              {day.weekdayShort}
            </span>
            <span className="text-sm font-semibold tabular-nums leading-none">
              {day.dayNum}
            </span>
            <div className="h-2 flex items-center justify-center gap-0.5">
              {day.dots.map((dotClass, idx) => (
                <span
                  key={`${day.dateIso}-dot-${idx}`}
                  data-calendar-dot="true"
                  className={`w-1.5 h-1.5 rounded-full ${dotClass}`}
                />
              ))}
              {day.totalCount > 3 && (
                <span
                  className={`text-[9px] font-bold leading-none ${
                    day.isToday ? 'text-[#09090B]/70' : 'text-[#71717A]'
                  }`}
                >
                  +
                </span>
              )}
            </div>
          </button>
        ))}
      </div>

      {eventsError && (
        <div className="bg-[#09090B] border border-red-500/30 rounded-xl px-3.5 py-2.5 text-xs text-red-400">
          {eventsError}
        </div>
      )}

      {/* Upcoming Events / Notification Rows */}
      {isWidgetLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-3 flex items-center justify-between gap-3"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="h-2.5 w-28" />
              </div>
              <Skeleton className="h-5 w-16 rounded-full shrink-0" />
            </div>
          ))}
        </div>
      ) : visibleUpcomingEvents.length === 0 ? (
        <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-6 text-center space-y-2">
          <p className="text-xs font-medium text-[#A1A1AA]">
            Nenhum evento próximo agendado
          </p>
          <button
            type="button"
            onClick={() => navigate('/calendario')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-transparent border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <span>Abrir Calendário</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div
            className={
              useTwoColumns
                ? 'grid grid-cols-1 md:grid-cols-2 gap-2'
                : 'space-y-2'
            }
          >
            {visibleUpcomingEvents.map((ev) => {
            const meta = resolveCategoryMeta(ev.categoryKey || ev.type);
            const dotColor = meta.dotColor || ev.dotColor || 'bg-zinc-400';
            const badgeLabel = stripEmojis(ev.type || meta.label || 'Evento');
            const cleanTalentName = toBrazilianTitleCase(
              stripEmojis(ev.talentName || '')
            );
            const cleanTitle = stripEmojis(ev.title || '');
            const primaryLabel =
              cleanTalentName || cleanTitle || badgeLabel;

            const secondaryParts = [];
            if (cleanTalentName && cleanTitle) {
              const normTitle = cleanTitle.toLowerCase();
              const normTalent = cleanTalentName.toLowerCase();
              if (!normTitle.includes(normTalent) && normTitle !== badgeLabel.toLowerCase()) {
                secondaryParts.push(cleanTitle);
              }
            }
            const cleanClient = stripEmojis(ev.client || '');
            const cleanLocation = stripEmojis(ev.location || '');
            if (cleanClient) secondaryParts.push(cleanClient);
            if (cleanLocation) secondaryParts.push(cleanLocation);
            const secondaryText = secondaryParts.join(' • ');

            const relDate = formatRelativeDateLabel(
              ev._sortDateIso,
              todayIso,
              tomorrowIso
            );
            const timeLabel = ev.startTime
              ? `${relDate} • ${stripEmojis(ev.startTime)}`
              : ev.source === 'birthday' || ev.allDay
              ? `${relDate} • Dia inteiro`
              : relDate;

            const targetDateIso =
              ev.dateIso || dateKeyToIso(ev.dateKey) || ev._sortDateIso || '';

            return (
              <button
                key={ev.id}
                type="button"
                data-dashboard-calendar-row="true"
                onClick={() =>
                  navigate(`/calendario?event=${encodeURIComponent(ev.id)}`, {
                    state: {
                      openEventId: ev.id,
                      focusEventId: ev.id,
                      focusDateIso: targetDateIso,
                    },
                  })
                }
                className="w-full bg-[#09090B] border border-[#27272A] hover:border-zinc-500 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span
                      data-calendar-dot="true"
                      className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`}
                    />
                    <span className="text-sm font-medium text-[#F4F4F5] truncate">
                      {primaryLabel}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] font-medium text-[#A1A1AA] shrink-0">
                      {badgeLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[#71717A] tabular-nums pl-4 truncate">
                    <span className="shrink-0">{timeLabel}</span>
                    {secondaryText && (
                      <span className="truncate">• {secondaryText}</span>
                    )}
                  </div>
                </div>

                <ChevronRight className="w-4 h-4 text-[#52525B] group-hover:text-[#F4F4F5] transition-colors shrink-0" />
              </button>
            );
          })}
          </div>

          {!isExpanded && hiddenCount > 0 && typeof onToggleExpand === 'function' ? (
            <button
              type="button"
              onClick={onToggleExpand}
              className="w-full pt-1 text-center text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
            >
              Expandir (+{hiddenCount} eventos)
            </button>
          ) : (
            upcomingCount > visibleUpcomingEvents.length && (
              <button
                type="button"
                onClick={() => navigate('/calendario')}
                className="w-full pt-1 text-center text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
              >
                Ver todos os {upcomingCount} eventos no Calendário →
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
