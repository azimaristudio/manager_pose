import { useCallback, useEffect, useRef, useState } from 'react';

export const SLIDE_OVER_DRAWER_TRANSITION_MS = 280;

export const SLIDE_OVER_BACKDROP_CLASS =
  'fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm slide-over-backdrop';

export const SLIDE_OVER_PANEL_MOTION_CLASS = 'slide-over-panel';

export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

/**
 * Gerencia ciclo de vida de abertura, fechamento animado, Escape e desmontagem
 * limpa de drawers slide-over (padrão Projetos / Talentos).
 */
export function useSlideOverDrawer({
  isOpen,
  data,
  onClose,
  suppressEscape = false,
}) {
  const [renderedData, setRenderedData] = useState(data ?? null);
  const [isMounted, setIsMounted] = useState(Boolean(isOpen && data));
  const [isVisible, setIsVisible] = useState(false);
  const closeTimerRef = useRef(null);
  const enterRafRef = useRef(null);

  const clearAnimationHandles = useCallback(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (enterRafRef.current !== null) {
      cancelAnimationFrame(enterRafRef.current);
      enterRafRef.current = null;
    }
  }, []);

  useEffect(() => clearAnimationHandles, [clearAnimationHandles]);

  useEffect(() => {
    if (isOpen && data) {
      clearAnimationHandles();
      setRenderedData(data);
      setIsMounted(true);

      if (prefersReducedMotion()) {
        setIsVisible(true);
        return undefined;
      }

      enterRafRef.current = requestAnimationFrame(() => {
        enterRafRef.current = requestAnimationFrame(() => {
          enterRafRef.current = null;
          setIsVisible(true);
        });
      });
      return undefined;
    }

    if (!isOpen && isMounted) {
      clearAnimationHandles();
      setIsVisible(false);
      const delay = prefersReducedMotion() ? 0 : SLIDE_OVER_DRAWER_TRANSITION_MS;
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        setIsMounted(false);
        setRenderedData(null);
      }, delay);
    }

    return undefined;
  }, [isOpen, data, isMounted, clearAnimationHandles]);

  const requestClose = useCallback(() => {
    clearAnimationHandles();

    if (prefersReducedMotion()) {
      setIsVisible(false);
      setIsMounted(false);
      setRenderedData(null);
      onClose?.();
      return;
    }

    setIsVisible(false);
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      setIsMounted(false);
      setRenderedData(null);
      onClose?.();
    }, SLIDE_OVER_DRAWER_TRANSITION_MS);
  }, [clearAnimationHandles, onClose]);

  useEffect(() => {
    if (!isMounted || !isVisible || suppressEscape) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMounted, isVisible, suppressEscape, requestClose]);

  return {
    isMounted,
    isVisible,
    drawerState: isVisible ? 'open' : 'closed',
    renderedData,
    activeData: data || renderedData,
    requestClose,
  };
}
