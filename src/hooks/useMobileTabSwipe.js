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
 * Enables horizontal swipe navigation between the 9 mobile bottom-bar routes
 * (< md only), with iOS-style rubber-band resistance at the first and last tabs.
 */
export function useMobileTabSwipe({ pathname, onNavigate }) {
  const [translateX, setTranslateX] = useState(0);
  const [isSpringing, setIsSpringing] = useState(false);

  const gestureRef = useRef({
    active: false,
    locked: null, // 'horizontal' | 'vertical' | null
    startX: 0,
    startY: 0,
    lastDx: 0,
    lastDy: 0,
    tabIndex: -1,
  });
  const springTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (springTimerRef.current) {
        window.clearTimeout(springTimerRef.current);
      }
    };
  }, []);

  const resetSpring = useCallback(() => {
    setIsSpringing(true);
    setTranslateX(0);
    if (springTimerRef.current) {
      window.clearTimeout(springTimerRef.current);
    }
    springTimerRef.current = window.setTimeout(() => {
      setIsSpringing(false);
      springTimerRef.current = null;
    }, 330);
  }, []);

  const onTouchStart = useCallback(
    (e) => {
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

      if (springTimerRef.current) {
        window.clearTimeout(springTimerRef.current);
        springTimerRef.current = null;
      }

      const touch = e.touches[0];
      gestureRef.current = {
        active: true,
        locked: null,
        startX: touch.clientX,
        startY: touch.clientY,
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
    if (!g.active || !e.touches || e.touches.length !== 1) return;

    const touch = e.touches[0];
    const dx = touch.clientX - g.startX;
    const dy = touch.clientY - g.startY;
    g.lastDx = dx;
    g.lastDy = dy;

    if (g.locked === null) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.4) {
        g.locked = 'horizontal';
      } else {
        g.locked = 'vertical';
        g.active = false;
        return;
      }
    }

    if (g.locked !== 'horizontal') return;

    const isAtFirstEdge = g.tabIndex === 0 && dx > 0;
    const isAtLastEdge =
      g.tabIndex === MOBILE_NAV_ITEMS.length - 1 && dx < 0;

    if (isAtFirstEdge || isAtLastEdge) {
      const damped = Math.sign(dx) * Math.min(Math.pow(Math.abs(dx), 0.65), 56);
      setTranslateX(damped);
    } else {
      const dragOffset = Math.sign(dx) * Math.min(Math.abs(dx) * 0.28, 42);
      setTranslateX(dragOffset);
    }
  }, []);

  const finishGesture = useCallback(() => {
    const g = gestureRef.current;
    if (!g.active && g.locked !== 'horizontal') return;

    const { locked, lastDx, lastDy, tabIndex } = g;
    gestureRef.current.active = false;
    gestureRef.current.locked = null;

    const didSwipe =
      locked === 'horizontal' &&
      Math.abs(lastDx) > Math.abs(lastDy) * 1.4 &&
      Math.abs(lastDx) > 64;

    resetSpring();

    if (!didSwipe || tabIndex === -1) return;

    if (lastDx < 0 && tabIndex < MOBILE_NAV_ITEMS.length - 1) {
      onNavigate(MOBILE_NAV_ITEMS[tabIndex + 1].path);
    } else if (lastDx > 0 && tabIndex > 0) {
      onNavigate(MOBILE_NAV_ITEMS[tabIndex - 1].path);
    }
  }, [onNavigate, resetSpring]);

  const swipeStyle =
    translateX !== 0 || isSpringing
      ? {
          transform: `translate3d(${translateX}px, 0, 0)`,
          transition: isSpringing
            ? 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)'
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
