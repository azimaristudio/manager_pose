import React, { useEffect, useMemo, useState, useRef } from 'react';
import {
  X,
  PlusCircle,
  Calendar,
  Clock,
  Plus,
  Folder,
  Package,
  ChevronDown,
} from 'lucide-react';
import RichTextField from './RichTextField';
import {
  getActiveTalentOptions,
  resolveDefaultDateKey,
  resolveTalentIdByName,
} from './talentOptionUtils';

export default function AddTrabalhoModal({
  isOpen,
  onClose,
  onSave,
  defaultDate = '',
  talents = [],
}) {
  // Coluna esquerda
  const [department, setDepartment] = useState('Todos departamentos');
  const [jobName, setJobName] = useState('');
  const [casting, setCasting] = useState('');
  const [projectName, setProjectName] = useState('');
  const [client, setClient] = useState('');
  const [producer, setProducer] = useState('');
  const [description, setDescription] = useState('');
  const [medias, setMedias] = useState('');
  const [type, setType] = useState('');
  const [products, setProducts] = useState('');
  const [exclusivity, setExclusivity] = useState(false);
  const [periodCount, setPeriodCount] = useState('');
  const [periodUnit, setPeriodUnit] = useState('dia(s)');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [territory, setTerritory] = useState('');

  // Coluna direita
  const [address, setAddress] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [workDates, setWorkDates] = useState(() => [
    { date: resolveDefaultDateKey(defaultDate), startTime: '08:00', endTime: '' },
  ]);
  const [notesForTalents, setNotesForTalents] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [attachedFileName, setAttachedFileName] = useState('');

  // Rodapé inferior do formulário
  const [talent, setTalent] = useState('');
  const [checkSchedule, setCheckSchedule] = useState(true);

  const fileInputRef = useRef(null);
  const talentOptions = useMemo(() => getActiveTalentOptions(talents), [talents]);

  useEffect(() => {
    if (!isOpen) return;
    const initialDate = resolveDefaultDateKey(defaultDate);
    setDepartment('Todos departamentos');
    setJobName('');
    setCasting('');
    setProjectName('');
    setClient('');
    setProducer('');
    setDescription('');
    setMedias('');
    setType('');
    setProducts('');
    setExclusivity(false);
    setPeriodCount('');
    setPeriodUnit('dia(s)');
    setStartDate('');
    setEndDate('');
    setTerritory('');
    setAddress('');
    setAllDay(false);
    setWorkDates([{ date: initialDate, startTime: '08:00', endTime: '' }]);
    setNotesForTalents('');
    setInternalNotes('');
    setAttachedFileName('');
    setTalent('');
    setCheckSchedule(true);
  }, [isOpen, defaultDate]);

  if (!isOpen) return null;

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
      { date: resolveDefaultDateKey(defaultDate), startTime: '08:00', endTime: '' },
    ]);
  };

  const handleSubmit = (e, shouldCloseProject = false) => {
    if (e) e.preventDefault();
    if (onSave) {
      onSave({
        type: 'Trabalho',
        color: 'bg-[#2aa9d2]',
        title: jobName ? `Trabalho - ${jobName}` : 'Trabalho',
        date: workDates[0]?.date || resolveDefaultDateKey(defaultDate),
        department,
        jobName,
        casting,
        projectName,
        client,
        producer,
        description,
        medias,
        workType: type,
        products,
        exclusivity,
        periodCount,
        periodUnit,
        startDate,
        endDate,
        territory,
        address,
        allDay,
        workDates,
        notesForTalents,
        internalNotes,
        attachedFileName,
        talent,
        talentId: resolveTalentIdByName(talents, talent),
        checkSchedule,
        closed: shouldCloseProject,
      });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center overflow-y-auto py-6 px-4"
      onClick={onClose}
    >
      <div
        className="bg-[#141417] w-full max-w-[960px] rounded-xs shadow-2xl border border-[#27272A] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#27272A]">
          <h2 className="text-[17px] text-white font-bold tracking-tight">
            Trabalho <span className="font-normal text-[#A1A1AA]">/ Novo</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            title="Fechar"
            className="text-[#A1A1AA] hover:text-white p-1 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Corpo do Modal (Imagem 43) */}
        <form onSubmit={(e) => handleSubmit(e, false)}>
          <div className="px-6 py-5 max-h-[78vh] overflow-y-auto text-[11px] text-[#A1A1AA] space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Coluna Esquerda */}
              <div className="lg:col-span-6 space-y-3">
                {/* Departamento */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <label className="col-span-3 text-right text-[#A1A1AA]">
                    Departamento
                  </label>
                  <div className="col-span-9 relative">
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full h-8 px-2.5 pr-7 border border-[#27272A] rounded-xs bg-[#141417] text-white font-semibold text-xs appearance-none focus:outline-none focus:border-[#FAFAFA]/45"
                    >
                      <option value="Todos departamentos">
                        Todos departamentos
                      </option>
                      <option value="Comercial">Comercial</option>
                      <option value="Fashion">Fashion</option>
                      <option value="Editorial">Editorial</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                {/* Nome do trabalho * */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <label className="col-span-3 text-right text-[#A1A1AA]">
                    Nome do trabalho <span className="text-red-500">*</span>
                  </label>
                  <div className="col-span-9">
                    <input
                      type="text"
                      value={jobName}
                      onChange={(e) => setJobName(e.target.value)}
                      className="w-full h-8 px-2.5 border border-[#27272A] rounded-xs text-white text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                    />
                  </div>
                </div>

                {/* Casting */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <label className="col-span-3 text-right text-[#A1A1AA]">
                    Casting
                  </label>
                  <div className="col-span-9">
                    <input
                      type="text"
                      value={casting}
                      onChange={(e) => setCasting(e.target.value)}
                      placeholder="Buscar castings existentes"
                      className="w-full h-8 px-2.5 border border-[#27272A] rounded-xs text-white placeholder:text-[#A1A1AA] text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                    />
                  </div>
                </div>

                {/* Nome do Projeto * */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <label className="col-span-3 text-right text-[#A1A1AA]">
                    Nome do Projeto <span className="text-red-500">*</span>
                  </label>
                  <div className="col-span-9">
                    <input
                      type="text"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="Pesquisar um projeto ou declarar um novo"
                      className="w-full h-8 px-2.5 border border-[#27272A] rounded-xs text-white placeholder:text-[#A1A1AA] text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                    />
                  </div>
                </div>

                {/* Cliente * */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <label className="col-span-3 text-right text-[#A1A1AA]">
                    Cliente <span className="text-red-500">*</span>
                  </label>
                  <div className="col-span-9 flex items-center gap-2">
                    <input
                      type="text"
                      value={client}
                      onChange={(e) => setClient(e.target.value)}
                      className="flex-1 h-8 px-2.5 border border-[#27272A] rounded-xs text-white text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                    />
                    <button
                      type="button"
                      className="text-[#F4F4F5] hover:text-[#F4F4F5] cursor-pointer shrink-0"
                    >
                      <PlusCircle className="w-4 h-4 fill-[#F4F4F5] text-white" />
                    </button>
                  </div>
                </div>

                {/* Produtor */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <label className="col-span-3 text-right text-[#A1A1AA]">
                    Produtor
                  </label>
                  <div className="col-span-9 flex items-center gap-2">
                    <input
                      type="text"
                      value={producer}
                      onChange={(e) => setProducer(e.target.value)}
                      className="flex-1 h-8 px-2.5 border border-[#27272A] rounded-xs text-white text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                    />
                    <button
                      type="button"
                      className="text-[#F4F4F5] hover:text-[#F4F4F5] cursor-pointer shrink-0"
                    >
                      <PlusCircle className="w-4 h-4 fill-[#F4F4F5] text-white" />
                    </button>
                  </div>
                </div>

                {/* Descrição */}
                <div className="grid grid-cols-12 items-start gap-3">
                  <label className="col-span-3 text-right text-[#A1A1AA] pt-1.5">
                    Descrição
                  </label>
                  <div className="col-span-9">
                    <RichTextField
                      value={description}
                      onChange={setDescription}
                      rows={5}
                      compactToolbar={true}
                    />
                  </div>
                </div>

                {/* Mídias */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <label className="col-span-3 text-right text-[#A1A1AA]">
                    Mídias
                  </label>
                  <div className="col-span-9 flex items-center gap-2">
                    <input
                      type="text"
                      value={medias}
                      onChange={(e) => setMedias(e.target.value)}
                      placeholder="Selecione ou digite uma nova opção"
                      className="flex-1 h-8 px-2.5 border border-[#27272A] rounded-xs text-white placeholder:text-[#A1A1AA] text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                    />
                    <button
                      type="button"
                      className="text-[#F4F4F5] hover:text-[#F4F4F5] cursor-pointer shrink-0"
                    >
                      <PlusCircle className="w-4 h-4 fill-[#F4F4F5] text-white" />
                    </button>
                  </div>
                </div>

                {/* Tipo * */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <label className="col-span-3 text-right text-[#A1A1AA]">
                    Tipo <span className="text-red-500">*</span>
                  </label>
                  <div className="col-span-9 flex items-center gap-2">
                    <input
                      type="text"
                      value={type}
                      onChange={(e) => setType(e.target.value)}
                      placeholder="Selecione ou digite uma nova opção"
                      className="flex-1 h-8 px-2.5 border border-[#27272A] rounded-xs text-white placeholder:text-[#A1A1AA] text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                    />
                    <button
                      type="button"
                      className="text-[#F4F4F5] hover:text-[#F4F4F5] cursor-pointer shrink-0"
                    >
                      <PlusCircle className="w-4 h-4 fill-[#F4F4F5] text-white" />
                    </button>
                  </div>
                </div>

                {/* Produtos */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <label className="col-span-3 text-right text-[#A1A1AA]">
                    Produtos
                  </label>
                  <div className="col-span-9 flex items-center gap-2">
                    <input
                      type="text"
                      value={products}
                      onChange={(e) => setProducts(e.target.value)}
                      placeholder="Selecione ou digite uma nova opção"
                      className="flex-1 h-8 px-2.5 border border-[#27272A] rounded-xs text-white placeholder:text-[#A1A1AA] text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                    />
                    <button
                      type="button"
                      className="text-[#F4F4F5] hover:text-[#F4F4F5] cursor-pointer shrink-0"
                    >
                      <PlusCircle className="w-4 h-4 fill-[#F4F4F5] text-white" />
                    </button>
                  </div>
                </div>

                {/* Exclusividade */}
                <div className="grid grid-cols-12 items-center gap-3 pt-1">
                  <label className="col-span-3 text-right text-[#A1A1AA]">
                    Exclusividade
                  </label>
                  <div className="col-span-9 flex items-center gap-4">
                    <input
                      type="checkbox"
                      checked={exclusivity}
                      onChange={(e) => setExclusivity(e.target.checked)}
                      className="w-3.5 h-3.5 rounded-xs border-[#27272A] text-[#F4F4F5] cursor-pointer"
                    />
                    <button
                      type="button"
                      className="text-[10px] text-[#F4F4F5] hover:underline uppercase cursor-pointer"
                    >
                      ADICIONAR NOTA
                    </button>
                  </div>
                </div>

                {/* Período de uso */}
                <div className="grid grid-cols-12 items-start gap-3 pt-1">
                  <label className="col-span-3 text-right text-[#A1A1AA] pt-1">
                    Período de uso
                  </label>
                  <div className="col-span-9 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[#A1A1AA] text-[10px]">
                        Período
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={periodCount}
                        onChange={(e) => setPeriodCount(e.target.value)}
                        className="w-12 h-7 px-1.5 border border-[#27272A] rounded-xs text-xs text-white focus:outline-none focus:border-[#FAFAFA]/45"
                      />
                      <div className="relative w-24">
                        <select
                          value={periodUnit}
                          onChange={(e) => setPeriodUnit(e.target.value)}
                          className="w-full h-7 px-2 pr-6 border border-[#27272A] rounded-xs bg-[#141417] text-white font-semibold text-[11px] appearance-none focus:outline-none focus:border-[#FAFAFA]/45"
                        >
                          <option value="dia(s)">dia(s)</option>
                          <option value="semana(s)">semana(s)</option>
                          <option value="mês(es)">mês(es)</option>
                        </select>
                        <ChevronDown className="w-3 h-3 text-[#A1A1AA] absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div className="flex items-center gap-6">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-[#A1A1AA]">
                          Começo
                        </span>
                        <input
                          type="text"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          placeholder="__/__/____"
                          className="w-20 h-7 px-1.5 border border-[#27272A] rounded-xs text-center text-white placeholder:text-[#A1A1AA] text-[11px] focus:outline-none focus:border-[#FAFAFA]/45"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-[#A1A1AA]">Fim</span>
                        <input
                          type="text"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          placeholder="__/__/____"
                          className="w-20 h-7 px-1.5 border border-[#27272A] rounded-xs text-center text-white placeholder:text-[#A1A1AA] text-[11px] focus:outline-none focus:border-[#FAFAFA]/45"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Território de exclusividade */}
                <div className="grid grid-cols-12 items-center gap-3">
                  <label className="col-span-3 text-right text-[#A1A1AA] leading-tight">
                    Território de
                    <br />
                    exclusividade
                  </label>
                  <div className="col-span-9">
                    <input
                      type="text"
                      value={territory}
                      onChange={(e) => setTerritory(e.target.value)}
                      placeholder="Selecione ou digite uma nova opção"
                      className="w-full h-8 px-2.5 border border-[#27272A] rounded-xs text-white placeholder:text-[#A1A1AA] text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                    />
                  </div>
                </div>
              </div>

              {/* Coluna Direita */}
              <div className="lg:col-span-6 space-y-3">
                {/* Endereço * */}
                <div className="grid grid-cols-12 items-start gap-3">
                  <label className="col-span-3 text-right text-[#A1A1AA] pt-1">
                    Endereço <span className="text-red-500">*</span>
                  </label>
                  <div className="col-span-9">
                    <textarea
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full p-2 border border-[#27272A] rounded-xs text-white text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                    />
                  </div>
                </div>

                {/* Data do trabalho * */}
                <div className="grid grid-cols-12 items-start gap-3">
                  <label className="col-span-3 text-right text-[#A1A1AA] pt-0.5">
                    Data do trabalho <span className="text-red-500">*</span>
                  </label>
                  <div className="col-span-9 space-y-2">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-[#A1A1AA]">
                      <input
                        type="checkbox"
                        checked={allDay}
                        onChange={(e) => setAllDay(e.target.checked)}
                        className="w-3.5 h-3.5 rounded-xs border-[#27272A] text-[#F4F4F5]"
                      />
                      <span>All Day</span>
                    </label>

                    {workDates.map((row, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center gap-1.5"
                      >
                        <Calendar className="w-4 h-4 text-[#F4F4F5] shrink-0" />
                        <input
                          type="text"
                          value={row.date}
                          onChange={(e) =>
                            handleDateChange(idx, 'date', e.target.value)
                          }
                          className="w-24 h-8 px-2 border border-[#27272A] rounded-xs text-center font-semibold text-xs text-white focus:outline-none focus:border-[#FAFAFA]/45"
                        />
                        {!allDay && (
                          <>
                            <Clock className="w-4 h-4 text-[#F4F4F5] ml-4 shrink-0" />
                            <input
                              type="text"
                              value={row.startTime}
                              onChange={(e) =>
                                handleDateChange(
                                  idx,
                                  'startTime',
                                  e.target.value
                                )
                              }
                              placeholder="__:__"
                              className="w-12 h-8 px-1 border border-[#27272A] rounded-xs text-center font-semibold text-xs text-white focus:outline-none focus:border-[#FAFAFA]/45"
                            />
                            <span className="text-[#A1A1AA]">-</span>
                            <input
                              type="text"
                              value={row.endTime}
                              onChange={(e) =>
                                handleDateChange(idx, 'endTime', e.target.value)
                              }
                              placeholder="__:__"
                              className="w-12 h-8 px-1 border border-[#27272A] rounded-xs text-center text-xs text-white placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FAFAFA]/45"
                            />
                            <button
                              type="button"
                              onClick={handleAddDateRow}
                              className="text-[#F4F4F5] hover:text-[#F4F4F5] cursor-pointer"
                            >
                              <PlusCircle className="w-4 h-4 fill-[#F4F4F5] text-white" />
                            </button>
                          </>
                        )}
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={handleAddDateRow}
                      className="inline-flex items-center gap-1 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-[10px] font-semibold px-2.5 py-1 rounded-xs cursor-pointer"
                    >
                      <Plus className="w-3 h-3 stroke-[3]" />
                      <span>DATA</span>
                    </button>
                  </div>
                </div>

                {/* Notas para Talentos */}
                <div className="grid grid-cols-12 items-start gap-3">
                  <label className="col-span-3 text-right text-[#A1A1AA] pt-1.5">
                    Notas para Talentos
                  </label>
                  <div className="col-span-9">
                    <RichTextField
                      value={notesForTalents}
                      onChange={setNotesForTalents}
                      rows={5}
                      compactToolbar={true}
                    />
                  </div>
                </div>

                {/* Notas Internas */}
                <div className="grid grid-cols-12 items-start gap-3 pt-2">
                  <label className="col-span-3 text-right text-[#A1A1AA] pt-1.5">
                    Notas Internas
                  </label>
                  <div className="col-span-9">
                    <RichTextField
                      value={internalNotes}
                      onChange={setInternalNotes}
                      rows={5}
                      compactToolbar={true}
                    />
                  </div>
                </div>

                {/* Arquivos Anexados */}
                <div className="grid grid-cols-12 items-center gap-3 pt-6">
                  <label className="col-span-3 text-right text-[#A1A1AA]">
                    Arquivos Anexados
                  </label>
                  <div className="col-span-9 flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) setAttachedFileName(file.name);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 text-[10px] text-[#F4F4F5] hover:underline uppercase cursor-pointer"
                    >
                      <Folder className="w-3.5 h-3.5 fill-[#F4F4F5] text-[#F4F4F5]" />
                      <span>PESQUISAR</span>
                    </button>
                    {attachedFileName && (
                      <span className="text-[10px] text-[#A1A1AA]">
                        {attachedFileName}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Linha Inferior: Talento * */}
            <div className="grid grid-cols-1 lg:grid-cols-12 items-start gap-3 pt-2">
              <label className="lg:col-span-1 lg:text-right text-[#A1A1AA] pt-2">
                Talento <span className="text-red-500">*</span>
              </label>
              <div className="lg:col-span-11 space-y-2.5 pl-0 lg:pl-7">
                <input
                  type="text"
                  list="trabalho-talents-list"
                  value={talent}
                  onChange={(e) => setTalent(e.target.value)}
                  placeholder="Pesquisar Talento..."
                  className="w-full h-8 px-2.5 bg-[#09090B] border border-[#27272A] rounded-xs text-white placeholder:text-[#A1A1AA] text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                />
                <datalist id="trabalho-talents-list">
                  {talentOptions.map((t) => (
                    <option key={t.id} value={t.name} />
                  ))}
                </datalist>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 text-[10px] text-[#F4F4F5] hover:underline uppercase cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5 text-[#F4F4F5]" />
                    <span>ADICIONAR A PARTIR DE PACOTES</span>
                  </button>

                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-[#A1A1AA]">
                    <input
                      type="checkbox"
                      checked={checkSchedule}
                      onChange={(e) => setCheckSchedule(e.target.checked)}
                      className="w-3.5 h-3.5 rounded-xs border-[#27272A] text-[#F4F4F5]"
                    />
                    <span>Conferir Agenda dos Participantes</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Rodapé com 3 Botões: CANCELAR, SALVAR E FECHAR (laranja) e SALVAR (azul) */}
          <div className="px-6 py-4 border-t border-[#27272A] flex items-center justify-end gap-3 bg-[#141417]">
            <button
              type="button"
              onClick={onClose}
              className="text-[11px] text-[#F4F4F5] hover:underline uppercase font-medium px-2 py-1.5 cursor-pointer"
            >
              CANCELAR
            </button>
            <button
              type="button"
              onClick={(e) => handleSubmit(e, true)}
              className="bg-[#f38315] hover:bg-[#d9710c] text-white text-[11px] font-semibold uppercase px-4 py-2 rounded-xs transition-colors cursor-pointer"
            >
              SALVAR E FECHAR
            </button>
            <button
              type="submit"
              className="bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-[11px] font-semibold uppercase px-6 py-2 rounded-xs transition-colors cursor-pointer"
            >
              SALVAR
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

