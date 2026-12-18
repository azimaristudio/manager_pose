import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import RichTextField from './RichTextField';
import {
  getActiveTalentOptions,
  resolveDefaultDateKey,
  resolveTalentIdByName,
} from './talentOptionUtils';

export default function AddFeriasModal({
  isOpen,
  onClose,
  onSave,
  defaultDate = '',
  talents = [],
}) {
  const [startDate, setStartDate] = useState(() =>
    resolveDefaultDateKey(defaultDate)
  );
  const [endDate, setEndDate] = useState(() =>
    resolveDefaultDateKey(defaultDate)
  );
  const [notes, setNotes] = useState('');
  const [talent, setTalent] = useState('');

  const talentOptions = useMemo(() => getActiveTalentOptions(talents), [talents]);

  useEffect(() => {
    if (!isOpen) return;
    const initialDate = resolveDefaultDateKey(defaultDate);
    setStartDate(initialDate);
    setEndDate(initialDate);
    setNotes('');
    setTalent('');
  }, [isOpen, defaultDate]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (onSave) {
      onSave({
        type: 'Férias',
        color: 'bg-[#7699d4]',
        title: talent ? `Férias - ${talent}` : 'Férias',
        date: startDate,
        startDate,
        endDate,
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
        className="bg-[#141417] w-full max-w-[600px] rounded-xs shadow-2xl border border-[#27272A] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#27272A]">
          <h2 className="text-[17px] text-white font-bold tracking-tight">
            Férias <span className="font-normal text-[#A1A1AA]">/ Novo</span>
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

        {/* Corpo do Modal (Imagem 40) */}
        <form onSubmit={handleSubmit}>
          <div className="px-6 sm:px-10 py-6 space-y-4 text-[12px] text-[#A1A1AA]">
            {/* Linha De * e Até * */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
              <label className="sm:col-span-3 sm:text-right text-[#A1A1AA] font-normal">
                De <span className="text-red-500">*</span>
              </label>
              <div className="sm:col-span-9 flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-28 h-8 px-2.5 border border-[#27272A] rounded-xs text-center font-semibold text-white focus:outline-none focus:border-[#FAFAFA]/45"
                />
                <span className="ml-2 text-[#A1A1AA]">
                  Até <span className="text-red-500">*</span>
                </span>
                <input
                  type="text"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-28 h-8 px-2.5 border border-[#27272A] rounded-xs text-center font-semibold text-white focus:outline-none focus:border-[#FAFAFA]/45"
                />
              </div>
            </div>

            {/* Notas (Rich Text) */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-3">
              <label className="sm:col-span-3 sm:text-right text-[#A1A1AA] font-normal pt-1.5">
                Notas
              </label>
              <div className="sm:col-span-9">
                <RichTextField value={notes} onChange={setNotes} rows={6} />
              </div>
            </div>

            {/* Talento * */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3 pt-2">
              <label className="sm:col-span-3 sm:text-right text-[#A1A1AA] font-normal">
                Talento <span className="text-red-500">*</span>
              </label>
              <div className="sm:col-span-9">
                <input
                  type="text"
                  list="ferias-talents-list"
                  value={talent}
                  onChange={(e) => setTalent(e.target.value)}
                  placeholder="Pesquisar Talento..."
                  className="w-full h-8 px-2.5 bg-[#09090B] border border-[#27272A] rounded-xs text-white placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FAFAFA]/45"
                />
                <datalist id="ferias-talents-list">
                  {talentOptions.map((t) => (
                    <option key={t.id} value={t.name} />
                  ))}
                </datalist>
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

