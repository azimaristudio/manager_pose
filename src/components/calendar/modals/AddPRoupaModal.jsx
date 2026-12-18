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
    { date: resolveDefaultDateKey(defaultDate), startTime: '08:00', endTime: '' },
  ]);
  const [notes, setNotes] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [attachedFileName, setAttachedFileName] = useState('');
  const [talent, setTalent] = useState('');

  const fileInputRef = useRef(null);
  const talentOptions = useMemo(() => getActiveTalentOptions(talents), [talents]);

  useEffect(() => {
    if (!isOpen) return;
    const initialDate = resolveDefaultDateKey(defaultDate);
    setDepartment('Todos departamentos');
    setFittingName('');
    setCasting('');
    setProjectName('');
    setClient('');
    setAddress('');
    setDates([{ date: initialDate, startTime: '08:00', endTime: '' }]);
    setNotes('');
    setInternalNotes('');
    setAttachedFileName('');
    setTalent('');
  }, [isOpen, defaultDate]);

  if (!isOpen) return null;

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
      { date: resolveDefaultDateKey(defaultDate), startTime: '08:00', endTime: '' },
    ]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (onSave) {
      onSave({
        type: 'P. Roupa',
        color: 'bg-[#3ab565]',
        title: fittingName ? `P. Roupa - ${fittingName}` : 'P. Roupa',
        date: dates[0]?.date || resolveDefaultDateKey(defaultDate),
        department,
        fittingName,
        casting,
        projectName,
        client,
        address,
        dates,
        notes,
        internalNotes,
        attachedFileName,
        talent,
        talentId: resolveTalentIdByName(talents, talent),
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
        className="bg-[#141417] w-full max-w-[760px] rounded-xs shadow-2xl border border-[#27272A] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#27272A]">
          <h2 className="text-[17px] text-white font-bold tracking-tight">
            P. Roupa <span className="font-normal text-[#A1A1AA]">/ Novo</span>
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

        {/* Corpo do Modal (Imagem 42) */}
        <form onSubmit={handleSubmit}>
          <div className="px-6 sm:px-10 py-6 max-h-[78vh] overflow-y-auto space-y-3.5 text-[11px] text-[#A1A1AA]">
            {/* Departamento */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
              <label className="sm:col-span-3 sm:text-right text-[#A1A1AA]">
                Departamento
              </label>
              <div className="sm:col-span-9">
                <div className="relative w-full sm:w-96">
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
            </div>

            {/* Nome da P. Roupa * */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
              <label className="sm:col-span-3 sm:text-right text-[#A1A1AA]">
                Nome da P. Roupa <span className="text-red-500">*</span>
              </label>
              <div className="sm:col-span-9">
                <input
                  type="text"
                  value={fittingName}
                  onChange={(e) => setFittingName(e.target.value)}
                  className="w-full sm:w-96 h-8 px-2.5 border border-[#27272A] rounded-xs text-white text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                />
              </div>
            </div>

            {/* Casting */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
              <label className="sm:col-span-3 sm:text-right text-[#A1A1AA]">
                Casting
              </label>
              <div className="sm:col-span-9">
                <input
                  type="text"
                  value={casting}
                  onChange={(e) => setCasting(e.target.value)}
                  placeholder="Buscar castings existentes"
                  className="w-full sm:w-96 h-8 px-2.5 border border-[#27272A] rounded-xs text-white placeholder:text-[#A1A1AA] text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                />
              </div>
            </div>

            {/* Nome do Projeto * */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
              <label className="sm:col-span-3 sm:text-right text-[#A1A1AA]">
                Nome do Projeto <span className="text-red-500">*</span>
              </label>
              <div className="sm:col-span-9">
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="Pesquisar um projeto ou declarar um novo"
                  className="w-full sm:w-96 h-8 px-2.5 border border-[#27272A] rounded-xs text-white placeholder:text-[#A1A1AA] text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                />
              </div>
            </div>

            {/* Cliente * */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
              <label className="sm:col-span-3 sm:text-right text-[#A1A1AA]">
                Cliente <span className="text-red-500">*</span>
              </label>
              <div className="sm:col-span-9 flex items-center gap-2">
                <input
                  type="text"
                  value={client}
                  onChange={(e) => setClient(e.target.value)}
                  className="w-full sm:w-88 h-8 px-2.5 border border-[#27272A] rounded-xs text-white text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                />
                <button
                  type="button"
                  className="text-[#F4F4F5] hover:text-[#F4F4F5] cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 fill-[#F4F4F5] text-white" />
                </button>
              </div>
            </div>

            {/* Endereço * */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-3">
              <label className="sm:col-span-3 sm:text-right text-[#A1A1AA] pt-1.5">
                Endereço <span className="text-red-500">*</span>
              </label>
              <div className="sm:col-span-9">
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full sm:w-96 p-2 border border-[#27272A] rounded-xs text-white text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                />
              </div>
            </div>

            {/* Data da P. Roupa * */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-3">
              <label className="sm:col-span-3 sm:text-right text-[#A1A1AA] pt-1.5">
                Data da P. Roupa <span className="text-red-500">*</span>
              </label>
              <div className="sm:col-span-9 space-y-2">
                {dates.map((row, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center gap-2"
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
                    <Clock className="w-4 h-4 text-[#F4F4F5] ml-4 shrink-0" />
                    <input
                      type="text"
                      value={row.startTime}
                      onChange={(e) =>
                        handleDateChange(idx, 'startTime', e.target.value)
                      }
                      placeholder="__:__"
                      className="w-12 h-8 px-1.5 border border-[#27272A] rounded-xs text-center font-semibold text-xs text-white focus:outline-none focus:border-[#FAFAFA]/45"
                    />
                    <span className="text-[#A1A1AA]">-</span>
                    <input
                      type="text"
                      value={row.endTime}
                      onChange={(e) =>
                        handleDateChange(idx, 'endTime', e.target.value)
                      }
                      placeholder="__:__"
                      className="w-12 h-8 px-1.5 border border-[#27272A] rounded-xs text-center text-xs text-white placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FAFAFA]/45"
                    />
                    <button
                      type="button"
                      onClick={handleAddDateRow}
                      className="text-[#F4F4F5] hover:text-[#F4F4F5] cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4 fill-[#F4F4F5] text-white" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={handleAddDateRow}
                  className="inline-flex items-center gap-1 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-[10px] font-semibold px-2.5 py-1.5 rounded-xs cursor-pointer"
                >
                  <Plus className="w-3 h-3 stroke-[3]" />
                  <span>DATA</span>
                </button>
              </div>
            </div>

            {/* Notas */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-3">
              <label className="sm:col-span-3 sm:text-right text-[#A1A1AA] pt-1.5">
                Notas
              </label>
              <div className="sm:col-span-9 sm:max-w-96">
                <RichTextField value={notes} onChange={setNotes} rows={6} />
              </div>
            </div>

            {/* Notas Internas */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-3 pt-2">
              <label className="sm:col-span-3 sm:text-right text-[#A1A1AA] pt-1.5">
                Notas Internas
              </label>
              <div className="sm:col-span-9 sm:max-w-96">
                <RichTextField
                  value={internalNotes}
                  onChange={setInternalNotes}
                  rows={6}
                />
              </div>
            </div>

            {/* Arquivos Anexados */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3 pt-3">
              <label className="sm:col-span-3 sm:text-right text-[#A1A1AA]">
                Arquivos Anexados
              </label>
              <div className="sm:col-span-9 flex items-center gap-2">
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

            {/* Talento * */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-3 pt-1">
              <label className="sm:col-span-3 sm:text-right text-[#A1A1AA] pt-2">
                Talento <span className="text-red-500">*</span>
              </label>
              <div className="sm:col-span-9 space-y-2.5">
                <input
                  type="text"
                  list="proupa-talents-list"
                  value={talent}
                  onChange={(e) => setTalent(e.target.value)}
                  placeholder="Pesquisar Talento..."
                  className="w-full sm:w-96 h-8 px-2.5 bg-[#09090B] border border-[#27272A] rounded-xs text-white placeholder:text-[#A1A1AA] text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                />
                <datalist id="proupa-talents-list">
                  {talentOptions.map((t) => (
                    <option key={t.id} value={t.name} />
                  ))}
                </datalist>
                <div>
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 text-[10px] text-[#F4F4F5] hover:underline uppercase cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5 text-[#F4F4F5]" />
                    <span>ADICIONAR A PARTIR DE PACOTES</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Rodapé */}
          <div className="px-6 py-4 border-t border-[#27272A] flex items-center justify-end gap-4 bg-[#141417]">
            <button
              type="button"
              onClick={onClose}
              className="text-[11px] text-[#F4F4F5] hover:underline uppercase font-medium px-2 py-1.5 cursor-pointer"
            >
              CANCELAR
            </button>
            <button
              type="submit"
              className="bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-[11px] font-semibold uppercase px-4 py-2 rounded-xs transition-colors cursor-pointer"
            >
              SALVAR
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

