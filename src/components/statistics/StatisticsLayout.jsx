import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  ListOrdered,
  Activity,
  Mail,
  Download,
  ChevronDown,
  BarChart3,
  Users,
  Building2,
  Layers,
  Loader2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import PageHeader from '../ui/PageHeader';
import ActivitiesStats from './ActivitiesStats';
import PackagesStats from './PackagesStats';
import { useAuth } from '../../context/AuthContext';
import { useAccounting } from '../../context/AccountingContext';
import { fetchAgencyStatisticsSnapshot } from '../../services/statisticsService';
import { stripEmojis } from '../../utils/fichaValidation';
import {
  computeRankingStats,
  exportRankingToCsv,
  exportRankingToJson,
  extractAvailableBookers,
  formatCurrencyValue,
  getDefaultYearRange,
  normalizeCurrencyCode,
  resolveActiveAgencyContext,
} from '../../utils/statisticsUtils';

const MAIN_TABS = [
  { key: 'ranking', label: 'Ranking', Icon: ListOrdered },
  { key: 'atividades', label: 'Atividades', Icon: Activity },
  { key: 'pacotes', label: 'Pacotes', Icon: Mail },
];

const RANKING_SUB_MENUS = [
  {
    key: 'talentos',
    label: 'Talentos',
    pageTitle: 'Ranking de Talentos',
    tableColumnHeader: 'Talento',
    Icon: Users,
  },
  {
    key: 'clientes',
    label: 'Clientes',
    pageTitle: 'Ranking de Clientes',
    tableColumnHeader: 'Cliente',
    Icon: Building2,
  },
  {
    key: 'departamentos',
    label: 'Departamentos',
    pageTitle: 'Ranking de Departamentos',
    tableColumnHeader: 'Departamento',
    Icon: Layers,
  },
];

export default function StatisticsLayout({
  talents: propTalents = [],
  contactsData: propContacts = null,
  packages: propPackages = [],
  projects: propProjects = null,
  workspaceName = 'Évora Models',
}) {
  const { user, userProfile, authLoading } = useAuth();
  const {
    entries: liveAccountingEntries,
    loading: accountingLoading,
  } = useAccounting();
  const defaultRange = useMemo(() => getDefaultYearRange(), []);
  const agencyContext = useMemo(
    () =>
      resolveActiveAgencyContext({
        user,
        userProfile,
        workspaceName,
      }),
    [user, userProfile, workspaceName]
  );

  const [activeMainTab, setActiveMainTab] = useState('ranking');
  const [activeRankingSubMenu, setActiveRankingSubMenu] = useState('talentos');

  const [dateFrom, setDateFrom] = useState(defaultRange.from);
  const [dateTo, setDateTo] = useState(defaultRange.to);
  const [currency, setCurrency] = useState('BRL - Real Brasileiro');
  const [gender, setGender] = useState('Todos');
  const [booker, setBooker] = useState('Todos');
  const [responsibleBooker, setResponsibleBooker] = useState('Qualquer');
  const [jobType, setJobType] = useState('Apenas trabalhos fechados');
  const [analyzeByClosingDate, setAnalyzeByClosingDate] = useState(false);
  const [classificationLimit, setClassificationLimit] = useState('10');
  const [showActiveTalentsWithoutJobs, setShowActiveTalentsWithoutJobs] =
    useState(false);
  const [includeExtraCommission, setIncludeExtraCommission] = useState(true);

  const [appliedFilters, setAppliedFilters] = useState({
    dateFrom: defaultRange.from,
    dateTo: defaultRange.to,
    currency: 'BRL - Real Brasileiro',
    gender: 'Todos',
    booker: 'Todos',
    responsibleBooker: 'Qualquer',
    jobType: 'Apenas trabalhos fechados',
    analyzeByClosingDate: false,
    classificationLimit: '10',
    showActiveTalentsWithoutJobs: false,
    includeExtraCommission: true,
  });

  const [snapshot, setSnapshot] = useState(() => ({
    talents: Array.isArray(propTalents) ? propTalents : [],
    contactsData: propContacts || { clientes: [], fornecedores: [], outros: [] },
    projects: [],
    packages: Array.isArray(propPackages) ? propPackages : [],
    calendarEvents: [],
    activityLogs: [],
    accountingEntries: [],
    loadedAt: null,
    partialErrors: [],
  }));
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState(null);
  const [isExportDropdownOpen, setIsExportDropdownOpen] = useState(false);

  const exportRef = useRef(null);
  const feedbackTimerRef = useRef(null);

  const showFeedback = useCallback((type, text) => {
    setFeedbackMsg({ type, text });
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      setFeedbackMsg(null);
    }, 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const loadStatisticsData = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const nextSnapshot = await fetchAgencyStatisticsSnapshot({
        fallbackTalents: propTalents,
        fallbackContacts: propContacts,
        fallbackPackages: propPackages,
        agencyContext,
      });
      if (nextSnapshot && typeof nextSnapshot === 'object') {
        setSnapshot(nextSnapshot);
      }
      const partialErrors = Array.isArray(nextSnapshot?.partialErrors)
        ? nextSnapshot.partialErrors
        : [];
      if (partialErrors.length > 0) {
        setLoadError(
          `Algumas coleções não puderam ser carregadas (${partialErrors.join(', ')}). Exibindo dados disponíveis.`
        );
      }
    } catch (err) {
      console.error('[Estatisticas] Erro ao carregar dados:', err);
      setLoadError(
        'Não foi possível carregar os dados estatísticos do Firestore. Tente novamente.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [propTalents, propContacts, propPackages, agencyContext]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setIsLoading(false);
      return;
    }
    loadStatisticsData();
  }, [user?.uid, authLoading]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (exportRef.current && !exportRef.current.contains(event.target)) {
        setIsExportDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const effectiveTalents = useMemo(
    () =>
      Array.isArray(propTalents) && propTalents.length > 0
        ? propTalents
        : Array.isArray(snapshot?.talents)
        ? snapshot.talents
        : [],
    [propTalents, snapshot?.talents]
  );

  const effectivePackages = useMemo(
    () =>
      Array.isArray(propPackages) && propPackages.length > 0
        ? propPackages
        : Array.isArray(snapshot?.packages)
        ? snapshot.packages
        : [],
    [propPackages, snapshot?.packages]
  );

  const effectiveContacts = useMemo(() => {
    const propCount =
      (propContacts?.clientes?.length || 0) +
      (propContacts?.fornecedores?.length || 0) +
      (propContacts?.outros?.length || 0);
    if (propCount > 0) return propContacts;
    return (
      snapshot?.contactsData ||
      propContacts || { clientes: [], fornecedores: [], outros: [] }
    );
  }, [propContacts, snapshot?.contactsData]);

  const effectiveProjects = useMemo(
    () =>
      Array.isArray(propProjects) && propProjects.length > 0
        ? propProjects
        : Array.isArray(snapshot?.projects)
        ? snapshot.projects
        : [],
    [propProjects, snapshot?.projects]
  );

  const availableBookers = useMemo(
    () =>
      extractAvailableBookers({
        talents: effectiveTalents,
        contactsData: effectiveContacts,
        projects: effectiveProjects,
        calendarEvents: snapshot?.calendarEvents || [],
        packages: effectivePackages,
        currentUser: user,
      }),
    [
      effectiveTalents,
      effectiveContacts,
      effectiveProjects,
      snapshot?.calendarEvents,
      effectivePackages,
      user,
    ]
  );

  const currentRankingConfig = useMemo(
    () =>
      RANKING_SUB_MENUS.find((item) => item.key === activeRankingSubMenu) ||
      RANKING_SUB_MENUS[0],
    [activeRankingSubMenu]
  );

  const effectiveAccountingEntries = useMemo(() => {
    if (!accountingLoading && Array.isArray(liveAccountingEntries)) {
      return liveAccountingEntries;
    }
    if (
      Array.isArray(liveAccountingEntries) &&
      liveAccountingEntries.length > 0
    ) {
      return liveAccountingEntries;
    }
    return Array.isArray(snapshot?.accountingEntries)
      ? snapshot.accountingEntries
      : [];
  }, [
    accountingLoading,
    liveAccountingEntries,
    snapshot?.accountingEntries,
  ]);

  const rankingStats = useMemo(
    () =>
      computeRankingStats({
        dimension: activeRankingSubMenu,
        talents: effectiveTalents,
        contactsData: effectiveContacts,
        projects: effectiveProjects,
        packages: effectivePackages,
        calendarEvents: snapshot?.calendarEvents || [],
        accountingEntries: effectiveAccountingEntries,
        filters: appliedFilters,
        currentUser: user,
        agencyContext,
      }),
    [
      activeRankingSubMenu,
      effectiveTalents,
      effectiveContacts,
      effectiveProjects,
      effectivePackages,
      snapshot?.calendarEvents,
      effectiveAccountingEntries,
      appliedFilters,
      user,
      agencyContext,
    ]
  );

  const rankingRows = Array.isArray(rankingStats?.rows) ? rankingStats.rows : [];
  const rankingTotalRevenue = Number(rankingStats?.totalRevenue) || 0;
  const rankingTotalJobs = Number(rankingStats?.totalJobs) || 0;
  const rankingTotalPackages = Number(rankingStats?.totalPackages) || 0;
  const rankingHasFinancialRecords = Boolean(rankingStats?.hasFinancialRecords);

  const handleSelectRankingSubMenu = useCallback((nextKey) => {
    setActiveRankingSubMenu(nextKey);
    if (nextKey === 'departamentos') {
      setBooker('Todos');
      setResponsibleBooker('Qualquer');
      setGender('Todos');
      setShowActiveTalentsWithoutJobs(false);
      setAppliedFilters((prev) => ({
        ...prev,
        booker: 'Todos',
        responsibleBooker: 'Qualquer',
        gender: 'Todos',
        showActiveTalentsWithoutJobs: false,
      }));
    } else if (nextKey === 'clientes') {
      setGender('Todos');
      setShowActiveTalentsWithoutJobs(false);
      setAppliedFilters((prev) => ({
        ...prev,
        gender: 'Todos',
        showActiveTalentsWithoutJobs: false,
      }));
    }
  }, []);

  const showPackagesColumn =
    activeRankingSubMenu === 'clientes' ||
    activeRankingSubMenu === 'departamentos';

  const currencyCode = normalizeCurrencyCode(appliedFilters.currency);

  const handleApplyAndLoad = async () => {
    const effectiveBooker =
      activeRankingSubMenu === 'departamentos' ? 'Todos' : booker;
    const effectiveResponsibleBooker =
      activeRankingSubMenu === 'departamentos' ? 'Qualquer' : responsibleBooker;
    const effectiveGender =
      activeRankingSubMenu === 'talentos' ? gender : 'Todos';
    const nextFilters = {
      dateFrom: stripEmojis(dateFrom).trim(),
      dateTo: stripEmojis(dateTo).trim(),
      currency,
      gender: effectiveGender,
      booker: effectiveBooker,
      responsibleBooker: effectiveResponsibleBooker,
      jobType,
      analyzeByClosingDate,
      classificationLimit,
      showActiveTalentsWithoutJobs:
        activeRankingSubMenu === 'talentos'
          ? showActiveTalentsWithoutJobs
          : false,
      includeExtraCommission,
    };
    setDateFrom(nextFilters.dateFrom);
    setDateTo(nextFilters.dateTo);
    setAppliedFilters(nextFilters);
    await loadStatisticsData();
  };

  const handleExport = (format) => {
    setIsExportDropdownOpen(false);
    if (rankingRows.length === 0) {
      showFeedback(
        'warning',
        'Não há linhas filtradas para exportar no período selecionado.'
      );
      return;
    }

    const ok =
      format === 'json'
        ? exportRankingToJson({
            rows: rankingRows,
            dimension: activeRankingSubMenu,
            dimensionLabel: currentRankingConfig.tableColumnHeader,
            currencyCode,
            dateFrom: appliedFilters.dateFrom,
            dateTo: appliedFilters.dateTo,
            totalRevenue: rankingTotalRevenue,
            totalJobs: rankingTotalJobs,
          })
        : exportRankingToCsv({
            rows: rankingRows,
            dimension: activeRankingSubMenu,
            dimensionLabel: currentRankingConfig.tableColumnHeader,
            currencyCode,
          });

    if (ok) {
      showFeedback(
        'success',
        `Ranking exportado em ${format.toUpperCase()} (${rankingRows.length} ${
          rankingRows.length === 1 ? 'registro' : 'registros'
        }).`
      );
    }
  };

  return (
    <div className="w-full space-y-6 pb-12 select-none">
      {/* Editorial Header + Main Segmented Control */}
      <PageHeader
        title="Estatísticas"
        subtitle={`${agencyContext.agencyName} • Rankings de faturamento, conversão e performance`}
        headerClassName="flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="bg-[#141417] border border-[#27272A] p-1 rounded-xl inline-flex flex-wrap items-center gap-1 self-start lg:self-auto">
          {MAIN_TABS.map(({ key, label, Icon }) => {
            const isActive = activeMainTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveMainTab(key)}
                className={`px-4 py-2 rounded-lg inline-flex items-center gap-2 text-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400/60 ${
                  isActive
                    ? 'bg-[#27272A] text-white border border-zinc-600/60 font-medium'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.03] border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </PageHeader>

      {loadError && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-300">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadStatisticsData}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-amber-500/35 hover:bg-amber-500/15 text-[11px] font-medium shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Tentar novamente</span>
          </button>
        </div>
      )}

      {feedbackMsg && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs border ${
            feedbackMsg.type === 'warning'
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
          }`}
        >
          {feedbackMsg.text}
        </div>
      )}

      {/* Tab Content: Ranking (12-column structured layout) */}
      {activeMainTab === 'ranking' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Standardized Side Navigation Rail */}
          <aside
            data-stats-rail="true"
            aria-label="Dimensões do ranking"
            className="lg:col-span-2 bg-[#141417] border border-[#27272A] rounded-2xl p-2 flex lg:flex-col gap-1.5 overflow-x-auto"
          >
            <div className="hidden lg:flex items-center justify-between px-3 pt-1.5 pb-2 border-b border-[#27272A] mb-0.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Dimensão
              </span>
            </div>

            {RANKING_SUB_MENUS.map((sub) => {
              const isSubActive = activeRankingSubMenu === sub.key;
              const SubIcon = sub.Icon;
              return (
                <button
                  key={sub.key}
                  type="button"
                  data-stats-rail-item={isSubActive ? 'active' : 'inactive'}
                  onClick={() => handleSelectRankingSubMenu(sub.key)}
                  aria-current={isSubActive ? 'page' : undefined}
                  className={`relative w-auto lg:w-full whitespace-nowrap text-left px-3 py-2.5 rounded-xl text-xs transition-all cursor-pointer inline-flex items-center gap-2.5 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400/60 ${
                    isSubActive
                      ? 'bg-[#27272A] text-[#F4F4F5] border-zinc-600/60 font-medium shadow-sm'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.03] border-transparent'
                  }`}
                >
                  {isSubActive && (
                    <span
                      data-stats-rail-bar="true"
                      aria-hidden="true"
                      className="hidden lg:block absolute left-1 top-2 bottom-2 w-[3px] rounded-full bg-[#FAFAFA]"
                    />
                  )}
                  <SubIcon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSubActive ? 'text-[#F4F4F5] lg:ml-1' : 'text-[#A1A1AA]'
                    }`}
                  />
                  <span>{sub.label}</span>
                </button>
              );
            })}
          </aside>

          {/* Center: Opções & Filtros Card */}
          <section className="lg:col-span-5 bg-[#141417] border border-[#27272A] rounded-2xl p-6 space-y-5">
            <div className="pb-3 border-b border-[#27272A] flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#F4F4F5]">
                  Opções &amp; Filtros
                </h2>
                <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                  Configure período, moeda e critérios de apuração
                </p>
              </div>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[#A1A1AA]">
                {currentRankingConfig.label}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* De */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-medium text-[#A1A1AA]">
                  De
                </label>
                <input
                  type="text"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(stripEmojis(e.target.value))}
                  placeholder="dd/mm/aaaa"
                  className="w-full h-9 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] outline-none tabular-nums"
                />
              </div>

              {/* Até */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-medium text-[#A1A1AA]">
                  Até
                </label>
                <input
                  type="text"
                  value={dateTo}
                  onChange={(e) => setDateTo(stripEmojis(e.target.value))}
                  placeholder="dd/mm/aaaa"
                  className="w-full h-9 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] outline-none tabular-nums"
                />
              </div>

              {/* Moeda */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-medium text-[#A1A1AA]">
                  Moeda
                </label>
                <div className="relative">
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
                  >
                    <option value="BRL - Real Brasileiro">BRL - Real Brasileiro</option>
                    <option value="USD - Dólar Americano">USD - Dólar Americano</option>
                    <option value="EUR - Euro">EUR - Euro</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Gênero (Talentos) */}
              {activeRankingSubMenu === 'talentos' && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-medium text-[#A1A1AA]">
                    Gênero
                  </label>
                  <div className="relative">
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
                    >
                      <option value="Todos">Todos</option>
                      <option value="Feminino">Feminino</option>
                      <option value="Masculino">Masculino</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              )}

              {/* Booker (Talentos & Clientes) */}
              {(activeRankingSubMenu === 'talentos' ||
                activeRankingSubMenu === 'clientes') && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-medium text-[#A1A1AA]">
                      Booker
                    </label>
                    <div className="relative">
                      <select
                        value={booker}
                        onChange={(e) => setBooker(e.target.value)}
                        className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
                      >
                        <option value="Todos">Todos</option>
                        <option value="Você">Você</option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-medium text-[#A1A1AA]">
                      Booker responsável
                    </label>
                    <div className="relative">
                      <select
                        value={responsibleBooker}
                        onChange={(e) => setResponsibleBooker(e.target.value)}
                        className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
                      >
                        <option value="Qualquer">Qualquer</option>
                        {availableBookers.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </>
              )}

              {/* Tipo de Trabalhos */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-medium text-[#A1A1AA]">
                  Tipo de trabalhos
                </label>
                <div className="relative">
                  <select
                    value={jobType}
                    onChange={(e) => setJobType(e.target.value)}
                    className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
                  >
                    <option value="Apenas trabalhos fechados">
                      Apenas trabalhos fechados
                    </option>
                    <option value="Todos os trabalhos">
                      Todos os trabalhos
                    </option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Classificação até */}
              {(activeRankingSubMenu === 'talentos' ||
                activeRankingSubMenu === 'clientes') && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-medium text-[#A1A1AA]">
                    Classificação até
                  </label>
                  <div className="relative">
                    <select
                      value={classificationLimit}
                      onChange={(e) => setClassificationLimit(e.target.value)}
                      className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
                    >
                      <option value="10">Top 10</option>
                      <option value="25">Top 25</option>
                      <option value="50">Top 50</option>
                      <option value="100">Top 100</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              )}
            </div>

            {/* Checkboxes */}
            <div className="space-y-2.5 pt-2 border-t border-[#27272A]">
              <label className="flex items-center gap-2 text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={analyzeByClosingDate}
                  onChange={(e) => setAnalyzeByClosingDate(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#FAFAFA] cursor-pointer"
                />
                <span>Analisar por data de fechamento de trabalho</span>
              </label>

              {activeRankingSubMenu === 'talentos' && (
                <label className="flex items-center gap-2 text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showActiveTalentsWithoutJobs}
                    onChange={(e) =>
                      setShowActiveTalentsWithoutJobs(e.target.checked)
                    }
                    className="w-4 h-4 rounded accent-[#FAFAFA] cursor-pointer"
                  />
                  <span>Mostrar talentos ativos sem trabalhos</span>
                </label>
              )}

              {(activeRankingSubMenu === 'clientes' ||
                activeRankingSubMenu === 'departamentos') && (
                <label className="flex items-center gap-2 text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeExtraCommission}
                    onChange={(e) =>
                      setIncludeExtraCommission(e.target.checked)
                    }
                    className="w-4 h-4 rounded accent-[#FAFAFA] cursor-pointer"
                  />
                  <span>Incluir comissão extra</span>
                </label>
              )}
            </div>

            {/* Actions: 1 White CTA + 1 Outline Button */}
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleApplyAndLoad}
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium transition-colors cursor-pointer disabled:opacity-60"
              >
                {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isLoading ? 'Carregando...' : 'Carregar dados'}</span>
              </button>

              <div ref={exportRef} className="relative">
                <button
                  type="button"
                  onClick={() => setIsExportDropdownOpen((prev) => !prev)}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  <span>Exportar</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA]" />
                </button>

                {isExportDropdownOpen && (
                  <div className="absolute left-0 mt-1.5 w-44 bg-[#141417] border border-[#27272A] rounded-xl shadow-2xl py-1.5 z-30 text-xs text-[#F4F4F5]">
                    <button
                      type="button"
                      onClick={() => handleExport('csv')}
                      className="w-full px-3.5 py-2 text-left hover:bg-[#27272A]/60 transition-colors cursor-pointer"
                    >
                      Exportar CSV (.csv)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport('json')}
                      className="w-full px-3.5 py-2 text-left hover:bg-[#27272A]/60 transition-colors cursor-pointer"
                    >
                      Exportar JSON (.json)
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Right: Ranking Results Card */}
          <section className="lg:col-span-5 bg-[#141417] border border-[#27272A] rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#27272A]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA]">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <h2 className="font-serif text-lg font-medium text-[#F4F4F5]">
                  {currentRankingConfig.pageTitle}
                </h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#09090B] border border-[#27272A] text-[#A1A1AA] tabular-nums">
                {currencyCode}
              </span>
            </div>

            {/* Subtle Emerald Total Summary Bar */}
            <div className="bg-[#09090B] border border-[#27272A] border-l-2 border-l-emerald-400 rounded-xl px-4 py-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                  Faturamento total
                </p>
                <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                  {appliedFilters.dateFrom || 'Início'} —{' '}
                  {appliedFilters.dateTo || 'Hoje'} • {rankingTotalJobs}{' '}
                  {rankingTotalJobs === 1 ? 'trabalho' : 'trabalhos'}
                </p>
              </div>
              <span className="text-xl font-bold text-[#F4F4F5] tabular-nums">
                {formatCurrencyValue(rankingTotalRevenue, currencyCode)}
              </span>
            </div>

            {!isLoading &&
              rankingRows.length > 0 &&
              (!rankingHasFinancialRecords || rankingTotalRevenue === 0) && (
                <p className="text-[11px] text-[#A1A1AA] px-1">
                  Nenhum valor financeiro registrado em {currencyCode} nos
                  eventos/projetos do período; exibindo volume operacional e
                  conversão.
                </p>
              )}

            {/* Ranking Table */}
            <div className="border border-[#27272A] rounded-xl overflow-hidden bg-[#09090B]/40">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="bg-[#09090B]/80 border-b border-[#27272A] text-[11px] uppercase tracking-wider text-[#A1A1AA] font-medium">
                      <th className="py-3 px-4 w-10">#</th>
                      <th className="py-3 px-4">
                        {currentRankingConfig.tableColumnHeader}
                      </th>
                      <th className="py-3 px-4 text-right">Trab.</th>
                      {showPackagesColumn && (
                        <th className="py-3 px-4 text-right">Pacotes</th>
                      )}
                      <th className="py-3 px-4 text-right">Faturamento</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#27272A]/60 text-xs">
                    {isLoading ? (
                      <tr>
                        <td
                          colSpan={showPackagesColumn ? 5 : 4}
                          className="py-12 px-4 text-center text-xs text-[#A1A1AA]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Apurando registros da agência...</span>
                          </span>
                        </td>
                      </tr>
                    ) : rankingRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={showPackagesColumn ? 5 : 4}
                          className="py-12 px-4 text-center text-xs text-[#A1A1AA]"
                        >
                          Nenhum dado de faturamento ou trabalho para os filtros
                          selecionados.
                        </td>
                      </tr>
                    ) : (
                      rankingRows.map((row, idx) => (
                        <tr
                          key={row.key}
                          className="hover:bg-white/[0.02] transition-colors"
                        >
                          <td className="py-2.5 px-4 text-[#A1A1AA] tabular-nums font-medium">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-medium text-[#F4F4F5] truncate max-w-[180px]">
                              {row.name}
                            </div>
                            {row.subtitle && (
                              <div className="text-[11px] text-[#A1A1AA] truncate max-w-[180px]">
                                {row.subtitle}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right text-[#A1A1AA] tabular-nums">
                            {row.jobsCount}
                          </td>
                          {showPackagesColumn && (
                            <td className="py-2.5 px-4 text-right text-[#A1A1AA] tabular-nums">
                              {row.packagesCount || 0}
                            </td>
                          )}
                          <td className="py-2.5 px-4 text-right font-medium text-[#F4F4F5] tabular-nums">
                            {formatCurrencyValue(row.revenue, currencyCode)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#141417] border-t border-[#27272A] text-xs font-semibold text-[#F4F4F5]">
                      <td colSpan={2} className="py-3 px-4">
                        Total ({rankingRows.length})
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#A1A1AA]">
                        {rankingTotalJobs}
                      </td>
                      {showPackagesColumn && (
                        <td className="py-3 px-4 text-right tabular-nums text-[#A1A1AA]">
                          {rankingTotalPackages}
                        </td>
                      )}
                      <td className="py-3 px-4 text-right tabular-nums text-emerald-400">
                        {formatCurrencyValue(rankingTotalRevenue, currencyCode)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </section>
        </div>
      )}

      {activeMainTab === 'atividades' && (
        <ActivitiesStats
          talents={effectiveTalents}
          packages={effectivePackages}
          projects={effectiveProjects}
          calendarEvents={snapshot?.calendarEvents || []}
          activityLogs={snapshot?.activityLogs || []}
          agencyContext={agencyContext}
          isLoading={isLoading}
          error={loadError}
          onRefresh={loadStatisticsData}
        />
      )}

      {activeMainTab === 'pacotes' && (
        <PackagesStats
          packages={effectivePackages}
          agencyContext={agencyContext}
          isLoading={isLoading}
          error={loadError}
          onRefresh={loadStatisticsData}
        />
      )}
    </div>
  );
}
