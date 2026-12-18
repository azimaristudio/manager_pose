import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Paperclip } from 'lucide-react';
import { isoToDateKey } from '../../../services/calendarEventsService';
import { stripEmojis } from '../../../utils/fichaValidation';
import {
  CalendarModalShell,
  MODAL_DATE_INPUT_CLASS,
  MODAL_INPUT_CLASS,
  MODAL_LABEL_CLASS,
  MODAL_SECTION_TITLE_CLASS,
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

export default function AddTrabalhoModal({
  isOpen,
  onClose,
  onSave,
  defaultDate = '',
  talents = [],
}) {
  const [department, setDepartment] = useState('Todos departamentos');
  const [jobName, setJobName] = useState('');
  const [casting, setCasting] = useState('');
  const [projectName, setProjectName] = useState('');
  const [client, setClient] = useState('');
  const [producer, setProducer] = useState('');
  const [description, setDescription] = useState('');
  const [medias, setMedias] = useState('');
  const [workType, setWorkType] = useState('');
  const [products, setProducts] = useState('');
  const [exclusivity, setExclusivity] = useState(false);
  const [periodCount, setPeriodCount] = useState('');
  const [periodUnit, setPeriodUnit] = useState('dia(s)');
  const [usageStartIso, setUsageStartIso] = useState('');
  const [usageEndIso, setUsageEndIso] = useState('');
  const [territory, setTerritory] = useState('');

  const [address, setAddress] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [workDates, setWorkDates] = useState(() => [
    { dateIso: resolveDefaultDateIso(defaultDate), startTime: '08:00', endTime: '' },
  ]);
  const [notesForTalents, setNotesForTalents] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [attachedFileName, setAttachedFileName] = useState('');
  const [talentId, setTalentId] = useState('');
  const [talentName, setTalentName] = useState('');
  const [checkSchedule, setCheckSchedule] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef(null);
  const talentOptions = useMemo(() => getActiveTalentOptions(talents), [talents]);

  useEffect(() => {
    if (!isOpen) return;
    const initialIso = resolveDefaultDateIso(defaultDate);
    setDepartment('Todos departamentos');
    setJobName('');
    setCasting('');
    setProjectName('');
    setClient('');
    setProducer('');
    setDescription('');
    setMedias('');
    setWorkType('');
    setProducts('');
    setExclusivity(false);
    setPeriodCount('');
    setPeriodUnit('dia(s)');
    setUsageStartIso('');
    setUsageEndIso('');
    setTerritory('');
    setAddress('');
    setAllDay(false);
    setWorkDates([{ dateIso: initialIso, startTime: '08:00', endTime: '' }]);
    setNotesForTalents('');
    setInternalNotes('');
    setAttachedFileName('');
    setTalentId('');
    setTalentName('');
    setCheckSchedule(true);
    setBusy(false);
    setErrorMsg('');
  }, [isOpen, defaultDate]);

  const handleDateChange = (idx, field, val) => {
    setWorkDates((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: val };
      return next;
    });
  };

  const handleAddDateRow = () => {
    setWorkDates((prev) => [
      ...prev,
      { dateIso: resolveDefaultDateIso(defaultDate), startTime: '08:00', endTime: '' },
    ]);
  };

  const handleRemoveDateRow = (idx) => {
    setWorkDates((prev) =>
      prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
    );
  };

  const submitJob = async (shouldCloseProject = false) => {
    if (busy) return;

    if (!jobName.trim()) {
      setErrorMsg('Informe o nome do trabalho.');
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
    if (!workType.trim()) {
      setErrorMsg('Informe o tipo do trabalho.');
      return;
    }
    if (!address.trim()) {
      setErrorMsg('Informe o endereço.');
      return;
    }
    const validRows = workDates.filter((r) => Boolean(r.dateIso));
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
      const cleanJobName = stripEmojis(jobName).trim();
      const cleanProject = stripEmojis(projectName).trim();
      const cleanClient = stripEmojis(client).trim();
      const cleanAddress = stripEmojis(address).trim();
      const cleanTalent = stripEmojis(talentName).trim();
      const resolvedId = talentId || resolveTalentIdByName(talents, cleanTalent);

      const normalizedWorkDates = validRows.map((r) => ({
        date: isoToDateKey(r.dateIso),
        dateIso: r.dateIso,
        startTime: allDay ? '' : r.startTime || '',
        endTime: allDay ? '' : r.endTime || '',
      }));
      const first = normalizedWorkDates[0];

      if (onSave) {
        await onSave({
          type: 'Trabalho',
          categoryKey: 'trabalho',
          dotColor: 'bg-blue-400',
          title: cleanJobName ? `Trabalho - ${cleanJobName}` : 'Trabalho',
          division: department === 'Todos departamentos' ? '' : department,
          department,
          jobName: cleanJobName,
          casting: stripEmojis(casting).trim(),
          projectName: cleanProject,
          client: cleanClient,
          producer: stripEmojis(producer).trim(),
          description: stripEmojis(description).trim(),
          medias: stripEmojis(medias).trim(),
          workType: stripEmojis(workType).trim(),
          products: stripEmojis(products).trim(),
          exclusivity,
          periodCount: stripEmojis(periodCount).trim(),
          periodUnit,
          usageStartDate: usageStartIso ? isoToDateKey(usageStartIso) : '',
          usageEndDate: usageEndIso ? isoToDateKey(usageEndIso) : '',
          territory: stripEmojis(territory).trim(),
          location: cleanAddress,
          address: cleanAddress,
          allDay,
          dateIso: first.dateIso,
          dateKey: first.date,
          endDateIso: first.dateIso,
          endDateKey: first.date,
          startTime: first.startTime,
          endTime: first.endTime,
          workDates: normalizedWorkDates,
          notes: stripEmojis(notesForTalents).trim(),
          notesForTalents: stripEmojis(notesForTalents).trim(),
          internalNotes: stripEmojis(internalNotes).trim(),
          attachedFileName: stripEmojis(attachedFileName).trim(),
          talentId: resolvedId,
          talentName: cleanTalent,
          checkSchedule,
          closed: shouldCloseProject,
        });
      }
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Não foi possível salvar o trabalho.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <CalendarModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Trabalho"
      subtitle="Novo"
      dotColor="bg-blue-400"
      maxWidth="max-w-4xl"
      errorMsg={errorMsg}
      busy={busy}
      onSubmit={(e) => {
        e.preventDefault();
        submitJob(false);
      }}
      submitLabel="Salvar"
      extraFooterAction={
        <button
          type="button"
          disabled={busy}
          onClick={() => submitJob(true)}
          className="px-3.5 py-2 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-50"
        >
          Salvar e fechar
        </button>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Coluna Esquerda: Trabalho & Direito de Uso */}
        <div className="space-y-4">
          <h3 className={MODAL_SECTION_TITLE_CLASS}>Trabalho & Direito de Uso</h3>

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
              <label className={MODAL_LABEL_CLASS}>Nome do trabalho *</label>
              <input
                type="text"
                value={jobName}
                onChange={(e) => setJobName(stripEmojis(e.target.value))}
                placeholder="Ex: Shooting Verão"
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
                placeholder="Casting relacionado"
                className={MODAL_INPUT_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label className={MODAL_LABEL_CLASS}>Produtor</label>
              <input
                type="text"
                value={producer}
                onChange={(e) => setProducer(stripEmojis(e.target.value))}
                placeholder="Nome do produtor"
                className={MODAL_INPUT_CLASS}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className={MODAL_LABEL_CLASS}>Descrição</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(stripEmojis(e.target.value))}
              placeholder="Detalhes do briefing e escopo..."
              className={MODAL_TEXTAREA_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className={MODAL_LABEL_CLASS}>Mídias</label>
              <input
                type="text"
                value={medias}
                onChange={(e) => setMedias(stripEmojis(e.target.value))}
                placeholder="Digital, TV..."
                className={MODAL_INPUT_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label className={MODAL_LABEL_CLASS}>Tipo *</label>
              <input
                type="text"
                value={workType}
                onChange={(e) => setWorkType(stripEmojis(e.target.value))}
                placeholder="Campanha, Desfile..."
                className={MODAL_INPUT_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label className={MODAL_LABEL_CLASS}>Produtos</label>
              <input
                type="text"
                value={products}
                onChange={(e) => setProducts(stripEmojis(e.target.value))}
                placeholder="Categoria / produto"
                className={MODAL_INPUT_CLASS}
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#09090B] border border-[#27272A] cursor-pointer text-xs text-[#F4F4F5]">
            <input
              type="checkbox"
              checked={exclusivity}
              onChange={(e) => setExclusivity(e.target.checked)}
              className="w-4 h-4 rounded border-[#27272A] accent-[#FAFAFA] cursor-pointer"
            />
            <span>Possui exclusividade</span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className={MODAL_LABEL_CLASS}>Período de uso</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  value={periodCount}
                  onChange={(e) => setPeriodCount(e.target.value)}
                  placeholder="0"
                  className="w-20 h-10 px-2.5 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] outline-none"
                />
                <div className="relative flex-1">
                  <select
                    value={periodUnit}
                    onChange={(e) => setPeriodUnit(e.target.value)}
                    className={MODAL_SELECT_CLASS}
                  >
                    <option value="dia(s)">dia(s)</option>
                    <option value="semana(s)">semana(s)</option>
                    <option value="mês(es)">mês(es)</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className={MODAL_LABEL_CLASS}>Território</label>
              <input
                type="text"
                value={territory}
                onChange={(e) => setTerritory(stripEmojis(e.target.value))}
                placeholder="Brasil, Global..."
                className={MODAL_INPUT_CLASS}
              />
            </div>

            <div className="space-y-1 min-w-0 w-full overflow-hidden">
              <label className={MODAL_LABEL_CLASS}>Início do uso</label>
              <input
                type="date"
                value={usageStartIso}
                onChange={(e) => setUsageStartIso(e.target.value)}
                className={MODAL_DATE_INPUT_CLASS}
              />
            </div>

            <div className="space-y-1 min-w-0 w-full overflow-hidden">
              <label className={MODAL_LABEL_CLASS}>Fim do uso</label>
              <input
                type="date"
                value={usageEndIso}
                onChange={(e) => setUsageEndIso(e.target.value)}
                className={MODAL_DATE_INPUT_CLASS}
              />
            </div>
          </div>
        </div>

        {/* Coluna Direita: Local, Agenda, Notas & Talento */}
        <div className="space-y-4">
          <h3 className={MODAL_SECTION_TITLE_CLASS}>Local, Agenda & Notas</h3>

          <div className="space-y-1">
            <label className={MODAL_LABEL_CLASS}>Endereço *</label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(stripEmojis(e.target.value))}
              placeholder="Estúdio, locação ou endereço completo..."
              className={MODAL_TEXTAREA_CLASS}
            />
          </div>

          <label className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#09090B] border border-[#27272A] cursor-pointer text-xs text-[#F4F4F5]">
            <input
              type="checkbox"
              checked={allDay}
              onChange={(e) => setAllDay(e.target.checked)}
              className="w-4 h-4 rounded border-[#27272A] accent-[#FAFAFA] cursor-pointer"
            />
            <span>Dia inteiro</span>
          </label>

          <MultiDateRowsField
            label="Data(s) do trabalho"
            required
            hideTime={allDay}
            rows={workDates}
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
            required
          />

          <label className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#09090B] border border-[#27272A] cursor-pointer text-xs text-[#F4F4F5]">
            <input
              type="checkbox"
              checked={checkSchedule}
              onChange={(e) => setCheckSchedule(e.target.checked)}
              className="w-4 h-4 rounded border-[#27272A] accent-[#FAFAFA] cursor-pointer"
            />
            <span>Conferir agenda dos participantes</span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className={MODAL_LABEL_CLASS}>Notas para talentos</label>
              <textarea
                rows={3}
                value={notesForTalents}
                onChange={(e) => setNotesForTalents(stripEmojis(e.target.value))}
                placeholder="Call time, figurino, orientações..."
                className={MODAL_TEXTAREA_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label className={MODAL_LABEL_CLASS}>Notas internas</label>
              <textarea
                rows={3}
                value={internalNotes}
                onChange={(e) => setInternalNotes(stripEmojis(e.target.value))}
                placeholder="Anotações internas..."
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
              <span className="text-xs text-[#A1A1AA] truncate max-w-[220px]">
                {attachedFileName}
              </span>
            )}
          </div>
        </div>
      </div>
    </CalendarModalShell>
  );
}
