export const DASHBOARD_LAYOUT_VERSION = 2;

export const ALLOWED_COL_SPANS = [4, 6, 8, 12];
export const ALLOWED_HEIGHTS = ['compact', 'tall'];

export const COL_SPAN_CLASS_MAP = {
  4: 'lg:col-span-4',
  6: 'lg:col-span-6',
  8: 'lg:col-span-8',
  12: 'lg:col-span-12',
};

export const DASHBOARD_WIDGET_REGISTRY = [
  {
    id: 'financial',
    title: 'Resumo Financeiro',
    shortTitle: 'Financeiro',
    defaultColSpan: 12,
    defaultHeight: 'compact',
    defaultVisible: true,
    expandable: true,
    expandedColSpan: 12,
    route: '/contabilidade',
    routeLabel: 'Contabilidade',
  },
  {
    id: 'pending',
    title: 'Pendências & Avaliações',
    shortTitle: 'Pendências',
    defaultColSpan: 6,
    defaultHeight: 'compact',
    defaultVisible: true,
    expandable: true,
    expandedColSpan: 12,
    route: '/talentos',
    routeLabel: 'Talentos',
  },
  {
    id: 'calendar',
    title: 'Agenda & Próximos Eventos',
    shortTitle: 'Agenda',
    defaultColSpan: 6,
    defaultHeight: 'compact',
    defaultVisible: true,
    expandable: true,
    expandedColSpan: 8,
    route: '/calendario',
    routeLabel: 'Calendário',
  },
  {
    id: 'envios',
    title: 'Envios & Pacotes',
    shortTitle: 'Envios',
    defaultColSpan: 6,
    defaultHeight: 'compact',
    defaultVisible: true,
    expandable: true,
    expandedColSpan: 12,
    route: '/webmail',
    routeLabel: 'Envios',
  },
  {
    id: 'projects',
    title: 'Projetos',
    shortTitle: 'Projetos',
    defaultColSpan: 6,
    defaultHeight: 'compact',
    defaultVisible: true,
    expandable: true,
    expandedColSpan: 12,
    route: '/projetos',
    routeLabel: 'Projetos',
  },
  {
    id: 'categories',
    title: 'Distribuição por Categoria',
    shortTitle: 'Categorias',
    defaultColSpan: 6,
    defaultHeight: 'compact',
    defaultVisible: true,
    expandable: true,
    expandedColSpan: 8,
    route: '/talentos',
    routeLabel: 'Talentos',
  },
  {
    id: 'birthdays',
    title: 'Aniversariantes do Mês',
    shortTitle: 'Aniversariantes',
    defaultColSpan: 6,
    defaultHeight: 'compact',
    defaultVisible: true,
    expandable: true,
    expandedColSpan: 8,
    route: '/talentos',
    routeLabel: 'Talentos',
  },
  {
    id: 'activity',
    title: 'Últimas Atualizações do Elenco',
    shortTitle: 'Atualizações',
    defaultColSpan: 12,
    defaultHeight: 'compact',
    defaultVisible: true,
    expandable: true,
    expandedColSpan: 12,
    route: '/talentos',
    routeLabel: 'Talentos',
  },
];

export const DASHBOARD_WIDGET_BY_ID = Object.fromEntries(
  DASHBOARD_WIDGET_REGISTRY.map((widget) => [widget.id, widget])
);

export function createDefaultDashboardLayout() {
  return {
    version: DASHBOARD_LAYOUT_VERSION,
    updatedAtMs: 0,
    widgets: DASHBOARD_WIDGET_REGISTRY.map((w) => ({
      id: w.id,
      visible: w.defaultVisible,
      colSpan: w.defaultColSpan,
      height: w.defaultHeight,
    })),
  };
}

export function clampColSpan(value, fallback = 6) {
  const num = Number(value);
  if (ALLOWED_COL_SPANS.includes(num)) return num;
  if (!Number.isFinite(num)) return fallback;
  let best = ALLOWED_COL_SPANS[0];
  let bestDiff = Math.abs(num - best);
  for (let i = 1; i < ALLOWED_COL_SPANS.length; i += 1) {
    const candidate = ALLOWED_COL_SPANS[i];
    const diff = Math.abs(num - candidate);
    if (diff < bestDiff) {
      best = candidate;
      bestDiff = diff;
    }
  }
  return best;
}

const LEGACY_V1_DEFAULT_SIGNATURES = [
  'financial:12:compact:true',
  'pending:8:compact:true',
  'calendar:4:compact:true',
  'envios:6:compact:true',
  'projects:6:compact:true',
  'categories:4:compact:true',
  'activity:4:compact:true',
  'birthdays:4:compact:true',
];

function isUnmodifiedLegacyV1Default(widgets) {
  if (!Array.isArray(widgets) || widgets.length !== LEGACY_V1_DEFAULT_SIGNATURES.length) {
    return false;
  }
  return widgets.every((item, idx) => {
    const sig = `${item.id}:${item.colSpan}:${item.height}:${item.visible}`;
    return sig === LEGACY_V1_DEFAULT_SIGNATURES[idx];
  });
}

export function sanitizeDashboardLayout(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.widgets)) {
    return createDefaultDashboardLayout();
  }

  const seen = new Set();
  const sanitizedWidgets = [];

  raw.widgets.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const id = String(item.id || '').trim();
    const meta = DASHBOARD_WIDGET_BY_ID[id];
    if (!meta || seen.has(id)) return;
    seen.add(id);

    const colSpan = clampColSpan(item.colSpan, meta.defaultColSpan);
    const height = ALLOWED_HEIGHTS.includes(item.height)
      ? item.height
      : meta.defaultHeight;
    const visible =
      typeof item.visible === 'boolean' ? item.visible : meta.defaultVisible;

    sanitizedWidgets.push({
      id,
      visible,
      colSpan,
      height,
    });
  });

  DASHBOARD_WIDGET_REGISTRY.forEach((meta) => {
    if (!seen.has(meta.id)) {
      sanitizedWidgets.push({
        id: meta.id,
        visible: meta.defaultVisible,
        colSpan: meta.defaultColSpan,
        height: meta.defaultHeight,
      });
    }
  });

  const updatedAtMs =
    typeof raw.updatedAtMs === 'number' && Number.isFinite(raw.updatedAtMs)
      ? raw.updatedAtMs
      : 0;

  if (
    Number(raw.version || 1) < DASHBOARD_LAYOUT_VERSION &&
    isUnmodifiedLegacyV1Default(sanitizedWidgets)
  ) {
    return {
      ...createDefaultDashboardLayout(),
      updatedAtMs,
    };
  }

  return {
    version: DASHBOARD_LAYOUT_VERSION,
    updatedAtMs,
    widgets: sanitizedWidgets,
  };
}

export function reorderDashboardWidgets(widgets, sourceId, targetId) {
  if (!Array.isArray(widgets) || !sourceId || !targetId || sourceId === targetId) {
    return widgets;
  }
  const sourceIndex = widgets.findIndex((w) => w.id === sourceId);
  const targetIndex = widgets.findIndex((w) => w.id === targetId);
  if (sourceIndex === -1 || targetIndex === -1) return widgets;

  const next = [...widgets];
  const [moved] = next.splice(sourceIndex, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

export function moveDashboardWidgetByOffset(widgets, widgetId, delta) {
  if (!Array.isArray(widgets) || !widgetId || !delta) return widgets;
  const visible = widgets.filter((w) => w.visible);
  const visibleIndex = visible.findIndex((w) => w.id === widgetId);
  if (visibleIndex === -1) return widgets;

  const targetVisibleIndex = visibleIndex + delta;
  if (targetVisibleIndex < 0 || targetVisibleIndex >= visible.length) {
    return widgets;
  }

  const targetId = visible[targetVisibleIndex].id;
  return reorderDashboardWidgets(widgets, widgetId, targetId);
}

export function snapWidthDeltaToColSpan(startColSpan, deltaPx, gridWidthPx) {
  const safeGridWidth = Math.max(320, Number(gridWidthPx) || 1200);
  const colWidth = safeGridWidth / 12;
  const rawCols = (Number(startColSpan) || 6) + (Number(deltaPx) || 0) / colWidth;
  return clampColSpan(rawCols, startColSpan);
}
