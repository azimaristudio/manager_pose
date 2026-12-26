import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Paperclip } from 'lucide-react';
import {
  dateKeyToIso,
  isoToDateKey,
} from '../../../services/calendarEventsService';
import {
  DOCUMENT_ACCEPT_ATTR,
  uploadDocumentToR2,
} from '../../../services/storageService';
import { stripEmojis } from '../../../utils/fichaValidation';
import {
  CalendarModalShell,
  MODAL_DATE_INPUT_CLASS,
  MODAL_INPUT_CLASS,
  MODAL_LABEL_CLASS,
  MODAL_SECTION_TITLE_CLASS,
  MODAL_SELECT_CLASS,
  TalentSelectField,
} from './CalendarModalShared';
import {
  getActiveTalentOptions,
  resolveDefaultDateIso,
  resolveTalentIdByName,
} from './talentOptionUtils';

export default function AddVooModal({
  isOpen,
  onClose,
  onSave,
  defaultDate = '',
  talents = [],
  defaultTalent = null,
  initialEvent = null,
}) {
  const [flightType, setFlightType] = useState('Ida e volta');
  const [talentId, setTalentId] = useState('');
  const [talentName, setTalentName] = useState('');
  const [departureDateIso, setDepartureDateIso] = useState(() =>
    resolveDefaultDateIso(defaultDate)
  );
  const [departureTime, setDepartureTime] = useState('');
  const [returnDateIso, setReturnDateIso] = useState('');
  const [returnTime, setReturnTime] = useState('');
  const [departureFrom, setDepartureFrom] = useState('');
  const [destination, setDestination] = useState('');
  const [airline, setAirline] = useState('');
  const [flightNumber, setFlightNumber] = useState('');
  const [bookingCode, setBookingCode] = useState('');
  const [notes, setNotes] = useState('');
  const [createFora, setCreateFora] = useState(false);
  const [eTicketFileName, setETicketFileName] = useState('');
  const [eTicketUrl, setETicketUrl] = useState('');
  const [eTicketKey, setETicketKey] = useState('');
  const [eTicketContentType, setETicketContentType] = useState('');
  const [selectedETicketFile, setSelectedETicketFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef(null);
  const talentOptions = useMemo(() => getActiveTalentOptions(talents), [talents]);

  const isEditing = Boolean(initialEvent?.id);

  useEffect(() => {
    if (!isOpen) return;

    if (initialEvent && initialEvent.id) {
      const startIso =
        initialEvent.dateIso ||
        dateKeyToIso(initialEvent.dateKey || initialEvent.departureDate) ||
        resolveDefaultDateIso(defaultDate);
      const endIso =
        initialEvent.endDateIso ||
        dateKeyToIso(initialEvent.endDateKey || initialEvent.returnDate) ||
        '';
      setFlightType(initialEvent.flightType || 'Ida e volta');
      setTalentId(
        initialEvent.talentId
          ? String(initialEvent.talentId)
          : defaultTalent?.id
          ? String(defaultTalent.id)
          : ''
      );
      setTalentName(
        initialEvent.talentName || defaultTalent?.name || ''
      );
      setDepartureDateIso(startIso);
      setDepartureTime(
        initialEvent.departureTime || initialEvent.startTime || ''
      );
      setReturnDateIso(endIso && endIso !== startIso ? endIso : '');
      setReturnTime(initialEvent.returnTime || initialEvent.endTime || '');
      setDepartureFrom(initialEvent.departureFrom || '');
      setDestination(initialEvent.destination || '');
      setAirline(initialEvent.airline || '');
      setFlightNumber(initialEvent.flightNumber || '');
      setBookingCode(initialEvent.bookingCode || '');
      setNotes(initialEvent.notes || '');
      setCreateFora(false);
      setETicketFileName(initialEvent.eTicketFileName || '');
      setETicketUrl(initialEvent.eTicketUrl || '');
      setETicketKey(initialEvent.eTicketKey || '');
      setETicketContentType(initialEvent.eTicketContentType || '');
      setSelectedETicketFile(null);
      setBusy(false);
      setErrorMsg('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const initialIso = resolveDefaultDateIso(defaultDate);
    setFlightType('Ida e volta');
    setTalentId(defaultTalent?.id ? String(defaultTalent.id) : '');
    setTalentName(defaultTalent?.name || '');
    setDepartureDateIso(initialIso);
    setDepartureTime('');
    setReturnDateIso('');
    setReturnTime('');
    setDepartureFrom('');
    setDestination('');
    setAirline('');
    setFlightNumber('');
    setBookingCode('');
    setNotes('');
    setCreateFora(false);
    setETicketFileName('');
    setETicketUrl('');
    setETicketKey('');
    setETicketContentType('');
    setSelectedETicketFile(null);
    setBusy(false);
    setErrorMsg('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [isOpen, defaultDate, defaultTalent, initialEvent]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;

    if (!talentName.trim()) {
      setErrorMsg('Selecione ou informe o talento.');
      return;
    }
    if (!departureDateIso) {
      setErrorMsg('Informe a data de partida.');
      return;
    }
    if (
      flightType === 'Ida e volta' &&
      returnDateIso &&
      returnDateIso < departureDateIso
    ) {
      setErrorMsg('A data de retorno não pode ser anterior à data de partida.');
      return;
    }
    if (!departureFrom.trim() || !destination.trim()) {
      setErrorMsg('Informe a origem e o destino do vôo.');
      return;
    }

    setBusy(true);
    setErrorMsg('');
    try {
      let uploadedTicket = null;
      if (selectedETicketFile) {
        uploadedTicket = await uploadDocumentToR2(
          selectedETicketFile,
          'calendar/flights'
        );
      }

      const cleanTalent = stripEmojis(talentName).trim();
      const cleanOrigin = stripEmojis(departureFrom).trim();
      const cleanDest = stripEmojis(destination).trim();
      const resolvedId = talentId || resolveTalentIdByName(talents, cleanTalent);
      const effectiveReturnIso =
        flightType === 'Ida e volta' && returnDateIso
          ? returnDateIso
          : departureDateIso;

      if (onSave) {
        await onSave({
          type: 'Vôo',
          categoryKey: 'voo',
          dotColor: 'bg-cyan-400',
          title: cleanDest
            ? `Vôo → ${cleanDest}${cleanTalent ? ` (${cleanTalent})` : ''}`
            : cleanTalent
            ? `Vôo - ${cleanTalent}`
            : 'Vôo',
          flightType,
          talentId: resolvedId,
          talentName: cleanTalent,
          dateIso: departureDateIso,
          dateKey: isoToDateKey(departureDateIso),
          endDateIso: effectiveReturnIso,
          endDateKey: isoToDateKey(effectiveReturnIso),
          departureDate: isoToDateKey(departureDateIso),
          departureTime: departureTime.trim(),
          returnDate:
            flightType === 'Ida e volta' && returnDateIso
              ? isoToDateKey(returnDateIso)
              : '',
          returnTime: flightType === 'Ida e volta' ? returnTime.trim() : '',
          startTime: departureTime.trim(),
          endTime: flightType === 'Ida e volta' ? returnTime.trim() : '',
          departureFrom: cleanOrigin,
          destination: cleanDest,
          location: `${cleanOrigin} → ${cleanDest}`,
          airline: stripEmojis(airline).trim(),
          flightNumber: stripEmojis(flightNumber).trim(),
          bookingCode: stripEmojis(bookingCode).trim(),
          notes: stripEmojis(notes).trim(),
          createFora: !isEditing && createFora,
          eTicketFileName: stripEmojis(
            uploadedTicket?.fileName || eTicketFileName
          ).trim(),
          eTicketUrl: uploadedTicket?.publicUrl || eTicketUrl || '',
          eTicketKey: uploadedTicket?.key || eTicketKey || '',
          eTicketContentType:
            uploadedTicket?.contentType || eTicketContentType || '',
        });
      }
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Não foi possível salvar o vôo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <CalendarModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Vôo"
      subtitle={isEditing ? 'Editar' : 'Novo'}
      dotColor="bg-cyan-400"
      maxWidth="max-w-lg"
      errorMsg={errorMsg}
      busy={busy}
      onSubmit={handleSubmit}
      submitLabel={isEditing ? 'Salvar alterações' : 'Salvar'}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Tipo de voo *</label>
          <div className="relative">
            <select
              value={flightType}
              onChange={(e) => setFlightType(e.target.value)}
              className={MODAL_SELECT_CLASS}
            >
              <option value="Ida e volta">Ida e volta</option>
              <option value="Somente ida">Somente ida</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <TalentSelectField
          talentOptions={talentOptions}
          talentId={talentId}
          talentName={talentName}
          disabled={Boolean(defaultTalent?.id)}
          onChange={({ talentId: nextId, talentName: nextName }) => {
            setTalentId(nextId);
            setTalentName(nextName);
          }}
          required
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1 min-w-0 w-full overflow-hidden">
          <label className={MODAL_LABEL_CLASS}>Data de partida *</label>
          <input
            type="date"
            value={departureDateIso}
            onChange={(e) => {
              setDepartureDateIso(e.target.value);
              if (returnDateIso && returnDateIso < e.target.value) {
                setReturnDateIso(e.target.value);
              }
            }}
            className={MODAL_DATE_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1 min-w-0 w-full overflow-hidden">
          <label className={MODAL_LABEL_CLASS}>Hora de partida</label>
          <input
            type="time"
            value={departureTime}
            onChange={(e) => setDepartureTime(e.target.value)}
            className={MODAL_DATE_INPUT_CLASS}
          />
        </div>

        {flightType === 'Ida e volta' && (
          <>
            <div className="space-y-1 min-w-0 w-full overflow-hidden">
              <label className={MODAL_LABEL_CLASS}>Data de retorno</label>
              <input
                type="date"
                value={returnDateIso}
                onChange={(e) => setReturnDateIso(e.target.value)}
                className={MODAL_DATE_INPUT_CLASS}
              />
            </div>

            <div className="space-y-1 min-w-0 w-full overflow-hidden">
              <label className={MODAL_LABEL_CLASS}>Hora de retorno</label>
              <input
                type="time"
                value={returnTime}
                onChange={(e) => setReturnTime(e.target.value)}
                className={MODAL_DATE_INPUT_CLASS}
              />
            </div>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Partida de *</label>
          <input
            type="text"
            value={departureFrom}
            onChange={(e) => setDepartureFrom(stripEmojis(e.target.value))}
            placeholder="Ex: São Paulo (GRU)"
            className={MODAL_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Destino *</label>
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(stripEmojis(e.target.value))}
            placeholder="Ex: Milão (MXP)"
            className={MODAL_INPUT_CLASS}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Companhia aérea</label>
          <input
            type="text"
            value={airline}
            onChange={(e) => setAirline(stripEmojis(e.target.value))}
            placeholder="Ex: LATAM, ITA"
            className={MODAL_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Número do voo</label>
          <input
            type="text"
            value={flightNumber}
            onChange={(e) => setFlightNumber(stripEmojis(e.target.value))}
            placeholder="Ex: LA8072"
            className={MODAL_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Localizador</label>
          <input
            type="text"
            value={bookingCode}
            onChange={(e) => setBookingCode(stripEmojis(e.target.value))}
            placeholder="Ex: XYZ123"
            className={MODAL_INPUT_CLASS}
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className={MODAL_LABEL_CLASS}>Observações</label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(stripEmojis(e.target.value))}
          placeholder="Franquia de bagagem, transfer, terminal..."
          className={MODAL_INPUT_CLASS}
        />
      </div>

      {!isEditing && (
        <label className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] cursor-pointer text-xs text-[#F4F4F5]">
          <input
            type="checkbox"
            checked={createFora}
            onChange={(e) => setCreateFora(e.target.checked)}
            className="w-4 h-4 rounded border-[#27272A] accent-[#FAFAFA] cursor-pointer"
          />
          <span>Criar um evento Fora automaticamente no mesmo período do vôo</span>
        </label>
      )}

      <div className="space-y-2.5 pt-1">
        <h3 className={MODAL_SECTION_TITLE_CLASS}>Documentos</h3>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept={DOCUMENT_ACCEPT_ATTR}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0] || null;
              setSelectedETicketFile(file);
              if (file) setETicketFileName(stripEmojis(file.name));
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <Paperclip className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>
              {eTicketFileName ? 'Substituir E-Ticket' : 'Anexar E-Ticket'}
            </span>
          </button>
          {eTicketFileName && (
            <span className="text-xs text-[#A1A1AA] truncate max-w-[220px]">
              {eTicketFileName}
            </span>
          )}
        </div>
      </div>
    </CalendarModalShell>
  );
}
