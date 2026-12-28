import React, { useEffect, useState } from 'react';
import { Bell, Check, Mail, MessageCircle, RotateCcw } from 'lucide-react';
import { DEFAULT_CALENDAR_SETTINGS } from '../../services/calendarSettingsService';

const LEAD_TIME_OPTIONS = [
  { key: 'same_day', label: 'No dia' },
  { key: '1d', label: '1 dia antes' },
  { key: '2h', label: '2 horas antes' },
];

const CATEGORY_TOGGLES = [
  { key: 'aniversarios', label: 'Aniversários' },
  { key: 'voos', label: 'Voos' },
  { key: 'castingsCallbacks', label: 'Castings / Callbacks' },
  { key: 'trabalhosEnsaios', label: 'Trabalhos / Ensaios' },
];

export default function CalendarNotificationsConfig({
  config,
  saving = false,
  onSave,
  onReset,
}) {
  const [activeChannel, setActiveChannel] = useState('email'); // 'email' | 'whatsapp'
  const [draft, setDraft] = useState(
    () => config || DEFAULT_CALENDAR_SETTINGS.notifications
  );
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    setDraft(config || DEFAULT_CALENDAR_SETTINGS.notifications);
  }, [config]);

  const channelData =
    draft?.[activeChannel] ||
    DEFAULT_CALENDAR_SETTINGS.notifications[activeChannel];

  const updateChannelField = (field, value) => {
    setDraft((prev) => ({
      ...prev,
      [activeChannel]: {
        ...(prev?.[activeChannel] || {}),
        [field]: value,
      },
    }));
  };

  const updateCategoryToggle = (catKey, checked) => {
    setDraft((prev) => ({
      ...prev,
      [activeChannel]: {
        ...(prev?.[activeChannel] || {}),
        categories: {
          ...(prev?.[activeChannel]?.categories || {}),
          [catKey]: checked,
        },
      },
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (typeof onSave !== 'function') return;
    await onSave(draft);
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
              Notificações do Calendário
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Configure lembretes automáticos por E-mail e WhatsApp para eventos da agenda.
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

      {/* Abas de Canal: Email e Whatsapp */}
      <div className="inline-flex items-center gap-1 p-1 bg-[#09090B] border border-[#27272A] rounded-xl">
        <button
          type="button"
          onClick={() => setActiveChannel('email')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
            activeChannel === 'email'
              ? 'bg-[#FAFAFA] text-[#09090B] font-semibold'
              : 'text-[#A1A1AA] hover:text-[#F4F4F5] font-medium'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Email</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveChannel('whatsapp')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
            activeChannel === 'whatsapp'
              ? 'bg-[#FAFAFA] text-[#09090B] font-semibold'
              : 'text-[#A1A1AA] hover:text-[#F4F4F5] font-medium'
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>Whatsapp</span>
        </button>
      </div>

      {/* Ativação do canal */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-2.5">
        <label className="inline-flex items-center gap-2.5 text-xs font-medium text-[#F4F4F5] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={Boolean(channelData.enabled)}
            onChange={(e) => updateChannelField('enabled', e.target.checked)}
            className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
          />
          <span>
            {activeChannel === 'email'
              ? 'Ativar lembretes por E-mail'
              : 'Ativar lembretes por WhatsApp'}
          </span>
        </label>
      </div>

      {/* Categorias monitoradas */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-3">
        <h3 className="text-xs font-semibold text-[#F4F4F5]">
          Categorias incluídas nos lembretes
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {CATEGORY_TOGGLES.map((cat) => (
            <label
              key={cat.key}
              className="inline-flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer select-none"
            >
              <input
                type="checkbox"
                checked={Boolean(channelData.categories?.[cat.key])}
                onChange={(e) =>
                  updateCategoryToggle(cat.key, e.target.checked)
                }
                className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
              />
              <span>{cat.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Antecedência padrão */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-2.5">
        <h3 className="text-xs font-semibold text-[#F4F4F5]">
          Antecedência padrão do lembrete
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {LEAD_TIME_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => updateChannelField('leadTime', opt.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                channelData.leadTime === opt.key
                  ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold'
                  : 'bg-[#141417] text-[#A1A1AA] border-[#27272A] hover:text-[#F4F4F5]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Template de mensagem */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-2">
        <label
          htmlFor={`cal-msg-template-${activeChannel}`}
          className="block text-xs font-semibold text-[#F4F4F5]"
        >
          Modelo de mensagem ({activeChannel === 'email' ? 'E-mail' : 'WhatsApp'})
        </label>
        <textarea
          id={`cal-msg-template-${activeChannel}`}
          rows={3}
          value={channelData.messageTemplate || ''}
          onChange={(e) =>
            updateChannelField('messageTemplate', e.target.value)
          }
          className="w-full p-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none resize-y"
        />
        <p className="text-[11px] text-[#A1A1AA]">
          Variáveis disponíveis: {'{evento}'}, {'{data}'}, {'{hora}'}, {'{talento}'}.
        </p>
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
