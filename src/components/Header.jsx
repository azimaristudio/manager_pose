import React, { useState, useRef, useEffect } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Folder,
  Flag,
  Hourglass,
  UserCircle2,
  ChevronDown,
  Menu,
  X,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import ContractsDropdown from './ContractsDropdown';
import TasksDropdown from './TasksDropdown';
import UserDropdown from './UserDropdown';
import NotificationsDropdown from './NotificationsDropdown';
import ThemeToggle from './ThemeToggle';
import SlidingIndicator, { useSlidingIndicator } from './ui/SlidingIndicator';
import { useAuth } from '../context/AuthContext';
import { usePendingActions } from '../context/PendingActionsContext';
import { useMediaTrash } from '../context/MediaTrashContext';

const LAUNCH_ENABLED_MODULES = new Set([
  'Dashboard',
  'Talentos',
  'Contatos',
  'Envios',
  'Projetos',
  'Calendário',
  'Pacotes',
  'Estatísticas',
  'Contabilidade',
]);

const NAV_ITEMS = [
  { label: 'Dashboard', path: '/dashboard' },
  { label: 'Talentos', path: '/talentos' },
  { label: 'Contatos', path: '/contatos' },
  { label: 'Envios', path: '/webmail' },
  { label: 'Projetos', path: '/projetos' },
  { label: 'Calendário', path: '/calendario' },
  { label: 'Pacotes', path: '/pacotes' },
  { label: 'Estatísticas', path: '/estatisticas' },
  { label: 'Contabilidade', path: '/contabilidade' },
];

const ASSET_BASE_URL = import.meta.env.BASE_URL || '/';
const BRAND_LOGO_SRC = `${ASSET_BASE_URL}Management.svg`;
const MINI_LOGO_SRC = `${ASSET_BASE_URL}mini_posemanager.png`;
const COMPOSITE_MAKER_ICON_SRC = '/composite_maker.webp';
const SUPPORT_ICON_SRC = '/bate-papo-online.png';

export default function Header({ onOpenCompoMake, onToggleMobileFilters }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    totalPendingCount,
    notificationsCount,
    contractAlertsCount,
    activeContractsCount,
  } = usePendingActions();
  const { trashCount, openTrash } = useMediaTrash();

  const [isContractsOpen, setIsContractsOpen] = useState(false);
  const [isTasksOpen, setIsTasksOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [brandLogoFailed, setBrandLogoFailed] = useState(false);
  const [miniLogoFailed, setMiniLogoFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const contractsContainerRef = useRef(null);
  const tasksContainerRef = useRef(null);
  const notificationsContainerRef = useRef(null);
  const userMenuContainerRef = useRef(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        contractsContainerRef.current &&
        !contractsContainerRef.current.contains(event.target)
      ) {
        setIsContractsOpen(false);
      }
      if (
        tasksContainerRef.current &&
        !tasksContainerRef.current.contains(event.target)
      ) {
        setIsTasksOpen(false);
      }
      if (
        notificationsContainerRef.current &&
        !notificationsContainerRef.current.contains(event.target)
      ) {
        setIsNotificationsOpen(false);
      }
      if (
        userMenuContainerRef.current &&
        !userMenuContainerRef.current.contains(event.target)
      ) {
        setIsUserMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleToggleContracts = () => {
    setIsContractsOpen((prev) => !prev);
    setIsTasksOpen(false);
    setIsNotificationsOpen(false);
    setIsUserMenuOpen(false);
  };

  const handleToggleTasks = () => {
    setIsTasksOpen((prev) => !prev);
    setIsContractsOpen(false);
    setIsNotificationsOpen(false);
    setIsUserMenuOpen(false);
  };

  const handleToggleNotifications = () => {
    setIsNotificationsOpen((prev) => !prev);
    setIsContractsOpen(false);
    setIsTasksOpen(false);
    setIsUserMenuOpen(false);
  };

  const handleToggleUserMenu = () => {
    setIsUserMenuOpen((prev) => !prev);
    setIsContractsOpen(false);
    setIsTasksOpen(false);
    setIsNotificationsOpen(false);
  };

  const navigateWithTransition = (path) => {
    if (!path || path === '#' || location.pathname === path) return;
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
  };

  const handleOpenBackgroundJobs = () => {
    setIsContractsOpen(false);
    setIsTasksOpen(false);
    setIsUserMenuOpen(false);
    navigateWithTransition('/background-jobs');
  };

  const isNavActive = (label) =>
    (label === 'Dashboard' &&
      (location.pathname === '/' ||
        location.pathname.startsWith('/dashboard'))) ||
    (label === 'Talentos' && location.pathname.startsWith('/talentos')) ||
    (label === 'Contatos' && location.pathname.startsWith('/contatos')) ||
    (label === 'Envios' && location.pathname.startsWith('/webmail')) ||
    (label === 'Projetos' && location.pathname.startsWith('/projetos')) ||
    (label === 'Calendário' && location.pathname.startsWith('/calendario')) ||
    (label === 'Pacotes' && location.pathname.startsWith('/pacotes')) ||
    (label === 'Estatísticas' &&
      location.pathname.startsWith('/estatisticas')) ||
    (label === 'Contabilidade' &&
      location.pathname.startsWith('/contabilidade'));

  const activeNavLabel =
    NAV_ITEMS.find(
      (item) => LAUNCH_ENABLED_MODULES.has(item.label) && isNavActive(item.label)
    )?.label || null;

  const navIndicator = useSlidingIndicator(activeNavLabel, [
    location.pathname,
    totalPendingCount,
    notificationsCount,
    trashCount,
  ]);

  useEffect(() => {
    const navEl = navIndicator.containerRef.current;
    if (!navEl) return undefined;
    const handleNavScroll = () => {
      navIndicator.measure();
    };
    navEl.addEventListener('scroll', handleNavScroll, { passive: true });
    return () => {
      navEl.removeEventListener('scroll', handleNavScroll);
    };
  }, [navIndicator.containerRef, navIndicator.measure]);

  return (
    <div className="sticky top-0 z-40 w-full bg-[#09090B]">
      <header className="flex items-center justify-between gap-2 lg:gap-3 xl:gap-4 w-full bg-[#09090B] border-b border-[#27272A] px-3 md:px-4 xl:px-6 h-16">
        <Link
          to="/dashboard"
          onClick={(e) => {
            e.preventDefault();
            navigateWithTransition('/dashboard');
          }}
          title="Ir para o Dashboard"
          className="flex items-center shrink-0 group"
        >
          {brandLogoFailed ? (
            <span className="font-serif text-base md:text-lg tracking-tight text-[#F4F4F5] whitespace-nowrap transition-opacity group-hover:opacity-90">
              Pose Manager
            </span>
          ) : (
            <img
              src={BRAND_LOGO_SRC}
              alt="Pose Manager"
              loading="eager"
              decoding="async"
              onError={(e) => {
                e.currentTarget.onerror = null;
                setBrandLogoFailed(true);
              }}
              className="h-7 md:h-8 w-auto shrink-0 object-contain transition-opacity group-hover:opacity-90"
            />
          )}
        </Link>

        <nav
          ref={navIndicator.containerRef}
          className="hidden md:flex relative items-center flex-1 min-w-0 gap-0.5 xl:gap-1 overflow-x-auto no-scrollbar pr-4"
        >
          <SlidingIndicator
            style={navIndicator.indicatorStyle}
            variant="pill"
          />
          {NAV_ITEMS.map((item) => {
            const isEnabled = LAUNCH_ENABLED_MODULES.has(item.label);
            const active = isEnabled && isNavActive(item.label);
            const showBadge =
              isEnabled && item.label === 'Talentos' && totalPendingCount > 0;
            return (
              <button
                key={item.label}
                ref={navIndicator.registerItem(item.label)}
                type="button"
                disabled={!isEnabled}
                aria-disabled={!isEnabled || undefined}
                aria-label={item.label}
                title={!isEnabled ? `${item.label} — Em breve` : undefined}
                onClick={() => {
                  if (!isEnabled) return;
                  navigateWithTransition(item.path);
                }}
                className={`relative z-10 shrink-0 px-1.5 lg:px-2 xl:px-2.5 py-1.5 rounded-lg text-[12px] lg:text-[12.5px] xl:text-[13px] whitespace-nowrap transition-colors inline-flex items-center gap-1 ${
                  !isEnabled
                    ? 'opacity-45 text-[#71717A] cursor-not-allowed'
                    : active
                    ? 'text-white font-medium cursor-pointer'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#141417]/70 font-normal cursor-pointer'
                }`}
              >
                <span>{item.label}</span>
                {showBadge && (
                  <span
                    data-nav-pending-badge="true"
                    className="theme-dark-preserve inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full bg-amber-500 text-[#09090B] text-[10px] font-bold leading-none tabular-nums"
                  >
                    {totalPendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Grupo Superior Direito */}
        <div className="flex items-center gap-1 lg:gap-1.5 xl:gap-2 text-[#A1A1AA] shrink-0">
          <div className="hidden md:flex items-center gap-0.5 lg:gap-1 xl:gap-1.5">
            {/* 1º Ícone: CompositeMaker */}
            <button
              type="button"
              onClick={() => {
                setIsContractsOpen(false);
                setIsTasksOpen(false);
                setIsNotificationsOpen(false);
                setIsUserMenuOpen(false);
                if (onOpenCompoMake) onOpenCompoMake();
              }}
              title="Abrir CompositeMaker (Criar Composite)"
              aria-label="CompositeMaker"
              className="p-1.5 hover:bg-[#141417] hover:text-[#F4F4F5] rounded-lg transition-colors cursor-pointer flex items-center justify-center"
            >
              <span className="inline-flex items-center justify-center w-[26px] h-[20px] overflow-hidden shrink-0">
                <img
                  src={COMPOSITE_MAKER_ICON_SRC}
                  alt="CompositeMaker"
                  loading="eager"
                  decoding="async"
                  data-header-icon-invert="true"
                  className="w-full h-full object-cover scale-[2.05]"
                />
              </span>
            </button>

            {/* 2º Ícone: Pasta (Contratos) */}
            <div ref={contractsContainerRef} className="relative">
              <button
                type="button"
                onClick={handleToggleContracts}
                title="Contratos — Évora Models"
                aria-label="Contratos"
                className={`relative flex items-center gap-0.5 lg:gap-1 p-1 lg:p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isContractsOpen
                    ? 'bg-[#27272A] text-[#F4F4F5]'
                    : 'hover:bg-[#141417] hover:text-[#F4F4F5]'
                }`}
              >
                <Folder className="w-4 h-4" />
                {contractAlertsCount > 0 ? (
                  <span
                    data-contracts-alert-badge="true"
                    className="theme-dark-preserve px-1 py-0.5 bg-amber-500 text-[#09090B] text-[10px] font-bold rounded leading-none tabular-nums"
                  >
                    {contractAlertsCount}
                  </span>
                ) : (
                  <span className="px-1 py-0.5 bg-[#27272A] text-[#F4F4F5] text-[10px] font-semibold rounded leading-none tabular-nums">
                    {activeContractsCount}
                  </span>
                )}
              </button>

              {isContractsOpen && (
                <ContractsDropdown onClose={() => setIsContractsOpen(false)} />
              )}
            </div>

            {/* 3º Ícone: Bandeira (Tarefas) */}
            <div ref={tasksContainerRef} className="relative">
              <button
                type="button"
                onClick={handleToggleTasks}
                title="Tarefas"
                className={`relative flex items-center gap-0.5 lg:gap-1 p-1 lg:p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isTasksOpen
                    ? 'bg-[#27272A] text-[#F4F4F5]'
                    : 'hover:bg-[#141417] hover:text-[#F4F4F5]'
                }`}
              >
                <Flag className="w-4 h-4" />
                <span className="px-1 py-0.5 bg-[#27272A] text-[#F4F4F5] text-[10px] font-semibold rounded leading-none tabular-nums">
                  0
                </span>
              </button>

              {isTasksOpen && <TasksDropdown />}
            </div>

            {/* 4º Ícone: Ampulheta (Trabalhos em segundo plano) */}
            <button
              type="button"
              onClick={handleOpenBackgroundJobs}
              title="Trabalhos em segundo plano"
              aria-label="Trabalhos em segundo plano"
              className={`relative flex items-center gap-0.5 lg:gap-1 p-1 lg:p-1.5 rounded-lg transition-colors cursor-pointer ${
                location.pathname === '/background-jobs'
                  ? 'bg-[#27272A] text-[#F4F4F5]'
                  : 'hover:bg-[#141417] hover:text-[#F4F4F5]'
              }`}
            >
              <Hourglass className="w-4 h-4" />
              <span className="px-1 py-0.5 bg-[#27272A] text-[#F4F4F5] text-[10px] font-semibold rounded leading-none tabular-nums">
                0
              </span>
            </button>

            {/* Lixeira de Mídias (30 dias) */}
            <button
              type="button"
              onClick={() => {
                setIsContractsOpen(false);
                setIsTasksOpen(false);
                setIsUserMenuOpen(false);
                openTrash();
              }}
              title="Lixeira de Mídias (30 dias)"
              aria-label="Lixeira de Mídias"
              className="relative flex items-center gap-0.5 lg:gap-1 p-1 lg:p-1.5 rounded-lg hover:bg-[#141417] hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              {trashCount > 0 && (
                <span
                  data-trash-count-badge="true"
                  className="px-1 py-0.5 bg-[#27272A] text-[#F4F4F5] text-[10px] font-semibold rounded leading-none tabular-nums"
                >
                  {trashCount}
                </span>
              )}
            </button>

            {/* Suporte */}
            <button
              type="button"
              onClick={() => {
                setIsContractsOpen(false);
                setIsTasksOpen(false);
                setIsNotificationsOpen(false);
                setIsUserMenuOpen(false);
                navigateWithTransition('/suporte');
              }}
              title="Suporte"
              aria-label="Suporte"
              className={`p-1 lg:p-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-center ${
                location.pathname.startsWith('/suporte')
                  ? 'bg-[#27272A] text-[#F4F4F5]'
                  : 'hover:bg-[#141417] hover:text-[#F4F4F5]'
              }`}
            >
              <img
                src={SUPPORT_ICON_SRC}
                alt="Suporte"
                loading="eager"
                decoding="async"
                data-header-icon-support="true"
                className="w-5 h-5 object-contain shrink-0 transition-[filter] duration-150"
              />
            </button>
          </div>

          {/* Notificações da Agência */}
          <div ref={notificationsContainerRef} className="relative">
            <button
              type="button"
              onClick={handleToggleNotifications}
              title="Notificações"
              aria-label="Notificações"
              className={`relative flex items-center gap-0.5 lg:gap-1 p-1 lg:p-1.5 rounded-lg transition-colors cursor-pointer ${
                isNotificationsOpen
                  ? 'bg-[#27272A] text-[#F4F4F5]'
                  : 'hover:bg-[#141417] hover:text-[#F4F4F5]'
              }`}
            >
              <Bell className="w-4 h-4" />
              {notificationsCount > 0 && (
                <span
                  data-notifications-badge="true"
                  className="theme-dark-preserve inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full bg-amber-500 text-[#09090B] text-[10px] font-bold leading-none tabular-nums"
                >
                  {notificationsCount}
                </span>
              )}
            </button>

            {isNotificationsOpen && (
              <NotificationsDropdown
                onClose={() => setIsNotificationsOpen(false)}
              />
            )}
          </div>

          <ThemeToggle />

          {/* Menu do Usuário / Avatar */}
          <div
            ref={userMenuContainerRef}
            className="relative md:pl-2 lg:pl-2.5 md:border-l md:border-[#27272A] flex items-center gap-1.5"
          >
            {miniLogoFailed ? (
              <span
                aria-label="Pose Manager"
                className="hidden md:flex h-7 w-7 items-center justify-center rounded-md border border-[#27272A] bg-[#141417] text-[10px] font-semibold tracking-wider text-[#F4F4F5] shrink-0"
              >
                PM
              </span>
            ) : (
              <img
                src={MINI_LOGO_SRC}
                alt="Pose Manager"
                loading="eager"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  setMiniLogoFailed(true);
                }}
                className="hidden md:block h-7 w-7 object-contain rounded-md border border-[#27272A] shrink-0"
              />
            )}
            <button
              type="button"
              onClick={handleToggleUserMenu}
              title={user?.displayName || user?.email || 'Menu do Usuário'}
              className={`flex items-center gap-1.5 text-[#A1A1AA] hover:text-[#F4F4F5] p-1 rounded-lg transition-colors cursor-pointer ${
                isUserMenuOpen ? 'bg-[#27272A] text-[#F4F4F5]' : 'hover:bg-[#141417]'
              }`}
            >
              {user?.photoURL && !avatarFailed ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || user.email || 'Avatar'}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    setAvatarFailed(true);
                  }}
                  className="w-7 h-7 rounded-full object-cover border border-[#27272A]"
                />
              ) : (
                <UserCircle2 className="w-7 h-7 stroke-[1.5]" />
              )}
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {isUserMenuOpen && (
              <UserDropdown onClose={() => setIsUserMenuOpen(false)} />
            )}
          </div>

          {/* Botão Hamburger Mobile */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            aria-label="Alternar menu mobile"
            className="block md:hidden p-2 text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#141417] rounded-lg transition-colors cursor-pointer"
          >
            {isMobileMenuOpen ? (
              <X className="w-6 h-6" />
            ) : (
              <Menu className="w-6 h-6" />
            )}
          </button>
        </div>
      </header>

      {/* Menu Mobile Dropdown */}
      {isMobileMenuOpen && (
        <nav className="md:hidden bg-[#09090B] border-b border-[#27272A] px-4 py-3 flex flex-col gap-1 shadow-2xl">
          {NAV_ITEMS.map((item) => {
            const isEnabled = LAUNCH_ENABLED_MODULES.has(item.label);
            const active = isEnabled && isNavActive(item.label);
            const showBadge =
              isEnabled && item.label === 'Talentos' && totalPendingCount > 0;
            return (
              <button
                key={item.label}
                type="button"
                disabled={!isEnabled}
                aria-disabled={!isEnabled || undefined}
                aria-label={item.label}
                onClick={() => {
                  if (!isEnabled) return;
                  setIsMobileMenuOpen(false);
                  navigateWithTransition(item.path);
                }}
                className={`w-full px-3.5 py-2.5 rounded-lg text-left text-sm transition-colors flex items-center justify-between gap-2 ${
                  !isEnabled
                    ? 'opacity-50 text-[#71717A] cursor-not-allowed'
                    : active
                    ? 'bg-[#27272A] text-white font-medium cursor-pointer'
                    : 'text-[#A1A1AA] hover:bg-[#141417] hover:text-[#F4F4F5] font-normal cursor-pointer'
                }`}
              >
                <span>{item.label}</span>
                {!isEnabled ? (
                  <span className="px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] font-medium text-[#71717A]">
                    Em breve
                  </span>
                ) : (
                  showBadge && (
                    <span
                      data-nav-pending-badge="true"
                      className="theme-dark-preserve inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full bg-amber-500 text-[#09090B] text-[10px] font-bold leading-none tabular-nums"
                    >
                      {totalPendingCount}
                    </span>
                  )
                )}
              </button>
            );
          })}

          {onOpenCompoMake && (
            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false);
                onOpenCompoMake();
              }}
              className="w-full px-3.5 py-2.5 rounded-lg text-left text-sm text-[#A1A1AA] hover:bg-[#141417] hover:text-[#F4F4F5] transition-colors cursor-pointer flex items-center justify-between gap-2"
            >
              <span className="inline-flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-[26px] h-[20px] overflow-hidden shrink-0">
                  <img
                    src={COMPOSITE_MAKER_ICON_SRC}
                    alt="CompositeMaker"
                    loading="eager"
                    decoding="async"
                    data-header-icon-invert="true"
                    className="w-full h-full object-cover scale-[2.05]"
                  />
                </span>
                <span>CompositeMaker</span>
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setIsMobileMenuOpen(false);
              navigateWithTransition('/suporte');
            }}
            className={`w-full px-3.5 py-2.5 rounded-lg text-left text-sm transition-colors cursor-pointer flex items-center justify-between gap-2 ${
              location.pathname.startsWith('/suporte')
                ? 'bg-[#27272A] text-white font-medium'
                : 'text-[#A1A1AA] hover:bg-[#141417] hover:text-[#F4F4F5]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <img
                src={SUPPORT_ICON_SRC}
                alt="Suporte"
                loading="eager"
                decoding="async"
                data-header-icon-support="true"
                className="w-5 h-5 object-contain shrink-0 transition-[filter] duration-150"
              />
              <span>Suporte</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsMobileMenuOpen(false);
              openTrash();
            }}
            className="w-full px-3.5 py-2.5 rounded-lg text-left text-sm text-[#A1A1AA] hover:bg-[#141417] hover:text-[#F4F4F5] transition-colors cursor-pointer flex items-center justify-between gap-2"
          >
            <span className="inline-flex items-center gap-2">
              <Trash2 className="w-4 h-4" />
              <span>Lixeira</span>
            </span>
            {trashCount > 0 && (
              <span
                data-trash-count-badge="true"
                className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#27272A] text-[#F4F4F5] text-[10px] font-semibold leading-none tabular-nums"
              >
                {trashCount}
              </span>
            )}
          </button>

          {onToggleMobileFilters && (
            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false);
                onToggleMobileFilters();
              }}
              className="mt-2 pt-2 border-t border-[#27272A] w-full px-3.5 py-2.5 rounded-lg text-left text-xs font-medium text-[#F4F4F5] hover:bg-[#141417] flex items-center justify-between cursor-pointer"
            >
              <span>Abrir Filtros de Talentos</span>
              <SlidersHorizontal className="w-4 h-4 text-[#A1A1AA]" />
            </button>
          )}
        </nav>
      )}
    </div>
  );
}
