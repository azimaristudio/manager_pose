import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Link2,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { OnlineInfosheetModal } from '../components/talent-form/OnlineInfosheetModal';
import { auth } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { usePendingActions } from '../context/PendingActionsContext';
import { useMediaTrash } from '../context/MediaTrashContext';
import { purgeExpiredTrashMedia } from '../services/mediaTrashService';
import { KpiCardSkeleton } from '../components/ui/Skeleton';
import { formatTitleCase } from '../components/talents/TalentCard';
import { CATEGORY_OPTIONS } from '../data/talentFormOptions';
import ActivityLogModal from '../components/dashboard/ActivityLogModal';
import TalentOverviewModal from '../components/talents/TalentOverviewModal';
import PackageEvaluationModal from '../components/packages/PackageEvaluationModal';
import DashboardCalendarWidget from '../components/dashboard/DashboardCalendarWidget';
import DashboardEnviosWidget from '../components/dashboard/DashboardEnviosWidget';
import DashboardFinancialWidget from '../components/dashboard/DashboardFinancialWidget';
import DashboardProjectsWidget from '../components/dashboard/DashboardProjectsWidget';
import DashboardPendingWidget from '../components/dashboard/DashboardPendingWidget';
import DashboardCategoryWidget from '../components/dashboard/DashboardCategoryWidget';
import DashboardActivityWidget from '../components/dashboard/DashboardActivityWidget';
import DashboardBirthdaysWidget from '../components/dashboard/DashboardBirthdaysWidget';
import DashboardEditToolbar from '../components/dashboard/DashboardEditToolbar';
import DashboardWidgetShell from '../components/dashboard/DashboardWidgetShell';
import { DASHBOARD_WIDGET_BY_ID } from '../components/dashboard/dashboardWidgetRegistry';
import { useDashboardLayout } from '../hooks/useDashboardLayout';
import { subscribeToRecentActivityLogs } from '../services/auditLogService';
import {
  permanentlyDeleteTalent,
  purgeExpiredDeletedTalents,
  restoreDeletedTalent,
} from '../services/talentsService';
import ErrorBoundary from '../components/ErrorBoundary';
import { computeAccountingLedger } from '../utils/accountingLedger';
import { resolveActiveAgencyContext } from '../utils/statisticsUtils';

const CANONICAL_CATEGORIES = [
  'Modelo',
  'Ator',
  'Celebridade',
  'Influenciador / Digital',
  'Figurante',
];

const CATEGORY_VALUE_TO_LABEL = new Map(
  CATEGORY_OPTIONS.map((opt) => [String(opt.value), opt.label])
);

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
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function getDocTimestampMs(docObj, fields = []) {
  for (let i = 0; i < fields.length; i += 1) {
    const d = toDateSafe(docObj?.[fields[i]]);
    if (d) return d.getTime();
  }
  return 0;
}

function formatDatePtBr(value) {
  const d = toDateSafe(value);
  if (!d) return '—';
  return d.toLocaleDateString('pt-BR');
}

function isSameCalendarMonth(date, referenceNow) {
  if (!date) return false;
  return (
    date.getFullYear() === referenceNow.getFullYear() &&
    date.getMonth() === referenceNow.getMonth()
  );
}

function parseBirthDateStringOrTimestamp(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;

    // ISO YYYY-MM-DD (regex avoids UTC midnight timezone shift)
    const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
    if (isoMatch) {
      const year = parseInt(isoMatch[1], 10);
      const month = parseInt(isoMatch[2], 10);
      const day = parseInt(isoMatch[3], 10);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return {
          day,
          month,
          year: year >= 1900 && year <= 2100 ? year : null,
        };
      }
    }

    // Brazilian DD/MM/YYYY, DD-MM-YYYY, or DD/MM
    const brMatch = trimmed.match(
      /^(\d{1,2})[/\-](\d{1,2})(?:[/\-](\d{2,4}))?$/
    );
    if (brMatch) {
      const day = parseInt(brMatch[1], 10);
      const month = parseInt(brMatch[2], 10);
      let year = brMatch[3] ? parseInt(brMatch[3], 10) : null;
      if (year !== null && year < 100) {
        year += year >= 30 ? 1900 : 2000;
      }
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return {
          day,
          month,
          year: year !== null && year >= 1900 && year <= 2100 ? year : null,
        };
      }
    }
  }

  const parsedDate = toDateSafe(raw);
  if (parsedDate) {
    const year = parsedDate.getFullYear();
    return {
      day: parsedDate.getDate(),
      month: parsedDate.getMonth() + 1,
      year: year >= 1900 && year <= 2100 ? year : null,
    };
  }
  return null;
}

function parseTalentBirthDate(data) {
  if (!data || typeof data !== 'object') return null;

  const rawDay = data.personal?.birthDay ?? data.birthDay;
  const rawMonth = data.personal?.birthMonth ?? data.birthMonth;
  const rawYear = data.personal?.birthYear ?? data.birthYear;

  const dayNum = parseInt(String(rawDay || ''), 10);
  const monthNum = parseInt(String(rawMonth || ''), 10);
  const yearNum = parseInt(String(rawYear || ''), 10);

  if (
    Number.isFinite(dayNum) &&
    Number.isFinite(monthNum) &&
    monthNum >= 1 &&
    monthNum <= 12 &&
    dayNum >= 1 &&
    dayNum <= 31
  ) {
    return {
      day: dayNum,
      month: monthNum,
      year:
        Number.isFinite(yearNum) && yearNum >= 1900 && yearNum <= 2100
          ? yearNum
          : null,
    };
  }

  const candidates = [
    data.personal?.birthDate,
    data.birthDate,
    data.dataNascimento,
    data.nascimento,
    data.birthday,
    data.overview?.info?.dataNascimento,
    data.overview?.info?.nascimento,
  ];

  for (let i = 0; i < candidates.length; i += 1) {
    const parsed = parseBirthDateStringOrTimestamp(candidates[i]);
    if (parsed) return parsed;
  }

  return null;
}

function extractTalentPhoneDigits(data) {
  if (!data || typeof data !== 'object') return '';

  const phoneEntries = Array.isArray(data.personal?.phones)
    ? data.personal.phones
    : [];
  const firstPersonalPhone = phoneEntries.find((p) => p?.number?.trim());
  const personalCombined = firstPersonalPhone
    ? `${firstPersonalPhone.ddi || '55'}${firstPersonalPhone.number}`
    : '';

  const candidates = [
    personalCombined,
    data.attributes?.phone,
    data.overview?.info?.telefone,
    data.phone,
    data.whatsapp,
    data.telefone,
  ];

  for (let i = 0; i < candidates.length; i += 1) {
    const raw = String(candidates[i] || '').trim();
    if (!raw || raw === '—') continue;
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 8) continue;
    return digits.startsWith('55') && digits.length >= 12
      ? digits
      : `55${digits}`;
  }

  return '';
}

function buildBirthdayWhatsappUrl(talent) {
  if (!talent?.whatsappPhone) return '';
  const fullDisplay = formatTitleCase(talent.stageName || talent.fullName || '');
  const firstName = fullDisplay.split(/\s+/)[0] || '';
  const greeting = firstName ? `Olá, ${firstName}!` : 'Olá!';
  const message = `${greeting} A equipe da Évora Models deseja a você um Feliz Aniversário, com muita saúde, sucesso e grandes realizações!`;
  return `https://wa.me/${talent.whatsappPhone}?text=${encodeURIComponent(
    message
  )}`;
}

function resolveCategoryLabel(raw) {
  const str = String(raw || '').trim();
  if (!str) return '';
  if (CATEGORY_VALUE_TO_LABEL.has(str)) {
    return CATEGORY_VALUE_TO_LABEL.get(str);
  }
  const lower = str.toLowerCase();
  if (lower.includes('influenciador') || lower.includes('digital')) {
    return 'Influenciador / Digital';
  }
  if (lower === 'modelo') return 'Modelo';
  if (lower === 'ator' || lower === 'atriz') return 'Ator';
  if (lower === 'celebridade') return 'Celebridade';
  if (lower === 'figurante') return 'Figurante';
  return str;
}

function mapTalentForDashboard(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw;
  const rawCategories =
    Array.isArray(data.categories) && data.categories.length > 0
      ? data.categories
      : Array.isArray(data.personal?.categories) &&
        data.personal.categories.length > 0
      ? data.personal.categories
      : data.category
      ? [data.category]
      : [];

  const normalizedCategories = Array.from(
    new Set(rawCategories.map(resolveCategoryLabel).filter(Boolean))
  );

  const stageName =
    data.stageName ||
    data.artisticName ||
    data.personal?.stageName ||
    data.fullName ||
    data.personal?.fullName ||
    'Sem Nome';

  const fullName =
    data.fullName || data.personal?.fullName || stageName || '';

  return {
    id: data.id,
    code: data.code || '',
    stageName,
    fullName,
    status: data.status || 'Ativo',
    isDeleted: Boolean(data.isDeleted),
    scheduledDeleteAt: data.scheduledDeleteAt || null,
    deletionConfirmed: Boolean(data.deletionConfirmed),
    source: data.source || '',
    photoUrl: data.photoUrl || data.coverUrl || data.avatar || '',
    categories: normalizedCategories,
    category: normalizedCategories[0] || '',
    birthDateParts: parseTalentBirthDate(data),
    whatsappPhone: extractTalentPhoneDigits(data),
    createdAt: data.createdAt || null,
    createdAtIso: data.createdAtIso || '',
    updatedAt: data.updatedAt || null,
    fullTalent: data,
  };
}

function mapUpdateForDashboard(data) {
  if (!data || typeof data !== 'object') return null;
  const slotsCount =
    data.polaSlots && typeof data.polaSlots === 'object'
      ? Object.values(data.polaSlots).filter(
          (u) => typeof u === 'string' && u.trim()
        ).length
      : 0;
  const arrayCount = Array.isArray(data.polas) ? data.polas.length : 0;
  const photosCount = Math.max(slotsCount, arrayCount);
  const measCount =
    data.measurements && typeof data.measurements === 'object'
      ? Object.values(data.measurements).filter(
          (v) => v !== null && v !== undefined && String(v).trim() !== ''
        ).length
      : 0;

  return {
    id: data.id,
    talentId: data.talentId || null,
    talentName: data.talentName || 'Talento',
    instagram: data.instagram || '',
    status: data.status || 'pending',
    photosCount,
    measCount,
    createdAt: data.createdAt || null,
    createdAtIso: data.createdAtIso || '',
    createdMs: getDocTimestampMs(data, ['createdAt', 'createdAtIso']),
  };
}

export default function Dashboard({
  workspaceName = 'Évora Models',
  talents: propTalents = [],
  packages: propPackages = [],
  allPackages: propAllPackages = null,
  isLoading: externalTalentsLoading = false,
  updatesLoading: externalUpdatesLoading = false,
  error: externalError = null,
  onTalentsDeleted,
}) {
  const navigate = useNavigate();
  const { user, userProfile, isAdmin, authLoading, updateLocalUserProfile } =
    useAuth();
  const { pendingUpdates: contextPendingUpdates, pendingUpdatesLoading } =
    usePendingActions();
  const { trashItems } = useMediaTrash();
  const {
    ledger: accountingLedger,
    entries: accountingEntries,
    rawAccounts: accountingRawAccounts,
    talentStatements: accountingTalentStatements,
    agencyCurrency,
  } = useAccounting();

  const {
    layout,
    visibleWidgets,
    isEditMode,
    setIsEditMode,
    isWidgetExpanded,
    setWidgetExpanded,
    toggleExpandWidget,
    toggleWidgetVisibility,
    setWidgetColSpan,
    setWidgetHeight,
    updateWidgetSize,
    reorderWidgets,
    moveWidget,
    resetLayout,
    finishEditing,
  } = useDashboardLayout({
    user,
    userProfile,
    updateLocalUserProfile,
    workspaceName,
  });

  const talents = useMemo(
    () =>
      (Array.isArray(propTalents) ? propTalents : [])
        .map(mapTalentForDashboard)
        .filter(Boolean),
    [propTalents]
  );

  const talentUpdates = useMemo(
    () =>
      (Array.isArray(contextPendingUpdates) ? contextPendingUpdates : [])
        .map(mapUpdateForDashboard)
        .filter(Boolean),
    [contextPendingUpdates]
  );

  const packages = useMemo(
    () => (Array.isArray(propPackages) ? propPackages : []),
    [propPackages]
  );

  const allPackages = useMemo(
    () =>
      Array.isArray(propAllPackages)
        ? propAllPackages
        : Array.isArray(propPackages)
        ? propPackages
        : [],
    [propAllPackages, propPackages]
  );

  const [activityLogs, setActivityLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [reviewTalentId, setReviewTalentId] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [evaluatingPkg, setEvaluatingPkg] = useState(null);
  const [draggedWidgetId, setDraggedWidgetId] = useState(null);
  const [dropTargetWidgetId, setDropTargetWidgetId] = useState(null);
  const [isSavePulseActive, setIsSavePulseActive] = useState(false);
  const [showSavedBadge, setShowSavedBadge] = useState(false);

  const toastTimerRef = useRef(null);
  const savePulseTimerRef = useRef(null);
  const savedBadgeTimerRef = useRef(null);
  const gridRef = useRef(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (savePulseTimerRef.current) clearTimeout(savePulseTimerRef.current);
      if (savedBadgeTimerRef.current) clearTimeout(savedBadgeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (
      !authLoading &&
      user?.uid &&
      auth.currentUser &&
      isAdmin &&
      Array.isArray(talents) &&
      talents.length > 0
    ) {
      const fullTalents = talents
        .map((t) => t?.fullTalent || t)
        .filter(Boolean);
      purgeExpiredDeletedTalents(fullTalents, { isAdmin });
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

  const showDashboardToast = (toastObj, duration = 6000) => {
    setToastMessage(toastObj);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, duration);
  };

  const handleFinishEditing = () => {
    finishEditing();
    setDraggedWidgetId(null);
    setDropTargetWidgetId(null);

    if (savePulseTimerRef.current) clearTimeout(savePulseTimerRef.current);
    if (savedBadgeTimerRef.current) clearTimeout(savedBadgeTimerRef.current);

    setIsSavePulseActive(true);
    setShowSavedBadge(true);

    savePulseTimerRef.current = setTimeout(() => {
      savePulseTimerRef.current = null;
      setIsSavePulseActive(false);
    }, 900);

    savedBadgeTimerRef.current = setTimeout(() => {
      savedBadgeTimerRef.current = null;
      setShowSavedBadge(false);
    }, 3200);

    showDashboardToast(
      {
        type: 'success',
        title: 'Layout do Dashboard salvo',
        subtitle: 'Suas preferências de organização foram aplicadas.',
      },
      3500
    );
  };

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    if (!user || !auth.currentUser) {
      setActivityLogs([]);
      setLogsLoading(false);
      return undefined;
    }

    setLogsLoading(true);
    const unsubLogs = subscribeToRecentActivityLogs(
      (items) => {
        setActivityLogs(items);
        setLogsLoading(false);
      },
      () => {
        setLogsLoading(false);
      },
      50
    );

    return () => {
      unsubLogs();
    };
  }, [user?.uid, authLoading]);

  const talentsLoading = Boolean(externalTalentsLoading);
  const isLoading = Boolean(
    externalTalentsLoading || externalUpdatesLoading || pendingUpdatesLoading
  );
  const loadError = externalError
    ? 'Não foi possível sincronizar todos os dados do Firestore.'
    : '';

  const allTalentsById = useMemo(() => {
    const map = new Map();
    talents.forEach((t) => {
      if (t?.id && t.fullTalent) {
        map.set(String(t.id), t.fullTalent);
      }
    });
    return map;
  }, [talents]);

  const activeTalentsFull = useMemo(
    () =>
      talents
        .filter((t) => t && t.isDeleted !== true)
        .map((t) => t.fullTalent)
        .filter(Boolean),
    [talents]
  );

  const allPackagesByToken = useMemo(() => {
    const map = new Map();
    allPackages.forEach((p) => {
      const tok = p?.token || p?.id;
      if (tok) map.set(String(tok), p);
    });
    return map;
  }, [allPackages]);

  const reviewTalent = useMemo(() => {
    if (!reviewTalentId) return null;
    return allTalentsById.get(String(reviewTalentId)) || null;
  }, [reviewTalentId, allTalentsById]);

  const {
    totalTalents,
    activeTalents,
    standbyTalents,
    newThisMonth,
    pendingUpdates,
    standbyList,
    categoryDistribution,
    recentTalents,
    birthdaysThisMonth,
    todayBirthdaysCount,
  } = useMemo(() => {
    const now = new Date();
    const currentMonthNumber = now.getMonth() + 1;
    const todayDay = now.getDate();
    const currentYear = now.getFullYear();
    const activeTalentsList = talents.filter(
      (t) => Boolean(t) && t.isDeleted !== true
    );
    const total = activeTalentsList.length;
    const active = activeTalentsList.filter((t) => t.status === 'Ativo').length;

    const standby = activeTalentsList
      .filter((t) => t.status === 'Stand by')
      .sort(
        (a, b) =>
          getDocTimestampMs(b, ['createdAt', 'createdAtIso', 'updatedAt']) -
          getDocTimestampMs(a, ['createdAt', 'createdAtIso', 'updatedAt'])
      );

    const createdThisMonth = activeTalentsList.filter((t) => {
      const createdDate =
        toDateSafe(t.createdAt) ||
        toDateSafe(t.createdAtIso) ||
        toDateSafe(t.updatedAt);
      return isSameCalendarMonth(createdDate, now);
    }).length;

    const deletedIds = new Set(
      talents
        .filter((t) => t.isDeleted === true)
        .map((t) => String(t.id))
    );
    const pending = talentUpdates
      .filter((u) => {
        if (u.talentId && deletedIds.has(String(u.talentId))) return false;
        return (
          u.status === 'pending' ||
          (u.status !== 'approved' && u.status !== 'rejected')
        );
      })
      .sort((a, b) => b.createdMs - a.createdMs);

    const categoryCounts = new Map(
      CANONICAL_CATEGORIES.map((cat) => [
        cat,
        { count: 0, activeCount: 0, standbyCount: 0 },
      ])
    );
    activeTalentsList.forEach((t) => {
      const cats =
        t.categories.length > 0
          ? t.categories
          : t.category
          ? [t.category]
          : [];
      cats.forEach((cat) => {
        if (categoryCounts.has(cat)) {
          const entry = categoryCounts.get(cat);
          entry.count += 1;
          if (t.status === 'Ativo') entry.activeCount += 1;
          if (t.status === 'Stand by') entry.standbyCount += 1;
        }
      });
    });

    const distribution = CANONICAL_CATEGORIES.map((label) => {
      const entry = categoryCounts.get(label) || {
        count: 0,
        activeCount: 0,
        standbyCount: 0,
      };
      const percentage = total > 0 ? Math.round((entry.count / total) * 100) : 0;
      return {
        label,
        count: entry.count,
        activeCount: entry.activeCount,
        standbyCount: entry.standbyCount,
        percentage,
      };
    });

    const recent = [...activeTalentsList]
      .sort(
        (a, b) =>
          getDocTimestampMs(b, ['updatedAt', 'createdAt', 'createdAtIso']) -
          getDocTimestampMs(a, ['updatedAt', 'createdAt', 'createdAtIso'])
      )
      .slice(0, 5);

    const birthdays = activeTalentsList
      .filter(
        (t) => t.birthDateParts && t.birthDateParts.month === currentMonthNumber
      )
      .map((t) => {
        const { day, month, year } = t.birthDateParts;
        const isToday = day === todayDay;
        const turningAge = year ? currentYear - year : null;
        const dateLabel = `${String(day).padStart(2, '0')}/${String(
          month
        ).padStart(2, '0')}`;
        return {
          ...t,
          birthDay: day,
          isToday,
          turningAge,
          dateLabel,
          whatsappUrl: buildBirthdayWhatsappUrl(t),
        };
      })
      .sort((a, b) => {
        if (a.isToday !== b.isToday) return a.isToday ? -1 : 1;
        if (a.birthDay !== b.birthDay) return a.birthDay - b.birthDay;
        return String(a.stageName || '').localeCompare(
          String(b.stageName || '')
        );
      });

    return {
      totalTalents: total,
      activeTalents: active,
      standbyTalents: standby.length,
      newThisMonth: createdThisMonth,
      pendingUpdates: pending,
      standbyList: standby,
      categoryDistribution: distribution,
      recentTalents: recent,
      birthdaysThisMonth: birthdays,
      todayBirthdaysCount: birthdays.filter((b) => b.isToday).length,
    };
  }, [talents, talentUpdates]);

  const handleCancelDeletion = async (talent) => {
    if (!talent?.id) return;
    try {
      await restoreDeletedTalent(talent);
      setReviewTalentId(null);
      showDashboardToast({
        type: 'success',
        title: 'Exclusão cancelada! O perfil foi restaurado ao elenco.',
      });
    } catch (err) {
      console.error('Erro ao cancelar exclusão:', err);
      showDashboardToast({
        type: 'error',
        title: 'Não foi possível restaurar o perfil.',
        subtitle: err?.message || 'Verifique suas permissões e tente novamente.',
      });
    }
  };

  const handleConfirmDeletion = async (talent) => {
    if (!talent?.id) return;
    if (!isAdmin) {
      showDashboardToast({
        type: 'error',
        title: 'Apenas administradores podem excluir talentos definitivamente.',
      });
      return;
    }
    try {
      await permanentlyDeleteTalent(talent);
      onTalentsDeleted?.([talent.id]);
      setReviewTalentId(null);
      showDashboardToast({
        type: 'success',
        title: 'Talento excluído definitivamente do sistema.',
      });
    } catch (err) {
      console.error('Erro ao excluir talento definitivamente:', err);
      showDashboardToast({
        type: 'error',
        title: 'Não foi possível excluir o talento definitivamente.',
        subtitle: err?.message || 'Verifique suas permissões e tente novamente.',
      });
      throw err;
    }
  };

  const greetingName = useMemo(() => {
    const raw =
      user?.displayName ||
      (user?.email ? user.email.split('@')[0] : '') ||
      'Booker';
    return formatTitleCase(raw.replace(/[._-]+/g, ' '));
  }, [user]);

  const todayFormatted = useMemo(() => {
    const raw = new Date().toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : '';
  }, []);

  const kpiCards = [
    {
      id: 'total',
      label: 'Total de Talentos',
      value: totalTalents,
      subtitle: 'Base cadastrada no sistema',
      icon: Users,
      highlightAmber: false,
      targetUrl: '/talentos',
    },
    {
      id: 'active',
      label: 'Ativos',
      value: activeTalents,
      subtitle:
        totalTalents > 0
          ? `${Math.round((activeTalents / totalTalents) * 100)}% do elenco`
          : 'Disponíveis para casting',
      icon: UserCheck,
      highlightAmber: false,
      targetUrl: '/talentos?status=Ativo',
    },
    {
      id: 'standby',
      label: 'Stand by',
      value: standbyTalents,
      subtitle: 'Aguardando avaliação',
      icon: Clock,
      highlightAmber: false,
      targetUrl: '/talentos?status=Stand%20by',
    },
    {
      id: 'month',
      label: 'Novos no Mês',
      value: newThisMonth,
      subtitle: 'Entradas neste mês',
      icon: Sparkles,
      highlightAmber: false,
      targetUrl: '/talentos?filter=novos-mes',
    },
    {
      id: 'polas',
      label: 'Polas Pendentes',
      value: pendingUpdates.length,
      subtitle:
        pendingUpdates.length > 0
          ? 'Revisão aguardando booker'
          : 'Nenhuma atualização pendente',
      icon: Camera,
      highlightAmber: pendingUpdates.length > 0,
      targetUrl: '/talentos',
    },
  ];

  const pendingPackageReviews = useMemo(
    () =>
      packages.filter(
        (p) => p && p.isDeleted !== true && p.needsBookerReview === true
      ),
    [packages]
  );

  const renderWidgetContent = (widgetId, shellCtx) => {
    const commonProps = {
      colSpan: shellCtx.colSpan,
      density: shellCtx.density,
      isExpanded: shellCtx.isExpanded,
      isEditMode: shellCtx.isEditMode,
      onToggleExpand: () => toggleExpandWidget(widgetId),
    };

    switch (widgetId) {
      case 'financial': {
        const agencyContext = resolveActiveAgencyContext({
          user,
          userProfile,
          workspaceName,
        });
        const effectiveLedger =
          accountingLedger ||
          computeAccountingLedger({
            entries: accountingEntries,
            accounts: accountingRawAccounts,
            talentStatements: accountingTalentStatements,
            talents: activeTalentsFull,
          });
        return (
          <DashboardFinancialWidget
            {...commonProps}
            ledger={effectiveLedger}
            entries={accountingEntries}
            defaultCurrency={agencyCurrency}
            agencyName={agencyContext.agencyName}
            onOpenAccounting={() => navigate('/contabilidade')}
          />
        );
      }
      case 'pending':
        return (
          <DashboardPendingWidget
            {...commonProps}
            isLoading={isLoading}
            pendingPackageReviews={pendingPackageReviews}
            pendingUpdates={pendingUpdates}
            standbyList={standbyList}
            onEvaluatePackage={(pkg) => setEvaluatingPkg(pkg)}
            onNavigate={(url) => navigate(url)}
          />
        );
      case 'calendar':
        return (
          <DashboardCalendarWidget
            {...commonProps}
            talents={activeTalentsFull}
            isParentLoading={talentsLoading}
          />
        );
      case 'envios':
        return (
          <DashboardEnviosWidget
            {...commonProps}
            packages={packages}
            pendingUpdates={pendingUpdates}
            activityLogs={activityLogs}
            talents={activeTalentsFull}
            isParentLoading={isLoading}
          />
        );
      case 'projects':
        return <DashboardProjectsWidget {...commonProps} />;
      case 'categories':
        return (
          <DashboardCategoryWidget
            {...commonProps}
            isLoading={isLoading}
            totalTalents={totalTalents}
            categoryDistribution={categoryDistribution}
            onNavigate={(url) => navigate(url)}
          />
        );
      case 'activity':
        return (
          <DashboardActivityWidget
            {...commonProps}
            isLoading={isLoading}
            logsLoading={logsLoading}
            activityLogs={activityLogs}
            recentTalents={recentTalents}
            allTalentsById={allTalentsById}
            allPackagesByToken={allPackagesByToken}
            onOpenFullLog={() => setIsActivityModalOpen(true)}
            onReviewTalent={(id) => setReviewTalentId(id)}
            onEvaluatePackage={(pkg) => setEvaluatingPkg(pkg)}
            onNavigate={(url) => navigate(url)}
            onShowToast={(toastObj) => showDashboardToast(toastObj)}
          />
        );
      case 'birthdays':
        return (
          <DashboardBirthdaysWidget
            {...commonProps}
            isLoading={isLoading}
            birthdaysThisMonth={birthdaysThisMonth}
            todayBirthdaysCount={todayBirthdaysCount}
            onNavigate={(url) => navigate(url)}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] pb-10 overflow-x-clip">
      <div className="max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
        {/* Header & Quick Actions Bar */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pb-1">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-widest text-[#71717A] font-medium">
              <span>{workspaceName}</span>
              <span>•</span>
              <span className="normal-case">{todayFormatted}</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#FAFAFA]">
              Olá, {greetingName}
            </h1>
            <p className="text-xs sm:text-sm text-[#A1A1AA]">
              Visão em tempo real do elenco, fichas recebidas e atualizações de
              Polas.
            </p>
          </div>

          {/* Quick Actions Bar (Booker Shortcuts) */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/talentos/novo')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar Talento</span>
            </button>

            <button
              type="button"
              onClick={() => setIsInviteModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Convite Ficha Online</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/talentos')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <span>Ir para Talentos</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
            </button>

            <button
              type="button"
              onClick={() =>
                isEditMode ? handleFinishEditing() : setIsEditMode(true)
              }
              aria-pressed={isEditMode}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                isEditMode
                  ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B] font-semibold'
                  : 'bg-[#141417] border-[#27272A] hover:border-zinc-500 text-[#F4F4F5]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>
                {isEditMode ? 'Concluir edição' : 'Editar Dashboard'}
              </span>
            </button>

            {!isEditMode && showSavedBadge && (
              <span
                role="status"
                aria-live="polite"
                data-dashboard-saved-badge="true"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs font-medium text-emerald-400 animate-content-fade"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Layout salvo</span>
              </span>
            )}
          </div>
        </header>

        {isEditMode && (
          <DashboardEditToolbar
            widgets={layout.widgets}
            onToggleVisibility={toggleWidgetVisibility}
            onResetLayout={resetLayout}
            onFinishEditing={handleFinishEditing}
          />
        )}

        {loadError && (
          <div className="bg-[#141417] border border-red-500/30 rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {/* Top KPI Row */}
        <section
          aria-label="Indicadores do Elenco"
          className="grid grid-cols-2 lg:grid-cols-5 gap-3"
        >
          {isLoading
            ? Array.from({ length: 5 }).map((_, idx) => (
                <KpiCardSkeleton key={idx} />
              ))
            : kpiCards.map((card, idx) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => navigate(card.targetUrl)}
                    className={`group text-left rounded-xl p-3.5 sm:p-4 border transition-colors cursor-pointer min-w-0 ${
                      idx === 4 ? 'col-span-2 lg:col-span-1' : ''
                    } ${
                      card.highlightAmber
                        ? 'bg-[#141417] border-amber-500/40 hover:border-amber-400/70'
                        : 'bg-[#141417] border-[#27272A] hover:border-zinc-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                          card.highlightAmber
                            ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                            : 'bg-[#09090B] border-[#27272A] text-[#F4F4F5]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      {card.highlightAmber ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-medium text-amber-400">
                          Ação necessária
                        </span>
                      ) : (
                        <ArrowRight className="w-3.5 h-3.5 text-[#52525B] group-hover:text-[#F4F4F5] transition-colors" />
                      )}
                    </div>

                    <p className="text-xs font-medium text-[#A1A1AA] mt-2.5">
                      {card.label}
                    </p>
                    <p
                      className={`text-xl sm:text-2xl font-semibold tabular-nums mt-0.5 ${
                        card.highlightAmber ? 'text-amber-400' : 'text-[#FAFAFA]'
                      }`}
                    >
                      {card.value}
                    </p>
                    <p className="text-[11px] text-[#71717A] mt-0.5 truncate">
                      {card.subtitle}
                    </p>
                  </button>
                );
              })}
        </section>

        {/* Customizable 12-Column Widget Grid */}
        {visibleWidgets.length === 0 ? (
          <section className="bg-[#141417] border border-[#27272A] rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm font-medium text-[#F4F4F5]">
              Nenhum módulo visível no Dashboard
            </p>
            <p className="text-xs text-[#A1A1AA]">
              Ative módulos na barra de edição acima ou restaure o layout padrão.
            </p>
            <button
              type="button"
              onClick={resetLayout}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar padrão</span>
            </button>
          </section>
        ) : (
          <section
            ref={gridRef}
            aria-label="Módulos do Dashboard"
            data-dashboard-grid-saved={isSavePulseActive ? 'pulse' : 'idle'}
            className="grid grid-cols-1 lg:grid-cols-12 grid-flow-dense gap-4 items-stretch min-w-0"
          >
            {visibleWidgets.map((widgetConfig, orderIndex) => {
              const meta = DASHBOARD_WIDGET_BY_ID[widgetConfig.id];
              if (!meta) return null;

              return (
                <DashboardWidgetShell
                  key={widgetConfig.id}
                  widgetConfig={widgetConfig}
                  meta={meta}
                  orderIndex={orderIndex}
                  totalVisible={visibleWidgets.length}
                  isEditMode={isEditMode}
                  isExpanded={isWidgetExpanded(widgetConfig.id)}
                  isDragged={draggedWidgetId === widgetConfig.id}
                  isDropTarget={
                    dropTargetWidgetId === widgetConfig.id &&
                    draggedWidgetId !== widgetConfig.id
                  }
                  isSaveConfirmed={isSavePulseActive}
                  gridRef={gridRef}
                  onNavigate={(route) => navigate(route)}
                  onSetExpanded={setWidgetExpanded}
                  onToggleExpand={toggleExpandWidget}
                  onDragStart={(id) => {
                    setDraggedWidgetId(id);
                    setDropTargetWidgetId(null);
                  }}
                  onDragOver={(id) => {
                    if (draggedWidgetId && draggedWidgetId !== id) {
                      setDropTargetWidgetId(id);
                    }
                  }}
                  onDragLeave={(id) => {
                    if (dropTargetWidgetId === id) {
                      setDropTargetWidgetId(null);
                    }
                  }}
                  onDrop={(sourceId, targetId) => {
                    const effectiveSource = sourceId || draggedWidgetId;
                    if (
                      effectiveSource &&
                      targetId &&
                      effectiveSource !== targetId
                    ) {
                      reorderWidgets(effectiveSource, targetId);
                    }
                    setDraggedWidgetId(null);
                    setDropTargetWidgetId(null);
                  }}
                  onDragEnd={() => {
                    setDraggedWidgetId(null);
                    setDropTargetWidgetId(null);
                  }}
                  onResizeCommit={(id, patch) => updateWidgetSize(id, patch)}
                  onSetColSpan={setWidgetColSpan}
                  onSetHeight={setWidgetHeight}
                  onMoveOffset={moveWidget}
                  onHideWidget={toggleWidgetVisibility}
                >
                  {(shellCtx) => renderWidgetContent(widgetConfig.id, shellCtx)}
                </DashboardWidgetShell>
              );
            })}
          </section>
        )}
      </div>

      <ActivityLogModal
        isOpen={isActivityModalOpen}
        onClose={() => setIsActivityModalOpen(false)}
        logs={activityLogs}
        talentsById={allTalentsById}
        packagesByToken={allPackagesByToken}
        onSelectTalent={(id) =>
          navigate(
            id ? `/talentos?talent=${encodeURIComponent(id)}` : '/talentos'
          )
        }
        onReviewDeletedTalent={(talent) => {
          if (talent?.id) {
            setReviewTalentId(talent.id);
          }
        }}
        onReviewTrashedPackage={(pkg) => {
          const tok = pkg?.token || pkg?.id;
          navigate(
            tok
              ? `/pacotes?view=trash&review=${encodeURIComponent(tok)}`
              : '/pacotes?view=trash'
          );
        }}
        onSelectPackage={(pkg) => {
          if (pkg) setEvaluatingPkg(pkg);
        }}
        onPurgedTalentClick={(mode) =>
          showDashboardToast({
            type: 'info',
            title:
              mode === 'purged_package'
                ? 'Este pacote já foi excluído definitivamente do sistema.'
                : 'Este perfil já foi excluído definitivamente do sistema.',
          })
        }
      />

      <ErrorBoundary
        variant="modal"
        isOpen={Boolean(reviewTalent)}
        resetKey={reviewTalentId || 'closed'}
        onReset={() => setReviewTalentId(null)}
      >
        <TalentOverviewModal
          talent={reviewTalent}
          onClose={() => setReviewTalentId(null)}
          onCancelDeletion={handleCancelDeletion}
          onConfirmDeletion={handleConfirmDeletion}
        />
      </ErrorBoundary>

      <OnlineInfosheetModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        unit={workspaceName}
      />

      <PackageEvaluationModal
        isOpen={Boolean(evaluatingPkg)}
        pkg={evaluatingPkg}
        onClose={() => setEvaluatingPkg(null)}
        onMarkedReviewed={() =>
          showDashboardToast({
            type: 'success',
            title: 'Avaliação de pacote marcada como revisada.',
          })
        }
        onOpenTalent={(talentId) => {
          setEvaluatingPkg(null);
          navigate(`/talentos?talent=${encodeURIComponent(talentId)}`);
        }}
      />

      {toastMessage && (
        <div
          className={`fixed bottom-5 left-4 sm:left-auto right-4 sm:right-5 z-[70] max-w-[calc(100vw-2rem)] sm:max-w-sm rounded-xl px-4 py-3 flex items-start gap-3 animate-content-fade ${
            toastMessage.type === 'error' || toastMessage.type === 'warning'
              ? 'bg-[#1A0D0E] border border-red-500/40 border-l-4 border-l-red-500 text-red-100 shadow-2xl theme-dark-preserve'
              : 'bg-[#141417] border border-[#27272A] shadow-2xl'
          }`}
          role="status"
        >
          {toastMessage.type === 'error' || toastMessage.type === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          ) : toastMessage.type === 'info' ? (
            <AlertCircle className="w-4 h-4 text-[#FAFAFA] shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <p
              className={`text-xs font-semibold ${
                toastMessage.type === 'error' || toastMessage.type === 'warning'
                  ? 'text-red-100'
                  : 'text-[#F4F4F5]'
              }`}
            >
              {toastMessage.title}
            </p>
            {toastMessage.subtitle && (
              <p
                className={`text-[11px] mt-0.5 leading-relaxed ${
                  toastMessage.type === 'error' || toastMessage.type === 'warning'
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
            className={
              toastMessage.type === 'error' || toastMessage.type === 'warning'
                ? 'text-red-300/70 hover:text-red-100 cursor-pointer'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer'
            }
            aria-label="Fechar notificação"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
