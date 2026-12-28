import React, { useEffect, useState } from 'react';
import { Check, RotateCcw, Send } from 'lucide-react';
import { DEFAULT_ENVIOS_SETTINGS } from '../../services/enviosSettingsService';

export default function OutgoingEmailsConfig({
  config,
  saving = false,
  onSave,
  onReset,
  fallbackEmail = '',
}) {
  const defaults = DEFAULT_ENVIOS_SETTINGS.sender;
  const [serverMode, setServerMode] = useState(
    config?.serverMode || defaults.serverMode
  );
  const [senderName, setSenderName] = useState(
    config?.senderName ?? defaults.senderName
  );
  const [replyToEmail, setReplyToEmail] = useState(
    config?.replyToEmail ?? defaults.replyToEmail
  );
  const [smtpHost, setSmtpHost] = useState(config?.smtpHost ?? defaults.smtpHost);
  const [smtpPort, setSmtpPort] = useState(config?.smtpPort ?? defaults.smtpPort);
  const [smtpUser, setSmtpUser] = useState(config?.smtpUser ?? defaults.smtpUser);
  const [smtpSecure, setSmtpSecure] = useState(
    Boolean(config?.smtpSecure ?? defaults.smtpSecure)
  );
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    setServerMode(config?.serverMode || defaults.serverMode);
    setSenderName(config?.senderName ?? defaults.senderName);
    setReplyToEmail(config?.replyToEmail ?? defaults.replyToEmail);
    setSmtpHost(config?.smtpHost ?? defaults.smtpHost);
    setSmtpPort(config?.smtpPort ?? defaults.smtpPort);
    setSmtpUser(config?.smtpUser ?? defaults.smtpUser);
    setSmtpSecure(Boolean(config?.smtpSecure ?? defaults.smtpSecure));
  }, [config, defaults]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (typeof onSave !== 'function') return;
    await onSave({
      serverMode,
      senderName: String(senderName || '').trim() || defaults.senderName,
      replyToEmail: String(replyToEmail || '').trim(),
      smtpHost: String(smtpHost || '').trim(),
      smtpPort: String(smtpPort || '').trim() || defaults.smtpPort,
      smtpUser: String(smtpUser || '').trim(),
      smtpSecure: Boolean(smtpSecure),
    });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
            <Send className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Remetente / Saída
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Defina o remetente padrão, Reply-To e servidor de saída para os disparos de Envios.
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

      {/* Modo de envio */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-3">
        <h3 className="text-xs font-semibold text-[#F4F4F5]">
          Servidor de saída
        </h3>
        <div className="space-y-2.5 text-xs text-[#A1A1AA]">
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="radio"
              name="outgoingServerMode"
              value="internal"
              checked={serverMode === 'internal'}
              onChange={() => setServerMode('internal')}
              className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
            />
            <span className="text-[#F4F4F5]">
              Envio padrão da agência (Gmail / cliente de e-mail do booker)
            </span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="radio"
              name="outgoingServerMode"
              value="smtp"
              checked={serverMode === 'smtp'}
              onChange={() => setServerMode('smtp')}
              className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
            />
            <span className="text-[#F4F4F5]">Servidor SMTP próprio</span>
          </label>
        </div>
      </div>

      {/* Identidade do remetente */}
      <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="envios-sender-name"
            className="block text-xs font-medium text-[#F4F4F5]"
          >
            Nome do remetente
          </label>
          <input
            id="envios-sender-name"
            type="text"
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
            placeholder="Évora Models"
            className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="envios-reply-to"
            className="block text-xs font-medium text-[#F4F4F5]"
          >
            E-mail de resposta (Reply-To)
          </label>
          <input
            id="envios-reply-to"
            type="email"
            value={replyToEmail}
            onChange={(e) => setReplyToEmail(e.target.value)}
            placeholder={fallbackEmail || 'booker@evoramodels.com'}
            className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
          />
          <p className="text-[11px] text-[#A1A1AA]">
            Se vazio, usa o e-mail da conta logada.
          </p>
        </div>
      </div>

      {/* Campos SMTP */}
      {serverMode === 'smtp' && (
        <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-4">
          <h3 className="text-xs font-semibold text-[#F4F4F5]">
            Credenciais SMTP
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label
                htmlFor="envios-smtp-host"
                className="block text-xs font-medium text-[#F4F4F5]"
              >
                Servidor SMTP (Host)
              </label>
              <input
                id="envios-smtp-host"
                type="text"
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                placeholder="smtp.seudominio.com.br"
                className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="envios-smtp-port"
                className="block text-xs font-medium text-[#F4F4F5]"
              >
                Porta
              </label>
              <input
                id="envios-smtp-port"
                type="text"
                inputMode="numeric"
                value={smtpPort}
                onChange={(e) =>
                  setSmtpPort(e.target.value.replace(/\D/g, '').slice(0, 5))
                }
                placeholder="587"
                className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="envios-smtp-user"
              className="block text-xs font-medium text-[#F4F4F5]"
            >
              Usuário SMTP
            </label>
            <input
              id="envios-smtp-user"
              type="text"
              value={smtpUser}
              onChange={(e) => setSmtpUser(e.target.value)}
              placeholder="contato@evoramodels.com"
              className="w-full h-9 px-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
            />
          </div>

          <label className="inline-flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={smtpSecure}
              onChange={(e) => setSmtpSecure(e.target.checked)}
              className="w-4 h-4 accent-[#FAFAFA] cursor-pointer"
            />
            <span>Usar conexão segura (TLS/SSL)</span>
          </label>
        </div>
      )}

      {/* Rodapé */}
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
