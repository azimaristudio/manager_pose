import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Paperclip,
  Pencil,
  Plane,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { logActivity, resolveActorName } from '../../services/auditLogService';
import {
  createCalendarEvent,
  dateKeyToIso,
  deleteCalendarEvent,
  isFlightCalendarEvent,
  isoToDateKey,
  updateCalendarEvent,
} from '../../services/calendarEventsService';
import { deleteMediaFromR2 } from '../../services/storageService';
import AddVooModal from '../calendar/modals/AddVooModal';
import { Skeleton } from '../ui/Skeleton';

export default function TalentFlightsTab({
  talent,
  displayName,
  calendarEvents = [],
  loading = false,
  onOpenCalendar,
  onModalOpenChange,
}) {
  const { user } = useAuth();
  const [flightModalState, setFlightModalState] = useState({
    isOpen: false,
    initialEvent: null,
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const flightEvents = useMemo(() => {
    const synced = (Array.isArray(calendarEvents) ? calendarEvents : []).filter(
      isFlightCalendarEvent
    );

    const legacyRaw = Array.isArray(talent?.overview?.voos)
      ? talent.overview.voos
      : [];
    const legacyMapped = legacyRaw
      .filter((item) => item && typeof item === 'object')
      .map((item, idx) => ({
        id: item.id || `legacy-voo-${idx}`,
        title: item.title || item.name || `Vôo #${idx + 1}`,
        dateKey: item.date || item.dateKey || '—',
        dateIso: dateKeyToIso(item.date || item.dateKey || ''),
        endDateKey: item.endDate || '',
        startTime: item.startTime || '',
        endTime: item.endTime || '',
        location: item.subtitle || item.location || '',
        flightType: item.flightType || '',
        status: item.status || '',
        readOnly: true,
        source: 'legacy_voos',
      }));

    return [...synced, ...legacyMapped];
  }, [calendarEvents, talent?.overview?.voos]);

  if (!talent) return null;

  const openFlightModal = (initialEvent = null) => {
    setErrorMsg('');
    setConfirmDeleteId(null);
    setFlightModalState({ isOpen: true, initialEvent });
    onModalOpenChange?.(true);
  };

  const closeFlightModal = () => {
    setFlightModalState({ isOpen: false, initialEvent: null });
    onModalOpenChange?.(false);
  };

  const findLinkedForaEvents = (flightId, flightObj = null) => {
    const targetId = flightId ? String(flightId) : '';
    const linkedForaId = flightObj?.linkedForaEventId
      ? String(flightObj.linkedForaEventId)
      : '';
    return (Array.isArray(calendarEvents) ? calendarEvents : []).filter(
      (ev) =>
        ev &&
        !ev.readOnly &&
        ((targetId && String(ev.linkedFlightEventId || '') === targetId) ||
          (linkedForaId && String(ev.id || '') === linkedForaId))
    );
  };

  const buildLinkedForaPayload = (payload, flightId) => {
    const foraStartIso =
      payload.dateIso || dateKeyToIso(payload.departureDate);
    const foraEndIso =
      payload.endDateIso || dateKeyToIso(payload.returnDate) || foraStartIso;
    return {
      type: 'Fora',
      categoryKey: 'fora',
      dotColor: 'bg-[#EF4444]',
      title: payload.talentName
        ? `Fora (${payload.destination || 'Viagem'}) - ${payload.talentName}`
        : 'Fora',
      talentId: payload.talentId,
      talentName: payload.talentName,
      dateIso: foraStartIso,
      dateKey: isoToDateKey(foraStartIso),
      endDateIso: foraEndIso,
      endDateKey: isoToDateKey(foraEndIso),
      startTime: payload.startTime || '',
      endTime: payload.endTime || '',
      location: payload.destination || payload.location || '',
      notes: `Criado automaticamente pelo vôo ${payload.departureFrom || ''} → ${payload.destination || ''}`.trim(),
      linkedFlightEventId: String(flightId),
      source: 'flight_sync',
    };
  };

  const handleSaveFlight = async (payload) => {
    const isEdit = Boolean(flightModalState.initialEvent?.id);

    if (isEdit) {
      const flightId = String(flightModalState.initialEvent.id);
      await updateCalendarEvent(flightId, payload, user);
      const linkedForaEvents = findLinkedForaEvents(
        flightId,
        flightModalState.initialEvent
      );
      if (linkedForaEvents.length > 0) {
        const foraPayload = buildLinkedForaPayload(payload, flightId);
        await Promise.allSettled(
          linkedForaEvents.map((foraEv) =>
            updateCalendarEvent(foraEv.id, { ...foraEv, ...foraPayload }, user)
          )
        );
      }
    } else {
      const createdFlight = await createCalendarEvent(payload, user);

      if (payload?.createFora && createdFlight?.id) {
        const foraPayload = buildLinkedForaPayload(payload, createdFlight.id);
        const createdFora = await createCalendarEvent(foraPayload, user);
        if (createdFora?.id) {
          try {
            await updateCalendarEvent(
              createdFlight.id,
              {
                ...payload,
                linkedForaEventId: String(createdFora.id),
              },
              user
            );
          } catch {
            // Non-blocking: linkedFlightEventId on the Fora event already links both
          }
        }
      }
    }

    try {
      await logActivity({
        action: 'talent_updated',
        talentId: talent.id,
        talentName: displayName,
        actorName: resolveActorName(user),
        details: `${isEdit ? 'Atualizou' : 'Agendou'} o vôo "${
          payload.title || 'Vôo'
        }" para ${displayName}.`,
      });
    } catch {
      // Logging failure must not block flight sync
    }
  };

  const handleDeleteFlight = async (flight) => {
    if (!flight?.id || flight.readOnly || deletingId) return;
    setErrorMsg('');
    setDeletingId(flight.id);
    setConfirmDeleteId(null);

    try {
      const linkedForaEvents = findLinkedForaEvents(flight.id, flight);
      await deleteCalendarEvent(flight.id);
      if (linkedForaEvents.length > 0) {
        await Promise.allSettled(
          linkedForaEvents.map((foraEv) => deleteCalendarEvent(foraEv.id))
        );
      }
      if (flight.eTicketKey || flight.eTicketUrl) {
        await deleteMediaFromR2([flight.eTicketKey || flight.eTicketUrl]);
      }

      try {
        await logActivity({
          action: 'talent_updated',
          talentId: talent.id,
          talentName: displayName,
          actorName: resolveActorName(user),
          details: `Removeu o vôo "${flight.title || 'Vôo'}" de ${displayName}.`,
        });
      } catch {
        // ignore logging error
      }
    } catch (err) {
      setErrorMsg(
        err?.message || 'Não foi possível excluir o vôo. Tente novamente.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#F4F4F5]">
            Vôos do Talento
          </h3>
          <p className="text-xs text-[#A1A1AA]">
            Sincronizados em tempo real com o módulo Calendário.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {typeof onOpenCalendar === 'function' && (
            <button
              type="button"
              onClick={() => onOpenCalendar()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] bg-[#141417] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Ver no Calendário</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openFlightModal(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo vôo</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-3.5 py-2.5 flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <p className="text-xs text-red-400 leading-relaxed">{errorMsg}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            aria-label="Fechar aviso"
            className="text-red-400 hover:text-red-300 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 2 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-2"
            >
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          ))}
        </div>
      ) : flightEvents.length > 0 ? (
        <div className="space-y-2.5">
          {flightEvents.map((flight) => {
            const isConfirmingDelete = confirmDeleteId === flight.id;
            const isDeleting = deletingId === flight.id;
            const routeLabel =
              flight.departureFrom && flight.destination
                ? `${flight.departureFrom} → ${flight.destination}`
                : flight.location || '';

            return (
              <div
                key={flight.id}
                className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />
                      <h4 className="text-sm font-semibold text-[#F4F4F5] truncate">
                        {flight.title || 'Vôo'}
                      </h4>
                      {flight.flightType && (
                        <span className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] text-[#A1A1AA]">
                          {flight.flightType}
                        </span>
                      )}
                      {flight.bookingCode && (
                        <span className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-mono text-[#F4F4F5]">
                          Loc: {flight.bookingCode}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#A1A1AA] pl-4">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Calendar className="w-3.5 h-3.5" />
                        {flight.dateKey}
                        {flight.endDateKey &&
                        flight.endDateKey !== flight.dateKey
                          ? ` — ${flight.endDateKey}`
                          : ''}
                      </span>
                      {flight.startTime && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          {flight.startTime}
                          {flight.endTime ? ` – ${flight.endTime}` : ''}
                        </span>
                      )}
                      {routeLabel && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {routeLabel}
                        </span>
                      )}
                    </div>

                    {(flight.airline || flight.flightNumber) && (
                      <p className="text-[11px] text-[#A1A1AA] pl-4">
                        {[flight.airline, flight.flightNumber ? `Voo ${flight.flightNumber}` : '']
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    )}

                    {flight.notes && (
                      <p className="text-xs text-[#71717A] pl-4">
                        {flight.notes}
                      </p>
                    )}
                  </div>

                  {!flight.readOnly && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {typeof onOpenCalendar === 'function' && (
                        <button
                          type="button"
                          onClick={() => onOpenCalendar(flight)}
                          title="Abrir no Calendário"
                          className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 transition-colors cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openFlightModal(flight)}
                        title="Editar vôo"
                        className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(deletingId)}
                        onClick={() =>
                          setConfirmDeleteId((prev) =>
                            prev === flight.id ? null : flight.id
                          )
                        }
                        title="Excluir vôo"
                        className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-red-400 hover:border-red-500/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {flight.eTicketUrl && (
                  <div className="pt-2 border-t border-[#27272A] flex items-center justify-between gap-2 pl-4">
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA] truncate">
                      <Paperclip className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {flight.eTicketFileName || 'E-Ticket'}
                      </span>
                    </span>
                    <a
                      href={flight.eTicketUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-cyan-400 hover:underline shrink-0"
                    >
                      Abrir E-Ticket
                    </a>
                  </div>
                )}

                {isConfirmingDelete && (
                  <div className="pt-2 border-t border-[#27272A] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-red-400">
                      Excluir este vôo também do Calendário?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-lg bg-[#09090B] border border-[#27272A] text-xs text-[#F4F4F5] cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => handleDeleteFlight(flight)}
                        className="theme-dark-preserve inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        {isDeleting ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Trash2 className="w-3 h-3" />
                        )}
                        <span>Excluir</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[#141417] border border-[#27272A] rounded-xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
            <Plane className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">
              Vôos — Sem registros
            </h3>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Nenhuma reserva aérea cadastrada. Novos vôos criados aqui aparecem automaticamente no Calendário.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openFlightModal(null)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agendar vôo</span>
          </button>
        </div>
      )}

      <AddVooModal
        isOpen={flightModalState.isOpen}
        onClose={closeFlightModal}
        onSave={handleSaveFlight}
        talents={talent ? [talent] : []}
        defaultTalent={
          talent ? { id: String(talent.id), name: displayName } : null
        }
        initialEvent={flightModalState.initialEvent}
      />
    </div>
  );
}
