import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export function getPrefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Drives zero-to-proportional bar growth (`scaleY(0)` -> `scaleY(1)`),
 * replaying cleanly when `active` or `triggerKey` changes while honoring
 * `prefers-reduced-motion`.
 */
export function useFinancialBarAnimation({ active = true, triggerKey = '' } = {}) {
  const [barsRisen, setBarsRisen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => getPrefersReducedMotion());
  const rafOuterRef = useRef(null);
  const rafInnerRef = useRef(null);

  const cancelRafs = useCallback(() => {
    if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      if (rafOuterRef.current !== null) window.cancelAnimationFrame(rafOuterRef.current);
      if (rafInnerRef.current !== null) window.cancelAnimationFrame(rafInnerRef.current);
    }
    rafOuterRef.current = null;
    rafInnerRef.current = null;
  }, []);

  useEffect(() => {
    cancelRafs();

    if (!active) {
      setBarsRisen(false);
      return cancelRafs;
    }

    const prefersReduced = getPrefersReducedMotion();
    setReducedMotion(prefersReduced);

    if (
      prefersReduced ||
      typeof window === 'undefined' ||
      typeof window.requestAnimationFrame !== 'function'
    ) {
      setBarsRisen(true);
      return cancelRafs;
    }

    setBarsRisen(false);
    rafOuterRef.current = window.requestAnimationFrame(() => {
      rafOuterRef.current = null;
      rafInnerRef.current = window.requestAnimationFrame(() => {
        rafInnerRef.current = null;
        setBarsRisen(true);
      });
    });

    return cancelRafs;
  }, [active, triggerKey, cancelRafs]);

  return { barsRisen, reducedMotion };
}

/**
 * Rolling/odometer numeric counter hook for currency KPIs with ease-out cubic
 * easing, per-metric stagger, and `prefers-reduced-motion` support.
 */
export function useRollingCurrencyCounters(
  targets = {},
  { active = true, durationMs = 700, staggerMs = 75 } = {}
) {
  const serializedTargets = useMemo(() => {
    const entries = Object.entries(targets || {}).map(([key, val]) => [
      key,
      Number.isFinite(Number(val)) ? Number(val) : 0,
    ]);
    return JSON.stringify(entries);
  }, [targets]);

  const parsedTargets = useMemo(() => {
    const pairs = JSON.parse(serializedTargets);
    const obj = {};
    pairs.forEach(([key, val]) => {
      obj[key] = val;
    });
    return obj;
  }, [serializedTargets]);

  const zeroState = useMemo(() => {
    const obj = {};
    Object.keys(parsedTargets).forEach((key) => {
      obj[key] = 0;
    });
    return obj;
  }, [parsedTargets]);

  const [animatedValues, setAnimatedValues] = useState(zeroState);
  const rafRef = useRef(null);

  const cancelRaf = useCallback(() => {
    if (
      typeof window !== 'undefined' &&
      typeof window.cancelAnimationFrame === 'function' &&
      rafRef.current !== null
    ) {
      window.cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = null;
  }, []);

  useEffect(() => {
    cancelRaf();

    if (!active) {
      setAnimatedValues(zeroState);
      return cancelRaf;
    }

    const keys = Object.keys(parsedTargets);
    if (keys.length === 0) {
      setAnimatedValues({});
      return cancelRaf;
    }

    const prefersReduced = getPrefersReducedMotion();
    if (
      prefersReduced ||
      typeof window === 'undefined' ||
      typeof window.requestAnimationFrame !== 'function'
    ) {
      setAnimatedValues(parsedTargets);
      return cancelRaf;
    }

    let startTime = null;
    const step = (timestamp) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const next = {};
      let allDone = true;

      for (let idx = 0; idx < keys.length; idx += 1) {
        const key = keys[idx];
        const localElapsed = Math.max(0, elapsed - idx * staggerMs);
        const progress = Math.min(1, localElapsed / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        next[key] = parsedTargets[key] * eased;
        if (progress < 1) allDone = false;
      }

      if (allDone) {
        rafRef.current = null;
        setAnimatedValues(parsedTargets);
      } else {
        setAnimatedValues(next);
        rafRef.current = window.requestAnimationFrame(step);
      }
    };

    rafRef.current = window.requestAnimationFrame(step);
    return cancelRaf;
  }, [active, parsedTargets, zeroState, durationMs, staggerMs, cancelRaf]);

  return active ? animatedValues : zeroState;
}
