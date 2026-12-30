import React, { useState, useEffect, useCallback } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import ErrorBoundary from './ErrorBoundary';
import {
  Search,
  Plus,
  ChevronDown,
  CheckSquare,
  Square,
  CheckCircle2,
  X,
  SlidersHorizontal,
} from 'lucide-react';
import Header from './Header';
import MobileBottomNav from './MobileBottomNav';
import FilterSidebar from './FilterSidebar';
import CompoMakeModal from './CompoMakeModal';
import { TalentCardSkeleton, TableRowSkeleton } from './ui/Skeleton';
import { stripEmojis } from '../utils/fichaValidation';
import { useMobileTabSwipe } from '../hooks/useMobileTabSwipe';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const TALENT_QUICK_LINKS = [
  { group: 1, items: ['Info', 'Agenda', 'Atividades', 'Contratos', 'Voos'] },
  { group: 2, items: ['Fotos', 'Polas', 'Compo', 'Video'] },
  { group: 3, items: ['Docs'] },
];

const INITIAL_MOCK_TALENTS = [];

export default function AppLayout({
  onOpenAddTalent,
  hideSidebar = false,
  hideSubHeader = false,
  calendarLightMode = false,
  customTalents,
  isLoading: externalLoading,
  children,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeLetter, setActiveLetter] = useState('ALL'); // 'ALL' ou A-Z
  const [viewMode, setViewMode] = useState('CARDS'); // 'CARDS' | 'LIST'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTalents, setSelectedTalents] = useState([]);
  const [isCompoMakeOpen, setIsCompoMakeOpen] = useState(false);
  const [compoToast, setCompoToast] = useState(null);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [localLoading, setLocalLoading] = useState(!children);

  const isLoading = externalLoading ?? localLoading;

  useEffect(() => {
    if (children) return;
    const timer = setTimeout(() => {
      setLocalLoading(false);
    }, 400);
    return () => clearTimeout(timer);
  }, [children]);

  const talentsList = customTalents || INITIAL_MOCK_TALENTS;

  const filteredTalents = talentsList.filter((t) => {
    const matchesLetter = activeLetter === 'ALL' || t.initial === activeLetter;
    const matchesSearch =
      !searchQuery.trim() ||
      t.stageName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.fullName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesLetter && matchesSearch;
  });

  const toggleSelectTalent = (id) => {
    setSelectedTalents((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllTalents = () => {
    if (selectedTalents.length === filteredTalents.length) {
      setSelectedTalents([]);
    } else {
      setSelectedTalents(filteredTalents.map((t) => t.id));
    }
  };

  const handleAddTalentClick = () => {
    if (onOpenAddTalent) {
      onOpenAddTalent();
    } else {
      navigate('/talentos/novo');
    }
  };

  const navigateWithTransition = useCallback(
    (path) => {
      if (!path || location.pathname === path) return;
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (
        !prefersReducedMotion &&
        typeof document !== 'undefined' &&
        typeof document.startViewTransition === 'function'
      ) {
        document.startViewTransition(() => {
          flushSync(() => {
            navigate(path);
          });
        });
      } else {
        navigate(path);
      }
    },
    [location.pathname, navigate]
  );

  const { swipeHandlers, swipeStyle } = useMobileTabSwipe({
    pathname: location.pathname,
    onNavigate: navigateWithTransition,
  });

  return (
    <div
      data-calendar-page={calendarLightMode ? 'true' : undefined}
      className="min-h-screen bg-[#09090B] text-white flex flex-col font-sans overflow-x-clip pb-32 md:pb-0"
    >
      {/* 1. CABEÇALHO SUPERIOR (Header.jsx com Link para "/" no logótipo Pose Manager) */}
      <Header
        onOpenCompoMake={() => setIsCompoMakeOpen(true)}
        onToggleMobileFilters={
          !hideSidebar ? () => setIsMobileFilterOpen((prev) => !prev) : undefined
        }
      />

      {/* 2. SUB-CABEÇALHO PADRÃO (Breadcrumbs "Início > Talentos" + Busca Global) */}
      {!hideSubHeader && (
        <div className="w-full border-b border-[#27272A] bg-[#09090B]">
          <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-2.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#09090B] border-x border-[#27272A]">
            {/* Breadcrumb com Link "Início" apontando para "/" */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
                <Link
                  to="/"
                  className="text-[#F4F4F5] hover:underline cursor-pointer"
                >
                  Início
                </Link>
                <span>&gt;</span>
                <span className="text-[#A1A1AA]">Talentos</span>
              </div>

              {!hideSidebar && (
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(true)}
                  className="md:hidden inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#141417] border border-[#27272A] rounded-xs text-[11px] font-semibold text-[#F4F4F5] cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>FILTROS</span>
                </button>
              )}
            </div>

            {/* Barra de Busca "Buscar Talento" + Botão "+" (Agregar Talento) */}
            <div className="flex items-center gap-2">
              <div className="flex items-center bg-[#141417] border border-[#27272A] rounded-xs overflow-hidden focus-within:border-[#FAFAFA]/45 transition-colors w-full sm:w-64">
                <span className="px-2.5 py-1.5 bg-[#09090B] border-r border-[#27272A] text-[#A1A1AA]">
                  <Search className="w-3.5 h-3.5" />
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(stripEmojis(e.target.value))}
                  placeholder="Buscar Talento"
                  className="w-full px-2.5 py-1 text-base sm:text-xs text-white placeholder:text-[#A1A1AA] bg-transparent outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleAddTalentClick}
                title="Agregar Novo Talento"
                className="px-2.5 py-1.5 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] rounded-xs shadow-2xs transition-colors flex items-center justify-center cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drawer Mobile para a Sidebar de Filtros (visível apenas em telas < md) */}
      {!hideSidebar && isMobileFilterOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-black/70 backdrop-blur-xs flex"
          onClick={() => setIsMobileFilterOpen(false)}
        >
          <div
            className="w-72 max-w-[85vw] bg-[#09090B] border-r border-[#27272A] h-full p-4 overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#27272A]">
              <span className="text-xs font-bold uppercase tracking-wider text-[#F4F4F5]">
                Filtros de Talentos
              </span>
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(false)}
                className="p-1 text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <FilterSidebar />
          </div>
        </div>
      )}

      {/* 3. CORPO PRINCIPAL */}
      <main className="flex-1 max-w-[1440px] w-full min-w-0 mx-auto p-4 md:px-8 md:py-5 flex flex-col md:flex-row items-start gap-5">
        {!hideSidebar && (
          <div className="hidden md:block shrink-0">
            <FilterSidebar />
          </div>
        )}

        <section
          className="flex-1 w-full min-w-0"
          style={swipeStyle}
          {...swipeHandlers}
        >
          <ErrorBoundary
            variant="route"
            resetKey={`${location.pathname}${location.search}`}
          >
            {children ? (
              children
            ) : (
            <>
              {/* Barra Alfabética (MOSTRAR TUDO + A..Z + SELECIONAR TUDO + AÇÕES) */}
              <div className="bg-[#141417] border border-[#27272A] rounded-xs p-1 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveLetter('ALL')}
                    className={`px-2.5 py-1 rounded-xs text-[11px] font-semibold uppercase flex items-center gap-1.5 transition-colors cursor-pointer ${
                      activeLetter === 'ALL'
                        ? 'bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B]'
                        : 'text-[#A1A1AA] hover:bg-[#09090B] hover:text-white'
                    }`}
                  >
                    <span>MOSTRAR TUDO</span>
                    <span className="px-1 py-0.2 bg-[#09090B] text-[#F4F4F5] rounded-xs text-[10px] font-bold">
                      {talentsList.length}
                    </span>
                  </button>

                  {/* Letras A - Z */}
                  <div className="flex flex-wrap items-center ml-1">
                    {ALPHABET.map((letter) => {
                      const isCurrent = activeLetter === letter;
                      const hasTalentWithLetter = talentsList.some(
                        (t) => t.initial === letter
                      );
                      return (
                        <button
                          key={letter}
                          type="button"
                          onClick={() => setActiveLetter(letter)}
                          className={`w-6 h-6 text-[11px] font-medium rounded-xs flex items-center justify-center transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-[#27272A] text-white font-bold'
                              : hasTalentWithLetter
                              ? 'bg-[#09090B] text-[#F4F4F5] font-semibold hover:bg-[#27272A]'
                              : 'text-[#A1A1AA] hover:text-white hover:bg-[#09090B]'
                          }`}
                        >
                          {letter}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Botões Direita: SELECIONAR TUDO e AÇÕES */}
                <div className="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={toggleSelectAllTalents}
                    className="px-2.5 py-1 bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-[11px] font-medium uppercase rounded-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {selectedTalents.length === filteredTalents.length &&
                    filteredTalents.length > 0 ? (
                      <CheckSquare className="w-3.5 h-3.5" />
                    ) : (
                      <Square className="w-3.5 h-3.5" />
                    )}
                    <span>SELECIONAR TUDO</span>
                  </button>

                  <button
                    type="button"
                    className="px-2.5 py-1 bg-[#27272A] hover:bg-[#27272A] text-[#09090B] text-[11px] font-semibold uppercase rounded-xs flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <span>AÇÕES</span>
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Linha de Controle de Visualização (CARTÕES / LISTA) e Contador de Selecionados */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#27272A]">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-white mr-1">
                    Visualização:
                  </span>
                  <button
                    type="button"
                    onClick={() => setViewMode('CARDS')}
                    className={`px-2.5 py-1 text-[11px] font-semibold uppercase rounded-xs transition-colors cursor-pointer ${
                      viewMode === 'CARDS'
                        ? 'bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B]'
                        : 'bg-[#141417] text-[#A1A1AA] border border-[#27272A] hover:text-white'
                    }`}
                  >
                    CARTÕES
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('LIST')}
                    className={`px-2.5 py-1 text-[11px] font-semibold uppercase rounded-xs transition-colors cursor-pointer ${
                      viewMode === 'LIST'
                        ? 'bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B]'
                        : 'bg-[#141417] text-[#A1A1AA] border border-[#27272A] hover:text-white'
                    }`}
                  >
                    LISTA
                  </button>
                </div>

                <div className="text-xs font-bold text-white">
                  Talentos Selecionados: {selectedTalents.length}
                </div>
              </div>

              {/* Grid / Lista de Talentos */}
              <div className="mt-6">
                {isLoading ? (
                  viewMode === 'CARDS' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6">
                      {[0, 1, 2, 3].map((i) => (
                        <TalentCardSkeleton key={i} />
                      ))}
                    </div>
                  ) : (
                    <div className="border border-[#27272A] rounded-xs overflow-x-auto whitespace-nowrap">
                      <table className="w-full min-w-[540px] text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#141417] text-[#A1A1AA] border-b border-[#27272A]">
                            <th className="py-2.5 px-3">Talento</th>
                            <th className="py-2.5 px-3">Unidade</th>
                            <th className="py-2.5 px-3">Categoria</th>
                            <th className="py-2.5 px-3">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          <TableRowSkeleton columns={4} rows={4} />
                        </tbody>
                      </table>
                    </div>
                  )
                ) : filteredTalents.length === 0 ? (
                  <div className="py-16 text-center text-sm text-[#A1A1AA] animate-content-fade transition-opacity duration-300">
                    Nenhum resultado encontrado para o filtro selecionado.
                  </div>
                ) : viewMode === 'CARDS' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6 animate-content-fade transition-opacity duration-300">
                    {filteredTalents.map((talent) => {
                      const isSelected = selectedTalents.includes(talent.id);
                      return (
                        <div
                          key={talent.id}
                          onClick={() => toggleSelectTalent(talent.id)}
                          className={`group relative rounded-sm p-3 transition-all cursor-pointer border ${
                            isSelected
                              ? 'border-[#27272A] bg-[#141417] shadow-sm'
                              : 'border-transparent hover:border-[#27272A] hover:bg-[#141417]/60'
                          }`}
                        >
                          <div className="text-center mb-3">
                            <h3 className="text-sm font-bold text-[#F4F4F5] group-hover:underline leading-tight">
                              {talent.stageName}
                            </h3>
                            <p className="text-[11px] text-[#F4F4F5]/75 leading-tight mt-0.5">
                              {talent.fullName}
                            </p>
                          </div>

                          <div className="flex items-center justify-center gap-4">
                            <div className="w-28 h-36 bg-[#141417] border border-[#27272A] rounded-xs flex flex-col items-center justify-center overflow-hidden shadow-2xs">
                              {talent.coverUrl ? (
                                <img
                                  src={talent.coverUrl}
                                  alt={talent.stageName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="flex flex-col items-center justify-center p-2">
                                  <span className="text-base font-serif tracking-widest text-white font-semibold leading-none">
                                    {talent.officeName}
                                  </span>
                                  <span className="text-[7px] tracking-[0.35em] text-[#A1A1AA] mt-1 uppercase">
                                    {talent.officeSubtitle}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div
                              className="flex flex-col text-[11px] text-[#A1A1AA] leading-[1.35]"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {TALENT_QUICK_LINKS.map((section, idx) => (
                                <div
                                  key={section.group}
                                  className={
                                    idx > 0
                                      ? 'mt-1.5 pt-1.5 border-t border-[#27272A]'
                                      : ''
                                  }
                                >
                                  {section.items.map((linkLabel) => (
                                    <a
                                      key={linkLabel}
                                      href={`#${linkLabel.toLowerCase()}`}
                                      onClick={(e) => {
                                        e.preventDefault();
                                        if (linkLabel === 'Compo') {
                                          navigate('/compomake', {
                                            state: {
                                              talent: { name: talent.stageName },
                                            },
                                          });
                                        }
                                      }}
                                      className="block hover:text-[#F4F4F5] transition-colors"
                                    >
                                      {linkLabel}
                                    </a>
                                  ))}
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="border border-[#27272A] rounded-xs overflow-x-auto whitespace-nowrap animate-content-fade transition-opacity duration-300">
                    <table className="w-full min-w-[540px] text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#141417] text-[#A1A1AA] border-b border-[#27272A]">
                          <th className="py-2.5 px-3">Talento</th>
                          <th className="py-2.5 px-3">Unidade</th>
                          <th className="py-2.5 px-3">Categoria</th>
                          <th className="py-2.5 px-3">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredTalents.map((talent) => (
                          <tr
                            key={talent.id}
                            className="border-b border-[#27272A] hover:bg-[#141417]"
                          >
                            <td className="py-2.5 px-3 font-semibold text-[#F4F4F5]">
                              {talent.stageName}{' '}
                              <span className="font-normal text-[#A1A1AA]">
                                ({talent.fullName})
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-white">ÉVORA MODELS</td>
                            <td className="py-2.5 px-3 text-white">{talent.category}</td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 bg-[#27272A] text-[#09090B] rounded-full text-[11px] font-semibold">
                                {talent.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
          </ErrorBoundary>
        </section>
      </main>

      <MobileBottomNav />

      {/* Toast Visual quando o CompoMake cria um composite */}
      {compoToast && (
        <div className="fixed top-20 right-6 z-50 max-w-md bg-[#141417] text-white px-4 py-3.5 rounded-md shadow-2xl border border-[#27272A] border-l-4 border-l-[#F4F4F5] flex items-start gap-3 animate-in fade-in slide-in-from-top-3 duration-200">
          <CheckCircle2 className="w-5 h-5 text-[#F4F4F5] shrink-0 mt-0.5" />
          <div className="flex-1 text-xs">
            <p className="font-bold text-white">{compoToast.title}</p>
            <p className="text-[#A1A1AA] mt-0.5 leading-relaxed">
              {compoToast.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCompoToast(null)}
            className="text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Modal CompoMake acionado pelo 1º ícone do cabeçalho */}
      <CompoMakeModal
        isOpen={isCompoMakeOpen}
        onClose={() => setIsCompoMakeOpen(false)}
        customTalents={talentsList}
        onCreateSuccess={(payload) => {
          setCompoToast({
            title: 'CompositeMaker: Abrindo Editor!',
            subtitle: `Talento: ${payload.talent.name} • Desenho: ${payload.designTemplate}`,
          });
          setTimeout(() => setCompoToast(null), 5000);
        }}
      />
    </div>
  );
}
