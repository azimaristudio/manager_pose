import React, { useEffect, useMemo, useState } from 'react';
import { isoToDateKey } from '../../../services/calendarEventsService';
import { stripEmojis } from '../../../utils/fichaValidation';
import {
  CalendarModalShell,
  MODAL_INPUT_CLASS,
  MODAL_LABEL_CLASS,
  MODAL_TEXTAREA_CLASS,
  MultiDateRowsField,
  TalentSelectField,
} from './CalendarModalShared';
import {
  getActiveTalentOptions,
  resolveDefaultDateIso,
  resolveTalentIdByName,
} from './talentOptionUtils';

export default function AddVisitaModal({
  isOpen,
  onClose,
  onSave,
  defaultDate = '',
  talents = [],
}) {
  const [title, setTitle] = useState('');
  const [client, setClient] = useState('');
  const [address, setAddress] = useState('');
  const [dates, setDates] = useState(() => [
    { dateIso: resolveDefaultDateIso(defaultDate), startTime: '08:00', endTime: '' },
  ]);
  const [notes, setNotes] = useState('');
  const [talentId, setTalentId] = useState('');
  const [talentName, setTalentName] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const talentOptions = useMemo(() => getActiveTalentOptions(talents), [talents]);

  useEffect(() => {
    if (!isOpen) return;
    const initialIso = resolveDefaultDateIso(defaultDate);
    setTitle('');
    setClient('');
    setAddress('');
    setDates([{ dateIso: initialIso, startTime: '08:00', endTime: '' }]);
    setNotes('');
    setTalentId('');
    setTalentName('');
    setBusy(false);
    setErrorMsg('');
  }, [isOpen, defaultDate]);

  const handleDateChange = (idx, field, val) => {
    setDates((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: val };
      return next;
    });
  };

  const handleAddDateRow = () => {
    setDates((prev) => [
      ...prev,
      { dateIso: resolveDefaultDateIso(defaultDate), startTime: '08:00', endTime: '' },
    ]);
  };

  const handleRemoveDateRow = (idx) => {
    setDates((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;

    if (!client.trim()) {
      setErrorMsg('Informe o cliente.');
      return;
    }
    if (!address.trim()) {
      setErrorMsg('Informe o endereço.');
      return;
    }
    const validRows = dates.filter((r) => Boolean(r.dateIso));
    if (validRows.length === 0) {
      setErrorMsg('Informe pelo menos uma data válida.');
      return;
    }

    setBusy(true);
    setErrorMsg('');
    try {
      const cleanTitle = stripEmojis(title).trim();
      const cleanClient = stripEmojis(client).trim();
      const cleanAddress = stripEmojis(address).trim();
      const cleanNotes = stripEmojis(notes).trim();
      const cleanTalent = stripEmojis(talentName).trim();
      const resolvedId = talentId || resolveTalentIdByName(talents, cleanTalent);

      const normalizedDates = validRows.map((r) => ({
        date: isoToDateKey(r.dateIso),
        dateIso: r.dateIso,
        startTime: r.startTime || '',
        endTime: r.endTime || '',
      }));

      const first = normalizedDates[0];

      if (onSave) {
        await onSave({
          type: 'Visita',
          categoryKey: 'visita',
          dotColor: 'bg-teal-400',
          title:
            cleanTitle || cleanClient
              ? `Visita - ${cleanTitle || cleanClient}`
              : 'Visita',
          visitTitle: cleanTitle,
          client: cleanClient,
          location: cleanAddress,
          address: cleanAddress,
          dateIso: first.dateIso,
          dateKey: first.date,
          endDateIso: first.dateIso,
          endDateKey: first.date,
          startTime: first.startTime,
          endTime: first.endTime,
          dates: normalizedDates,
          notes: cleanNotes,
          talentId: resolvedId,
          talentName: cleanTalent,
        });
      }
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Não foi possível salvar a visita.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <CalendarModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Visita"
      subtitle="Novo"
      dotColor="bg-teal-400"
      maxWidth="max-w-xl"
      errorMsg={errorMsg}
      busy={busy}
      onSubmit={handleSubmit}
      submitLabel="Salvar"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Título</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(stripEmojis(e.target.value))}
            placeholder="Ex: Visita ao showroom"
            className={MODAL_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Cliente *</label>
          <input
            type="text"
            value={client}
            onChange={(e) => setClient(stripEmojis(e.target.value))}
            placeholder="Nome do cliente ou marca"
            className={MODAL_INPUT_CLASS}
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className={MODAL_LABEL_CLASS}>Endereço *</label>
        <textarea
          rows={2}
          value={address}
          onChange={(e) => setAddress(stripEmojis(e.target.value))}
          placeholder="Endereço completo da visita..."
          className={MODAL_TEXTAREA_CLASS}
        />
      </div>

      <MultiDateRowsField
        label="Data(s)"
        required
        rows={dates}
        onChangeRow={handleDateChange}
        onAddRow={handleAddDateRow}
        onRemoveRow={handleRemoveDateRow}
      />

      <TalentSelectField
        talentOptions={talentOptions}
        talentId={talentId}
        talentName={talentName}
        onChange={({ talentId: nextId, talentName: nextName }) => {
          setTalentId(nextId);
          setTalentName(nextName);
        }}
      />

      <div className="space-y-1">
        <label className={MODAL_LABEL_CLASS}>Notas</label>
        <textarea
          rows={4}
          value={notes}
          onChange={(e) => setNotes(stripEmojis(e.target.value))}
          placeholder="Observações, contato no local..."
          className={MODAL_TEXTAREA_CLASS}
        />
      </div>
    </CalendarModalShell>
  );
}
