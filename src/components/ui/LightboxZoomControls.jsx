import React from 'react';
import { Minus, Plus } from 'lucide-react';

const DEFAULT_LABELS = {
  zoomOut: 'Diminuir zoom',
  resetZoom: 'Resetar zoom (100%)',
  zoomIn: 'Aumentar zoom',
};

export default function LightboxZoomControls({
  scale = 1,
  zoomPercent = 100,
  minScale = 1,
  maxScale = 4,
  onZoomOut,
  onResetZoom,
  onZoomIn,
  labels = DEFAULT_LABELS,
}) {
  const mergedLabels = { ...DEFAULT_LABELS, ...labels };
  const isAtMin = scale <= minScale + 0.01;
  const isAtMax = scale >= maxScale - 0.01;

  return (
    <div
      role="group"
      aria-label="Controles de zoom"
      className="inline-flex items-center rounded-lg bg-[#141417] border border-[#27272A] p-0.5 text-xs theme-dark-preserve"
    >
      <button
        type="button"
        disabled={isAtMin}
        onClick={onZoomOut}
        aria-label={mergedLabels.zoomOut}
        title={mergedLabels.zoomOut}
        className="p-1.5 rounded-md text-[#F4F4F5] hover:bg-[#27272A] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        disabled={isAtMin}
        onClick={onResetZoom}
        aria-label={mergedLabels.resetZoom}
        title={mergedLabels.resetZoom}
        className={`px-2 py-1 rounded-md min-w-[46px] text-center text-[11px] font-medium tabular-nums transition-colors ${
          isAtMin
            ? 'text-[#A1A1AA] cursor-default'
            : 'text-[#FAFAFA] bg-[#27272A]/70 hover:bg-[#27272A] cursor-pointer'
        }`}
      >
        {zoomPercent}%
      </button>

      <button
        type="button"
        disabled={isAtMax}
        onClick={onZoomIn}
        aria-label={mergedLabels.zoomIn}
        title={mergedLabels.zoomIn}
        className="p-1.5 rounded-md text-[#F4F4F5] hover:bg-[#27272A] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
