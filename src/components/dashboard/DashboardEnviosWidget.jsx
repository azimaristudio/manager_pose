import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Link2,
  Maximize2,
  Minimize2,
  Plus,
  Send,
} from 'lucide-react';
import { auth } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { subscribeTalentInvites } from '../../services/talentInvitesService';
import {
  DISPATCH_STATUS_META,
  buildUnifiedDispatchList,
  computeDispatchSummaryMetrics,
  formatDispatchDateTimePtBr,
} from '../../utils/dispatchLogUtils';
import { stripEmojis } from '../../utils/fichaValidation';
import { Skeleton } from '../ui/Skeleton';

/**
 * Compact Envios & Pacotes summary widget for the Dashboard.
 */
export default function DashboardEnviosWidget({
  packages = [],
  pendingUpdates = [],
  activityLogs = [],
  talents = [],
  isParentLoading = false,
  colSpan = 6,
  density = 'compact',
  isExpanded = false,
  onToggleExpand,
  isEditMode = false,
}) {
  const navigate = useNavigate();
  const { user, authLoading } = useAuth();
  const [invites, setInvites] = useState([]);
  const [invitesLoading, setInvitesLoading] = useState(true);

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    if (!user || !auth.currentUser) {
      setInvites([]);
      setInvitesLoading(false);
      return undefined;
    }

    setInvitesLoading(true);
    const unsub = subscribeTalentInvites(
      (items) => {
        setInvites(Array.isArray(items) ? items : []);
        setInvitesLoading(false);
      },
      () => {
        setInvitesLoading(false);
      },
      50
    );

    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [user?.uid, authLoading]);

  const allDispatches = useMemo(
    () =>
      buildUnifiedDispatchList({
        packages,
        invites,
        pendingUpdates,
        activityLogs,
        talents,
        currentUserEmail: String(user?.email || '').trim(),
      }),
    [packages, invites, pendingUpdates, activityLogs, talents, user?.email]
  );

  const metrics = useMemo(
    () => computeDispatchSummaryMetrics(allDispatches),
    [allDispatches]
  );

  const isCompact = !isExpanded && density === 'compact';
  const maxDispatches = isExpanded ? 12 : density === 'tall' ? 5 : 2;
  const recentDispatches = useMemo(
    () => allDispatches.slice(0, maxDispatches),
    [allDispatches, maxDispatches]
  );
  const hiddenCount = Math.max(0, allDispatches.length - recentDispatches.length);
  const useTwoColumns = isExpanded && colSpan >= 8 && recentDispatches.length > 3;

  const isLoading = isParentLoading || invitesLoading;

  const metricTiles = [
    {
      id: 'enviados',
      label: 'Enviados',
      value: metrics.enviados,
      icon: CheckCircle2,
      iconClass: 'text-[#10B981]',
      valueClass: 'text-[#10B981]',
      borderClass: 'border-[#27272A] hover:border-zinc-500',
      targetUrl: '/webmail',
    },
    {
      id: 'aguardando',
      label: 'Aguardando retorno',
      value: metrics.aguardandoRetorno,
      icon: Clock,
      iconClass:
        metrics.aguardandoRetorno > 0 ? 'text-[#F59E0B]' : 'text-[#71717A]',
      valueClass:
        metrics.aguardandoRetorno > 0 ? 'text-[#F59E0B]' : 'text-[#FAFAFA]',
      borderClass: 'border-[#27272A] hover:border-zinc-500',
      targetUrl: '/webmail',
    },
    {
      id: 'links',
      label: 'Links gerados',
      value: metrics.linksGerados,
      icon: Link2,
      iconClass:
        metrics.linksGerados > 0 ? 'text-[#F59E0B]' : 'text-[#71717A]',
      valueClass:
        metrics.linksGerados > 0 ? 'text-[#F59E0B]' : 'text-[#FAFAFA]',
      borderClass: 'border-[#27272A] hover:border-zinc-500',
      targetUrl: '/webmail',
    },
    {
      id: 'devolvidos',
      label: 'Devolvidos',
      value: metrics.devolvidos,
      icon: AlertTriangle,
      iconClass: metrics.devolvidos > 0 ? 'text-[#EF4444]' : 'text-[#71717A]',
      valueClass:
        metrics.devolvidos > 0 ? 'text-[#EF4444]' : 'text-[#71717A]',
      borderClass:
        metrics.devolvidos > 0
          ? 'border-red-500/35 hover:border-red-400/70'
          : 'border-[#27272A] hover:border-zinc-500',
      targetUrl: '/webmail/bounced',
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
          onClick={() => navigate('/webmail')}
          className="flex items-start gap-2.5 text-left group cursor-pointer min-w-0 flex-1"
        >
          <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0 mt-0.5">
            <Send className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-medium text-[#FAFAFA] group-hover:underline leading-snug">
              Envios &amp; Pacotes
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Resumo de disparos e links enviados
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/webmail/new')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo envio</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/webmail')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
          >
            <span className={colSpan <= 4 ? 'hidden xl:inline' : ''}>Abrir Envios</span>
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
              onClick={() => navigate(tile.targetUrl)}
              className={`text-left bg-[#09090B] border rounded-xl p-3 transition-colors cursor-pointer min-w-0 ${tile.borderClass}`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-medium text-[#A1A1AA] truncate">
                  {tile.label}
                </span>
                <Icon className={`w-3.5 h-3.5 shrink-0 ${tile.iconClass}`} />
              </div>
              {isLoading ? (
                <Skeleton className="h-6 w-10 mt-1.5" />
              ) : (
                <p
                  className={`text-xl font-semibold tabular-nums mt-1 ${tile.valueClass}`}
                >
                  {tile.value}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {/* Recent Dispatches */}
      {isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-[#09090B] border border-[#27272A] rounded-xl px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-3 w-48" />
              </div>
              <Skeleton className="h-5 w-20 rounded-full shrink-0" />
            </div>
          ))}
        </div>
      ) : recentDispatches.length === 0 ? (
        <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-6 text-center space-y-1.5">
          <p className="text-xs font-medium text-[#A1A1AA]">
            Nenhum envio registrado ainda
          </p>
          <p className="text-[11px] text-[#71717A]">
            Pacotes de casting, convites e mensagens enviadas aparecerão aqui.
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
          {recentDispatches.map((item) => {
            const statusMeta =
              DISPATCH_STATUS_META[item.status] || DISPATCH_STATUS_META.enviado;
            const recipientLabel =
              stripEmojis(item.recipientName || '') || 'Destinatário';
            const subjectLabel =
              stripEmojis(item.subject || item.channel || '') || 'Envio';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  navigate(
                    `/webmail?dispatch=${encodeURIComponent(String(item.id))}`
                  )
                }
                className="w-full text-left bg-[#09090B] border border-[#27272A] hover:border-zinc-500 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium text-[#F4F4F5] truncate">
                    {recipientLabel}
                  </p>
                  <p className="text-xs text-[#A1A1AA] truncate">
                    {subjectLabel}
                  </p>
                  <p className="text-[11px] text-[#71717A] tabular-nums">
                    {formatDispatchDateTimePtBr(item.timestampMs)}
                  </p>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${statusMeta.badgeClass}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`}
                  />
                  <span>{statusMeta.label}</span>
                </span>
              </button>
            );
          })}
          </div>

          {!isExpanded && hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => navigate('/webmail')}
              className="w-full pt-1 text-center text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
            >
              Ver todos os envios (+{hiddenCount}) →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
