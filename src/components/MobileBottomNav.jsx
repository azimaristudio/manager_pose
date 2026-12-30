import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  User,
  Phone,
  Send,
  DraftingCompass,
  Calendar,
  Box,
  BarChart3,
  Calculator,
} from 'lucide-react';
import { usePendingActions } from '../context/PendingActionsContext';

export const MOBILE_NAV_ITEMS = [
  { key: 'dashboard', label: 'Início', path: '/dashboard', Icon: Home },
  { key: 'talentos', label: 'Talentos', path: '/talentos', Icon: User },
  { key: 'contatos', label: 'Contatos', path: '/contatos', Icon: Phone },
  { key: 'envios', label: 'Envios', path: '/webmail', Icon: Send },
  {
    key: 'projetos',
    label: 'Projetos',
    path: '/projetos',
    Icon: DraftingCompass,
  },
  { key: 'calendario', label: 'Calendário', path: '/calendario', Icon: Calendar },
  { key: 'pacotes', label: 'Pacotes', path: '/pacotes', Icon: Box },
  {
    key: 'estatisticas',
    label: 'Estatísticas',
    path: '/estatisticas',
    Icon: BarChart3,
  },
  {
    key: 'contabilidade',
    label: 'Contabilidade',
    path: '/contabilidade',
    Icon: Calculator,
  },
];

export function getExactMobileTabIndex(pathname) {
  const normalized =
    pathname && pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname || '/';
  if (normalized === '/' || normalized === '/dashboard') return 0;
  return MOBILE_NAV_ITEMS.findIndex((item) => item.path === normalized);
}

function isItemActive(key, pathname) {
  switch (key) {
    case 'dashboard':
      return pathname === '/' || pathname.startsWith('/dashboard');
    case 'talentos':
      return pathname.startsWith('/talentos');
    case 'contatos':
      return pathname.startsWith('/contatos');
    case 'envios':
      return pathname.startsWith('/webmail');
    case 'projetos':
      return pathname.startsWith('/projetos');
    case 'calendario':
      return pathname.startsWith('/calendario');
    case 'pacotes':
      return pathname.startsWith('/pacotes');
    case 'estatisticas':
      return pathname.startsWith('/estatisticas');
    case 'contabilidade':
      return pathname.startsWith('/contabilidade');
    default:
      return false;
  }
}

/**
 * Mobile-only (< md) floating Dynamic Island bottom navigation bar.
 * Morphs smoothly between the full single-row pill and a compact bottom
 * home-indicator bar while scrolling vertically.
 */
export default function MobileBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { totalPendingCount } = usePendingActions();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const wrapperRef = useRef(null);
  const scrollTimeoutRef = useRef(null);

  const activeKey =
    MOBILE_NAV_ITEMS.find((item) => isItemActive(item.key, location.pathname))
      ?.key || null;

  useEffect(() => {
    const handleScroll = (event) => {
      const target = event?.target;
      if (
        wrapperRef.current &&
        target instanceof Node &&
        wrapperRef.current.contains(target)
      ) {
        return;
      }
      if (
        target instanceof HTMLElement &&
        target !== document.documentElement &&
        target !== document.body &&
        target.scrollHeight <= target.clientHeight
      ) {
        return;
      }

      setIsCollapsed(true);
      if (scrollTimeoutRef.current) {
        window.clearTimeout(scrollTimeoutRef.current);
      }
      scrollTimeoutRef.current = window.setTimeout(() => {
        setIsCollapsed(false);
        scrollTimeoutRef.current = null;
      }, 300);
    };

    window.addEventListener('scroll', handleScroll, {
      passive: true,
      capture: true,
    });

    return () => {
      window.removeEventListener('scroll', handleScroll, { capture: true });
      if (scrollTimeoutRef.current) {
        window.clearTimeout(scrollTimeoutRef.current);
        scrollTimeoutRef.current = null;
      }
    };
  }, []);

  const handleExpandFromIndicator = () => {
    if (!isCollapsed) return;
    if (scrollTimeoutRef.current) {
      window.clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = null;
    }
    setIsCollapsed(false);
  };

  const navigateWithTransition = (path) => {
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
  };

  return (
    <div
      ref={wrapperRef}
      className="md:hidden fixed left-1/2 -translate-x-1/2 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 flex items-end justify-center pointer-events-none"
    >
      {/* Layer A: Full Floating Dynamic Island Pill */}
      <nav
        aria-label="Navegação principal mobile"
        aria-hidden={isCollapsed || undefined}
        data-mobile-bottom-nav="true"
        data-collapsed={isCollapsed ? 'true' : 'false'}
        className={`min-h-[60px] max-w-[calc(100vw-1.25rem)] px-2 min-[430px]:px-2.5 py-2 rounded-full bg-zinc-900/95 border border-zinc-700/80 shadow-2xl backdrop-blur-md origin-bottom will-change-transform transition-all ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          isCollapsed
            ? 'duration-[240ms] opacity-0 scale-x-[0.28] scale-y-[0.22] translate-y-1 pointer-events-none'
            : 'duration-[360ms] opacity-100 scale-100 translate-y-0 pointer-events-auto'
        }`}
      >
        <div
          className={`flex items-center justify-center gap-px min-[420px]:gap-0.5 transition-opacity motion-reduce:transition-none ${
            isCollapsed
              ? 'opacity-0 duration-100'
              : 'opacity-100 duration-200 delay-75'
          }`}
        >
          {MOBILE_NAV_ITEMS.map(({ key, label, path, Icon }) => {
            const active = key === activeKey;
            const showBadge = key === 'talentos' && totalPendingCount > 0;
            return (
              <button
                key={key}
                type="button"
                tabIndex={isCollapsed ? -1 : 0}
                aria-label={label}
                title={label}
                aria-current={active ? 'page' : undefined}
                data-mobile-nav-item={active ? 'active' : 'inactive'}
                onClick={() => navigateWithTransition(path)}
                className={`relative h-11 shrink-0 rounded-full flex items-center justify-center transition-all duration-200 motion-reduce:transition-none cursor-pointer ${
                  active
                    ? 'px-2 min-[390px]:px-3 py-2 gap-1 min-[420px]:gap-1.5 bg-[#FAFAFA] text-[#09090B] font-semibold'
                    : 'w-[25px] min-[390px]:w-[28px] min-[430px]:w-[30px] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/5'
                }`}
              >
                <span className="relative inline-flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 shrink-0" />
                  {showBadge && (
                    <span
                      data-nav-pending-badge="true"
                      className="theme-dark-preserve absolute -top-1.5 -right-2 inline-flex items-center justify-center min-w-[15px] h-[15px] px-1 rounded-full bg-amber-500 text-[#09090B] text-[9px] font-bold leading-none tabular-nums"
                    >
                      {totalPendingCount}
                    </span>
                  )}
                </span>
                {active && (
                  <span className="text-[11px] min-[390px]:text-xs font-semibold leading-none whitespace-nowrap">
                    {label}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Layer B: Collapsed Horizontal Home-Indicator Pill */}
      <button
        type="button"
        aria-label="Expandir barra de navegação"
        aria-hidden={!isCollapsed || undefined}
        tabIndex={isCollapsed ? 0 : -1}
        data-mobile-bottom-indicator="true"
        onClick={handleExpandFromIndicator}
        className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-20 h-1.5 rounded-full bg-zinc-400/80 border border-zinc-300/25 shadow-md backdrop-blur-md origin-center will-change-transform transition-all ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none after:content-[''] after:absolute after:-inset-4 ${
          isCollapsed
            ? 'duration-[240ms] delay-75 opacity-100 scale-x-100 scale-y-100 pointer-events-auto cursor-pointer'
            : 'duration-[200ms] opacity-0 scale-x-[1.6] scale-y-[1.8] pointer-events-none'
        }`}
      />
    </div>
  );
}
