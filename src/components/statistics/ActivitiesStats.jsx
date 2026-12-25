import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  Search,
  Activity,
  Loader2,
  AlertTriangle,
  Calendar,
  Package,
  Users,
  Briefcase,
  Building2,
} from 'lucide-react';
import ActivityActionBadge from '../dashboard/ActivityActionBadge';
import { stripEmojis } from '../../utils/fichaValidation';
import { computeActivitiesStats } from '../../utils/statisticsUtils';

const SEARCH_PLACEHOLDERS = {
  Talento: 'Pesquisar talento, código ou ID...',
  Booker: 'Pesquisar booker ou e-mail...',
  Departamento: 'Pesquisar departamento ou categoria...',
};

export default function ActivitiesStats({
  talents = [],
  packages = [],
  projects = [],
  calendarEvents = [],
  activityLogs = [],
  agencyContext = null,
  isLoading = false,
  error = '',
  onRefresh = null,
}) {
  const [filterBy, setFilterBy] = useState('Talento');
  const [talentQuery, setTalentQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [resultsMode, setResultsMode] = useState('Gráfico');
  const [showSentPackages, setShowSentPackages] = useState(false);
  const [includeTechnicalLogs, setIncludeTechnicalLogs] = useState(false);

  const stats = useMemo(
    () =>
      computeActivitiesStats({
        activityLogs,
        calendarEvents,
        packages,
        projects,
        talents,
        agencyContext,
        filters: {
          filterBy,
          talentQuery: stripEmojis(talentQuery).trim(),
          dateFrom: stripEmojis(dateFrom).trim(),
          dateTo: stripEmojis(dateTo).trim(),
          showSentPackages,
          includeTechnicalLogs,
        },
      }),
    [
      activityLogs,
      calendarEvents,
      packages,
      projects,
      talents,
      agencyContext,
      filterBy,
      talentQuery,
      dateFrom,
      dateTo,
      showSentPackages,
      includeTechnicalLogs,
    ]
  );

  const maxMonthCount = useMemo(
    () => Math.max(1, ...stats.byMonth.map((m) => m.count)),
    [stats.byMonth]
  );

  const handleSearch = async () => {
    setTalentQuery((prev) => stripEmojis(prev).trim());
    setDateFrom((prev) => stripEmojis(prev).trim());
    setDateTo((prev) => stripEmojis(prev).trim());
    if (typeof onRefresh === 'function') {
      await onRefresh();
    }
  };

  const segmentKpiLabel =
    filterBy === 'Booker'
      ? 'Bookers no filtro'
      : filterBy === 'Departamento'
      ? 'Departamentos no filtro'
      : 'Talentos no filtro';

  const SegmentKpiIcon =
    filterBy === 'Booker'
      ? Briefcase
      : filterBy === 'Departamento'
      ? Building2
      : Users;

  const searchPlaceholder =
    SEARCH_PLACEHOLDERS[filterBy] || SEARCH_PLACEHOLDERS.Talento;

  return (
    <div className="space-y-6 select-none">
      {/* Filter Card */}
      <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Filtrar por
            </label>
            <div className="relative">
              <select
                value={filterBy}
                onChange={(e) => setFilterBy(e.target.value)}
                className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
              >
                <option value="Talento">Talento</option>
                <option value="Booker">Booker</option>
                <option value="Departamento">Departamento</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5 lg:col-span-2">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Talento / Busca
            </label>
            <input
              type="text"
              value={talentQuery}
              onChange={(e) => setTalentQuery(stripEmojis(e.target.value))}
              placeholder={searchPlaceholder}
              className="w-full h-9 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              De
            </label>
            <input
              type="text"
              value={dateFrom}
              onChange={(e) => setDateFrom(stripEmojis(e.target.value))}
              placeholder="dd/mm/aaaa"
              className="w-full h-9 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none tabular-nums"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Até
            </label>
            <input
              type="text"
              value={dateTo}
              onChange={(e) => setDateTo(stripEmojis(e.target.value))}
              placeholder="dd/mm/aaaa"
              className="w-full h-9 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none tabular-nums"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Resultados
            </label>
            <div className="relative">
              <select
                value={resultsMode}
                onChange={(e) => setResultsMode(e.target.value)}
                className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
              >
                <option value="Gráfico">Gráfico</option>
                <option value="Lista">Lista</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-[#27272A] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer">
              <input
                type="checkbox"
                checked={showSentPackages}
                onChange={(e) => setShowSentPackages(e.target.checked)}
                className="w-4 h-4 rounded accent-[#FAFAFA] cursor-pointer"
              />
              <span>Mostrar pacotes enviados</span>
            </label>

            <label className="inline-flex items-center gap-2 text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer">
              <input
                type="checkbox"
                checked={includeTechnicalLogs}
                onChange={(e) => setIncludeTechnicalLogs(e.target.checked)}
                className="w-4 h-4 rounded accent-[#FAFAFA] cursor-pointer"
              />
              <span>Incluir logs técnicos</span>
              {!includeTechnicalLogs && stats.summary.hiddenTechnicalCount > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#09090B] border border-[#27272A] text-zinc-500 tabular-nums">
                  {stats.summary.hiddenTechnicalCount} ocultos
                </span>
              )}
            </label>
          </div>

          <button
            type="button"
            onClick={handleSearch}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium transition-colors cursor-pointer disabled:opacity-60"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>{isLoading ? 'Pesquisando...' : 'Pesquisar'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-4">
          <p className="text-[11px] text-[#A1A1AA]">Total de atividades</p>
          <p className="text-2xl font-bold text-[#F4F4F5] mt-1 tabular-nums">
            {stats.summary.total}
          </p>
          <p className="text-[10px] text-zinc-500 mt-1 truncate">
            Segmentação: {filterBy}
          </p>
        </div>
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-4">
          <p className="text-[11px] text-[#A1A1AA] inline-flex items-center gap-1.5">
            <SegmentKpiIcon className="w-3.5 h-3.5" />
            <span>{segmentKpiLabel}</span>
          </p>
          <p className="text-2xl font-bold text-[#F4F4F5] mt-1 tabular-nums">
            {stats.summary.uniqueSegments}
          </p>
          <p className="text-[10px] text-zinc-500 mt-1 truncate">
            Destaque: {stats.summary.topSegmentLabel}
          </p>
        </div>
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-4">
          <p className="text-[11px] text-[#A1A1AA] inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            <span>Castings &amp; Projetos</span>
          </p>
          <p className="text-2xl font-bold text-[#F4F4F5] mt-1 tabular-nums">
            {stats.summary.businessOpsCount}
          </p>
          <p className="text-[10px] text-zinc-500 mt-1 tabular-nums truncate">
            {stats.summary.calendarCount} agenda • {stats.summary.projectsCount} projetos
          </p>
        </div>
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-4">
          <p className="text-[11px] text-[#A1A1AA] inline-flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5" />
            <span>Pacotes &amp; Fichas</span>
          </p>
          <p className="text-2xl font-bold text-[#F4F4F5] mt-1 tabular-nums">
            {stats.summary.packagesAndIntakeCount}
          </p>
          <p className="text-[10px] text-zinc-500 mt-1 tabular-nums truncate">
            {includeTechnicalLogs
              ? `${stats.summary.packagesCount} pacotes • ${stats.summary.technicalCount} técnicos`
              : `${stats.summary.packagesCount} pacotes • ${stats.summary.fichasCount} fichas`}
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl py-16 px-6 flex items-center justify-center text-xs text-[#A1A1AA] gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Carregando atividades do elenco...</span>
        </div>
      ) : stats.items.length === 0 ? (
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl py-16 px-6 flex flex-col items-center justify-center text-center animate-content-fade">
          <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] mb-4">
            <Activity className="w-5 h-5" />
          </div>
          <h3 className="font-serif text-lg font-medium text-[#F4F4F5]">
            Nenhuma atividade registrada no período
          </h3>
          <p className="text-xs text-[#A1A1AA] mt-1.5 max-w-md leading-relaxed">
            Ajuste os filtros acima e clique em Pesquisar para analisar castings,
            trabalhos e envios do elenco.
          </p>
        </div>
      ) : resultsMode === 'Gráfico' ? (
        <div className="space-y-6 animate-content-fade">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Breakdown by Active Segment (Talento / Booker / Departamento) */}
            <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-6 space-y-4">
              <div className="pb-3 border-b border-[#27272A] flex items-center justify-between">
                <h3 className="font-serif text-lg font-medium text-[#F4F4F5]">
                  Atividades por {filterBy}
                </h3>
                <span className="text-[11px] text-[#A1A1AA] tabular-nums">
                  {stats.summary.uniqueSegments}{' '}
                  {stats.summary.uniqueSegments === 1 ? 'grupo' : 'grupos'}
                </span>
              </div>
              <div className="space-y-3">
                {stats.bySegment.map((seg) => (
                  <div key={seg.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-3">
                      <span className="text-[#F4F4F5] font-medium truncate">
                        {seg.label}
                      </span>
                      <span className="text-[#A1A1AA] tabular-nums shrink-0">
                        {seg.count} ({seg.percent}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#09090B] border border-[#27272A] overflow-hidden">
                      <div
                        data-stats-bar-fill="true"
                        className="h-full rounded-full bg-[#FAFAFA] transition-all duration-300"
                        style={{ width: `${Math.max(4, seg.barPercent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Monthly Volume Chart */}
            <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-6 space-y-4">
              <div className="pb-3 border-b border-[#27272A] flex items-center justify-between">
                <h3 className="font-serif text-lg font-medium text-[#F4F4F5]">
                  Volume por Mês
                </h3>
                <span className="text-[11px] text-[#A1A1AA]">
                  Últimos meses no filtro
                </span>
              </div>

              {stats.byMonth.length === 0 ? (
                <p className="text-xs text-[#A1A1AA] py-8 text-center">
                  Sem datas válidas para agrupar por mês.
                </p>
              ) : (
                <div className="flex items-end justify-between gap-2 h-48 pt-6 pb-2 px-1">
                  {stats.byMonth.map((m) => {
                    const heightPct = Math.max(
                      10,
                      Math.round((m.count / maxMonthCount) * 100)
                    );
                    return (
                      <div
                        key={m.key}
                        className="flex-1 flex flex-col items-center gap-2 h-full justify-end min-w-0"
                      >
                        <span className="text-[11px] font-medium text-[#F4F4F5] tabular-nums">
                          {m.count}
                        </span>
                        <div className="w-full max-w-[36px] flex-1 flex items-end bg-[#09090B] border border-[#27272A] rounded-lg p-1 overflow-hidden">
                          <div
                            data-stats-bar-fill="true"
                            className="w-full rounded bg-[#FAFAFA] transition-all duration-300"
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-[#A1A1AA] uppercase truncate max-w-full">
                          {m.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Breakdown by Category */}
          <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-6 space-y-4">
            <div className="pb-3 border-b border-[#27272A] flex items-center justify-between">
              <h3 className="font-serif text-lg font-medium text-[#F4F4F5]">
                Distribuição por Tipo
              </h3>
              <span className="text-[11px] text-[#A1A1AA] tabular-nums">
                {stats.summary.total} registros
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
              {stats.byCategory.map((cat) => (
                <div key={cat.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#F4F4F5] font-medium truncate pr-3">
                      {cat.label}
                    </span>
                    <span className="text-[#A1A1AA] tabular-nums shrink-0">
                      {cat.count} ({cat.percent}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#09090B] border border-[#27272A] overflow-hidden">
                    <div
                      data-stats-bar-fill="true"
                      className="h-full rounded-full bg-[#FAFAFA] transition-all duration-300"
                      style={{ width: `${Math.max(4, cat.barPercent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl overflow-hidden animate-content-fade">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-[#09090B]/80 border-b border-[#27272A] text-[11px] uppercase tracking-wider text-[#A1A1AA] font-medium">
                  <th className="py-3 px-4">Data</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th
                    className={`py-3 px-4 ${
                      filterBy === 'Talento' ? 'text-[#F4F4F5]' : ''
                    }`}
                  >
                    Talento
                  </th>
                  <th
                    className={`py-3 px-4 ${
                      filterBy === 'Booker' ? 'text-[#F4F4F5]' : ''
                    }`}
                  >
                    Booker
                  </th>
                  <th
                    className={`py-3 px-4 ${
                      filterBy === 'Departamento' ? 'text-[#F4F4F5]' : ''
                    }`}
                  >
                    Departamento
                  </th>
                  <th className="py-3 px-4">Detalhes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272A]/60 text-xs">
                {stats.items.slice(0, 100).map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3 px-4 text-[#A1A1AA] tabular-nums whitespace-nowrap">
                      {item.dateLabel}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {item.sourceType === 'audit' ||
                      item.sourceType === 'package' ? (
                        <ActivityActionBadge
                          action={item.actionKey}
                          label={item.categoryLabel}
                        />
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#09090B] border border-[#27272A] text-[#F4F4F5]">
                          {item.categoryLabel}
                        </span>
                      )}
                    </td>
                    <td
                      className={`py-3 px-4 truncate max-w-[180px] ${
                        filterBy === 'Talento'
                          ? 'font-medium text-[#F4F4F5]'
                          : 'text-[#A1A1AA]'
                      }`}
                    >
                      {item.talentName}
                    </td>
                    <td
                      className={`py-3 px-4 truncate max-w-[160px] ${
                        filterBy === 'Booker'
                          ? 'font-medium text-[#F4F4F5]'
                          : 'text-[#A1A1AA]'
                      }`}
                    >
                      {item.bookerName}
                    </td>
                    <td
                      className={`py-3 px-4 truncate max-w-[160px] ${
                        filterBy === 'Departamento'
                          ? 'font-medium text-[#F4F4F5]'
                          : 'text-[#A1A1AA]'
                      }`}
                    >
                      {item.department || 'Geral'}
                    </td>
                    <td className="py-3 px-4 text-[#A1A1AA] max-w-md truncate">
                      {item.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
