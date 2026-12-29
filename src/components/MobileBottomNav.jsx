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

const MOBILE_NAV_ITEMS = [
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
 * Mobile-only (< md) floating pill bottom navigation bar.
 * Inactive tabs show icon-only; active tab expands with label; auto-collapses
 * into a subtle bottom indicator bar while scrolling.
 */
export default function MobileBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { totalPendingCount } = usePendingActions();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const navRef = useRef(null);
  const scrollTimeoutRef = useRef(null);

  const activeKey =
    MOBILE_NAV_ITEMS.find((item) => isItemActive(item.key, location.pathname))
      ?.key || null;

  useEffect(() => {
    const handleScroll = (event) => {
      const target = event?.target;
      if (navRef.current && target instanceof Node && navRef.current.contains(target)) {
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
    <nav
      ref={navRef}
      aria-label="Navegação principal mobile"
      data-mobile-bottom-nav="true"
      data-collapsed={isCollapsed ? 'true' : 'false'}
      onClick={isCollapsed ? handleExpandFromIndicator : undefined}
      role={isCollapsed ? 'button' : undefined}
      tabIndex={isCollapsed ? 0 : undefined}
      onKeyDown={
        isCollapsed
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleExpandFromIndicator();
              }
            }
          : undefined
      }
      className={`md:hidden fixed left-1/2 -translate-x-1/2 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 rounded-full transition-all duration-300 ease-out motion-reduce:transition-none ${
        isCollapsed
          ? "w-16 h-1.5 px-0 py-0 bg-zinc-400/75 border border-zinc-300/20 shadow-md cursor-pointer after:content-[''] after:absolute after:-inset-3"
          : 'max-w-[calc(100vw-1rem)] bg-zinc-900/90 border border-zinc-800 backdrop-blur-md shadow-[0_8px_30px_rgba(0,0,0,0.45)] px-1.5 py-1.5'
      }`}
    >
      <div
        className={`flex items-center justify-center gap-0.5 min-[400px]:gap-1 transition-all duration-300 ease-out motion-reduce:transition-none ${
          isCollapsed
            ? 'opacity-0 scale-90 pointer-events-none h-0 overflow-hidden'
            : 'opacity-100 scale-100'
        }`}
      >
        {MOBILE_NAV_ITEMS.map(({ key, label, path, Icon }) => {
          const active = key === activeKey;
          const showBadge = key === 'talentos' && totalPendingCount > 0;
          return (
            <button
              key={key}
              type="button"
              aria-label={label}
              title={label}
              aria-current={active ? 'page' : undefined}
              data-mobile-nav-item={active ? 'active' : 'inactive'}
              onClick={() => navigateWithTransition(path)}
              className={`relative h-9 shrink-0 rounded-full flex items-center justify-center transition-all duration-200 motion-reduce:transition-none cursor-pointer ${
                active
                  ? 'px-2 min-[400px]:px-2.5 gap-1 bg-[#FAFAFA] text-[#09090B] font-medium'
                  : 'w-[26px] min-[400px]:w-8 text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/5'
              }`}
            >
              <span className="relative inline-flex items-center justify-center shrink-0">
                <Icon className="w-[18px] h-[18px] shrink-0" />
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
                <span className="text-[10.5px] min-[400px]:text-[11px] font-medium leading-none whitespace-nowrap">
                  {label}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
