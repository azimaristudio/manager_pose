import React, { useEffect, useState } from 'react';
import { Calendar, Check, RotateCcw } from 'lucide-react';
import { DEFAULT_CALENDAR_SETTINGS } from '../../services/calendarSettingsService';

const VIEW_OPTIONS = [
  { key: 'mes', label: 'Mês' },
  { key: 'semana', label: 'Semana' },
  { key: 'dia', label: 'Dia' },
];

const WEEK_START_OPTIONS = [
  { key: 'monday', label: 'Segunda-feira' },
  { key: 'sunday', label: 'Domingo' },
];

export default function CalendarViewConfig({
  config,
  saving = false,
  onSave,
  onReset,
}) {
  const defaults = DEFAULT_CALENDAR_SETTINGS.view;
  const [defaultView, setDefaultView] = useState(
    config?.defaultView || defaults.defaultView
  );
  const [weekStartsOn, setWeekStartsOn] = useState(
    config?.weekStartsOn || defaults.weekStartsOn
  );
  const [showWeekends, setShowWeekends] = useState(
    Boolean(config?.showWeekends ?? defaults.showWeekends)
  );
  const [showBirthdaysByDefault, setShowBirthdaysByDefault] = useState(
    Boolean(config?.showBirthdaysByDefault ?? defaults.showBirthdaysByDefault)
  );
  const [showFlightsByDefault, setShowFlightsByDefault] = useState(
    Boolean(config?.showFlightsByDefault ?? defaults.showFlightsByDefault)
  );
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    setDefaultView(config?.defaultView || defaults.defaultView);
    setWeekStartsOn(config?.weekStartsOn || defaults.weekStartsOn);
    setShowWeekends(Boolean(config?.showWeekends ?? defaults.showWeekends));
    setShowBirthdaysByDefault(
      Boolean(
        config?.showBirthdaysByDefault ?? defaults.showBirthdaysByDefault
      )
    );
    setShowFlightsByDefault(
      Boolean(config?.showFlightsByDefault ?? defaults.showFlightsByDefault)
    );
  }, [config, defaults]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (typeof onSave !== 'function') return;
    await onSave({
      defaultView,
      weekStartsOn,
      showWeekends,
      showBirthdaysByDefault,
      showFlightsByDefault,
    });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Visualização do Calendário
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Defina a grade padrão, início da semana e visibilidade inicial de eventos.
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

      {/* Vista padrão */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-2.5">
        <h3 className="text-xs font-semibold text-[#F4F4F5]">
          Vista carregada padrão do calendário
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {VIEW_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setDefaultView(opt.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                defaultView === opt.key
                  ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold'
                  : 'bg-[#141417] text-[#A1A1AA] border-[#27272A] hover:text-[#F4F4F5]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Início da semana */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-2.5">
        <h3 className="text-xs font-semibold text-[#F4F4F5]">
          Início da semana
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {WEEK_START_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setWeekStartsOn(opt.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                weekStartsOn === opt.key
                  ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold'
                  : 'bg-[#141417] text-[#A1A1AA] border-[#27272A] hover:text-[#F4F4F5]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Toggles de exibição */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-3">
        <h3 className="text-xs font-semibold text-[#F4F4F5]">
          Preferências de exibição
        </h3>

        <label className="flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showWeekends}
            onChange={(e) => setShowWeekends(e.target.checked)}
            className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
          />
          <span>Exibir fins de semana (Sábado e Domingo)</span>
        </label>

        <label className="flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showBirthdaysByDefault}
            onChange={(e) => setShowBirthdaysByDefault(e.target.checked)}
            className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
          />
          <span>Exibir Aniversários por padrão</span>
        </label>

        <label className="flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showFlightsByDefault}
            onChange={(e) => setShowFlightsByDefault(e.target.checked)}
            className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
          />
          <span>Exibir Voos por padrão</span>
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
            Visualização padrão salva!
          </span>
        )}
      </div>
    </form>
  );
}
