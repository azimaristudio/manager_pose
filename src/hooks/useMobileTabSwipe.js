import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MOBILE_NAV_ITEMS,
  getExactMobileTabIndex,
} from '../components/MobileBottomNav';

const INTERACTIVE_OR_SCROLL_BLOCK_SELECTOR = [
  '[data-no-swipe]',
  '[data-mobile-bottom-nav]',
  '[data-mobile-bottom-indicator]',
  'input',
  'textarea',
  'select',
  'option',
  'table',
  'canvas',
  '[role="dialog"]',
  '[aria-modal="true"]',
  '[contenteditable="true"]',
].join(', ');

function hasHorizontalScrollAncestor(startNode) {
  let node = startNode instanceof Element ? startNode : null;
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.matches(INTERACTIVE_OR_SCROLL_BLOCK_SELECTOR)) {
      return true;
    }
    if (node instanceof HTMLElement && node.scrollWidth > node.clientWidth + 4) {
      const style = window.getComputedStyle(node);
      if (style.overflowX === 'auto' || style.overflowX === 'scroll') {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Enables frictionless 1:1 horizontal swipe navigation between the 9 mobile
 * bottom-bar routes (< md only), with rubber-band resistance exclusively at
 * the first (Início) and last (Contabilidade) edges.
 */
export function useMobileTabSwipe({ pathname, onNavigate }) {
  const [translateX, setTranslateX] = useState(0);
  const [isSpringing, setIsSpringing] = useState(false);

  const isTransitioningRef = useRef(false);
  const transitionTimerRef = useRef(null);

  const gestureRef = useRef({
    active: false,
    locked: null, // 'horizontal' | 'vertical' | null
    startX: 0,
    startY: 0,
    startTime: 0,
    lastDx: 0,
    lastDy: 0,
    tabIndex: -1,
  });

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const startTransitionLock = useCallback((durationMs, snapBack) => {
    isTransitioningRef.current = true;
    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current);
    }
    if (snapBack) {
      setIsSpringing(true);
      setTranslateX(0);
    } else {
      setIsSpringing(false);
      setTranslateX(0);
    }
    transitionTimerRef.current = window.setTimeout(() => {
      isTransitioningRef.current = false;
      setIsSpringing(false);
      transitionTimerRef.current = null;
    }, durationMs);
  }, []);

  const onTouchStart = useCallback(
    (e) => {
      if (isTransitioningRef.current) return;
      if (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(min-width: 768px)').matches
      ) {
        return;
      }
      if (!e.touches || e.touches.length !== 1) return;

      const tabIndex = getExactMobileTabIndex(pathname);
      if (tabIndex === -1) return;

      if (hasHorizontalScrollAncestor(e.target)) {
        gestureRef.current.active = false;
        return;
      }

      const touch = e.touches[0];
      gestureRef.current = {
        active: true,
        locked: null,
        startX: touch.clientX,
        startY: touch.clientY,
        startTime: performance.now(),
        lastDx: 0,
        lastDy: 0,
        tabIndex,
      };
      setIsSpringing(false);
    },
    [pathname]
  );

  const onTouchMove = useCallback((e) => {
    const g = gestureRef.current;
    if (
      !g.active ||
      isTransitioningRef.current ||
      !e.touches ||
      e.touches.length !== 1
    ) {
      return;
    }

    const touch = e.touches[0];
    const dx = touch.clientX - g.startX;
    const dy = touch.clientY - g.startY;
    g.lastDx = dx;
    g.lastDy = dy;

    if (g.locked === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        g.locked = 'vertical';
        g.active = false;
        return;
      }
      if (Math.abs(dx) > Math.abs(dy) * 1.25) {
        g.locked = 'horizontal';
      } else {
        g.locked = 'vertical';
        g.active = false;
        return;
      }
    }

    if (g.locked !== 'horizontal') return;

    const isEdgeOverscroll =
      (g.tabIndex === 0 && dx > 0) ||
      (g.tabIndex === MOBILE_NAV_ITEMS.length - 1 && dx < 0);

    if (isEdgeOverscroll) {
      const damped = Math.sign(dx) * Math.min(Math.pow(Math.abs(dx), 0.65), 56);
      setTranslateX(damped);
    } else {
      // Frictionless 1:1 tracking for all intermediate drags
      setTranslateX(dx);
    }
  }, []);

  const finishGesture = useCallback(() => {
    const g = gestureRef.current;
    if (!g.active && g.locked !== 'horizontal') return;

    const { locked, lastDx, lastDy, startTime, tabIndex } = g;
    gestureRef.current.active = false;
    gestureRef.current.locked = null;

    const isEdgeOverscroll =
      (tabIndex === 0 && lastDx > 0) ||
      (tabIndex === MOBILE_NAV_ITEMS.length - 1 && lastDx < 0);

    const elapsed = Math.max(performance.now() - startTime, 1);
    const velocity = Math.abs(lastDx) / elapsed;

    const shouldCommit =
      locked === 'horizontal' &&
      !isEdgeOverscroll &&
      Math.abs(lastDx) > Math.abs(lastDy) * 1.25 &&
      (Math.abs(lastDx) > 56 || (Math.abs(lastDx) > 24 && velocity > 0.35));

    if (shouldCommit && tabIndex !== -1) {
      const nextIndex = lastDx < 0 ? tabIndex + 1 : tabIndex - 1;
      if (nextIndex >= 0 && nextIndex < MOBILE_NAV_ITEMS.length) {
        startTransitionLock(240, false);
        onNavigate(MOBILE_NAV_ITEMS[nextIndex].path);
        return;
      }
    }

    startTransitionLock(240, true);
  }, [onNavigate, startTransitionLock]);

  const swipeStyle =
    translateX !== 0 || isSpringing
      ? {
          transform: `translate3d(${translateX}px, 0, 0)`,
          transition: isSpringing
            ? 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)'
            : 'none',
          willChange: 'transform',
        }
      : undefined;

  return {
    swipeHandlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd: finishGesture,
      onTouchCancel: finishGesture,
    },
    swipeStyle,
  };
}
