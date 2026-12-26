import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  EyeOff,
  GripVertical,
  MoveDiagonal2,
} from 'lucide-react';
import {
  ALLOWED_COL_SPANS,
  COL_SPAN_CLASS_MAP,
  snapWidthDeltaToColSpan,
} from './dashboardWidgetRegistry';
import { getPrefersReducedMotion } from '../../hooks/useFinancialAnimations';

const HOVER_INTENT_DELAY_MS = 200;
const HOVER_LEAVE_DELAY_MS = 120;

export default function DashboardWidgetShell({
  widgetConfig,
  meta,
  orderIndex,
  totalVisible,
  isEditMode = false,
  isExpanded = false,
  isDragged = false,
  isDropTarget = false,
  isSaveConfirmed = false,
  gridRef,
  onNavigate,
  onSetExpanded,
  onToggleExpand,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onResizeCommit,
  onSetColSpan,
  onSetHeight,
  onMoveOffset,
  onHideWidget,
  children,
}) {
  const [isResizing, setIsResizing] = useState(false);
  const [livePreview, setLivePreview] = useState(null);

  const articleRef = useRef(null);
  const prevRectRef = useRef(null);
  const resizeStateRef = useRef(null);
  const livePreviewRef = useRef(null);
  const hoverEnterTimerRef = useRef(null);
  const hoverLeaveTimerRef = useRef(null);
  livePreviewRef.current = livePreview;

  const clearHoverTimers = useCallback(() => {
    if (hoverEnterTimerRef.current) {
      clearTimeout(hoverEnterTimerRef.current);
      hoverEnterTimerRef.current = null;
    }
    if (hoverLeaveTimerRef.current) {
      clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (isEditMode || isResizing) {
      clearHoverTimers();
    }
  }, [isEditMode, isResizing, clearHoverTimers]);

  useEffect(() => {
    return () => {
      clearHoverTimers();
    };
  }, [clearHoverTimers]);

  const activeColSpan =
    isResizing && livePreview ? livePreview.colSpan : widgetConfig.colSpan;

  const activeHeight =
    isResizing && livePreview ? livePreview.height : widgetConfig.height;

  const colSpanClass =
    COL_SPAN_CLASS_MAP[activeColSpan] || COL_SPAN_CLASS_MAP[6];
  const rowSpanClass =
    !isExpanded && activeHeight === 'tall' && activeColSpan <= 8
      ? 'lg:row-span-2'
      : '';

  useLayoutEffect(() => {
    const el = articleRef.current;
    if (!el || typeof el.getBoundingClientRect !== 'function') return;

    const nextRect = el.getBoundingClientRect();
    const prevRect = prevRectRef.current;
    prevRectRef.current = nextRect;

    if (!prevRect || isResizing || getPrefersReducedMotion()) {
      return;
    }

    const dx = prevRect.left - nextRect.left;
    const dy = prevRect.top - nextRect.top;
    const hasSignificantMove =
      Math.abs(dx) > 2 ||
      Math.abs(dy) > 2 ||
      Math.abs(prevRect.width - nextRect.width) > 4 ||
      Math.abs(prevRect.height - nextRect.height) > 4;

    if (!hasSignificantMove) return;

    el.style.transition = 'none';
    el.style.transformOrigin = 'top left';
    el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(0.985)`;

    let rafId = null;
    const handleTransitionEnd = (ev) => {
      if (ev.target !== el) return;
      el.style.transition = '';
      el.style.transform = '';
      el.style.transformOrigin = '';
      el.removeEventListener('transitionend', handleTransitionEnd);
    };

    el.addEventListener('transitionend', handleTransitionEnd);

    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(() => {
        el.style.transition = 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.transform = 'translate3d(0, 0, 0) scale(1)';
      });
    } else {
      el.style.transition = '';
      el.style.transform = '';
      el.style.transformOrigin = '';
      el.removeEventListener('transitionend', handleTransitionEnd);
    }

    return () => {
      if (rafId !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafId);
      }
      el.removeEventListener('transitionend', handleTransitionEnd);
    };
  }, [activeColSpan, activeHeight, isExpanded, orderIndex, isResizing]);

  const handleDragStart = (e) => {
    if (!isEditMode || isResizing) {
      e.preventDefault();
      return;
    }
    const targetEl = e.target;
    if (
      targetEl &&
      typeof targetEl.closest === 'function' &&
      targetEl.closest('[data-no-drag="true"]')
    ) {
      e.preventDefault();
      return;
    }
    try {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', widgetConfig.id);
    } catch {
      // ignore
    }
    onDragStart?.(widgetConfig.id);
  };

  const handleDragOver = (e) => {
    if (!isEditMode) return;
    e.preventDefault();
    try {
      e.dataTransfer.dropEffect = 'move';
    } catch {
      // ignore
    }
    onDragOver?.(widgetConfig.id);
  };

  const handleDrop = (e) => {
    if (!isEditMode) return;
    e.preventDefault();
    let sourceId = '';
    try {
      sourceId = e.dataTransfer.getData('text/plain') || '';
    } catch {
      sourceId = '';
    }
    onDrop?.(sourceId, widgetConfig.id);
  };

  const handleResizePointerDown = (e) => {
    if (!isEditMode) return;
    e.preventDefault();
    e.stopPropagation();

    const gridWidth =
      gridRef?.current?.getBoundingClientRect?.().width || 1200;

    resizeStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startColSpan: widgetConfig.colSpan,
      startHeight: widgetConfig.height,
      gridWidth,
    };

    const initial = {
      colSpan: widgetConfig.colSpan,
      height: widgetConfig.height,
    };
    setLivePreview(initial);
    setIsResizing(true);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleResizePointerMove = (e) => {
    const state = resizeStateRef.current;
    if (!state) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const nextColSpan = snapWidthDeltaToColSpan(
      state.startColSpan,
      dx,
      state.gridWidth
    );
    const nextHeight =
      dy > 56 ? 'tall' : dy < -56 ? 'compact' : state.startHeight;

    setLivePreview({ colSpan: nextColSpan, height: nextHeight });
  };

  const finishResize = (e) => {
    const state = resizeStateRef.current;
    if (!state) return;
    resizeStateRef.current = null;
    try {
      if (e?.currentTarget?.hasPointerCapture?.(state.pointerId)) {
        e.currentTarget.releasePointerCapture(state.pointerId);
      }
    } catch {
      // ignore
    }
    const committed = livePreviewRef.current;
    setIsResizing(false);
    setLivePreview(null);
    if (committed) {
      onResizeCommit?.(widgetConfig.id, committed);
    }
  };

  const handlePointerEnter = (e) => {
    if (isEditMode || isResizing || !meta?.expandable) return;
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
      return;
    }
    if (hoverLeaveTimerRef.current) {
      clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
    if (hoverEnterTimerRef.current) {
      clearTimeout(hoverEnterTimerRef.current);
    }
    hoverEnterTimerRef.current = setTimeout(() => {
      hoverEnterTimerRef.current = null;
      onSetExpanded?.(widgetConfig.id, true);
    }, HOVER_INTENT_DELAY_MS);
  };

  const handlePointerLeave = (e) => {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
      return;
    }
    if (hoverEnterTimerRef.current) {
      clearTimeout(hoverEnterTimerRef.current);
      hoverEnterTimerRef.current = null;
    }
    if (!isExpanded) return;
    if (hoverLeaveTimerRef.current) {
      clearTimeout(hoverLeaveTimerRef.current);
    }
    hoverLeaveTimerRef.current = setTimeout(() => {
      hoverLeaveTimerRef.current = null;
      onSetExpanded?.(widgetConfig.id, false);
    }, HOVER_LEAVE_DELAY_MS);
  };

  const handleFocus = (e) => {
    if (isEditMode || isResizing || !meta?.expandable) return;
    if (typeof e.target?.matches === 'function' && e.target.matches(':focus-visible')) {
      if (hoverLeaveTimerRef.current) {
        clearTimeout(hoverLeaveTimerRef.current);
        hoverLeaveTimerRef.current = null;
      }
      onSetExpanded?.(widgetConfig.id, true);
    }
  };

  const handleBlur = (e) => {
    if (isEditMode || isResizing) return;
    if (e.currentTarget && !e.currentTarget.contains(e.relatedTarget)) {
      clearHoverTimers();
      onSetExpanded?.(widgetConfig.id, false);
    }
  };

  const handleCardClick = (e) => {
    if (isEditMode || isResizing || !meta?.route) return;
    const selectedText =
      typeof window !== 'undefined' && typeof window.getSelection === 'function'
        ? window.getSelection()?.toString?.().trim()
        : '';
    if (selectedText) return;
    const targetEl = e.target;
    if (
      targetEl &&
      typeof targetEl.closest === 'function' &&
      targetEl.closest(
        'button, a, input, select, textarea, [role="button"], [data-no-card-nav="true"]'
      )
    ) {
      return;
    }
    onNavigate?.(meta.route);
  };

  const widgetCardState = isEditMode
    ? 'editing'
    : isExpanded
    ? 'expanded'
    : 'idle';

  const density = isExpanded ? 'expanded' : widgetConfig.height;

  return (
    <article
      ref={articleRef}
      data-dashboard-widget-id={widgetConfig.id}
      data-dashboard-widget-card={widgetCardState}
      data-dashboard-drop-target={isDropTarget ? 'active' : 'idle'}
      data-dashboard-save-pulse={isSaveConfirmed ? 'active' : 'idle'}
      draggable={isEditMode && !isResizing}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onClick={handleCardClick}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragLeave={() => onDragLeave?.(widgetConfig.id)}
      onDrop={handleDrop}
      onDragEnd={() => onDragEnd?.()}
      className={`dashboard-widget-shell relative min-w-0 h-full flex flex-col col-span-1 ${colSpanClass} ${rowSpanClass} rounded-2xl transition-shadow duration-200 ${
        !isEditMode && meta?.route ? 'cursor-pointer' : ''
      } ${
        isDragged ? 'opacity-50 scale-[0.99]' : 'opacity-100'
      } ${
        isDropTarget
          ? 'ring-2 ring-[#FAFAFA] ring-offset-2 ring-offset-[#09090B]'
          : isExpanded && !isEditMode
          ? 'ring-1 ring-zinc-500/50 shadow-2xl'
          : isEditMode
          ? 'ring-1 ring-dashed ring-zinc-600/80'
          : ''
      }`}
    >
      {isEditMode && (
        <div
          data-dashboard-edit-chrome="true"
          className="mb-1.5 px-3 py-2 rounded-xl bg-[#141417] border border-[#27272A] flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0 cursor-grab active:cursor-grabbing">
            <GripVertical className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
            <span className="text-xs font-semibold text-[#FAFAFA] truncate">
              {meta?.shortTitle || meta?.title || widgetConfig.id}
            </span>
          </div>

          <div
            data-no-drag="true"
            className="flex flex-wrap items-center gap-1.5 shrink-0"
          >
            <div className="inline-flex items-center rounded-lg border border-[#27272A] bg-[#09090B] p-0.5">
              <button
                type="button"
                disabled={orderIndex <= 0}
                onClick={() => onMoveOffset?.(widgetConfig.id, -1)}
                aria-label="Mover módulo para trás"
                className="p-1 rounded-md text-[#A1A1AA] hover:text-[#FAFAFA] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={orderIndex >= totalVisible - 1}
                onClick={() => onMoveOffset?.(widgetConfig.id, 1)}
                aria-label="Mover módulo para frente"
                className="p-1 rounded-md text-[#A1A1AA] hover:text-[#FAFAFA] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="hidden lg:inline-flex items-center rounded-lg border border-[#27272A] bg-[#09090B] p-0.5 gap-0.5">
              {ALLOWED_COL_SPANS.map((span) => {
                const isSelected = activeColSpan === span;
                return (
                  <button
                    key={span}
                    type="button"
                    data-dashboard-size-btn={isSelected ? 'active' : 'inactive'}
                    onClick={() => onSetColSpan?.(widgetConfig.id, span)}
                    aria-label={`Largura ${span} de 12 colunas`}
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#FAFAFA] text-[#09090B]'
                        : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                    }`}
                  >
                    {span}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center rounded-lg border border-[#27272A] bg-[#09090B] p-0.5 gap-0.5">
              <button
                type="button"
                data-dashboard-size-btn={
                  activeHeight === 'compact' ? 'active' : 'inactive'
                }
                onClick={() => onSetHeight?.(widgetConfig.id, 'compact')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
                  activeHeight === 'compact'
                    ? 'bg-[#FAFAFA] text-[#09090B]'
                    : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                Compacto
              </button>
              <button
                type="button"
                data-dashboard-size-btn={
                  activeHeight === 'tall' ? 'active' : 'inactive'
                }
                onClick={() => onSetHeight?.(widgetConfig.id, 'tall')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
                  activeHeight === 'tall'
                    ? 'bg-[#FAFAFA] text-[#09090B]'
                    : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                Alto
              </button>
            </div>

            <button
              type="button"
              onClick={() => onHideWidget?.(widgetConfig.id)}
              aria-label="Ocultar módulo"
              title="Ocultar módulo"
              className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div
        className={`min-w-0 flex-1 flex flex-col ${
          isEditMode ? 'pointer-events-none select-none' : ''
        }`}
      >
        {typeof children === 'function'
          ? children({
              colSpan: activeColSpan,
              density,
              isExpanded: isExpanded && !isEditMode,
              isEditMode,
              onToggleExpand: () => onToggleExpand?.(widgetConfig.id),
            })
          : children}
      </div>

      {isEditMode && (
        <>
          {isResizing && livePreview && (
            <div
              data-dashboard-resize-badge="true"
              className="pointer-events-none absolute bottom-10 right-3 z-30 px-2.5 py-1 rounded-lg bg-[#FAFAFA] text-[#09090B] text-[11px] font-semibold tabular-nums shadow-xl"
            >
              {livePreview.colSpan}/12 col •{' '}
              {livePreview.height === 'tall' ? 'Alto' : 'Compacto'}
            </div>
          )}

          <button
            type="button"
            data-dashboard-resize-handle="true"
            data-no-drag="true"
            aria-label="Arrastar para redimensionar módulo"
            title="Arraste para redimensionar largura e altura"
            onPointerDown={handleResizePointerDown}
            onPointerMove={handleResizePointerMove}
            onPointerUp={finishResize}
            onPointerCancel={finishResize}
            className="hidden lg:flex items-center justify-center w-7 h-7 rounded-tl-xl rounded-br-2xl bg-[#09090B] border-t border-l border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-zinc-400 absolute bottom-0 right-0 z-20 cursor-nwse-resize touch-none transition-colors"
          >
            <MoveDiagonal2 className="w-3.5 h-3.5" />
          </button>
        </>
      )}
    </article>
  );
}
