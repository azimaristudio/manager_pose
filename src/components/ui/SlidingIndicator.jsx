import React, {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

const DEFAULT_STYLE = {
  transform: 'translate3d(0px, 0px, 0px)',
  width: '0px',
  height: '0px',
  opacity: 0,
  transition: 'none',
};

const ACTIVE_TRANSITION =
  'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), width 220ms cubic-bezier(0.22, 1, 0.36, 1), height 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 150ms ease';

/**
 * Measures the active tab/nav item relative to its container and returns
 * smooth GPU-accelerated transform/size styles for a sliding indicator.
 */
export function useSlidingIndicator(activeKey, deps = []) {
  const containerRef = useRef(null);
  const itemRefs = useRef(new Map());
  const hasMeasuredRef = useRef(false);
  const rafRef = useRef(null);

  const [indicatorStyle, setIndicatorStyle] = useState(DEFAULT_STYLE);

  const registerItem = useCallback(
    (key) => (node) => {
      if (node) {
        itemRefs.current.set(key, node);
      } else {
        itemRefs.current.delete(key);
      }
    },
    []
  );

  const measure = useCallback(() => {
    if (activeKey === null || activeKey === undefined) {
      setIndicatorStyle((prev) =>
        prev.opacity === 0 ? prev : { ...prev, opacity: 0 }
      );
      return;
    }

    const container = containerRef.current;
    const activeEl = itemRefs.current.get(activeKey);

    if (!container || !activeEl) {
      setIndicatorStyle((prev) =>
        prev.opacity === 0 ? prev : { ...prev, opacity: 0 }
      );
      return;
    }

    const left = activeEl.offsetLeft;
    const top = activeEl.offsetTop;
    const width = activeEl.offsetWidth;
    const height = activeEl.offsetHeight;

    if (width <= 0 || height <= 0) {
      setIndicatorStyle((prev) =>
        prev.opacity === 0 ? prev : { ...prev, opacity: 0 }
      );
      return;
    }

    const isFirstMeasurement = !hasMeasuredRef.current;

    setIndicatorStyle({
      transform: `translate3d(${left}px, ${top}px, 0px)`,
      width: `${width}px`,
      height: `${height}px`,
      opacity: 1,
      transition: isFirstMeasurement ? 'none' : ACTIVE_TRANSITION,
    });

    if (isFirstMeasurement) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = requestAnimationFrame(() => {
        hasMeasuredRef.current = true;
        setIndicatorStyle((prev) =>
          prev.opacity === 1 && prev.transition === 'none'
            ? { ...prev, transition: ACTIVE_TRANSITION }
            : prev
        );
      });
    }
  }, [activeKey]);

  useLayoutEffect(() => {
    measure();

    const container = containerRef.current;
    const activeEl =
      activeKey !== null && activeKey !== undefined
        ? itemRefs.current.get(activeKey)
        : null;

    let observer = null;
    if (typeof ResizeObserver !== 'undefined' && (container || activeEl)) {
      observer = new ResizeObserver(() => {
        measure();
      });
      if (container) observer.observe(container);
      if (activeEl) observer.observe(activeEl);
    }

    window.addEventListener('resize', measure);

    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener('resize', measure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, activeKey, ...deps]);

  useLayoutEffect(() => {
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  return {
    containerRef,
    registerItem,
    indicatorStyle,
    measure,
  };
}

const VARIANT_CLASSES = {
  pill: 'rounded-lg bg-[#27272A] z-0',
  'drawer-pill': 'rounded-lg bg-[#27272A] border border-[#27272A] z-0',
  bar: 'h-[2px] rounded-full bg-[#FAFAFA] z-10',
};

export default function SlidingIndicator({
  style,
  variant = 'pill',
  className = '',
}) {
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.pill;
  return (
    <span
      aria-hidden="true"
      data-sliding-indicator={variant}
      style={style}
      className={`pointer-events-none absolute top-0 left-0 sliding-indicator ${variantClass} ${className}`.trim()}
    />
  );
}
