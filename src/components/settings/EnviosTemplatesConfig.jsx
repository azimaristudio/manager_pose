import React, { useEffect, useState } from 'react';
import { Check, FileText, RotateCcw } from 'lucide-react';
import { DEFAULT_ENVIOS_SETTINGS } from '../../services/enviosSettingsService';

export default function EnviosTemplatesConfig({
  config,
  saving = false,
  onSave,
  onReset,
}) {
  const defaults = DEFAULT_ENVIOS_SETTINGS.templates;
  const [packageIntro, setPackageIntro] = useState(
    config?.packageIntro ?? defaults.packageIntro
  );
  const [directMessageIntro, setDirectMessageIntro] = useState(
    config?.directMessageIntro ?? defaults.directMessageIntro
  );
  const [whatsappIntro, setWhatsappIntro] = useState(
    config?.whatsappIntro ?? defaults.whatsappIntro
  );
  const [signature, setSignature] = useState(
    config?.signature ?? defaults.signature
  );
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    setPackageIntro(config?.packageIntro ?? defaults.packageIntro);
    setDirectMessageIntro(
      config?.directMessageIntro ?? defaults.directMessageIntro
    );
    setWhatsappIntro(config?.whatsappIntro ?? defaults.whatsappIntro);
    setSignature(config?.signature ?? defaults.signature);
  }, [config, defaults]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (typeof onSave !== 'function') return;
    await onSave({
      packageIntro: String(packageIntro || '').trim() || defaults.packageIntro,
      directMessageIntro:
        String(directMessageIntro || '').trim() || defaults.directMessageIntro,
      whatsappIntro:
        String(whatsappIntro || '').trim() || defaults.whatsappIntro,
      signature: String(signature || '').trim(),
    });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Mensagens Padrão
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Textos iniciais e assinatura aplicados automaticamente nos envios da agência.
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

      <div className="space-y-4">
        <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-2">
          <label
            htmlFor="envios-tpl-package"
            className="block text-xs font-semibold text-[#F4F4F5]"
          >
            Introdução para envio de pacotes (E-mail)
          </label>
          <textarea
            id="envios-tpl-package"
            rows={3}
            value={packageIntro}
            onChange={(e) => setPackageIntro(e.target.value)}
            className="w-full p-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none resize-y"
          />
        </div>

        <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-2">
          <label
            htmlFor="envios-tpl-direct"
            className="block text-xs font-semibold text-[#F4F4F5]"
          >
            Introdução para mensagem direta (E-mail)
          </label>
          <textarea
            id="envios-tpl-direct"
            rows={3}
            value={directMessageIntro}
            onChange={(e) => setDirectMessageIntro(e.target.value)}
            className="w-full p-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none resize-y"
          />
        </div>

        <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-2">
          <label
            htmlFor="envios-tpl-whatsapp"
            className="block text-xs font-semibold text-[#F4F4F5]"
          >
            Introdução para envio via WhatsApp
          </label>
          <textarea
            id="envios-tpl-whatsapp"
            rows={2}
            value={whatsappIntro}
            onChange={(e) => setWhatsappIntro(e.target.value)}
            className="w-full p-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none resize-y"
          />
        </div>

        <div className="p-4 rounded-xl bg-[#09090B] border border-[#27272A] space-y-2">
          <label
            htmlFor="envios-tpl-signature"
            className="block text-xs font-semibold text-[#F4F4F5]"
          >
            Assinatura padrão
          </label>
          <textarea
            id="envios-tpl-signature"
            rows={2}
            value={signature}
            onChange={(e) => setSignature(e.target.value)}
            className="w-full p-3 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none resize-y"
          />
        </div>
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
