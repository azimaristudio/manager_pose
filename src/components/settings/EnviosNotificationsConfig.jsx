import React, { useEffect, useState } from 'react';
import { Bell, Check, RotateCcw } from 'lucide-react';
import { DEFAULT_ENVIOS_SETTINGS } from '../../services/enviosSettingsService';

export default function EnviosNotificationsConfig({
  config,
  saving = false,
  onSave,
  onReset,
}) {
  const defaults = DEFAULT_ENVIOS_SETTINGS.notifications;
  const [notifyNewSubmissions, setNotifyNewSubmissions] = useState(
    Boolean(config?.notifyNewSubmissions ?? defaults.notifyNewSubmissions)
  );
  const [notifyPolaUpdates, setNotifyPolaUpdates] = useState(
    Boolean(config?.notifyPolaUpdates ?? defaults.notifyPolaUpdates)
  );
  const [notifyPackageViews, setNotifyPackageViews] = useState(
    Boolean(config?.notifyPackageViews ?? defaults.notifyPackageViews)
  );
  const [notifyPackageReviews, setNotifyPackageReviews] = useState(
    Boolean(config?.notifyPackageReviews ?? defaults.notifyPackageReviews)
  );
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    setNotifyNewSubmissions(
      Boolean(config?.notifyNewSubmissions ?? defaults.notifyNewSubmissions)
    );
    setNotifyPolaUpdates(
      Boolean(config?.notifyPolaUpdates ?? defaults.notifyPolaUpdates)
    );
    setNotifyPackageViews(
      Boolean(config?.notifyPackageViews ?? defaults.notifyPackageViews)
    );
    setNotifyPackageReviews(
      Boolean(config?.notifyPackageReviews ?? defaults.notifyPackageReviews)
    );
  }, [config, defaults]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (typeof onSave !== 'function') return;
    await onSave({
      notifyNewSubmissions,
      notifyPolaUpdates,
      notifyPackageViews,
      notifyPackageReviews,
    });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Notificações
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Escolha quais eventos de Envios geram alertas para a equipe da agência.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onReset?.()}
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-50"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Restaurar padrões</span>
        </button>
      </div>

      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-3">
        <h3 className="text-xs font-semibold text-[#F4F4F5]">
          Alertas de Envios e Retornos
        </h3>

        <label className="flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={notifyNewSubmissions}
            onChange={(e) => setNotifyNewSubmissions(e.target.checked)}
            className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
          />
          <span>Novos cadastros recebidos via convite da Ficha Online</span>
        </label>

        <label className="flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={notifyPolaUpdates}
            onChange={(e) => setNotifyPolaUpdates(e.target.checked)}
            className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
          />
          <span>Envios de atualização semanal de Polas e Medidas</span>
        </label>

        <label className="flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={notifyPackageViews}
            onChange={(e) => setNotifyPackageViews(e.target.checked)}
            className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
          />
          <span>Visualizações de pacotes de casting por clientes</span>
        </label>

        <label className="flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={notifyPackageReviews}
            onChange={(e) => setNotifyPackageReviews(e.target.checked)}
            className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
          />
          <span>Avaliações e seleções de talentos enviadas por clientes</span>
        </label>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={saving}
          className="px-4 h-9 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Salvando...' : 'Salvar configurações'}
        </button>

        {savedFeedback && (
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
            <Check className="w-3.5 h-3.5" />
            Configurações salvas!
          </span>
        )}
      </div>
    </form>
  );
}
