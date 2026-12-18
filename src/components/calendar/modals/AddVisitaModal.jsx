import React, { useEffect, useMemo, useState } from 'react';
import { X, Calendar, Clock, PlusCircle, Plus } from 'lucide-react';
import RichTextField from './RichTextField';
import {
  getActiveTalentOptions,
  resolveDefaultDateKey,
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
    { date: resolveDefaultDateKey(defaultDate), startTime: '08:00', endTime: '' },
  ]);
  const [notes, setNotes] = useState('');
  const [talent, setTalent] = useState('');

  const talentOptions = useMemo(() => getActiveTalentOptions(talents), [talents]);

  useEffect(() => {
    if (!isOpen) return;
    const initialDate = resolveDefaultDateKey(defaultDate);
    setTitle('');
    setClient('');
    setAddress('');
    setDates([{ date: initialDate, startTime: '08:00', endTime: '' }]);
    setNotes('');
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
        type: 'Visita',
        color: 'bg-[#107c10]',
        title: title || client ? `Visita - ${title || client}` : 'Visita',
        date: dates[0]?.date || resolveDefaultDateKey(defaultDate),
        visitTitle: title,
        client,
        address,
        dates,
        notes,
        talent,
        talentId: resolveTalentIdByName(talents, talent),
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
        className="bg-[#141417] w-full max-w-[540px] rounded-xs shadow-2xl border border-[#27272A] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#27272A]">
          <h2 className="text-[17px] text-white font-bold tracking-tight">
            Visita <span className="font-normal text-[#A1A1AA]">/ Novo</span>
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

        {/* Corpo do Modal (Imagem 44) */}
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-6 space-y-3.5 text-[11px] text-[#A1A1AA]">
            {/* Título */}
            <div className="grid grid-cols-12 items-center gap-3">
              <label className="col-span-2 text-right text-[#A1A1AA]">
                Título
              </label>
              <div className="col-span-10">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-8 px-2.5 border border-[#27272A] rounded-xs text-white text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                />
              </div>
            </div>

            {/* Cliente* */}
            <div className="grid grid-cols-12 items-center gap-3">
              <label className="col-span-2 text-right text-[#A1A1AA]">
                Cliente<span className="text-red-500">*</span>
              </label>
              <div className="col-span-10">
                <input
                  type="text"
                  value={client}
                  onChange={(e) => setClient(e.target.value)}
                  className="w-full h-8 px-2.5 border border-[#27272A] rounded-xs text-white text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                />
              </div>
            </div>

            {/* Endereço * */}
            <div className="grid grid-cols-12 items-start gap-3">
              <label className="col-span-2 text-right text-[#A1A1AA] pt-1">
                Endereço <span className="text-red-500">*</span>
              </label>
              <div className="col-span-10">
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full p-2 border border-[#27272A] rounded-xs text-white text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                />
              </div>
            </div>

            {/* Data * */}
            <div className="grid grid-cols-12 items-start gap-3">
              <label className="col-span-2 text-right text-[#A1A1AA] pt-1.5">
                Data <span className="text-red-500">*</span>
              </label>
              <div className="col-span-10 space-y-2">
                {dates.map((row, idx) => (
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
                    <Clock className="w-4 h-4 text-[#F4F4F5] ml-4 shrink-0" />
                    <input
                      type="text"
                      value={row.startTime}
                      onChange={(e) =>
                        handleDateChange(idx, 'startTime', e.target.value)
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
            <div className="grid grid-cols-12 items-start gap-3">
              <label className="col-span-2 text-right text-[#A1A1AA] pt-1.5">
                Notas
              </label>
              <div className="col-span-10">
                <RichTextField
                  value={notes}
                  onChange={setNotes}
                  rows={6}
                  compactToolbar={true}
                />
              </div>
            </div>

            {/* Talento */}
            <div className="grid grid-cols-12 items-center gap-3 pt-2">
              <label className="col-span-2 text-right text-[#A1A1AA]">
                Talento
              </label>
              <div className="col-span-10">
                <input
                  type="text"
                  list="visita-talents-list"
                  value={talent}
                  onChange={(e) => setTalent(e.target.value)}
                  placeholder="Pesquisar Talento..."
                  className="w-full h-8 px-2.5 bg-[#09090B] border border-[#27272A] rounded-xs text-white placeholder:text-[#A1A1AA] text-xs focus:outline-none focus:border-[#FAFAFA]/45"
                />
                <datalist id="visita-talents-list">
                  {talentOptions.map((t) => (
                    <option key={t.id} value={t.name} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          {/* Rodapé com botão SAVE (conforme Imagem 44) */}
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

