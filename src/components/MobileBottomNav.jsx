import React, { useEffect, useRef } from 'react';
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
 * Mobile-only (< md) fixed bottom navigation bar with horizontal scroll
 * and safe-area inset padding.
 */
export default function MobileBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { totalPendingCount } = usePendingActions();
  const itemRefs = useRef({});

  const activeKey =
    MOBILE_NAV_ITEMS.find((item) => isItemActive(item.key, location.pathname))
      ?.key || null;

  useEffect(() => {
    if (!activeKey) return;
    const activeEl = itemRefs.current[activeKey];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      activeEl.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [activeKey]);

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
      aria-label="Navegação principal mobile"
      data-mobile-bottom-nav="true"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#09090B]/95 backdrop-blur-md border-t border-[#27272A] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-center gap-1 px-2 py-1.5 overflow-x-auto no-scrollbar scroll-smooth">
        {MOBILE_NAV_ITEMS.map(({ key, label, path, Icon }) => {
          const active = key === activeKey;
          const showBadge = key === 'talentos' && totalPendingCount > 0;
          return (
            <button
              key={key}
              ref={(el) => {
                if (el) itemRefs.current[key] = el;
              }}
              type="button"
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              data-mobile-nav-item={active ? 'active' : 'inactive'}
              onClick={() => navigateWithTransition(path)}
              className={`relative min-w-[64px] min-h-[56px] shrink-0 flex flex-col items-center justify-center gap-1 px-2 py-1.5 rounded-xl transition-colors cursor-pointer ${
                active
                  ? 'bg-[#141417] border border-[#27272A] text-[#FAFAFA] font-semibold'
                  : 'border border-transparent text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#141417]/60 font-medium'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {showBadge && (
                  <span
                    data-nav-pending-badge="true"
                    className="theme-dark-preserve absolute -top-1.5 -right-2.5 inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-amber-500 text-[#09090B] text-[9px] font-bold leading-none tabular-nums"
                  >
                    {totalPendingCount}
                  </span>
                )}
              </span>
              <span className="text-[10px] leading-tight whitespace-nowrap tracking-tight">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
