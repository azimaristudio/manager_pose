import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Mail,
  MessageSquare,
  Phone,
} from 'lucide-react';

const SUPPORT_EMAIL = 'posemanager@gmail.com';
const SUPPORT_PHONE_DISPLAY = '+55 (81) 98101-1403';
const SUPPORT_PHONE_TEL = 'tel:+5581981011403';
const SUPPORT_WHATSAPP_URL = 'https://wa.me/5581981011403';

export default function Suporte() {
  const [copiedField, setCopiedField] = useState(null);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopy = async (field, value) => {
    let copied = false;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document !== 'undefined') {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedField(field);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedField(null);
      }, 2200);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-8 pb-12">
      <header className="flex flex-col items-center text-center space-y-2.5 pt-2">
        <div
          aria-hidden="true"
          className="w-10 h-[2px] rounded-full bg-[#FAFAFA]"
        />
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#F4F4F5] leading-tight">
          Suporte
        </h1>
        <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-xl">
          Canais diretos de atendimento para suporte técnico e dúvidas sobre o Pose Manager
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-3xl mx-auto">
        {/* E-mail */}
        <section
          aria-label="Atendimento por e-mail"
          className="bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 flex flex-col items-center text-center justify-between gap-5"
        >
          <div className="space-y-3 w-full flex flex-col items-center">
            <div className="flex flex-col items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                  E-mail de suporte
                </p>
                <h2 className="font-serif text-xl font-medium text-[#FAFAFA] leading-tight mt-0.5">
                  Atendimento por E-mail
                </h2>
              </div>
            </div>

            <div className="w-full bg-[#09090B] border border-[#27272A] rounded-xl px-4 py-3 flex flex-wrap items-center justify-center gap-3">
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="text-sm sm:text-base font-medium text-[#F4F4F5] hover:underline underline-offset-4 truncate"
              >
                {SUPPORT_EMAIL}
              </a>
              <button
                type="button"
                onClick={() => handleCopy('email', SUPPORT_EMAIL)}
                aria-label="Copiar e-mail de suporte"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer shrink-0"
              >
                {copiedField === 'email' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    <span>Copiar</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1 w-full">
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Enviar e-mail</span>
            </a>
          </div>
        </section>

        {/* Telefone / WhatsApp */}
        <section
          aria-label="Atendimento por Telefone e WhatsApp"
          className="bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 flex flex-col items-center text-center justify-between gap-5"
        >
          <div className="space-y-3 w-full flex flex-col items-center">
            <div className="flex flex-col items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
                <Phone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                  Telefone / WhatsApp
                </p>
                <h2 className="font-serif text-xl font-medium text-[#FAFAFA] leading-tight mt-0.5">
                  Atendimento Direto
                </h2>
              </div>
            </div>

            <div className="w-full bg-[#09090B] border border-[#27272A] rounded-xl px-4 py-3 flex flex-wrap items-center justify-center gap-3">
              <a
                href={SUPPORT_PHONE_TEL}
                className="text-sm sm:text-base font-medium text-[#F4F4F5] hover:underline underline-offset-4 tabular-nums truncate"
              >
                {SUPPORT_PHONE_DISPLAY}
              </a>
              <button
                type="button"
                onClick={() => handleCopy('phone', SUPPORT_PHONE_DISPLAY)}
                aria-label="Copiar telefone de suporte"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer shrink-0"
              >
                {copiedField === 'phone' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    <span>Copiar</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1 w-full">
            <a
              href={SUPPORT_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Abrir WhatsApp</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={SUPPORT_PHONE_TEL}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[#F4F4F5] text-xs font-medium transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Ligar</span>
            </a>
          </div>
        </section>
      </div>

      <div className="max-w-3xl mx-auto bg-[#141417] border border-[#27272A] rounded-2xl px-6 py-4 text-xs text-[#A1A1AA] leading-relaxed text-center">
        Ao entrar em contato, informe o nome da tela ou módulo em que você precisa de auxílio para agilizar o atendimento.
      </div>
    </div>
  );
}
