import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  Loader2,
  MoreVertical,
  Share,
  Smartphone,
} from 'lucide-react';

export default function Aplicativo() {
  const installUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/?install=1`
      : '/?install=1';

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrError, setQrError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setQrError(false);

    QRCode.toDataURL(installUrl, {
      width: 440,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#09090B',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrError(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [installUrl]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleCopyLink = async () => {
    let success = false;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(installUrl);
        success = true;
      }
    } catch {
      success = false;
    }

    if (!success && typeof document !== 'undefined') {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = installUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        success = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        success = false;
      }
    }

    if (success) {
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopied(false);
      }, 2200);
    }
  };

  const handlePromptInstall = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } catch {
      // Ignora erro caso o usuário feche o prompt nativo
    } finally {
      setDeferredPrompt(null);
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
          Aplicativo
        </h1>
        <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-xl">
          Acesse o Pose Manager diretamente no celular como aplicativo, sem precisar baixar pela loja
        </p>
      </header>

      {/* Cartão Principal: QR Code + Link */}
      <section
        aria-label="QR Code de acesso ao aplicativo"
        className="bg-[#141417] border border-[#27272A] rounded-2xl p-6 sm:p-8 max-w-xl mx-auto flex flex-col items-center text-center gap-5"
      >
        <div className="flex flex-col items-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5]">
            <Smartphone className="w-4 h-4" />
          </div>
          <p className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">
            Escaneie com a câmera do celular
          </p>
        </div>

        {/* Container do QR Code com fundo branco preservado em Dark e Light Mode */}
        <div
          className="theme-dark-preserve p-3.5 rounded-2xl border border-[#27272A] shadow-sm flex items-center justify-center"
          style={{ backgroundColor: '#FFFFFF' }}
        >
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR Code para abrir o aplicativo Pose Manager no celular"
              className="w-48 h-48 sm:w-52 sm:h-52 object-contain block"
            />
          ) : qrError ? (
            <div className="w-48 h-48 sm:w-52 sm:h-52 flex items-center justify-center text-xs text-zinc-600 px-4">
              Não foi possível gerar o QR Code. Use o link abaixo.
            </div>
          ) : (
            <div className="w-48 h-48 sm:w-52 sm:h-52 flex items-center justify-center text-zinc-500">
              <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" />
            </div>
          )}
        </div>

        {/* Link + Botão Copiar link */}
        <div className="w-full space-y-3">
          <div className="w-full bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2.5">
            <span
              title={installUrl}
              className="text-xs sm:text-sm text-[#F4F4F5] font-medium truncate select-all"
            >
              {installUrl}
            </span>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Link copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar link</span>
                </>
              )}
            </button>
          </div>

          {deferredPrompt && (
            <button
              type="button"
              onClick={handlePromptInstall}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[#F4F4F5] text-xs font-medium transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Instalar neste dispositivo</span>
            </button>
          )}
        </div>
      </section>

      {/* Instruções de Instalação: Android e iPhone */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-3xl mx-auto">
        {/* Android (Chrome) */}
        <section
          aria-label="Instruções para Android no Chrome"
          className="bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">
              Android
            </p>
            <h2 className="font-serif text-xl font-medium text-[#FAFAFA] leading-tight">
              Google Chrome
            </h2>
          </div>

          <ol className="space-y-2.5 text-xs sm:text-sm text-[#A1A1AA] leading-relaxed list-decimal list-inside">
            <li>
              Escaneie o QR Code ou abra o link no{' '}
              <strong className="text-[#F4F4F5] font-medium">
                Google Chrome
              </strong>
              .
            </li>
            <li>
              Quando compatível, o aviso ou botão{' '}
              <strong className="text-[#F4F4F5] font-medium">
                Instalar aplicativo
              </strong>{' '}
              aparece automaticamente na tela.
            </li>
            <li>
              Se preferir, toque no menu{' '}
              <span className="inline-flex items-center align-middle px-1 py-0.5 rounded bg-[#09090B] border border-[#27272A] text-[#F4F4F5]">
                <MoreVertical className="w-3 h-3" />
              </span>{' '}
              no canto superior direito e selecione{' '}
              <strong className="text-[#F4F4F5] font-medium">
                Instalar aplicativo
              </strong>{' '}
              ou{' '}
              <strong className="text-[#F4F4F5] font-medium">
                Adicionar à tela inicial
              </strong>
              .
            </li>
          </ol>
        </section>

        {/* iPhone (Safari) */}
        <section
          aria-label="Instruções para iPhone no Safari"
          className="bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">
              iPhone
            </p>
            <h2 className="font-serif text-xl font-medium text-[#FAFAFA] leading-tight">
              Safari
            </h2>
          </div>

          <ol className="space-y-2.5 text-xs sm:text-sm text-[#A1A1AA] leading-relaxed list-decimal list-inside">
            <li>
              Escaneie o QR Code e abra o link no{' '}
              <strong className="text-[#F4F4F5] font-medium">Safari</strong>.
            </li>
            <li>
              Toque no ícone de{' '}
              <strong className="text-[#F4F4F5] font-medium">
                Compartilhar
              </strong>{' '}
              <span className="inline-flex items-center align-middle px-1 py-0.5 rounded bg-[#09090B] border border-[#27272A] text-[#F4F4F5]">
                <Share className="w-3 h-3" />
              </span>{' '}
              na barra inferior do navegador.
            </li>
            <li>
              Role as opções, toque em{' '}
              <strong className="text-[#F4F4F5] font-medium">
                Adicionar à Tela de Início
              </strong>{' '}
              e confirme em{' '}
              <strong className="text-[#F4F4F5] font-medium">Adicionar</strong>.
            </li>
          </ol>
        </section>
      </div>
    </div>
  );
}
