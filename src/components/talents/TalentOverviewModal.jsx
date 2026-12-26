import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  X,
  User,
  Calendar,
  Activity,
  FileSignature,
  Plane,
  LayoutGrid,
  Camera,
  Video,
  FileText,
  Trash2,
  Pencil,
  Image as ImageIcon,
  Download,
  FileDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  CheckCircle2,
  Clock,
  ClipboardList,
  AlertTriangle,
  RotateCcw,
  Lock,
  Package,
  Plus,
  MapPin,
  Briefcase,
} from 'lucide-react';
import {
  STATUS_BADGE_MAP,
  formatTitleCase,
  getTalentInitials,
} from './TalentCard';
import TalentInfoTab from './TalentInfoTab';
import TalentPhotosManager, {
  collectTalentPhotos,
} from './TalentPhotosManager';
import TalentCuratedPolasTab, {
  extractCuratedPolas,
} from './TalentCuratedPolasTab';
import TalentCompositesTab from './TalentCompositesTab';
import TalentPolasTab from './TalentPolasTab';
import TalentVideosTab, { extractTalentVideos } from './TalentVideosTab';
import TalentContractsTab from './TalentContractsTab';
import TalentFlightsTab from './TalentFlightsTab';
import TalentDocsTab, { extractTalentDocuments } from './TalentDocsTab';
import { extractTalentContracts } from '../../utils/talentContractsUtils';
import { POLA_SLOT_DEFS } from '../../services/talentUpdatesService';
import SmartImage from '../ui/SmartImage';
import SlidingIndicator, { useSlidingIndicator } from '../ui/SlidingIndicator';
import {
  formatActivityDateTime,
  subscribeToTalentActivityLogs,
} from '../../services/auditLogService';
import ActivityActionBadge from '../dashboard/ActivityActionBadge';
import { formatRemainingDeleteTime } from '../../services/talentsService';
import { auth } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { stripEmojis } from '../../utils/fichaValidation';
import {
  exportSavedCompositeJpg,
  exportSavedCompositePdf,
  exportSavedCompositePng,
} from '../../utils/compositeExporter';
import { resolveCompositeName } from '../../utils/compositeNaming';
import { Skeleton } from '../ui/Skeleton';
import LightboxZoomControls from '../ui/LightboxZoomControls';
import { useImageZoom } from '../../hooks/useImageZoom';
import EventDetailModal from '../calendar/modals/EventDetailModal';
import {
  createCalendarEvent,
  deleteCalendarEvent,
  extractLegacyTalentAgendaEvents,
  isFlightCalendarEvent,
  subscribeToTalentCalendarEvents,
  updateCalendarEvent,
} from '../../services/calendarEventsService';
import {
  SLIDE_OVER_BACKDROP_CLASS,
  SLIDE_OVER_PANEL_MOTION_CLASS,
  useSlideOverDrawer,
} from '../../hooks/useSlideOverDrawer';

export const OVERVIEW_SECTIONS = [
  { id: 'Info', key: 'info', label: 'Info', icon: User },
  { id: 'Fotos', key: 'fotos', label: 'Fotos', icon: ImageIcon },
  { id: 'Polas', key: 'polas', label: 'Polas', icon: Camera },
  { id: 'Compo', key: 'compo', label: 'Compo', icon: LayoutGrid },
  { id: 'Video', key: 'video', label: 'Video', icon: Video },
  { id: 'Registro', key: 'registro', label: 'Registro', icon: ClipboardList },
  { id: 'Agenda', key: 'agenda', label: 'Agenda', icon: Calendar },
  { id: 'Atividades', key: 'atividades', label: 'Atividades', icon: Activity },
  { id: 'Contratos', key: 'contratos', label: 'Contratos', icon: FileSignature },
  { id: 'Voos', key: 'voos', label: 'Voos', icon: Plane },
  { id: 'Docs', key: 'docs', label: 'Docs', icon: FileText },
];

const VALID_OVERVIEW_TAB_IDS = new Set(OVERVIEW_SECTIONS.map((s) => s.id));

function normalizeOverviewTab(tab) {
  if (!tab) return 'Info';
  if (tab === 'Book') return 'Fotos';
  if (tab === 'Snaps') return 'Polas';
  if (tab === 'Vôos') return 'Voos';
  return VALID_OVERVIEW_TAB_IDS.has(tab) ? tab : 'Info';
}

const EMPTY_DESCRIPTIONS = {
  agenda: 'Nenhum compromisso, casting ou job agendado no momento.',
  atividades: 'Nenhuma atividade recente registrada para este talento.',
  contratos: 'Nenhum contrato ou termo vinculado até o momento.',
  voos: 'Nenhuma reserva aérea cadastrada para este talento.',
  compo: 'Nenhum composite salvo ainda. Crie um layout personalizado no CompositeMaker.',
  video: 'Nenhum showreel ou vídeo cadastrado ainda.',
  docs: 'Nenhum documento anexado ao prontuário do talento.',
};

function formatDatePtBr(isoString) {
  if (!isoString) return 'Sem data';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Sem data';
  return date.toLocaleDateString('pt-BR');
}

function buildTalentPolaGroups(talent, excludedUrls = new Set()) {
  if (!talent) return { groups: [], flatItems: [] };

  const usedInHistory = new Set();
  const groups = [];

  if (Array.isArray(talent.polaHistory) && talent.polaHistory.length > 0) {
    const sortedHistory = [...talent.polaHistory].sort((a, b) => {
      const msA = Date.parse(a?.date || '') || 0;
      const msB = Date.parse(b?.date || '') || 0;
      return msB - msA;
    });

    sortedHistory.forEach((entry, idx) => {
      const items = [];
      if (entry?.slots && typeof entry.slots === 'object') {
        POLA_SLOT_DEFS.forEach((def) => {
          const url = entry.slots[def.key];
          if (url && typeof url === 'string') {
            const clean = url.trim();
            if (!clean || excludedUrls.has(clean)) return;
            usedInHistory.add(clean);
            items.push({
              id: `${entry.id || idx}-${def.key}`,
              url: clean,
              label: def.label,
              tag: def.label,
            });
          }
        });
      }

      if (Array.isArray(entry?.urls)) {
        entry.urls.forEach((u, uIdx) => {
          if (!u || typeof u !== 'string') return;
          const clean = u.trim();
          if (!clean || excludedUrls.has(clean)) return;
          if (items.some((i) => i.url === clean)) return;
          usedInHistory.add(clean);
          items.push({
            id: `${entry.id || idx}-url-${uIdx}`,
            url: clean,
            label: `Pola #${items.length + 1}`,
            tag: `Pola #${items.length + 1}`,
          });
        });
      }

      if (items.length > 0) {
        groups.push({
          id: entry.id || `history-${idx}`,
          dateLabel: formatDatePtBr(entry.date),
          notes: entry.notes || '',
          items,
        });
      }
    });
  }

  // Fallback compatível para array plano `polas`, `polaSlots` ou `overview.snaps`
  const fallbackItems = [];
  const seenFallback = new Set(usedInHistory);

  const pushFallback = (url, label) => {
    if (!url || typeof url !== 'string') return;
    const clean = url.trim();
    if (!clean || seenFallback.has(clean) || excludedUrls.has(clean)) return;
    seenFallback.add(clean);
    fallbackItems.push({
      id: `fallback-${fallbackItems.length}`,
      url: clean,
      label: label || `Pola #${fallbackItems.length + 1}`,
      tag: label || `Pola #${fallbackItems.length + 1}`,
    });
  };

  if (talent.polaSlots && typeof talent.polaSlots === 'object') {
    POLA_SLOT_DEFS.forEach((def) => {
      pushFallback(talent.polaSlots[def.key], def.label);
    });
  }

  if (Array.isArray(talent.polas)) {
    talent.polas.forEach((p, idx) => {
      if (typeof p === 'string') {
        pushFallback(p, `Pola #${idx + 1}`);
      } else if (p?.url) {
        pushFallback(p.url, p.angle || `Pola #${idx + 1}`);
      }
    });
  }

  if (Array.isArray(talent.registroPolas)) {
    talent.registroPolas.forEach((p, idx) => {
      if (typeof p === 'string') {
        pushFallback(p, `Pola #${idx + 1}`);
      } else if (p?.url) {
        pushFallback(p.url, p.angle || `Pola #${idx + 1}`);
      }
    });
  }

  if (Array.isArray(talent.overview?.snaps)) {
    talent.overview.snaps.forEach((s, idx) => {
      pushFallback(s?.url, s?.title || `Pola #${idx + 1}`);
    });
  }

  if (fallbackItems.length > 0) {
    groups.push({
      id: 'legacy-polas',
      dateLabel: talent.lastPolasUpdateAtIso
        ? formatDatePtBr(talent.lastPolasUpdateAtIso)
        : 'Polas registradas',
      notes: '',
      items: fallbackItems,
    });
  }

  const flatItems = groups.flatMap((g) => g.items);
  return { groups, flatItems };
}

export default function TalentOverviewModal({
  talent: talentProp,
  initialTab = 'Info',
  pendingUpdatesForTalent = [],
  onReviewPendingPolas,
  onClose,
  onOpenCompoMake,
  onOpenPackages,
  onSharePolas,
  onEditTalent,
  onActivateTalent,
  onRequestDelete,
  onCancelDeletion,
  onConfirmDeletion,
}) {
  const navigate = useNavigate();
  const { user, isAdmin, authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState(() =>
    normalizeOverviewTab(initialTab)
  );
  const [lightboxState, setLightboxState] = useState(null);
  const [compoLightboxView, setCompoLightboxView] = useState('spread');
  const [compoExportBusy, setCompoExportBusy] = useState('');
  const [compoExportError, setCompoExportError] = useState('');
  const [isDownloadingLightbox, setIsDownloadingLightbox] = useState(false);
  const [isActivating, setIsActivating] = useState(false);
  const [deletionActionLoading, setDeletionActionLoading] = useState(null);
  const [isPermanentDeleteModalOpen, setIsPermanentDeleteModalOpen] =
    useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [remainingDeleteLabel, setRemainingDeleteLabel] = useState(() =>
    formatRemainingDeleteTime(talentProp?.scheduledDeleteAt)
  );
  const [locallyDeletedPolaUrls, setLocallyDeletedPolaUrls] = useState(
    () => new Set()
  );
  const [locallyAddedCuratedPolas, setLocallyAddedCuratedPolas] = useState([]);
  const [locallyDeletedCuratedPolaUrls, setLocallyDeletedCuratedPolaUrls] =
    useState(() => new Set());
  const [locallyDeletedCompoUrls, setLocallyDeletedCompoUrls] = useState(
    () => new Set()
  );
  const [locallyRenamedCompos, setLocallyRenamedCompos] = useState({});
  const [locallyAddedVideos, setLocallyAddedVideos] = useState([]);
  const [locallyDeletedVideoIds, setLocallyDeletedVideoIds] = useState(
    () => new Set()
  );
  const [locallyAddedContracts, setLocallyAddedContracts] = useState([]);
  const [locallyDeletedContractIds, setLocallyDeletedContractIds] = useState(
    () => new Set()
  );
  const [locallyAddedDocs, setLocallyAddedDocs] = useState([]);
  const [locallyDeletedDocIds, setLocallyDeletedDocIds] = useState(
    () => new Set()
  );
  const [isInnerModalOpen, setIsInnerModalOpen] = useState(false);
  const [talentLogs, setTalentLogs] = useState([]);
  const [talentLogsLoading, setTalentLogsLoading] = useState(false);
  const [talentCalendarEvents, setTalentCalendarEvents] = useState([]);
  const [talentCalendarLoading, setTalentCalendarLoading] = useState(false);
  const [agendaModalState, setAgendaModalState] = useState({
    isOpen: false,
    mode: 'view',
    event: null,
  });

  const {
    isMounted,
    drawerState,
    activeData: talent,
    requestClose,
  } = useSlideOverDrawer({
    isOpen: Boolean(talentProp),
    data: talentProp,
    onClose,
    suppressEscape: Boolean(
      lightboxState ||
        isPermanentDeleteModalOpen ||
        agendaModalState.isOpen ||
        isInnerModalOpen
    ),
  });
  const tabsScrollRef = useRef(null);
  const tabsScrubberTrackRef = useRef(null);
  const tabsDragStateRef = useRef({
    isPointerDown: false,
    isDragging: false,
    startX: 0,
    startScrollLeft: 0,
    pointerId: null,
    suppressClick: false,
  });
  const tabsScrubberDragRef = useRef({
    isDragging: false,
    pointerId: null,
    startX: 0,
    startScrollLeft: 0,
  });
  const [isTabsDragging, setIsTabsDragging] = useState(false);
  const [isScrubberDragging, setIsScrubberDragging] = useState(false);
  const [tabsScrollState, setTabsScrollState] = useState({
    canScrollLeft: false,
    canScrollRight: false,
    isOverflowing: false,
    thumbWidthPct: 100,
    thumbLeftPct: 0,
    scrollProgressPct: 0,
  });

  const updateTabsScrollState = useCallback(() => {
    const el = tabsScrollRef.current;
    if (!el) return;
    const { scrollWidth, clientWidth, scrollLeft } = el;
    const maxScroll = Math.max(0, scrollWidth - clientWidth);
    const isOverflowing = maxScroll > 2;
    const canScrollLeft = scrollLeft > 2;
    const canScrollRight = scrollLeft < maxScroll - 2;
    const rawThumbWidthPct =
      scrollWidth > 0 ? (clientWidth / scrollWidth) * 100 : 100;
    const thumbWidthPct = isOverflowing
      ? Math.min(100, Math.max(14, rawThumbWidthPct))
      : 100;
    const progress =
      isOverflowing && maxScroll > 0
        ? Math.min(1, Math.max(0, scrollLeft / maxScroll))
        : 0;
    const thumbLeftPct = isOverflowing
      ? progress * (100 - thumbWidthPct)
      : 0;
    const scrollProgressPct = Math.round(progress * 100);

    setTabsScrollState((prev) =>
      prev.canScrollLeft === canScrollLeft &&
      prev.canScrollRight === canScrollRight &&
      prev.isOverflowing === isOverflowing &&
      Math.abs(prev.thumbWidthPct - thumbWidthPct) < 0.05 &&
      Math.abs(prev.thumbLeftPct - thumbLeftPct) < 0.05 &&
      prev.scrollProgressPct === scrollProgressPct
        ? prev
        : {
            canScrollLeft,
            canScrollRight,
            isOverflowing,
            thumbWidthPct,
            thumbLeftPct,
            scrollProgressPct,
          }
    );
  }, []);

  useEffect(() => {
    const el = tabsScrollRef.current;
    if (!el) return undefined;

    updateTabsScrollState();
    const rafId = requestAnimationFrame(updateTabsScrollState);

    const handleWheel = (event) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        el.scrollLeft += event.deltaY;
        event.preventDefault();
      }
    };

    el.addEventListener('scroll', updateTabsScrollState, { passive: true });
    el.addEventListener('wheel', handleWheel, { passive: false });

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateTabsScrollState);
      resizeObserver.observe(el);
    } else {
      window.addEventListener('resize', updateTabsScrollState);
    }

    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', updateTabsScrollState);
      el.removeEventListener('wheel', handleWheel);
      if (resizeObserver) {
        resizeObserver.disconnect();
      } else {
        window.removeEventListener('resize', updateTabsScrollState);
      }
    };
  }, [talent?.id, activeTab, updateTabsScrollState]);

  useEffect(() => {
    const el = tabsScrollRef.current;
    if (!el || tabsDragStateRef.current.isDragging) return;
    const activeButton = el.querySelector('[data-drawer-tab="active"]');
    if (activeButton && typeof activeButton.scrollIntoView === 'function') {
      activeButton.scrollIntoView({
        behavior: 'smooth',
        inline: 'nearest',
        block: 'nearest',
      });
    }
  }, [activeTab, talent?.id]);

  const handleTabsPointerDown = (event) => {
    if (event.button !== 0 || event.pointerType === 'touch') return;
    const el = tabsScrollRef.current;
    if (!el) return;
    tabsDragStateRef.current = {
      isPointerDown: true,
      isDragging: false,
      startX: event.clientX,
      startScrollLeft: el.scrollLeft,
      pointerId: event.pointerId,
      suppressClick: false,
    };
  };

  const handleTabsPointerMove = (event) => {
    const drag = tabsDragStateRef.current;
    if (!drag.isPointerDown) return;
    const el = tabsScrollRef.current;
    if (!el) return;
    const deltaX = event.clientX - drag.startX;
    if (!drag.isDragging) {
      if (Math.abs(deltaX) < 6) return;
      drag.isDragging = true;
      drag.suppressClick = true;
      setIsTabsDragging(true);
      try {
        el.setPointerCapture?.(event.pointerId);
      } catch {
        // ignore if pointer capture is unavailable
      }
    }
    el.scrollLeft = drag.startScrollLeft - deltaX;
  };

  const handleTabsPointerEnd = (event) => {
    const drag = tabsDragStateRef.current;
    if (!drag.isPointerDown) return;
    const el = tabsScrollRef.current;
    if (drag.isDragging) {
      try {
        if (el && drag.pointerId !== null) {
          el.releasePointerCapture?.(drag.pointerId);
        }
      } catch {
        // ignore
      }
      setIsTabsDragging(false);
      setTimeout(() => {
        tabsDragStateRef.current.suppressClick = false;
      }, 0);
    }
    drag.isPointerDown = false;
    drag.isDragging = false;
    drag.pointerId = null;
  };

  const handleTabsClickCapture = (event) => {
    if (tabsDragStateRef.current.suppressClick) {
      event.preventDefault();
      event.stopPropagation();
      tabsDragStateRef.current.suppressClick = false;
    }
  };

  const scrollTabsBy = (direction) => {
    tabsScrollRef.current?.scrollBy({
      left: direction * 200,
      behavior: 'smooth',
    });
  };

  const handleScrubberTrackPointerDown = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();

    const el = tabsScrollRef.current;
    const track = tabsScrubberTrackRef.current;
    if (!el || !track) return;

    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;

    const rect = track.getBoundingClientRect();
    const thumbWidthPx = (tabsScrollState.thumbWidthPct / 100) * rect.width;
    const usableTrackWidth = Math.max(1, rect.width - thumbWidthPx);
    const clickOffset = event.clientX - rect.left - thumbWidthPx / 2;
    const progress = Math.min(1, Math.max(0, clickOffset / usableTrackWidth));
    const nextScrollLeft = progress * maxScroll;

    el.scrollLeft = nextScrollLeft;
    tabsScrubberDragRef.current = {
      isDragging: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: nextScrollLeft,
    };
    setIsScrubberDragging(true);
    try {
      track.setPointerCapture?.(event.pointerId);
    } catch {
      // ignore if pointer capture is unavailable
    }
  };

  const handleScrubberThumbPointerDown = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();

    const el = tabsScrollRef.current;
    if (!el) return;

    tabsScrubberDragRef.current = {
      isDragging: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: el.scrollLeft,
    };
    setIsScrubberDragging(true);
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // ignore if pointer capture is unavailable
    }
  };

  const handleScrubberPointerMove = (event) => {
    const drag = tabsScrubberDragRef.current;
    if (!drag.isDragging) return;

    const el = tabsScrollRef.current;
    const track = tabsScrubberTrackRef.current;
    if (!el || !track) return;

    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;

    const rect = track.getBoundingClientRect();
    const thumbWidthPx = (tabsScrollState.thumbWidthPct / 100) * rect.width;
    const usableTrackWidth = Math.max(1, rect.width - thumbWidthPx);
    const deltaX = event.clientX - drag.startX;
    const scrollDelta = (deltaX / usableTrackWidth) * maxScroll;

    el.scrollLeft = Math.min(
      maxScroll,
      Math.max(0, drag.startScrollLeft + scrollDelta)
    );
  };

  const handleScrubberPointerEnd = (event) => {
    const drag = tabsScrubberDragRef.current;
    if (!drag.isDragging) return;

    try {
      if (drag.pointerId !== null) {
        event.currentTarget.releasePointerCapture?.(drag.pointerId);
      }
    } catch {
      // ignore
    }

    tabsScrubberDragRef.current = {
      isDragging: false,
      pointerId: null,
      startX: 0,
      startScrollLeft: 0,
    };
    setIsScrubberDragging(false);
  };

  useEffect(() => {
    setActiveTab(normalizeOverviewTab(initialTab));
    setLightboxState(null);
    setIsActivating(false);
    setDeletionActionLoading(null);
    setIsPermanentDeleteModalOpen(false);
    setDeleteConfirmInput('');
    setLocallyDeletedPolaUrls(new Set());
    setLocallyAddedCuratedPolas([]);
    setLocallyDeletedCuratedPolaUrls(new Set());
    setLocallyDeletedCompoUrls(new Set());
    setLocallyRenamedCompos({});
    setLocallyAddedVideos([]);
    setLocallyDeletedVideoIds(new Set());
    setLocallyAddedContracts([]);
    setLocallyDeletedContractIds(new Set());
    setLocallyAddedDocs([]);
    setLocallyDeletedDocIds(new Set());
    setIsInnerModalOpen(false);
  }, [talent?.id, initialTab]);

  useEffect(() => {
    setLocallyDeletedPolaUrls(new Set());
    setLocallyDeletedCuratedPolaUrls(new Set());
    setLocallyDeletedCompoUrls(new Set());
    setLocallyRenamedCompos({});
    setLocallyAddedVideos([]);
    setLocallyDeletedVideoIds(new Set());
    setLocallyAddedContracts([]);
    setLocallyDeletedContractIds(new Set());
    setLocallyAddedDocs([]);
    setLocallyDeletedDocIds(new Set());
  }, [talent?.updatedAtIso]);

  useEffect(() => {
    if (talent?.isDeleted !== true || !talent?.scheduledDeleteAt) return undefined;
    const syncRemaining = () => {
      setRemainingDeleteLabel(
        formatRemainingDeleteTime(talent.scheduledDeleteAt)
      );
    };
    syncRemaining();
    const timer = setInterval(syncRemaining, 30000);
    return () => clearInterval(timer);
  }, [talent?.isDeleted, talent?.scheduledDeleteAt]);

  useEffect(() => {
    if (authLoading) return undefined;
    if (!talent?.id || !user || !auth.currentUser) {
      setTalentLogs([]);
      setTalentLogsLoading(false);
      return undefined;
    }

    setTalentLogsLoading(true);
    const unsub = subscribeToTalentActivityLogs(
      talent.id,
      (items) => {
        setTalentLogs(items);
        setTalentLogsLoading(false);
      },
      () => {
        setTalentLogsLoading(false);
      },
      80
    );

    return () => unsub();
  }, [talent?.id, user?.uid, authLoading]);

  useEffect(() => {
    if (authLoading) return undefined;
    if (!talent?.id || !user || !auth.currentUser) {
      setTalentCalendarEvents([]);
      setTalentCalendarLoading(false);
      return undefined;
    }

    setTalentCalendarLoading(true);
    const unsub = subscribeToTalentCalendarEvents(
      talent.id,
      (items) => {
        setTalentCalendarEvents(Array.isArray(items) ? items : []);
        setTalentCalendarLoading(false);
      },
      () => {
        setTalentCalendarLoading(false);
      }
    );
    return () => unsub();
  }, [talent?.id, user?.uid, authLoading]);

  const mergedAgendaEvents = useMemo(() => {
    if (!talent) return [];
    const legacy = extractLegacyTalentAgendaEvents([talent]);
    const combined = [...talentCalendarEvents, ...legacy];
    return combined.sort((a, b) => {
      const isoA = a.dateIso || '9999-99-99';
      const isoB = b.dateIso || '9999-99-99';
      if (isoA !== isoB) return isoA.localeCompare(isoB);
      return String(a.startTime || '').localeCompare(String(b.startTime || ''));
    });
  }, [talent, talentCalendarEvents]);

  useEffect(() => {
    if (!talent) return;
    const handleKeyDown = (event) => {
      if (lightboxState) {
        if (event.key === 'Escape') {
          event.stopPropagation();
          setLightboxState(null);
        } else if (event.key === 'ArrowLeft') {
          navigateLightbox(-1);
        } else if (event.key === 'ArrowRight') {
          navigateLightbox(1);
        }
        return;
      }

      if (isPermanentDeleteModalOpen) {
        if (event.key === 'Escape' && deletionActionLoading !== 'confirm') {
          event.stopPropagation();
          setIsPermanentDeleteModalOpen(false);
          setDeleteConfirmInput('');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    talent,
    lightboxState,
    isPermanentDeleteModalOpen,
    deletionActionLoading,
  ]);

  const allTalentPhotos = useMemo(() => collectTalentPhotos(talent), [talent]);
  const curatedPolasList = useMemo(
    () =>
      extractCuratedPolas(talent, {
        addedItems: locallyAddedCuratedPolas,
        deletedUrls: locallyDeletedCuratedPolaUrls,
      }),
    [talent, locallyAddedCuratedPolas, locallyDeletedCuratedPolaUrls]
  );
  const { groups: polaGroups, flatItems: allPolasFlat } = useMemo(
    () => buildTalentPolaGroups(talent, locallyDeletedPolaUrls),
    [talent, locallyDeletedPolaUrls]
  );

  const talentVideos = useMemo(
    () =>
      extractTalentVideos(talent, {
        addedItems: locallyAddedVideos,
        deletedIds: locallyDeletedVideoIds,
      }),
    [talent, locallyAddedVideos, locallyDeletedVideoIds]
  );

  const talentContracts = useMemo(
    () =>
      extractTalentContracts(talent, {
        addedItems: locallyAddedContracts,
        deletedIds: locallyDeletedContractIds,
      }),
    [talent, locallyAddedContracts, locallyDeletedContractIds]
  );

  const talentDocuments = useMemo(
    () =>
      extractTalentDocuments(talent, {
        addedItems: locallyAddedDocs,
        deletedIds: locallyDeletedDocIds,
      }),
    [talent, locallyAddedDocs, locallyDeletedDocIds]
  );

  const talentFlightsCount = useMemo(() => {
    const syncedCount = talentCalendarEvents.filter(isFlightCalendarEvent).length;
    const legacyCount = Array.isArray(talent?.overview?.voos)
      ? talent.overview.voos.length
      : 0;
    return syncedCount + legacyCount;
  }, [talentCalendarEvents, talent?.overview?.voos]);

  const compoItems = useMemo(() => {
    if (!talent || typeof talent !== 'object') return [];
    const seen = new Set();
    const list = [];

    const extractSafeUrl = (entry) => {
      if (typeof entry === 'string') return entry.trim();
      if (!entry || typeof entry !== 'object') return '';
      const candidate = entry.url || entry.imageUrl || entry.compositeUrl || entry.src;
      return typeof candidate === 'string' ? candidate.trim() : '';
    };

    const pushCompo = (entry, fallbackTitle = 'Composite') => {
      const url = extractSafeUrl(entry);
      if (!url || seen.has(url)) return;
      seen.add(url);
      const isObj = entry && typeof entry === 'object';
      const baseName = resolveCompositeName(entry, fallbackTitle);
      const resolvedName = locallyRenamedCompos[url] || baseName;
      list.push({
        id:
          (isObj && typeof entry.id === 'string' && entry.id) ||
          `compo-${list.length}-${url.slice(-10)}`,
        name: resolvedName,
        title: resolvedName,
        compositeName: resolvedName,
        subtitle:
          (isObj && typeof entry.subtitle === 'string' && entry.subtitle) ||
          'Composite',
        url,
        status:
          (isObj && typeof entry.status === 'string' && entry.status) ||
          'Salvo',
        frontUrl:
          (isObj && typeof entry.frontUrl === 'string' && entry.frontUrl.trim()) ||
          null,
        backUrl:
          (isObj && typeof entry.backUrl === 'string' && entry.backUrl.trim()) ||
          null,
        layoutId: (isObj && entry.layoutId) || null,
        layoutLabel: (isObj && entry.layoutLabel) || null,
        cardLanguage: (isObj && entry.cardLanguage) || null,
        unitConfig: (isObj && entry.unitConfig) || null,
        createdAt: (isObj && (entry.createdAt || entry.updatedAtIso)) || null,
      });
    };

    if (Array.isArray(talent.overview?.compo)) {
      talent.overview.compo.forEach((item) => pushCompo(item));
    }
    if (Array.isArray(talent.composites)) {
      talent.composites.forEach((item) => pushCompo(item));
    }
    if (Array.isArray(talent.galleryMedia)) {
      talent.galleryMedia.forEach((item) => {
        const cat = String(item?.category || '').toLowerCase();
        if (cat.includes('composite')) pushCompo(item);
      });
    }
    if (typeof talent.compositeUrl === 'string' && talent.compositeUrl.trim()) {
      pushCompo(talent.compositeUrl);
    }
    if (
      typeof talent.compositeImageUrl === 'string' &&
      talent.compositeImageUrl.trim()
    ) {
      pushCompo(talent.compositeImageUrl);
    }
    if (
      typeof talent.compositeData?.compositeImageUrl === 'string' &&
      talent.compositeData.compositeImageUrl.trim()
    ) {
      pushCompo(talent.compositeData.compositeImageUrl);
    }

    return list.filter((item) => !locallyDeletedCompoUrls.has(item.url));
  }, [talent, locallyDeletedCompoUrls, locallyRenamedCompos]);

  const tabsIndicator = useSlidingIndicator(activeTab, [
    allTalentPhotos.length,
    curatedPolasList.length,
    compoItems.length,
    allPolasFlat.length,
    mergedAgendaEvents.length,
    talentLogs.length,
    talentVideos.length,
    talentContracts.length,
    talentFlightsCount,
    talentDocuments.length,
  ]);

  const openLightbox = (items, index = 0) => {
    if (!Array.isArray(items) || items.length === 0) return;
    setCompoLightboxView('spread');
    setCompoExportError('');
    setLightboxState({ items, index });
  };

  const navigateLightbox = (direction) => {
    setCompoLightboxView('spread');
    setCompoExportError('');
    setLightboxState((prev) =>
      prev && prev.items.length > 1
        ? {
            ...prev,
            index: (prev.index + direction + prev.items.length) % prev.items.length,
          }
        : prev
    );
  };

  const activeLightboxItem = lightboxState
    ? lightboxState.items[lightboxState.index] || null
    : null;

  const activeLightboxDisplayUrl = activeLightboxItem
    ? compoLightboxView === 'front' && activeLightboxItem.frontUrl
      ? activeLightboxItem.frontUrl
      : compoLightboxView === 'back' && activeLightboxItem.backUrl
      ? activeLightboxItem.backUrl
      : activeLightboxItem.url
    : null;

  const {
    scale: lightboxScale,
    zoomPercent: lightboxZoomPercent,
    isZoomed: isLightboxZoomed,
    isDragging: isLightboxDragging,
    containerRef: lightboxContainerRef,
    contentRef: lightboxContentRef,
    zoomIn: zoomInLightbox,
    zoomOut: zoomOutLightbox,
    resetZoom: resetLightboxZoom,
    viewportProps: lightboxViewportProps,
    contentStyle: lightboxContentStyle,
  } = useImageZoom({
    enabled: Boolean(talent && activeLightboxItem),
    resetKey: activeLightboxItem
      ? `${lightboxState.index}|${compoLightboxView}|${activeLightboxDisplayUrl}`
      : 'closed',
    canSwipe: Boolean(lightboxState && lightboxState.items.length > 1),
    onSwipePrev: () => navigateLightbox(-1),
    onSwipeNext: () => navigateLightbox(1),
  });

  if (!isMounted || !talent || typeof document === 'undefined') return null;

  const photoSrc = talent.photoUrl || talent.coverUrl || null;
  const displayName = formatTitleCase(talent.stageName || talent.fullName);
  const fullName = formatTitleCase(talent.fullName || talent.stageName);
  const initials = getTalentInitials(talent);
  const categories =
    Array.isArray(talent.categories) && talent.categories.length > 0
      ? talent.categories
      : [talent.category || 'Modelo'];
  const statusStyle =
    STATUS_BADGE_MAP[talent.status] || STATUS_BADGE_MAP.Ativo;
  const isSoftDeleted = talent?.isDeleted === true;
  const isStandBy =
    String(talent.status || '').trim().toLowerCase() === 'stand by';

  const handleClickActivate = async () => {
    if (!onActivateTalent || isActivating) return;
    setIsActivating(true);
    try {
      await onActivateTalent(talent);
    } finally {
      setIsActivating(false);
    }
  };

  const handleClickCancelDeletion = async () => {
    if (!onCancelDeletion || deletionActionLoading) return;
    setDeletionActionLoading('restore');
    try {
      await onCancelDeletion(talent);
    } finally {
      setDeletionActionLoading(null);
    }
  };

  const handleOpenPermanentDeleteModal = () => {
    if (!isAdmin || !onConfirmDeletion || deletionActionLoading) return;
    setDeleteConfirmInput('');
    setIsPermanentDeleteModalOpen(true);
  };

  const handleClickConfirmDeletion = async () => {
    if (
      !isAdmin ||
      !onConfirmDeletion ||
      deletionActionLoading ||
      deleteConfirmInput.trim().toLowerCase() !== 'excluir'
    ) {
      return;
    }
    setDeletionActionLoading('confirm');
    try {
      await onConfirmDeletion(talent);
      setIsPermanentDeleteModalOpen(false);
      setDeleteConfirmInput('');
    } catch {
      // Error toast already displayed by parent handler; keep modal open
    } finally {
      setDeletionActionLoading(null);
    }
  };

  const overview = talent.overview || {};
  const currentSection =
    OVERVIEW_SECTIONS.find((sec) => sec.id === activeTab) ||
    OVERVIEW_SECTIONS[0];

  const resolvedMannequin =
    talent.measurements?.mannequin ||
    talent.measurements?.manequim ||
    talent.measurements?.clothingSize ||
    talent.manequim ||
    talent.attributes?.manequim ||
    (overview.info?.manequim && overview.info.manequim !== '—'
      ? overview.info.manequim
      : '') ||
    '—';

  const mergedInfo = {
    codigo: talent.code || '—',
    nomeArtistico: displayName,
    nomeCompleto: fullName,
    unidade: `${talent.officeName || 'ÉVORA'} ${
      talent.officeSubtitle || 'MODELS'
    }`.trim(),
    status: talent.status || 'Ativo',
    categorias: categories.join(', '),
    cidade: talent.attributes?.city || '—',
    idade: talent.attributes?.age ? `${talent.attributes.age} anos` : '—',
    altura: talent.attributes?.height ? `${talent.attributes.height} cm` : '—',
    olhos: talent.attributes?.eyesLabel || '—',
    cabelo: talent.attributes?.hairLabel || '—',
    sapato: talent.attributes?.sapato || '—',
    drt: talent.attributes?.drt || '—',
    idiomas:
      Array.isArray(talent.attributes?.languagesLabel) &&
      talent.attributes.languagesLabel.length > 0
        ? talent.attributes.languagesLabel.filter(Boolean).join(', ')
        : Array.isArray(talent.attributes?.languages) &&
          talent.attributes.languages.length > 0
        ? talent.attributes.languages.filter(Boolean).join(', ')
        : typeof talent.attributes?.languages === 'string' &&
          talent.attributes.languages.trim()
        ? talent.attributes.languages.trim()
        : '—',
    email: talent.attributes?.email || '—',
    telefone: talent.attributes?.phone || '—',
    ...(overview.info || {}),
    manequim: resolvedMannequin,
  };

  const sectionItems =
    currentSection.key === 'compo'
      ? compoItems
      : Array.isArray(overview[currentSection.key])
      ? overview[currentSection.key]
      : [];

  const isMediaSection = currentSection.key === 'compo';

  const handleCompositeLightboxExport = async (kind) => {
    if (!activeLightboxItem || compoExportBusy) return;
    setCompoExportBusy(kind);
    setCompoExportError('');
    try {
      if (kind === 'pdf') {
        await exportSavedCompositePdf(activeLightboxItem, displayName);
      } else if (kind === 'png') {
        await exportSavedCompositePng(
          activeLightboxItem,
          displayName,
          compoLightboxView
        );
      } else if (kind === 'jpg') {
        await exportSavedCompositeJpg(
          activeLightboxItem,
          displayName,
          compoLightboxView
        );
      }
    } catch (err) {
      setCompoExportError(
        err?.message || 'Não foi possível exportar este composite.'
      );
    } finally {
      setCompoExportBusy('');
    }
  };

  const handleDownloadActiveLightbox = async () => {
    if (!activeLightboxItem?.url || isDownloadingLightbox) return;
    setIsDownloadingLightbox(true);
    try {
      const response = await fetch(activeLightboxItem.url);
      if (!response.ok) throw new Error('Download fallback');
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const safeTitle = String(displayName || 'talento')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      const ext = blob.type.includes('webp')
        ? 'webp'
        : blob.type.includes('png')
        ? 'png'
        : 'jpg';
      anchor.href = blobUrl;
      anchor.download = `${safeTitle}-${activeLightboxItem.tag || 'foto'}.${ext}`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {
          // ignore
        }
      }, 1500);
    } catch {
      window.open(activeLightboxItem.url, '_blank', 'noopener,noreferrer');
    } finally {
      setIsDownloadingLightbox(false);
    }
  };

  return createPortal(
    <div
      data-state={drawerState}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
      className={SLIDE_OVER_BACKDROP_CLASS}
      role="dialog"
      aria-modal="true"
      aria-label={`Panorama de ${displayName}`}
    >
      <div
        data-state={drawerState}
        className={`w-full max-w-[100vw] sm:max-w-2xl h-full bg-[#09090B] border-l border-[#27272A] shadow-2xl flex flex-col overflow-x-clip ${SLIDE_OVER_PANEL_MOTION_CLASS}`}
      >
        {/* Header do Panorama */}
        <div className="p-5 bg-[#141417] border-b border-[#27272A] flex items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-20 rounded-xl bg-[#09090B] border border-[#27272A] overflow-hidden shrink-0 flex items-center justify-center">
              {photoSrc ? (
                <SmartImage
                  src={photoSrc}
                  alt={displayName}
                  priority
                  lazy={false}
                  className="w-full h-full object-cover object-top"
                  fallback={
                    <span className="flex w-full h-full items-center justify-center font-serif text-lg font-semibold text-[#F4F4F5]">
                      {initials}
                    </span>
                  }
                />
              ) : (
                <span className="font-serif text-lg font-semibold text-[#F4F4F5]">
                  {initials}
                </span>
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#F4F4F5] truncate">
                  {displayName}
                </h2>
                {talent.code && (
                  <span
                    data-drawer-code="true"
                    className="px-2 py-0.5 rounded-md bg-[#09090B] border border-[#27272A] text-[11px] font-mono text-[#A1A1AA]"
                  >
                    {talent.code}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#A1A1AA] truncate">
                {fullName} • {mergedInfo.unidade}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {isSoftDeleted ? (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-red-500/15 border-red-500/30 text-red-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                    Exclusão agendada
                  </span>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusStyle.wrapper}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} />
                    {talent.status || 'Ativo'}
                  </span>
                )}
                {talent.source === 'ficha_online' &&
                  talent.status === 'Stand by' && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20 text-[10px] font-medium">
                      Ficha Online
                    </span>
                  )}
                {categories.map((cat) => (
                  <span
                    key={cat}
                    className="px-2 py-0.5 rounded-md bg-[#27272A]/60 border border-[#27272A] text-[10px] text-[#F4F4F5]"
                  >
                    {cat}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            data-drawer-close="true"
            onClick={requestClose}
            aria-label="Fechar panorama"
            className="p-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Banner de Revisão de Exclusão (Quarentena 24h) */}
        {isSoftDeleted && (onCancelDeletion || onConfirmDeletion) && (
          <div className="px-5 py-2.5 bg-[#141417] border-b border-[#27272A] shrink-0">
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-medium text-red-400 leading-snug">
                    Exclusão solicitada por {talent.deletedBy || 'usuário'} —
                    revise os dados abaixo. Remoção definitiva em{' '}
                    <span className="font-semibold tabular-nums">
                      {remainingDeleteLabel}
                    </span>{' '}
                    horas.
                  </p>
                  {!isAdmin && onConfirmDeletion && (
                    <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                      Apenas administradores podem confirmar a exclusão
                      definitiva imediata. Caso não seja cancelada, o perfil
                      aguardará o prazo de 24h.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {onCancelDeletion && (
                  <button
                    type="button"
                    disabled={Boolean(deletionActionLoading)}
                    onClick={handleClickCancelDeletion}
                    className="theme-dark-preserve inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-medium transition-colors cursor-pointer shrink-0"
                  >
                    {deletionActionLoading === 'restore' ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Restaurando...</span>
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Cancelar exclusão</span>
                      </>
                    )}
                  </button>
                )}
                {onConfirmDeletion &&
                  (isAdmin ? (
                    <button
                      type="button"
                      disabled={Boolean(deletionActionLoading)}
                      onClick={handleOpenPermanentDeleteModal}
                      className="theme-dark-preserve inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-medium transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Confirmar exclusão</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      title="Apenas administradores podem confirmar a exclusão definitiva imediata."
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#71717A] opacity-60 cursor-not-allowed text-xs font-medium shrink-0"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Confirmar exclusão</span>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* Banner de Revisão para Talentos em Stand by */}
        {!isSoftDeleted && isStandBy && onActivateTalent && (
          <div className="px-5 py-2.5 bg-[#141417] border-b border-[#27272A] shrink-0">
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs font-medium text-amber-400">
                  Cadastro em Stand by — revise os dados abaixo para ativar.
                </span>
              </div>
              <button
                type="button"
                data-drawer-footer-btn="approve"
                disabled={isActivating}
                onClick={handleClickActivate}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-medium transition-colors cursor-pointer shrink-0"
              >
                {isActivating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Ativando...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Tornar Ativo</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Banner de Polas / Medidas Pendentes */}
        {!isSoftDeleted &&
          Array.isArray(pendingUpdatesForTalent) &&
          pendingUpdatesForTalent.length > 0 &&
          onReviewPendingPolas && (
            <div className="px-5 py-2.5 bg-[#141417] border-b border-[#27272A] shrink-0">
              <div
                data-pending-banner="true"
                className="bg-amber-500/10 border border-amber-500/35 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Camera className="w-4 h-4 text-amber-400 shrink-0" />
                  <span
                    data-pending-banner-title="true"
                    className="text-xs font-medium text-amber-300"
                  >
                    {pendingUpdatesForTalent.length}{' '}
                    {pendingUpdatesForTalent.length === 1
                      ? 'envio de Polas/Medidas pendente de revisão.'
                      : 'envios de Polas/Medidas pendentes de revisão.'}
                  </span>
                </div>
                <button
                  type="button"
                  data-pending-btn="active"
                  onClick={() => onReviewPendingPolas(talent)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  <Camera className="w-3.5 h-3.5 shrink-0" />
                  <span>Revisar Polas</span>
                </button>
              </div>
            </div>
          )}

        {/* Barra de Navegação das Seções */}
        <div
          data-drawer-tabs-bar="true"
          className="relative w-full min-w-0 shrink-0 bg-[#141417]/70 border-b border-[#27272A]"
        >
          <div className="relative w-full min-w-0">
            <div
              ref={tabsScrollRef}
              onScroll={updateTabsScrollState}
              onPointerDown={handleTabsPointerDown}
              onPointerMove={handleTabsPointerMove}
              onPointerUp={handleTabsPointerEnd}
              onPointerCancel={handleTabsPointerEnd}
              onClickCapture={handleTabsClickCapture}
              className={`px-4 py-2.5 overflow-x-auto no-scrollbar w-full min-w-0 select-none ${
                tabsScrollState.isOverflowing
                  ? isTabsDragging
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : ''
              }`}
            >
              <div
                ref={tabsIndicator.containerRef}
                className="relative inline-flex items-center gap-1.5 min-w-max"
              >
                <SlidingIndicator
                  style={tabsIndicator.indicatorStyle}
                  variant="drawer-pill"
                />
                {OVERVIEW_SECTIONS.map((sec) => {
                  const Icon = sec.icon;
                  const isActive = sec.id === activeTab;
                  const badgeCount =
                    sec.id === 'Fotos'
                      ? allTalentPhotos.length
                      : sec.id === 'Polas'
                      ? curatedPolasList.length
                      : sec.id === 'Compo'
                      ? compoItems.length
                      : sec.id === 'Registro'
                      ? allPolasFlat.length
                      : sec.id === 'Agenda'
                      ? mergedAgendaEvents.length
                      : sec.id === 'Atividades'
                      ? talentLogs.length
                      : sec.id === 'Video'
                      ? talentVideos.length
                      : sec.id === 'Contratos'
                      ? talentContracts.length
                      : sec.id === 'Voos'
                      ? talentFlightsCount
                      : sec.id === 'Docs'
                      ? talentDocuments.length
                      : 0;

                  return (
                    <button
                      key={sec.id}
                      ref={tabsIndicator.registerItem(sec.id)}
                      type="button"
                      data-drawer-tab={isActive ? 'active' : 'inactive'}
                      onClick={() => setActiveTab(sec.id)}
                      className={`relative z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                        isActive
                          ? 'bg-transparent border-transparent text-white'
                          : 'bg-[#09090B] border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#141417]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{sec.label}</span>
                      {badgeCount > 0 && (
                        <span className="text-[10px] text-[#A1A1AA] tabular-nums">
                          ({badgeCount})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {tabsScrollState.canScrollLeft && (
              <div
                data-drawer-tabs-fade="left"
                className="pointer-events-none absolute inset-y-0 left-0 w-10 flex items-center justify-start pl-1.5 z-10"
              >
                <button
                  type="button"
                  data-drawer-tabs-cue="true"
                  onClick={() => scrollTabsBy(-1)}
                  aria-label="Rolar abas para a esquerda"
                  className="pointer-events-auto w-6 h-6 rounded-full bg-[#141417] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {tabsScrollState.canScrollRight && (
              <div
                data-drawer-tabs-fade="right"
                className="pointer-events-none absolute inset-y-0 right-0 w-10 flex items-center justify-end pr-1.5 z-10"
              >
                <button
                  type="button"
                  data-drawer-tabs-cue="true"
                  onClick={() => scrollTabsBy(1)}
                  aria-label="Rolar abas para a direita"
                  className="pointer-events-auto w-6 h-6 rounded-full bg-[#141417] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {tabsScrollState.isOverflowing && (
            <div className="px-4 pb-2 pt-0.5">
              <div
                ref={tabsScrubberTrackRef}
                data-drawer-tabs-scrubber-track="true"
                role="scrollbar"
                aria-orientation="horizontal"
                aria-label="Barra de rolagem das abas"
                aria-valuenow={tabsScrollState.scrollProgressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                onPointerDown={handleScrubberTrackPointerDown}
                onPointerMove={handleScrubberPointerMove}
                onPointerUp={handleScrubberPointerEnd}
                onPointerCancel={handleScrubberPointerEnd}
                className="relative h-1.5 w-full rounded-full bg-[#27272A]/80 cursor-pointer touch-none select-none"
              >
                <div
                  data-drawer-tabs-scrubber-thumb={
                    isScrubberDragging ? 'dragging' : 'idle'
                  }
                  onPointerDown={handleScrubberThumbPointerDown}
                  onPointerMove={handleScrubberPointerMove}
                  onPointerUp={handleScrubberPointerEnd}
                  onPointerCancel={handleScrubberPointerEnd}
                  style={{
                    width: `${tabsScrollState.thumbWidthPct}%`,
                    left: `${tabsScrollState.thumbLeftPct}%`,
                  }}
                  className={`absolute inset-y-0 rounded-full transition-colors ${
                    isScrubberDragging
                      ? 'bg-zinc-300 cursor-grabbing'
                      : 'bg-zinc-500 hover:bg-zinc-400 cursor-grab'
                  }`}
                />
              </div>
            </div>
          )}
        </div>

        {/* Conteúdo da Seção */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'Info' ? (
            <TalentInfoTab
              talent={talent}
              displayName={displayName}
              fullName={fullName}
              categories={categories}
              mergedInfo={mergedInfo}
            />
          ) : activeTab === 'Fotos' ? (
            <TalentPhotosManager
              talent={talent}
              photos={allTalentPhotos}
              onOpenLightbox={openLightbox}
              onSentToCuratedPolas={(entries) => {
                const list = Array.isArray(entries) ? entries : [entries];
                setLocallyAddedCuratedPolas((prev) => [...prev, ...list]);
              }}
            />
          ) : activeTab === 'Polas' ? (
            <TalentCuratedPolasTab
              talent={talent}
              curatedPolas={curatedPolasList}
              onOpenLightbox={openLightbox}
              onCuratedPolasAdded={(newEntries) => {
                const list = Array.isArray(newEntries)
                  ? newEntries
                  : [newEntries];
                setLocallyAddedCuratedPolas((prev) => [...prev, ...list]);
              }}
              onCuratedPolaDeleted={(urlOrList) => {
                const urls = Array.isArray(urlOrList) ? urlOrList : [urlOrList];
                setLocallyDeletedCuratedPolaUrls((prev) => {
                  const next = new Set(prev);
                  urls.forEach((u) => next.add(u));
                  return next;
                });
              }}
              onCuratedPolaDeleteRevert={(urlOrList) => {
                const urls = Array.isArray(urlOrList) ? urlOrList : [urlOrList];
                setLocallyDeletedCuratedPolaUrls((prev) => {
                  const next = new Set(prev);
                  urls.forEach((u) => next.delete(u));
                  return next;
                });
              }}
            />
          ) : activeTab === 'Compo' ? (
            <TalentCompositesTab
              talent={talent}
              compoItems={compoItems}
              onOpenLightbox={openLightbox}
              onOpenCompoMake={onOpenCompoMake}
              onCompoDeleted={(urlOrList) => {
                const urls = Array.isArray(urlOrList) ? urlOrList : [urlOrList];
                setLocallyDeletedCompoUrls((prev) => {
                  const next = new Set(prev);
                  urls.forEach((u) => next.add(u));
                  return next;
                });
              }}
              onCompoDeleteRevert={(urlOrList) => {
                const urls = Array.isArray(urlOrList) ? urlOrList : [urlOrList];
                setLocallyDeletedCompoUrls((prev) => {
                  const next = new Set(prev);
                  urls.forEach((u) => next.delete(u));
                  return next;
                });
              }}
              onCompoRenamed={(url, nextName) => {
                if (!url) return;
                setLocallyRenamedCompos((prev) => ({
                  ...prev,
                  [url]: nextName,
                }));
              }}
              onCompoRenameRevert={(url) => {
                if (!url) return;
                setLocallyRenamedCompos((prev) => {
                  const next = { ...prev };
                  delete next[url];
                  return next;
                });
              }}
            />
          ) : activeTab === 'Registro' ? (
            <TalentPolasTab
              talent={talent}
              polaGroups={polaGroups}
              allPolasFlat={allPolasFlat}
              onOpenLightbox={openLightbox}
              onSharePolas={onSharePolas}
              onSentToCuratedPolas={(entries) => {
                const list = Array.isArray(entries) ? entries : [entries];
                setLocallyAddedCuratedPolas((prev) => [...prev, ...list]);
              }}
              onPolaDeleted={(urlOrList) => {
                const urls = Array.isArray(urlOrList) ? urlOrList : [urlOrList];
                setLocallyDeletedPolaUrls((prev) => {
                  const next = new Set(prev);
                  urls.forEach((u) => next.add(u));
                  return next;
                });
              }}
              onPolaDeleteRevert={(urlOrList) => {
                const urls = Array.isArray(urlOrList) ? urlOrList : [urlOrList];
                setLocallyDeletedPolaUrls((prev) => {
                  const next = new Set(prev);
                  urls.forEach((u) => next.delete(u));
                  return next;
                });
              }}
            />
          ) : activeTab === 'Agenda' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#F4F4F5]">
                    Agenda do Talento
                  </h3>
                  <p className="text-xs text-[#A1A1AA]">
                    Castings, provas, trabalhos e bloqueios sincronizados com o Calendário.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      requestClose();
                      navigate('/calendario');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] bg-[#141417] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    <span>Ver no Calendário</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setAgendaModalState({
                        isOpen: true,
                        mode: 'create',
                        event: null,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Novo compromisso</span>
                  </button>
                </div>
              </div>

              {talentCalendarLoading ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-2"
                    >
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-3 w-2/3" />
                    </div>
                  ))}
                </div>
              ) : mergedAgendaEvents.length > 0 ? (
                <div className="space-y-2.5">
                  {mergedAgendaEvents.map((ev) => (
                    <div
                      key={ev.id}
                      onClick={() =>
                        setAgendaModalState({
                          isOpen: true,
                          mode: 'view',
                          event: ev,
                        })
                      }
                      className="bg-[#141417] border border-[#27272A] hover:border-zinc-500 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              ev.dotColor || 'bg-zinc-400'
                            }`}
                          />
                          <h4 className="text-sm font-semibold text-[#F4F4F5] truncate">
                            {ev.title}
                          </h4>
                          <span className="px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[10px] text-[#A1A1AA]">
                            {ev.type}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-[#A1A1AA] pl-4">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Calendar className="w-3.5 h-3.5" />
                            {ev.dateKey}
                            {ev.endDateKey && ev.endDateKey !== ev.dateKey
                              ? ` — ${ev.endDateKey}`
                              : ''}
                          </span>
                          {ev.startTime && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="w-3.5 h-3.5" />
                              {ev.startTime}
                              {ev.endTime ? ` – ${ev.endTime}` : ''}
                            </span>
                          )}
                          {ev.client && (
                            <span className="inline-flex items-center gap-1">
                              <Briefcase className="w-3.5 h-3.5" />
                              {ev.client}
                            </span>
                          )}
                          {ev.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" />
                              {ev.location}
                            </span>
                          )}
                        </div>
                        {ev.notes && (
                          <p className="text-xs text-[#71717A] pl-4 line-clamp-2">
                            {ev.notes}
                          </p>
                        )}
                      </div>

                      {!ev.readOnly && (
                        <div
                          className="flex items-center gap-1.5 shrink-0 self-end sm:self-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setAgendaModalState({
                                isOpen: true,
                                mode: 'edit',
                                event: ev,
                              })
                            }
                            title="Editar evento"
                            className="p-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setAgendaModalState({
                                isOpen: true,
                                mode: 'view',
                                event: ev,
                              })
                            }
                            title="Detalhes / Excluir"
                            className="p-2 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-red-400 hover:border-red-500/40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-[#141417] border border-[#27272A] rounded-xl p-8 text-center space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 max-w-sm mx-auto">
                    <h3 className="text-sm font-semibold text-[#F4F4F5]">
                      Agenda — Sem registros
                    </h3>
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">
                      {EMPTY_DESCRIPTIONS.agenda}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAgendaModalState({
                        isOpen: true,
                        mode: 'create',
                        event: null,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agendar compromisso</span>
                  </button>
                </div>
              )}
            </div>
          ) : activeTab === 'Atividades' ? (
            talentLogsLoading ? (
              <div className="space-y-2.5">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <Skeleton className="h-4 w-20 rounded-full" />
                      <Skeleton className="h-3 w-28" />
                    </div>
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                ))}
              </div>
            ) : talentLogs.length > 0 ? (
              <div className="space-y-2.5">
                {talentLogs.map((log) => {
                  const formattedWhen = formatActivityDateTime(log);

                  return (
                    <div
                      key={log.id}
                      className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <ActivityActionBadge action={log.action} />
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#71717A] tabular-nums">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>{formattedWhen}</span>
                        </span>
                      </div>

                      <p className="text-sm font-medium text-[#F4F4F5] leading-snug">
                        {log.details}
                      </p>

                      <p className="inline-flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
                        <User className="w-3 h-3 shrink-0 text-[#71717A]" />
                        <span>Por {log.actorName}</span>
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-[#141417] border border-[#27272A] rounded-xl p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
                  <Activity className="w-5 h-5" />
                </div>
                <div className="space-y-1 max-w-sm mx-auto">
                  <h3 className="text-sm font-semibold text-[#F4F4F5]">
                    Atividades — Sem registros
                  </h3>
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">
                    {EMPTY_DESCRIPTIONS.atividades}
                  </p>
                </div>
              </div>
            )
          ) : activeTab === 'Video' ? (
            <TalentVideosTab
              talent={talent}
              videos={talentVideos}
              onVideoAdded={(entry) => {
                if (!entry) return;
                setLocallyAddedVideos((prev) => [entry, ...prev]);
              }}
              onVideoDeleted={(videoId) => {
                if (!videoId) return;
                setLocallyDeletedVideoIds((prev) => {
                  const next = new Set(prev);
                  next.add(videoId);
                  return next;
                });
              }}
              onVideoDeleteRevert={(videoId) => {
                if (!videoId) return;
                setLocallyDeletedVideoIds((prev) => {
                  const next = new Set(prev);
                  next.delete(videoId);
                  return next;
                });
              }}
            />
          ) : activeTab === 'Contratos' ? (
            <TalentContractsTab
              talent={talent}
              contracts={talentContracts}
              calendarEvents={talentCalendarEvents}
              onContractAdded={(entry) => {
                if (!entry) return;
                setLocallyAddedContracts((prev) => [entry, ...prev]);
              }}
              onContractUpdated={(entry) => {
                if (!entry?.id) return;
                setLocallyAddedContracts((prev) => [
                  entry,
                  ...prev.filter((c) => c.id !== entry.id),
                ]);
              }}
              onContractDeleted={(contractId) => {
                if (!contractId) return;
                setLocallyDeletedContractIds((prev) => {
                  const next = new Set(prev);
                  next.add(contractId);
                  return next;
                });
              }}
              onContractDeleteRevert={(contractId) => {
                if (!contractId) return;
                setLocallyDeletedContractIds((prev) => {
                  const next = new Set(prev);
                  next.delete(contractId);
                  return next;
                });
              }}
            />
          ) : activeTab === 'Voos' ? (
            <TalentFlightsTab
              talent={talent}
              displayName={displayName}
              calendarEvents={talentCalendarEvents}
              loading={talentCalendarLoading}
              onModalOpenChange={setIsInnerModalOpen}
              onOpenCalendar={(flight) => {
                requestClose();
                if (flight?.id) {
                  navigate(
                    `/calendario?event=${encodeURIComponent(flight.id)}`,
                    {
                      state: {
                        openEventId: flight.id,
                        focusEventId: flight.id,
                        focusDateIso: flight.dateIso || '',
                      },
                    }
                  );
                } else {
                  navigate('/calendario');
                }
              }}
            />
          ) : activeTab === 'Docs' ? (
            <TalentDocsTab
              talent={talent}
              documents={talentDocuments}
              contracts={talentContracts}
              onPreviewOpenChange={setIsInnerModalOpen}
              onDocAdded={(entry) => {
                if (!entry) return;
                setLocallyAddedDocs((prev) => [entry, ...prev]);
              }}
              onDocDeleted={(docId) => {
                if (!docId) return;
                setLocallyDeletedDocIds((prev) => {
                  const next = new Set(prev);
                  next.add(docId);
                  return next;
                });
              }}
              onDocDeleteRevert={(docId) => {
                if (!docId) return;
                setLocallyDeletedDocIds((prev) => {
                  const next = new Set(prev);
                  next.delete(docId);
                  return next;
                });
              }}
            />
          ) : sectionItems.length > 0 ? (
            isMediaSection && sectionItems.some((item) => item.url) ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {sectionItems.map((item, idx) => (
                  <a
                    key={item.id || idx}
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="group bg-[#141417] border border-[#27272A] hover:border-zinc-500 rounded-xl overflow-hidden transition-colors block"
                  >
                    <div className="aspect-[3/4] w-full bg-[#09090B] overflow-hidden">
                      {item.url ? (
                        <SmartImage
                          src={item.url}
                          alt={item.title || currentSection.label}
                          className="w-full h-full object-cover object-top group-hover:scale-[1.02]"
                        />
                      ) : null}
                    </div>
                    <div className="p-2.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#F4F4F5] truncate">
                        {item.title ||
                          item.subtitle ||
                          `${currentSection.label} #${idx + 1}`}
                      </span>
                      {item.status && (
                        <span className="text-[10px] text-[#A1A1AA] shrink-0 tabular-nums">
                          {item.status}
                        </span>
                      )}
                    </div>
                  </a>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {sectionItems.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="bg-[#141417] border border-[#27272A] rounded-xl p-4 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <h4 className="text-sm font-semibold text-[#F4F4F5]">
                        {item.title ||
                          item.name ||
                          `${currentSection.label} #${idx + 1}`}
                      </h4>
                      {item.subtitle && (
                        <p className="text-xs text-[#A1A1AA]">{item.subtitle}</p>
                      )}
                      {item.date && (
                        <span className="inline-block text-[11px] text-[#F4F4F5]">
                          {item.date}
                        </span>
                      )}
                    </div>
                    {item.status && (
                      <span className="px-2 py-0.5 rounded-full bg-[#27272A] text-[11px] text-[#F4F4F5] shrink-0">
                        {item.status}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="bg-[#141417] border border-[#27272A] rounded-xl p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
                {React.createElement(currentSection.icon, {
                  className: 'w-5 h-5',
                })}
              </div>
              <div className="space-y-1 max-w-sm mx-auto">
                <h3 className="text-sm font-semibold text-[#F4F4F5]">
                  {currentSection.label} — Sem registros
                </h3>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  {EMPTY_DESCRIPTIONS[currentSection.key] ||
                    'Nenhum registro disponível nesta seção.'}
                </p>
              </div>
              {activeTab === 'Compo' && onOpenCompoMake && (
                <button
                  type="button"
                  onClick={() => onOpenCompoMake(talent)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center justify-center w-[22px] h-[17px] overflow-hidden shrink-0">
                    <img
                      src="/composite_maker.webp"
                      alt=""
                      aria-hidden="true"
                      data-header-icon-invert="inverted"
                      className="w-full h-full object-cover scale-[2.05]"
                    />
                  </span>
                  <span>Abrir no CompositeMaker</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="px-4 sm:px-5 py-3 bg-[#141417] border-t border-[#27272A] flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-[#A1A1AA]">
            Última atualização: {talent.updatedAtLabel || 'Recente'}
          </span>
          <div className="flex flex-wrap items-center justify-end gap-2 w-full sm:w-auto">
            {!isSoftDeleted && onRequestDelete && (
              <button
                type="button"
                data-drawer-footer-btn="danger"
                onClick={() => onRequestDelete(talent)}
                className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 text-xs font-medium transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir</span>
              </button>
            )}
            {!isSoftDeleted && onEditTalent && (
              <button
                type="button"
                data-drawer-footer-btn="outline"
                onClick={() => onEditTalent(talent)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-[#A1A1AA]" />
                <span>Editar</span>
              </button>
            )}
            {!isSoftDeleted && onSharePolas && (
              <button
                type="button"
                data-drawer-footer-btn="outline"
                onClick={() => onSharePolas(talent)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-[#A1A1AA]" />
                <span>Pedir Polas / Medidas</span>
              </button>
            )}
            {!isSoftDeleted && onOpenCompoMake && (
              <button
                type="button"
                data-drawer-footer-btn="outline"
                onClick={() => onOpenCompoMake(talent)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center justify-center w-[22px] h-[17px] overflow-hidden shrink-0">
                  <img
                    src="/composite_maker.webp"
                    alt=""
                    aria-hidden="true"
                    data-header-icon-invert="true"
                    className="w-full h-full object-cover scale-[2.05]"
                  />
                </span>
                <span>CompositeMaker</span>
              </button>
            )}
            {!isSoftDeleted && onOpenPackages && (
              <button
                type="button"
                data-drawer-footer-btn="outline"
                onClick={() => onOpenPackages(talent)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
              >
                <Package className="w-3.5 h-3.5 text-[#A1A1AA]" />
                <span>Pacotes</span>
              </button>
            )}
            <button
              type="button"
              onClick={requestClose}
              className="px-4 py-2 sm:py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium transition-colors cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>

      {/* Lightbox Full-Size de Fotos & Polas */}
      {activeLightboxItem && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setLightboxState(null);
          }}
          className="fixed inset-0 z-[60] bg-black/90 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6 animate-content-fade theme-dark-preserve"
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxItem.label || 'Visualização em tela cheia'}
        >
          {/* Barra Superior do Lightbox */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between gap-3 max-w-5xl w-full mx-auto"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="px-2.5 py-1 rounded-lg bg-[#141417] border border-[#27272A] text-xs font-medium text-[#F4F4F5] truncate">
                {activeLightboxItem.label || activeLightboxItem.tag}
              </span>
              <span className="text-xs text-[#A1A1AA] tabular-nums shrink-0">
                {lightboxState.index + 1} / {lightboxState.items.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <LightboxZoomControls
                scale={lightboxScale}
                zoomPercent={lightboxZoomPercent}
                onZoomOut={zoomOutLightbox}
                onResetZoom={resetLightboxZoom}
                onZoomIn={zoomInLightbox}
              />

              {activeLightboxItem.isComposite ? (
                <>
                  {activeLightboxItem.frontUrl && activeLightboxItem.backUrl && (
                    <div className="inline-flex rounded-lg bg-[#141417] border border-[#27272A] p-0.5">
                      {[
                        { id: 'spread', label: 'Spread' },
                        { id: 'front', label: 'Frente' },
                        { id: 'back', label: 'Verso' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setCompoLightboxView(tab.id)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                            compoLightboxView === tab.id
                              ? 'bg-[#FAFAFA] text-[#09090B] font-semibold'
                              : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={Boolean(compoExportBusy)}
                    onClick={() => handleCompositeLightboxExport('pdf')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-xs font-semibold text-[#09090B] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {compoExportBusy === 'pdf' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileDown className="w-3.5 h-3.5" />
                    )}
                    <span>PDF</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(compoExportBusy)}
                    onClick={() => handleCompositeLightboxExport('png')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141417] hover:bg-[#27272A] border border-[#27272A] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {compoExportBusy === 'png' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    )}
                    <span>PNG</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(compoExportBusy)}
                    onClick={() => handleCompositeLightboxExport('jpg')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141417] hover:bg-[#27272A] border border-[#27272A] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {compoExportBusy === 'jpg' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    )}
                    <span>JPG</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={isDownloadingLightbox}
                  onClick={handleDownloadActiveLightbox}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#141417] hover:bg-[#27272A] border border-[#27272A] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isDownloadingLightbox ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  )}
                  <span>Baixar</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setLightboxState(null)}
                aria-label="Fechar visualização"
                className="p-2 rounded-lg bg-[#141417] hover:bg-[#27272A] border border-[#27272A] text-[#F4F4F5] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Imagem Centralizada + Controles Anterior/Próxima */}
          <div
            ref={lightboxContainerRef}
            onClick={(e) => e.stopPropagation()}
            {...lightboxViewportProps}
            className={`relative flex-1 flex items-center justify-center max-w-5xl w-full mx-auto my-4 min-h-0 overflow-hidden touch-none select-none ${
              isLightboxDragging
                ? 'cursor-grabbing'
                : isLightboxZoomed
                ? 'cursor-grab'
                : 'cursor-zoom-in'
            }`}
          >
            {lightboxState.items.length > 1 && (
              <button
                type="button"
                onMouseDown={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                onClick={() => navigateLightbox(-1)}
                aria-label="Foto anterior"
                className="absolute left-0 sm:left-2 z-20 p-2.5 rounded-full bg-[#141417]/90 hover:bg-[#27272A] border border-[#27272A] text-[#F4F4F5] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <div
              ref={lightboxContentRef}
              style={lightboxContentStyle}
              className="inline-flex items-center justify-center max-w-full max-h-full"
            >
              <img
                src={activeLightboxDisplayUrl}
                alt={activeLightboxItem.label || displayName}
                draggable={false}
                className="max-h-[80vh] max-w-full rounded-xl border border-[#27272A] object-contain shadow-2xl"
              />
            </div>

            {lightboxState.items.length > 1 && (
              <button
                type="button"
                onMouseDown={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                onClick={() => navigateLightbox(1)}
                aria-label="Próxima foto"
                className="absolute right-0 sm:right-2 z-20 p-2.5 rounded-full bg-[#141417]/90 hover:bg-[#27272A] border border-[#27272A] text-[#F4F4F5] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="h-5 flex items-center justify-center">
            {compoExportError && (
              <span className="text-xs text-red-400">{compoExportError}</span>
            )}
          </div>
        </div>
      )}

      {/* Modal de Confirmação Irreversível (Exclusão Definitiva - Admin Only) */}
      {isAdmin && isPermanentDeleteModalOpen && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            if (deletionActionLoading !== 'confirm') {
              setIsPermanentDeleteModalOpen(false);
              setDeleteConfirmInput('');
            }
          }}
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-content-fade"
          role="dialog"
          aria-modal="true"
          aria-labelledby="permanent-delete-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[calc(100vw-2rem)] sm:w-full max-w-md bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/25 flex items-center justify-center text-red-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3
                  id="permanent-delete-title"
                  className="text-base font-semibold text-[#F4F4F5]"
                >
                  Excluir talento permanentemente?
                </h3>
              </div>
            </div>

            <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-3.5 py-2.5 text-xs font-medium text-red-400">
              Atenção: esta ação é permanente e irreversível.
            </div>

            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Ao confirmar, o perfil de{' '}
              <span className="font-semibold text-[#F4F4F5]">
                {displayName}
              </span>{' '}
              e todos os seus dados cadastrais (documentos, medidas, contatos e
              histórico) serão removidos definitivamente do sistema e não poderão
              ser recuperados.
            </p>

            <div className="space-y-1.5">
              <label
                htmlFor="confirm-permanent-delete-input"
                className="block text-xs text-[#A1A1AA]"
              >
                Para confirmar, digite{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#09090B] border border-[#27272A] font-mono font-semibold text-red-400">
                  excluir
                </code>{' '}
                no campo abaixo:
              </label>
              <input
                id="confirm-permanent-delete-input"
                type="text"
                autoComplete="off"
                placeholder="Digite excluir"
                value={deleteConfirmInput}
                disabled={deletionActionLoading === 'confirm'}
                onChange={(e) =>
                  setDeleteConfirmInput(stripEmojis(e.target.value))
                }
                className="w-full min-w-0 px-3 py-2.5 bg-[#09090B] border border-[#27272A] focus:border-red-500 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#27272A]">
              <button
                type="button"
                disabled={deletionActionLoading === 'confirm'}
                onClick={() => {
                  setIsPermanentDeleteModalOpen(false);
                  setDeleteConfirmInput('');
                }}
                className="px-4 py-2 rounded-lg bg-[#09090B] hover:bg-[#1C1C21] border border-[#27272A] text-xs font-medium text-[#F4F4F5] disabled:opacity-50 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  deletionActionLoading === 'confirm' ||
                  deleteConfirmInput.trim().toLowerCase() !== 'excluir'
                }
                onClick={handleClickConfirmDeletion}
                className="theme-dark-preserve inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {deletionActionLoading === 'confirm' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Excluindo...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Excluir definitivamente</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Compromisso da Agenda do Talento */}
      <EventDetailModal
        isOpen={agendaModalState.isOpen}
        mode={agendaModalState.mode}
        event={agendaModalState.event}
        talents={talent ? [talent] : []}
        defaultTalent={
          talent ? { id: String(talent.id), name: displayName } : null
        }
        onClose={() =>
          setAgendaModalState({ isOpen: false, mode: 'view', event: null })
        }
        onCreate={(payload) => createCalendarEvent(payload, user)}
        onUpdate={(eventId, updates) => updateCalendarEvent(eventId, updates, user)}
        onDelete={(eventId) => deleteCalendarEvent(eventId)}
      />
    </div>,
    document.body
  );
}
