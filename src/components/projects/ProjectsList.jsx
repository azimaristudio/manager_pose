import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  FolderKanban,
  Package,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import PageHeader from '../ui/PageHeader';
import { TableRowSkeleton } from '../ui/Skeleton';
import CreateProjectModal from './CreateProjectModal';
import ProjectDetailDrawer from './ProjectDetailDrawer';
import { useAuth } from '../../context/AuthContext';
import { auth } from '../../firebase';
import {
  PROJECT_STATUS_ALL_TOOLTIP,
  PROJECT_STATUS_META,
  PROJECT_STATUS_OPTIONS,
  computeProjectProgress,
  formatProjectDateBr,
  hasProjectEvaluation,
  isProjectReadyForDelivery,
  resolveEffectiveProjectStatus,
  subscribeProjects,
} from '../../services/projectsService';
import { stripEmojis } from '../../utils/fichaValidation';

export default function ProjectsList({ talents = [], packages = [] }) {
  const { id: routeProjectId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, authLoading } = useAuth();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [selectedProjectId, setSelectedProjectId] = useState(
    routeProjectId || null
  );

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    if (!user || !auth.currentUser) {
      setProjects([]);
      setErrorMsg('');
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    setErrorMsg('');
    const unsub = subscribeProjects(
      (items) => {
        setProjects(Array.isArray(items) ? items : []);
        setErrorMsg('');
        setLoading(false);
      },
      (err) => {
        console.error('[ProjectsList] Falha ao sincronizar projetos do Firestore:', {
          code: err?.code,
          message: err?.message,
          err,
        });
        const baseMsg =
          err?.code === 'permission-denied'
            ? 'Não foi possível carregar os projetos do Firestore (permissão negada). Verifique as regras do Firestore ou recarregue sua sessão.'
            : 'Não foi possível carregar os projetos do Firestore.';
        const devSuffix =
          import.meta.env.DEV && err?.code !== 'permission-denied' && (err?.code || err?.message)
            ? ` (${err?.code || 'erro'}: ${err?.message || ''})`
            : '';
        setErrorMsg(`${baseMsg}${devSuffix}`);
        setLoading(false);
      }
    );
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [user?.uid, authLoading, retryCount]);

  useEffect(() => {
    if (routeProjectId) {
      setSelectedProjectId(routeProjectId);
    }
  }, [routeProjectId]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingProject(null);
      setIsCreateModalOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const selectedProject = useMemo(() => {
    if (!selectedProjectId) return null;
    return (
      projects.find((p) => String(p.id) === String(selectedProjectId)) || null
    );
  }, [projects, selectedProjectId]);

  const kpis = useMemo(() => {
    const total = projects.length;
    const activeCount = projects.filter((p) => {
      const effective = resolveEffectiveProjectStatus(p);
      return effective === 'ATIVO' || effective === 'EM_PRODUCAO';
    }).length;
    const confirmedCount = projects.filter(
      (p) => resolveEffectiveProjectStatus(p) === 'CONFIRMADO'
    ).length;
    const completedCount = projects.filter(
      (p) => resolveEffectiveProjectStatus(p) === 'CONCLUIDO'
    ).length;
    return { total, activeCount, confirmedCount, completedCount };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = stripEmojis(searchQuery).trim().toLowerCase();
    return projects.filter((p) => {
      if (
        statusFilter !== 'ALL' &&
        resolveEffectiveProjectStatus(p) !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        p.name,
        p.clientName,
        p.producer,
        p.responsibleBooker,
        p.description,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [projects, searchQuery, statusFilter]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) || statusFilter !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
  };

  const handleOpenCreate = () => {
    setEditingProject(null);
    setIsCreateModalOpen(true);
  };

  const handleOpenEdit = (project) => {
    setEditingProject(project);
    setIsCreateModalOpen(true);
  };

  const handleSelectProject = (project) => {
    if (!project?.id) return;
    setSelectedProjectId(project.id);
  };

  const handleCloseDrawer = () => {
    setSelectedProjectId(null);
    if (routeProjectId) {
      navigate('/projetos', { replace: true });
    }
  };

  return (
    <div className="w-full space-y-6 pb-12">
      <PageHeader
        title="Projetos"
        subtitle="Gerencie campanhas, produções, entregas e elenco vinculado"
      >
        <button
          type="button"
          onClick={handleOpenCreate}
          className="px-4 py-2.5 rounded-xl bg-[#FAFAFA] text-[#09090B] hover:bg-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Novo projeto
        </button>
      </PageHeader>

      {/* KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-[#141417] border border-[#27272A] p-4">
          <div className="flex items-center justify-between text-[#A1A1AA] text-xs mb-1.5">
            <span>Total de Projetos</span>
            <FolderKanban className="w-4 h-4" />
          </div>
          <p className="text-2xl font-semibold text-[#F4F4F5] tabular-nums">
            {kpis.total}
          </p>
        </div>

        <div className="rounded-2xl bg-[#141417] border border-[#27272A] p-4">
          <div className="flex items-center justify-between text-[#A1A1AA] text-xs mb-1.5">
            <span>Ativos / Em produção</span>
            <Sparkles className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-semibold text-[#F4F4F5] tabular-nums">
            {kpis.activeCount}
          </p>
        </div>

        <div className="rounded-2xl bg-[#141417] border border-[#27272A] p-4">
          <div className="flex items-center justify-between text-[#A1A1AA] text-xs mb-1.5">
            <span>Confirmados</span>
            <Briefcase className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-semibold text-[#F4F4F5] tabular-nums">
            {kpis.confirmedCount}
          </p>
        </div>

        <div className="rounded-2xl bg-[#141417] border border-[#27272A] p-4">
          <div className="flex items-center justify-between text-[#A1A1AA] text-xs mb-1.5">
            <span>Concluídos</span>
            <CheckCircle2 className="w-4 h-4 text-[#A1A1AA]" />
          </div>
          <p className="text-2xl font-semibold text-[#F4F4F5] tabular-nums">
            {kpis.completedCount}
          </p>
        </div>
      </section>

      {/* Search & Status Filters */}
      <section className="rounded-2xl bg-[#141417] border border-[#27272A] p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(stripEmojis(e.target.value))}
              placeholder="Buscar por projeto, cliente, produtor ou booker..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/60"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3.5 py-2.5 rounded-xl border border-[#27272A] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/40 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpar filtros
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative group/pill">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              aria-describedby="project-status-tooltip-ALL"
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFAFA]/40 ${
                statusFilter === 'ALL'
                  ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA]'
                  : 'bg-[#09090B] text-[#A1A1AA] border-[#27272A] hover:text-[#F4F4F5]'
              }`}
            >
              Todos ({projects.length})
            </button>
            <span
              id="project-status-tooltip-ALL"
              role="tooltip"
              className="project-status-tooltip pointer-events-none absolute bottom-full left-0 mb-2 z-50 w-max max-w-[240px] rounded-lg border border-[#27272A] bg-[#18181B] px-2.5 py-1.5 text-[11px] leading-snug font-normal text-[#F4F4F5] shadow-lg whitespace-normal text-left opacity-0 translate-y-1 transition-all duration-150 delay-150 group-hover/pill:opacity-100 group-hover/pill:translate-y-0 group-focus-within/pill:opacity-100 group-focus-within/pill:translate-y-0"
            >
              {PROJECT_STATUS_ALL_TOOLTIP}
            </span>
          </div>

          {PROJECT_STATUS_OPTIONS.map((opt, idx) => {
            const count = projects.filter(
              (p) => resolveEffectiveProjectStatus(p) === opt.key
            ).length;
            const active = statusFilter === opt.key;
            const isLast = idx === PROJECT_STATUS_OPTIONS.length - 1;
            const positionClass = isLast
              ? 'right-0 sm:left-1/2 sm:right-auto sm:-translate-x-1/2'
              : 'left-1/2 -translate-x-1/2';
            const tooltipId = `project-status-tooltip-${opt.key}`;

            return (
              <div key={opt.key} className="relative group/pill">
                <button
                  type="button"
                  onClick={() => setStatusFilter(opt.key)}
                  aria-describedby={tooltipId}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFAFA]/40 ${
                    active
                      ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA]'
                      : 'bg-[#09090B] text-[#A1A1AA] border-[#27272A] hover:text-[#F4F4F5]'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${opt.dotClass}`} />
                  {opt.label} ({count})
                </button>
                <span
                  id={tooltipId}
                  role="tooltip"
                  className={`project-status-tooltip pointer-events-none absolute bottom-full ${positionClass} mb-2 z-50 w-max max-w-[240px] rounded-lg border border-[#27272A] bg-[#18181B] px-2.5 py-1.5 text-[11px] leading-snug font-normal text-[#F4F4F5] shadow-lg whitespace-normal text-left opacity-0 translate-y-1 transition-all duration-150 delay-150 group-hover/pill:opacity-100 group-hover/pill:translate-y-0 group-focus-within/pill:opacity-100 group-focus-within/pill:translate-y-0`}
                >
                  {opt.tooltip || opt.description}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-red-500/10 border border-[#EF4444]/40 text-xs text-[#EF4444] flex flex-wrap items-center justify-between gap-3"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setRetryCount((c) => c + 1)}
            className="px-3 py-1.5 rounded-lg border border-[#EF4444]/40 bg-red-500/10 hover:bg-red-500/20 text-xs font-semibold text-[#EF4444] inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Tentar novamente
          </button>
        </div>
      )}

      {/* Projects Grid / Empty States */}
      {loading ? (
        <div className="rounded-2xl bg-[#141417] border border-[#27272A] p-4 space-y-3">
          <TableRowSkeleton />
          <TableRowSkeleton />
          <TableRowSkeleton />
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl bg-[#141417] border border-[#27272A] px-6 py-16 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#A1A1AA]">
            <FolderKanban className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="font-serif text-2xl font-semibold text-[#F4F4F5]">
              Nenhum projeto cadastrado ainda
            </h2>
            <p className="text-xs sm:text-sm text-[#A1A1AA]">
              Crie seu primeiro projeto para organizar campanhas, associar
              pacotes e talentos, e acompanhar entregas da agência.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="px-5 py-2.5 rounded-xl bg-[#FAFAFA] text-[#09090B] hover:bg-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Criar primeiro projeto
          </button>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="rounded-2xl bg-[#141417] border border-[#27272A] px-6 py-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#F4F4F5]">
            Nenhum projeto encontrado para os filtros aplicados.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-4 py-2 rounded-xl border border-[#27272A] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredProjects.map((project) => {
            const effectiveStatus = resolveEffectiveProjectStatus(project);
            const statusMeta =
              PROJECT_STATUS_META[effectiveStatus] || PROJECT_STATUS_META.ATIVO;
            const readyForDelivery = isProjectReadyForDelivery(project);
            const progress = computeProjectProgress(project);
            const startFormatted = formatProjectDateBr(project.startDate);
            const endFormatted = formatProjectDateBr(project.endDate);
            const timelineLabel =
              startFormatted && endFormatted
                ? `${startFormatted} – ${endFormatted}`
                : startFormatted || endFormatted || 'Datas a definir';
            const talentsCount = Array.isArray(project.linkedTalentIds)
              ? project.linkedTalentIds.length
              : 0;
            const packagesCount = Array.isArray(project.linkedPackageTokens)
              ? project.linkedPackageTokens.length
              : 0;
            const deliverablesCount = Array.isArray(project.deliverables)
              ? project.deliverables.length
              : 0;
            const needsEvaluationBadge =
              effectiveStatus === 'CONCLUIDO' ||
              effectiveStatus === 'CANCELADO';
            const evaluated = needsEvaluationBadge && hasProjectEvaluation(project);

            return (
              <button
                key={project.id}
                type="button"
                onClick={() => handleSelectProject(project)}
                className="group text-left rounded-2xl bg-[#141417] border border-[#27272A] hover:border-[#FAFAFA]/40 p-5 space-y-4 transition-all cursor-pointer flex flex-col justify-between"
              >
                <div className="space-y-3 w-full">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${statusMeta.badgeClass}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`}
                        />
                        {statusMeta.label}
                      </span>
                      {readyForDelivery && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          Pronto p/ entrega
                        </span>
                      )}
                      {needsEvaluationBadge && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                            evaluated
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                          }`}
                        >
                          <Star className="w-2.5 h-2.5" />
                          {evaluated ? 'Avaliado' : 'Avaliação pendente'}
                        </span>
                      )}
                    </div>
                    {project.responsibleBooker && (
                      <span className="text-[11px] text-[#71717A] truncate max-w-[140px]">
                        {project.responsibleBooker}
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-serif text-xl font-semibold text-[#F4F4F5] group-hover:text-white truncate">
                      {project.name || 'Projeto sem nome'}
                    </h3>
                    <p className="text-xs text-[#A1A1AA] truncate mt-0.5">
                      {project.clientName || 'Cliente não informado'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#A1A1AA]">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#71717A]" />
                      {timelineLabel}
                    </span>
                  </div>
                </div>

                <div className="w-full space-y-3 pt-3 border-t border-[#27272A]">
                  <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-[#71717A]" />
                        {talentsCount} talento{talentsCount === 1 ? '' : 's'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Package className="w-3.5 h-3.5 text-[#71717A]" />
                        {packagesCount} pacote{packagesCount === 1 ? '' : 's'}
                      </span>
                    </div>
                    <span className="tabular-nums font-medium text-[#F4F4F5]">
                      {deliverablesCount > 0
                        ? `${progress}% (${deliverablesCount})`
                        : `${progress}%`}
                    </span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-[#27272A] overflow-hidden">
                    <div
                      className="h-full bg-[#FAFAFA] transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Modal de Criação / Edição */}
      <CreateProjectModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingProject(null);
        }}
        onSaved={(savedId) => {
          if (savedId) setSelectedProjectId(savedId);
        }}
        initialProject={editingProject}
        talents={talents}
        packages={packages}
      />

      {/* Drawer de Detalhes do Projeto */}
      <ProjectDetailDrawer
        project={selectedProject}
        isOpen={Boolean(selectedProject)}
        onClose={handleCloseDrawer}
        onEdit={(proj) => handleOpenEdit(proj)}
        onDeleted={() => handleCloseDrawer()}
        talents={talents}
        packages={packages}
        suppressEscape={isCreateModalOpen}
      />
    </div>
  );
}
