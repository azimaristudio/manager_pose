import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  MessageCircle,
  Package,
  RotateCcw,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  PACKAGE_STATUS_META,
  PACKAGE_TYPES,
  buildPackagePublicUrl,
  buildPackageWhatsappUrl,
  formatPackageDateTime,
  getPackageTrashRemainingDays,
  getPackageTypes,
  markPackageAsSent,
  markPackageReviewed,
} from '../../services/packagesService';
import SmartImage from '../ui/SmartImage';

export default function PackageEvaluationModal({
  isOpen,
  pkg,
  onClose,
  onMarkedReviewed,
  onOpenTalent,
  onRestorePackage,
  onConfirmPermanentDelete,
  isRestoring = false,
}) {
  const { user, isAdmin } = useAuth();
  const [isReviewing, setIsReviewing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setCopied(false);
    setErrorMsg('');
    setIsReviewing(false);
  }, [pkg?.token, pkg?.id, isOpen]);

  if (!isOpen || !pkg) return null;

  const token = pkg.token || pkg.id;
  const publicUrl = buildPackagePublicUrl(token);
  const pkgTypes = getPackageTypes(pkg);
  const statusMeta =
    PACKAGE_STATUS_META[pkg.status] || PACKAGE_STATUS_META.awaiting_client;

  const talents = Array.isArray(pkg.talents) ? pkg.talents : [];
  const selectedIdSet = new Set(
    Array.isArray(pkg.clientSelection?.selectedTalentIds)
      ? pkg.clientSelection.selectedTalentIds.map(String)
      : []
  );

  const selectedTalents = talents.filter((t) =>
    selectedIdSet.has(String(t.talentId))
  );
  const unselectedTalents = talents.filter(
    (t) => !selectedIdSet.has(String(t.talentId))
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleMarkReviewed = async () => {
    if (isReviewing) return;
    setIsReviewing(true);
    setErrorMsg('');
    try {
      await markPackageReviewed(pkg);
      onMarkedReviewed?.(pkg);
      onClose?.();
    } catch (err) {
      setErrorMsg(
        err?.message || 'Não foi possível marcar este pacote como revisado.'
      );
    } finally {
      setIsReviewing(false);
    }
  };

  const showMarkReviewedBtn =
    !pkg.isDeleted &&
    (pkg.needsBookerReview === true || pkg.status === 'client_responded');

  const isTrashed = pkg.isDeleted === true;
  const remainingDays = isTrashed ? getPackageTrashRemainingDays(pkg) : null;
  const remainingLabel =
    remainingDays === null
      ? '15 dias'
      : remainingDays <= 0
      ? 'hoje'
      : remainingDays === 1
      ? '1 dia'
      : `${remainingDays} dias`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-content-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pkg-eval-title"
    >
      <div
        className="w-[calc(100vw-2rem)] sm:w-full max-w-2xl max-h-[92vh] flex flex-col min-w-0 bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-[#27272A] shrink-0 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
              <Package className="w-4 h-4" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="pkg-eval-title"
                  className="font-serif text-xl font-medium text-[#F4F4F5] tracking-tight"
                >
                  {pkg.title}
                </h2>
                {pkgTypes.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] font-semibold uppercase tracking-wider text-[#F4F4F5]"
                  >
                    {PACKAGE_TYPES[t]?.label || t}
                  </span>
                ))}
                {isTrashed ? (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-300 border border-dashed border-rose-500/45 text-[10px] font-medium">
                    Lixeira
                  </span>
                ) : (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusMeta.badgeClass}`}
                  >
                    {statusMeta.label}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#A1A1AA]">
                Cliente: <strong className="text-[#F4F4F5]">{pkg.clientName}</strong>{' '}
                • {talents.length}{' '}
                {talents.length === 1 ? 'talento' : 'talentos'}
                {pkg.clientSelection?.submittedAt
                  ? ` • Respondido em ${formatPackageDateTime(
                      pkg.clientSelection.submittedAt
                    )}`
                  : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar avaliação do pacote"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Deletion Review Banner (15-day Trash Quarantine) */}
        {isTrashed && (onRestorePackage || onConfirmPermanentDelete) && (
          <div className="px-5 sm:px-6 py-3 bg-[#141417] border-b border-[#27272A] shrink-0">
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-medium text-red-400 leading-snug">
                    Exclusão solicitada por {pkg.deletedBy || 'Booker'} — revise
                    os dados abaixo. Remoção definitiva automática em{' '}
                    <span className="font-semibold tabular-nums">
                      {remainingLabel}
                    </span>
                    .
                  </p>
                  {!isAdmin && onConfirmPermanentDelete && (
                    <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                      Apenas administradores podem confirmar a exclusão
                      definitiva imediata. Caso não seja restaurado, o pacote
                      aguardará o prazo de 15 dias.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {onRestorePackage && (
                  <button
                    type="button"
                    disabled={isRestoring}
                    onClick={() => onRestorePackage(pkg)}
                    className="theme-dark-preserve inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-medium transition-colors cursor-pointer shrink-0"
                  >
                    {isRestoring ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Restaurando...</span>
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restaurar</span>
                      </>
                    )}
                  </button>
                )}
                {onConfirmPermanentDelete &&
                  (isAdmin ? (
                    <button
                      type="button"
                      disabled={isRestoring}
                      onClick={() => onConfirmPermanentDelete(pkg)}
                      className="theme-dark-preserve inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-medium transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Confirmar exclusão</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      title="Apenas administradores podem confirmar a exclusão definitiva imediata."
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#71717A] opacity-60 cursor-not-allowed text-xs font-medium shrink-0"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Confirmar exclusão</span>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-5">
          {errorMsg && (
            <div className="bg-red-500/10 border border-red-500/35 rounded-xl px-3.5 py-2.5 text-xs text-red-400">
              {errorMsg}
            </div>
          )}

          {/* Share quick bar (hidden for trashed packages) */}
          {!isTrashed && (
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[#A1A1AA] truncate min-w-0 flex-1">
                {publicUrl}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3 text-[#A1A1AA]" />
                  )}
                  <span>{copied ? 'Copiado' : 'Copiar'}</span>
                </button>

                <a
                  href={buildPackageWhatsappUrl(pkg)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    markPackageAsSent(pkg, {
                      channel: 'WhatsApp',
                      user,
                    }).catch(() => {});
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5]"
                >
                  <MessageCircle className="w-3 h-3 text-emerald-400" />
                  <span>WhatsApp</span>
                </a>

                <a
                  href={publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5]"
                >
                  <ExternalLink className="w-3 h-3 text-[#A1A1AA]" />
                  <span>Prévia</span>
                </a>
              </div>
            </div>
          )}

          {/* Client Note */}
          {pkg.clientSelection && (
            <div className="bg-sky-500/10 border border-sky-500/30 rounded-xl p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-sky-300">
                  Resposta de {pkg.clientSelection.clientContactName || pkg.clientName}
                </span>
                <span className="text-[11px] text-sky-300/80 tabular-nums">
                  {selectedTalents.length} de {talents.length} selecionados
                </span>
              </div>
              {pkg.clientSelection.clientNote && (
                <p className="text-xs text-[#F4F4F5] leading-relaxed">
                  &ldquo;{pkg.clientSelection.clientNote}&rdquo;
                </p>
              )}
            </div>
          )}

          {/* Selected Talents */}
          {pkg.clientSelection ? (
            <>
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Selecionados pelo cliente ({selectedTalents.length})
                </h3>
                {selectedTalents.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {selectedTalents.map((t) => (
                      <div
                        key={t.talentId}
                        className="bg-emerald-500/5 border border-emerald-500/30 rounded-xl p-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-[#09090B] border border-[#27272A] overflow-hidden flex items-center justify-center shrink-0">
                            {t.coverPhoto ? (
                              <SmartImage
                                src={t.coverPhoto}
                                alt={t.nomeArtistico}
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <User className="w-4 h-4 text-[#71717A]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#F4F4F5] truncate">
                              {t.nomeArtistico}
                            </p>
                            <p className="text-[11px] text-[#A1A1AA] truncate">
                              {t.codigo || `${t.mediaItems?.length || 0} mídias`}
                            </p>
                          </div>
                        </div>

                        {onOpenTalent && (
                          <button
                            type="button"
                            onClick={() => onOpenTalent(t.talentId)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] cursor-pointer shrink-0"
                          >
                            Ver perfil
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#71717A]">
                    Nenhum talento selecionado.
                  </p>
                )}
              </div>

              {unselectedTalents.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#27272A]">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                    Não selecionados ({unselectedTalents.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {unselectedTalents.map((t) => (
                      <div
                        key={t.talentId}
                        className="bg-[#09090B] border border-[#27272A] rounded-xl p-2.5 flex items-center justify-between gap-2.5 opacity-75"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-[#141417] border border-[#27272A] overflow-hidden flex items-center justify-center shrink-0">
                            {t.coverPhoto ? (
                              <SmartImage
                                src={t.coverPhoto}
                                alt={t.nomeArtistico}
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <User className="w-3.5 h-3.5 text-[#71717A]" />
                            )}
                          </div>
                          <span className="text-xs text-[#A1A1AA] truncate">
                            {t.nomeArtistico}
                          </span>
                        </div>
                        {onOpenTalent && (
                          <button
                            type="button"
                            onClick={() => onOpenTalent(t.talentId)}
                            className="text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5] underline cursor-pointer shrink-0"
                          >
                            Perfil
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Talentos incluídos ({talents.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {talents.map((t) => (
                  <div
                    key={t.talentId}
                    className="bg-[#09090B] border border-[#27272A] rounded-xl p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-[#141417] border border-[#27272A] overflow-hidden flex items-center justify-center shrink-0">
                        {t.coverPhoto ? (
                          <SmartImage
                            src={t.coverPhoto}
                            alt={t.nomeArtistico}
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <User className="w-4 h-4 text-[#71717A]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F4F4F5] truncate">
                          {t.nomeArtistico}
                        </p>
                        <p className="text-[11px] text-[#71717A]">
                          {t.mediaItems?.length || 0} mídias
                        </p>
                      </div>
                    </div>

                    {onOpenTalent && (
                      <button
                        type="button"
                        onClick={() => onOpenTalent(t.talentId)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] cursor-pointer shrink-0"
                      >
                        Ver perfil
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 bg-[#141417] border-t border-[#27272A] flex flex-wrap items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
          >
            Fechar
          </button>

          {showMarkReviewedBtn && (
            <button
              type="button"
              disabled={isReviewing}
              onClick={handleMarkReviewed}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-60 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              {isReviewing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>
                {isReviewing ? 'Confirmando...' : 'Marcar como revisado'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
