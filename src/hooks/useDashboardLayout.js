import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clampColSpan,
  createDefaultDashboardLayout,
  DASHBOARD_WIDGET_BY_ID,
  moveDashboardWidgetByOffset,
  reorderDashboardWidgets,
  sanitizeDashboardLayout,
  ALLOWED_HEIGHTS,
} from '../components/dashboard/dashboardWidgetRegistry';
import {
  normalizeWorkspaceLayoutKey,
  readFirestoreDashboardLayout,
  readLocalDashboardLayout,
  saveFirestoreDashboardLayout,
  writeLocalDashboardLayout,
} from '../services/dashboardLayoutService';

export function useDashboardLayout({
  user = null,
  userProfile = null,
  updateLocalUserProfile = null,
  workspaceName = 'Évora Models',
} = {}) {
  const uid = user?.uid || null;
  const workspaceKey = useMemo(
    () => normalizeWorkspaceLayoutKey(workspaceName),
    [workspaceName]
  );

  const [layout, setLayout] = useState(() => {
    const local = readLocalDashboardLayout(uid, workspaceName);
    return local || createDefaultDashboardLayout();
  });

  const [isEditMode, setIsEditModeState] = useState(false);
  const [expandedIds, setExpandedIds] = useState(() => new Set());

  const saveTimerRef = useRef(null);
  const latestLayoutRef = useRef(layout);
  latestLayoutRef.current = layout;

  const userProfileRef = useRef(userProfile);
  userProfileRef.current = userProfile;

  const updateLocalProfileRef = useRef(updateLocalUserProfile);
  updateLocalProfileRef.current = updateLocalUserProfile;

  useEffect(() => {
    let cancelled = false;
    const local = readLocalDashboardLayout(uid, workspaceName);
    if (local) {
      setLayout(local);
    } else {
      setLayout(createDefaultDashboardLayout());
    }

    if (!uid) {
      return () => {
        cancelled = true;
      };
    }

    readFirestoreDashboardLayout(uid, workspaceName, userProfileRef.current).then(
      (remote) => {
        if (cancelled || !remote) return;
        const localMs = local?.updatedAtMs || 0;
        const remoteMs = remote.updatedAtMs || 0;
        if (!local || remoteMs > localMs) {
          setLayout(remote);
          writeLocalDashboardLayout(uid, workspaceName, remote);
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [uid, workspaceName]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, []);

  const persistLayout = useCallback(
    (nextLayout, { immediateRemote = false } = {}) => {
      const sanitized = sanitizeDashboardLayout({
        ...nextLayout,
        updatedAtMs: Date.now(),
      });

      setLayout(sanitized);
      latestLayoutRef.current = sanitized;
      writeLocalDashboardLayout(uid, workspaceName, sanitized);

      if (typeof updateLocalProfileRef.current === 'function') {
        const currentLayouts = userProfileRef.current?.dashboardLayouts || {};
        updateLocalProfileRef.current({
          dashboardLayouts: {
            ...currentLayouts,
            [workspaceKey]: sanitized,
          },
        });
      }

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      if (!uid) return sanitized;

      if (immediateRemote) {
        saveFirestoreDashboardLayout(uid, workspaceName, sanitized);
      } else {
        saveTimerRef.current = setTimeout(() => {
          saveTimerRef.current = null;
          saveFirestoreDashboardLayout(uid, workspaceName, latestLayoutRef.current);
        }, 500);
      }

      return sanitized;
    },
    [uid, workspaceName, workspaceKey]
  );

  const setIsEditMode = useCallback((nextValue) => {
    setIsEditModeState((prev) => {
      const resolved =
        typeof nextValue === 'function' ? Boolean(nextValue(prev)) : Boolean(nextValue);
      if (resolved) {
        setExpandedIds(new Set());
      }
      return resolved;
    });
  }, []);

  const isWidgetExpanded = useCallback(
    (id) => expandedIds.has(id),
    [expandedIds]
  );

  const setWidgetExpanded = useCallback((id, expanded) => {
    if (!DASHBOARD_WIDGET_BY_ID[id]) return;
    const shouldExpand = Boolean(expanded);
    setExpandedIds((prev) => {
      const hasId = prev.has(id);
      if (shouldExpand === hasId) return prev;
      const next = new Set(prev);
      if (shouldExpand) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }, []);

  const clearExpandedWidgets = useCallback(() => {
    setExpandedIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, []);

  const toggleExpandWidget = useCallback((id) => {
    if (!DASHBOARD_WIDGET_BY_ID[id]) return;
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const toggleWidgetVisibility = useCallback(
    (id) => {
      if (!DASHBOARD_WIDGET_BY_ID[id]) return;
      const nextWidgets = latestLayoutRef.current.widgets.map((w) =>
        w.id === id ? { ...w, visible: !w.visible } : w
      );
      persistLayout({ ...latestLayoutRef.current, widgets: nextWidgets });
    },
    [persistLayout]
  );

  const setWidgetColSpan = useCallback(
    (id, colSpan) => {
      const meta = DASHBOARD_WIDGET_BY_ID[id];
      if (!meta) return;
      const clamped = clampColSpan(colSpan, meta.defaultColSpan);
      const nextWidgets = latestLayoutRef.current.widgets.map((w) =>
        w.id === id ? { ...w, colSpan: clamped } : w
      );
      persistLayout({ ...latestLayoutRef.current, widgets: nextWidgets });
    },
    [persistLayout]
  );

  const setWidgetHeight = useCallback(
    (id, height) => {
      const meta = DASHBOARD_WIDGET_BY_ID[id];
      if (!meta) return;
      const validHeight = ALLOWED_HEIGHTS.includes(height)
        ? height
        : meta.defaultHeight;
      const nextWidgets = latestLayoutRef.current.widgets.map((w) =>
        w.id === id ? { ...w, height: validHeight } : w
      );
      persistLayout({ ...latestLayoutRef.current, widgets: nextWidgets });
    },
    [persistLayout]
  );

  const updateWidgetSize = useCallback(
    (id, patch = {}) => {
      const meta = DASHBOARD_WIDGET_BY_ID[id];
      if (!meta) return;
      const nextWidgets = latestLayoutRef.current.widgets.map((w) => {
        if (w.id !== id) return w;
        const nextCol =
          patch.colSpan !== undefined
            ? clampColSpan(patch.colSpan, w.colSpan)
            : w.colSpan;
        const nextHeight =
          patch.height !== undefined && ALLOWED_HEIGHTS.includes(patch.height)
            ? patch.height
            : w.height;
        return {
          ...w,
          colSpan: nextCol,
          height: nextHeight,
        };
      });
      persistLayout({ ...latestLayoutRef.current, widgets: nextWidgets });
    },
    [persistLayout]
  );

  const reorderWidgets = useCallback(
    (sourceId, targetId) => {
      const nextWidgets = reorderDashboardWidgets(
        latestLayoutRef.current.widgets,
        sourceId,
        targetId
      );
      if (nextWidgets === latestLayoutRef.current.widgets) return;
      persistLayout({ ...latestLayoutRef.current, widgets: nextWidgets });
    },
    [persistLayout]
  );

  const moveWidget = useCallback(
    (id, delta) => {
      const nextWidgets = moveDashboardWidgetByOffset(
        latestLayoutRef.current.widgets,
        id,
        delta
      );
      if (nextWidgets === latestLayoutRef.current.widgets) return;
      persistLayout({ ...latestLayoutRef.current, widgets: nextWidgets });
    },
    [persistLayout]
  );

  const resetLayout = useCallback(() => {
    const defaults = createDefaultDashboardLayout();
    setExpandedIds(new Set());
    persistLayout(defaults, { immediateRemote: true });
  }, [persistLayout]);

  const finishEditing = useCallback(() => {
    setIsEditModeState(false);
    setExpandedIds(new Set());
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (uid) {
      saveFirestoreDashboardLayout(uid, workspaceName, latestLayoutRef.current);
    }
  }, [uid, workspaceName]);

  const visibleWidgets = useMemo(
    () => layout.widgets.filter((w) => w.visible),
    [layout.widgets]
  );

  return {
    layout,
    visibleWidgets,
    isEditMode,
    setIsEditMode,
    expandedIds,
    isWidgetExpanded,
    setWidgetExpanded,
    clearExpandedWidgets,
    toggleExpandWidget,
    toggleWidgetVisibility,
    setWidgetColSpan,
    setWidgetHeight,
    updateWidgetSize,
    reorderWidgets,
    moveWidget,
    resetLayout,
    finishEditing,
  };
}
