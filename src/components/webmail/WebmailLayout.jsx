import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Mail,
  Plus,
  Search,
  Send,
  X,
} from 'lucide-react';
import { auth } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { usePendingActions } from '../../context/PendingActionsContext';
import {
  markPackageAsSent,
  subscribePackages,
} from '../../services/packagesService';
import { subscribeTalentInvites } from '../../services/talentInvitesService';
import { subscribeToRecentActivityLogs } from '../../services/auditLogService';
import { stripEmojis } from '../../utils/fichaValidation';
import {
  DISPATCH_STATUS_META,
  buildUnifiedDispatchList,
  formatDispatchDateTimePtBr,
} from '../../utils/dispatchLogUtils';
import PageHeader from '../ui/PageHeader';
import SlidingIndicator, { useSlidingIndicator } from '../ui/SlidingIndicator';
import { TableRowSkeleton } from '../ui/Skeleton';
import DispatchDetailDrawer from './DispatchDetailDrawer';
import QuickComposeModal from './QuickComposeModal';

const FILTER_TABS = [
  { id: 'todos', label: 'Todos' },
  { id: 'pacotes', label: 'Pacotes' },
  { id: 'link_gerado', label: 'Links gerados' },
  { id: 'polas', label: 'Polas / Medidas' },
  { id: 'avisos', label: 'Avisos' },
  { id: 'devolvidos', label: 'Devolvidos' },
];

function resolveInitialTab(pathname) {
  if (pathname === '/webmail/bounced') return 'devolvidos';
  return 'todos';
}

export default function WebmailLayout({ talents = [], contactsData = {} }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { pendingUpdates } = usePendingActions();

  const [packages, setPackages] = useState([]);
  const [invites, setInvites] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [packagesLoading, setPackagesLoading] = useState(true);
  const [invitesLoading, setInvitesLoading] = useState(true);

  const [activeTab, setActiveTab] = useState(() =>
    resolveInitialTab(location.pathname)
  );
  const [kpiFilter, setKpiFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDispatch, setSelectedDispatch] = useState(null);
  const [isComposeOpen, setIsComposeOpen] = useState(
    () => location.pathname === '/webmail/new'
  );
  const [toast, setToast] = useState(null);

  const toastTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (location.pathname === '/webmail/new') {
      setIsComposeOpen(true);
    } else if (location.pathname === '/webmail/bounced') {
      setActiveTab('devolvidos');
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!user || !auth.currentUser) {
      setPackages([]);
      setInvites([]);
      setActivityLogs([]);
      setPackagesLoading(false);
      setInvitesLoading(false);
      return undefined;
    }

    setPackagesLoading(true);
    setInvitesLoading(true);

    const unsubPackages = subscribePackages(
      (items) => {
        setPackages(Array.isArray(items) ? items : []);
        setPackagesLoading(false);
      },
      () => setPackagesLoading(false),
      { includeDeleted: false }
    );

    const unsubInvites = subscribeTalentInvites(
      (items) => {
        setInvites(Array.isArray(items) ? items : []);
        setInvitesLoading(false);
      },
      () => setInvitesLoading(false),
      50
    );

    const unsubLogs = subscribeToRecentActivityLogs(
      (items) => {
        setActivityLogs(Array.isArray(items) ? items : []);
      },
      () => {},
      60
    );

    return () => {
      if (typeof unsubPackages === 'function') unsubPackages();
      if (typeof unsubInvites === 'function') unsubInvites();
      if (typeof unsubLogs === 'function') unsubLogs();
    };
  }, [user?.uid]);

  const showToast = (toastObj) => {
    setToast(toastObj);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  const userEmail = String(user?.email || '').trim();

  const allDispatches = useMemo(
    () =>
      buildUnifiedDispatchList({
        packages,
        invites,
        pendingUpdates,
        activityLogs,
        talents,
        currentUserEmail: userEmail,
      }),
    [packages, invites, pendingUpdates, activityLogs, talents, userEmail]
  );

  const kpiStats = useMemo(() => {
    const total = allDispatches.filter((d) => d.status !== 'link_gerado').length;
    const opened = allDispatches.filter((d) => d.status === 'aberto').length;
    const bounced = allDispatches.filter((d) => d.status === 'devolvido').length;
    const awaiting = allDispatches.filter((d) => d.awaitingReturn).length;
    return { total, opened, bounced, awaiting };
  }, [allDispatches]);

  const tabCounts = useMemo(
    () => ({
      todos: allDispatches.length,
      pacotes: allDispatches.filter((d) => d.category === 'pacotes').length,
      link_gerado: allDispatches.filter((d) => d.status === 'link_gerado').length,
      polas: allDispatches.filter((d) => d.category === 'polas').length,
      avisos: allDispatches.filter((d) => d.category === 'avisos').length,
      devolvidos: allDispatches.filter((d) => d.status === 'devolvido').length,
    }),
    [allDispatches]
  );

  const tabIndicator = useSlidingIndicator(activeTab, [
    tabCounts.todos,
    tabCounts.pacotes,
    tabCounts.link_gerado,
    tabCounts.polas,
    tabCounts.avisos,
    tabCounts.devolvidos,
  ]);

  const filteredDispatches = useMemo(() => {
    const q = stripEmojis(searchQuery).trim().toLowerCase();

    return allDispatches.filter((item) => {
      if (activeTab === 'devolvidos') {
        if (item.status !== 'devolvido') return false;
      } else if (activeTab === 'link_gerado') {
        if (item.status !== 'link_gerado') return false;
      } else if (activeTab !== 'todos' && item.category !== activeTab) {
        return false;
      }

      if (kpiFilter === 'enviados' && item.status === 'link_gerado') {
        return false;
      }
      if (kpiFilter === 'aberto' && item.status !== 'aberto') return false;
      if (kpiFilter === 'devolvido' && item.status !== 'devolvido') return false;
      if (kpiFilter === 'aguardando' && !item.awaitingReturn) return false;

      if (!q) return true;

      const haystack = [
        item.recipientName,
        item.recipientEmail,
        item.subject,
        item.channel,
        ...(Array.isArray(item.talentNames) ? item.talentNames : []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [allDispatches, activeTab, kpiFilter, searchQuery]);

  const isLoading = packagesLoading || invitesLoading;
  const hasActiveFilters =
    activeTab !== 'todos' || kpiFilter !== 'all' || searchQuery.trim() !== '';

  const handleToggleKpi = (targetKey) => {
    setKpiFilter((prev) => (prev === targetKey ? 'all' : targetKey));
  };

  const handleNavigatePackage = (token) => {
    if (!token) return;
    setSelectedDispatch(null);
    navigate(`/pacotes?token=${encodeURIComponent(token)}`);
  };

  const handleNavigateTalent = (talentId) => {
    if (!talentId) return;
    setSelectedDispatch(null);
    navigate(`/talentos?talent=${encodeURIComponent(talentId)}`);
  };

  const handleMarkPackageSent = async (packageToken, channel = 'Manual') => {
    if (!packageToken) return;
    try {
      await markPackageAsSent(packageToken, { channel, user });
      setSelectedDispatch((curr) =>
        curr && curr.packageToken === packageToken
          ? {
              ...curr,
              status: 'enviado',
              channel,
              awaitingReturn: true,
            }
          : curr
      );
      showToast({
        title: 'Pacote marcado como enviado',
        subtitle: `Canal registrado: ${channel}.`,
      });
    } catch (err) {
      showToast({
        title: 'Erro ao atualizar pacote',
        subtitle: err?.message || 'Não foi possível marcar como enviado.',
      });
    }
  };

  return (
    <div className="w-full space-y-6 pb-12 select-none">
      {/* Toast Feedback */}
      {toast && (
        <div className="fixed top-20 right-6 z-50 max-w-md bg-[#141417] text-[#F4F4F5] px-4 py-3.5 rounded-xl shadow-2xl border border-[#27272A] border-l-4 border-l-emerald-500 flex items-start gap-3 animate-content-fade">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="flex-1 text-xs">
            <p className="font-semibold text-[#F4F4F5]">{toast.title}</p>
            {toast.subtitle && (
              <p className="text-[#A1A1AA] mt-0.5">{toast.subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Fechar notificação"
            className="text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Standardized PageHeader */}
      <PageHeader
        title="Envios"
        subtitle="Central de disparos de pacotes, convites e comunicação com clientes e talentos"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          {userEmail && (
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#141417] border border-[#27272A] text-xs text-[#A1A1AA]">
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Reply-To:</span>
              <span className="font-medium text-[#F4F4F5] truncate max-w-[180px]">
                {userEmail}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsComposeOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] font-medium text-xs sm:text-sm transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.25]" />
            <span>Novo envio</span>
          </button>
        </div>
      </PageHeader>

      {/* Compact Clickable KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => handleToggleKpi('enviados')}
          className={`bg-[#141417] border rounded-xl p-3.5 text-left transition-colors cursor-pointer ${
            kpiFilter === 'enviados'
              ? 'border-zinc-400/70'
              : 'border-[#27272A] hover:border-zinc-600'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
            <span>Total enviados</span>
            <Send className="w-3.5 h-3.5" />
          </div>
          <p className="text-2xl font-serif font-semibold text-[#F4F4F5] mt-1 tabular-nums">
            {kpiStats.total}
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleToggleKpi('aberto')}
          className={`bg-[#141417] border rounded-xl p-3.5 text-left transition-colors cursor-pointer ${
            kpiFilter === 'aberto'
              ? 'border-sky-400/70'
              : 'border-[#27272A] hover:border-zinc-600'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
            <span>Abertos</span>
            <Eye className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <p className="text-2xl font-serif font-semibold text-[#F4F4F5] mt-1 tabular-nums">
            {kpiStats.opened}
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleToggleKpi('devolvido')}
          className={`bg-[#141417] border rounded-xl p-3.5 text-left transition-colors cursor-pointer ${
            kpiFilter === 'devolvido'
              ? 'border-red-400/70'
              : 'border-[#27272A] hover:border-zinc-600'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
            <span>Devolvidos</span>
            <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
          </div>
          <p className="text-2xl font-serif font-semibold text-[#F4F4F5] mt-1 tabular-nums">
            {kpiStats.bounced}
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleToggleKpi('aguardando')}
          className={`bg-[#141417] border rounded-xl p-3.5 text-left transition-colors cursor-pointer ${
            kpiFilter === 'aguardando'
              ? 'border-amber-400/70'
              : 'border-[#27272A] hover:border-zinc-600'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
            <span>Aguardando retorno</span>
            <Clock className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <p className="text-2xl font-serif font-semibold text-[#F4F4F5] mt-1 tabular-nums">
            {kpiStats.awaiting}
          </p>
        </button>
      </div>

      {/* Filter Tabs (Sliding Indicator) + Search Toolbar */}
      <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          ref={tabIndicator.containerRef}
          className="relative flex items-center gap-1 overflow-x-auto no-scrollbar p-1 bg-[#09090B] border border-[#27272A] rounded-xl"
        >
          <SlidingIndicator
            style={tabIndicator.indicatorStyle}
            variant="pill"
          />
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const count = tabCounts[tab.id] ?? 0;
            return (
              <button
                key={tab.id}
                ref={tabIndicator.registerItem(tab.id)}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative z-10 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                  isActive
                    ? 'text-white font-medium'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="px-1.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] font-semibold tabular-nums text-[#A1A1AA]">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-96 min-w-0 shrink-0">
          <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(stripEmojis(e.target.value))}
            placeholder="Buscar destinatário, e-mail ou pacote..."
            className="w-full min-w-0 pl-9 pr-8 py-2 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Dispatch List / Table */}
      <div className="bg-[#141417] border border-[#27272A] rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#09090B]/40 border-b border-[#27272A] text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                  <th className="py-3 px-4">Destinatário</th>
                  <th className="py-3 px-4">Assunto / Pacote</th>
                  <th className="py-3 px-4">Canal</th>
                  <th className="py-3 px-4">Reply-To</th>
                  <th className="py-3 px-4">Data</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody>
                <TableRowSkeleton columns={6} rows={5} />
              </tbody>
            </table>
          </div>
        ) : filteredDispatches.length === 0 ? (
          <div className="py-16 px-6 flex flex-col items-center justify-center text-center animate-content-fade">
            <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] mb-4">
              <Send className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-lg font-medium text-[#F4F4F5]">
              {hasActiveFilters
                ? 'Nenhum envio encontrado para este filtro'
                : 'Nenhum envio registrado ainda'}
            </h3>
            <p className="text-xs text-[#A1A1AA] mt-1.5 max-w-md leading-relaxed">
              {hasActiveFilters
                ? 'Ajuste a busca ou limpe os filtros para visualizar todos os envios de pacotes, convites e comunicados.'
                : 'Quando você criar pacotes de casting, enviar convites da Ficha Online ou disparar mensagens pelo botão Novo envio, o histórico aparecerá aqui.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('todos');
                    setKpiFilter('all');
                    setSearchQuery('');
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
                >
                  Limpar filtros
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsComposeOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Novo envio</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#09090B]/40 border-b border-[#27272A] text-[11px] uppercase tracking-wider text-[#A1A1AA] font-medium">
                    <th className="py-3 px-4">Destinatário</th>
                    <th className="py-3 px-4">Assunto / Pacote</th>
                    <th className="py-3 px-4">Canal</th>
                    <th className="py-3 px-4">Reply-To</th>
                    <th className="py-3 px-4">Data</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272A]/70">
                  {filteredDispatches.map((item) => {
                    const statusMeta =
                      DISPATCH_STATUS_META[item.status] ||
                      DISPATCH_STATUS_META.enviado;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelectedDispatch(item)}
                        className="hover:bg-white/[0.03] transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 max-w-[210px]">
                          <p className="font-medium text-[#F4F4F5] truncate">
                            {item.recipientName || 'Destinatário'}
                          </p>
                          {item.recipientEmail && (
                            <p className="text-[11px] text-[#A1A1AA] truncate mt-0.5">
                              {item.recipientEmail}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 max-w-[280px]">
                          <p className="text-[#F4F4F5] truncate">
                            {item.subject}
                          </p>
                          {Array.isArray(item.talentNames) &&
                            item.talentNames.length > 0 && (
                              <p className="text-[11px] text-[#A1A1AA] truncate mt-0.5">
                                {item.talentNames.slice(0, 3).join(', ')}
                                {item.talentNames.length > 3
                                  ? ` +${item.talentNames.length - 3}`
                                  : ''}
                              </p>
                            )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-1 rounded-full bg-[#09090B] border border-[#27272A] text-[11px] text-[#A1A1AA]">
                            {item.channel}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 max-w-[180px] text-[#A1A1AA] truncate">
                          {item.expectsReply === false
                            ? 'Sem resposta (No-Reply)'
                            : item.replyTo || '—'}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-[11px] text-[#A1A1AA] tabular-nums">
                          {formatDispatchDateTimePtBr(item.timestampMs)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-[#27272A]/70">
              {filteredDispatches.map((item) => {
                const statusMeta =
                  DISPATCH_STATUS_META[item.status] ||
                  DISPATCH_STATUS_META.enviado;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedDispatch(item)}
                    className="w-full p-4 text-left hover:bg-white/[0.03] transition-colors space-y-2 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#F4F4F5] truncate">
                          {item.recipientName || 'Destinatário'}
                        </p>
                        {item.recipientEmail && (
                          <p className="text-[11px] text-[#A1A1AA] truncate">
                            {item.recipientEmail}
                          </p>
                        )}
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#F4F4F5] line-clamp-2">
                      {item.subject}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A1A1AA]">
                      <span>{item.channel}</span>
                      <span className="tabular-nums">
                        {formatDispatchDateTimePtBr(item.timestampMs)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Detail Side Drawer */}
      <DispatchDetailDrawer
        dispatch={selectedDispatch}
        onClose={() => setSelectedDispatch(null)}
        userEmail={userEmail}
        onNavigatePackage={handleNavigatePackage}
        onNavigateTalent={handleNavigateTalent}
        onMarkPackageSent={handleMarkPackageSent}
        onCopyToast={showToast}
      />

      {/* Quick Compose Launcher Modal */}
      <QuickComposeModal
        isOpen={isComposeOpen}
        onClose={() => {
          setIsComposeOpen(false);
          if (location.pathname === '/webmail/new') {
            navigate('/webmail', { replace: true });
          }
        }}
        talents={talents}
        contactsData={contactsData}
        packages={packages}
        userEmail={userEmail}
        onDispatchLogged={showToast}
      />
    </div>
  );
}
