import React, { useEffect, useState } from 'react';
import { Check, Link2, RotateCcw } from 'lucide-react';
import { DEFAULT_ENVIOS_SETTINGS } from '../../services/enviosSettingsService';

const EXPIRATION_OPTIONS = [
  { hours: 24, label: '24 horas' },
  { hours: 48, label: '48 horas' },
  { hours: 168, label: '7 dias' },
];

const MAX_USES_OPTIONS = [1, 5, 10, 20, 50];

export default function EnviosLinksConfig({
  config,
  saving = false,
  onSave,
  onReset,
}) {
  const defaults = DEFAULT_ENVIOS_SETTINGS.links;
  const [defaultInviteExpirationHours, setDefaultInviteExpirationHours] =
    useState(
      Number(
        config?.defaultInviteExpirationHours ??
          defaults.defaultInviteExpirationHours
      )
    );
  const [defaultInviteMaxUses, setDefaultInviteMaxUses] = useState(
    Number(config?.defaultInviteMaxUses ?? defaults.defaultInviteMaxUses)
  );
  const [defaultPackageExpectsReply, setDefaultPackageExpectsReply] = useState(
    Boolean(
      config?.defaultPackageExpectsReply ?? defaults.defaultPackageExpectsReply
    )
  );
  const [includeReplyNoticeByDefault, setIncludeReplyNoticeByDefault] =
    useState(
      Boolean(
        config?.includeReplyNoticeByDefault ??
          defaults.includeReplyNoticeByDefault
      )
    );
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    setDefaultInviteExpirationHours(
      Number(
        config?.defaultInviteExpirationHours ??
          defaults.defaultInviteExpirationHours
      )
    );
    setDefaultInviteMaxUses(
      Number(config?.defaultInviteMaxUses ?? defaults.defaultInviteMaxUses)
    );
    setDefaultPackageExpectsReply(
      Boolean(
        config?.defaultPackageExpectsReply ??
          defaults.defaultPackageExpectsReply
      )
    );
    setIncludeReplyNoticeByDefault(
      Boolean(
        config?.includeReplyNoticeByDefault ??
          defaults.includeReplyNoticeByDefault
      )
    );
  }, [config, defaults]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (typeof onSave !== 'function') return;
    await onSave({
      defaultInviteExpirationHours,
      defaultInviteMaxUses,
      defaultPackageExpectsReply,
      includeReplyNoticeByDefault,
    });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
            <Link2 className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Links e Validade
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Regras padrão de expiração, limite de usos e retorno para links gerados em Envios.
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

      {/* Validade padrão do convite */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-2.5">
        <h3 className="text-xs font-semibold text-[#F4F4F5]">
          Validade padrão de links de convite
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {EXPIRATION_OPTIONS.map((opt) => (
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

      {/* Limite de usos padrão */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-2.5">
        <h3 className="text-xs font-semibold text-[#F4F4F5]">
          Quantidade padrão de usos por link de convite
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {MAX_USES_OPTIONS.map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => setDefaultInviteMaxUses(count)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer tabular-nums ${
                defaultInviteMaxUses === count
                  ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA] font-semibold'
                  : 'bg-[#141417] text-[#A1A1AA] border-[#27272A] hover:text-[#F4F4F5]'
              }`}
            >
              {count === 1 ? '1 uso (Único)' : `${count} usos`}
            </button>
          ))}
        </div>
      </div>

      {/* Regras de retorno */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-3">
        <h3 className="text-xs font-semibold text-[#F4F4F5]">
          Comportamento padrão ao compor envios
        </h3>
        <label className="flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={defaultPackageExpectsReply}
            onChange={(e) => setDefaultPackageExpectsReply(e.target.checked)}
            className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
          />
          <span>Marcar &quot;Aguardar retorno&quot; por padrão em novos envios</span>
        </label>

        <label className="flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeReplyNoticeByDefault}
            onChange={(e) => setIncludeReplyNoticeByDefault(e.target.checked)}
            className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
          />
          <span>
            Incluir aviso de Reply-To automaticamente no corpo do e-mail
          </span>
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
