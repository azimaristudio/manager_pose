import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RotateCw,
  FlipHorizontal2,
  FlipVertical2,
  RefreshCw,
  Upload,
  Check,
  CheckCircle2,
  Eye,
  X,
  Plus,
  Users,
  Loader2,
  Trash2,
  Image as ImageIcon,
  Share2,
  Download,
  FileDown,
  Copy,
  Mail,
  MessageCircle,
  FileJson,
  UploadCloud,
  ExternalLink,
  Layers,
  LayoutGrid,
} from 'lucide-react';
import CompoMakeModal from './CompoMakeModal';
import CompoMakeGalleryPickerModal, {
  buildTalentCompoGallery,
} from './CompoMakeGalleryPickerModal';
import SmartImage from './ui/SmartImage';
import { uploadMediaToR2 } from '../services/storageService';
import { updateTalent } from '../services/talentsService';
import { logActivity } from '../services/auditLogService';
import {
  COMPOSITE_LAYOUTS,
  buildSlotsForLayout,
  getSlotDisplayBadge,
  getSlotDisplayCaption,
  resolveCompositeLayout,
} from '../constants/compositeLayouts';
import {
  DEFAULT_CARD_LANGUAGE,
  DEFAULT_SELECTED_SPEC_IDS,
  DEFAULT_UNIT_CONFIG,
  UNIT_PRESETS,
  buildCompositeSpecs,
  normalizeSavedSpecIds,
} from '../utils/compositeMeasurements';
import {
  AGENCY_CONTACT,
  EDITOR_FRAME_WIDTH,
  buildBackMeasurementColumns,
  renderCompositeToCanvas,
  canvasToFile,
  downloadCompositeSpreadPng,
  downloadCompositeSpreadJpg,
  downloadCompositeFrontAndBackPngs,
  downloadCompositePdf,
  exportLayoutPresetJson,
  sanitizeFileName,
} from '../utils/compositeExporter';
import { stripEmojis } from '../utils/fichaValidation';
import {
  buildDefaultCompositeName,
  normalizeCompositeName,
  resolveCompositeName,
} from '../utils/compositeNaming';
import { useTalentSettings } from '../context/TalentSettingsContext';

function getTalentDisplayName(talent) {
  const raw =
    talent?.stageName || talent?.fullName || talent?.name || 'Novo Composite';
  return String(raw)
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function getEditorFrameSizeClass(slot) {
  if (!slot?.aspectClass) return 'w-[280px] max-w-full aspect-[3/4]';
  if (slot.aspectClass.includes('16/9')) {
    return 'w-full max-w-[360px] aspect-[16/9]';
  }
  if (slot.aspectClass.includes('9/16')) {
    return 'w-[215px] max-w-full aspect-[9/16]';
  }
  if (slot.aspectClass.includes('4/5')) {
    return 'w-[280px] max-w-full aspect-[4/5]';
  }
  return 'w-[280px] max-w-full aspect-[3/4]';
}

function CompositeSlotImage({ slot, fixedRatio = null, className = '' }) {
  const boxRef = useRef(null);
  const [ratio, setRatio] = useState(fixedRatio || 1);

  useEffect(() => {
    if (fixedRatio !== null) {
      setRatio(fixedRatio);
      return undefined;
    }
    const el = boxRef.current;
    if (!el) return undefined;

    const baseWidth = slot?.editorWidth || EDITOR_FRAME_WIDTH;
    const updateRatio = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setRatio(width / baseWidth);
      }
    };

    updateRatio();
    const observer = new ResizeObserver(updateRatio);
    observer.observe(el);
    return () => observer.disconnect();
  }, [fixedRatio, slot?.editorWidth]);

  if (!slot?.imageUrl) return null;

  const tx = (slot.offsetX || 0) * ratio;
  const ty = (slot.offsetY || 0) * ratio;
  const sx = (slot.zoom || 1) * (slot.flipX ? -1 : 1);
  const sy = (slot.zoom || 1) * (slot.flipY ? -1 : 1);
  const rot = slot.rotation || 0;

  return (
    <div ref={boxRef} className={`w-full h-full overflow-hidden ${className}`}>
      <img
        src={slot.imageUrl}
        alt={slot.label || 'Composite slot'}
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        className="w-full h-full object-cover object-center select-none pointer-events-none will-change-transform"
        style={{
          transform: `translate(${tx}px, ${ty}px) scale(${sx}, ${sy}) rotate(${rot}deg)`,
          transformOrigin: 'center center',
        }}
      />
    </div>
  );
}

function CardBrandLogo({ size = 'mini' }) {
  return (
    <div className="flex items-center justify-center shrink-0 overflow-hidden">
      <img
        src="/evora_models.svg"
        alt="Évora Models"
        draggable={false}
        className={
          size === 'modal'
            ? 'w-[42%] max-w-[196px] aspect-[2/1] object-contain mx-auto -my-2.5 sm:-my-3 select-none'
            : 'w-[52%] min-w-[82px] max-w-[132px] aspect-[2/1] object-contain mx-auto -my-1.5 select-none'
        }
      />
    </div>
  );
}

function InteractiveSlotBox({
  slot,
  slotIdx,
  activeSlotIndex,
  onSelect,
  onClear,
  className = '',
  compact = false,
  footerCaption = '',
  language = 'en',
}) {
  const isActive = activeSlotIndex === slotIdx;
  const hasImg = Boolean(slot?.imageUrl);
  const badgeText = getSlotDisplayBadge(slot, language);

  return (
    <div className={`flex flex-col ${className}`}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(slotIdx)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(slotIdx);
          }
        }}
        className={`group relative w-full h-full flex-1 rounded-md overflow-hidden flex items-center justify-center cursor-pointer transition-all ${
          isActive
            ? 'ring-2 ring-[#09090B] border border-[#09090B]'
            : hasImg
            ? 'border border-zinc-200 hover:border-zinc-400'
            : 'border border-dashed border-zinc-300 hover:border-zinc-500 bg-zinc-100'
        }`}
      >
        {hasImg ? (
          <>
            <CompositeSlotImage slot={slot} />
            <button
              type="button"
              onClick={(e) => onClear(slotIdx, e)}
              title={`Remover ${slot.label}`}
              aria-label={`Remover ${slot.label}`}
              className="photo-overlay-badge absolute top-1 right-1 w-4 h-4 rounded-full bg-black/75 hover:bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center p-1 text-center gap-0.5">
            <Plus className="w-3 h-3 text-zinc-500" />
            <span
              className={`${
                compact ? 'text-[7.5px]' : 'text-[8.5px]'
              } font-medium text-zinc-500 uppercase tracking-wider leading-tight`}
            >
              {badgeText}
            </span>
          </div>
        )}

        <span className="photo-overlay-badge absolute bottom-1 left-1 px-1 py-0.5 rounded bg-black/75 text-[7px] font-medium text-white uppercase tracking-wider pointer-events-none">
          {badgeText}
        </span>
      </div>

      {footerCaption && (
        <p className="text-[7px] font-semibold tracking-[0.14em] text-zinc-600 uppercase text-center pt-0.5 leading-none">
          {footerCaption}
        </p>
      )}
    </div>
  );
}

export default function CompoMakeEditor({ talents = [] }) {
  const location = useLocation();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const jsonInputRef = useRef(null);
  const canvasFrameRef = useRef(null);
  const createdObjectUrlsRef = useRef([]);
  const hydratedTalentKeyRef = useRef(null);
  const lastMetricShoeUnitRef = useRef('BR');

  const [switchedContext, setSwitchedContext] = useState(null);
  const [isSwitchModalOpen, setIsSwitchModalOpen] = useState(false);
  const [isGalleryPickerOpen, setIsGalleryPickerOpen] = useState(false);

  const activeTalent = useMemo(() => {
    const requested = switchedContext?.talent || location.state?.talent || null;
    if (requested?.id) {
      const liveMatch = talents.find((t) => t.id === requested.id);
      if (liveMatch) return liveMatch;
      return requested;
    }
    if (requested) {
      const reqName = String(
        requested.stageName || requested.name || requested.fullName || ''
      )
        .trim()
        .toLowerCase();
      if (reqName) {
        const nameMatch = talents.find(
          (t) =>
            String(t.stageName || t.fullName || '')
              .trim()
              .toLowerCase() === reqName
        );
        if (nameMatch) return nameMatch;
      }
      return requested;
    }
    return null;
  }, [switchedContext, location.state, talents]);

  const savedTalentComposite =
    activeTalent?.compositeData || activeTalent?.lastComposite || null;

  const initialLayoutObj = resolveCompositeLayout(
    switchedContext?.layoutId ||
      switchedContext?.designTemplate ||
      location.state?.layoutId ||
      location.state?.designTemplate ||
      savedTalentComposite?.layoutId ||
      savedTalentComposite?.designTemplate ||
      COMPOSITE_LAYOUTS[0].id
  );

  const [layoutId, setLayoutId] = useState(initialLayoutObj.id);
  const activeLayout = useMemo(
    () => resolveCompositeLayout(layoutId),
    [layoutId]
  );

  const talentDisplayName = getTalentDisplayName(activeTalent);
  const talentAgencyLabel = `${activeTalent?.officeName || 'ÉVORA'} ${
    activeTalent?.officeSubtitle || 'MODELS'
  }`.trim();
  const talentGallery = useMemo(
    () => buildTalentCompoGallery(activeTalent),
    [activeTalent]
  );
  const photoPool = talentGallery.urls;

  const [slots, setSlots] = useState(() =>
    buildSlotsForLayout(initialLayoutObj)
  );
  const [activeSlotIndex, setActiveSlotIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStateRef = useRef(null);

  const { compoConfig } = useTalentSettings();
  const configuredDefaultSpecIds = useMemo(() => {
    const sets = Array.isArray(compoConfig?.sets) ? compoConfig.sets : [];
    const defaultSet =
      sets.find((s) => s.isDefault) ||
      sets.find((s) => s.id === compoConfig?.activeSetId) ||
      sets[0];
    return Array.isArray(defaultSet?.selectedSpecIds) &&
      defaultSet.selectedSpecIds.length > 0
      ? defaultSet.selectedSpecIds
      : DEFAULT_SELECTED_SPEC_IDS;
  }, [compoConfig]);

  const [cardLanguage, setCardLanguage] = useState(DEFAULT_CARD_LANGUAGE);
  const [unitConfig, setUnitConfig] = useState(DEFAULT_UNIT_CONFIG);
  const [selectedSpecIds, setSelectedSpecIds] = useState(
    configuredDefaultSpecIds
  );
  const [showAgencyContact, setShowAgencyContact] = useState(true);
  const [showDigitalCaptions, setShowDigitalCaptions] = useState(true);
  const [compositeName, setCompositeName] = useState('');

  const [toast, setToast] = useState(null);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [exportBusyKey, setExportBusyKey] = useState('');
  const [savedCompositeUrl, setSavedCompositeUrl] = useState('');
  const [isCompositeDirty, setIsCompositeDirty] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [pendingShareLink, setPendingShareLink] = useState(null);

  const showToast = useCallback((title, subtitle, tone = 'success') => {
    setToast({ title, subtitle, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.title === title ? null : curr));
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      createdObjectUrlsRef.current.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      });
    };
  }, []);

  const { allSpecs, defaultSelectedIds } = useMemo(
    () => buildCompositeSpecs(activeTalent, unitConfig, cardLanguage),
    [activeTalent, unitConfig, cardLanguage]
  );

  const selectedAttrs = useMemo(() => {
    const map = new Map(allSpecs.map((s) => [s.id, s]));
    return selectedSpecIds.map((id) => map.get(id)).filter(Boolean);
  }, [allSpecs, selectedSpecIds]);

  const availableAttrs = useMemo(() => {
    const selSet = new Set(selectedSpecIds);
    return allSpecs.filter((s) => !selSet.has(s.id));
  }, [allSpecs, selectedSpecIds]);

  // Hidrata slots, layout, unidades e especificações quando o talento ativo muda
  useEffect(() => {
    const key = activeTalent
      ? `${activeTalent.id || ''}:${
          activeTalent.stageName || activeTalent.name || ''
        }`
      : 'empty';

    if (hydratedTalentKeyRef.current === key) return;
    hydratedTalentKeyRef.current = key;

    const saved = activeTalent?.compositeData || activeTalent?.lastComposite;
    const targetLayout = resolveCompositeLayout(
      switchedContext?.layoutId ||
        switchedContext?.designTemplate ||
        location.state?.layoutId ||
        location.state?.designTemplate ||
        saved?.layoutId ||
        saved?.designTemplate ||
        COMPOSITE_LAYOUTS[0].id
    );
    setLayoutId(targetLayout.id);

    const initialContactFlag =
      switchedContext?.showEmailInCard ??
      location.state?.showEmailInCard ??
      saved?.showAgencyContact ??
      saved?.showEmailInCard ??
      true;
    setShowAgencyContact(Boolean(initialContactFlag));
    setShowDigitalCaptions(
      typeof saved?.showDigitalCaptions === 'boolean'
        ? saved.showDigitalCaptions
        : true
    );
    setSavedCompositeUrl(
      activeTalent?.compositeImageUrl || saved?.compositeImageUrl || ''
    );
    setIsCompositeDirty(false);
    setPendingShareLink(null);

    const initialLang =
      saved?.cardLanguage === 'pt' ? 'pt' : DEFAULT_CARD_LANGUAGE;
    setCardLanguage(initialLang);

    const requestedCompositeName = normalizeCompositeName(
      switchedContext?.compositeName ||
        location.state?.compositeName ||
        (saved?.compositeName || saved?.name
          ? resolveCompositeName(saved, '')
          : '')
    );
    setCompositeName(requestedCompositeName);

    const resolvedUnitConfig =
      saved?.unitConfig && typeof saved.unitConfig === 'object'
        ? { ...DEFAULT_UNIT_CONFIG, ...saved.unitConfig }
        : DEFAULT_UNIT_CONFIG;
    lastMetricShoeUnitRef.current =
      resolvedUnitConfig.shoes === 'EU' ? 'EU' : 'BR';
    setUnitConfig(resolvedUnitConfig);

    const { allSpecs: initialAllSpecs, defaultSelectedIds: baseDefaults } =
      buildCompositeSpecs(activeTalent, resolvedUnitConfig, initialLang);
    const validIds = new Set(initialAllSpecs.map((s) => s.id));

    if (
      Array.isArray(saved?.selectedSpecIds) &&
      saved.selectedSpecIds.length > 0
    ) {
      const normalized = normalizeSavedSpecIds(saved.selectedSpecIds).filter(
        (id) => validIds.has(id)
      );
      setSelectedSpecIds(
        normalized.length > 0
          ? normalized
          : baseDefaults.filter((id) => validIds.has(id))
      );
    } else if (
      Array.isArray(saved?.selectedSpecs) &&
      saved.selectedSpecs.length > 0
    ) {
      const normalized = normalizeSavedSpecIds(saved.selectedSpecs).filter(
        (id) => validIds.has(id)
      );
      setSelectedSpecIds(
        normalized.length > 0
          ? normalized
          : baseDefaults.filter((id) => validIds.has(id))
      );
    } else {
      const configuredDefaults = configuredDefaultSpecIds.filter((id) =>
        validIds.has(id)
      );
      const defaults =
        configuredDefaults.length > 0
          ? configuredDefaults
          : baseDefaults.filter((id) => validIds.has(id));
      setSelectedSpecIds(
        defaults.length > 0
          ? defaults
          : initialAllSpecs
              .filter((s) => s.id !== 'eyes')
              .slice(0, 6)
              .map((s) => s.id)
      );
    }

    if (saved && Array.isArray(saved.slots) && saved.slots.length > 0) {
      setSlots(buildSlotsForLayout(targetLayout, saved.slots));
      setActiveSlotIndex(0);
      return;
    }

    const pool = buildTalentCompoGallery(activeTalent).urls;
    setSlots(buildSlotsForLayout(targetLayout, [], pool));
    setActiveSlotIndex(0);
  }, [activeTalent, location.state, switchedContext]);

  const activeSlot = slots[activeSlotIndex] || slots[0];

  const handleChangeLayout = (nextLayoutId) => {
    const nextLayout = resolveCompositeLayout(nextLayoutId);
    setLayoutId(nextLayout.id);
    setSlots((prev) => buildSlotsForLayout(nextLayout, prev, photoPool));
    setActiveSlotIndex((prevIdx) =>
      prevIdx >= nextLayout.totalSlots ? 0 : prevIdx
    );
    setIsCompositeDirty(true);
  };

  const updateActiveSlot = useCallback(
    (updater) => {
      const currentWidth =
        canvasFrameRef.current?.clientWidth || EDITOR_FRAME_WIDTH;
      setSlots((prev) =>
        prev.map((slot, idx) => {
          if (idx !== activeSlotIndex) return slot;
          const patch = typeof updater === 'function' ? updater(slot) : updater;
          return { ...slot, editorWidth: currentWidth, ...patch };
        })
      );
      setIsCompositeDirty(true);
    },
    [activeSlotIndex]
  );

  // Wheel zoom non-passive listener no canvas editor
  useEffect(() => {
    const frameEl = canvasFrameRef.current;
    if (!frameEl) return undefined;

    const handleWheel = (e) => {
      if (!activeSlot?.imageUrl) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      updateActiveSlot((slot) => ({
        zoom: Number(
          Math.min(3.0, Math.max(0.5, (slot.zoom || 1) + delta)).toFixed(2)
        ),
      }));
    };

    frameEl.addEventListener('wheel', handleWheel, { passive: false });
    return () => frameEl.removeEventListener('wheel', handleWheel);
  }, [activeSlot?.imageUrl, updateActiveSlot]);

  const handlePointerDown = (e) => {
    if (!activeSlot?.imageUrl) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: activeSlot.offsetX || 0,
      origOffsetY: activeSlot.offsetY || 0,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    updateActiveSlot({
      offsetX: Math.round(drag.origOffsetX + dx),
      offsetY: Math.round(drag.origOffsetY + dy),
    });
  };

  const handlePointerUp = (e) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragStateRef.current = null;
    setIsDragging(false);
  };

  const handleResetTransform = () => {
    updateActiveSlot({
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
      flipX: false,
      flipY: false,
    });
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    createdObjectUrlsRef.current.push(objectUrl);
    updateActiveSlot({
      imageUrl: objectUrl,
      localFile: file,
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
      flipX: false,
      flipY: false,
    });
    e.target.value = '';
  };

  const handleAssignGalleryPhoto = (
    url,
    { showFeedback = false, closePicker = false } = {}
  ) => {
    updateActiveSlot({
      imageUrl: url,
      localFile: null,
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
      flipX: false,
      flipY: false,
    });
    if (closePicker) {
      setIsGalleryPickerOpen(false);
    }
    if (showFeedback) {
      showToast(
        `Foto aplicada em ${activeSlot?.label || 'Slot'}`,
        'Ajuste o enquadramento no editor ou escolha outro slot.'
      );
    }
  };

  const handleClearSlot = (index, e) => {
    if (e) e.stopPropagation();
    setSlots((prev) =>
      prev.map((slot, idx) =>
        idx === index
          ? {
              ...slot,
              imageUrl: null,
              localFile: null,
              zoom: 1,
              offsetX: 0,
              offsetY: 0,
              rotation: 0,
              flipX: false,
              flipY: false,
            }
          : slot
      )
    );
    setIsCompositeDirty(true);
  };

  const handleApplySlot = () => {
    const nextEmptyIdx = slots.findIndex(
      (s, idx) => idx !== activeSlotIndex && !s.imageUrl
    );
    showToast(
      `Enquadramento aplicado (${activeSlot.label})`,
      nextEmptyIdx !== -1
        ? `Avançando para o próximo slot vazio (${slots[nextEmptyIdx].label}).`
        : 'Todos os ajustes deste slot foram confirmados.'
    );
    if (nextEmptyIdx !== -1) {
      setActiveSlotIndex(nextEmptyIdx);
    }
  };

  const moveToAvailable = (attr) => {
    setSelectedSpecIds((prev) => prev.filter((id) => id !== attr.id));
    setIsCompositeDirty(true);
  };

  const moveToSelected = (attr) => {
    setSelectedSpecIds((prev) =>
      prev.includes(attr.id) ? prev : [...prev, attr.id]
    );
    setIsCompositeDirty(true);
  };

  const applyUnitPreset = (presetKey) => {
    const presetObj = UNIT_PRESETS[presetKey];
    if (!presetObj) return;
    if (presetKey === 'metric') {
      setUnitConfig({
        ...presetObj,
        shoes: lastMetricShoeUnitRef.current === 'EU' ? 'EU' : 'BR',
      });
    } else {
      setUnitConfig({ ...presetObj });
    }
    setIsCompositeDirty(true);
  };

  const updateUnitOverride = (field, value) => {
    if (field === 'shoes' && (value === 'BR' || value === 'EU')) {
      lastMetricShoeUnitRef.current = value;
    }
    setUnitConfig((prev) => ({
      ...prev,
      preset: 'custom',
      [field]: value,
    }));
    setIsCompositeDirty(true);
  };

  const handleToggleAgencyContact = () => {
    setShowAgencyContact((prev) => !prev);
    setIsCompositeDirty(true);
  };

  const handleSwitchTalent = (payload) => {
    hydratedTalentKeyRef.current = null;
    setSwitchedContext(payload);
    showToast(
      'Talento carregado no CompositeMaker',
      `${getTalentDisplayName(payload.talent)} selecionado para edição.`
    );
  };

  const buildExportOptions = useCallback(
    (overrideSlots = slots) => ({
      layoutId: activeLayout.id,
      slots: overrideSlots,
      talentName: talentDisplayName,
      category: activeTalent?.category || 'Modelo',
      officeName: activeTalent?.officeName || 'ÉVORA',
      officeSubtitle: activeTalent?.officeSubtitle || 'MODELS',
      selectedSpecs: selectedAttrs,
      showAgencyContact,
      showDigitalCaptions,
      cardLanguage,
      language: cardLanguage,
    }),
    [
      activeLayout.id,
      slots,
      talentDisplayName,
      activeTalent,
      selectedAttrs,
      showAgencyContact,
      showDigitalCaptions,
      cardLanguage,
    ]
  );

  const persistAndUploadComposite = async () => {
    if (!activeTalent?.id) {
      setIsSwitchModalOpen(true);
      throw new Error('Selecione um talento antes de salvar o Composite.');
    }
    // 1. Sobe para o Cloudflare R2 qualquer imagem local recém-importada nos slots
    const persistedSlots = await Promise.all(
      slots.map(async (slot) => {
        let finalUrl = slot.imageUrl;
        if (slot.localFile instanceof File) {
          finalUrl = await uploadMediaToR2(slot.localFile, 'talents');
        }
        return {
          id: slot.id,
          index: slot.index,
          label: slot.label,
          englishLabel: slot.englishLabel,
          portugueseLabel: slot.portugueseLabel || slot.label,
          caption: slot.caption || '',
          portugueseCaption: slot.portugueseCaption || slot.caption || '',
          aspectClass: slot.aspectClass,
          canvasAspect: slot.canvasAspect,
          editorWidth: slot.editorWidth || EDITOR_FRAME_WIDTH,
          imageUrl: finalUrl || null,
          zoom: slot.zoom ?? 1,
          offsetX: slot.offsetX ?? 0,
          offsetY: slot.offsetY ?? 0,
          rotation: slot.rotation ?? 0,
          flipX: Boolean(slot.flipX),
          flipY: Boolean(slot.flipY),
        };
      })
    );

    setSlots(
      persistedSlots.map((s) => ({
        ...s,
        localFile: null,
      }))
    );

    // 2. Renderiza Frente, Verso e Spread em alta resolução e envia para o R2 com preset 'composite'
    const exportOpts = buildExportOptions(persistedSlots);
    const [frontCanvas, backCanvas, spreadCanvas] = await Promise.all([
      renderCompositeToCanvas({ ...exportOpts, mode: 'front' }),
      renderCompositeToCanvas({ ...exportOpts, mode: 'back' }),
      renderCompositeToCanvas({ ...exportOpts, mode: 'spread' }),
    ]);

    const safeName = sanitizeFileName(talentDisplayName);
    const [frontFile, backFile, spreadFile] = await Promise.all([
      canvasToFile(frontCanvas, `${safeName}-CompCard-Front.png`, 'image/png', 0.96),
      canvasToFile(backCanvas, `${safeName}-CompCard-Back.png`, 'image/png', 0.96),
      canvasToFile(spreadCanvas, `${safeName}-CompCard.png`, 'image/png', 0.96),
    ]);

    const [frontUrl, backUrl, compositeImageUrl] = await Promise.all([
      uploadMediaToR2(frontFile, 'composites', { preset: 'composite' }),
      uploadMediaToR2(backFile, 'composites', { preset: 'composite' }),
      uploadMediaToR2(spreadFile, 'composites', { preset: 'composite' }),
    ]);

    const nowIso = new Date().toISOString();
    const filledCount = persistedSlots.filter((s) => Boolean(s.imageUrl)).length;
    const existingCompo = Array.isArray(activeTalent.overview?.compo)
      ? activeTalent.overview.compo
      : Array.isArray(activeTalent.composites)
      ? activeTalent.composites
      : [];
    const cleanedName = normalizeCompositeName(compositeName);
    const finalCompositeName =
      cleanedName ||
      buildDefaultCompositeName({
        cardLanguage,
        existingComposites: existingCompo,
      });

    const compositeData = {
      version: 2,
      name: finalCompositeName,
      title: finalCompositeName,
      compositeName: finalCompositeName,
      layoutId: activeLayout.id,
      designTemplate: activeLayout.label,
      cardLanguage,
      unitConfig,
      showAgencyContact,
      showDigitalCaptions,
      compositeImageUrl,
      frontUrl,
      backUrl,
      slots: persistedSlots,
      selectedSpecIds,
      selectedSpecs: selectedAttrs,
      updatedAtIso: nowIso,
    };

    if (activeTalent?.id) {
      const newCompoEntry = {
        id: `compo-${Date.now()}`,
        name: finalCompositeName,
        title: finalCompositeName,
        compositeName: finalCompositeName,
        subtitle: `${activeLayout.shortLabel} • ${
          cardLanguage === 'pt' ? 'PT' : 'EN'
        } • ${filledCount}/${activeLayout.totalSlots} fotos`,
        url: compositeImageUrl,
        frontUrl,
        backUrl,
        layoutId: activeLayout.id,
        layoutLabel: activeLayout.label,
        cardLanguage,
        unitConfig,
        createdAt: nowIso,
        status: 'Salvo',
        updatedAtIso: nowIso,
      };
      const nextCompoList = [
        newCompoEntry,
        ...existingCompo.filter(
          (item) => item?.id !== newCompoEntry.id && item?.url !== compositeImageUrl
        ),
      ].slice(0, 12);

      const updatePayload = {
        compositeUrl: compositeImageUrl,
        compositeImageUrl,
        composites: nextCompoList,
        compositeData,
        lastComposite: compositeData,
        'overview.compo': nextCompoList,
      };

      await updateTalent(activeTalent.id, updatePayload);
      try {
        await logActivity({
          action: 'media_updated',
          talentId: activeTalent.id,
          talentName: talentDisplayName,
          talentCode: activeTalent.code || '',
          talentPhoto: activeTalent.photoUrl || activeTalent.coverUrl || null,
          details: `Salvou Composite "${finalCompositeName}" (${activeLayout.shortLabel} • ${filledCount}/${activeLayout.totalSlots} fotos)`,
        });
      } catch {
        // Audit log failure must never block saving composite
      }
    }

    setSavedCompositeUrl(compositeImageUrl);
    setIsCompositeDirty(false);
    return {
      compositeImageUrl,
      frontUrl,
      backUrl,
      compositeData,
      filledCount,
      compositeName: finalCompositeName,
    };
  };

  const handleSaveComposite = async () => {
    if (isSaving) return;
    if (!activeTalent?.id) {
      showToast(
        'Selecione um talento',
        'Escolha um talento antes de salvar o Composite.',
        'error'
      );
      setIsSwitchModalOpen(true);
      return;
    }
    setIsSaving(true);

    try {
      const { filledCount, compositeName: savedName } =
        await persistAndUploadComposite();

      if (activeTalent?.id) {
        showToast(
          'Composite salvo no perfil!',
          `"${savedName}" de ${talentDisplayName} salvo (${filledCount}/${activeLayout.totalSlots} fotos).`
        );
      } else {
        showToast(
          'Composite hospedado no R2!',
          'Selecione um talento do Firestore para vincular o card ao perfil.'
        );
      }

      setIsPreviewModalOpen(false);
    } catch (error) {
      console.error('Erro ao salvar composite:', error);
      showToast(
        'Erro ao salvar composite',
        error?.message || 'Não foi possível concluir o salvamento.',
        'error'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const ensureHostedCompositeUrl = async () => {
    const hasLocalFiles = slots.some((s) => s.localFile instanceof File);
    if (savedCompositeUrl && !isCompositeDirty && !hasLocalFiles) {
      return savedCompositeUrl;
    }
    const { compositeImageUrl } = await persistAndUploadComposite();
    return compositeImageUrl;
  };

  const handleDownloadAction = async (kind) => {
    if (exportBusyKey) return;
    setExportBusyKey(kind);
    try {
      const opts = buildExportOptions();
      if (kind === 'png') {
        const filename = await downloadCompositeSpreadPng(opts);
        showToast('PNG exportado!', `Download iniciado: ${filename}`);
      } else if (kind === 'jpg') {
        const filename = await downloadCompositeSpreadJpg(opts);
        showToast('JPG exportado!', `Arquivo leve baixado: ${filename}`);
      } else if (kind === 'split') {
        await downloadCompositeFrontAndBackPngs(opts);
        showToast(
          'Frente e Verso exportados!',
          'Os 2 arquivos PNG foram baixados em alta resolução.'
        );
      } else if (kind === 'pdf') {
        const filename = await downloadCompositePdf(opts);
        showToast(
          'PDF Editorial gerado!',
          `Arquivo "${filename}" (2 páginas) baixado.`
        );
      }
    } catch (error) {
      console.error('Erro ao exportar composite:', error);
      showToast(
        'Erro ao exportar arquivo',
        error?.message || 'Verifique se as fotos estão acessíveis.',
        'error'
      );
    } finally {
      setExportBusyKey('');
    }
  };

  const handleExportPresetJson = () => {
    const cleanedName = normalizeCompositeName(compositeName);
    const filename = exportLayoutPresetJson(
      {
        version: 2,
        talentName: talentDisplayName,
        ...(cleanedName ? { compositeName: cleanedName } : {}),
        layoutId: activeLayout.id,
        designTemplate: activeLayout.label,
        cardLanguage,
        unitConfig,
        showAgencyContact,
        showDigitalCaptions,
        slots: slots.map(({ localFile: _f, ...rest }) => rest),
        selectedSpecIds,
        selectedSpecs: selectedAttrs,
      },
      talentDisplayName
    );
    showToast('Layout exportado!', `Preset salvo em ${filename}`);
  };

  const handleImportLayoutJson = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed?.slots) || parsed.slots.length < 3) {
        throw new Error('Arquivo JSON inválido: slots do composite não encontrados.');
      }
      const targetLayout = resolveCompositeLayout(
        parsed.layoutId || parsed.designTemplate || activeLayout.id
      );
      setLayoutId(targetLayout.id);
      setSlots(buildSlotsForLayout(targetLayout, parsed.slots));
      if (typeof parsed.showAgencyContact === 'boolean') {
        setShowAgencyContact(parsed.showAgencyContact);
      }
      if (typeof parsed.showDigitalCaptions === 'boolean') {
        setShowDigitalCaptions(parsed.showDigitalCaptions);
      }
      if (parsed.cardLanguage === 'pt' || parsed.cardLanguage === 'en') {
        setCardLanguage(parsed.cardLanguage);
      }
      if (typeof parsed.compositeName === 'string' || typeof parsed.name === 'string') {
        setCompositeName(
          normalizeCompositeName(parsed.compositeName || parsed.name || '')
        );
      }
      if (parsed.unitConfig && typeof parsed.unitConfig === 'object') {
        const importedUnitConfig = { ...DEFAULT_UNIT_CONFIG, ...parsed.unitConfig };
        if (importedUnitConfig.shoes === 'BR' || importedUnitConfig.shoes === 'EU') {
          lastMetricShoeUnitRef.current = importedUnitConfig.shoes;
        }
        setUnitConfig(importedUnitConfig);
      }
      if (
        Array.isArray(parsed.selectedSpecIds) &&
        parsed.selectedSpecIds.length > 0
      ) {
        setSelectedSpecIds(normalizeSavedSpecIds(parsed.selectedSpecIds));
      } else if (
        Array.isArray(parsed.selectedSpecs) &&
        parsed.selectedSpecs.length > 0
      ) {
        setSelectedSpecIds(normalizeSavedSpecIds(parsed.selectedSpecs));
      }
      setIsCompositeDirty(true);
      showToast(
        'Layout JSON importado!',
        `Os ${targetLayout.totalSlots} slots e ajustes foram restaurados no estúdio.`
      );
    } catch (error) {
      showToast(
        'Falha ao importar JSON',
        error?.message || 'O arquivo selecionado não é um layout válido.',
        'error'
      );
    }
  };

  const buildSharePresentationText = (hostedUrl) => {
    const specsLine = selectedAttrs
      .slice(0, 6)
      .map((a) => `${a.label}: ${a.value}`)
      .join(' • ');
    const lines = [
      `✨ *${talentDisplayName}* — ${AGENCY_CONTACT.brand}`,
      specsLine ? `📏 ${specsLine}` : '',
      '',
      `📎 Comp Card (High Resolution):`,
      hostedUrl,
      '',
      `— ${AGENCY_CONTACT.brand}`,
      `Instagram: ${AGENCY_CONTACT.instagram} | WhatsApp: ${AGENCY_CONTACT.phone} | E-mail: ${AGENCY_CONTACT.email}`,
    ].filter((l) => l !== '');
    return lines.join('\n');
  };

  const handleShareWhatsApp = async () => {
    if (exportBusyKey) return;
    setExportBusyKey('whatsapp');
    setPendingShareLink(null);
    try {
      const url = await ensureHostedCompositeUrl();
      const message = buildSharePresentationText(url);
      const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
      const win = window.open(waUrl, '_blank', 'noopener,noreferrer');
      if (!win) {
        setPendingShareLink({ label: 'Abrir WhatsApp Web', url: waUrl });
      }
      showToast(
        'Pronto para enviar via WhatsApp!',
        'Link do composite gerado e mensagem preenchida.'
      );
    } catch (error) {
      showToast(
        'Erro ao preparar WhatsApp',
        error?.message || 'Não foi possível hospedar o composite.',
        'error'
      );
    } finally {
      setExportBusyKey('');
    }
  };

  const handleShareEmail = async () => {
    if (exportBusyKey) return;
    setExportBusyKey('email');
    setPendingShareLink(null);
    try {
      const url = await ensureHostedCompositeUrl();
      const subject = `Comp Card — ${talentDisplayName} | Évora Models`;
      const specsText = selectedAttrs
        .map((a) => `${a.label}: ${a.value}`)
        .join(' | ');
      const body = [
        'Hello,',
        '',
        `Please find attached the updated Comp Card for ${talentDisplayName} (${AGENCY_CONTACT.brand}):`,
        specsText ? `\nMeasurements: ${specsText}` : '',
        `\nComp Card Link (High Resolution):\n${url}`,
        '\nPlease let us know if you need availability or booking details.',
        '\nBest regards,',
        AGENCY_CONTACT.brand,
        `Instagram: ${AGENCY_CONTACT.instagram}`,
        `WhatsApp / Phone: ${AGENCY_CONTACT.phone}`,
        `E-mail: ${AGENCY_CONTACT.email}`,
      ]
        .filter(Boolean)
        .join('\n');

      const mailtoUrl = `mailto:?subject=${encodeURIComponent(
        subject
      )}&body=${encodeURIComponent(body)}`;
      window.location.href = mailtoUrl;
      setPendingShareLink({ label: 'Abrir cliente de E-mail', url: mailtoUrl });
    } catch (error) {
      showToast(
        'Erro ao preparar E-mail',
        error?.message || 'Não foi possível hospedar o composite.',
        'error'
      );
    } finally {
      setExportBusyKey('');
    }
  };

  const handleCopyCompositeLink = async () => {
    if (exportBusyKey) return;
    setExportBusyKey('copy');
    try {
      const url = await ensureHostedCompositeUrl();
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
      showToast(
        'Link copiado!',
        'URL do composite copiada para a área de transferência.'
      );
    } catch (error) {
      showToast(
        'Erro ao copiar link',
        error?.message || 'Não foi possível copiar o link.',
        'error'
      );
    } finally {
      setExportBusyKey('');
    }
  };

  const handleNativeShare = async () => {
    if (exportBusyKey || typeof navigator === 'undefined' || !navigator.share) {
      return;
    }
    setExportBusyKey('native');
    try {
      const spreadCanvas = await renderCompositeToCanvas({
        ...buildExportOptions(),
        mode: 'spread',
      });
      const safeName = sanitizeFileName(talentDisplayName);
      const pngFile = await canvasToFile(
        spreadCanvas,
        `${safeName}-CompCard.png`,
        'image/png',
        0.95
      );
      const shareTitle = `Comp Card — ${talentDisplayName} | ${AGENCY_CONTACT.brand}`;
      const shareText = `${talentDisplayName} • ${AGENCY_CONTACT.formattedLine}`;

      if (navigator.canShare && navigator.canShare({ files: [pngFile] })) {
        await navigator.share({
          files: [pngFile],
          title: shareTitle,
          text: shareText,
        });
      } else {
        const url = await ensureHostedCompositeUrl();
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url,
        });
      }
    } catch (error) {
      if (error?.name !== 'AbortError') {
        showToast(
          'Erro ao compartilhar',
          error?.message || 'Não foi possível concluir o compartilhamento nativo.',
          'error'
        );
      }
    } finally {
      setExportBusyKey('');
    }
  };

  const supportsNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const filledCount = slots.filter((s) => Boolean(s.imageUrl)).length;
  const zoomPercent = Math.round((activeSlot?.zoom || 1) * 100);
  const backColumns = useMemo(
    () => buildBackMeasurementColumns(selectedAttrs),
    [selectedAttrs]
  );

  const defaultCompositeNamePreview = useMemo(() => {
    const existingCompo = Array.isArray(activeTalent?.overview?.compo)
      ? activeTalent.overview.compo
      : Array.isArray(activeTalent?.composites)
      ? activeTalent.composites
      : [];
    return buildDefaultCompositeName({
      cardLanguage,
      existingComposites: existingCompo,
    });
  }, [activeTalent, cardLanguage]);

  // Helper para renderizar o bloco de Verso no Preview Modal (100% fiel ao layout selecionado)
  const renderPreviewBackSlots = () => {
    const backSlots = slots.slice(1);

    if (activeLayout.id === 'high_fashion_minimal') {
      return (
        <div className="grid grid-cols-2 gap-4 flex-1 items-stretch">
          {[0, 1].map((idx) => {
            const slot = backSlots[idx];
            return (
              <div
                key={slot?.id || idx}
                className="aspect-[9/16] rounded-sm bg-zinc-100 border border-zinc-200 overflow-hidden flex items-center justify-center"
              >
                {slot?.imageUrl ? (
                  <CompositeSlotImage slot={slot} />
                ) : (
                  <span className="text-[11px] uppercase tracking-wider text-zinc-500">
                    {getSlotDisplayBadge(slot, cardLanguage) || `EDITORIAL ${idx + 1}`}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    if (activeLayout.id === 'editorial_asymmetric') {
      return (
        <div className="grid grid-cols-12 gap-3 flex-1 items-stretch">
          <div className="col-span-7 aspect-[9/16] rounded-md bg-zinc-100 border border-zinc-200 overflow-hidden flex items-center justify-center">
            {backSlots[0]?.imageUrl ? (
              <CompositeSlotImage slot={backSlots[0]} />
            ) : (
              <span className="text-[11px] uppercase tracking-wider text-zinc-500">
                {getSlotDisplayBadge(backSlots[0], cardLanguage) ||
                  (cardLanguage === 'pt' ? 'CORPO INTEIRO' : 'FULL LENGTH')}
              </span>
            )}
          </div>
          <div className="col-span-5 grid grid-rows-2 gap-3">
            {[1, 2].map((idx) => {
              const slot = backSlots[idx];
              return (
                <div
                  key={slot?.id || idx}
                  className="aspect-[4/5] rounded-md bg-zinc-100 border border-zinc-200 overflow-hidden flex items-center justify-center"
                >
                  {slot?.imageUrl ? (
                    <CompositeSlotImage slot={slot} />
                  ) : (
                    <span className="text-[11px] uppercase tracking-wider text-zinc-500">
                      {getSlotDisplayBadge(slot, cardLanguage) ||
                        (cardLanguage === 'pt' ? `RETRATO ${idx}` : `PORTRAIT ${idx}`)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (activeLayout.id === 'commercial_grid') {
      return (
        <div className="flex flex-col gap-3 flex-1">
          <div className="w-full aspect-[16/9] rounded-lg bg-zinc-100 border border-zinc-200 overflow-hidden flex items-center justify-center">
            {backSlots[0]?.imageUrl ? (
              <CompositeSlotImage slot={backSlots[0]} />
            ) : (
              <span className="text-[11px] uppercase tracking-wider text-zinc-500">
                {getSlotDisplayBadge(backSlots[0], cardLanguage) || 'LIFESTYLE'}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 flex-1">
            {[1, 2, 3, 4].map((idx) => {
              const slot = backSlots[idx];
              return (
                <div
                  key={slot?.id || idx}
                  className="aspect-[4/5] rounded-lg bg-zinc-100 border border-zinc-200 overflow-hidden flex items-center justify-center"
                >
                  {slot?.imageUrl ? (
                    <CompositeSlotImage slot={slot} />
                  ) : (
                    <span className="text-[11px] uppercase tracking-wider text-zinc-500">
                      {getSlotDisplayBadge(slot, cardLanguage) || `LOOK ${idx}`}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (activeLayout.id === 'digitals_polaroid') {
      const defaultCaps =
        cardLanguage === 'pt'
          ? ['FRENTE', 'PERFIL', '3/4', 'CORPO INTEIRO']
          : ['FRONT', 'PROFILE', '3/4 VIEW', 'FULL BODY'];
      return (
        <div className="grid grid-cols-2 gap-3 flex-1">
          {[0, 1, 2, 3].map((idx) => {
            const slot = backSlots[idx];
            const cap =
              getSlotDisplayCaption(slot, cardLanguage) || defaultCaps[idx];
            return (
              <div
                key={slot?.id || idx}
                className="bg-white border border-zinc-300 rounded-md p-1.5 flex flex-col justify-between shadow-xs"
              >
                <div className="aspect-[3/4] rounded-[3px] bg-zinc-100 overflow-hidden flex items-center justify-center">
                  {slot?.imageUrl ? (
                    <CompositeSlotImage slot={slot} />
                  ) : (
                    <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                      {cap}
                    </span>
                  )}
                </div>
                {showDigitalCaptions && (
                  <p className="text-[9.5px] font-semibold tracking-[0.2em] text-zinc-700 uppercase text-center pt-1.5 pb-0.5">
                    {cap}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    // editorial_classic
    return (
      <div className="grid grid-cols-2 gap-3.5 flex-1">
        {[0, 1, 2, 3].map((idx) => {
          const slot = backSlots[idx];
          return (
            <div
              key={slot?.id || idx}
              className="aspect-[3/4] rounded-lg bg-zinc-100 border border-zinc-200 overflow-hidden flex items-center justify-center"
            >
              {slot?.imageUrl ? (
                <CompositeSlotImage slot={slot} />
              ) : (
                <span className="text-[11px] uppercase tracking-wider text-zinc-500">
                  {getSlotDisplayBadge(slot, cardLanguage) || `LOOK ${idx + 1}`}
                </span>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="w-full min-w-0 overflow-x-clip pb-16">
      {/* Toast Flutuante */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 max-w-md bg-[#141417] text-[#F4F4F5] px-4 py-3.5 rounded-xl shadow-2xl border flex items-start gap-3 animate-in fade-in slide-in-from-bottom-3 duration-150 ${
            toast.tone === 'error'
              ? 'border-red-500/40'
              : 'border-emerald-500/30'
          }`}
        >
          <CheckCircle2
            className={`w-5 h-5 shrink-0 mt-0.5 ${
              toast.tone === 'error' ? 'text-red-400' : 'text-emerald-400'
            }`}
          />
          <div className="flex-1 text-xs">
            <p className="font-semibold text-[#F4F4F5]">{toast.title}</p>
            <p className="text-[#A1A1AA] mt-0.5 leading-relaxed">
              {toast.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* CABEÇALHO EDITORIAL */}
      <header className="mb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-[#27272A]">
        <div className="flex flex-wrap items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/talentos')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar</span>
          </button>

          <div className="border-l-2 border-[#FAFAFA] pl-4 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#F4F4F5] tracking-tight leading-none">
                CompositeMaker
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-xs font-medium text-[#F4F4F5]">
                {activeTalent ? talentDisplayName : 'Nenhum talento selecionado'}
              </span>
              <button
                type="button"
                onClick={() => setIsSwitchModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-transparent hover:bg-[#27272A]/60 border border-[#27272A] text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
              >
                <Users className="w-3 h-3" />
                <span>{activeTalent ? 'Trocar talento' : 'Selecionar talento'}</span>
              </button>
            </div>
            <p className="text-xs text-[#A1A1AA] mt-1.5 truncate">
              {activeLayout.label} • {talentAgencyLabel}
            </p>
          </div>
        </div>

        {/* Ações do Cabeçalho */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/talentos')}
            className="px-4 py-2 bg-transparent hover:bg-[#27272A]/60 border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] text-xs font-medium rounded-xl transition-colors cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={() => setIsPreviewModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-transparent hover:bg-[#27272A]/60 border border-[#27272A] text-[#F4F4F5] text-xs font-medium rounded-xl transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Pré-visualizar</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-transparent hover:bg-[#27272A]/60 border border-[#27272A] text-[#F4F4F5] text-xs font-medium rounded-xl transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Exportar / Enviar</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveComposite}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-60 active:scale-[0.99] text-[#09090B] text-xs font-semibold rounded-xl transition-all cursor-pointer"
          >
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isSaving ? 'Salvando...' : 'Salvar Composite'}</span>
          </button>
        </div>
      </header>

      {/* LAYOUT PRINCIPAL EM DUAS COLUNAS */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start min-w-0">
        {/* COLUNA ESQUERDA (7 colunas): Editor Interativo + Toolbar + Galeria */}
        <div className="xl:col-span-7 space-y-4 min-w-0">
          {/* Card do Canvas Editor */}
          <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#27272A]">
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-1 rounded-lg bg-[#09090B] border border-[#27272A] text-xs font-semibold text-[#F4F4F5]">
                  Editando: {activeSlot?.label || 'Slot'}
                </span>
                <span className="text-xs text-[#A1A1AA] tabular-nums">
                  Zoom {zoomPercent}%
                </span>
                {(activeSlot?.offsetX !== 0 || activeSlot?.offsetY !== 0) && (
                  <span className="text-[11px] text-zinc-400 tabular-nums hidden sm:inline">
                    • Posição ({activeSlot.offsetX}px, {activeSlot.offsetY}px)
                  </span>
                )}
              </div>

              {activeSlot?.imageUrl && (
                <button
                  type="button"
                  onClick={() => handleClearSlot(activeSlotIndex)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-transparent hover:bg-red-500/10 border border-[#27272A] hover:border-red-500/30 text-[11px] font-medium text-[#A1A1AA] hover:text-red-400 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Remover foto</span>
                </button>
              )}
            </div>

            {/* Palco Escuro do Estúdio */}
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl py-6 px-4 flex flex-col items-center justify-center relative overflow-hidden">
              <div
                ref={canvasFrameRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onClick={() => {
                  if (!activeSlot?.imageUrl) {
                    fileInputRef.current?.click();
                  }
                }}
                className={`relative ${getEditorFrameSizeClass(
                  activeSlot
                )} rounded-xl overflow-hidden border bg-[#141417] select-none touch-none transition-colors ${
                  activeSlot?.imageUrl
                    ? isDragging
                      ? 'border-white cursor-grabbing shadow-2xl'
                      : 'border-zinc-500 cursor-grab shadow-xl'
                    : 'border-dashed border-[#27272A] hover:border-zinc-500 cursor-pointer flex items-center justify-center'
                }`}
              >
                {activeSlot?.imageUrl ? (
                  <>
                    <CompositeSlotImage slot={activeSlot} fixedRatio={1} />
                    <div className="absolute inset-0 pointer-events-none">
                      <div className="w-full h-full grid grid-cols-3 grid-rows-3">
                        <div className="border-r border-b border-white/[0.08]" />
                        <div className="border-r border-b border-white/[0.08]" />
                        <div className="border-b border-white/[0.08]" />
                        <div className="border-r border-b border-white/[0.08]" />
                        <div className="border-r border-b border-white/[0.08]" />
                        <div className="border-b border-white/[0.08]" />
                        <div className="border-r border-white/[0.08]" />
                        <div className="border-r border-white/[0.08]" />
                        <div />
                      </div>
                      <span className="w-2.5 h-2.5 border-t-2 border-l-2 border-white/60 absolute top-2 left-2" />
                      <span className="w-2.5 h-2.5 border-t-2 border-r-2 border-white/60 absolute top-2 right-2" />
                      <span className="w-2.5 h-2.5 border-b-2 border-l-2 border-white/60 absolute bottom-2 left-2" />
                      <span className="w-2.5 h-2.5 border-b-2 border-r-2 border-white/60 absolute bottom-2 right-2" />
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center p-6 text-center space-y-2.5">
                    <div className="w-11 h-11 rounded-full bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5]">
                      <Upload className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#F4F4F5]">
                        Importar foto para {activeSlot?.label}
                      </p>
                      <p className="text-[11px] text-[#A1A1AA] mt-1">
                        Clique aqui ou escolha na galeria do talento abaixo
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Controle Deslizante de Zoom */}
              <div className="w-full max-w-[280px] mt-4 flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={!activeSlot?.imageUrl}
                  onClick={() =>
                    updateActiveSlot((s) => ({
                      zoom: Number(Math.max(0.5, (s.zoom || 1) - 0.1).toFixed(2)),
                    }))
                  }
                  title="Diminuir zoom"
                  className="p-1.5 rounded-lg bg-[#141417] border border-[#27272A] text-[#A1A1AA] hover:text-white disabled:opacity-40 cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>

                <input
                  type="range"
                  min={0.5}
                  max={3}
                  step={0.05}
                  disabled={!activeSlot?.imageUrl}
                  value={activeSlot?.zoom || 1}
                  onChange={(e) =>
                    updateActiveSlot({ zoom: Number(e.target.value) })
                  }
                  aria-label="Zoom da foto"
                  className="flex-1 h-1.5 bg-[#27272A] rounded-lg appearance-none cursor-pointer accent-[#FAFAFA] disabled:opacity-40"
                />

                <button
                  type="button"
                  disabled={!activeSlot?.imageUrl}
                  onClick={() =>
                    updateActiveSlot((s) => ({
                      zoom: Number(Math.min(3.0, (s.zoom || 1) + 0.1).toFixed(2)),
                    }))
                  }
                  title="Aumentar zoom"
                  className="p-1.5 rounded-lg bg-[#141417] border border-[#27272A] text-[#A1A1AA] hover:text-white disabled:opacity-40 cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[10px] text-[#A1A1AA] mt-2 text-center">
                {activeSlot?.imageUrl
                  ? 'Arraste a foto para reposicionar • Use o scroll do mouse para ajustar o zoom'
                  : 'Aceita JPG, PNG e WebP em alta resolução'}
              </p>
            </div>

            {/* Toolbar de Transformação */}
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={!activeSlot?.imageUrl}
                  onClick={() =>
                    updateActiveSlot((s) => ({
                      zoom: Number(Math.min(3.0, (s.zoom || 1) + 0.1).toFixed(2)),
                    }))
                  }
                  title="Aumentar zoom (+0.1)"
                  className="p-2 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!activeSlot?.imageUrl}
                  onClick={() =>
                    updateActiveSlot((s) => ({
                      zoom: Number(Math.max(0.5, (s.zoom || 1) - 0.1).toFixed(2)),
                    }))
                  }
                  title="Diminuir zoom (-0.1)"
                  className="p-2 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>

                <span className="h-5 w-px bg-[#27272A] mx-0.5" />

                <button
                  type="button"
                  disabled={!activeSlot?.imageUrl}
                  onClick={() =>
                    updateActiveSlot((s) => ({ offsetX: (s.offsetX || 0) - 10 }))
                  }
                  title="Mover esquerda (-10px)"
                  className="p-2 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!activeSlot?.imageUrl}
                  onClick={() =>
                    updateActiveSlot((s) => ({ offsetX: (s.offsetX || 0) + 10 }))
                  }
                  title="Mover direita (+10px)"
                  className="p-2 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!activeSlot?.imageUrl}
                  onClick={() =>
                    updateActiveSlot((s) => ({ offsetY: (s.offsetY || 0) - 10 }))
                  }
                  title="Mover cima (-10px)"
                  className="p-2 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!activeSlot?.imageUrl}
                  onClick={() =>
                    updateActiveSlot((s) => ({ offsetY: (s.offsetY || 0) + 10 }))
                  }
                  title="Mover baixo (+10px)"
                  className="p-2 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>

                <span className="h-5 w-px bg-[#27272A] mx-0.5" />

                <button
                  type="button"
                  disabled={!activeSlot?.imageUrl}
                  onClick={() =>
                    updateActiveSlot((s) => ({
                      rotation: ((s.rotation || 0) - 90) % 360,
                    }))
                  }
                  title="Girar -90°"
                  className="p-2 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!activeSlot?.imageUrl}
                  onClick={() =>
                    updateActiveSlot((s) => ({
                      rotation: ((s.rotation || 0) + 90) % 360,
                    }))
                  }
                  title="Girar +90°"
                  className="p-2 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  disabled={!activeSlot?.imageUrl}
                  onClick={() =>
                    updateActiveSlot((s) => ({ flipX: !s.flipX }))
                  }
                  title="Espelhar horizontalmente"
                  className={`p-2 rounded-lg border transition-colors cursor-pointer disabled:opacity-40 ${
                    activeSlot?.flipX
                      ? 'bg-[#27272A] border-zinc-400 text-white'
                      : 'bg-[#141417] border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white'
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!activeSlot?.imageUrl}
                  onClick={() =>
                    updateActiveSlot((s) => ({ flipY: !s.flipY }))
                  }
                  title="Espelhar verticalmente"
                  className={`p-2 rounded-lg border transition-colors cursor-pointer disabled:opacity-40 ${
                    activeSlot?.flipY
                      ? 'bg-[#27272A] border-zinc-400 text-white'
                      : 'bg-[#141417] border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white'
                  }`}
                >
                  <FlipVertical2 className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  disabled={!activeSlot?.imageUrl}
                  onClick={handleResetTransform}
                  title="Resetar enquadramento"
                  className="p-2 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-zinc-300 hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImportFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-transparent hover:bg-[#27272A]/60 border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  <span>Importar foto</span>
                </button>

                <button
                  type="button"
                  disabled={!activeSlot?.imageUrl}
                  onClick={handleApplySlot}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141417] hover:bg-[#27272A]/70 border border-[#27272A] hover:border-zinc-400 text-xs font-medium text-[#F4F4F5] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Aplicar</span>
                </button>
              </div>
            </div>
          </div>

          {/* Tira Rápida de Fotos do Talento */}
          <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <ImageIcon className="w-4 h-4 text-[#A1A1AA] shrink-0" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F4F4F5]">
                  Fotos do Talento
                </h2>
                <span className="text-[11px] text-[#A1A1AA]">
                  • Aplicando em{' '}
                  <strong className="text-[#F4F4F5]">
                    {activeSlot?.label}
                  </strong>
                </span>
              </div>

              {talentGallery.totalCount > 0 && (
                <button
                  type="button"
                  onClick={() => setIsGalleryPickerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#09090B] hover:bg-[#27272A]/60 border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer shrink-0"
                >
                  <LayoutGrid className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  <span>Ver todas ({talentGallery.totalCount})</span>
                </button>
              )}
            </div>

            {talentGallery.stripItems.length > 0 ? (
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {talentGallery.stripItems.map((item, idx) => {
                  const isCurrentActive = activeSlot?.imageUrl === item.url;
                  const assignedLabels = slots
                    .filter((s) => s.imageUrl === item.url)
                    .map((s) => s.label);
                  const badgeText =
                    assignedLabels[0] || (item.isCover ? 'Capa' : '');
                  return (
                    <button
                      key={`${item.id}-${idx}`}
                      type="button"
                      onClick={() =>
                        handleAssignGalleryPhoto(item.url, {
                          showFeedback: true,
                        })
                      }
                      className={`relative w-16 h-20 rounded-xl overflow-hidden shrink-0 border transition-all cursor-pointer group ${
                        isCurrentActive
                          ? 'border-white ring-2 ring-white/40'
                          : 'border-[#27272A] hover:border-zinc-400'
                      }`}
                    >
                      <SmartImage
                        src={item.url}
                        alt={
                          item.label ||
                          `Foto ${idx + 1} de ${talentDisplayName}`
                        }
                        className="w-full h-full object-cover object-top"
                        wrapperClassName="w-full h-full"
                      />
                      {badgeText && (
                        <span className="photo-overlay-badge absolute bottom-1 left-1 right-1 px-1 py-0.5 rounded bg-black/80 text-[8px] font-semibold text-white truncate text-center">
                          {badgeText}
                        </span>
                      )}
                    </button>
                  );
                })}

                {talentGallery.totalCount > talentGallery.stripItems.length && (
                  <button
                    type="button"
                    onClick={() => setIsGalleryPickerOpen(true)}
                    className="w-16 h-20 rounded-xl shrink-0 border border-dashed border-[#27272A] hover:border-zinc-400 bg-[#09090B] hover:bg-[#27272A]/40 flex flex-col items-center justify-center gap-0.5 text-center transition-colors cursor-pointer px-1"
                  >
                    <span className="text-xs font-semibold text-[#F4F4F5] tabular-nums">
                      +
                      {talentGallery.totalCount -
                        talentGallery.stripItems.length}
                    </span>
                    <span className="text-[9px] text-[#A1A1AA] leading-tight">
                      Ver todas
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <div className="py-4 px-3 rounded-xl bg-[#09090B] border border-dashed border-[#27272A] text-center text-xs text-[#A1A1AA]">
                Nenhuma foto cadastrada na galeria deste talento. Use{' '}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[#F4F4F5] underline hover:text-white cursor-pointer"
                >
                  Importar foto
                </button>{' '}
                para enviar novas imagens.
              </div>
            )}
          </div>
        </div>

        {/* COLUNA DIREITA (5 colunas): Preview Dinâmico WYSIWYG + Unidades + Especificações */}
        <div className="xl:col-span-5 space-y-5 min-w-0">
          {/* Bloco 1: Estrutura do Composite (5 Layouts + Papel Branco + evora_models.svg nas 2 páginas) */}
          <section className="bg-[#141417] border border-[#27272A] rounded-2xl p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#F4F4F5]">
                  Estrutura do Composite
                </h2>
                <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                  Clique em qualquer slot para editar foto e recorte
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5] tabular-nums">
                {filledCount}/{activeLayout.totalSlots} fotos
              </span>
            </div>

            {/* Nome do Composite (Identificação interna no perfil e pacotes) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="editor-composite-name-input"
                  className="text-[11px] font-medium text-[#A1A1AA]"
                >
                  Nome do composite
                </label>
                <span className="text-[10px] text-zinc-500 truncate">
                  Se vazio: {defaultCompositeNamePreview}
                </span>
              </div>
              <input
                id="editor-composite-name-input"
                type="text"
                maxLength={80}
                value={compositeName}
                onChange={(e) => {
                  setCompositeName(stripEmojis(e.target.value));
                  setIsCompositeDirty(true);
                }}
                onBlur={() =>
                  setCompositeName((prev) => normalizeCompositeName(prev))
                }
                placeholder="Ex.: Versão Inglês, Campanha Verão, Cliente X..."
                className="w-full min-w-0 px-2.5 py-1.5 text-base sm:text-xs font-medium text-[#F4F4F5] placeholder:text-zinc-500 bg-[#09090B] border border-[#27272A] focus:border-zinc-500 rounded-lg outline-none transition-colors"
              />
            </div>

            {/* Seletor de Layout ao vivo dentro do editor */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label
                htmlFor="editor-layout-select"
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#A1A1AA] shrink-0"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Layout:</span>
              </label>
              <select
                id="editor-layout-select"
                value={activeLayout.id}
                onChange={(e) => handleChangeLayout(e.target.value)}
                className="w-full min-w-0 px-2.5 py-1.5 text-base sm:text-xs font-medium text-[#F4F4F5] bg-[#09090B] border border-[#27272A] rounded-lg focus:border-zinc-500 outline-none cursor-pointer"
              >
                {COMPOSITE_LAYOUTS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Bandeja escura com Frente & Verso em Papel Branco (#FFFFFF) */}
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                {/* Página 1: Frente (Capa) */}
                <div className="sm:col-span-5 bg-white text-[#111111] border border-zinc-200 rounded-lg p-2.5 flex flex-col justify-between gap-2">
                  <CardBrandLogo size="mini" />

                  <InteractiveSlotBox
                    slot={slots[0]}
                    slotIdx={0}
                    activeSlotIndex={activeSlotIndex}
                    onSelect={setActiveSlotIndex}
                    onClear={handleClearSlot}
                    language={cardLanguage}
                    className={
                      activeLayout.id === 'digitals_polaroid'
                        ? 'p-1 border border-zinc-300 rounded bg-white aspect-[3/4]'
                        : 'aspect-[3/4]'
                    }
                  />

                  <div
                    className={`space-y-0.5 ${
                      activeLayout.id === 'editorial_asymmetric'
                        ? 'text-left'
                        : 'text-center'
                    }`}
                  >
                    <p
                      className={`text-[11px] font-semibold text-[#111111] truncate ${
                        activeLayout.id === 'high_fashion_minimal'
                          ? 'uppercase tracking-[0.14em] font-sans text-[10px]'
                          : activeLayout.id === 'commercial_grid'
                          ? 'font-sans font-bold'
                          : 'font-serif'
                      }`}
                    >
                      {talentDisplayName}
                    </p>
                    {showAgencyContact && (
                      <div className="pt-0.5 border-t border-zinc-200 text-[7.5px] leading-tight text-zinc-600 space-y-0.5">
                        <p className="truncate">{AGENCY_CONTACT.phone}</p>
                        <p className="truncate">{AGENCY_CONTACT.instagram}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Página 2: Verso Dinâmico */}
                <div className="sm:col-span-7 bg-white text-[#111111] border border-zinc-200 rounded-lg p-2.5 flex flex-col justify-between gap-2">
                  <CardBrandLogo size="mini" />

                  {/* Grade de Fotos do Verso conforme Layout */}
                  {activeLayout.id === 'high_fashion_minimal' ? (
                    <div className="grid grid-cols-2 gap-1.5 flex-1">
                      {[1, 2].map((slotIdx) => (
                        <InteractiveSlotBox
                          key={slotIdx}
                          slot={slots[slotIdx]}
                          slotIdx={slotIdx}
                          activeSlotIndex={activeSlotIndex}
                          onSelect={setActiveSlotIndex}
                          onClear={handleClearSlot}
                          language={cardLanguage}
                          className="aspect-[9/16]"
                          compact
                        />
                      ))}
                    </div>
                  ) : activeLayout.id === 'editorial_asymmetric' ? (
                    <div className="grid grid-cols-12 gap-1.5 flex-1">
                      <InteractiveSlotBox
                        slot={slots[1]}
                        slotIdx={1}
                        activeSlotIndex={activeSlotIndex}
                        onSelect={setActiveSlotIndex}
                        onClear={handleClearSlot}
                        language={cardLanguage}
                        className="col-span-7 aspect-[9/16]"
                        compact
                      />
                      <div className="col-span-5 grid grid-rows-2 gap-1.5">
                        {[2, 3].map((slotIdx) => (
                          <InteractiveSlotBox
                            key={slotIdx}
                            slot={slots[slotIdx]}
                            slotIdx={slotIdx}
                            activeSlotIndex={activeSlotIndex}
                            onSelect={setActiveSlotIndex}
                            onClear={handleClearSlot}
                            language={cardLanguage}
                            className="aspect-[4/5]"
                            compact
                          />
                        ))}
                      </div>
                    </div>
                  ) : activeLayout.id === 'commercial_grid' ? (
                    <div className="flex flex-col gap-1.5 flex-1">
                      <InteractiveSlotBox
                        slot={slots[1]}
                        slotIdx={1}
                        activeSlotIndex={activeSlotIndex}
                        onSelect={setActiveSlotIndex}
                        onClear={handleClearSlot}
                        language={cardLanguage}
                        className="aspect-[16/9]"
                        compact
                      />
                      <div className="grid grid-cols-2 gap-1.5 flex-1">
                        {[2, 3, 4, 5].map((slotIdx) => (
                          <InteractiveSlotBox
                            key={slotIdx}
                            slot={slots[slotIdx]}
                            slotIdx={slotIdx}
                            activeSlotIndex={activeSlotIndex}
                            onSelect={setActiveSlotIndex}
                            onClear={handleClearSlot}
                            language={cardLanguage}
                            className="aspect-[4/5]"
                            compact
                          />
                        ))}
                      </div>
                    </div>
                  ) : activeLayout.id === 'digitals_polaroid' ? (
                    <div className="grid grid-cols-2 grid-rows-2 gap-1.5 flex-1">
                      {[1, 2, 3, 4].map((slotIdx) => (
                        <InteractiveSlotBox
                          key={slotIdx}
                          slot={slots[slotIdx]}
                          slotIdx={slotIdx}
                          activeSlotIndex={activeSlotIndex}
                          onSelect={setActiveSlotIndex}
                          onClear={handleClearSlot}
                          language={cardLanguage}
                          className="aspect-[3/4] p-0.5 border border-zinc-300 rounded bg-white"
                          compact
                          footerCaption={
                            showDigitalCaptions
                              ? getSlotDisplayCaption(slots[slotIdx], cardLanguage)
                              : ''
                          }
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 grid-rows-2 gap-1.5 flex-1">
                      {[1, 2, 3, 4].map((slotIdx) => (
                        <InteractiveSlotBox
                          key={slotIdx}
                          slot={slots[slotIdx]}
                          slotIdx={slotIdx}
                          activeSlotIndex={activeSlotIndex}
                          onSelect={setActiveSlotIndex}
                          onClear={handleClearSlot}
                          language={cardLanguage}
                          className="aspect-[3/4]"
                          compact
                        />
                      ))}
                    </div>
                  )}

                  {/* Rodapé do Verso */}
                  <div className="border-t border-zinc-200 pt-1.5">
                    {selectedAttrs.length > 0 ? (
                      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-left text-[8.5px] leading-tight">
                        <div className="space-y-0.5 min-w-0">
                          {backColumns.left.map((a) => (
                            <p key={a.id} className="truncate text-zinc-600">
                              <span className="mr-1">{a.label}:</span>
                              <span className="font-semibold text-[#111111]">
                                {a.value}
                              </span>
                            </p>
                          ))}
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          {backColumns.right.map((a) => (
                            <p key={a.id} className="truncate text-zinc-600">
                              <span className="mr-1">{a.label}:</span>
                              <span className="font-semibold text-[#111111]">
                                {a.value}
                              </span>
                            </p>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-center text-[8.5px] text-zinc-500">
                        {cardLanguage === 'pt'
                          ? 'Selecione as medidas abaixo'
                          : 'Select measurements below'}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Toggles: Contatos + Legendas Digitals */}
            <div className="pt-2 border-t border-[#27272A] space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#F4F4F5]">
                    Exibir contatos da agência
                  </p>
                  <p className="text-[11px] text-[#A1A1AA] truncate">
                    {AGENCY_CONTACT.instagram} • {AGENCY_CONTACT.phone} •{' '}
                    {AGENCY_CONTACT.email}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showAgencyContact}
                  onClick={handleToggleAgencyContact}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    showAgencyContact
                      ? 'bg-[#FAFAFA] border-[#FAFAFA]'
                      : 'bg-[#09090B] border-[#27272A]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                      showAgencyContact
                        ? 'translate-x-4 bg-[#09090B]'
                        : 'translate-x-0.5 bg-zinc-400'
                    }`}
                  />
                </button>
              </div>

              {activeLayout.supportsCaptions && (
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#27272A]/60">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#F4F4F5]">
                      {cardLanguage === 'pt'
                        ? 'Legendas dos quadros (FRENTE / PERFIL / 3/4 / CORPO INTEIRO)'
                        : 'Legendas dos quadros (FRONT / PROFILE / 3/4 / FULL BODY)'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showDigitalCaptions}
                    onClick={() => {
                      setShowDigitalCaptions((prev) => !prev);
                      setIsCompositeDirty(true);
                    }}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                      showDigitalCaptions
                        ? 'bg-[#FAFAFA] border-[#FAFAFA]'
                        : 'bg-[#09090B] border-[#27272A]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                        showDigitalCaptions
                          ? 'translate-x-4 bg-[#09090B]'
                          : 'translate-x-0.5 bg-zinc-400'
                      }`}
                    />
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Bloco 2: Informações do Talento + Idioma + Sistema de Unidades */}
          <section className="bg-[#141417] border border-[#27272A] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#F4F4F5]">
                  Informações do talento
                </h2>
                <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                  {cardLanguage === 'pt'
                    ? 'Card renderizado 100% em português • Clique para incluir ou remover'
                    : 'Card renderizado 100% em inglês • Clique para incluir ou remover'}
                </p>
              </div>
            </div>

            {/* Seletor de Idioma do Card */}
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Idioma do Card
                </span>
                <span className="text-[10px] text-zinc-500">
                  {cardLanguage === 'pt' ? 'PT-BR' : 'EN-US'}
                </span>
              </div>

              <div
                role="group"
                aria-label="Idioma do Card"
                className="grid grid-cols-2 gap-1 bg-[#141417] p-1 rounded-lg border border-[#27272A]"
              >
                {[
                  { id: 'en', label: 'Inglês' },
                  { id: 'pt', label: 'Português' },
                ].map((langOpt) => {
                  const isActive = cardLanguage === langOpt.id;
                  return (
                    <button
                      key={langOpt.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        if (cardLanguage !== langOpt.id) {
                          setCardLanguage(langOpt.id);
                          setIsCompositeDirty(true);
                        }
                      }}
                      className={`px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer truncate ${
                        isActive
                          ? 'bg-[#FAFAFA] text-[#09090B] font-semibold'
                          : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                      }`}
                    >
                      {langOpt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Seletor de Sistema de Unidades */}
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Sistema de Unidades
                </span>
                <span className="text-[10px] text-zinc-500">
                  Conversão automática
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1 bg-[#141417] p-1 rounded-lg border border-[#27272A]">
                {[
                  { id: 'metric', label: 'Metric (cm/kg)' },
                  { id: 'imperial', label: 'Imperial (ft/lbs)' },
                  { id: 'dual', label: 'Dual (Ambos)' },
                ].map((opt) => {
                  const isActive = unitConfig.preset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => applyUnitPreset(opt.id)}
                      className={`px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer truncate ${
                        isActive
                          ? 'bg-[#FAFAFA] text-[#09090B] font-semibold'
                          : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Overrides granulares por tipo de unidade */}
              <div className="grid grid-cols-3 gap-2 pt-0.5">
                <label className="space-y-1">
                  <span className="block text-[10px] text-[#A1A1AA]">
                    Medidas
                  </span>
                  <select
                    value={unitConfig.length}
                    onChange={(e) =>
                      updateUnitOverride('length', e.target.value)
                    }
                    className="w-full px-2 py-1 text-base sm:text-[11px] font-medium text-[#F4F4F5] bg-[#141417] border border-[#27272A] rounded-md outline-none cursor-pointer"
                  >
                    <option value="cm">cm</option>
                    <option value="imperial">ft / in</option>
                    <option value="both">Ambos</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block text-[10px] text-[#A1A1AA]">Peso</span>
                  <select
                    value={unitConfig.weight}
                    onChange={(e) =>
                      updateUnitOverride('weight', e.target.value)
                    }
                    className="w-full px-2 py-1 text-base sm:text-[11px] font-medium text-[#F4F4F5] bg-[#141417] border border-[#27272A] rounded-md outline-none cursor-pointer"
                  >
                    <option value="kg">kg</option>
                    <option value="lbs">lbs</option>
                    <option value="both">Ambos</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block text-[10px] text-[#A1A1AA]">
                    Calçado
                  </span>
                  <select
                    value={unitConfig.shoes}
                    onChange={(e) =>
                      updateUnitOverride('shoes', e.target.value)
                    }
                    className="w-full px-2 py-1 text-base sm:text-[11px] font-medium text-[#F4F4F5] bg-[#141417] border border-[#27272A] rounded-md outline-none cursor-pointer"
                  >
                    <option value="BR">BR</option>
                    <option value="EU">EU</option>
                    <option value="US">US</option>
                    <option value="US_BR">US / BR</option>
                    <option value="US_EU">US / EU</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              {/* Selecionado */}
              <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#F4F4F5]">
                    Selecionado
                  </span>
                  <span className="text-[10px] text-[#A1A1AA] tabular-nums">
                    {selectedAttrs.length}
                  </span>
                </div>

                {selectedAttrs.length > 0 ? (
                  <div className="flex flex-col gap-1.5">
                    {selectedAttrs.map((attr) => (
                      <button
                        key={attr.id}
                        type="button"
                        onClick={() => moveToAvailable(attr)}
                        title="Mover para Disponibilidade"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-left text-[11px] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="text-[#A1A1AA] truncate">
                          {attr.label}
                          {attr.uiLabel &&
                            attr.label.toLowerCase() !== attr.uiLabel.toLowerCase() && (
                              <span className="text-[9.5px] text-zinc-500">
                                {' '}
                                ({attr.uiLabel})
                              </span>
                            )}
                        </span>
                        <span className="font-semibold text-[#F4F4F5] shrink-0">
                          {attr.value}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#A1A1AA] py-3 text-center">
                    Nenhum item selecionado
                  </p>
                )}
              </div>

              {/* Disponibilidade */}
              <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    Disponibilidade
                  </span>
                  <span className="text-[10px] text-[#A1A1AA] tabular-nums">
                    {availableAttrs.length}
                  </span>
                </div>

                {availableAttrs.length > 0 ? (
                  <div className="flex flex-col gap-1.5">
                    {availableAttrs.map((attr) => (
                      <button
                        key={attr.id}
                        type="button"
                        onClick={() => moveToSelected(attr)}
                        title="Mover para Selecionado"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-transparent border border-dashed border-[#27272A] hover:border-zinc-500 text-left text-[11px] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="text-[#A1A1AA] truncate">
                          {attr.label}
                          {attr.uiLabel &&
                            attr.label.toLowerCase() !== attr.uiLabel.toLowerCase() && (
                              <span className="text-[9.5px] text-zinc-500">
                                {' '}
                                ({attr.uiLabel})
                              </span>
                            )}
                        </span>
                        <span className="font-medium text-zinc-300 shrink-0">
                          {attr.value}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#A1A1AA] py-3 text-center">
                    Todos os dados incluídos
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Modal de Pré-Visualização do Composite */}
      {isPreviewModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setIsPreviewModalOpen(false)}
        >
          <div
            className="bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl shadow-2xl max-w-4xl w-[calc(100vw-2rem)] sm:w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#27272A]">
              <div>
                <h3 className="font-serif text-xl font-medium text-[#F4F4F5]">
                  Pré-visualização — {talentDisplayName}
                </h3>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  {activeLayout.label} • Frente e Verso ({filledCount}/
                  {activeLayout.totalSlots} fotos)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPreviewModalOpen(false)}
                aria-label="Fechar pré-visualização"
                className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-[#27272A]/60 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Pré-visualização Fiel em Papel Branco (#FFFFFF) — Frente e Verso */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Página 1 — Frente (Capa) */}
              <div className="bg-white text-[#111111] border border-zinc-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between shadow-lg">
                <div className="pt-1 pb-3">
                  <CardBrandLogo size="modal" />
                </div>

                <div
                  className={`w-full mx-auto overflow-hidden flex items-center justify-center ${
                    activeLayout.id === 'high_fashion_minimal'
                      ? 'max-w-[330px] aspect-[3/4] rounded-sm bg-zinc-100 border border-zinc-200'
                      : activeLayout.id === 'digitals_polaroid'
                      ? 'max-w-[295px] p-2.5 bg-white border border-zinc-300 rounded-md shadow-xs'
                      : 'max-w-[300px] aspect-[3/4] rounded-lg bg-zinc-100 border border-zinc-200'
                  }`}
                >
                  {activeLayout.id === 'digitals_polaroid' ? (
                    <div className="w-full space-y-2">
                      <div className="w-full aspect-[3/4] rounded-[3px] bg-zinc-100 overflow-hidden flex items-center justify-center">
                        {slots[0]?.imageUrl ? (
                          <CompositeSlotImage slot={slots[0]} />
                        ) : (
                          <span className="text-xs uppercase tracking-[0.22em] text-zinc-500">
                            {cardLanguage === 'pt' ? 'CAPA' : 'HEADSHOT'}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] font-semibold tracking-[0.25em] text-zinc-500 uppercase text-center">
                        {cardLanguage === 'pt' ? 'DIGITAIS' : 'DIGITALS'}
                      </p>
                    </div>
                  ) : slots[0]?.imageUrl ? (
                    <CompositeSlotImage slot={slots[0]} />
                  ) : (
                    <div className="text-center p-4">
                      <p className="font-serif text-xl tracking-[0.25em] text-[#111111] uppercase">
                        {activeTalent?.officeName || 'ÉVORA'}
                      </p>
                      <p className="text-[10px] tracking-[0.28em] text-zinc-500 uppercase mt-1">
                        {cardLanguage === 'pt' ? 'FOTO DE CAPA' : 'COVER PHOTO'}
                      </p>
                    </div>
                  )}
                </div>

                <div
                  className={`pt-5 space-y-2 ${
                    activeLayout.id === 'editorial_asymmetric'
                      ? 'text-left max-w-[300px] mx-auto w-full'
                      : 'text-center'
                  }`}
                >
                  <p
                    className={`text-2xl text-[#111111] ${
                      activeLayout.id === 'high_fashion_minimal'
                        ? 'font-sans text-xl font-medium uppercase tracking-[0.22em]'
                        : activeLayout.id === 'commercial_grid'
                        ? 'font-sans font-bold tracking-tight'
                        : 'font-serif font-medium tracking-wide'
                    }`}
                  >
                    {talentDisplayName}
                  </p>
                  {showAgencyContact && (
                    <div
                      className={`pt-2 border-t border-zinc-200 space-y-0.5 text-[11px] text-[#52525B] leading-relaxed ${
                        activeLayout.id === 'editorial_asymmetric'
                          ? ''
                          : 'w-48 mx-auto'
                      }`}
                    >
                      <p>{AGENCY_CONTACT.phone}</p>
                      <p>{AGENCY_CONTACT.email}</p>
                      <p>{AGENCY_CONTACT.instagram}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Página 2 — Verso */}
              <div className="bg-white text-[#111111] border border-zinc-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between shadow-lg">
                <div className="pt-1 pb-3">
                  <CardBrandLogo size="modal" />
                </div>

                {renderPreviewBackSlots()}

                <div className="mt-5 pt-4 border-t border-zinc-200">
                  {selectedAttrs.length > 0 ? (
                    activeLayout.id === 'high_fashion_minimal' ? (
                      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[#111111]">
                        {selectedAttrs.map((a) => (
                          <span key={a.id} className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
                            <span className="text-[#52525B]">{a.label}:</span>
                            <strong className="font-semibold">{a.value}</strong>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-x-5 gap-y-1.5 text-left text-xs leading-relaxed">
                        <div className="space-y-1 min-w-0">
                          {backColumns.left.map((a) => (
                            <p key={a.id} className="text-[#52525B] truncate">
                              <span className="mr-1.5">{a.label}:</span>
                              <strong className="font-semibold text-[#111111]">
                                {a.value}
                              </strong>
                            </p>
                          ))}
                        </div>
                        <div className="space-y-1 min-w-0">
                          {backColumns.right.map((a) => (
                            <p key={a.id} className="text-[#52525B] truncate">
                              <span className="mr-1.5">{a.label}:</span>
                              <strong className="font-semibold text-[#111111]">
                                {a.value}
                              </strong>
                            </p>
                          ))}
                        </div>
                      </div>
                    )
                  ) : (
                    <p className="text-center text-xs text-zinc-500">
                      {cardLanguage === 'pt'
                        ? 'Nenhuma medida selecionada'
                        : 'No measurements selected'}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsPreviewModalOpen(false);
                  setIsExportModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-transparent hover:bg-[#27272A]/60 border border-[#27272A] text-[#F4F4F5] text-xs font-medium rounded-xl transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[#A1A1AA]" />
                <span>Exportar / Enviar</span>
              </button>

              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={() => setIsPreviewModalOpen(false)}
                  className="px-4 py-2 bg-transparent hover:bg-[#27272A]/60 border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] text-xs font-medium rounded-xl transition-colors cursor-pointer"
                >
                  Fechar
                </button>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSaveComposite}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-60 text-[#09090B] text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSaving ? 'Salvando...' : 'Salvar Composite'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Input oculto para importar layout JSON */}
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportLayoutJson}
        className="hidden"
      />

      {/* Modal Exportar / Enviar */}
      {isExportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setIsExportModalOpen(false)}
        >
          <div
            className="bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl shadow-2xl max-w-xl w-[calc(100vw-2rem)] sm:w-full p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#27272A]">
              <div className="border-l-2 border-[#FAFAFA] pl-3.5">
                <h3 className="font-serif text-xl font-medium text-[#F4F4F5]">
                  Exportar &amp; Enviar
                </h3>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  {talentDisplayName} • {activeLayout.shortLabel} ({filledCount}/
                  {activeLayout.totalSlots} fotos)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                aria-label="Fechar modal de exportação"
                className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-[#27272A]/60 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Seção 1: Salvar para você (Download) */}
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Salvar para você (Download)
              </p>

              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={Boolean(exportBusyKey)}
                  onClick={() => handleDownloadAction('pdf')}
                  className="w-full px-4 py-3 rounded-xl bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-left flex items-center justify-between gap-3 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileDown className="w-4 h-4 text-[#F4F4F5] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F4F4F5]">
                        Exportar PDF (Frente e Verso)
                      </p>
                      <p className="text-[11px] text-[#A1A1AA]">
                        Documento A5 (2 páginas) pronto para envio e impressão
                      </p>
                    </div>
                  </div>
                  {exportBusyKey === 'pdf' && (
                    <Loader2 className="w-4 h-4 animate-spin text-[#F4F4F5] shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={Boolean(exportBusyKey)}
                  onClick={() => handleDownloadAction('png')}
                  className="w-full px-4 py-3 rounded-xl bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-left flex items-center justify-between gap-3 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Download className="w-4 h-4 text-[#F4F4F5] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F4F4F5]">
                        Baixar PNG (Alta Resolução)
                      </p>
                      <p className="text-[11px] text-[#A1A1AA]">
                        Imagem horizontal Frente + Verso em alta definição
                      </p>
                    </div>
                  </div>
                  {exportBusyKey === 'png' && (
                    <Loader2 className="w-4 h-4 animate-spin text-[#F4F4F5] shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={Boolean(exportBusyKey)}
                  onClick={() => handleDownloadAction('split')}
                  className="w-full px-4 py-3 rounded-xl bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-left flex items-center justify-between gap-3 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileDown className="w-4 h-4 text-[#F4F4F5] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F4F4F5]">
                        Baixar Frente e Verso separados (2 PNGs)
                      </p>
                      <p className="text-[11px] text-[#A1A1AA]">
                        2 arquivos PNG individuais em alta resolução
                      </p>
                    </div>
                  </div>
                  {exportBusyKey === 'split' && (
                    <Loader2 className="w-4 h-4 animate-spin text-[#F4F4F5] shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={Boolean(exportBusyKey)}
                  onClick={() => handleDownloadAction('jpg')}
                  className="w-full px-4 py-3 rounded-xl bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-left flex items-center justify-between gap-3 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Download className="w-4 h-4 text-[#F4F4F5] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F4F4F5]">
                        Baixar JPG (Leve para WhatsApp / E-mail)
                      </p>
                      <p className="text-[11px] text-[#A1A1AA]">
                        Arquivo otimizado e leve para envio rápido a clientes
                      </p>
                    </div>
                  </div>
                  {exportBusyKey === 'jpg' && (
                    <Loader2 className="w-4 h-4 animate-spin text-[#F4F4F5] shrink-0" />
                  )}
                </button>
              </div>

              {/* Preset JSON */}
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportPresetJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-transparent border border-[#27272A] hover:border-zinc-500 text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>Exportar layout (.json)</span>
                </button>
                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-transparent border border-[#27272A] hover:border-zinc-500 text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Importar layout (.json)</span>
                </button>
              </div>
            </div>

            {/* Seção 2: Enviar para Clientes e Agências */}
            <div className="space-y-2.5 pt-4 border-t border-[#27272A]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Enviar para Clientes e Agências
                </p>
                {savedCompositeUrl && !isCompositeDirty && (
                  <span className="text-[10px] text-emerald-400">
                    Link hospedado pronto
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={Boolean(exportBusyKey)}
                  onClick={handleShareWhatsApp}
                  className="px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] hover:border-zinc-500 flex items-center justify-between gap-2 text-xs font-medium text-[#F4F4F5] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-emerald-400" />
                    <span>Enviar via WhatsApp</span>
                  </span>
                  {exportBusyKey === 'whatsapp' && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={Boolean(exportBusyKey)}
                  onClick={handleShareEmail}
                  className="px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] hover:border-zinc-500 flex items-center justify-between gap-2 text-xs font-medium text-[#F4F4F5] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#A1A1AA]" />
                    <span>Enviar por E-mail</span>
                  </span>
                  {exportBusyKey === 'email' && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={Boolean(exportBusyKey)}
                  onClick={handleCopyCompositeLink}
                  className="px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] hover:border-zinc-500 flex items-center justify-between gap-2 text-xs font-medium text-[#F4F4F5] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    {copiedLink ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4 text-[#A1A1AA]" />
                    )}
                    <span>
                      {copiedLink ? 'Link copiado!' : 'Copiar link do Composite'}
                    </span>
                  </span>
                  {exportBusyKey === 'copy' && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                </button>

                {supportsNativeShare && (
                  <button
                    type="button"
                    disabled={Boolean(exportBusyKey)}
                    onClick={handleNativeShare}
                    className="px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] hover:border-zinc-500 flex items-center justify-between gap-2 text-xs font-medium text-[#F4F4F5] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Share2 className="w-4 h-4 text-[#A1A1AA]" />
                      <span>Compartilhar nativo</span>
                    </span>
                    {exportBusyKey === 'native' && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                  </button>
                )}
              </div>

              {pendingShareLink && (
                <a
                  href={pendingShareLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-emerald-400 hover:underline pt-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{pendingShareLink.label}</span>
                </a>
              )}
            </div>

            <div className="pt-3 border-t border-[#27272A] flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#A1A1AA] truncate">
                {showAgencyContact
                  ? `Com rodapé: ${AGENCY_CONTACT.instagram}`
                  : 'Sem contatos da agência (White-label)'}
              </span>
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="px-4 py-2 bg-transparent hover:bg-[#27272A]/60 border border-[#27272A] text-[#F4F4F5] text-xs font-medium rounded-xl transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Trocar Talento */}
      <CompoMakeModal
        isOpen={isSwitchModalOpen}
        onClose={() => setIsSwitchModalOpen(false)}
        customTalents={talents}
        initialTalent={activeTalent}
        initialTalentName={talentDisplayName}
        initialDesign={activeLayout.id}
        mode="switch"
        onSelectTalent={handleSwitchTalent}
      />

      {/* Modal Galeria Completa do Talento */}
      <CompoMakeGalleryPickerModal
        isOpen={isGalleryPickerOpen}
        onClose={() => setIsGalleryPickerOpen(false)}
        talentDisplayName={talentDisplayName}
        gallery={talentGallery}
        slots={slots}
        activeSlotIndex={activeSlotIndex}
        onSelectSlot={setActiveSlotIndex}
        onSelectPhoto={(item) =>
          handleAssignGalleryPhoto(item.url, {
            showFeedback: true,
            closePicker: true,
          })
        }
      />
    </div>
  );
}
