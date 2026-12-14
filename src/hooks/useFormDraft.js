import { useCallback, useEffect, useRef, useState } from 'react';

function isPlainObject(val) {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const proto = Object.getPrototypeOf(val);
  return proto === Object.prototype || proto === null;
}

/**
 * Recursively strips non-serializable browser File / Blob / FileList instances
 * and ephemeral blob: URLs while preserving primitives, arrays, plain objects,
 * and persistent http(s) media URLs.
 */
export function sanitizeDraftValue(value, seen = new WeakSet()) {
  if (value === null || value === undefined) return value;

  if (typeof File !== 'undefined' && value instanceof File) return undefined;
  if (typeof Blob !== 'undefined' && value instanceof Blob) return undefined;
  if (typeof FileList !== 'undefined' && value instanceof FileList) {
    return undefined;
  }

  const valueType = typeof value;
  if (valueType === 'function' || valueType === 'symbol') return undefined;
  if (valueType === 'string') {
    if (value.startsWith('blob:')) return undefined;
    return value;
  }
  if (valueType === 'number' || valueType === 'boolean') return value;
  if (value instanceof Date) return value.toISOString();

  if (valueType === 'object') {
    if (seen.has(value)) return undefined;
    seen.add(value);

    if (Array.isArray(value)) {
      const nextArr = [];
      for (let i = 0; i < value.length; i += 1) {
        const sanitizedItem = sanitizeDraftValue(value[i], seen);
        if (sanitizedItem !== undefined) {
          nextArr.push(sanitizedItem);
        }
      }
      return nextArr;
    }

    if (isPlainObject(value)) {
      const nextObj = {};
      Object.keys(value).forEach((key) => {
        const sanitizedProp = sanitizeDraftValue(value[key], seen);
        if (sanitizedProp !== undefined) {
          nextObj[key] = sanitizedProp;
        }
      });
      return nextObj;
    }

    return undefined;
  }

  return undefined;
}

export function deepMergeDraft(base, saved) {
  if (saved === undefined) return base;
  if (Array.isArray(saved)) return saved;
  if (isPlainObject(base) && isPlainObject(saved)) {
    const merged = { ...base };
    Object.keys(saved).forEach((key) => {
      if (saved[key] !== undefined) {
        merged[key] = deepMergeDraft(base[key], saved[key]);
      }
    });
    return merged;
  }
  return saved;
}

export function formatDraftTime(timestamp) {
  if (!timestamp || typeof timestamp !== 'number' || Number.isNaN(timestamp)) {
    return '';
  }
  try {
    return new Date(timestamp).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function useFormDraft(
  storageKey,
  formData,
  setFormData,
  options = {}
) {
  const {
    enabled = true,
    debounceMs = 400,
    excludeKeys = [],
    transformRestored = null,
  } = options;

  const excludeKeysSetRef = useRef(new Set(Array.isArray(excludeKeys) ? excludeKeys : []));
  excludeKeysSetRef.current = new Set(Array.isArray(excludeKeys) ? excludeKeys : []);

  const stripExcludedKeys = useCallback((obj) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
    const excluded = excludeKeysSetRef.current;
    if (!excluded || excluded.size === 0) return obj;
    const next = {};
    Object.keys(obj).forEach((key) => {
      if (!excluded.has(key)) {
        next[key] = obj[key];
      }
    });
    return next;
  }, []);

  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState(null);

  const setFormDataRef = useRef(setFormData);
  const latestFormDataRef = useRef(formData);
  const transformRestoredRef = useRef(transformRestored);
  setFormDataRef.current = setFormData;
  latestFormDataRef.current = formData;
  transformRestoredRef.current = transformRestored;

  const initialSnapshotRef = useRef('');
  const lastSavedSnapshotRef = useRef('');
  const hydratedKeyRef = useRef(null);
  const hasActiveDraftRef = useRef(false);
  const debounceTimerRef = useRef(null);

  // Restore saved draft once on mount or when storageKey/enabled switches
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    if (!enabled || !storageKey) {
      hydratedKeyRef.current = null;
      hasActiveDraftRef.current = false;
      setHasRestoredDraft(false);
      setLastSavedAt(null);
      return;
    }

    const baselineSerialized =
      JSON.stringify(stripExcludedKeys(sanitizeDraftValue(latestFormDataRef.current))) || '';
    initialSnapshotRef.current = baselineSerialized;

    let parsed = null;
    try {
      const raw =
        typeof window !== 'undefined'
          ? window.localStorage.getItem(storageKey)
          : null;
      if (raw) {
        parsed = JSON.parse(raw);
      }
    } catch {
      parsed = null;
    }

    if (parsed && parsed.data && typeof parsed.data === 'object') {
      const sanitizedSaved = stripExcludedKeys(parsed.data);
      const mergedRaw = deepMergeDraft(latestFormDataRef.current, sanitizedSaved);
      const merged =
        typeof transformRestoredRef.current === 'function'
          ? transformRestoredRef.current(mergedRaw)
          : mergedRaw;
      const mergedSerialized =
        JSON.stringify(stripExcludedKeys(sanitizeDraftValue(merged))) || baselineSerialized;
      lastSavedSnapshotRef.current = mergedSerialized;
      hasActiveDraftRef.current = true;
      setFormDataRef.current?.(merged);
      setHasRestoredDraft(true);
      setLastSavedAt(
        typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now()
      );
    } else {
      lastSavedSnapshotRef.current = baselineSerialized;
      hasActiveDraftRef.current = false;
      setHasRestoredDraft(false);
      setLastSavedAt(null);
    }

    hydratedKeyRef.current = storageKey;
  }, [storageKey, enabled, stripExcludedKeys]);

  // Debounced auto-save to localStorage whenever formData changes
  useEffect(() => {
    if (!enabled || !storageKey || hydratedKeyRef.current !== storageKey) {
      return undefined;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      const sanitized = stripExcludedKeys(sanitizeDraftValue(formData));
      let serialized = '';
      try {
        serialized = JSON.stringify(sanitized) || '';
      } catch {
        return;
      }

      if (!serialized || serialized === lastSavedSnapshotRef.current) {
        return;
      }

      if (
        serialized === initialSnapshotRef.current &&
        !hasActiveDraftRef.current
      ) {
        return;
      }

      const now = Date.now();
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(
            storageKey,
            JSON.stringify({ data: sanitized, updatedAt: now })
          );
        }
        lastSavedSnapshotRef.current = serialized;
        hasActiveDraftRef.current = true;
        setLastSavedAt(now);
      } catch {
        // Ignore quota / private browsing localStorage errors
      }
    }, debounceMs);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [storageKey, enabled, debounceMs, formData, stripExcludedKeys]);

  const clearDraft = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    try {
      if (typeof window !== 'undefined' && storageKey) {
        window.localStorage.removeItem(storageKey);
      }
    } catch {
      // Ignore localStorage access errors
    }

    hasActiveDraftRef.current = false;
    lastSavedSnapshotRef.current = initialSnapshotRef.current;
    setHasRestoredDraft(false);
    setLastSavedAt(null);
  }, [storageKey]);

  return {
    hasRestoredDraft,
    lastSavedAt,
    clearDraft,
  };
}

export default useFormDraft;
