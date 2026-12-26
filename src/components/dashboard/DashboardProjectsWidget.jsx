import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  FolderKanban,
  Layers,
  Maximize2,
  Minimize2,
  Package,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import { auth } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import {
  PROJECT_STATUS_META,
  computeProjectProgress,
  formatProjectDateBr,
  resolveEffectiveProjectStatus,
  subscribeProjects,
} from '../../services/projectsService';
import { stripEmojis } from '../../utils/fichaValidation';
import { Skeleton } from '../ui/Skeleton';

const ACTIVE_PRIORITY_STATUSES = new Set([
  'EM_PRODUCAO',
  'ATIVO',
  'CONFIRMADO',
  'PLANEJADO',
]);

function formatProjectDateRange(startDate, endDate) {
  const start = formatProjectDateBr(startDate);
  const end = formatProjectDateBr(endDate);
  if (start && end) {
    return start === end ? start : `${start} – ${end}`;
  }
  return start || end || '';
}

/**
 * Compact Projetos summary widget for the Dashboard.
 */
export default function DashboardProjectsWidget({
  colSpan = 6,
  density = 'compact',
  isExpanded = false,
  onToggleExpand,
  isEditMode = false,
} = {}) {
  const navigate = useNavigate();
  const { user, authLoading } = useAuth();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    if (!user || !auth.currentUser) {
      setProjects([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    const unsub = subscribeProjects(
      (items) => {
        setProjects(Array.isArray(items) ? items : []);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [user?.uid, authLoading]);

  const metrics = useMemo(() => {
    let plannedCount = 0;
    let activeCount = 0;
    let confirmedCount = 0;
    let completedCount = 0;

    projects.forEach((p) => {
      const effective = resolveEffectiveProjectStatus(p);
      if (effective === 'PLANEJADO') {
        plannedCount += 1;
      } else if (effective === 'ATIVO' || effective === 'EM_PRODUCAO') {
        activeCount += 1;
      } else if (effective === 'CONFIRMADO') {
        confirmedCount += 1;
      } else if (effective === 'CONCLUIDO') {
        completedCount += 1;
      }
    });

    return {
      total: projects.length,
      plannedCount,
      activeCount,
      confirmedCount,
      completedCount,
    };
  }, [projects]);

  const isCompact = !isExpanded && density === 'compact';
  const maxProjects = isExpanded ? 12 : density === 'tall' ? 5 : 2;

  const prioritizedProjects = useMemo(() => {
    if (!Array.isArray(projects) || projects.length === 0) return [];
    const prioritized = [];
    const others = [];

    projects.forEach((project) => {
      if (!project) return;
      const effective = resolveEffectiveProjectStatus(project);
      const entry = { project, effective };
      if (ACTIVE_PRIORITY_STATUSES.has(effective)) {
        prioritized.push(entry);
      } else {
        others.push(entry);
      }
    });

    return [...prioritized, ...others];
  }, [projects]);

  const previewProjects = useMemo(
    () => prioritizedProjects.slice(0, maxProjects),
    [prioritizedProjects, maxProjects]
  );

  const hiddenCount = Math.max(
    0,
    prioritizedProjects.length - previewProjects.length
  );
  const useTwoColumns = isExpanded && colSpan >= 8 && previewProjects.length > 3;

  const metricTiles = [
    {
      id: 'total-planned',
      label: 'Total / Planejados',
      value: metrics.total,
      subLabel: `${metrics.plannedCount} planej.`,
      icon: Layers,
      iconClass:
        metrics.plannedCount > 0 ? 'text-indigo-400' : 'text-[#71717A]',
      valueClass:
        metrics.plannedCount > 0 ? 'text-indigo-400' : 'text-[#FAFAFA]',
      borderClass: 'border-[#27272A] hover:border-zinc-500',
    },
    {
      id: 'active-prod',
      label: 'Ativos / Em produção',
      value: metrics.activeCount,
      icon: Clock,
      iconClass:
        metrics.activeCount > 0 ? 'text-amber-400' : 'text-[#71717A]',
      valueClass:
        metrics.activeCount > 0 ? 'text-amber-400' : 'text-[#FAFAFA]',
      borderClass: 'border-[#27272A] hover:border-zinc-500',
    },
    {
      id: 'confirmed',
      label: 'Confirmados',
      value: metrics.confirmedCount,
      icon: Sparkles,
      iconClass:
        metrics.confirmedCount > 0 ? 'text-sky-400' : 'text-[#71717A]',
      valueClass:
        metrics.confirmedCount > 0 ? 'text-sky-400' : 'text-[#FAFAFA]',
      borderClass: 'border-[#27272A] hover:border-zinc-500',
    },
    {
      id: 'completed',
      label: 'Concluídos',
      value: metrics.completedCount,
      icon: CheckCircle2,
      iconClass: 'text-[#71717A]',
      valueClass:
        metrics.completedCount > 0 ? 'text-[#A1A1AA]' : 'text-[#71717A]',
      borderClass: 'border-[#27272A] hover:border-zinc-500',
    },
  ];

  return (
    <div
      className={`h-full flex flex-col bg-[#141417] border border-[#27272A] rounded-2xl ${
        isCompact ? 'p-4 sm:p-5 space-y-3' : 'p-5 sm:p-6 space-y-4'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#27272A]">
        <button
          type="button"
          onClick={() => navigate('/projetos')}
          className="flex items-start gap-2.5 text-left group cursor-pointer min-w-0 flex-1"
        >
          <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0 mt-0.5">
            <FolderKanban className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-medium text-[#FAFAFA] group-hover:underline leading-snug">
              Projetos
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Campanhas, produções e progresso de entregas
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/projetos?new=1')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo projeto</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/projetos')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
          >
            <span className={colSpan <= 4 ? 'hidden xl:inline' : ''}>Abrir Projetos</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          {!isEditMode && typeof onToggleExpand === 'function' && (
            <button
              type="button"
              data-dashboard-expand-btn="true"
              onClick={(e) => {
                e.stopPropagation();
                onToggleExpand();
              }}
              aria-expanded={isExpanded}
              title={isExpanded ? 'Recolher módulo' : 'Expandir módulo'}
              className="dashboard-touch-expand-btn inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              {isExpanded ? (
                <>
                  <Minimize2 className="w-3 h-3" />
                  <span className="hidden sm:inline">Recolher</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3 h-3" />
                  <span className="hidden sm:inline">Expandir</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* 4 Key Metric Tiles */}
      <div
        className={`grid ${
          colSpan <= 4 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
        } gap-2.5`}
      >
        {metricTiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => navigate('/projetos')}
              className={`text-left bg-[#09090B] border rounded-xl p-3 transition-colors cursor-pointer min-w-0 ${tile.borderClass}`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-medium text-[#A1A1AA] truncate">
                  {tile.label}
                </span>
                <Icon className={`w-3.5 h-3.5 shrink-0 ${tile.iconClass}`} />
              </div>
              {loading ? (
                <Skeleton className="h-6 w-10 mt-1.5" />
              ) : (
                <div className="flex items-baseline gap-1.5 mt-1 min-w-0">
                  <p
                    className={`text-xl font-semibold tabular-nums ${tile.valueClass}`}
                  >
                    {tile.value}
                  </p>
                  {tile.subLabel && (
                    <span className="text-[11px] text-[#71717A] tabular-nums truncate">
                      {tile.subLabel}
                    </span>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Active / Recent Projects Preview */}
      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-[#09090B] border border-[#27272A] rounded-xl px-4 py-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <Skeleton className="h-3.5 w-40" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="h-5 w-20 rounded-full shrink-0" />
              </div>
              <Skeleton className="h-1.5 w-full rounded-full" />
            </div>
          ))}
        </div>
      ) : previewProjects.length === 0 ? (
        <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-6 text-center space-y-1.5">
          <p className="text-xs font-medium text-[#A1A1AA]">
            Nenhum projeto cadastrado ainda
          </p>
          <p className="text-[11px] text-[#71717A]">
            Campanhas, produções e entregas vinculadas aparecerão aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <div
            className={
              useTwoColumns
                ? 'grid grid-cols-1 md:grid-cols-2 gap-2'
                : 'space-y-2'
            }
          >
          {previewProjects.map(({ project, effective }) => {
            const statusMeta =
              PROJECT_STATUS_META[effective] || PROJECT_STATUS_META.ATIVO;
            const titleLabel =
              stripEmojis(project.name || '') || 'Projeto sem nome';
            const clientLabel = stripEmojis(
              project.clientName || project.producer || ''
            );
            const dateRange = formatProjectDateRange(
              project.startDate,
              project.endDate
            );
            const talentsCount = Array.isArray(project.linkedTalentIds)
              ? project.linkedTalentIds.length
              : 0;
            const packagesCount = Array.isArray(project.linkedPackageTokens)
              ? project.linkedPackageTokens.length
              : 0;
            const progress = computeProjectProgress(project);

            return (
              <button
                key={project.id}
                type="button"
                onClick={() =>
                  navigate(`/projetos/${encodeURIComponent(String(project.id))}`)
                }
                className="w-full text-left bg-[#09090B] border border-[#27272A] hover:border-zinc-500 rounded-xl px-3.5 py-2.5 space-y-2 transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-medium text-[#F4F4F5] truncate">
                      {titleLabel}
                    </p>
                    {clientLabel && (
                      <p className="text-xs text-[#A1A1AA] truncate">
                        {clientLabel}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#71717A] tabular-nums pt-0.5">
                      {dateRange && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 shrink-0" />
                          <span>{dateRange}</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3 shrink-0" />
                        <span>
                          {talentsCount}{' '}
                          {talentsCount === 1 ? 'talento' : 'talentos'}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Package className="w-3 h-3 shrink-0" />
                        <span>
                          {packagesCount}{' '}
                          {packagesCount === 1 ? 'pacote' : 'pacotes'}
                        </span>
                      </span>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${statusMeta.badgeClass}`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`}
                    />
                    <span>{statusMeta.label}</span>
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="flex items-center gap-2.5">
                  <div className="flex-1 h-1.5 rounded-full bg-[#141417] border border-[#27272A] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#FAFAFA] transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-[#A1A1AA] tabular-nums shrink-0 w-8 text-right">
                    {progress}%
                  </span>
                </div>
              </button>
            );
          })}
          </div>

          {!isExpanded && hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => navigate('/projetos')}
              className="w-full pt-1 text-center text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
            >
              Ver todos os projetos (+{hiddenCount}) →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
