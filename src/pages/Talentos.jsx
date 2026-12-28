import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Users,
  UserCheck,
  Clock,
  Sparkles,
  CheckSquare,
  Search,
  Plus,
  LayoutGrid,
  Grid3X3,
  Square,
  List,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  X,
  Package,
  Download,
  Trash2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Link2,
  Upload,
  Camera,
} from 'lucide-react';
import FilterSidebar, { cloneFilters } from '../components/FilterSidebar';
import PageHeader from '../components/ui/PageHeader';
import TalentCard, {
  TalentActionMenuItems,
  formatTitleCase,
} from '../components/talents/TalentCard';
import TalentList from '../components/talents/TalentList';
import TalentOverviewModal from '../components/talents/TalentOverviewModal';
import ConfirmDeleteModal from '../components/talents/ConfirmDeleteModal';
import SharePolasModal from '../components/talents/SharePolasModal';
import PendingUpdatesModal from '../components/talents/PendingUpdatesModal';
import { OnlineInfosheetModal } from '../components/talent-form/OnlineInfosheetModal';
import ImportTalentsModal from '../components/ImportTalentsModal';
import CreateOrAddPackageModal from '../components/packages/CreateOrAddPackageModal';
import { TalentCardSkeleton } from '../components/ui/Skeleton';
import ErrorBoundary from '../components/ErrorBoundary';
import {
  INITIAL_NORMALIZED_FILTERS,
  buildNormalizedFiltersFromSettings,
} from '../data/mockFilters';
import { useTalentSettings } from '../context/TalentSettingsContext';
import {
  matchesFilterCategory,
  normalizeText,
  STATUS_MAP_BY_OPTION,
  STATUS_OPTION_BY_LABEL,
} from '../utils/talentFilterUtils';
import {
  purgeExpiredDeletedTalents,
  softDeleteTalent,
  softDeleteTalentsBatch,
  updateTalentStatus,
} from '../services/talentsService';
import { logActivity } from '../services/auditLogService';
import { stripEmojis } from '../utils/fichaValidation';
import { auth } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { subscribePackages } from '../services/packagesService';
import { usePendingActions } from '../context/PendingActionsContext';
import { useMediaTrash } from '../context/MediaTrashContext';
import { purgeExpiredTrashMedia } from '../services/mediaTrashService';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const PAGE_SIZE = 12;
const CARD_DENSITY_STORAGE_KEY = 'pose_talentos_card_density';
const VALID_CARD_DENSITIES = new Set(['large', 'medium', 'compact']);

const CARD_GRID_CLASS_MAP = {
  large: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4',
  medium:
    'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3',
  compact:
    'grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-2.5',
};

const CARD_DENSITY_OPTIONS = [
  { id: 'large', label: 'Grande', title: 'Cartões grandes', icon: Square },
  { id: 'medium', label: 'Médio', title: 'Cartões médios', icon: LayoutGrid },
  { id: 'compact', label: 'Compacto', title: 'Cartões compactos', icon: Grid3X3 },
];

function readStoredCardDensity() {
  try {
    const saved = window.localStorage.getItem(CARD_DENSITY_STORAGE_KEY);
    return VALID_CARD_DENSITIES.has(saved) ? saved : 'large';
  } catch {
    return 'large';
  }
}

function createDefaultTalentosFilters() {
  return cloneFilters(INITIAL_NORMALIZED_FILTERS, true);
}

function toDateSafe(value) {
  if (!value) return null;
  if (typeof value?.toDate === 'function') {
    const d = value.toDate();
    return Number.isNaN(d?.getTime?.()) ? null : d;
  }
  if (typeof value === 'object' && typeof value.seconds === 'number') {
    const d = new Date(value.seconds * 1000);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isTalentCreatedThisMonth(talent, referenceNow = new Date()) {
  if (!talent) return false;
  if (talent.isNewThisMonth) return true;
  const createdDate =
    toDateSafe(talent.createdAt) ||
    toDateSafe(talent.createdAtIso) ||
    toDateSafe(talent.updatedAt);
  if (!createdDate) return false;
  return (
    createdDate.getMonth() === referenceNow.getMonth() &&
    createdDate.getFullYear() === referenceNow.getFullYear()
  );
}

export default function Talentos({
  talents = [],
  packages: propPackages = null,
  onOpenAddTalent,
  onTalentsDeleted,
  onTalentStatusUpdated,
  isLoading: externalLoading,
  error: loadError,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAdmin, authLoading } = useAuth();
  const {
    activePendingUpdates,
    pendingUpdatesByTalentId,
    standByCount,
    pendingPolasCount,
  } = usePendingActions();
  const { trashItems, trashCount, openTrash } = useMediaTrash();
  const { settings } = useTalentSettings();
  const [filters, setFilters] = useState(() =>
    cloneFilters(buildNormalizedFiltersFromSettings(settings), true)
  );

  useEffect(() => {
    const freshTemplate = buildNormalizedFiltersFromSettings(settings);
    setFilters((prev) => {
      const prevMap = new Map((prev || []).map((c) => [c.id, c]));
      return cloneFilters(freshTemplate, true).map((cat) => {
        const prevCat = prevMap.get(cat.id);
        if (!prevCat) return cat;
        const prevCompMap = new Map(
          (prevCat.components || []).map((c) => [c.name, c])
        );
        return {
          ...cat,
          defaultExpanded: prevCat.defaultExpanded,
          components: cat.components.map((comp) => {
            const prevComp = prevCompMap.get(comp.name);
            if (!prevComp) return comp;
            const prevSelectedSet = new Set(
              (prevComp.options || [])
                .filter((o) => o.selected)
                .map((o) => String(o.value))
            );
            return {
              ...comp,
              ...(comp.type === 'range'
                ? {
                    minValue: prevComp.minValue ?? comp.minValue,
                    maxValue: prevComp.maxValue ?? comp.maxValue,
                  }
                : {}),
              options: (comp.options || []).map((opt) => ({
                ...opt,
                selected: prevSelectedSet.has(String(opt.value)),
              })),
            };
          }),
        };
      });
    });
  }, [settings]);
  const [onlyNewThisMonth, setOnlyNewThisMonth] = useState(
    () => searchParams.get('filter') === 'novos-mes'
  );
  const [pendingFilter, setPendingFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('CARDS');
  const [cardDensity, setCardDensity] = useState(readStoredCardDensity);
  const [activeLetter, setActiveLetter] = useState('ALL');
  const [sortBy, setSortBy] = useState('pending_first');
  const [selectedIds, setSelectedIds] = useState([]);
  const [isActionsOpen, setIsActionsOpen] = useState(false);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [overviewState, setOverviewState] = useState({
    talent: null,
    tab: 'Info',
  });
  const [deleteTargets, setDeleteTargets] = useState([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [isShareFichaOpen, setIsShareFichaOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [fallbackPackages, setFallbackPackages] = useState([]);
  const packagesList = useMemo(
    () =>
      Array.isArray(propPackages)
        ? propPackages
        : Array.isArray(fallbackPackages)
        ? fallbackPackages
        : [],
    [propPackages, fallbackPackages]
  );

  useEffect(() => {
    if (Array.isArray(propPackages)) {
      return undefined;
    }
    if (authLoading) {
      return undefined;
    }
    if (!user || !auth.currentUser) {
      setFallbackPackages([]);
      return undefined;
    }

    const unsub = subscribePackages(
      (items) => setFallbackPackages(Array.isArray(items) ? items : []),
      (err) => console.error('Erro ao carregar pacotes em Talentos:', err),
      { includeDeleted: false }
    );
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [propPackages, user?.uid, authLoading]);
  const [packageModalState, setPackageModalState] = useState({
    isOpen: false,
    mode: 'create',
    talents: [],
  });
  const [isPendingUpdatesOpen, setIsPendingUpdatesOpen] = useState(false);
  const [pendingUpdatesFocusTalentId, setPendingUpdatesFocusTalentId] =
    useState(null);
  const [polasShareTalent, setPolasShareTalent] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [toastMessage, setToastMessage] = useState(
    () => location.state?.toast || null
  );
  const actionsRef = useRef(null);
  const contextMenuRef = useRef(null);

  const isLoading = Boolean(authLoading || externalLoading);

  const activeTalents = useMemo(
    () =>
      Array.isArray(talents)
        ? talents.filter((t) => Boolean(t) && t.isDeleted !== true)
        : [],
    [talents]
  );

  const activeTalentIdSet = useMemo(
    () => new Set(activeTalents.map((t) => String(t.id))),
    [activeTalents]
  );

  const unassignedPendingPolasCount = useMemo(
    () =>
      activePendingUpdates.filter(
        (item) => !item?.talentId || !activeTalentIdSet.has(String(item.talentId))
      ).length,
    [activePendingUpdates, activeTalentIdSet]
  );

  useEffect(() => {
    if (
      !authLoading &&
      user?.uid &&
      auth.currentUser &&
      isAdmin &&
      Array.isArray(talents) &&
      talents.length > 0
    ) {
      purgeExpiredDeletedTalents(talents, { isAdmin });
    }
  }, [talents, isAdmin, user?.uid, authLoading]);

  useEffect(() => {
    if (
      !authLoading &&
      user?.uid &&
      auth.currentUser &&
      Array.isArray(trashItems) &&
      trashItems.length > 0
    ) {
      purgeExpiredTrashMedia(trashItems);
    }
  }, [trashItems, user?.uid, authLoading]);

  useEffect(() => {
    if (location.state?.toast) {
      setToastMessage(location.state.toast);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(
      () => setToastMessage(null),
      toastMessage.duration || 6000
    );
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (!isActionsOpen) return;
    const handleOutside = (event) => {
      if (actionsRef.current && !actionsRef.current.contains(event.target)) {
        setIsActionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isActionsOpen]);

  useEffect(() => {
    if (!contextMenu) return undefined;

    const menuEl = contextMenuRef.current;
    if (menuEl) {
      const rect = menuEl.getBoundingClientRect();
      const margin = 16;
      const maxX = Math.max(margin, window.innerWidth - rect.width - margin);
      const maxY = Math.max(margin, window.innerHeight - rect.height - margin);
      const clampedX = Math.min(Math.max(margin, contextMenu.x), maxX);
      const clampedY = Math.min(Math.max(margin, contextMenu.y), maxY);
      if (clampedX !== contextMenu.x || clampedY !== contextMenu.y) {
        setContextMenu((prev) =>
          prev ? { ...prev, x: clampedX, y: clampedY } : null
        );
      }
    }

    const handlePointerDown = (event) => {
      if (event.target?.closest?.('[data-talent-context-menu="true"]')) return;
      setContextMenu(null);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setContextMenu(null);
    };
    const handleClose = () => setContextMenu(null);

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleClose, true);
    window.addEventListener('resize', handleClose);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleClose, true);
      window.removeEventListener('resize', handleClose);
    };
  }, [contextMenu]);

  const handleChangeCardDensity = (nextDensity) => {
    if (!VALID_CARD_DENSITIES.has(nextDensity)) return;
    setCardDensity(nextDensity);
    try {
      window.localStorage.setItem(CARD_DENSITY_STORAGE_KEY, nextDensity);
    } catch {
      // ignore storage errors in private mode
    }
  };

  const handleOpenTalentContextMenu = (e, talent) => {
    if (!talent) return;
    e.preventDefault();
    e.stopPropagation();
    const margin = 16;
    const estimatedWidth = 208;
    const estimatedHeight = 216;
    const maxX = Math.max(margin, window.innerWidth - estimatedWidth - margin);
    const maxY = Math.max(margin, window.innerHeight - estimatedHeight - margin);
    setContextMenu({
      x: Math.min(Math.max(margin, e.clientX), maxX),
      y: Math.min(Math.max(margin, e.clientY), maxY),
      talent,
    });
  };

  useEffect(() => {
    const filterParam = searchParams.get('filter');
    const statusParam = searchParams.get('status');

    setOnlyNewThisMonth(filterParam === 'novos-mes');

    if (statusParam) {
      const targetValue = STATUS_OPTION_BY_LABEL[normalizeText(statusParam)];
      if (targetValue) {
        setFilters((prev) =>
          prev.map((cat) => {
            if (cat.id !== 'status') return cat;
            return {
              ...cat,
              components: cat.components.map((comp) => ({
                ...comp,
                options: comp.options.map((opt) => ({
                  ...opt,
                  selected: String(opt.value) === String(targetValue),
                })),
              })),
            };
          })
        );
      }
    }
  }, [searchParams]);

  useEffect(() => {
    const talentParam = searchParams.get('talent');
    if (!talentParam || activeTalents.length === 0) return;

    const matched = activeTalents.find(
      (t) => String(t.id) === String(talentParam)
    );
    if (matched) {
      const requestedTab = searchParams.get('tab');
      const hasPendingPolas = (pendingUpdatesByTalentId[matched.id] || 0) > 0;
      const resolvedTab = requestedTab
        ? requestedTab
        : hasPendingPolas
        ? 'Registro'
        : 'Info';
      setOverviewState({
        talent: matched,
        tab: resolvedTab,
      });
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('talent');
      nextParams.delete('tab');
      setSearchParams(nextParams, { replace: true });
    }
  }, [searchParams, setSearchParams, activeTalents, pendingUpdatesByTalentId]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchQuery,
    activeLetter,
    filters,
    sortBy,
    onlyNewThisMonth,
    pendingFilter,
  ]);

  useEffect(() => {
    setOverviewState((prev) => {
      if (!prev.talent?.id) return prev;
      const latest = activeTalents.find(
        (t) => String(t.id) === String(prev.talent.id)
      );
      if (!latest) return { talent: null, tab: 'Info' };
      return latest === prev.talent ? prev : { ...prev, talent: latest };
    });
  }, [activeTalents]);

  const kpiStats = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    let ativos = 0;
    let standby = 0;
    let novosMes = 0;

    activeTalents.forEach((t) => {
      if (t.status === 'Ativo') ativos += 1;
      else if (t.status === 'Stand by') standby += 1;

      if (isTalentCreatedThisMonth(t, now)) {
        novosMes += 1;
      }
    });

    return {
      total: activeTalents.length,
      ativos,
      standby,
      novosMes,
      selecionados: selectedIds.length,
    };
  }, [activeTalents, selectedIds.length]);

  const filteredTalents = useMemo(() => {
    const query = normalizeText(searchQuery);
    const now = new Date();

    const list = activeTalents.filter((talent) => {
      if (pendingFilter === 'standby') {
        if (String(talent.status || '').trim().toLowerCase() !== 'stand by') {
          return false;
        }
      } else if (pendingFilter === 'polas') {
        if ((pendingUpdatesByTalentId[talent.id] || 0) <= 0) {
          return false;
        }
      }

      if (onlyNewThisMonth && !isTalentCreatedThisMonth(talent, now)) {
        return false;
      }

      if (!filters.every((cat) => matchesFilterCategory(talent, cat))) {
        return false;
      }

      const stage = normalizeText(talent.stageName || talent.fullName);
      const firstChar = stage.charAt(0).toUpperCase();

      if (activeLetter === '#') {
        if (/^[A-Z]$/.test(firstChar)) return false;
      } else if (activeLetter !== 'ALL') {
        if (firstChar !== activeLetter) return false;
      }

      if (query) {
        const searchable = [
          talent.stageName,
          talent.fullName,
          talent.code,
          talent.category,
          ...(Array.isArray(talent.categories) ? talent.categories : []),
          talent.officeName,
          talent.officeSubtitle,
          talent.attributes?.city,
          ...(Array.isArray(talent.attributes?.tags) ? talent.attributes.tags : []),
        ]
          .map(normalizeText)
          .join(' ');
        if (!searchable.includes(query)) return false;
      }

      return true;
    });

    const getSortTimestamp = (t) => {
      const d =
        toDateSafe(t.updatedAt) ||
        toDateSafe(t.updatedAtIso) ||
        toDateSafe(t.createdAt) ||
        toDateSafe(t.createdAtIso);
      return d ? d.getTime() : 0;
    };

    const getCreatedTimestamp = (t) => {
      const d = toDateSafe(t.createdAt) || toDateSafe(t.createdAtIso);
      return d ? d.getTime() : 0;
    };

    const sorted = [...list];
    sorted.sort((a, b) => {
      const nameA = normalizeText(a.stageName || a.fullName);
      const nameB = normalizeText(b.stageName || b.fullName);
      if (sortBy === 'name_asc') return nameA.localeCompare(nameB);
      if (sortBy === 'name_desc') return nameB.localeCompare(nameA);
      if (sortBy === 'status') {
        return String(a.status || '').localeCompare(String(b.status || ''));
      }
      if (sortBy === 'newest') {
        return getCreatedTimestamp(b) - getCreatedTimestamp(a);
      }
      if (sortBy === 'updated_desc') {
        return getSortTimestamp(b) - getSortTimestamp(a);
      }

      const isPendingA =
        String(a.status || '').trim().toLowerCase() === 'stand by' ||
        (pendingUpdatesByTalentId[a.id] || 0) > 0;
      const isPendingB =
        String(b.status || '').trim().toLowerCase() === 'stand by' ||
        (pendingUpdatesByTalentId[b.id] || 0) > 0;
      if (isPendingA !== isPendingB) {
        return isPendingA ? -1 : 1;
      }
      return getSortTimestamp(b) - getSortTimestamp(a);
    });

    return sorted;
  }, [
    activeTalents,
    filters,
    activeLetter,
    searchQuery,
    sortBy,
    onlyNewThisMonth,
    pendingFilter,
    pendingUpdatesByTalentId,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredTalents.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedTalents = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTalents.slice(start, start + PAGE_SIZE);
  }, [filteredTalents, safePage]);

  const allFilteredSelected =
    filteredTalents.length > 0 &&
    filteredTalents.every((t) => selectedIds.includes(t.id));

  const toggleSelectTalent = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      const visibleSet = new Set(filteredTalents.map((t) => t.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([
        ...selectedIds,
        ...filteredTalents.map((t) => t.id),
      ]);
      setSelectedIds(Array.from(merged));
    }
  };

  const handleResetAllFilters = () => {
    setFilters(cloneFilters(buildNormalizedFiltersFromSettings(settings), true));
    setSearchQuery('');
    setActiveLetter('ALL');
    setOnlyNewThisMonth(false);
    setPendingFilter('all');
    setSearchParams({}, { replace: true });
  };

  const handleTogglePendingFilter = (mode) => {
    const nextMode = pendingFilter === mode ? 'all' : mode;
    setPendingFilter(nextMode);

    if (nextMode !== 'all') {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('status');
      setSearchParams(nextParams, { replace: true });

      setFilters((prev) =>
        prev.map((cat) => {
          if (cat.id !== 'status') return cat;
          return {
            ...cat,
            components: cat.components.map((comp) => ({
              ...comp,
              options: comp.options.map((opt) => ({
                ...opt,
                selected: false,
              })),
            })),
          };
        })
      );
    }
  };

  const handleToggleNewThisMonth = () => {
    const nextActive = !onlyNewThisMonth;
    setOnlyNewThisMonth(nextActive);
    const nextParams = new URLSearchParams(searchParams);
    if (nextActive) {
      nextParams.set('filter', 'novos-mes');
    } else {
      nextParams.delete('filter');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleQuickStatusFilter = (statusValue) => {
    setPendingFilter('all');
    if (!statusValue) {
      setOnlyNewThisMonth(false);
    }

    const nextParams = new URLSearchParams(searchParams);
    if (statusValue && STATUS_MAP_BY_OPTION[statusValue]) {
      nextParams.set('status', STATUS_MAP_BY_OPTION[statusValue]);
    } else {
      nextParams.delete('status');
      nextParams.delete('filter');
    }
    setSearchParams(nextParams, { replace: true });

    setFilters((prev) =>
      prev.map((cat) => {
        if (cat.id !== 'status') return cat;
        return {
          ...cat,
          components: cat.components.map((comp) => ({
            ...comp,
            options: comp.options.map((opt) => ({
              ...opt,
              selected: statusValue
                ? String(opt.value) === String(statusValue)
                : false,
            })),
          })),
        };
      })
    );
  };

  const handleAddTalent = () => {
    if (onOpenAddTalent) {
      onOpenAddTalent();
    } else {
      navigate('/talentos/novo');
    }
  };

  const requestDeleteSingle = (talent) => {
    if (!talent?.id) return;
    setDeleteError('');
    setDeleteTargets([talent]);
  };

  const requestDeleteSelected = () => {
    const selectedTalents = activeTalents.filter((t) =>
      selectedIds.includes(t.id)
    );
    setIsActionsOpen(false);
    if (selectedTalents.length === 0) return;
    setDeleteError('');
    setDeleteTargets(selectedTalents);
  };

  const handleOpenPackageAction = (targetMode = 'create') => {
    setIsActionsOpen(false);
    const chosen = activeTalents.filter((t) => selectedIds.includes(t.id));
    if (chosen.length === 0) {
      setToastMessage({
        type: 'warning',
        title:
          targetMode === 'add'
            ? 'Selecione pelo menos um talento para incluir em um pacote.'
            : 'Selecione pelo menos um talento para a criação do pacote.',
      });
      return;
    }
    setPackageModalState({
      isOpen: true,
      mode: targetMode,
      talents: chosen,
    });
  };

  const handleConfirmDelete = async () => {
    const targetsSnapshot = [...deleteTargets];
    const ids = targetsSnapshot.map((t) => t.id).filter(Boolean);
    if (ids.length === 0) return;

    setIsDeleting(true);
    setDeleteError('');

    try {
      let softDeleteMeta = null;
      if (ids.length === 1) {
        softDeleteMeta = await softDeleteTalent(targetsSnapshot[0]);
      } else {
        softDeleteMeta = await softDeleteTalentsBatch(targetsSnapshot);
      }

      const scheduledDeleteAt = softDeleteMeta?.scheduledDeleteAt || null;

      await Promise.allSettled(
        targetsSnapshot.map((t) =>
          logActivity({
            action: 'deleted',
            talentId: t.id,
            talentName: formatTitleCase(
              t.stageName || t.fullName || 'Talento'
            ),
            talentCode: t.code || '',
            talentPhoto: t.photoUrl || t.coverUrl || null,
            details: 'Exclusão solicitada (aguardando 24h)',
            scheduledDeleteAt,
          })
        )
      );

      setDeleteTargets([]);
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));

      if (overviewState.talent && ids.includes(overviewState.talent.id)) {
        setOverviewState({ talent: null, tab: 'Info' });
      }

      onTalentsDeleted?.(ids);

      setToastMessage({
        type: 'success',
        title:
          ids.length === 1
            ? 'Perfil movido para exclusão'
            : `${ids.length} perfis movidos para exclusão`,
        subtitle:
          'Perfil movido para exclusão (permanecerá revisável por 24h).',
      });
    } catch (err) {
      console.error('Erro ao excluir talento(s):', err);
      setDeleteError(
        err?.message ||
          'Não foi possível excluir do Firestore. Verifique suas permissões e tente novamente.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleMarkInactive = async (talent) => {
    if (!talent?.id) return;
    const prevStatus = talent.status || 'Ativo';
    const displayName = formatTitleCase(
      talent.stageName || talent.fullName || 'Talento'
    );

    try {
      await updateTalentStatus(talent.id, 'Inativo');
      onTalentStatusUpdated?.(talent.id, 'Inativo');

      await logActivity({
        action: 'status_changed',
        talentId: talent.id,
        talentName: displayName,
        talentCode: talent.code || '',
        talentPhoto: talent.photoUrl || talent.coverUrl || null,
        details: `Status alterado: ${prevStatus} → Inativo`,
      });

      if (overviewState.talent?.id === talent.id) {
        setOverviewState((prev) => ({
          ...prev,
          talent: prev.talent
            ? {
                ...prev.talent,
                status: 'Inativo',
                overview: {
                  ...prev.talent.overview,
                  info: {
                    ...prev.talent.overview?.info,
                    status: 'Inativo',
                  },
                },
              }
            : null,
        }));
      }

      setToastMessage({
        type: 'success',
        title: 'Status atualizado',
        subtitle: `${displayName} foi marcado como Inativo.`,
      });
    } catch (err) {
      console.error('Erro ao atualizar status do talento:', err);
      setToastMessage({
        type: 'error',
        title: 'Erro ao atualizar status',
        subtitle:
          err?.message || 'Não foi possível marcar o talento como Inativo.',
      });
    }
  };

  const handleActivateTalent = async (talent) => {
    if (!talent?.id) return;
    const prevStatus = talent.status || 'Stand by';
    const displayName = formatTitleCase(
      talent.stageName || talent.fullName || 'Talento'
    );

    try {
      await updateTalentStatus(talent.id, 'Ativo');
      onTalentStatusUpdated?.(talent.id, 'Ativo');

      await logActivity({
        action: 'status_changed',
        talentId: talent.id,
        talentName: displayName,
        talentCode: talent.code || '',
        talentPhoto: talent.photoUrl || talent.coverUrl || null,
        details: `Status alterado: ${prevStatus} → Ativo`,
      });

      if (overviewState.talent?.id === talent.id) {
        setOverviewState((prev) => ({
          ...prev,
          talent: prev.talent
            ? {
                ...prev.talent,
                status: 'Ativo',
                personal: {
                  ...prev.talent.personal,
                  status: '1',
                },
                overview: {
                  ...prev.talent.overview,
                  info: {
                    ...prev.talent.overview?.info,
                    status: 'Ativo',
                  },
                },
              }
            : null,
        }));
      }

      setToastMessage({
        type: 'success',
        title: 'Talento ativado com sucesso!',
        subtitle: `${displayName} agora está com status Ativo.`,
      });
    } catch (err) {
      console.error('Erro ao ativar talento:', err);
      setToastMessage({
        type: 'error',
        title: 'Erro ao ativar talento',
        subtitle:
          err?.message || 'Não foi possível atualizar o status para Ativo.',
      });
    }
  };

  const handleEditTalent = (talent) => {
    if (!talent?.id) return;
    setOverviewState({ talent: null, tab: 'Info' });
    navigate(`/talentos/editar/${talent.id}`);
  };

  const handleExportCsv = () => {
    const targets =
      selectedIds.length > 0
        ? activeTalents.filter((t) => selectedIds.includes(t.id))
        : filteredTalents;
    const rows = [
      [
        'Codigo',
        'Nome Artistico',
        'Nome Completo',
        'Status',
        'Categorias',
        'Unidade',
      ],
      ...targets.map((t) => [
        t.code || '',
        formatTitleCase(t.stageName),
        formatTitleCase(t.fullName),
        t.status || 'Ativo',
        (t.categories || [t.category || 'Modelo']).join(' / '),
        `${t.officeName || 'ÉVORA'} ${t.officeSubtitle || 'MODELS'}`,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'talentos-evora.csv';
    link.click();
    URL.revokeObjectURL(url);
    setIsActionsOpen(false);
  };

  const handleOpenSelectedInCompoMake = () => {
    setIsActionsOpen(false);
    const selectedTalents = activeTalents.filter((t) =>
      selectedIds.includes(t.id)
    );
    if (selectedTalents.length === 0) {
      setToastMessage({
        type: 'error',
        title: 'Selecione pelo menos um talento para abrir no CompositeMaker.',
        duration: 3500,
      });
      return;
    }

    navigate('/compomake', {
      state: {
        talent: selectedTalents[0],
        selectedTalents,
      },
    });
  };

  const startCount =
    filteredTalents.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endCount = Math.min(safePage * PAGE_SIZE, filteredTalents.length);

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] overflow-x-clip">
      {toastMessage && (
        <div
          className={`fixed top-20 left-4 sm:left-auto right-4 sm:right-6 z-50 max-w-[calc(100vw-2rem)] sm:max-w-md px-4 py-3.5 rounded-xl shadow-2xl border border-l-4 ${
            toastMessage.type === 'error'
              ? 'bg-[#1A0D0E] border-red-500/40 border-l-red-500 text-red-100 theme-dark-preserve'
              : toastMessage.type === 'warning'
              ? 'bg-[#141417] border-amber-500/40 border-l-amber-400 text-[#F4F4F5]'
              : toastMessage.type === 'info'
              ? 'bg-[#141417] border-[#27272A] border-l-[#FAFAFA] text-[#F4F4F5]'
              : 'bg-[#141417] border-[#27272A] border-l-[#10B981] text-[#F4F4F5]'
          } flex items-start gap-3 animate-content-fade`}
        >
          {toastMessage.type === 'error' ? (
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          ) : toastMessage.type === 'warning' ? (
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          ) : toastMessage.type === 'info' ? (
            <AlertCircle className="w-5 h-5 text-[#FAFAFA] shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
          )}
          <div className="flex-1 text-xs">
            <p
              className={`font-semibold ${
                toastMessage.type === 'error'
                  ? 'text-red-100'
                  : 'text-[#F4F4F5]'
              }`}
            >
              {toastMessage.title}
            </p>
            {toastMessage.subtitle && (
              <p
                className={`mt-0.5 leading-relaxed ${
                  toastMessage.type === 'error'
                    ? 'text-red-200/80'
                    : 'text-[#A1A1AA]'
                }`}
              >
                {toastMessage.subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className={`cursor-pointer ${
              toastMessage.type === 'error'
                ? 'text-red-300/70 hover:text-red-100'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="max-w-[1600px] w-full mx-auto px-4 md:px-6 lg:px-8 py-6 space-y-5 min-w-0">
        {/* 1. Header & KPI Strip */}
        <PageHeader
          title="Talentos"
          subtitle="Gestão de talentos da agência"
          headerClassName="flex flex-col xl:flex-row xl:items-center justify-between gap-4"
        >

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => handleQuickStatusFilter(null)}
              className="min-w-0 bg-[#141417] border border-[#27272A] hover:border-zinc-500 rounded-xl p-3 sm:px-3.5 sm:py-2.5 flex items-center gap-2.5 sm:gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold text-[#F4F4F5] leading-none tabular-nums">
                  {kpiStats.total}
                </div>
                <div className="text-[11px] leading-tight text-[#A1A1AA] mt-1">
                  Total de talentos
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleQuickStatusFilter('1')}
              className="min-w-0 bg-[#141417] border border-[#27272A] hover:border-zinc-500 rounded-xl p-3 sm:px-3.5 sm:py-2.5 flex items-center gap-2.5 sm:gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#10B981] shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold text-[#F4F4F5] leading-none tabular-nums">
                  {kpiStats.ativos}
                </div>
                <div className="text-[11px] leading-tight text-[#A1A1AA] mt-1">
                  Ativos
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleTogglePendingFilter('standby')}
              data-standby-kpi={
                kpiStats.standby > 0
                  ? pendingFilter === 'standby'
                    ? 'active'
                    : 'alert'
                  : 'neutral'
              }
              className={`min-w-0 rounded-xl p-3 sm:px-3.5 sm:py-2.5 flex items-center gap-2.5 sm:gap-3 text-left transition-colors cursor-pointer border ${
                pendingFilter === 'standby'
                  ? 'bg-amber-500/15 border-amber-500 ring-1 ring-amber-500/40'
                  : kpiStats.standby > 0
                  ? 'bg-[#141417] border-amber-500/50 hover:border-amber-400'
                  : 'bg-[#141417] border-[#27272A] hover:border-zinc-500'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                  kpiStats.standby > 0
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                    : 'bg-[#09090B] border-[#27272A] text-[#A1A1AA]'
                }`}
              >
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold text-[#F4F4F5] leading-none tabular-nums">
                  {kpiStats.standby}
                </div>
                <div className="text-[11px] leading-tight text-[#A1A1AA] mt-1">
                  Stand by
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleToggleNewThisMonth}
              className={`min-w-0 border rounded-xl p-3 sm:px-3.5 sm:py-2.5 flex items-center gap-2.5 sm:gap-3 text-left transition-colors cursor-pointer ${
                onlyNewThisMonth
                  ? 'bg-[#1C1C21] border-[#FAFAFA]/60'
                  : 'bg-[#141417] border-[#27272A] hover:border-zinc-500'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] shrink-0">
                <Sparkles
                  className={`w-4 h-4 ${
                    onlyNewThisMonth ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold text-[#F4F4F5] leading-none tabular-nums">
                  {kpiStats.novosMes}
                </div>
                <div className="text-[11px] leading-tight text-[#A1A1AA] mt-1">
                  Novos no mês
                </div>
              </div>
            </button>

            <div className="col-span-2 sm:col-span-1 min-w-0 bg-[#141417] border border-[#27272A] rounded-xl p-3 sm:px-3.5 sm:py-2.5 flex items-center gap-2.5 sm:gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
                <CheckSquare className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-lg font-bold text-[#F4F4F5] leading-none tabular-nums">
                  {kpiStats.selecionados}
                </div>
                <div className="text-[11px] leading-tight text-[#A1A1AA] mt-1">
                  Selecionados
                </div>
              </div>
            </div>
          </div>
        </PageHeader>

        {/* Banner Dedicado de Pendências */}
        {(standByCount > 0 || pendingPolasCount > 0) && (
          <section
            data-pending-banner="true"
            aria-label="Ações pendentes do elenco"
            className="min-w-0 max-w-full bg-amber-500/10 border border-amber-500/40 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-content-fade"
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <span className="relative flex h-2.5 w-2.5 shrink-0 mt-1 sm:mt-0">
                <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500" />
              </span>
              <div className="min-w-0">
                <p
                  data-pending-banner-title="true"
                  className="text-xs sm:text-sm font-semibold text-[#F4F4F5]"
                >
                  Atenção: existem pendências aguardando revisão do booker
                </p>
                <p
                  data-pending-banner-sub="true"
                  className="text-[11px] sm:text-xs text-amber-200/90 mt-0.5"
                >
                  {[
                    standByCount > 0
                      ? `${standByCount} ${
                          standByCount === 1
                            ? 'cadastro em Stand by'
                            : 'cadastros em Stand by'
                        }`
                      : null,
                    pendingPolasCount > 0
                      ? `${pendingPolasCount} ${
                          pendingPolasCount === 1
                            ? 'envio de Polas pendente'
                            : 'envios de Polas pendentes'
                        }${
                          unassignedPendingPolasCount > 0
                            ? ` (${unassignedPendingPolasCount} aguardando vínculo)`
                            : ''
                        }`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0 lg:shrink-0">
              {standByCount > 0 && (
                <button
                  type="button"
                  data-pending-btn={
                    pendingFilter === 'standby' ? 'active' : 'inactive'
                  }
                  onClick={() => handleTogglePendingFilter('standby')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    pendingFilter === 'standby'
                      ? 'bg-amber-500 border-amber-400 text-[#09090B]'
                      : 'bg-[#141417]/90 border-amber-500/40 text-amber-200 hover:bg-amber-500/20'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>Revisar Stand by ({standByCount})</span>
                </button>
              )}

              {pendingPolasCount > 0 && (
                <>
                  <button
                    type="button"
                    data-pending-btn={
                      pendingFilter === 'polas' ? 'active' : 'inactive'
                    }
                    onClick={() => handleTogglePendingFilter('polas')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      pendingFilter === 'polas'
                        ? 'bg-amber-500 border-amber-400 text-[#09090B]'
                        : 'bg-[#141417]/90 border-amber-500/40 text-amber-200 hover:bg-amber-500/20'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5 shrink-0" />
                    <span>Polas pendentes ({pendingPolasCount})</span>
                  </button>

                  <button
                    type="button"
                    data-pending-btn="inactive"
                    onClick={() => {
                      setPendingUpdatesFocusTalentId(null);
                      setIsPendingUpdatesOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border bg-[#141417]/90 border-amber-500/40 text-amber-200 hover:bg-amber-500/20 text-xs font-medium transition-colors cursor-pointer"
                  >
                    <span>Revisar envios ({pendingPolasCount})</span>
                  </button>
                </>
              )}

              {pendingFilter !== 'all' && (
                <button
                  type="button"
                  data-talentos-show-all="true"
                  onClick={() => setPendingFilter('all')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#27272A] bg-[#09090B]/70 text-xs font-medium text-[#F4F4F5] hover:border-zinc-500 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 shrink-0" />
                  <span>Mostrar todos</span>
                </button>
              )}
            </div>
          </section>
        )}

        {/* 2. Busca + Ação Primária */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 min-w-0 max-w-full">
          <div className="w-full min-w-0 lg:flex-1 relative flex items-center bg-[#141417] border border-[#27272A] rounded-xl focus-within:border-[#FAFAFA]/45 transition-colors">
            <Search className="w-4 h-4 text-[#A1A1AA] ml-3.5 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(stripEmojis(e.target.value))}
              placeholder="Buscar talento por nome, apelido, código ou palavra-chave..."
              className="w-full min-w-0 px-3 py-2.5 text-base sm:text-sm text-[#F4F4F5] placeholder:text-[#A1A1AA] bg-transparent outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="mr-3 p-1 text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full lg:w-auto lg:flex lg:items-center lg:gap-2.5 lg:shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileFiltersOpen(true)}
              className="lg:hidden min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 py-2 bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 rounded-xl text-xs sm:text-sm font-medium text-[#F4F4F5] transition-colors cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#A1A1AA] shrink-0" />
              <span>Filtros</span>
            </button>

            <button
              type="button"
              onClick={openTrash}
              title="Lixeira de Mídias (30 dias)"
              className="min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 py-2 lg:px-4 lg:py-2.5 bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 rounded-xl text-xs sm:text-sm font-medium text-[#F4F4F5] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4 text-[#A1A1AA] shrink-0" />
              <span>Lixeira</span>
              {trashCount > 0 && (
                <span
                  data-trash-count-badge="true"
                  className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#27272A] text-[#F4F4F5] text-[10px] font-semibold leading-none tabular-nums shrink-0"
                >
                  {trashCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsShareFichaOpen(true)}
              className="min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 py-2 lg:px-4 lg:py-2.5 bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 rounded-xl text-xs sm:text-sm font-medium text-[#F4F4F5] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Link2 className="w-4 h-4 text-[#A1A1AA] shrink-0" />
              <span>Convites &amp; Links</span>
            </button>

            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="min-w-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 py-2 lg:px-4 lg:py-2.5 bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 rounded-xl text-xs sm:text-sm font-medium text-[#F4F4F5] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4 text-[#A1A1AA] shrink-0" />
              <span>Importar CSV</span>
            </button>

            <button
              type="button"
              onClick={handleAddTalent}
              className="col-span-2 sm:col-span-4 lg:col-span-1 lg:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 lg:px-5 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-sm font-medium shadow-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[2.25] shrink-0" />
              <span>Adicionar talento</span>
            </button>
          </div>
        </div>

        {/* 3. Barra de Visualização & Filtro Alfabético */}
        <div className="w-full max-w-full min-w-0 bg-[#141417] border border-[#27272A] rounded-xl px-3 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="bg-[#09090B] p-1 rounded-lg border border-[#27272A] inline-flex items-center gap-1 self-start shrink-0">
            <button
              type="button"
              data-talentos-view-btn={viewMode === 'CARDS' ? 'active' : 'inactive'}
              aria-pressed={viewMode === 'CARDS'}
              onClick={() => setViewMode('CARDS')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'CARDS'
                  ? 'bg-[#27272A] text-white'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cartões</span>
            </button>
            <button
              type="button"
              data-talentos-view-btn={viewMode === 'LIST' ? 'active' : 'inactive'}
              aria-pressed={viewMode === 'LIST'}
              onClick={() => setViewMode('LIST')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'LIST'
                  ? 'bg-[#27272A] text-white'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Lista</span>
            </button>
          </div>

          <div className="w-full max-w-full min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5 lg:pb-0">
            <button
              type="button"
              data-talentos-alpha={activeLetter === 'ALL' ? 'active' : 'inactive'}
              data-talentos-alpha-all="true"
              aria-pressed={activeLetter === 'ALL'}
              onClick={() => setActiveLetter('ALL')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                activeLetter === 'ALL'
                  ? 'bg-[#27272A] text-white border border-zinc-600'
                  : 'bg-transparent text-[#A1A1AA] border border-[#27272A] hover:text-[#F4F4F5] hover:bg-[#27272A]/60'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              data-talentos-alpha={activeLetter === '#' ? 'active' : 'inactive'}
              aria-pressed={activeLetter === '#'}
              onClick={() => setActiveLetter('#')}
              className={`w-7 h-7 rounded-md text-xs font-medium transition-colors cursor-pointer shrink-0 flex items-center justify-center ${
                activeLetter === '#'
                  ? 'bg-[#27272A] text-white font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/5'
              }`}
            >
              #
            </button>
            {ALPHABET.map((letter) => (
              <button
                key={letter}
                type="button"
                data-talentos-alpha={activeLetter === letter ? 'active' : 'inactive'}
                aria-pressed={activeLetter === letter}
                onClick={() => setActiveLetter(letter)}
                className={`w-7 h-7 rounded-md text-xs font-medium transition-colors cursor-pointer shrink-0 flex items-center justify-center ${
                  activeLetter === letter
                    ? 'bg-[#27272A] text-white font-semibold'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/5'
                }`}
              >
                {letter}
              </button>
            ))}
          </div>
        </div>

        {/* 4. Barra de Seleção em Massa & Ordenação */}
        {(onlyNewThisMonth || pendingFilter !== 'all') && (
          <div className="flex flex-wrap items-center gap-2 px-1">
            <span className="text-[11px] text-[#71717A] uppercase tracking-wider font-medium">
              Filtro ativo:
            </span>
            {pendingFilter !== 'all' && (
              <span
                data-pending-pill="true"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-xs font-medium text-amber-300"
              >
                {pendingFilter === 'standby' ? (
                  <Clock className="w-3 h-3" />
                ) : (
                  <Camera className="w-3 h-3" />
                )}
                <span>
                  {pendingFilter === 'standby'
                    ? 'Apenas Stand by'
                    : 'Apenas Polas pendentes'}
                </span>
                <button
                  type="button"
                  onClick={() => setPendingFilter('all')}
                  aria-label="Remover filtro de pendências"
                  className="ml-0.5 p-0.5 rounded-full hover:bg-amber-500/20 transition-colors cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {onlyNewThisMonth && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1C1C21] border border-[#FAFAFA]/30 text-xs font-medium text-[#FAFAFA]">
                <Sparkles className="w-3 h-3" />
                <span>Novos no mês</span>
                <button
                  type="button"
                  onClick={handleToggleNewThisMonth}
                  aria-label="Remover filtro Novos no mês"
                  className="ml-0.5 p-0.5 rounded-full hover:bg-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="text-xs text-[#A1A1AA] hover:text-[#FAFAFA] underline underline-offset-2 transition-colors cursor-pointer"
            >
              Limpar filtros
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 px-1 min-w-0 max-w-full">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
            <label className="inline-flex items-center gap-2 text-xs text-[#F4F4F5] cursor-pointer select-none">
              <input
                type="checkbox"
                data-filter-checkbox="true"
                checked={allFilteredSelected}
                onChange={toggleSelectAll}
                className="w-4 h-4 rounded-xs accent-[#FAFAFA] cursor-pointer"
              />
              <span>Selecionar tudo</span>
            </label>

            <span className="text-xs text-[#A1A1AA] tabular-nums">
              <strong className="text-[#F4F4F5] font-semibold">
                {selectedIds.length}
              </strong>{' '}
              {selectedIds.length === 1 ? 'selecionado' : 'selecionados'}
            </span>

            <div ref={actionsRef} className="relative">
              <button
                type="button"
                onClick={() => setIsActionsOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-transparent border border-[#27272A] text-[#F4F4F5] hover:bg-[#27272A]/60 text-xs font-medium transition-colors cursor-pointer"
              >
                <span>Ações</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA]" />
              </button>

              {isActionsOpen && (
                <div className="absolute left-0 top-9 z-30 w-56 max-w-[calc(100vw-2rem)] bg-[#141417] border border-[#27272A] rounded-xl shadow-2xl py-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => handleOpenPackageAction('create')}
                    className="w-full px-3.5 py-2 text-left text-[#F4F4F5] hover:bg-[#27272A]/60 flex items-center gap-2 cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    <span>Criar pacote com seleção</span>
                  </button>
                  {packagesList.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleOpenPackageAction('add')}
                      className="w-full px-3.5 py-2 text-left text-[#F4F4F5] hover:bg-[#27272A]/60 flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#A1A1AA]" />
                      <span>Incluir em pacote existente</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleOpenSelectedInCompoMake}
                    className="w-full px-3.5 py-2 text-left text-[#F4F4F5] hover:bg-[#27272A]/60 flex items-center gap-2 cursor-pointer"
                  >
                    <span className="inline-flex items-center justify-center w-[22px] h-[17px] overflow-hidden shrink-0">
                      <img
                        src="/composite_maker.svg"
                        alt=""
                        aria-hidden="true"
                        data-header-icon-invert="true"
                        className="w-full h-full object-cover scale-[2.05]"
                      />
                    </span>
                    <span>Abrir no CompositeMaker</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="w-full px-3.5 py-2 text-left text-[#F4F4F5] hover:bg-[#27272A]/60 flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    <span>Exportar CSV</span>
                  </button>
                  {selectedIds.length > 0 && (
                    <>
                      <div className="my-1 border-t border-[#27272A]" />
                      <button
                        type="button"
                        onClick={requestDeleteSelected}
                        className="w-full px-3.5 py-2 text-left text-red-400 hover:bg-red-500/10 flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Excluir selecionados ({selectedIds.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedIds([]);
                          setIsActionsOpen(false);
                        }}
                        className="w-full px-3.5 py-2 text-left text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 flex items-center gap-2 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5 shrink-0" />
                        <span>Limpar seleção</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 min-w-0 max-w-full">
            {viewMode === 'CARDS' && (
              <div
                role="group"
                aria-label="Densidade dos cartões"
                className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#09090B] border border-[#27272A] shrink-0"
              >
                {CARD_DENSITY_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const isActive = cardDensity === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-filter-preset={isActive ? 'active' : 'inactive'}
                      onClick={() => handleChangeCardDensity(opt.id)}
                      title={opt.title}
                      aria-label={opt.title}
                      aria-pressed={isActive}
                      className={`p-1.5 rounded-md border border-transparent transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#FAFAFA] text-[#09090B]'
                          : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1C1C21]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2 min-w-0 max-w-full">
              <label
                htmlFor="talentos-sort"
                className="text-xs text-[#A1A1AA] whitespace-nowrap shrink-0"
              >
                Ordenar por:
              </label>
              <select
                id="talentos-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="min-w-0 max-w-full bg-[#141417] border border-[#27272A] rounded-lg px-3 py-1.5 text-base sm:text-xs text-[#F4F4F5] focus:border-[#FAFAFA]/45 outline-none cursor-pointer"
              >
                <option value="pending_first">Pendências primeiro</option>
                <option value="updated_desc">Última atualização</option>
                <option value="name_asc">Nome (A–Z)</option>
                <option value="name_desc">Nome (Z–A)</option>
                <option value="status">Status</option>
                <option value="newest">Mais recentes</option>
              </select>
            </div>
          </div>
        </div>

        {/* 5. Área Principal: Filtros + Grid/Lista */}
        <div className="flex flex-col lg:flex-row items-start gap-5 min-w-0 max-w-full">
          {/* Sidebar Desktop */}
          <div className="hidden lg:block w-[260px] shrink-0 sticky top-4">
            <FilterSidebar
              filters={filters}
              onChangeFilters={setFilters}
              onResetFilters={handleResetAllFilters}
              talents={activeTalents}
            />
          </div>

          {/* Drawer Mobile */}
          {isMobileFiltersOpen && (
            <div
              onClick={() => setIsMobileFiltersOpen(false)}
              className="fixed inset-0 z-50 lg:hidden bg-black/75 backdrop-blur-xs flex justify-start animate-content-fade"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-[300px] max-w-[88vw] h-full bg-[#09090B] p-3 overflow-y-auto border-r border-[#27272A]"
              >
                <FilterSidebar
                  filters={filters}
                  onChangeFilters={setFilters}
                  onResetFilters={handleResetAllFilters}
                  talents={activeTalents}
                  onCloseMobile={() => setIsMobileFiltersOpen(false)}
                />
              </div>
            </div>
          )}

          {/* Conteúdo de Talentos */}
          <div className="flex-1 min-w-0 w-full max-w-full space-y-5">
            {user && !authLoading && loadError && (
              <div className="bg-[#141417] border border-[#EF4444]/40 rounded-xl px-4 py-3 flex items-center gap-3 text-xs text-[#EF4444]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  Não foi possível carregar os talentos do Firestore.{' '}
                  {loadError?.message || ''}
                </span>
              </div>
            )}

            {isLoading ? (
              viewMode === 'CARDS' ? (
                <div
                  className={`grid ${
                    CARD_GRID_CLASS_MAP[cardDensity] ||
                    CARD_GRID_CLASS_MAP.large
                  }`}
                >
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <TalentCardSkeleton key={idx} density={cardDensity} />
                  ))}
                </div>
              ) : (
                <TalentList
                  isLoading={true}
                  allSelected={false}
                  onToggleSelectAll={toggleSelectAll}
                />
              )
            ) : activeTalents.length === 0 ? (
              <div className="bg-[#141417] border border-[#27272A] rounded-xl p-12 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
                  <Users className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-serif text-xl font-semibold text-[#F4F4F5]">
                    Nenhum talento cadastrado ainda
                  </h3>
                  <p className="text-xs text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
                    Sua base no Firestore está vazia. Adicione o primeiro talento
                    com fotos, medidas e informações para começar.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddTalent}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-medium shadow-md transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[2.25]" />
                  <span>Adicionar talento</span>
                </button>
              </div>
            ) : filteredTalents.length === 0 ? (
              pendingFilter === 'polas' && unassignedPendingPolasCount > 0 ? (
                <div className="bg-[#141417] border border-[#27272A] rounded-xl p-10 text-center space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/35 flex items-center justify-center mx-auto text-amber-400">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-semibold text-[#F4F4F5]">
                      {unassignedPendingPolasCount === 1
                        ? '1 envio de Polas aguardando vínculo'
                        : `${unassignedPendingPolasCount} envios de Polas aguardando vínculo`}
                    </h3>
                    <p className="text-xs text-[#A1A1AA] max-w-lg mx-auto leading-relaxed">
                      Há{' '}
                      {unassignedPendingPolasCount === 1
                        ? 'um envio recebido'
                        : `${unassignedPendingPolasCount} envios recebidos`}{' '}
                      por link neutro que ainda não{' '}
                      {unassignedPendingPolasCount === 1
                        ? 'foi vinculado'
                        : 'foram vinculados'}{' '}
                      a um talento do elenco. Abra a revisão para vincular ao
                      perfil correspondente e aplicar as Polas.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPendingUpdatesFocusTalentId(null);
                        setIsPendingUpdatesOpen(true);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Revisar envios ({pendingPolasCount})</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetAllFilters}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-[#F4F4F5] text-xs font-medium transition-colors cursor-pointer"
                    >
                      Limpar filtros
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-[#141417] border border-[#27272A] rounded-xl p-10 text-center space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#A1A1AA]">
                    <Users className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold text-[#F4F4F5]">
                      Nenhum talento encontrado
                    </h3>
                    <p className="text-xs text-[#A1A1AA] max-w-md mx-auto">
                      Ajuste os filtros aplicados, a letra selecionada ou o termo de
                      busca para visualizar o elenco cadastrado.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetAllFilters}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-[#F4F4F5] text-xs font-medium transition-colors cursor-pointer"
                  >
                    Limpar filtros
                  </button>
                </div>
              )
            ) : (
              <>
                {pendingFilter === 'polas' && unassignedPendingPolasCount > 0 && (
                  <div
                    data-pending-banner="true"
                    className="bg-amber-500/10 border border-amber-500/35 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p
                        data-pending-banner-title="true"
                        className="text-xs font-semibold text-[#F4F4F5]"
                      >
                        {unassignedPendingPolasCount === 1
                          ? 'Há também 1 envio por link neutro aguardando vínculo'
                          : `Há também ${unassignedPendingPolasCount} envios por link neutro aguardando vínculo`}
                      </p>
                      <p
                        data-pending-banner-sub="true"
                        className="text-[11px] text-amber-200/90"
                      >
                        Essas submissões ainda não estão associadas a um perfil e aparecem apenas na revisão de envios.
                      </p>
                    </div>
                    <button
                      type="button"
                      data-pending-btn="inactive"
                      onClick={() => {
                        setPendingUpdatesFocusTalentId(null);
                        setIsPendingUpdatesOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border bg-[#141417]/90 border-amber-500/40 text-amber-200 hover:bg-amber-500/20 text-xs font-medium transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
                    >
                      <Camera className="w-3.5 h-3.5 shrink-0" />
                      <span>Revisar envios ({pendingPolasCount})</span>
                    </button>
                  </div>
                )}
                {viewMode === 'CARDS' ? (
                  <div
                    className={`grid ${
                      CARD_GRID_CLASS_MAP[cardDensity] || CARD_GRID_CLASS_MAP.large
                    } animate-content-fade`}
                  >
                    {paginatedTalents.map((talent) => (
                      <TalentCard
                        key={talent.id}
                        talent={talent}
                        density={cardDensity}
                        isSelected={selectedIds.includes(talent.id)}
                        pendingUpdatesCount={pendingUpdatesByTalentId[talent.id] || 0}
                        onToggleSelect={toggleSelectTalent}
                        onOpenOverview={(t, tab = 'Info') =>
                          setOverviewState({ talent: t, tab })
                        }
                        onOpenCompoMake={(t) =>
                          navigate('/compomake', { state: { talent: t || talent } })
                        }
                        onSharePolas={(t) => setPolasShareTalent(t || talent)}
                        onEditTalent={handleEditTalent}
                        onMarkInactive={handleMarkInactive}
                        onRequestDelete={requestDeleteSingle}
                        onContextMenu={handleOpenTalentContextMenu}
                      />
                    ))}
                  </div>
                ) : (
                  <TalentList
                    talents={paginatedTalents}
                    selectedIds={selectedIds}
                    allSelected={allFilteredSelected}
                    pendingUpdatesByTalentId={pendingUpdatesByTalentId}
                    onToggleSelectAll={toggleSelectAll}
                    onToggleSelect={toggleSelectTalent}
                    onOpenOverview={(t, tab = 'Info') =>
                      setOverviewState({ talent: t, tab })
                    }
                    onOpenCompoMake={(t) =>
                      navigate('/compomake', { state: t ? { talent: t } : undefined })
                    }
                    onSharePolas={(t) => setPolasShareTalent(t)}
                    onEditTalent={handleEditTalent}
                    onMarkInactive={handleMarkInactive}
                    onRequestDelete={requestDeleteSingle}
                    onContextMenu={handleOpenTalentContextMenu}
                  />
                )}
              </>
            )}

            {/* 6. Rodapé de Paginação */}
            <footer className="bg-[#141417] border border-[#27272A] rounded-xl px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-xs text-[#A1A1AA] tabular-nums">
                Exibindo{' '}
                <span className="text-[#F4F4F5] font-semibold">
                  {startCount} - {endCount}
                </span>{' '}
                de{' '}
                <span className="text-[#F4F4F5] font-semibold">
                  {filteredTalents.length}
                </span>{' '}
                {filteredTalents.length === 1 ? 'talento' : 'talentos'}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <button
                  type="button"
                  data-talentos-page="nav"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  aria-label="Página anterior"
                  className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {Array.from({ length: totalPages }).map((_, idx) => {
                  const pageNumber = idx + 1;
                  const isActive = pageNumber === safePage;
                  return (
                    <button
                      key={pageNumber}
                      type="button"
                      data-talentos-page={isActive ? 'active' : 'inactive'}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setCurrentPage(pageNumber)}
                      className={`w-8 h-8 rounded-lg text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                        isActive
                          ? 'bg-[#27272A] border-[#27272A] text-white'
                          : 'bg-[#09090B] border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500'
                      }`}
                    >
                      {pageNumber}
                    </button>
                  );
                })}

                <button
                  type="button"
                  data-talentos-page="nav"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  aria-label="Próxima página"
                  className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </footer>
          </div>
        </div>
      </div>

      {/* Painel Panorama do Talento */}
      <ErrorBoundary
        variant="modal"
        isOpen={Boolean(overviewState.talent)}
        resetKey={overviewState.talent?.id || 'closed'}
        onReset={() => setOverviewState({ talent: null, tab: 'Info' })}
      >
        <TalentOverviewModal
          talent={overviewState.talent}
          initialTab={overviewState.tab}
          pendingUpdatesForTalent={
            overviewState.talent?.id
              ? activePendingUpdates.filter(
                  (u) =>
                    String(u.talentId || '') === String(overviewState.talent.id)
                )
              : []
          }
          onReviewPendingPolas={(t) => {
            setPendingUpdatesFocusTalentId(t?.id || null);
            setIsPendingUpdatesOpen(true);
          }}
          onClose={() => setOverviewState({ talent: null, tab: 'Info' })}
          onOpenCompoMake={(t) =>
            navigate('/compomake', {
              state: { talent: t || overviewState.talent },
            })
          }
          onOpenPackages={(t) =>
            setPackageModalState({
              isOpen: true,
              mode: 'create',
              talents: t ? [t] : [],
            })
          }
          onSharePolas={(t) => setPolasShareTalent(t || overviewState.talent)}
          onEditTalent={handleEditTalent}
          onActivateTalent={handleActivateTalent}
          onRequestDelete={requestDeleteSingle}
        />
      </ErrorBoundary>

      {/* Modal Compartilhar Link de Polas / Medidas */}
      <SharePolasModal
        talent={polasShareTalent}
        onClose={() => setPolasShareTalent(null)}
      />

      {/* Modal Revisar & Aplicar Atualizações Pendentes */}
      <PendingUpdatesModal
        isOpen={isPendingUpdatesOpen}
        onClose={() => {
          setIsPendingUpdatesOpen(false);
          setPendingUpdatesFocusTalentId(null);
        }}
        updates={activePendingUpdates}
        focusTalentId={pendingUpdatesFocusTalentId}
        onClearFocus={() => setPendingUpdatesFocusTalentId(null)}
        talents={activeTalents}
        onApplied={({ targetTalent }) => {
          setToastMessage({
            type: 'success',
            title: 'Atualização aplicada!',
            subtitle: `As novas medidas e polas foram mescladas em ${formatTitleCase(
              targetTalent.stageName || targetTalent.fullName
            )}.`,
          });
        }}
        onRejected={() => {
          setToastMessage({
            type: 'success',
            title: 'Atualização descartada',
            subtitle: 'A submissão pendente foi marcada como rejeitada.',
          });
        }}
      />

      {/* Modal de Confirmação de Exclusão */}
      <ConfirmDeleteModal
        isOpen={deleteTargets.length > 0}
        targets={deleteTargets}
        isDeleting={isDeleting}
        error={deleteError}
        onCancel={() => {
          if (!isDeleting) {
            setDeleteTargets([]);
            setDeleteError('');
          }
        }}
        onConfirm={handleConfirmDelete}
      />

      {/* Modal Criar / Incluir em Pacote */}
      <CreateOrAddPackageModal
        isOpen={packageModalState.isOpen}
        onClose={() =>
          setPackageModalState((prev) => ({ ...prev, isOpen: false }))
        }
        initialTalents={packageModalState.talents}
        allTalents={activeTalents}
        existingPackages={packagesList}
        defaultMode={packageModalState.mode}
        onPackageCreated={(res) => {
          setToastMessage({
            type: 'success',
            title: `Pacote "${res?.pkg?.title || 'Novo pacote'}" criado!`,
            subtitle: 'Link exclusivo pronto para compartilhamento.',
          });
        }}
        onTalentsAdded={({ pkg, addedCount }) => {
          setToastMessage({
            type: 'success',
            title:
              addedCount > 0
                ? `${addedCount} ${
                    addedCount === 1 ? 'talento incluído' : 'talentos incluídos'
                  } em "${pkg.title}".`
                : `Talentos já estão incluídos em "${pkg.title}".`,
          });
        }}
      />

      {/* Modal Compartilhar Ficha Online */}
      <OnlineInfosheetModal
        isOpen={isShareFichaOpen}
        onClose={() => setIsShareFichaOpen(false)}
      />

      {/* Modal Importar Talentos via CSV */}
      <ImportTalentsModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        existingTalents={activeTalents}
        onImportComplete={(summary) => {
          setIsImportModalOpen(false);
          if (summary?.importedCount > 0) {
            setToastMessage({
              type: 'success',
              title: `${summary.importedCount} ${
                summary.importedCount === 1
                  ? 'talento importado'
                  : 'talentos importados'
              } com sucesso`,
              subtitle:
                summary.skippedCount > 0
                  ? `${summary.skippedCount} duplicatas/inválidos foram ignorados.`
                  : 'Todos os registros já estão disponíveis no elenco.',
            });
          }
        }}
      />
      {/* Floating Right-Click Context Menu */}
      {contextMenu?.talent && (
        <div
          ref={contextMenuRef}
          data-talent-context-menu="true"
          role="menu"
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
          className="fixed z-[65] w-52 bg-[#141417] border border-[#27272A] rounded-lg shadow-2xl py-1.5 text-xs animate-content-fade"
        >
          <TalentActionMenuItems
            talent={contextMenu.talent}
            onClose={() => setContextMenu(null)}
            onOpenOverview={(t, tab = 'Info') =>
              setOverviewState({ talent: t, tab })
            }
            onEditTalent={handleEditTalent}
            onSharePolas={(t) => setPolasShareTalent(t)}
            onMarkInactive={handleMarkInactive}
            onRequestDelete={requestDeleteSingle}
          />
        </div>
      )}
    </div>
  );
}
