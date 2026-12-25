import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { serverTimestamp } from 'firebase/firestore';
import {
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Loader2,
  Package,
  PauseCircle,
  Pencil,
  Plus,
  Star,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  PROJECT_STATUS_META,
  PROJECT_STATUS_OPTIONS,
  computeDynamicProjectStatus,
  computeProjectProgress,
  deleteProject,
  formatProjectDateBr,
  getProjectTalentInitials,
  hasProjectEvaluation,
  isProjectReadyForDelivery,
  resolveEffectiveProjectStatus,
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
  suppressEscape = false,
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

  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef(null);

  const [pendingReasonStatus, setPendingReasonStatus] = useState(null);
  const [statusReasonText, setStatusReasonText] = useState('');

  const [evalClientRating, setEvalClientRating] = useState(0);
  const [evalClientNotes, setEvalClientNotes] = useState('');
  const [evalProducerRating, setEvalProducerRating] = useState(0);
  const [evalProducerNotes, setEvalProducerNotes] = useState('');
  const [evalTalents, setEvalTalents] = useState({});
  const [savingEvaluation, setSavingEvaluation] = useState(false);

  const evaluationSectionRef = useRef(null);
  const shouldScrollToEvalRef = useRef(false);

  const clearToastTimer = useCallback(() => {
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  const showToast = useCallback(
    (message) => {
      const clean = stripEmojis(message).trim();
      if (!clean) return;
      clearToastTimer();
      setToastMsg(clean);
      toastTimerRef.current = setTimeout(() => {
        toastTimerRef.current = null;
        setToastMsg('');
      }, 3200);
    },
    [clearToastTimer]
  );

  useEffect(() => clearToastTimer, [clearToastTimer]);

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
    if (!isMounted || !isVisible || suppressEscape) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMounted, isVisible, suppressEscape, requestClose]);

  useEffect(() => {
    setNewDeliverable('');
    setConfirmingDelete(false);
    setShowLinkTalents(false);
    setShowLinkPackages(false);
    setErrorMsg('');
    setPendingReasonStatus(null);
    setStatusReasonText('');

    const existingEval = project?.evaluation || null;
    setEvalClientRating(Number(existingEval?.client?.rating) || 0);
    setEvalClientNotes(existingEval?.client?.notes || '');
    setEvalProducerRating(Number(existingEval?.producer?.rating) || 0);
    setEvalProducerNotes(existingEval?.producer?.notes || '');
    setEvalTalents(
      existingEval?.talents && typeof existingEval.talents === 'object'
        ? existingEval.talents
        : {}
    );
  }, [project?.id, project?.evaluation, isOpen]);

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

  useEffect(() => {
    if (shouldScrollToEvalRef.current && activeProject?.status === 'CONCLUIDO') {
      shouldScrollToEvalRef.current = false;
      requestAnimationFrame(() => {
        evaluationSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      });
    }
  }, [activeProject?.status]);

  if (!isMounted || !activeProject || typeof document === 'undefined') return null;

  const effectiveStatus = resolveEffectiveProjectStatus(activeProject);
  const readyForDelivery = isProjectReadyForDelivery(activeProject);
  const statusMeta =
    PROJECT_STATUS_META[effectiveStatus] || PROJECT_STATUS_META.ATIVO;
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

  const handleStatusChange = async (nextStatus, { skipReasonPrompt = false } = {}) => {
    if (
      !skipReasonPrompt &&
      (nextStatus === 'PAUSADO' || nextStatus === 'CANCELADO')
    ) {
      setPendingReasonStatus(nextStatus);
      setStatusReasonText(
        nextStatus === 'PAUSADO'
          ? activeProject.pauseReason || ''
          : activeProject.cancelReason || ''
      );
      return;
    }

    setUpdatingStatus(true);
    setErrorMsg('');
    try {
      const updates = { status: nextStatus };
      if (nextStatus === 'PAUSADO') {
        updates.pauseReason = stripEmojis(statusReasonText).trim();
        updates.pausedAt = serverTimestamp();
      } else if (nextStatus === 'CANCELADO') {
        updates.cancelReason = stripEmojis(statusReasonText).trim();
        updates.canceledAt = serverTimestamp();
      }
      await updateProject(activeProject.id, updates, user);
      setPendingReasonStatus(null);
      setStatusReasonText('');
      if (nextStatus === 'CONCLUIDO') {
        showToast('Projeto marcado como Concluído.');
      } else if (nextStatus === 'PAUSADO') {
        showToast('Projeto pausado.');
      } else if (nextStatus === 'CANCELADO') {
        showToast('Projeto cancelado.');
      }
    } catch (err) {
      console.error('Erro ao atualizar status:', err);
      setErrorMsg('Não foi possível atualizar o status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const getAutoStatusToast = (nextStatus) => {
    if (nextStatus === 'EM_PRODUCAO') {
      return 'Status atualizado para Em produção.';
    }
    if (nextStatus === 'CONFIRMADO') {
      return 'Todas as entregas concluídas — projeto pronto p/ entrega.';
    }
    if (nextStatus === 'PLANEJADO') {
      return 'Status atualizado para Planejado (início futuro).';
    }
    if (nextStatus === 'ATIVO') {
      return 'Status atualizado para Ativo.';
    }
    return '';
  };

  const handleToggleDeliverable = async (deliverableId) => {
    const nextDeliverables = deliverables.map((d) =>
      d.id === deliverableId ? { ...d, done: !d.done } : d
    );
    const nextStatus = computeDynamicProjectStatus(
      activeProject,
      nextDeliverables
    );
    const statusChanged = nextStatus !== activeProject.status;
    setErrorMsg('');
    try {
      const updates = { deliverables: nextDeliverables };
      if (statusChanged) updates.status = nextStatus;
      await updateProject(activeProject.id, updates, user);
      if (statusChanged) {
        showToast(getAutoStatusToast(nextStatus));
      }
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
    const nextStatus = computeDynamicProjectStatus(
      activeProject,
      nextDeliverables
    );
    const statusChanged = nextStatus !== activeProject.status;
    try {
      const updates = { deliverables: nextDeliverables };
      if (statusChanged) updates.status = nextStatus;
      await updateProject(activeProject.id, updates, user);
      setNewDeliverable('');
      if (statusChanged) {
        showToast(getAutoStatusToast(nextStatus));
      }
    } catch (err) {
      console.error('Erro ao adicionar entrega:', err);
      setErrorMsg('Não foi possível adicionar a entrega.');
    } finally {
      setSavingDeliverable(false);
    }
  };

  const handleRemoveDeliverable = async (deliverableId) => {
    const nextDeliverables = deliverables.filter((d) => d.id !== deliverableId);
    const nextStatus = computeDynamicProjectStatus(
      activeProject,
      nextDeliverables
    );
    const statusChanged = nextStatus !== activeProject.status;
    setErrorMsg('');
    try {
      const updates = { deliverables: nextDeliverables };
      if (statusChanged) updates.status = nextStatus;
      await updateProject(activeProject.id, updates, user);
      if (statusChanged) {
        showToast(getAutoStatusToast(nextStatus));
      }
    } catch (err) {
      console.error('Erro ao remover entrega:', err);
      setErrorMsg('Não foi possível remover a entrega.');
    }
  };

  const handleTalentEvalChange = (talentId, patch) => {
    const idStr = String(talentId);
    setEvalTalents((prev) => ({
      ...prev,
      [idStr]: {
        rating: prev[idStr]?.rating || 0,
        notes: prev[idStr]?.notes || '',
        ...patch,
      },
    }));
  };

  const handleSaveEvaluation = async (e) => {
    e.preventDefault();
    setSavingEvaluation(true);
    setErrorMsg('');
    try {
      await updateProject(
        activeProject.id,
        {
          evaluation: {
            client: {
              rating: evalClientRating,
              notes: stripEmojis(evalClientNotes).trim(),
            },
            producer: {
              rating: evalProducerRating,
              notes: stripEmojis(evalProducerNotes).trim(),
            },
            talents: evalTalents,
          },
        },
        user
      );
      showToast('Avaliação do projeto salva.');
    } catch (err) {
      console.error('Erro ao salvar avaliação:', err);
      setErrorMsg('Não foi possível salvar a avaliação do projeto.');
    } finally {
      setSavingEvaluation(false);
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

  return createPortal(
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
              {readyForDelivery && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  Pronto p/ entrega
                </span>
              )}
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
                  value={pendingReasonStatus || effectiveStatus}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  disabled={updatingStatus}
                  className="w-full px-3 py-2 rounded-lg bg-[#141417] border border-[#27272A] text-xs font-medium text-[#F4F4F5] focus:outline-none focus:border-[#FAFAFA]/50"
                >
                  {PROJECT_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.dropdownLabel || opt.label}
                    </option>
                  ))}
                </select>
                {updatingStatus && (
                  <Loader2 className="w-4 h-4 animate-spin text-[#A1A1AA] shrink-0" />
                )}
              </div>
              {(statusMeta.tooltip || statusMeta.description) && (
                <p className="text-[11px] text-[#71717A]">
                  {statusMeta.tooltip || statusMeta.description}
                </p>
              )}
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

          {pendingReasonStatus && (
            <div className="rounded-xl border border-[#27272A] bg-[#09090B]/80 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F4F5]">
                {pendingReasonStatus === 'PAUSADO' ? (
                  <PauseCircle className="w-4 h-4 text-orange-400 shrink-0" />
                ) : (
                  <Ban className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span>
                  {pendingReasonStatus === 'PAUSADO'
                    ? 'Motivo da pausa (opcional)'
                    : 'Motivo do cancelamento (opcional)'}
                </span>
              </div>
              <textarea
                rows={2}
                value={statusReasonText}
                onChange={(e) => setStatusReasonText(stripEmojis(e.target.value))}
                placeholder={
                  pendingReasonStatus === 'PAUSADO'
                    ? 'Descreva brevemente o motivo da pausa...'
                    : 'Descreva brevemente o motivo do cancelamento...'
                }
                className="w-full px-3 py-2 rounded-lg bg-[#141417] border border-[#27272A] text-base sm:text-xs text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/50 resize-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPendingReasonStatus(null);
                    setStatusReasonText('');
                  }}
                  disabled={updatingStatus}
                  className="px-3 py-1.5 rounded-lg border border-[#27272A] text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleStatusChange(pendingReasonStatus, {
                      skipReasonPrompt: true,
                    })
                  }
                  disabled={updatingStatus}
                  className="px-3.5 py-1.5 rounded-lg bg-[#FAFAFA] text-[#09090B] hover:bg-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {updatingStatus && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  {pendingReasonStatus === 'PAUSADO'
                    ? 'Confirmar pausa'
                    : 'Confirmar cancelamento'}
                </button>
              </div>
            </div>
          )}

          {activeProject.status === 'PAUSADO' && activeProject.pauseReason && (
            <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-4 space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-orange-400">
                <PauseCircle className="w-3.5 h-3.5" />
                Motivo da pausa
              </span>
              <p className="text-xs text-[#F4F4F5] whitespace-pre-line leading-relaxed">
                {activeProject.pauseReason}
              </p>
            </div>
          )}

          {activeProject.status === 'CANCELADO' && activeProject.cancelReason && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-rose-400">
                <Ban className="w-3.5 h-3.5" />
                Motivo do cancelamento
              </span>
              <p className="text-xs text-[#F4F4F5] whitespace-pre-line leading-relaxed">
                {activeProject.cancelReason}
              </p>
            </div>
          )}

          {readyForDelivery && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-emerald-400">
                  Pronto p/ entrega — todas as entregas concluídas
                </p>
                <p className="text-[11px] text-[#A1A1AA]">
                  Finalize o projeto para registrar a avaliação de cliente, produção e elenco.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  shouldScrollToEvalRef.current = true;
                  handleStatusChange('CONCLUIDO');
                }}
                disabled={updatingStatus}
                className="px-3.5 py-2 rounded-lg bg-[#FAFAFA] text-[#09090B] hover:bg-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
              >
                {updatingStatus ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                Concluir projeto
              </button>
            </div>
          )}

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

          {/* Avaliação do Projeto (Concluído ou Cancelado) */}
          {(activeProject.status === 'CONCLUIDO' ||
            activeProject.status === 'CANCELADO') && (
            <form
              ref={evaluationSectionRef}
              onSubmit={handleSaveEvaluation}
              className="rounded-xl border border-[#27272A] bg-[#09090B]/60 p-4 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] inline-flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-amber-400" />
                    Avaliação do Projeto
                  </span>
                  {activeProject.evaluation?.evaluator && (
                    <p className="text-[11px] text-[#71717A] mt-0.5">
                      Última avaliação por {activeProject.evaluation.evaluator}
                    </p>
                  )}
                </div>
                {hasProjectEvaluation(activeProject) && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                    <Check className="w-2.5 h-2.5" />
                    Avaliado
                  </span>
                )}
              </div>

              {/* Cliente / Marca */}
              <div className="rounded-lg bg-[#141417] border border-[#27272A] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#F4F4F5]">
                    Cliente / Marca
                  </span>
                  <div className="flex items-center gap-1" role="group" aria-label="Nota para Cliente / Marca">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() =>
                          setEvalClientRating((prev) => (prev === star ? 0 : star))
                        }
                        aria-label={`${star} estrela${star > 1 ? 's' : ''}`}
                        className="p-0.5 cursor-pointer"
                      >
                        <Star
                          className={`w-4 h-4 transition-colors ${
                            star <= evalClientRating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-[#52525B] hover:text-[#A1A1AA]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={evalClientNotes}
                  onChange={(e) => setEvalClientNotes(stripEmojis(e.target.value))}
                  placeholder="Observações sobre o cliente ou marca (opcional)..."
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-xs text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/50 resize-none"
                />
              </div>

              {/* Produtora / Agência */}
              <div className="rounded-lg bg-[#141417] border border-[#27272A] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#F4F4F5]">
                    Produtora / Agência
                  </span>
                  <div className="flex items-center gap-1" role="group" aria-label="Nota para Produtora / Agência">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() =>
                          setEvalProducerRating((prev) => (prev === star ? 0 : star))
                        }
                        aria-label={`${star} estrela${star > 1 ? 's' : ''}`}
                        className="p-0.5 cursor-pointer"
                      >
                        <Star
                          className={`w-4 h-4 transition-colors ${
                            star <= evalProducerRating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-[#52525B] hover:text-[#A1A1AA]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={evalProducerNotes}
                  onChange={(e) =>
                    setEvalProducerNotes(stripEmojis(e.target.value))
                  }
                  placeholder="Observações sobre a produção ou logística (opcional)..."
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-xs text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/50 resize-none"
                />
              </div>

              {/* Talentos vinculados */}
              {linkedTalentIds.length > 0 && (
                <div className="space-y-2">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                    Talentos vinculados ({linkedTalentIds.length})
                  </span>
                  <div className="space-y-2">
                    {linkedTalentIds.map((tId) => {
                      const talent = talentsById.get(String(tId));
                      const displayName = talent
                        ? resolveProjectTalentName(talent)
                        : `Talento (${tId})`;
                      const currentEval = evalTalents[String(tId)] || {
                        rating: 0,
                        notes: '',
                      };
                      return (
                        <div
                          key={tId}
                          className="rounded-lg bg-[#141417] border border-[#27272A] p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-[#F4F4F5] truncate">
                              {displayName}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() =>
                                    handleTalentEvalChange(tId, {
                                      rating:
                                        currentEval.rating === star ? 0 : star,
                                    })
                                  }
                                  aria-label={`${star} estrela${star > 1 ? 's' : ''} para ${displayName}`}
                                  className="p-0.5 cursor-pointer"
                                >
                                  <Star
                                    className={`w-3.5 h-3.5 transition-colors ${
                                      star <= (currentEval.rating || 0)
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-[#52525B] hover:text-[#A1A1AA]'
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>
                          </div>
                          <input
                            type="text"
                            value={currentEval.notes || ''}
                            onChange={(e) =>
                              handleTalentEvalChange(tId, {
                                notes: stripEmojis(e.target.value),
                              })
                            }
                            placeholder="Nota rápida sobre pontualidade ou postura (opcional)..."
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-xs text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/50"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={savingEvaluation}
                  className="px-4 py-2 rounded-xl bg-[#FAFAFA] text-[#09090B] hover:bg-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {savingEvaluation && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  Salvar avaliação
                </button>
              </div>
            </form>
          )}
        </div>

        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            className="mx-5 sm:mx-6 mb-4 px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-xs font-medium text-[#F4F4F5] shadow-lg flex items-center justify-between gap-3"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              {toastMsg}
            </span>
            <button
              type="button"
              onClick={() => {
                clearToastTimer();
                setToastMsg('');
              }}
              aria-label="Fechar aviso"
              className="text-[#71717A] hover:text-[#F4F4F5] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </aside>
    </div>,
    document.body
  );
}
