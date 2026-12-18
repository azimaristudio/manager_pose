import React, { useEffect, useMemo, useState } from 'react';
import { X, Clock } from 'lucide-react';
import RichTextField from './RichTextField';
import {
  getActiveTalentOptions,
  resolveDefaultDateKey,
  resolveTalentIdByName,
} from './talentOptionUtils';

export default function AddForaModal({
  isOpen,
  onClose,
  onSave,
  defaultDate = '',
  talents = [],
}) {
  const [startDate, setStartDate] = useState(() =>
    resolveDefaultDateKey(defaultDate)
  );
  const [startTime, setStartTime] = useState('');
  const [endDate, setEndDate] = useState(() =>
    resolveDefaultDateKey(defaultDate)
  );
  const [endTime, setEndTime] = useState('');
  const [notes, setNotes] = useState('');
  const [talent, setTalent] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');

  const talentOptions = useMemo(() => getActiveTalentOptions(talents), [talents]);

  useEffect(() => {
    if (!isOpen) return;
    const initialDate = resolveDefaultDateKey(defaultDate);
    setStartDate(initialDate);
    setEndDate(initialDate);
    setStartTime('');
    setEndTime('');
    setNotes('');
    setTalent('');
    setCountry('');
    setCity('');
  }, [isOpen, defaultDate]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (onSave) {
      onSave({
        type: 'Fora',
        color: 'bg-[#f38252]',
        title: talent ? `Fora - ${talent}` : 'Fora',
        date: startDate,
        startDate,
        startTime,
        endDate,
        endTime,
        notes,
        talent,
        talentId: resolveTalentIdByName(talents, talent),
        country,
        city,
      });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center overflow-y-auto py-8 px-4"
      onClick={onClose}
    >
      <div
        className="bg-[#141417] w-full max-w-[560px] rounded-xs shadow-2xl border border-[#27272A] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#27272A]">
          <h2 className="text-[17px] text-white font-bold tracking-tight">
            Fora <span className="font-normal text-[#A1A1AA]">/ Novo</span>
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

        {/* Corpo do Modal (Imagem 39) */}
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-6 space-y-3.5 text-[12px] text-[#A1A1AA]">
            {/* Linha De* e Até* */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
              <label className="sm:col-span-2 text-[#A1A1AA] font-normal">
                De<span className="text-red-500">*</span>
              </label>
              <div className="sm:col-span-10 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-24 h-8 px-2 border border-[#27272A] rounded-xs text-center font-semibold text-white focus:outline-none focus:border-[#FAFAFA]/45"
                />
                <Clock className="w-4 h-4 text-[#F4F4F5] shrink-0" />
                <input
                  type="text"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  placeholder="__:__"
                  className="w-12 h-8 px-1.5 border border-[#27272A] rounded-xs text-center text-white placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FAFAFA]/45"
                />

                <span className="ml-3 mr-1 text-[#A1A1AA]">
                  Até<span className="text-red-500">*</span>
                </span>
                <input
                  type="text"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-24 h-8 px-2 border border-[#27272A] rounded-xs text-center font-semibold text-white focus:outline-none focus:border-[#FAFAFA]/45"
                />
                <Clock className="w-4 h-4 text-[#F4F4F5] shrink-0" />
                <input
                  type="text"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  placeholder="__:__"
                  className="w-12 h-8 px-1.5 border border-[#27272A] rounded-xs text-center text-white placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FAFAFA]/45"
                />
              </div>
            </div>

            {/* Notas (Rich Text) */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-2">
              <label className="sm:col-span-2 text-[#A1A1AA] font-normal pt-1.5">
                Notas
              </label>
              <div className="sm:col-span-10">
                <RichTextField value={notes} onChange={setNotes} rows={6} />
              </div>
            </div>

            {/* Talento* */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
              <label className="sm:col-span-2 text-[#A1A1AA] font-normal">
                Talento<span className="text-red-500">*</span>
              </label>
              <div className="sm:col-span-10">
                <input
                  type="text"
                  list="fora-talents-list"
                  value={talent}
                  onChange={(e) => setTalent(e.target.value)}
                  placeholder="Pesquisar Talento..."
                  className="w-full h-8 px-2.5 bg-[#09090B] border border-[#27272A] rounded-xs text-white placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FAFAFA]/45"
                />
                <datalist id="fora-talents-list">
                  {talentOptions.map((t) => (
                    <option key={t.id} value={t.name} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* País */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
              <label className="sm:col-span-2 text-[#A1A1AA] font-normal">
                País
              </label>
              <div className="sm:col-span-10">
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Pesquisa..."
                  className="w-56 h-8 px-2.5 border border-[#27272A] rounded-xs text-white placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FAFAFA]/45"
                />
              </div>
            </div>

            {/* Cidade */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
              <label className="sm:col-span-2 text-[#A1A1AA] font-normal">
                Cidade
              </label>
              <div className="sm:col-span-10">
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Pesquisa..."
                  className="w-56 h-8 px-2.5 border border-[#27272A] rounded-xs bg-[#141417] text-white placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FAFAFA]/45"
                />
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

