import React, { useEffect, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  X,
} from 'lucide-react';
import {
  buildPolasShareUrl,
  buildPolasWhatsappUrl,
} from '../../services/talentUpdatesService';

export default function SharePolasModal({
  talent,
  unit = 'ÉVORA MODELS',
  onClose,
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [talent?.id]);

  if (!talent) return null;

  const displayName =
    talent.artisticName || talent.stageName || talent.fullName || 'Talento';
  const shareUrl = buildPolasShareUrl({ talent, unit });
  const whatsappUrl = buildPolasWhatsappUrl({ talent, unit });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const tempInput = document.createElement('input');
      tempInput.value = shareUrl;
      document.body.appendChild(tempInput);
      tempInput.select();
      document.execCommand('copy');
      document.body.removeChild(tempInput);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-content-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-polas-title"
    >
      <div
        className="w-[calc(100vw-2rem)] sm:w-full max-w-lg min-w-0 bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl p-5 sm:p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="share-polas-title"
                className="font-serif text-xl font-medium text-[#F4F4F5] tracking-tight"
              >
                Pedir Polas / Medidas
              </h2>
              <p className="text-xs text-[#A1A1AA] mt-0.5 leading-relaxed">
                Link personalizado para{' '}
                <strong className="text-[#F4F4F5] font-medium">
                  {displayName}
                </strong>{' '}
                enviar medidas atualizadas e fotos polas recentes.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Link box */}
        <div className="space-y-2">
          <label className="block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
            Link personalizado
          </label>
          <div className="bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 min-w-0 overflow-hidden">
            <span className="text-xs font-mono text-[#F4F4F5] truncate select-all min-w-0">
              {shareUrl}
            </span>
          </div>
          <p className="text-[11px] text-zinc-500">
            Os envios ficam disponíveis para revisão e você aplica em 1 clique
            sem sobrescrever o perfil automaticamente.
          </p>
        </div>

        {/* Actions */}
        <div className="pt-2 border-t border-[#27272A] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span>Enviar no WhatsApp</span>
            </a>

            <a
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Abrir prévia</span>
            </a>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                <span>Link copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar link</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
