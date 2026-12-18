import React, { useEffect, useMemo, useState } from 'react';
import { isoToDateKey } from '../../../services/calendarEventsService';
import { stripEmojis } from '../../../utils/fichaValidation';
import {
  CalendarModalShell,
  MODAL_DATE_INPUT_CLASS,
  MODAL_LABEL_CLASS,
  MODAL_TEXTAREA_CLASS,
  TalentSelectField,
} from './CalendarModalShared';
import {
  getActiveTalentOptions,
  resolveDefaultDateIso,
  resolveTalentIdByName,
} from './talentOptionUtils';

export default function AddFeriasModal({
  isOpen,
  onClose,
  onSave,
  defaultDate = '',
  talents = [],
}) {
  const [startDateIso, setStartDateIso] = useState(() =>
    resolveDefaultDateIso(defaultDate)
  );
  const [endDateIso, setEndDateIso] = useState(() =>
    resolveDefaultDateIso(defaultDate)
  );
  const [talentId, setTalentId] = useState('');
  const [talentName, setTalentName] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const talentOptions = useMemo(() => getActiveTalentOptions(talents), [talents]);

  useEffect(() => {
    if (!isOpen) return;
    const initialIso = resolveDefaultDateIso(defaultDate);
    setStartDateIso(initialIso);
    setEndDateIso(initialIso);
    setTalentId('');
    setTalentName('');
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
      const cleanNotes = stripEmojis(notes).trim();
      const resolvedId = talentId || resolveTalentIdByName(talents, cleanTalent);

      if (onSave) {
        await onSave({
          type: 'Férias',
          categoryKey: 'ferias',
          dotColor: 'bg-sky-400',
          title: cleanTalent ? `Férias - ${cleanTalent}` : 'Férias',
          dateIso: startDateIso,
          dateKey: isoToDateKey(startDateIso),
          endDateIso,
          endDateKey: isoToDateKey(endDateIso),
          talentId: resolvedId,
          talentName: cleanTalent,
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
      title="Férias"
      subtitle="Novo"
      dotColor="bg-sky-400"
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
          <label className={MODAL_LABEL_CLASS}>Data final *</label>
          <input
            type="date"
            value={endDateIso}
            onChange={(e) => setEndDateIso(e.target.value)}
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

      <div className="space-y-1">
        <label className={MODAL_LABEL_CLASS}>Notas</label>
        <textarea
          rows={4}
          value={notes}
          onChange={(e) => setNotes(stripEmojis(e.target.value))}
          placeholder="Observações sobre o período de férias..."
          className={MODAL_TEXTAREA_CLASS}
        />
      </div>
    </CalendarModalShell>
  );
}
