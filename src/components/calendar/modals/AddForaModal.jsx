import React, { useEffect, useMemo, useState } from 'react';
import { isoToDateKey } from '../../../services/calendarEventsService';
import { stripEmojis } from '../../../utils/fichaValidation';
import {
  CalendarModalShell,
  MODAL_DATE_INPUT_CLASS,
  MODAL_INPUT_CLASS,
  MODAL_LABEL_CLASS,
  MODAL_TEXTAREA_CLASS,
  TalentSelectField,
} from './CalendarModalShared';
import {
  getActiveTalentOptions,
  resolveDefaultDateIso,
  resolveTalentIdByName,
} from './talentOptionUtils';

export default function AddForaModal({
  isOpen,
  onClose,
  onSave,
  defaultDate = '',
  talents = [],
}) {
  const [startDateIso, setStartDateIso] = useState(() =>
    resolveDefaultDateIso(defaultDate)
  );
  const [startTime, setStartTime] = useState('');
  const [endDateIso, setEndDateIso] = useState(() =>
    resolveDefaultDateIso(defaultDate)
  );
  const [endTime, setEndTime] = useState('');
  const [talentId, setTalentId] = useState('');
  const [talentName, setTalentName] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const talentOptions = useMemo(() => getActiveTalentOptions(talents), [talents]);

  useEffect(() => {
    if (!isOpen) return;
    const initialIso = resolveDefaultDateIso(defaultDate);
    setStartDateIso(initialIso);
    setEndDateIso(initialIso);
    setStartTime('');
    setEndTime('');
    setTalentId('');
    setTalentName('');
    setCountry('');
    setCity('');
    setNotes('');
    setBusy(false);
    setErrorMsg('');
  }, [isOpen, defaultDate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;

    if (!startDateIso || !endDateIso) {
      setErrorMsg('Informe a data inicial e a data final.');
      return;
    }
    if (endDateIso < startDateIso) {
      setErrorMsg('A data final não pode ser anterior à data inicial.');
      return;
    }
    if (!talentName.trim()) {
      setErrorMsg('Selecione ou informe o talento.');
      return;
    }

    setBusy(true);
    setErrorMsg('');
    try {
      const cleanTalent = stripEmojis(talentName).trim();
      const cleanCountry = stripEmojis(country).trim();
      const cleanCity = stripEmojis(city).trim();
      const cleanNotes = stripEmojis(notes).trim();
      const resolvedId = talentId || resolveTalentIdByName(talents, cleanTalent);

      if (onSave) {
        await onSave({
          type: 'Fora',
          categoryKey: 'fora',
          dotColor: 'bg-[#EF4444]',
          title: cleanTalent ? `Fora - ${cleanTalent}` : 'Fora',
          dateIso: startDateIso,
          dateKey: isoToDateKey(startDateIso),
          endDateIso,
          endDateKey: isoToDateKey(endDateIso),
          startTime: startTime.trim(),
          endTime: endTime.trim(),
          talentId: resolvedId,
          talentName: cleanTalent,
          country: cleanCountry,
          city: cleanCity,
          location: [cleanCity, cleanCountry].filter(Boolean).join(', '),
          notes: cleanNotes,
        });
      }
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Não foi possível salvar o evento.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <CalendarModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Fora"
      subtitle="Novo"
      dotColor="bg-[#EF4444]"
      maxWidth="max-w-lg"
      errorMsg={errorMsg}
      busy={busy}
      onSubmit={handleSubmit}
      submitLabel="Salvar"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1 min-w-0 w-full overflow-hidden">
          <label className={MODAL_LABEL_CLASS}>Data inicial *</label>
          <input
            type="date"
            value={startDateIso}
            onChange={(e) => {
              setStartDateIso(e.target.value);
              if (!endDateIso || endDateIso < e.target.value) {
                setEndDateIso(e.target.value);
              }
            }}
            className={MODAL_DATE_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1 min-w-0 w-full overflow-hidden">
          <label className={MODAL_LABEL_CLASS}>Hora início</label>
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className={MODAL_DATE_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1 min-w-0 w-full overflow-hidden">
          <label className={MODAL_LABEL_CLASS}>Data final *</label>
          <input
            type="date"
            value={endDateIso}
            onChange={(e) => setEndDateIso(e.target.value)}
            className={MODAL_DATE_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1 min-w-0 w-full overflow-hidden">
          <label className={MODAL_LABEL_CLASS}>Hora fim</label>
          <input
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className={MODAL_DATE_INPUT_CLASS}
          />
        </div>
      </div>

      <TalentSelectField
        talentOptions={talentOptions}
        talentId={talentId}
        talentName={talentName}
        onChange={({ talentId: nextId, talentName: nextName }) => {
          setTalentId(nextId);
          setTalentName(nextName);
        }}
        required
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>País</label>
          <input
            type="text"
            value={country}
            onChange={(e) => setCountry(stripEmojis(e.target.value))}
            placeholder="Ex: França"
            className={MODAL_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Cidade</label>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(stripEmojis(e.target.value))}
            placeholder="Ex: Paris"
            className={MODAL_INPUT_CLASS}
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className={MODAL_LABEL_CLASS}>Notas</label>
        <textarea
          rows={4}
          value={notes}
          onChange={(e) => setNotes(stripEmojis(e.target.value))}
          placeholder="Detalhes sobre a ausência ou viagem..."
          className={MODAL_TEXTAREA_CLASS}
        />
      </div>
    </CalendarModalShell>
  );
}
