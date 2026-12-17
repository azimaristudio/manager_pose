import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const getTouchDistance = (t1, t2) =>
  Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

const getTouchMidpoint = (t1, t2) => ({
  x: (t1.clientX + t2.clientX) / 2,
  y: (t1.clientY + t2.clientY) / 2,
});

const isButtonTarget = (target) =>
  Boolean(target && typeof target.closest === 'function' && target.closest('button'));

/**
 * Reusable zoom, pan, pinch, double-tap/click, and 1x-swipe hook for image lightboxes.
 */
export function useImageZoom({
  enabled = true,
  resetKey,
  minScale = 1,
  maxScale = 4,
  step = 0.5,
  doubleTapScale = 2,
  canSwipe = false,
  onSwipePrev,
  onSwipeNext,
} = {}) {
  const [scale, setScale] = useState(minScale);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);

  const containerRef = useRef(null);
  const contentRef = useRef(null);

  const scaleRef = useRef(scale);
  const offsetRef = useRef(offset);
  const canSwipeRef = useRef(canSwipe);
  const onSwipePrevRef = useRef(onSwipePrev);
  const onSwipeNextRef = useRef(onSwipeNext);

  scaleRef.current = scale;
  offsetRef.current = offset;
  canSwipeRef.current = canSwipe;
  onSwipePrevRef.current = onSwipePrev;
  onSwipeNextRef.current = onSwipeNext;

  const gestureRef = useRef({
    mouseDragging: false,
    mouseStartX: 0,
    mouseStartY: 0,
    mouseOriginX: 0,
    mouseOriginY: 0,
    touchMode: null, // 'pinch' | 'pan' | 'swipe' | null
    wasPinching: false,
    pinchStartDist: 0,
    pinchStartScale: 1,
    pinchStartOffset: { x: 0, y: 0 },
    pinchStartMid: { x: 0, y: 0 },
    touchStartX: 0,
    touchStartY: 0,
    touchOriginX: 0,
    touchOriginY: 0,
    swipeDeltaX: 0,
    swipeDeltaY: 0,
    lastTapTime: 0,
    lastTapX: 0,
    lastTapY: 0,
  });

  const clampOffset = useCallback(
    (x, y, nextScale) => {
      if (nextScale <= minScale + 0.001) {
        return { x: 0, y: 0 };
      }
      const container = containerRef.current;
      const content = contentRef.current;
      const containerW = container?.clientWidth || 0;
      const containerH = container?.clientHeight || 0;
      const contentW = content?.offsetWidth || 0;
      const contentH = content?.offsetHeight || 0;

      const maxX =
        contentW > 0
          ? Math.max(0, (contentW * nextScale - containerW) / 2)
          : Math.max(0, (containerW * (nextScale - 1)) / 2);
      const maxY =
        contentH > 0
          ? Math.max(0, (contentH * nextScale - containerH) / 2)
          : Math.max(0, (containerH * (nextScale - 1)) / 2);

      return {
        x: clamp(x, -maxX, maxX),
        y: clamp(y, -maxY, maxY),
      };
    },
    [minScale]
  );

  const applyZoom = useCallback(
    (nextScaleRaw, focalClientX, focalClientY) => {
      const prevScale = scaleRef.current;
      const prevOffset = offsetRef.current;
      const clampedScale = clamp(nextScaleRaw, minScale, maxScale);
      const nextScale = clampedScale < minScale + 0.03 ? minScale : clampedScale;

      if (nextScale <= minScale) {
        scaleRef.current = minScale;
        offsetRef.current = { x: 0, y: 0 };
        setScale(minScale);
        setOffset({ x: 0, y: 0 });
        return;
      }

      let nextX = prevOffset.x;
      let nextY = prevOffset.y;

      if (
        typeof focalClientX === 'number' &&
        typeof focalClientY === 'number' &&
        containerRef.current &&
        prevScale > 0
      ) {
        const rect = containerRef.current.getBoundingClientRect();
        const relX = focalClientX - (rect.left + rect.width / 2);
        const relY = focalClientY - (rect.top + rect.height / 2);
        const ratio = nextScale / prevScale;
        nextX = relX - (relX - prevOffset.x) * ratio;
        nextY = relY - (relY - prevOffset.y) * ratio;
      }

      const clamped = clampOffset(nextX, nextY, nextScale);
      scaleRef.current = nextScale;
      offsetRef.current = clamped;
      setScale(nextScale);
      setOffset(clamped);
    },
    [clampOffset, maxScale, minScale]
  );

  const zoomIn = useCallback(() => {
    applyZoom(scaleRef.current + step);
  }, [applyZoom, step]);

  const zoomOut = useCallback(() => {
    applyZoom(scaleRef.current - step);
  }, [applyZoom, step]);

  const resetZoom = useCallback(() => {
    scaleRef.current = minScale;
    offsetRef.current = { x: 0, y: 0 };
    setScale(minScale);
    setOffset({ x: 0, y: 0 });
    setSwipeOffsetX(0);
  }, [minScale]);

  const toggleDoubleZoom = useCallback(
    (clientX, clientY) => {
      if (scaleRef.current > minScale + 0.05) {
        resetZoom();
      } else {
        applyZoom(doubleTapScale, clientX, clientY);
      }
    },
    [applyZoom, doubleTapScale, minScale, resetZoom]
  );

  // Reset zoom/pan when image, side, or open state changes
  useEffect(() => {
    scaleRef.current = minScale;
    offsetRef.current = { x: 0, y: 0 };
    setScale(minScale);
    setOffset({ x: 0, y: 0 });
    setSwipeOffsetX(0);
    setIsDragging(false);
    setIsInteracting(false);
    gestureRef.current.mouseDragging = false;
    gestureRef.current.touchMode = null;
    gestureRef.current.wasPinching = false;
    gestureRef.current.swipeDeltaX = 0;
    gestureRef.current.swipeDeltaY = 0;
  }, [resetKey, enabled, minScale]);

  // Non-passive wheel zoom listener
  useEffect(() => {
    if (!enabled) return undefined;
    const el = containerRef.current;
    if (!el) return undefined;

    const handleWheel = (e) => {
      if (e.deltaY === 0) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      applyZoom(scaleRef.current * factor, e.clientX, e.clientY);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [enabled, applyZoom]);

  // Mouse drag pan when zoomed
  useEffect(() => {
    if (!enabled) return undefined;

    const handleMouseMove = (e) => {
      const g = gestureRef.current;
      if (!g.mouseDragging) return;
      const dx = e.clientX - g.mouseStartX;
      const dy = e.clientY - g.mouseStartY;
      const clamped = clampOffset(
        g.mouseOriginX + dx,
        g.mouseOriginY + dy,
        scaleRef.current
      );
      offsetRef.current = clamped;
      setOffset(clamped);
    };

    const handleMouseUp = () => {
      const g = gestureRef.current;
      if (!g.mouseDragging) return;
      g.mouseDragging = false;
      setIsDragging(false);
      setIsInteracting(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [enabled, clampOffset]);

  const onMouseDown = useCallback(
    (e) => {
      if (!enabled || e.button !== 0 || isButtonTarget(e.target)) return;
      if (scaleRef.current <= minScale + 0.01) return;
      e.preventDefault();
      const g = gestureRef.current;
      g.mouseDragging = true;
      g.mouseStartX = e.clientX;
      g.mouseStartY = e.clientY;
      g.mouseOriginX = offsetRef.current.x;
      g.mouseOriginY = offsetRef.current.y;
      setIsDragging(true);
      setIsInteracting(true);
    },
    [enabled, minScale]
  );

  const onDoubleClick = useCallback(
    (e) => {
      if (!enabled || isButtonTarget(e.target)) return;
      e.stopPropagation();
      toggleDoubleZoom(e.clientX, e.clientY);
    },
    [enabled, toggleDoubleZoom]
  );

  const onTouchStart = useCallback(
    (e) => {
      if (!enabled || isButtonTarget(e.target)) return;
      const touches = e.touches;
      const g = gestureRef.current;

      if (touches.length === 2) {
        g.touchMode = 'pinch';
        g.wasPinching = true;
        g.pinchStartDist = getTouchDistance(touches[0], touches[1]);
        g.pinchStartScale = scaleRef.current;
        g.pinchStartOffset = { ...offsetRef.current };
        g.pinchStartMid = getTouchMidpoint(touches[0], touches[1]);
        setSwipeOffsetX(0);
        setIsInteracting(true);
        return;
      }

      if (touches.length === 1) {
        const touch = touches[0];
        g.touchStartX = touch.clientX;
        g.touchStartY = touch.clientY;
        g.touchOriginX = offsetRef.current.x;
        g.touchOriginY = offsetRef.current.y;
        g.swipeDeltaX = 0;
        g.swipeDeltaY = 0;

        if (scaleRef.current > minScale + 0.01) {
          g.touchMode = 'pan';
          setIsDragging(true);
          setIsInteracting(true);
        } else if (canSwipeRef.current) {
          g.touchMode = 'swipe';
          setIsInteracting(true);
        } else {
          g.touchMode = null;
        }
      }
    },
    [enabled, minScale]
  );

  const onTouchMove = useCallback(
    (e) => {
      if (!enabled) return;
      const touches = e.touches;
      const g = gestureRef.current;

      if (touches.length === 2 && g.touchMode === 'pinch') {
        const dist = getTouchDistance(touches[0], touches[1]);
        if (g.pinchStartDist <= 0) return;
        const rawScale = g.pinchStartScale * (dist / g.pinchStartDist);
        const nextScale = clamp(rawScale, minScale, maxScale);
        const snapScale = nextScale < minScale + 0.03 ? minScale : nextScale;

        const mid = getTouchMidpoint(touches[0], touches[1]);
        const rect = containerRef.current?.getBoundingClientRect();
        let nextX = g.pinchStartOffset.x;
        let nextY = g.pinchStartOffset.y;

        if (rect && g.pinchStartScale > 0) {
          const relX = g.pinchStartMid.x - (rect.left + rect.width / 2);
          const relY = g.pinchStartMid.y - (rect.top + rect.height / 2);
          const ratio = snapScale / g.pinchStartScale;
          nextX = relX - (relX - g.pinchStartOffset.x) * ratio + (mid.x - g.pinchStartMid.x);
          nextY = relY - (relY - g.pinchStartOffset.y) * ratio + (mid.y - g.pinchStartMid.y);
        }

        const clamped = clampOffset(nextX, nextY, snapScale);
        scaleRef.current = snapScale;
        offsetRef.current = clamped;
        setScale(snapScale);
        setOffset(clamped);
        return;
      }

      if (touches.length === 1) {
        const touch = touches[0];
        const dx = touch.clientX - g.touchStartX;
        const dy = touch.clientY - g.touchStartY;
        g.swipeDeltaX = dx;
        g.swipeDeltaY = dy;

        if (g.touchMode === 'pan' && scaleRef.current > minScale + 0.01) {
          const clamped = clampOffset(
            g.touchOriginX + dx,
            g.touchOriginY + dy,
            scaleRef.current
          );
          offsetRef.current = clamped;
          setOffset(clamped);
        } else if (
          g.touchMode === 'swipe' &&
          !g.wasPinching &&
          scaleRef.current <= minScale + 0.01 &&
          canSwipeRef.current
        ) {
          if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10) {
            setSwipeOffsetX(clamp(dx * 0.45, -96, 96));
          }
        }
      }
    },
    [enabled, clampOffset, maxScale, minScale]
  );

  const onTouchEnd = useCallback(
    (e) => {
      if (!enabled) return;
      const g = gestureRef.current;

      if (e.touches.length === 1 && g.touchMode === 'pinch') {
        const remaining = e.touches[0];
        g.touchStartX = remaining.clientX;
        g.touchStartY = remaining.clientY;
        g.touchOriginX = offsetRef.current.x;
        g.touchOriginY = offsetRef.current.y;
        g.touchMode = scaleRef.current > minScale + 0.01 ? 'pan' : null;
        return;
      }

      if (e.touches.length === 0) {
        const wasPinching = g.wasPinching;
        const mode = g.touchMode;
        const dx = g.swipeDeltaX;
        const dy = g.swipeDeltaY;

        g.touchMode = null;
        g.wasPinching = false;
        g.swipeDeltaX = 0;
        g.swipeDeltaY = 0;
        setIsDragging(false);
        setIsInteracting(false);
        setSwipeOffsetX(0);

        if (
          mode === 'swipe' &&
          !wasPinching &&
          scaleRef.current <= minScale + 0.01 &&
          canSwipeRef.current &&
          Math.abs(dx) > Math.abs(dy) &&
          Math.abs(dx) > 50
        ) {
          if (dx < 0) {
            onSwipeNextRef.current?.();
          } else {
            onSwipePrevRef.current?.();
          }
          return;
        }

        const changedTouch = e.changedTouches?.[0];
        if (
          !wasPinching &&
          changedTouch &&
          !isButtonTarget(e.target) &&
          Math.hypot(dx, dy) < 12
        ) {
          const now = Date.now();
          const tapDist = Math.hypot(
            changedTouch.clientX - g.lastTapX,
            changedTouch.clientY - g.lastTapY
          );
          if (now - g.lastTapTime < 280 && tapDist < 36) {
            g.lastTapTime = 0;
            toggleDoubleZoom(changedTouch.clientX, changedTouch.clientY);
          } else {
            g.lastTapTime = now;
            g.lastTapX = changedTouch.clientX;
            g.lastTapY = changedTouch.clientY;
          }
        }
      }
    },
    [enabled, minScale, toggleDoubleZoom]
  );

  const onTouchCancel = useCallback(() => {
    const g = gestureRef.current;
    g.touchMode = null;
    g.wasPinching = false;
    g.swipeDeltaX = 0;
    g.swipeDeltaY = 0;
    setIsDragging(false);
    setIsInteracting(false);
    setSwipeOffsetX(0);
  }, []);

  const isZoomed = scale > minScale + 0.01;

  const contentStyle = useMemo(() => {
    const tx = isZoomed ? offset.x : swipeOffsetX;
    const ty = isZoomed ? offset.y : 0;
    return {
      transform: `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`,
      transition: isInteracting ? 'none' : 'transform 180ms ease-out',
      willChange: 'transform',
    };
  }, [isZoomed, offset.x, offset.y, swipeOffsetX, scale, isInteracting]);

  const viewportProps = useMemo(
    () => ({
      onMouseDown,
      onDoubleClick,
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel,
    }),
    [onMouseDown, onDoubleClick, onTouchStart, onTouchMove, onTouchEnd, onTouchCancel]
  );

  return {
    scale,
    zoomPercent: Math.round(scale * 100),
    isZoomed,
    isDragging,
    containerRef,
    contentRef,
    zoomIn,
    zoomOut,
    resetZoom,
    viewportProps,
    contentStyle,
  };
}
