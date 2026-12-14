import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  MessageCircle,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  buildPolasShareUrl,
  buildPolasWhatsappUrl,
} from '../../services/talentUpdatesService';
import {
  INVITE_EXPIRATION_OPTIONS,
  INVITE_MAX_USES_LIMIT,
  INVITE_MAX_USES_PRESETS,
  INVITE_MIN_USES,
  buildInviteUrl,
  createTalentInvite,
  formatInviteDateTime,
  getInviteQuota,
  hasInviteNameMismatch,
  resolveInviteEffectiveStatus,
  revokeTalentInvite,
  subscribeTalentInvites,
} from '../../services/talentInvitesService';
import { stripEmojis } from '../../utils/fichaValidation';

function copyTextFallback(text) {
  const tempInput = document.createElement('input');
  tempInput.value = text;
  tempInput.style.position = 'fixed';
  tempInput.style.opacity = '0';
  document.body.appendChild(tempInput);
  tempInput.select();
  document.execCommand('copy');
  document.body.removeChild(tempInput);
}

async function copyToClipboard(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
  } else {
    copyTextFallback(text);
  }
}

export function OnlineInfosheetModal({
  isOpen,
  onClose,
  unit = 'ÉVORA MODELS',
}) {
  const { user } = useAuth();
  const [linkMode, setLinkMode] = useState('ficha'); // 'ficha' | 'polas'
  const [copied, setCopied] = useState(false);

  // Single/Batch invite generator state
  const [recipientName, setRecipientName] = useState('');
  const [maxUsesInput, setMaxUsesInput] = useState('1');
  const [expectedEmail, setExpectedEmail] = useState('');
  const [expiresInHours, setExpiresInHours] = useState(48);
  const [isCreatingInvite, setIsCreatingInvite] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [generatedInvite, setGeneratedInvite] = useState(null);
  const [copiedGenerated, setCopiedGenerated] = useState(false);

  // Recent invites list state
  const [invites, setInvites] = useState([]);
  const [invitesLoading, setInvitesLoading] = useState(true);
  const [inviteSearch, setInviteSearch] = useState('');
  const [copiedInviteToken, setCopiedInviteToken] = useState(null);
  const [revokingToken, setRevokingToken] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setCopied(false);
      setCopiedGenerated(false);
      setCopiedInviteToken(null);
      setInviteError('');
    }
  }, [isOpen]);

  useEffect(() => {
    setCopied(false);
  }, [linkMode]);

  useEffect(() => {
    if (!isOpen || linkMode !== 'ficha') return undefined;
    setInvitesLoading(true);
    const unsub = subscribeTalentInvites(
      (items) => {
        setInvites(items);
        setInvitesLoading(false);
      },
      (err) => {
        console.error('Erro ao carregar convites:', err);
        setInvitesLoading(false);
      }
    );
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [isOpen, linkMode]);

  const filteredInvites = useMemo(() => {
    const q = stripEmojis(inviteSearch).trim().toLowerCase();
    if (!q) return invites;
    return invites.filter((item) => {
      const name = String(item.recipientName || '').toLowerCase();
      const batch = String(item.batchLabel || '').toLowerCase();
      const email = String(item.expectedEmail || '').toLowerCase();
      const submitted = String(item.submittedName || '').toLowerCase();
      return (
        name.includes(q) ||
        batch.includes(q) ||
        email.includes(q) ||
        submitted.includes(q)
      );
    });
  }, [invites, inviteSearch]);

  if (!isOpen) return null;

  const parsedMaxUsesRaw = parseInt(maxUsesInput, 10);
  const parsedMaxUses =
    Number.isInteger(parsedMaxUsesRaw) && parsedMaxUsesRaw >= INVITE_MIN_USES
      ? Math.min(parsedMaxUsesRaw, INVITE_MAX_USES_LIMIT)
      : 1;
  const isBatchMode = parsedMaxUses > 1;

  const polasShareUrl = buildPolasShareUrl({ talent: null, unit });
  const polasWhatsappUrl = buildPolasWhatsappUrl({ talent: null, unit });

  const handleCopyPolasLink = async () => {
    try {
      await copyToClipboard(polasShareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleCreateInvite = async (e) => {
    e.preventDefault();
    if (isCreatingInvite) return;
    setInviteError('');

    const rawUsesNum = Number(maxUsesInput);
    if (
      !maxUsesInput.trim() ||
      !Number.isInteger(rawUsesNum) ||
      rawUsesNum < INVITE_MIN_USES ||
      rawUsesNum > INVITE_MAX_USES_LIMIT
    ) {
      setInviteError(
        `Informe uma quantidade de envios entre ${INVITE_MIN_USES} e ${INVITE_MAX_USES_LIMIT}.`
      );
      return;
    }

    const cleanName = stripEmojis(recipientName).trim();
    if (rawUsesNum === 1 && !cleanName) {
      setInviteError('Informe o nome do talento convidado.');
      return;
    }

    setIsCreatingInvite(true);
    try {
      const created = await createTalentInvite({
        recipientName: rawUsesNum === 1 ? cleanName : '',
        batchLabel: rawUsesNum > 1 ? cleanName : '',
        maxUses: rawUsesNum,
        expectedEmail,
        expiresInHours,
        agencyUnit: unit,
        user,
      });
      setGeneratedInvite(created);
      setCopiedGenerated(false);
      setRecipientName('');
      setExpectedEmail('');
      setMaxUsesInput('1');
    } catch (err) {
      setInviteError(
        err?.message || 'Não foi possível gerar o convite no momento.'
      );
    } finally {
      setIsCreatingInvite(false);
    }
  };

  const handleCopyGenerated = async () => {
    if (!generatedInvite?.url) return;
    try {
      await copyToClipboard(generatedInvite.url);
      setCopiedGenerated(true);
      setTimeout(() => setCopiedGenerated(false), 2500);
    } catch {
      setCopiedGenerated(false);
    }
  };

  const handleCopyRowUrl = async (token) => {
    const url = buildInviteUrl(token);
    try {
      await copyToClipboard(url);
      setCopiedInviteToken(token);
      setTimeout(() => {
        setCopiedInviteToken((prev) => (prev === token ? null : prev));
      }, 2200);
    } catch {
      setCopiedInviteToken(null);
    }
  };

  const handleRevokeInvite = async (invite) => {
    const token = invite?.token || invite?.id;
    if (!token || revokingToken) return;
    setRevokingToken(token);
    try {
      const quota = getInviteQuota(invite);
      await revokeTalentInvite(token, invite.recipientName, quota.maxUses);
      if (generatedInvite?.token === token) {
        setGeneratedInvite(null);
      }
    } catch (err) {
      console.error('Erro ao revogar convite:', err);
    } finally {
      setRevokingToken(null);
    }
  };

  const generatedQuota = generatedInvite
    ? getInviteQuota(generatedInvite.invite)
    : null;

  const generatedWhatsappUrl = generatedInvite
    ? `https://wa.me/?text=${encodeURIComponent(
        generatedQuota?.isBatch
          ? `Olá! Segue o link da ${generatedInvite.invite.agencyUnit} para preenchimento da Ficha de Cadastro (válido até ${formatInviteDateTime(
              generatedInvite.invite.expiresAt
            )}):\n\n${generatedInvite.url}`
          : `Olá, ${generatedInvite.invite.recipientName}! Segue seu link exclusivo e de uso único para preencher sua Ficha de Cadastro na ${generatedInvite.invite.agencyUnit} (válido até ${formatInviteDateTime(
              generatedInvite.invite.expiresAt
            )}):\n\n${generatedInvite.url}`
      )}`
    : '#';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-content-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-ficha-title"
    >
      <div
        className="w-[calc(100vw-2rem)] sm:w-full max-w-xl max-h-[90vh] flex flex-col min-w-0 bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-4 border-b border-[#27272A] shrink-0 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
                <Link2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2
                  id="share-ficha-title"
                  className="font-serif text-xl font-medium text-[#F4F4F5] tracking-tight"
                >
                  Convites &amp; Links de Talentos
                </h2>
                <p className="text-xs text-[#A1A1AA] mt-0.5 leading-relaxed">
                  Gere convites individuais ou em lote para novos cadastros, ou
                  compartilhe o link de atualização semanal de polas.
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

          {/* Tabs Ficha Online / Polas & Medidas */}
          <div className="bg-[#09090B] p-1 rounded-xl border border-[#27272A] grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => setLinkMode('ficha')}
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                linkMode === 'ficha'
                  ? 'bg-[#27272A] text-white'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              Ficha de Cadastro
            </button>
            <button
              type="button"
              onClick={() => setLinkMode('polas')}
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                linkMode === 'polas'
                  ? 'bg-[#27272A] text-white'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              Atualização Polas &amp; Medidas
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 min-h-0">
          {linkMode === 'polas' ? (
            <>
              <div className="space-y-2">
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                  Link geral para atualização semanal
                </label>
                <div className="bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 min-w-0 overflow-hidden">
                  <span className="text-xs font-mono text-[#F4F4F5] truncate select-all min-w-0">
                    {polasShareUrl}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Submissões entram em revisão como{' '}
                  <span className="text-amber-400 font-medium">Pendentes</span>{' '}
                  para aplicação em 1 clique no elenco.
                </p>
              </div>

              <div className="pt-2 border-t border-[#27272A] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={polasWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Enviar por WhatsApp</span>
                  </a>

                  <a
                    href={polasShareUrl}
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
                  onClick={handleCopyPolasLink}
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
            </>
          ) : (
            <>
              {/* Gerador de Convite (Único ou em Lote) */}
              <form
                onSubmit={handleCreateInvite}
                className="bg-[#09090B] border border-[#27272A] rounded-xl p-4 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#F4F4F5]" />
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F5]">
                      Gerar Convite
                    </h3>
                  </div>
                  <span className="text-[11px] text-[#A1A1AA]">
                    {isBatchMode
                      ? `Lote • até ${parsedMaxUses} envios`
                      : 'Uso único e intransferível'}
                  </span>
                </div>

                {/* Quantidade de envios (maxUses) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="invite-max-uses"
                      className="block text-xs font-medium text-zinc-300"
                    >
                      Quantidade de envios
                    </label>
                    <span className="text-[11px] text-[#71717A]">
                      1 para individual ou até {INVITE_MAX_USES_LIMIT} para lote
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex flex-wrap rounded-lg bg-[#141417] border border-[#27272A] p-0.5 gap-0.5">
                      {INVITE_MAX_USES_PRESETS.map((preset) => {
                        const isSelected = parsedMaxUses === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setMaxUsesInput(String(preset));
                              if (inviteError) setInviteError('');
                            }}
                            className={`px-2.5 py-1.5 rounded-md text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#FAFAFA] text-[#09090B] font-semibold'
                                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                            }`}
                          >
                            {preset}
                          </button>
                        );
                      })}
                    </div>

                    <input
                      id="invite-max-uses"
                      type="number"
                      min={INVITE_MIN_USES}
                      max={INVITE_MAX_USES_LIMIT}
                      inputMode="numeric"
                      value={maxUsesInput}
                      onChange={(e) => {
                        const digits = e.target.value
                          .replace(/\D/g, '')
                          .slice(0, 3);
                        setMaxUsesInput(digits);
                        if (inviteError) setInviteError('');
                      }}
                      placeholder="1"
                      className="w-24 px-3 py-1.5 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] tabular-nums outline-none transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      {isBatchMode ? (
                        'Rótulo do lote (opcional)'
                      ) : (
                        <>
                          Nome do talento convidado{' '}
                          <span className="text-red-400">*</span>
                        </>
                      )}
                    </label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(e) => {
                        setRecipientName(stripEmojis(e.target.value));
                        if (inviteError) setInviteError('');
                      }}
                      placeholder={
                        isBatchMode
                          ? 'Ex.: Elenco Dezembro - 20 modelos'
                          : 'Ex.: Maria Clara Silva'
                      }
                      className="w-full min-w-0 px-3 py-2 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      E-mail esperado (opcional)
                    </label>
                    <input
                      type="email"
                      inputMode="email"
                      value={expectedEmail}
                      onChange={(e) => {
                        setExpectedEmail(
                          stripEmojis(e.target.value).replace(/\s+/g, '')
                        );
                        if (inviteError) setInviteError('');
                      }}
                      placeholder="talento@exemplo.com"
                      className="w-full min-w-0 px-3 py-2 bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors"
                    />
                    <p className="text-[11px] text-[#71717A] mt-1">
                      Se preenchido, somente este e-mail poderá enviar a ficha.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-zinc-300">
                      Validade do link
                    </span>
                    <div className="inline-flex rounded-lg bg-[#141417] border border-[#27272A] p-0.5">
                      {INVITE_EXPIRATION_OPTIONS.map((opt) => {
                        const isSelected = expiresInHours === opt.hours;
                        return (
                          <button
                            key={opt.hours}
                            type="button"
                            onClick={() => setExpiresInHours(opt.hours)}
                            className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#FAFAFA] text-[#09090B] font-semibold'
                                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isCreatingInvite}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-60 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
                  >
                    {isCreatingInvite ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Gerando...</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="w-3.5 h-3.5" />
                        <span>
                          {isBatchMode
                            ? `Gerar link (${parsedMaxUses} envios)`
                            : 'Gerar convite único'}
                        </span>
                      </>
                    )}
                  </button>
                </div>

                {inviteError && (
                  <p className="text-xs text-red-400 pt-0.5">{inviteError}</p>
                )}
              </form>

              {/* Card do Link Gerado */}
              {generatedInvite && (
                <div className="bg-emerald-500/5 border border-emerald-500/30 rounded-xl p-4 space-y-3 animate-content-fade">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F4F4F5]">
                      {generatedQuota?.isBatch
                        ? generatedInvite.invite.recipientName
                        : `Convite para ${generatedInvite.invite.recipientName}`}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-medium text-emerald-400 tabular-nums">
                      <Clock className="w-3 h-3 shrink-0" />
                      <span>
                        {generatedQuota?.isBatch
                          ? `0/${generatedQuota.maxUses} usados`
                          : 'Uso único'}{' '}
                        • Expira em{' '}
                        {formatInviteDateTime(generatedInvite.invite.expiresAt)}
                      </span>
                    </span>
                  </div>

                  <div className="bg-[#09090B] border border-[#27272A] rounded-lg px-3 py-2 flex items-center gap-2 min-w-0 overflow-hidden">
                    <span className="text-xs font-mono text-[#F4F4F5] truncate select-all min-w-0">
                      {generatedInvite.url}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyGenerated}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {copiedGenerated ? (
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

                    <a
                      href={generatedWhatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Enviar por WhatsApp</span>
                    </a>

                    <a
                      href={generatedInvite.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#A1A1AA]" />
                      <span>Abrir prévia</span>
                    </a>
                  </div>
                </div>
              )}

              {/* Lista de Convites Recentes */}
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    Convites recentes ({invites.length})
                  </h3>

                  {invites.length > 0 && (
                    <div className="relative w-full sm:w-56">
                      <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={inviteSearch}
                        onChange={(e) =>
                          setInviteSearch(stripEmojis(e.target.value))
                        }
                        placeholder="Buscar convite por nome..."
                        className="w-full min-w-0 pl-8 pr-3 py-1.5 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors"
                      />
                    </div>
                  )}
                </div>

                {invitesLoading ? (
                  <div className="py-6 text-center text-xs text-[#A1A1AA] flex items-center justify-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Carregando convites...</span>
                  </div>
                ) : filteredInvites.length === 0 ? (
                  <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-4 text-center text-xs text-[#71717A]">
                    {invites.length === 0
                      ? 'Nenhum convite único gerado ainda.'
                      : 'Nenhum convite encontrado para essa busca.'}
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto space-y-2 pr-0.5">
                    {filteredInvites.map((inv) => {
                      const token = inv.token || inv.id;
                      const quota = getInviteQuota(inv);
                      const effectiveStatus = resolveInviteEffectiveStatus(inv);
                      const isActiveInvite =
                        effectiveStatus === 'pending' ||
                        effectiveStatus === 'active';
                      const mismatch =
                        !quota.isBatch &&
                        effectiveStatus === 'used' &&
                        hasInviteNameMismatch(
                          inv.recipientName,
                          inv.submittedName
                        );

                      return (
                        <div
                          key={token}
                          className="bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold text-[#F4F4F5] truncate">
                                {inv.recipientName}
                              </span>

                              {quota.isBatch ? (
                                <>
                                  {isActiveInvite && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/35 text-[10px] font-medium tabular-nums">
                                      {quota.usesCount}/{quota.maxUses} usados
                                    </span>
                                  )}
                                  {effectiveStatus === 'used' && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/35 text-[10px] font-medium tabular-nums">
                                      Esgotado ({quota.usesCount}/{quota.maxUses})
                                    </span>
                                  )}
                                  {(effectiveStatus === 'expired' ||
                                    effectiveStatus === 'revoked') && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-800/70 text-zinc-400 border border-zinc-700 text-[10px] font-medium tabular-nums">
                                      {effectiveStatus === 'revoked'
                                        ? `Encerrado (${quota.usesCount}/${quota.maxUses})`
                                        : `Expirado (${quota.usesCount}/${quota.maxUses})`}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <>
                                  {effectiveStatus === 'pending' && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/35 text-[10px] font-medium">
                                      Pendente
                                    </span>
                                  )}
                                  {effectiveStatus === 'used' && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/35 text-[10px] font-medium">
                                      Utilizado
                                    </span>
                                  )}
                                  {(effectiveStatus === 'expired' ||
                                    effectiveStatus === 'revoked') && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-800/70 text-zinc-400 border border-zinc-700 text-[10px] font-medium">
                                      {effectiveStatus === 'revoked'
                                        ? 'Revogado'
                                        : 'Expirado'}
                                    </span>
                                  )}
                                </>
                              )}

                              {mismatch && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/40 text-[10px] font-medium">
                                  <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                                  <span>Nome divergente</span>
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#71717A]">
                              <span>
                                Criado em {formatInviteDateTime(inv.createdAt)}
                              </span>
                              <span>•</span>
                              <span>
                                {effectiveStatus === 'used'
                                  ? quota.isBatch
                                    ? `Último envio: ${
                                        inv.submittedName || 'talento'
                                      }`
                                    : `Enviado por ${
                                        inv.submittedName || 'talento'
                                      }`
                                  : `Expira em ${formatInviteDateTime(
                                      inv.expiresAt
                                    )}`}
                              </span>
                              {quota.isBatch &&
                                isActiveInvite &&
                                inv.submittedName && (
                                  <>
                                    <span>•</span>
                                    <span>Último: {inv.submittedName}</span>
                                  </>
                                )}
                              {inv.expectedEmail && (
                                <>
                                  <span>•</span>
                                  <span className="truncate max-w-[180px]">
                                    {inv.expectedEmail}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {isActiveInvite && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleCopyRowUrl(token)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                              >
                                {copiedInviteToken === token ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-400" />
                                    <span className="text-emerald-400">
                                      Copiado
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3 text-[#A1A1AA]" />
                                    <span>Copiar</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                disabled={revokingToken === token}
                                onClick={() => handleRevokeInvite(inv)}
                                title={
                                  quota.isBatch
                                    ? 'Encerrar link em lote'
                                    : 'Revogar convite'
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] hover:border-red-500/40 hover:text-red-400 text-[11px] font-medium text-[#A1A1AA] transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {revokingToken === token ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3 h-3" />
                                )}
                                <span>
                                  {quota.isBatch ? 'Encerrar link' : 'Revogar'}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
