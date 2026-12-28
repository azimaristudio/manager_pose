import React, { useEffect, useState } from 'react';
import { Check, FileText, RotateCcw } from 'lucide-react';
import { useTalentSettings } from '../../context/TalentSettingsContext';

export default function OnlineFormConfig() {
  const { onlineFormConfig, savingSection, updateSection, resetSection } =
    useTalentSettings();

  const [notifyNewOrder, setNotifyNewOrder] = useState(
    Boolean(onlineFormConfig?.notifyNewOrder ?? true)
  );
  const [notifyUpdateOrder, setNotifyUpdateOrder] = useState(
    Boolean(onlineFormConfig?.notifyUpdateOrder ?? true)
  );
  const [defaultInviteExpirationHours, setDefaultInviteExpirationHours] =
    useState(Number(onlineFormConfig?.defaultInviteExpirationHours || 48));
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    setNotifyNewOrder(Boolean(onlineFormConfig?.notifyNewOrder ?? true));
    setNotifyUpdateOrder(Boolean(onlineFormConfig?.notifyUpdateOrder ?? true));
    setDefaultInviteExpirationHours(
      Number(onlineFormConfig?.defaultInviteExpirationHours || 48)
    );
  }, [onlineFormConfig]);

  const handleSave = async () => {
    await updateSection('ficha-online', {
      notifyNewOrder,
      notifyUpdateOrder,
      defaultInviteExpirationHours,
    });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
  };

  return (
    <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Ficha online
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Preferências de notificação e validade padrão dos links de convite.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => resetSection('ficha-online')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Restaurar padrões</span>
        </button>
      </div>

      {/* Bloco 1: Novo cadastro */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-2.5">
        <h3 className="text-xs font-semibold text-[#F4F4F5]">
          Novo cadastro via Ficha Online
        </h3>
        <label className="inline-flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={notifyNewOrder}
            onChange={(e) => setNotifyNewOrder(e.target.checked)}
            className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
          />
          <span>
            Notificar os bookers quando um novo talento enviar a ficha de cadastro
          </span>
        </label>
      </div>

      {/* Bloco 2: Atualização de Polas e Medidas */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-2.5">
        <h3 className="text-xs font-semibold text-[#F4F4F5]">
          Atualização de Polas e Medidas
        </h3>
        <label className="inline-flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={notifyUpdateOrder}
            onChange={(e) => setNotifyUpdateOrder(e.target.checked)}
            className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
          />
          <span>
            Notificar os bookers quando um talento enviar atualização semanal de polas e medidas
          </span>
        </label>
      </div>

      {/* Bloco 3: Validade padrão do convite */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-2.5">
        <h3 className="text-xs font-semibold text-[#F4F4F5]">
          Validade padrão do link de convite
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {[
            { hours: 24, label: '24 horas' },
            { hours: 48, label: '48 horas' },
            { hours: 168, label: '7 dias' },
          ].map((opt) => (
            <button
              key={opt.hours}
              type="button"
              onClick={() => setDefaultInviteExpirationHours(opt.hours)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                defaultInviteExpirationHours === opt.hours
                  ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold'
                  : 'bg-[#141417] text-[#A1A1AA] border-[#27272A] hover:text-[#F4F4F5]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Rodapé */}
      <div className="flex items-center gap-3 pt-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={savingSection === 'ficha-online'}
          className="px-4 h-9 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
        >
          {savingSection === 'ficha-online' ? 'Salvando...' : 'Salvar configurações'}
        </button>

        {savedFeedback && (
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
            <Check className="w-3.5 h-3.5" />
            Configurações salvas!
          </span>
        )}
      </div>
    </div>
  );
}
