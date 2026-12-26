import React from 'react';
import { Check, Eye, EyeOff, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { DASHBOARD_WIDGET_BY_ID } from './dashboardWidgetRegistry';

export default function DashboardEditToolbar({
  widgets = [],
  onToggleVisibility,
  onResetLayout,
  onFinishEditing,
}) {
  const visibleCount = widgets.filter((w) => w.visible).length;

  return (
    <section
      aria-label="Personalizar Dashboard"
      data-dashboard-edit-toolbar="true"
      className="bg-[#141417] border border-[#27272A] rounded-2xl p-4 sm:p-5 space-y-3.5 animate-content-fade"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#FAFAFA] shrink-0">
            <SlidersHorizontal className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#FAFAFA]">
              Editar Dashboard
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Arraste os módulos para reordenar, redimensione pelo canto ou
              pelos presets (4, 6, 8, 12) e escolha o que exibir.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onResetLayout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Restaurar padrão</span>
          </button>

          <button
            type="button"
            onClick={onFinishEditing}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Concluir edição</span>
          </button>
        </div>
      </div>

      <div className="pt-3 border-t border-[#27272A] flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-medium text-[#A1A1AA] mr-1 tabular-nums">
          Módulos visíveis ({visibleCount}/{widgets.length}):
        </span>

        {widgets.map((item) => {
          const meta = DASHBOARD_WIDGET_BY_ID[item.id];
          if (!meta) return null;
          const isVisible = Boolean(item.visible);

          return (
            <button
              key={item.id}
              type="button"
              data-dashboard-edit-pill={isVisible ? 'visible' : 'hidden'}
              onClick={() => onToggleVisibility?.(item.id)}
              aria-pressed={isVisible}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                isVisible
                  ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                  : 'bg-[#09090B] border-dashed border-[#27272A] text-[#A1A1AA] hover:border-zinc-500 hover:text-[#F4F4F5]'
              }`}
            >
              {isVisible ? (
                <Eye className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <EyeOff className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{meta.shortTitle || meta.title}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
