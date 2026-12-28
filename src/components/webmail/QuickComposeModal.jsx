import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Mail,
  Package,
  Search,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { stripEmojis } from '../../utils/fichaValidation';
import { toBrazilianTitleCase } from '../../utils/textFormatters';
import {
  copyTextToClipboard,
  extractContactEmail,
} from '../../utils/contactActions';
import {
  applyReplyNoticeToBody,
  buildGmailComposeUrl,
  buildMailtoUrl,
  formatCopyableEmailMessage,
} from '../../utils/emailLaunchers';
import {
  buildPackagePublicUrl,
  formatPackageTypesLabel,
  markPackageAsSent,
} from '../../services/packagesService';
import { useAuth } from '../../context/AuthContext';
import { logActivity } from '../../services/auditLogService';
import { DEFAULT_ENVIOS_SETTINGS } from '../../services/enviosSettingsService';

function buildRecipientSuggestions(contactsData = {}, talents = []) {
  const suggestions = [];
  const seenEmails = new Set();

  const pushEntry = (name, email, source, talentId = null) => {
    const cleanEmail = String(email || '').trim();
    const cleanName = toBrazilianTitleCase(name || '');
    if (!cleanName && !cleanEmail) return;
    const dedupeKey = `${cleanEmail.toLowerCase()}::${cleanName.toLowerCase()}`;
    if (seenEmails.has(dedupeKey)) return;
    seenEmails.add(dedupeKey);
    suggestions.push({
      id: `${source}_${talentId || suggestions.length}`,
      name: cleanName || cleanEmail,
      email: cleanEmail,
      source,
      talentId,
    });
  };

  const groups = [
    ...(Array.isArray(contactsData?.clientes) ? contactsData.clientes : []),
    ...(Array.isArray(contactsData?.fornecedores)
      ? contactsData.fornecedores
      : []),
    ...(Array.isArray(contactsData?.outros) ? contactsData.outros : []),
  ];

  groups.forEach((c) => {
    if (!c) return;
    pushEntry(c.name || c.companyName, extractContactEmail(c), 'Contato');
  });

  if (Array.isArray(talents)) {
    talents.forEach((t) => {
      if (!t || t.isDeleted === true) return;
      const email = extractContactEmail(t);
      const name = t.stageName || t.artisticName || t.fullName || '';
      if (email) {
        pushEntry(name, email, 'Talento', t.id || null);
      }
    });
  }

  return suggestions;
}

export default function QuickComposeModal({
  isOpen,
  onClose,
  talents = [],
  contactsData = {},
  packages = [],
  userEmail = '',
  enviosSettings = DEFAULT_ENVIOS_SETTINGS,
  onDispatchLogged,
  initialRecipient = null,
}) {
  const { user } = useAuth();
  const [recipientQuery, setRecipientQuery] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [selectedTalentId, setSelectedTalentId] = useState(null);
  const [selectedPackageToken, setSelectedPackageToken] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [expectsReply, setExpectsReply] = useState(true);
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);
  const [copiedReplyTo, setCopiedReplyTo] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);

  const suggestionsRef = useRef(null);

  const allSuggestions = useMemo(
    () => buildRecipientSuggestions(contactsData, talents),
    [contactsData, talents]
  );

  const activePackages = useMemo(
    () =>
      Array.isArray(packages)
        ? packages.filter((p) => p && p.isDeleted !== true)
        : [],
    [packages]
  );

  const filteredSuggestions = useMemo(() => {
    const q = stripEmojis(recipientQuery).trim().toLowerCase();
    if (!q) return allSuggestions.slice(0, 8);
    return allSuggestions
      .filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.email.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [allSuggestions, recipientQuery]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialRecipient) {
      const name = toBrazilianTitleCase(initialRecipient.name || '');
      const email = String(initialRecipient.email || '').trim();
      setRecipientName(name);
      setRecipientEmail(email);
      setRecipientQuery(email || name);
      setSelectedTalentId(initialRecipient.talentId || null);
    } else {
      setRecipientName('');
      setRecipientEmail('');
      setRecipientQuery('');
      setSelectedTalentId(null);
    }
    setSelectedPackageToken('');
    setSubject('');
    setBody('');
    setExpectsReply(
      Boolean(enviosSettings?.links?.defaultPackageExpectsReply ?? true)
    );
    setIsSuggestionsOpen(false);
    setCopiedReplyTo(false);
    setCopiedMessage(false);
  }, [isOpen, initialRecipient, enviosSettings]);

  useEffect(() => {
    if (!isSuggestionsOpen) return undefined;
    const handleOutside = (e) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(e.target)
      ) {
        setIsSuggestionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isSuggestionsOpen]);

  if (!isOpen) return null;

  const resolvedToEmail = (recipientEmail || recipientQuery).trim();
  const resolvedRecipientDisplay =
    recipientName ||
    (resolvedToEmail.includes('@')
      ? toBrazilianTitleCase(resolvedToEmail.split('@')[0].replace(/[._-]+/g, ' '))
      : toBrazilianTitleCase(resolvedToEmail)) ||
    'Destinatário';

  const handleSelectSuggestion = (item) => {
    setRecipientName(item.name);
    setRecipientEmail(item.email || '');
    setRecipientQuery(item.email || item.name);
    setSelectedTalentId(item.talentId || null);
    setIsSuggestionsOpen(false);
  };

  const handleToggleExpectsReply = (nextChecked) => {
    const nextVal = Boolean(nextChecked);
    setExpectsReply(nextVal);
    setBody((prev) =>
      applyReplyNoticeToBody(prev, {
        expectsReply: nextVal,
        replyToEmail: userEmail,
      })
    );
  };

  const handlePackageSelect = (token) => {
    setSelectedPackageToken(token);
    if (!token) return;
    const pkg = activePackages.find(
      (p) => String(p.token || p.id) === String(token)
    );
    if (!pkg) return;

    const url = buildPackagePublicUrl(pkg.token || pkg.id);
    const typesLabel = formatPackageTypesLabel(pkg);
    if (!subject.trim()) {
      setSubject(`Pacote de Casting — ${pkg.title || 'Seleção Évora Models'}`);
    }
    if (pkg.clientName && !recipientQuery.trim()) {
      const clientTitle = toBrazilianTitleCase(pkg.clientName);
      setRecipientName(clientTitle);
      setRecipientQuery(pkg.clientEmail || clientTitle);
      if (pkg.clientEmail) setRecipientEmail(pkg.clientEmail);
    }

    const linkLine = `Acesse o pacote "${pkg.title || 'Casting'}" (${typesLabel}):\n${url}`;
    const defaultIntro =
      String(enviosSettings?.templates?.packageIntro || '').trim() ||
      'Olá!\n\nPreparamos uma seleção especial de talentos para avaliação.';
    const defaultSignature = String(
      enviosSettings?.templates?.signature || ''
    ).trim();
    const shouldIncludeReplyNotice =
      expectsReply &&
      Boolean(enviosSettings?.links?.includeReplyNoticeByDefault ?? true);

    setBody((prev) => {
      const trimmed = prev.trim();
      const baseText = trimmed.includes(url)
        ? prev
        : trimmed
        ? `${trimmed}\n\n${linkLine}`
        : `${defaultIntro}\n\n${linkLine}${defaultSignature ? `\n\n${defaultSignature}` : ''}`;
      return applyReplyNoticeToBody(baseText, {
        expectsReply: shouldIncludeReplyNotice,
        replyToEmail: userEmail,
      });
    });
  };

  const handleCopyReplyTo = async () => {
    if (!userEmail) return;
    const ok = await copyTextToClipboard(userEmail);
    if (ok) {
      setCopiedReplyTo(true);
      setTimeout(() => setCopiedReplyTo(false), 2000);
    }
  };

  const recordDispatchLog = async (channelLabel) => {
    const cleanSubject = stripEmojis(subject).trim() || 'Comunicação direta';
    const cleanBody = stripEmojis(body).trim();
    const category = selectedPackageToken ? 'pacotes' : 'avisos';

    if (selectedPackageToken) {
      try {
        await markPackageAsSent(selectedPackageToken, {
          channel: channelLabel,
          user,
        });
      } catch {
        // Package promotion failure must never block email launch
      }
    }

    try {
      await logActivity({
        action: 'dispatch_logged',
        talentId: selectedTalentId || '',
        talentName: resolvedRecipientDisplay,
        talentCode: channelLabel,
        details: `${channelLabel}: ${cleanSubject}`,
        packageToken: selectedPackageToken || '',
        dispatchMeta: {
          category,
          channel: channelLabel,
          recipientName: resolvedRecipientDisplay,
          recipientEmail: resolvedToEmail,
          subject: cleanSubject,
          replyTo: expectsReply ? userEmail || '' : '',
          expectsReply: Boolean(expectsReply),
          status: 'enviado',
          packageToken: selectedPackageToken || null,
          talentId: selectedTalentId || null,
          bodyPreview: cleanBody.slice(0, 600),
        },
      });
    } catch {
      // Audit log failure must never block email launch
    }
  };

  const handleOpenGmail = async () => {
    if (isLaunching) return;
    setIsLaunching(true);
    const gmailUrl = buildGmailComposeUrl({
      to: resolvedToEmail,
      subject,
      body,
    });
    window.open(gmailUrl, '_blank', 'noopener,noreferrer');
    await recordDispatchLog('Gmail');
    setIsLaunching(false);
    if (onDispatchLogged) {
      onDispatchLogged({
        title: 'Composição aberta no Gmail',
        subtitle: resolvedToEmail
          ? `Destinatário: ${resolvedToEmail}`
          : 'Preencha o destinatário diretamente no Gmail.',
      });
    }
    onClose();
  };

  const handleOpenDefaultMail = async () => {
    if (isLaunching) return;
    setIsLaunching(true);
    const mailtoUrl = buildMailtoUrl({
      to: resolvedToEmail,
      subject,
      body,
    });
    window.location.href = mailtoUrl;
    await recordDispatchLog('App de e-mail');
    setIsLaunching(false);
    if (onDispatchLogged) {
      onDispatchLogged({
        title: 'App de e-mail padrão acionado',
        subtitle: resolvedToEmail
          ? `Destinatário: ${resolvedToEmail}`
          : 'Rascunho aberto no cliente de e-mail.',
      });
    }
    onClose();
  };

  const handleCopyMessage = async () => {
    const formatted = formatCopyableEmailMessage({
      to: resolvedToEmail,
      subject,
      body,
      replyTo: expectsReply ? userEmail : '',
      expectsReply,
    });
    if (!formatted) return;
    const ok = await copyTextToClipboard(formatted);
    if (ok) {
      setCopiedMessage(true);
      setTimeout(() => setCopiedMessage(false), 2200);
      if (onDispatchLogged) {
        onDispatchLogged({
          title: 'Mensagem copiada',
          subtitle: 'Mensagem copiada para a área de transferência.',
        });
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-content-fade"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#141417] border border-[#27272A] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#27272A] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
              <Send className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-xl font-semibold text-[#FAFAFA] truncate">
                Novo envio rápido
              </h2>
              <p className="text-xs text-[#A1A1AA] truncate">
                Abra no Gmail ou no seu app de e-mail sem precisar conectar conta
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de envio"
            className="p-2 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto">
          {/* Reply-To / No-Reply Banner & Toggle */}
          <div className="space-y-2.5">
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0 text-xs">
                <Mail className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
                {expectsReply ? (
                  <>
                    <span className="text-[#A1A1AA] shrink-0">
                      Reply-To do booker:
                    </span>
                    <span className="font-medium text-[#F4F4F5] truncate">
                      {userEmail || 'Não configurado'}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[#A1A1AA] shrink-0">Retorno:</span>
                    <span className="font-medium text-[#F4F4F5] truncate">
                      Sem resposta (No-Reply)
                    </span>
                  </>
                )}
              </div>
              {expectsReply && userEmail && (
                <button
                  type="button"
                  onClick={handleCopyReplyTo}
                  title="Copiar e-mail Reply-To"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#27272A] text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0"
                >
                  {copiedReplyTo ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <label className="bg-[#09090B] border border-[#27272A] hover:border-zinc-600 rounded-xl px-3.5 py-2.5 flex items-start gap-3 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={expectsReply}
                onChange={(e) => handleToggleExpectsReply(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-zinc-600 bg-[#141417] accent-[#FAFAFA] cursor-pointer shrink-0"
              />
              <div className="min-w-0">
                <span className="block text-xs font-medium text-[#F4F4F5]">
                  Espera receber resposta?
                </span>
                <span className="block text-[11px] text-[#A1A1AA] mt-0.5 leading-snug">
                  {expectsReply
                    ? 'Convida o destinatário a responder para o seu e-mail e conta em Aguardando retorno.'
                    : 'Comunicado informativo (No-Reply) — não solicita resposta e não conta em Aguardando retorno.'}
                </span>
              </div>
            </label>
          </div>

          {/* Recipient with Autocomplete */}
          <div ref={suggestionsRef} className="relative space-y-1.5">
            <label className="block text-xs font-medium text-zinc-200">
              Destinatário (e-mail ou contato)
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={recipientQuery}
                onFocus={() => setIsSuggestionsOpen(true)}
                onChange={(e) => {
                  const val = stripEmojis(e.target.value);
                  setRecipientQuery(val);
                  setRecipientEmail(val.includes('@') ? val.trim() : '');
                  setRecipientName('');
                  setSelectedTalentId(null);
                  setIsSuggestionsOpen(true);
                }}
                placeholder="Digite o e-mail ou busque em Contatos / Talentos"
                className="w-full pl-9 pr-3 py-2.5 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
              />
            </div>

            {isSuggestionsOpen && filteredSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-[#141417] border border-[#27272A] rounded-xl shadow-2xl max-h-52 overflow-y-auto divide-y divide-[#27272A]/60">
                {filteredSuggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSuggestion(item)}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-white/[0.04] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#F4F4F5] truncate">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[#A1A1AA] truncate">
                        {item.email || 'Sem e-mail cadastrado'}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] text-[#A1A1AA] shrink-0">
                      {item.source === 'Talento' ? (
                        <Sparkles className="w-2.5 h-2.5" />
                      ) : (
                        <User className="w-2.5 h-2.5" />
                      )}
                      <span>{item.source}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Optional Linked Package */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-200">
              Vincular Pacote de Casting (opcional)
            </label>
            <div className="relative">
              <Package className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedPackageToken}
                onChange={(e) => handlePackageSelect(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] outline-none cursor-pointer"
              >
                <option value="">Nenhum pacote vinculado</option>
                {activePackages.map((pkg) => (
                  <option key={pkg.token || pkg.id} value={pkg.token || pkg.id}>
                    {toBrazilianTitleCase(pkg.clientName || 'Cliente')} —{' '}
                    {pkg.title || 'Pacote'} ({formatPackageTypesLabel(pkg)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Subject */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-200">
              Assunto
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(stripEmojis(e.target.value))}
              placeholder="Ex.: Seleção de Talentos — Campanha Verão"
              className="w-full px-3.5 py-2.5 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
            />
          </div>

          {/* Body */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-200">
              Mensagem / Link do pacote
            </label>
            <textarea
              rows={5}
              value={body}
              onChange={(e) => setBody(stripEmojis(e.target.value))}
              placeholder="Escreva a mensagem ou selecione um pacote acima para inserir o link automaticamente..."
              className="w-full px-3.5 py-2.5 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none resize-y leading-relaxed"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[#27272A] bg-[#09090B]/50 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handleCopyMessage}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
          >
            {copiedMessage ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Mensagem copiada</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#A1A1AA]" />
                <span>Copiar mensagem</span>
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isLaunching}
              onClick={handleOpenDefaultMail}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <Mail className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>App de e-mail padrão</span>
            </button>

            <button
              type="button"
              disabled={isLaunching}
              onClick={handleOpenGmail}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Abrir no Gmail</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
