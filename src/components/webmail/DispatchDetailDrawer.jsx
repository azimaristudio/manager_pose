import React, { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  Package,
  Send,
  User,
  X,
} from 'lucide-react';
import {
  DISPATCH_STATUS_META,
  formatDispatchDateTimePtBr,
} from '../../utils/dispatchLogUtils';
import {
  buildGmailComposeUrl,
  buildMailtoUrl,
  formatCopyableEmailMessage,
} from '../../utils/emailLaunchers';
import { copyTextToClipboard } from '../../utils/contactActions';

export default function DispatchDetailDrawer({
  dispatch,
  onClose,
  userEmail = '',
  onNavigatePackage,
  onNavigateTalent,
  onMarkPackageSent,
  onCopyToast,
}) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [isMarkingSent, setIsMarkingSent] = useState(false);

  if (!dispatch) return null;

  const statusMeta =
    DISPATCH_STATUS_META[dispatch.status] || DISPATCH_STATUS_META.enviado;
  const replySubject = dispatch.subject
    ? `Re: ${dispatch.subject}`
    : 'Retorno — Évora Models';
  const replyBody = `Olá, ${dispatch.recipientName || ''}!\n\nDando retorno sobre: ${dispatch.subject || 'nosso envio'}.`;
  const shareUrl = dispatch.packageUrl || dispatch.inviteUrl || '';

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      if (onCopyToast) {
        onCopyToast({
          title: 'Link copiado',
          subtitle: 'URL copiada para a área de transferência.',
        });
      }
    }
  };

  const handleCopyMessage = async () => {
    const expectsReply = dispatch.expectsReply !== false;
    const formatted = formatCopyableEmailMessage({
      to: dispatch.recipientEmail || dispatch.recipientName,
      subject: dispatch.subject,
      body: dispatch.previewSummary,
      replyTo: expectsReply ? dispatch.replyTo || userEmail : '',
      expectsReply,
    });
    const ok = await copyTextToClipboard(formatted);
    if (ok) {
      setCopiedMessage(true);
      setTimeout(() => setCopiedMessage(false), 2000);
      if (onCopyToast) {
        onCopyToast({
          title: 'Mensagem copiada',
          subtitle: 'Resumo do envio copiado para a área de transferência.',
        });
      }
    }
  };

  const handleMarkSentClick = async (channelLabel = 'Manual') => {
    if (
      !dispatch.packageToken ||
      !onMarkPackageSent ||
      isMarkingSent
    ) {
      return;
    }
    setIsMarkingSent(true);
    try {
      await onMarkPackageSent(dispatch.packageToken, channelLabel);
    } finally {
      setIsMarkingSent(false);
    }
  };

  const handleOpenGmailReply = () => {
    const url = buildGmailComposeUrl({
      to: dispatch.recipientEmail || '',
      subject: replySubject,
      body: replyBody,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
    if (
      dispatch.sourceType === 'package' &&
      dispatch.status === 'link_gerado' &&
      dispatch.packageToken &&
      onMarkPackageSent
    ) {
      onMarkPackageSent(dispatch.packageToken, 'Gmail');
    }
  };

  const handleOpenMailtoReply = () => {
    const url = buildMailtoUrl({
      to: dispatch.recipientEmail || '',
      subject: replySubject,
      body: replyBody,
    });
    window.location.href = url;
    if (
      dispatch.sourceType === 'package' &&
      dispatch.status === 'link_gerado' &&
      dispatch.packageToken &&
      onMarkPackageSent
    ) {
      onMarkPackageSent(dispatch.packageToken, 'App de e-mail');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs animate-content-fade"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-lg h-full bg-[#141417] border-l border-[#27272A] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#27272A] flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#A1A1AA]">
                {dispatch.channel || 'Comunicação'}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${statusMeta.badgeClass}`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    statusMeta.dotClass || 'bg-current'
                  }`}
                />
                <span>{statusMeta.label}</span>
              </span>
            </div>
            <h2 className="font-serif text-xl font-semibold text-[#FAFAFA] leading-snug break-words">
              {dispatch.subject || 'Envio registrado'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes do envio"
            className="p-2 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3.5 space-y-1">
              <span className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                Destinatário
              </span>
              <p className="text-sm font-medium text-[#F4F4F5] truncate">
                {dispatch.recipientName || 'Não informado'}
              </p>
              <p className="text-xs text-[#A1A1AA] truncate">
                {dispatch.recipientEmail || 'E-mail não informado'}
              </p>
            </div>

            <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3.5 space-y-1">
              <span className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                {dispatch.expectsReply === false
                  ? 'Retorno'
                  : 'Reply-To do booker'}
              </span>
              <p className="text-sm font-medium text-[#F4F4F5] truncate">
                {dispatch.expectsReply === false
                  ? 'Sem resposta (No-Reply)'
                  : dispatch.replyTo || userEmail || 'Não configurado'}
              </p>
              <p className="text-xs text-[#A1A1AA] truncate">
                Enviado por: {dispatch.sentBy || 'Booker'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>
              Registrado em {formatDispatchDateTimePtBr(dispatch.timestampMs)}
            </span>
          </div>

          {/* Preview Box */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
              Resumo da mensagem
            </h3>
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-4 text-xs sm:text-sm text-[#F4F4F5] whitespace-pre-wrap break-words leading-relaxed">
              {dispatch.previewSummary || 'Sem detalhes adicionais registrados.'}
            </div>
          </div>

          {/* Related Talents */}
          {Array.isArray(dispatch.talentNames) &&
            dispatch.talentNames.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Talentos vinculados ({dispatch.talentNames.length})
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {dispatch.talentNames.map((name, idx) => (
                    <span
                      key={`${name}_${idx}`}
                      className="px-2.5 py-1 rounded-full bg-[#09090B] border border-[#27272A] text-xs text-[#F4F4F5]"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            )}

          {/* Direct Record Links */}
          {(dispatch.packageToken || dispatch.talentId || shareUrl) && (
            <div className="pt-2 border-t border-[#27272A] space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Atalhos do registro
              </h3>
              <div className="flex flex-wrap gap-2">
                {dispatch.packageToken && onNavigatePackage && (
                  <button
                    type="button"
                    onClick={() => onNavigatePackage(dispatch.packageToken)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    <span>Abrir Pacote</span>
                  </button>
                )}

                {dispatch.talentId && onNavigateTalent && (
                  <button
                    type="button"
                    onClick={() => onNavigateTalent(dispatch.talentId)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    <span>Abrir Talento</span>
                  </button>
                )}

                {dispatch.sourceType === 'package' &&
                  dispatch.status === 'link_gerado' &&
                  dispatch.packageToken &&
                  onMarkPackageSent && (
                    <button
                      type="button"
                      disabled={isMarkingSent}
                      onClick={() => handleMarkSentClick('Manual')}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isMarkingSent ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>Marcar como enviado</span>
                    </button>
                  )}

                {shareUrl && (
                  <button
                    type="button"
                    onClick={handleCopyShareUrl}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Link copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#A1A1AA]" />
                        <span>Copiar link</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Quick Reply */}
        <div className="px-6 py-4 border-t border-[#27272A] bg-[#09090B]/50 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handleCopyMessage}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
          >
            {copiedMessage ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#A1A1AA]" />
                <span>Copiar mensagem</span>
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenMailtoReply}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Responder (mailto:)</span>
            </button>

            <button
              type="button"
              onClick={handleOpenGmailReply}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Abrir no Gmail</span>
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
