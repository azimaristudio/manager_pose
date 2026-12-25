import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Check,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  PROJECT_STATUS_OPTIONS,
  createProject,
  getProjectTalentInitials,
  resolveProjectTalentCode,
  resolveProjectTalentName,
  resolveProjectTalentPhoto,
  updateProject,
} from '../../services/projectsService';
import { stripEmojis } from '../../utils/fichaValidation';
import SmartImage from '../ui/SmartImage';

const MODAL_TRANSITION_MS = 220;

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

const normalizeSearchText = (value) =>
  stripEmojis(String(value ?? ''))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

export default function CreateProjectModal({
  isOpen,
  onClose,
  onSaved,
  initialProject = null,
  talents = [],
  packages = [],
}) {
  const { user } = useAuth();

  const [isMounted, setIsMounted] = useState(Boolean(isOpen));
  const [isVisible, setIsVisible] = useState(false);
  const closeTimerRef = useRef(null);
  const enterRafRef = useRef(null);

  const [name, setName] = useState('');
  const [clientName, setClientName] = useState('');
  const [producer, setProducer] = useState('');
  const [status, setStatus] = useState('ATIVO');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [responsibleBooker, setResponsibleBooker] = useState('');
  const [description, setDescription] = useState('');
  const [linkedTalentIds, setLinkedTalentIds] = useState([]);
  const [linkedPackageTokens, setLinkedPackageTokens] = useState([]);
  const [deliverables, setDeliverables] = useState([]);
  const [newDeliverableTitle, setNewDeliverableTitle] = useState('');
  const [talentSearch, setTalentSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [touched, setTouched] = useState({ name: false, clientName: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const nameInputRef = useRef(null);
  const clientInputRef = useRef(null);
  const endDateInputRef = useRef(null);
  const focusedFieldsRef = useRef({ name: false, clientName: false });

  const isEditing = Boolean(initialProject?.id);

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
    if (isOpen) {
      clearAnimationHandles();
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
      const delay = prefersReducedMotion() ? 0 : MODAL_TRANSITION_MS;
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        setIsMounted(false);
      }, delay);
    }

    return undefined;
  }, [isOpen, isMounted, clearAnimationHandles]);

  const requestClose = useCallback(
    ({ force = false } = {}) => {
      if (saving && !force) return;
      clearAnimationHandles();

      if (prefersReducedMotion()) {
        setIsVisible(false);
        setIsMounted(false);
        onClose?.();
        return;
      }

      setIsVisible(false);
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        setIsMounted(false);
        onClose?.();
      }, MODAL_TRANSITION_MS);
    },
    [saving, clearAnimationHandles, onClose]
  );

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
    if (!isOpen) return;

    if (initialProject) {
      setName(initialProject.name || '');
      setClientName(initialProject.clientName || '');
      setProducer(initialProject.producer || '');
      setStatus(initialProject.status || 'ATIVO');
      setStartDate(initialProject.startDate || '');
      setEndDate(initialProject.endDate || '');
      setResponsibleBooker(initialProject.responsibleBooker || '');
      setDescription(initialProject.description || '');
      setLinkedTalentIds(
        Array.isArray(initialProject.linkedTalentIds)
          ? initialProject.linkedTalentIds
          : []
      );
      setLinkedPackageTokens(
        Array.isArray(initialProject.linkedPackageTokens)
          ? initialProject.linkedPackageTokens
          : []
      );
      setDeliverables(
        Array.isArray(initialProject.deliverables)
          ? initialProject.deliverables.map((d, idx) => ({
              id: d?.id || `deliv-${idx + 1}`,
              title: d?.title || '',
              done: Boolean(d?.done),
            }))
          : []
      );
    } else {
      const defaultBooker = stripEmojis(
        user?.displayName || user?.name || user?.email || ''
      ).trim();
      setName('');
      setClientName('');
      setProducer('');
      setStatus('ATIVO');
      setStartDate('');
      setEndDate('');
      setResponsibleBooker(defaultBooker);
      setDescription('');
      setLinkedTalentIds([]);
      setLinkedPackageTokens([]);
      setDeliverables([]);
    }
    setNewDeliverableTitle('');
    setTalentSearch('');
    setErrorMsg('');
    setTouched({ name: false, clientName: false });
    setSubmitAttempted(false);
    focusedFieldsRef.current = { name: false, clientName: false };
    setSaving(false);
  }, [isOpen, initialProject, user]);

  const fieldErrors = useMemo(() => {
    const cleanName = stripEmojis(name).trim();
    const cleanClient = stripEmojis(clientName).trim();
    return {
      name: !cleanName
        ? 'Campo obrigatório — preencha o nome do projeto.'
        : '',
      clientName: !cleanClient
        ? 'Campo obrigatório — informe o cliente ou marca.'
        : '',
      endDate:
        startDate && endDate && endDate < startDate
          ? 'A data final não pode ser anterior à data inicial.'
          : '',
    };
  }, [name, clientName, startDate, endDate]);

  const safeTalents = useMemo(() => {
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

  const safePackages = useMemo(
    () =>
      Array.isArray(packages)
        ? packages.filter((p) => p && (p.token || p.id) && p.isDeleted !== true)
        : [],
    [packages]
  );

  const filteredTalents = useMemo(() => {
    const rawQuery = stripEmojis(talentSearch).trim().toLowerCase();
    const normalizedQuery = normalizeSearchText(talentSearch);
    if (!normalizedQuery) return safeTalents.slice(0, 40);
    return safeTalents
      .filter((t) => {
        const display = resolveProjectTalentName(t);
        const displayLower = display.toLowerCase();
        const displayNorm = normalizeSearchText(display);
        const fullNameNorm = normalizeSearchText(
          t?.fullName || t?.personal?.fullName || t?.nomeCompleto || ''
        );
        const codeNorm = normalizeSearchText(resolveProjectTalentCode(t));
        return (
          displayLower.includes(rawQuery) ||
          displayNorm.includes(normalizedQuery) ||
          fullNameNorm.includes(normalizedQuery) ||
          codeNorm.includes(normalizedQuery)
        );
      })
      .slice(0, 40);
  }, [safeTalents, talentSearch]);

  if (!isMounted || typeof document === 'undefined') return null;

  const showNameError = Boolean(
    (touched.name || submitAttempted) && fieldErrors.name
  );
  const showClientError = Boolean(
    (touched.clientName || submitAttempted) && fieldErrors.clientName
  );
  const showEndDateError = Boolean(fieldErrors.endDate);
  const hasValidationErrors = Boolean(
    fieldErrors.name || fieldErrors.clientName || fieldErrors.endDate
  );
  const showSummaryBanner = submitAttempted && hasValidationErrors;

  const handleFieldFocus = (field) => {
    focusedFieldsRef.current[field] = true;
  };

  const handleFieldBlur = (field) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const handleFormScroll = () => {
    const nextPatch = {};
    if (
      focusedFieldsRef.current.name &&
      !touched.name &&
      !stripEmojis(name).trim()
    ) {
      nextPatch.name = true;
    }
    if (
      focusedFieldsRef.current.clientName &&
      !touched.clientName &&
      !stripEmojis(clientName).trim()
    ) {
      nextPatch.clientName = true;
    }
    if (Object.keys(nextPatch).length > 0) {
      setTouched((prev) => ({ ...prev, ...nextPatch }));
    }
  };

  const toggleTalent = (talentId) => {
    const idStr = String(talentId);
    setLinkedTalentIds((prev) =>
      prev.includes(idStr)
        ? prev.filter((item) => item !== idStr)
        : [...prev, idStr]
    );
  };

  const togglePackage = (token) => {
    const tokenStr = String(token);
    setLinkedPackageTokens((prev) =>
      prev.includes(tokenStr)
        ? prev.filter((item) => item !== tokenStr)
        : [...prev, tokenStr]
    );
  };

  const handleAddDeliverable = () => {
    const clean = stripEmojis(newDeliverableTitle).trim();
    if (!clean) return;
    setDeliverables((prev) => [
      ...prev,
      {
        id: `deliv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: clean,
        done: false,
      },
    ]);
    setNewDeliverableTitle('');
  };

  const handleRemoveDeliverable = (id) => {
    setDeliverables((prev) => prev.filter((d) => d.id !== id));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitAttempted(true);
    setTouched({ name: true, clientName: true });
    setErrorMsg('');

    if (fieldErrors.name || fieldErrors.clientName || fieldErrors.endDate) {
      const firstInvalidRef = fieldErrors.name
        ? nameInputRef
        : fieldErrors.clientName
        ? clientInputRef
        : endDateInputRef;
      const targetEl = firstInvalidRef.current;
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        targetEl.focus({ preventScroll: true });
      }
      return;
    }

    const cleanName = stripEmojis(name).trim();
    const cleanClient = stripEmojis(clientName).trim();

    setSaving(true);

    const payload = {
      name: cleanName,
      clientName: cleanClient,
      producer: stripEmojis(producer).trim(),
      status,
      startDate,
      endDate,
      responsibleBooker: stripEmojis(responsibleBooker).trim(),
      description: stripEmojis(description).trim(),
      linkedTalentIds,
      linkedPackageTokens,
      deliverables,
    };

    try {
      let savedId = initialProject?.id || '';
      if (isEditing) {
        await updateProject(initialProject.id, payload, user);
      } else {
        savedId = await createProject(payload, user);
      }
      onSaved?.(savedId, isEditing);
      requestClose({ force: true });
    } catch (err) {
      console.error('Erro ao salvar projeto:', err);
      setErrorMsg(
        err?.message || 'Não foi possível salvar o projeto. Tente novamente.'
      );
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-project-modal-title"
      className={`fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 transition-opacity duration-[220ms] ease-out motion-reduce:transition-none ${
        isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div
        className={`w-full max-w-3xl max-h-[92vh] bg-[#141417] border border-[#27272A] rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-[opacity,transform] ${
          isVisible
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 translate-y-3 scale-[0.98]'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[#27272A]">
          <div>
            <h2
              id="create-project-modal-title"
              className="font-serif text-2xl font-semibold text-[#F4F4F5] tracking-tight"
            >
              {isEditing ? 'Editar Projeto' : 'Novo Projeto'}
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Campanha, produção, entregas e vínculos operacionais
            </p>
          </div>
          <button
            type="button"
            onClick={() => requestClose()}
            disabled={saving}
            aria-label="Fechar modal"
            className="p-2 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          onScroll={handleFormScroll}
          noValidate
          className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5"
        >
          {showSummaryBanner && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-[#EF4444]/40 text-xs font-medium text-[#EF4444] flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                Preencha os campos obrigatórios destacados em vermelho antes de
                continuar.
              </span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-[#EF4444]/40 text-xs text-[#EF4444] flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Identificação */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="project-name-input"
                className="block text-xs font-medium text-[#A1A1AA] mb-1.5"
              >
                Nome do Projeto / Campanha{' '}
                <span className="text-[#EF4444]" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="project-name-input"
                ref={nameInputRef}
                type="text"
                value={name}
                onChange={(e) => setName(stripEmojis(e.target.value))}
                onFocus={() => handleFieldFocus('name')}
                onBlur={() => handleFieldBlur('name')}
                placeholder="Ex: Campanha Verão 2027"
                aria-required="true"
                aria-invalid={showNameError}
                className={`w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border text-base sm:text-sm text-[#F4F4F5] placeholder-[#71717A] focus:outline-none transition-colors ${
                  showNameError
                    ? 'border-[#EF4444] focus:border-[#EF4444] ring-1 ring-[#EF4444]/30 focus:ring-2 focus:ring-[#EF4444]/40'
                    : 'border-[#27272A] focus:border-[#FAFAFA]/60'
                }`}
              />
              {showNameError && (
                <p
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-[#EF4444] flex items-center gap-1.5"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.name}</span>
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="project-client-input"
                className="block text-xs font-medium text-[#A1A1AA] mb-1.5"
              >
                Cliente / Marca{' '}
                <span className="text-[#EF4444]" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="project-client-input"
                ref={clientInputRef}
                type="text"
                value={clientName}
                onChange={(e) => setClientName(stripEmojis(e.target.value))}
                onFocus={() => handleFieldFocus('clientName')}
                onBlur={() => handleFieldBlur('clientName')}
                placeholder="Ex: Farm, Renner, Magazine..."
                aria-required="true"
                aria-invalid={showClientError}
                className={`w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border text-base sm:text-sm text-[#F4F4F5] placeholder-[#71717A] focus:outline-none transition-colors ${
                  showClientError
                    ? 'border-[#EF4444] focus:border-[#EF4444] ring-1 ring-[#EF4444]/30 focus:ring-2 focus:ring-[#EF4444]/40'
                    : 'border-[#27272A] focus:border-[#FAFAFA]/60'
                }`}
              />
              {showClientError && (
                <p
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-[#EF4444] flex items-center gap-1.5"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.clientName}</span>
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] focus:outline-none focus:border-[#FAFAFA]/60"
              >
                {PROJECT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.dropdownLabel || opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Produtor(a)
              </label>
              <input
                type="text"
                value={producer}
                onChange={(e) => setProducer(stripEmojis(e.target.value))}
                placeholder="Nome do produtor ou agência"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Booker Responsável
              </label>
              <input
                type="text"
                value={responsibleBooker}
                onChange={(e) =>
                  setResponsibleBooker(stripEmojis(e.target.value))
                }
                placeholder="Ex: Equipe Évora"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/60"
              />
            </div>
          </div>

          {/* Datas (iOS Safari safe) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="min-w-0 w-full overflow-hidden">
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Data de Início
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="block w-full min-w-0 max-w-full box-border appearance-none px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] focus:outline-none focus:border-[#FAFAFA]/60"
              />
            </div>

            <div className="min-w-0 w-full overflow-hidden">
              <label
                htmlFor="project-end-date-input"
                className="block text-xs font-medium text-[#A1A1AA] mb-1.5"
              >
                Data Final / Entrega
              </label>
              <input
                id="project-end-date-input"
                ref={endDateInputRef}
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-invalid={showEndDateError}
                className={`block w-full min-w-0 max-w-full box-border appearance-none px-3.5 py-2.5 rounded-xl bg-[#09090B] border text-base sm:text-sm text-[#F4F4F5] focus:outline-none transition-colors ${
                  showEndDateError
                    ? 'border-[#EF4444] focus:border-[#EF4444] ring-1 ring-[#EF4444]/30 focus:ring-2 focus:ring-[#EF4444]/40'
                    : 'border-[#27272A] focus:border-[#FAFAFA]/60'
                }`}
              />
              {showEndDateError && (
                <p
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-[#EF4444] flex items-center gap-1.5"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.endDate}</span>
                </p>
              )}
            </div>
          </div>

          {/* Descrição */}
          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Briefing / Observações
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(stripEmojis(e.target.value))}
              placeholder="Detalhes do trabalho, diárias, locação, direitos de imagem..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/60 resize-y"
            />
          </div>

          {/* Entregas (Deliverables) */}
          <div className="rounded-xl border border-[#27272A] bg-[#09090B]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Entregas & Checklist ({deliverables.length})
              </span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newDeliverableTitle}
                onChange={(e) =>
                  setNewDeliverableTitle(stripEmojis(e.target.value))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDeliverable();
                  }
                }}
                placeholder="Adicionar entrega (ex: Prova de roupa, Shooting dia 1)"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#141417] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/50"
              />
              <button
                type="button"
                onClick={handleAddDeliverable}
                className="px-3 py-2 rounded-lg bg-[#27272A] hover:bg-[#3F3F46] text-xs font-medium text-[#F4F4F5] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar
              </button>
            </div>

            {deliverables.length > 0 && (
              <ul className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {deliverables.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] text-xs text-[#F4F4F5]"
                  >
                    <span className="truncate">{item.title}</span>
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
          </div>

          {/* Talentos Vinculados */}
          <div className="rounded-xl border border-[#27272A] bg-[#09090B]/60 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                Talentos Vinculados ({linkedTalentIds.length})
              </span>
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={talentSearch}
                  onChange={(e) => setTalentSearch(stripEmojis(e.target.value))}
                  placeholder="Buscar talento..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] text-xs text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/50"
                />
              </div>
            </div>

            {filteredTalents.length === 0 ? (
              <p className="text-xs text-[#71717A] py-2">
                Nenhum talento disponível para vincular.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                {filteredTalents.map((t) => {
                  const idStr = String(t.id);
                  const selected = linkedTalentIds.includes(idStr);
                  const displayName = resolveProjectTalentName(t);
                  const photoUrl = resolveProjectTalentPhoto(t);
                  const initials = getProjectTalentInitials(displayName);
                  return (
                    <button
                      key={idStr}
                      type="button"
                      onClick={() => toggleTalent(idStr)}
                      className={`flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#27272A]/80 border-[#FAFAFA]/40 text-[#F4F4F5]'
                          : 'bg-[#141417] border-[#27272A] text-[#A1A1AA] hover:border-[#3F3F46]'
                      }`}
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
                        <span className="text-xs font-medium truncate">
                          {displayName}
                        </span>
                      </div>
                      {selected && (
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
            <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] inline-flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5" />
              Pacotes de Casting Vinculados ({linkedPackageTokens.length})
            </span>

            {safePackages.length === 0 ? (
              <p className="text-xs text-[#71717A] py-1">
                Nenhum pacote ativo disponível.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                {safePackages.map((pkg) => {
                  const tokenStr = String(pkg.token || pkg.id);
                  const selected = linkedPackageTokens.includes(tokenStr);
                  const pkgTitle = stripEmojis(
                    pkg.title || pkg.clientName || 'Pacote sem título'
                  ).trim();
                  return (
                    <button
                      key={tokenStr}
                      type="button"
                      onClick={() => togglePackage(tokenStr)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#27272A]/80 border-[#FAFAFA]/40 text-[#F4F4F5]'
                          : 'bg-[#141417] border-[#27272A] text-[#A1A1AA] hover:border-[#3F3F46]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">
                          {pkgTitle}
                        </p>
                        {pkg.clientName && (
                          <p className="text-[11px] text-[#71717A] truncate">
                            {stripEmojis(pkg.clientName)}
                          </p>
                        )}
                      </div>
                      {selected && (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#27272A]">
            <button
              type="button"
              onClick={() => requestClose()}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl border border-[#27272A] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/50 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#FAFAFA] text-[#09090B] hover:bg-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isEditing ? 'Salvar Alterações' : 'Criar Projeto'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
