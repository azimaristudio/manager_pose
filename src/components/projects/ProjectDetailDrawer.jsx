import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Loader2,
  Package,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  PROJECT_STATUS_META,
  PROJECT_STATUS_OPTIONS,
  computeProjectProgress,
  deleteProject,
  formatProjectDateBr,
  getProjectTalentInitials,
  resolveProjectTalentName,
  resolveProjectTalentPhoto,
  updateProject,
} from '../../services/projectsService';
import { stripEmojis } from '../../utils/fichaValidation';
import SmartImage from '../ui/SmartImage';

const DRAWER_TRANSITION_MS = 280;

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

export default function ProjectDetailDrawer({
  project,
  isOpen,
  onClose,
  onEdit,
  onDeleted,
  talents = [],
  packages = [],
}) {
  const { user } = useAuth();

  const [renderedProject, setRenderedProject] = useState(project || null);
  const [isMounted, setIsMounted] = useState(Boolean(isOpen && project));
  const [isVisible, setIsVisible] = useState(false);
  const closeTimerRef = useRef(null);
  const enterRafRef = useRef(null);

  const [newDeliverable, setNewDeliverable] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [savingDeliverable, setSavingDeliverable] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showLinkTalents, setShowLinkTalents] = useState(false);
  const [showLinkPackages, setShowLinkPackages] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const clearAnimationHandles = useCallback(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (enterRafRef.current !== null) {
      cancelAnimationFrame(enterRafRef.current);
      enterRafRef.current = null;
    }
  }, []);

  useEffect(() => clearAnimationHandles, [clearAnimationHandles]);

  useEffect(() => {
    if (isOpen && project) {
      clearAnimationHandles();
      setRenderedProject(project);
      setIsMounted(true);

      if (prefersReducedMotion()) {
        setIsVisible(true);
        return undefined;
      }

      enterRafRef.current = requestAnimationFrame(() => {
        enterRafRef.current = requestAnimationFrame(() => {
          enterRafRef.current = null;
          setIsVisible(true);
        });
      });
      return undefined;
    }

    if (!isOpen && isMounted) {
      clearAnimationHandles();
      setIsVisible(false);
      const delay = prefersReducedMotion() ? 0 : DRAWER_TRANSITION_MS;
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        setIsMounted(false);
        setRenderedProject(null);
      }, delay);
    }

    return undefined;
  }, [isOpen, project, isMounted, clearAnimationHandles]);

  const requestClose = useCallback(() => {
    clearAnimationHandles();

    if (prefersReducedMotion()) {
      setIsVisible(false);
      setIsMounted(false);
      setRenderedProject(null);
      onClose?.();
      return;
    }

    setIsVisible(false);
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      setIsMounted(false);
      setRenderedProject(null);
      onClose?.();
    }, DRAWER_TRANSITION_MS);
  }, [clearAnimationHandles, onClose]);

  useEffect(() => {
    if (!isMounted || !isVisible) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMounted, isVisible, requestClose]);

  useEffect(() => {
    setNewDeliverable('');
    setConfirmingDelete(false);
    setShowLinkTalents(false);
    setShowLinkPackages(false);
    setErrorMsg('');
  }, [project?.id, isOpen]);

  const talentsById = useMemo(() => {
    const map = new Map();
    if (Array.isArray(talents)) {
      talents.forEach((t) => {
        if (t?.id) map.set(String(t.id), t);
      });
    }
    return map;
  }, [talents]);

  const packagesByToken = useMemo(() => {
    const map = new Map();
    if (Array.isArray(packages)) {
      packages.forEach((p) => {
        const key = String(p?.token || p?.id || '');
        if (key && p?.isDeleted !== true) map.set(key, p);
      });
    }
    return map;
  }, [packages]);

  const safeAllTalents = useMemo(() => {
    if (!Array.isArray(talents)) return [];
    return talents
      .filter((t) => t && t.id && t.isDeleted !== true)
      .sort((a, b) =>
        resolveProjectTalentName(a).localeCompare(
          resolveProjectTalentName(b),
          'pt-BR'
        )
      );
  }, [talents]);

  const safeAllPackages = useMemo(
    () =>
      Array.isArray(packages)
        ? packages.filter((p) => p && (p.token || p.id) && p.isDeleted !== true)
        : [],
    [packages]
  );

  const activeProject = project || renderedProject;
  if (!isMounted || !activeProject) return null;

  const statusMeta =
    PROJECT_STATUS_META[activeProject.status] || PROJECT_STATUS_META.ATIVO;
  const progress = computeProjectProgress(activeProject);
  const deliverables = Array.isArray(activeProject.deliverables)
    ? activeProject.deliverables
    : [];
  const linkedTalentIds = Array.isArray(activeProject.linkedTalentIds)
    ? activeProject.linkedTalentIds
    : [];
  const linkedPackageTokens = Array.isArray(activeProject.linkedPackageTokens)
    ? activeProject.linkedPackageTokens
    : [];

  const handleStatusChange = async (nextStatus) => {
    setUpdatingStatus(true);
    setErrorMsg('');
    try {
      await updateProject(activeProject.id, { status: nextStatus }, user);
    } catch (err) {
      console.error('Erro ao atualizar status:', err);
      setErrorMsg('Não foi possível atualizar o status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleToggleDeliverable = async (deliverableId) => {
    const nextDeliverables = deliverables.map((d) =>
      d.id === deliverableId ? { ...d, done: !d.done } : d
    );
    setErrorMsg('');
    try {
      await updateProject(
        activeProject.id,
        { deliverables: nextDeliverables },
        user
      );
    } catch (err) {
      console.error('Erro ao atualizar entrega:', err);
      setErrorMsg('Não foi possível atualizar a entrega.');
    }
  };

  const handleAddDeliverable = async (e) => {
    e.preventDefault();
    const clean = stripEmojis(newDeliverable).trim();
    if (!clean) return;

    setSavingDeliverable(true);
    setErrorMsg('');
    const nextDeliverables = [
      ...deliverables,
      {
        id: `deliv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: clean,
        done: false,
      },
    ];
    try {
      await updateProject(
        activeProject.id,
        { deliverables: nextDeliverables },
        user
      );
      setNewDeliverable('');
    } catch (err) {
      console.error('Erro ao adicionar entrega:', err);
      setErrorMsg('Não foi possível adicionar a entrega.');
    } finally {
      setSavingDeliverable(false);
    }
  };

  const handleRemoveDeliverable = async (deliverableId) => {
    const nextDeliverables = deliverables.filter((d) => d.id !== deliverableId);
    setErrorMsg('');
    try {
      await updateProject(
        activeProject.id,
        { deliverables: nextDeliverables },
        user
      );
    } catch (err) {
      console.error('Erro ao remover entrega:', err);
      setErrorMsg('Não foi possível remover a entrega.');
    }
  };

  const handleToggleTalentLink = async (talentId) => {
    const idStr = String(talentId);
    const nextIds = linkedTalentIds.includes(idStr)
      ? linkedTalentIds.filter((id) => id !== idStr)
      : [...linkedTalentIds, idStr];
    setErrorMsg('');
    try {
      await updateProject(
        activeProject.id,
        { linkedTalentIds: nextIds },
        user
      );
    } catch (err) {
      console.error('Erro ao vincular talento:', err);
      setErrorMsg('Não foi possível atualizar os talentos vinculados.');
    }
  };

  const handleTogglePackageLink = async (token) => {
    const tokenStr = String(token);
    const nextTokens = linkedPackageTokens.includes(tokenStr)
      ? linkedPackageTokens.filter((t) => t !== tokenStr)
      : [...linkedPackageTokens, tokenStr];
    setErrorMsg('');
    try {
      await updateProject(
        activeProject.id,
        { linkedPackageTokens: nextTokens },
        user
      );
    } catch (err) {
      console.error('Erro ao vincular pacote:', err);
      setErrorMsg('Não foi possível atualizar os pacotes vinculados.');
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    setErrorMsg('');
    try {
      await deleteProject(activeProject.id);
      onDeleted?.(activeProject.id);
      requestClose();
    } catch (err) {
      console.error('Erro ao excluir projeto:', err);
      setErrorMsg('Não foi possível excluir o projeto.');
    } finally {
      setDeleting(false);
    }
  };

  const startFormatted = formatProjectDateBr(activeProject.startDate);
  const endFormatted = formatProjectDateBr(activeProject.endDate);
  const timelineLabel =
    startFormatted && endFormatted
      ? `${startFormatted} até ${endFormatted}`
      : startFormatted || endFormatted || 'Datas a definir';

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm transition-opacity duration-[280ms] ease-out motion-reduce:transition-none ${
        isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes de ${activeProject.name || 'projeto'}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <aside
        className={`w-full max-w-2xl h-full bg-[#141417] border-l border-[#27272A] shadow-2xl flex flex-col overflow-hidden transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform ${
          isVisible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Drawer Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#27272A] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${statusMeta.badgeClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                {statusMeta.label}
              </span>
              {activeProject.clientName && (
                <span className="text-xs text-[#A1A1AA] truncate">
                  {activeProject.clientName}
                </span>
              )}
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F4F4F5] tracking-tight truncate">
              {activeProject.name || 'Projeto sem nome'}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onEdit?.(activeProject)}
              title="Editar projeto"
              className="p-2 rounded-lg border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete((prev) => !prev)}
              title="Excluir projeto"
              className="p-2 rounded-lg border border-[#27272A] text-[#A1A1AA] hover:text-rose-400 hover:border-rose-500/40 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={requestClose}
              aria-label="Fechar detalhes"
              className="p-2 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
              {errorMsg}
            </div>
          )}

          {confirmingDelete && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-rose-400">
                  Confirmar exclusão do projeto?
                </p>
                <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                  Esta ação remove o registro permanentemente do Firestore.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  disabled={deleting}
                  className="px-3 py-1.5 rounded-lg border border-[#27272A] text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Excluir
                </button>
              </div>
            </div>
          )}

          {/* Status & Meta Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#27272A] bg-[#09090B]/60 p-4 space-y-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                Alterar Status
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={activeProject.status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  disabled={updatingStatus}
                  className="w-full px-3 py-2 rounded-lg bg-[#141417] border border-[#27272A] text-xs font-medium text-[#F4F4F5] focus:outline-none focus:border-[#FAFAFA]/50"
                >
                  {PROJECT_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {updatingStatus && (
                  <Loader2 className="w-4 h-4 animate-spin text-[#A1A1AA] shrink-0" />
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[#27272A] bg-[#09090B]/60 p-4 space-y-1.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                Cronograma
              </span>
              <p className="text-xs font-medium text-[#F4F4F5] inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#A1A1AA]" />
                {timelineLabel}
              </p>
              <div className="text-[11px] text-[#A1A1AA] flex flex-wrap gap-x-3 gap-y-1 pt-0.5">
                {activeProject.responsibleBooker && (
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="w-3 h-3" />
                    {activeProject.responsibleBooker}
                  </span>
                )}
                {activeProject.producer && (
                  <span>Produtor: {activeProject.producer}</span>
                )}
              </div>
            </div>
          </div>

          {activeProject.description && (
            <div className="rounded-xl border border-[#27272A] bg-[#09090B]/60 p-4 space-y-1.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                Briefing / Observações
              </span>
              <p className="text-xs text-[#F4F4F5] whitespace-pre-line leading-relaxed">
                {activeProject.description}
              </p>
            </div>
          )}

          {/* Progresso e Entregas */}
          <div className="rounded-xl border border-[#27272A] bg-[#09090B]/60 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Entregas & Progresso
              </span>
              <span className="text-xs font-semibold text-[#F4F4F5] tabular-nums">
                {progress}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-[#27272A] overflow-hidden">
              <div
                className="h-full bg-[#FAFAFA] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>

            {deliverables.length === 0 ? (
              <p className="text-xs text-[#71717A]">
                Nenhuma entrega cadastrada ainda. Adicione etapas abaixo para
                acompanhar o progresso.
              </p>
            ) : (
              <ul className="space-y-2">
                {deliverables.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#141417] border border-[#27272A]"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleDeliverable(item.id)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      {item.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-[#71717A] shrink-0" />
                      )}
                      <span
                        className={`text-xs truncate ${
                          item.done
                            ? 'line-through text-[#71717A]'
                            : 'text-[#F4F4F5]'
                        }`}
                      >
                        {item.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveDeliverable(item.id)}
                      aria-label="Remover entrega"
                      className="text-[#71717A] hover:text-rose-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={handleAddDeliverable} className="flex gap-2">
              <input
                type="text"
                value={newDeliverable}
                onChange={(e) =>
                  setNewDeliverable(stripEmojis(e.target.value))
                }
                placeholder="Nova entrega..."
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#141417] border border-[#27272A] text-base sm:text-xs text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/50"
              />
              <button
                type="submit"
                disabled={savingDeliverable || !newDeliverable.trim()}
                className="px-3 py-2 rounded-lg bg-[#27272A] hover:bg-[#3F3F46] text-xs font-medium text-[#F4F4F5] inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
              >
                {savingDeliverable ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                Adicionar
              </button>
            </form>
          </div>

          {/* Talentos Vinculados */}
          <div className="rounded-xl border border-[#27272A] bg-[#09090B]/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                Elenco / Talentos ({linkedTalentIds.length})
              </span>
              <button
                type="button"
                onClick={() => setShowLinkTalents((prev) => !prev)}
                className="text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
              >
                {showLinkTalents ? 'Concluir' : 'Gerenciar'}
              </button>
            </div>

            {linkedTalentIds.length === 0 ? (
              <p className="text-xs text-[#71717A]">
                Nenhum talento associado a este projeto.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {linkedTalentIds.map((tId) => {
                  const talent = talentsById.get(String(tId));
                  const displayName = talent
                    ? resolveProjectTalentName(talent)
                    : `Talento (${tId})`;
                  const photoUrl = talent
                    ? resolveProjectTalentPhoto(talent)
                    : '';
                  const initials = getProjectTalentInitials(displayName);
                  return (
                    <div
                      key={tId}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#141417] border border-[#27272A]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-full overflow-hidden bg-[#27272A] shrink-0">
                          <SmartImage
                            src={photoUrl}
                            alt={displayName}
                            fallback={
                              <div className="w-full h-full flex items-center justify-center bg-[#27272A] text-[#F4F4F5] text-[10px] font-semibold uppercase select-none">
                                {initials}
                              </div>
                            }
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="text-xs font-medium text-[#F4F4F5] truncate">
                          {displayName}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleTalentLink(tId)}
                        title="Desvincular"
                        className="text-[#71717A] hover:text-rose-400 p-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {showLinkTalents && safeAllTalents.length > 0 && (
              <div className="pt-2 border-t border-[#27272A] max-h-40 overflow-y-auto space-y-1">
                {safeAllTalents.slice(0, 30).map((t) => {
                  const idStr = String(t.id);
                  const linked = linkedTalentIds.includes(idStr);
                  return (
                    <button
                      key={idStr}
                      type="button"
                      onClick={() => handleToggleTalentLink(idStr)}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[#141417] text-xs text-left text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                    >
                      <span className="truncate">
                        {resolveProjectTalentName(t)}
                      </span>
                      {linked && (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pacotes Vinculados */}
          <div className="rounded-xl border border-[#27272A] bg-[#09090B]/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] inline-flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5" />
                Pacotes Vinculados ({linkedPackageTokens.length})
              </span>
              <button
                type="button"
                onClick={() => setShowLinkPackages((prev) => !prev)}
                className="text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
              >
                {showLinkPackages ? 'Concluir' : 'Gerenciar'}
              </button>
            </div>

            {linkedPackageTokens.length === 0 ? (
              <p className="text-xs text-[#71717A]">
                Nenhum pacote de casting vinculado.
              </p>
            ) : (
              <div className="space-y-2">
                {linkedPackageTokens.map((token) => {
                  const pkg = packagesByToken.get(String(token));
                  const title = pkg
                    ? stripEmojis(
                        pkg.title || pkg.clientName || 'Pacote sem título'
                      ).trim()
                    : `Pacote (${token})`;
                  const talentsCount = Array.isArray(pkg?.talents)
                    ? pkg.talents.length
                    : Array.isArray(pkg?.talentIds)
                    ? pkg.talentIds.length
                    : 0;
                  return (
                    <div
                      key={token}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#141417] border border-[#27272A]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#F4F4F5] truncate">
                          {title}
                        </p>
                        <p className="text-[11px] text-[#71717A] truncate">
                          {pkg?.clientName
                            ? `${stripEmojis(pkg.clientName)} • `
                            : ''}
                          {talentsCount} talento(s)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTogglePackageLink(token)}
                        title="Desvincular"
                        className="text-[#71717A] hover:text-rose-400 p-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {showLinkPackages && safeAllPackages.length > 0 && (
              <div className="pt-2 border-t border-[#27272A] max-h-36 overflow-y-auto space-y-1">
                {safeAllPackages.map((pkg) => {
                  const tokenStr = String(pkg.token || pkg.id);
                  const linked = linkedPackageTokens.includes(tokenStr);
                  return (
                    <button
                      key={tokenStr}
                      type="button"
                      onClick={() => handleTogglePackageLink(tokenStr)}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[#141417] text-xs text-left text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                    >
                      <span className="truncate">
                        {stripEmojis(
                          pkg.title || pkg.clientName || 'Pacote sem título'
                        )}
                      </span>
                      {linked && (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
