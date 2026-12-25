import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  Search,
  PackageOpen,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { stripEmojis } from '../../utils/fichaValidation';
import { computePackagesStats } from '../../utils/statisticsUtils';

export default function PackagesStats({
  packages = [],
  agencyContext = null,
  isLoading = false,
  error = '',
  onRefresh = null,
}) {
  const { user } = useAuth();
  const [byFilter, setByFilter] = useState('Usuário');
  const [sentByYou, setSentByYou] = useState('Todos');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [clientQuery, setClientQuery] = useState('');
  const [talentQuery, setTalentQuery] = useState('');

  const stats = useMemo(
    () =>
      computePackagesStats({
        packages,
        agencyContext,
        filters: {
          byFilter,
          sentByYou,
          dateFrom: stripEmojis(dateFrom).trim(),
          dateTo: stripEmojis(dateTo).trim(),
          clientQuery: stripEmojis(clientQuery).trim(),
          talentQuery: stripEmojis(talentQuery).trim(),
        },
        currentUser: user,
      }),
    [
      packages,
      agencyContext,
      byFilter,
      sentByYou,
      dateFrom,
      dateTo,
      clientQuery,
      talentQuery,
      user,
    ]
  );

  const handleSearch = async () => {
    setDateFrom((prev) => stripEmojis(prev).trim());
    setDateTo((prev) => stripEmojis(prev).trim());
    setClientQuery((prev) => stripEmojis(prev).trim());
    setTalentQuery((prev) => stripEmojis(prev).trim());

    if (typeof onRefresh === 'function') {
      await onRefresh();
    }
  };

  return (
    <div className="space-y-6 select-none">
      {/* Filter Card */}
      <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Agrupar por
            </label>
            <div className="relative">
              <select
                value={byFilter}
                onChange={(e) => setByFilter(e.target.value)}
                className="w-full h-9 px-3 pr-7 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] appearance-none outline-none cursor-pointer"
              >
                <option value="Usuário">Usuário</option>
                <option value="Cliente">Cliente</option>
                <option value="Talento">Talento</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Pacotes enviados por
            </label>
            <div className="relative">
              <select
                value={sentByYou}
                onChange={(e) => setSentByYou(e.target.value)}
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
              Cliente
            </label>
            <input
              type="text"
              value={clientQuery}
              onChange={(e) => setClientQuery(stripEmojis(e.target.value))}
              placeholder="Pesquisar..."
              className="w-full h-9 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-medium text-[#A1A1AA]">
              Talento
            </label>
            <input
              type="text"
              value={talentQuery}
              onChange={(e) => setTalentQuery(stripEmojis(e.target.value))}
              placeholder="Pesquisar..."
              className="w-full h-9 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[#27272A] flex justify-end">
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
          <p className="text-[11px] text-[#A1A1AA]">Total de pacotes</p>
          <p className="text-2xl font-bold text-[#F4F4F5] mt-1 tabular-nums">
            {stats.summary.totalPackages}
          </p>
        </div>
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-4">
          <p className="text-[11px] text-[#A1A1AA]">Enviados</p>
          <p className="text-2xl font-bold text-[#F4F4F5] mt-1 tabular-nums">
            {stats.summary.totalSent}
          </p>
          {stats.summary.totalLinksGenerated > 0 && (
            <p className="text-[10px] text-zinc-500 mt-1 tabular-nums truncate">
              {stats.summary.totalLinksGenerated}{' '}
              {stats.summary.totalLinksGenerated === 1
                ? 'link gerado sem envio'
                : 'links gerados sem envio'}
            </p>
          )}
        </div>
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-4">
          <p className="text-[11px] text-[#A1A1AA]">Abertos / Avaliados</p>
          <p className="text-2xl font-bold text-[#F4F4F5] mt-1 tabular-nums">
            {stats.summary.totalResponded}
          </p>
        </div>
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-4">
          <p className="text-[11px] text-[#A1A1AA]">Taxa de conversão</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1 tabular-nums">
            {stats.summary.overallConversionRate}%
          </p>
          <p className="text-[10px] text-zinc-500 mt-1 truncate">
            Avaliados sobre enviados
          </p>
        </div>
      </div>

      {/* Results Table or Empty State */}
      {isLoading ? (
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl py-16 px-6 flex items-center justify-center text-xs text-[#A1A1AA] gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Carregando estatísticas de pacotes...</span>
        </div>
      ) : stats.rows.length === 0 ? (
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl py-16 px-6 flex flex-col items-center justify-center text-center animate-content-fade">
          <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] mb-4">
            <PackageOpen className="w-5 h-5" />
          </div>
          <h3 className="font-serif text-lg font-medium text-[#F4F4F5]">
            Nenhum dado de envio de pacotes
          </h3>
          <p className="text-xs text-[#A1A1AA] mt-1.5 max-w-md leading-relaxed">
            Ajuste o intervalo de datas, cliente ou talento para acompanhar a
            taxa de abertura e conversão dos pacotes.
          </p>
        </div>
      ) : (
        <div className="bg-[#141417] border border-[#27272A] rounded-2xl overflow-hidden animate-content-fade">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-[#09090B]/80 border-b border-[#27272A] text-[11px] uppercase tracking-wider text-[#A1A1AA] font-medium">
                  <th className="py-3 px-4">{byFilter}</th>
                  <th className="py-3 px-4 text-right">Pacotes</th>
                  <th className="py-3 px-4 text-right">Enviados</th>
                  <th className="py-3 px-4 text-right">Abertos / Avaliados</th>
                  <th className="py-3 px-4 text-right">Talentos Selecionados</th>
                  <th className="py-3 px-4 text-right">Conversão</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272A]/60 text-xs">
                {stats.rows.map((row) => (
                  <tr
                    key={row.key}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3 px-4 font-medium text-[#F4F4F5]">
                      {row.label}
                    </td>
                    <td className="py-3 px-4 text-right text-[#A1A1AA] tabular-nums">
                      {row.totalPackages}
                    </td>
                    <td className="py-3 px-4 text-right text-[#A1A1AA] tabular-nums">
                      {row.sentPackages}
                    </td>
                    <td className="py-3 px-4 text-right text-[#F4F4F5] tabular-nums">
                      {row.openedOrResponded}
                    </td>
                    <td className="py-3 px-4 text-right text-[#A1A1AA] tabular-nums">
                      {row.selectedTalentsCount}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2.5">
                        <div className="w-16 h-1.5 rounded-full bg-[#09090B] border border-[#27272A] overflow-hidden hidden sm:block">
                          <div
                            data-stats-bar-fill="true"
                            className="h-full rounded-full bg-[#FAFAFA]"
                            style={{ width: `${row.conversionRate}%` }}
                          />
                        </div>
                        <span className="font-medium text-emerald-400 tabular-nums w-9 text-right">
                          {row.conversionRate}%
                        </span>
                      </div>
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
