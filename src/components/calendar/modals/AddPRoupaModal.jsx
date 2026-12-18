import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Paperclip } from 'lucide-react';
import { isoToDateKey } from '../../../services/calendarEventsService';
import { stripEmojis } from '../../../utils/fichaValidation';
import {
  CalendarModalShell,
  MODAL_INPUT_CLASS,
  MODAL_LABEL_CLASS,
  MODAL_SELECT_CLASS,
  MODAL_TEXTAREA_CLASS,
  MultiDateRowsField,
  TalentSelectField,
} from './CalendarModalShared';
import {
  getActiveTalentOptions,
  resolveDefaultDateIso,
  resolveTalentIdByName,
} from './talentOptionUtils';

export default function AddPRoupaModal({
  isOpen,
  onClose,
  onSave,
  defaultDate = '',
  talents = [],
}) {
  const [department, setDepartment] = useState('Todos departamentos');
  const [fittingName, setFittingName] = useState('');
  const [casting, setCasting] = useState('');
  const [projectName, setProjectName] = useState('');
  const [client, setClient] = useState('');
  const [address, setAddress] = useState('');
  const [dates, setDates] = useState(() => [
    { dateIso: resolveDefaultDateIso(defaultDate), startTime: '08:00', endTime: '' },
  ]);
  const [notes, setNotes] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [attachedFileName, setAttachedFileName] = useState('');
  const [talentId, setTalentId] = useState('');
  const [talentName, setTalentName] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef(null);
  const talentOptions = useMemo(() => getActiveTalentOptions(talents), [talents]);

  useEffect(() => {
    if (!isOpen) return;
    const initialIso = resolveDefaultDateIso(defaultDate);
    setDepartment('Todos departamentos');
    setFittingName('');
    setCasting('');
    setProjectName('');
    setClient('');
    setAddress('');
    setDates([{ dateIso: initialIso, startTime: '08:00', endTime: '' }]);
    setNotes('');
    setInternalNotes('');
    setAttachedFileName('');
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

    if (!fittingName.trim()) {
      setErrorMsg('Informe o nome da prova de roupa.');
      return;
    }
    if (!projectName.trim()) {
      setErrorMsg('Informe o nome do projeto.');
      return;
    }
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
    if (!talentName.trim()) {
      setErrorMsg('Selecione ou informe o talento.');
      return;
    }

    setBusy(true);
    setErrorMsg('');
    try {
      const cleanFitting = stripEmojis(fittingName).trim();
      const cleanCasting = stripEmojis(casting).trim();
      const cleanProject = stripEmojis(projectName).trim();
      const cleanClient = stripEmojis(client).trim();
      const cleanAddress = stripEmojis(address).trim();
      const cleanNotes = stripEmojis(notes).trim();
      const cleanInternal = stripEmojis(internalNotes).trim();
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
          type: 'P. Roupa',
          categoryKey: 'proupa',
          dotColor: 'bg-emerald-400',
          title: cleanFitting ? `P. Roupa - ${cleanFitting}` : 'P. Roupa',
          division: department === 'Todos departamentos' ? '' : department,
          department,
          fittingName: cleanFitting,
          casting: cleanCasting,
          projectName: cleanProject,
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
          internalNotes: cleanInternal,
          attachedFileName: stripEmojis(attachedFileName).trim(),
          talentId: resolvedId,
          talentName: cleanTalent,
        });
      }
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Não foi possível salvar a prova de roupa.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <CalendarModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="P. Roupa"
      subtitle="Novo"
      dotColor="bg-emerald-400"
      maxWidth="max-w-2xl"
      errorMsg={errorMsg}
      busy={busy}
      onSubmit={handleSubmit}
      submitLabel="Salvar"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Departamento</label>
          <div className="relative">
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className={MODAL_SELECT_CLASS}
            >
              <option value="Todos departamentos">Todos departamentos</option>
              <option value="Comercial">Comercial</option>
              <option value="Fashion">Fashion</option>
              <option value="Editorial">Editorial</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Nome da P. Roupa *</label>
          <input
            type="text"
            value={fittingName}
            onChange={(e) => setFittingName(stripEmojis(e.target.value))}
            placeholder="Ex: Prova Campanha Inverno"
            className={MODAL_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Nome do Projeto *</label>
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(stripEmojis(e.target.value))}
            placeholder="Pesquisar ou declarar projeto"
            className={MODAL_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Cliente *</label>
          <input
            type="text"
            value={client}
            onChange={(e) => setClient(stripEmojis(e.target.value))}
            placeholder="Nome do cliente"
            className={MODAL_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Casting</label>
          <input
            type="text"
            value={casting}
            onChange={(e) => setCasting(stripEmojis(e.target.value))}
            placeholder="Casting relacionado (opcional)"
            className={MODAL_INPUT_CLASS}
          />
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
      </div>

      <div className="space-y-1">
        <label className={MODAL_LABEL_CLASS}>Endereço *</label>
        <textarea
          rows={2}
          value={address}
          onChange={(e) => setAddress(stripEmojis(e.target.value))}
          placeholder="Endereço completo da prova de roupa..."
          className={MODAL_TEXTAREA_CLASS}
        />
      </div>

      <MultiDateRowsField
        label="Data(s) da P. Roupa"
        required
        rows={dates}
        onChangeRow={handleDateChange}
        onAddRow={handleAddDateRow}
        onRemoveRow={handleRemoveDateRow}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Notas</label>
          <textarea
            rows={4}
            value={notes}
            onChange={(e) => setNotes(stripEmojis(e.target.value))}
            placeholder="Instruções para o talento..."
            className={MODAL_TEXTAREA_CLASS}
          />
        </div>

        <div className="space-y-1">
          <label className={MODAL_LABEL_CLASS}>Notas internas</label>
          <textarea
            rows={4}
            value={internalNotes}
            onChange={(e) => setInternalNotes(stripEmojis(e.target.value))}
            placeholder="Anotações internas da equipe..."
            className={MODAL_TEXTAREA_CLASS}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) setAttachedFileName(stripEmojis(file.name));
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
        >
          <Paperclip className="w-3.5 h-3.5 text-[#A1A1AA]" />
          <span>Anexar arquivo</span>
        </button>
        {attachedFileName && (
          <span className="text-xs text-[#A1A1AA] truncate max-w-[260px]">
            {attachedFileName}
          </span>
        )}
      </div>
    </CalendarModalShell>
  );
}
