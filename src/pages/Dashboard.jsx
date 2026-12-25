import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Cake,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Layers,
  Link2,
  MessageCircle,
  Package,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { formatCurrencyByCode } from '../utils/accountingLedger';
import { OnlineInfosheetModal } from '../components/talent-form/OnlineInfosheetModal';
import { auth, db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { useMediaTrash } from '../context/MediaTrashContext';
import { purgeExpiredTrashMedia } from '../services/mediaTrashService';
import { KpiCardSkeleton, Skeleton } from '../components/ui/Skeleton';
import SmartImage from '../components/ui/SmartImage';
import {
  STATUS_BADGE_MAP,
  formatTitleCase,
  getTalentInitials,
} from '../components/talents/TalentCard';
import { CATEGORY_OPTIONS } from '../data/talentFormOptions';
import ActivityLogModal from '../components/dashboard/ActivityLogModal';
import ActivityActionBadge from '../components/dashboard/ActivityActionBadge';
import TalentOverviewModal from '../components/talents/TalentOverviewModal';
import PackageEvaluationModal from '../components/packages/PackageEvaluationModal';
import DashboardCalendarWidget from '../components/dashboard/DashboardCalendarWidget';
import DashboardEnviosWidget from '../components/dashboard/DashboardEnviosWidget';
import DashboardProjectsWidget from '../components/dashboard/DashboardProjectsWidget';
import {
  formatPackageTypesLabel,
  subscribePackages,
} from '../services/packagesService';
import {
  formatActivityDateTime,
  getActivityActionMeta,
  resolveActivityLogTarget,
  subscribeToRecentActivityLogs,
} from '../services/auditLogService';
import {
  normalizeTalentDoc,
  permanentlyDeleteTalent,
  purgeExpiredDeletedTalents,
  restoreDeletedTalent,
} from '../services/talentsService';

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
  const message = `${greeting} A equipe da Évora Models deseja a você um Feliz Aniversário, com muita saúde, sucesso e grandes realizações! ✨`;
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

function normalizeTalent(snap) {
  const data = snap.data() || {};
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

  const fullTalent = normalizeTalentDoc(snap);

  return {
    id: snap.id,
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
    fullTalent,
  };
}

function normalizeUpdate(snap) {
  const data = snap.data() || {};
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
    id: snap.id,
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

export default function Dashboard({ workspaceName = 'Évora Models' }) {
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const { trashItems } = useMediaTrash();
  const { ledger: accountingLedger } = useAccounting();

  const [talents, setTalents] = useState([]);
  const [talentUpdates, setTalentUpdates] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [talentsLoading, setTalentsLoading] = useState(true);
  const [updatesLoading, setUpdatesLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(true);
  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [reviewTalentId, setReviewTalentId] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [packages, setPackages] = useState([]);
  const [allPackages, setAllPackages] = useState([]);
  const [evaluatingPkg, setEvaluatingPkg] = useState(null);

  const toastTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (Array.isArray(trashItems) && trashItems.length > 0) {
      purgeExpiredTrashMedia(trashItems);
    }
  }, [trashItems]);

  useEffect(() => {
    if (!auth.currentUser) return undefined;
    const unsub = subscribePackages(
      (allItems, split) => {
        setPackages(Array.isArray(split?.active) ? split.active : []);
        setAllPackages(Array.isArray(allItems) ? allItems : []);
      },
      (err) => console.error('Erro ao carregar pacotes no Dashboard:', err),
      { includeDeleted: true }
    );
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [user?.uid]);

  const showDashboardToast = (toastObj, duration = 6000) => {
    setToastMessage(toastObj);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, duration);
  };

  useEffect(() => {
    if (!user || !auth.currentUser) {
      setTalents([]);
      setTalentUpdates([]);
      setActivityLogs([]);
      setTalentsLoading(false);
      setUpdatesLoading(false);
      setLogsLoading(false);
      return undefined;
    }

    setTalentsLoading(true);
    setUpdatesLoading(true);
    setLogsLoading(true);
    setLoadError('');

    const unsubTalents = onSnapshot(
      collection(db, 'talents'),
      (snapshot) => {
        const normalized = snapshot.docs.map(normalizeTalent);
        setTalents(normalized);
        setTalentsLoading(false);
        if (isAdmin) {
          purgeExpiredDeletedTalents(normalized, { isAdmin });
        }
      },
      (err) => {
        console.error('Erro ao assinar talentos no Dashboard:', err);
        setLoadError('Não foi possível sincronizar todos os dados do Firestore.');
        setTalentsLoading(false);
      }
    );

    const unsubUpdates = onSnapshot(
      collection(db, 'talent_updates'),
      (snapshot) => {
        setTalentUpdates(snapshot.docs.map(normalizeUpdate));
        setUpdatesLoading(false);
      },
      (err) => {
        console.error('Erro ao assinar talent_updates no Dashboard:', err);
        setLoadError('Não foi possível sincronizar as atualizações de Polas.');
        setUpdatesLoading(false);
      }
    );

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
      unsubTalents();
      unsubUpdates();
      unsubLogs();
    };
  }, [user?.uid, isAdmin]);

  const isLoading = talentsLoading || updatesLoading;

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
    const activeTalentsList = talents.filter((t) => t.isDeleted !== true);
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
      CANONICAL_CATEGORIES.map((cat) => [cat, 0])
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
          categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);
        }
      });
    });

    const distribution = CANONICAL_CATEGORIES.map((label) => {
      const count = categoryCounts.get(label) || 0;
      const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
      return { label, count, percentage };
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
      setTalents((prev) =>
        prev.filter((item) => String(item.id) !== String(talent.id))
      );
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

  const hasAnyPendingInbox =
    pendingUpdates.length > 0 ||
    standbyList.length > 0 ||
    pendingPackageReviews.length > 0;

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] pb-12 overflow-x-clip">
      <div className="max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 py-6 space-y-6">
        {/* Header & Quick Actions Bar */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-2">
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
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/talentos/novo')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar Talento</span>
            </button>

            <button
              type="button"
              onClick={() => setIsInviteModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5 text-[#A1A1AA]" />
              <span>Convite Ficha Online</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/talentos')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#141417] border border-[#27272A] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <span>Ir para Talentos</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
            </button>
          </div>
        </header>

        {loadError && (
          <div className="bg-[#141417] border border-red-500/30 rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {/* Top KPI Row */}
        <section
          aria-label="Indicadores do Elenco"
          className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-3.5"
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
                    className={`group text-left rounded-xl p-4 sm:p-5 border transition-colors cursor-pointer min-w-0 ${
                      idx === 4 ? 'col-span-2 lg:col-span-1' : ''
                    } ${
                      card.highlightAmber
                        ? 'bg-[#141417] border-amber-500/40 hover:border-amber-400/70'
                        : 'bg-[#141417] border-[#27272A] hover:border-zinc-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center ${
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

                    <p className="text-xs font-medium text-[#A1A1AA] mt-4">
                      {card.label}
                    </p>
                    <p
                      className={`text-2xl sm:text-3xl font-semibold tabular-nums mt-1 ${
                        card.highlightAmber ? 'text-amber-400' : 'text-[#FAFAFA]'
                      }`}
                    >
                      {card.value}
                    </p>
                    <p className="text-[11px] text-[#71717A] mt-1 truncate">
                      {card.subtitle}
                    </p>
                  </button>
                );
              })}
        </section>

        {/* Resumo Financeiro (Contabilidade) */}
        <section
          aria-label="Resumo Financeiro"
          className="bg-[#141417] border border-[#27272A] rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-medium text-[#FAFAFA] leading-tight">
                Resumo Financeiro
              </h2>
              <p className="text-xs text-[#A1A1AA]">
                Totais sincronizados com Contabilidade (BRL)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 lg:max-w-2xl">
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5">
              <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                Saldo atual
              </span>
              <p className="text-sm font-semibold text-[#F4F4F5] mt-0.5 tabular-nums">
                {formatCurrencyByCode(
                  accountingLedger?.totalsByCurrency?.BRL?.currentBalance || 0,
                  'BRL'
                )}
              </p>
            </div>
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5">
              <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                Entradas
              </span>
              <p className="text-sm font-semibold text-emerald-400 mt-0.5 tabular-nums">
                {formatCurrencyByCode(
                  accountingLedger?.totalsByCurrency?.BRL?.totalIncomes || 0,
                  'BRL'
                )}
              </p>
            </div>
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5">
              <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                Saídas
              </span>
              <p className="text-sm font-semibold text-red-400 mt-0.5 tabular-nums">
                {formatCurrencyByCode(
                  accountingLedger?.totalsByCurrency?.BRL?.totalExpenses || 0,
                  'BRL'
                )}
              </p>
            </div>
            <div className="bg-[#09090B] border border-[#27272A] rounded-xl px-3.5 py-2.5">
              <span className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                A receber
              </span>
              <p className="text-sm font-semibold text-amber-400 mt-0.5 tabular-nums">
                {formatCurrencyByCode(
                  accountingLedger?.totalsByCurrency?.BRL?.pendingIncomes || 0,
                  'BRL'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/contabilidade')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#27272A] text-xs font-medium text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer shrink-0"
          >
            <span>Abrir Contabilidade</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>

        {/* Main Content Grid (2 Columns on Desktop) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start min-w-0">
          {/* Left Column — Pendências & Avaliações + Aniversariantes do Mês */}
          <div className="lg:col-span-7 space-y-5 min-w-0">
            <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#27272A]">
                <div>
                  <h2 className="font-serif text-lg font-medium text-[#FAFAFA]">
                    Pendências &amp; Avaliações
                  </h2>
                  <p className="text-xs text-[#A1A1AA] mt-0.5">
                    Atualizações semanais e novos cadastros aguardando revisão
                  </p>
                </div>
                {!isLoading && hasAnyPendingInbox && (
                  <span className="px-2.5 py-1 rounded-full bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5] tabular-nums">
                    {pendingUpdates.length +
                      standbyList.length +
                      pendingPackageReviews.length}{' '}
                    pendente
                    {pendingUpdates.length +
                      standbyList.length +
                      pendingPackageReviews.length ===
                    1
                      ? ''
                      : 's'}
                  </span>
                )}
              </div>

              {isLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="bg-[#09090B] border border-[#27272A] rounded-xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-3.5 w-36" />
                          <Skeleton className="h-3 w-24" />
                        </div>
                      </div>
                      <Skeleton className="h-8 w-20 rounded-lg" />
                    </div>
                  ))}
                </div>
              ) : !hasAnyPendingInbox ? (
                <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-8 text-center space-y-2.5">
                  <div className="w-11 h-11 rounded-xl bg-[#141417] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-medium text-[#F4F4F5]">
                    Tudo em dia — nenhuma pendência no momento
                  </p>
                  <p className="text-xs text-[#71717A]">
                    Novas fichas online e envios de Polas aparecerão aqui em tempo
                    real.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Avaliação de Pacotes (Respostas de Clientes) */}
                  {pendingPackageReviews.length > 0 && (
                    <div className="space-y-3 pb-2 border-b border-[#27272A]">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] flex items-center gap-2">
                          <Package className="w-3.5 h-3.5 text-sky-400" />
                          <span>Avaliação de Pacotes</span>
                        </h3>
                        <span className="text-[11px] text-[#71717A] tabular-nums">
                          {pendingPackageReviews.length}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {pendingPackageReviews.map((pkg) => {
                          const totalCount = Array.isArray(pkg.talents)
                            ? pkg.talents.length
                            : 0;
                          const selectedCount = Array.isArray(
                            pkg.clientSelection?.selectedTalentIds
                          )
                            ? pkg.clientSelection.selectedTalentIds.length
                            : 0;
                          const submittedCompany =
                            pkg.clientSelection?.clientCompanyName ||
                            pkg.clientSelection?.clientContactName ||
                            '';

                          return (
                            <div
                              key={pkg.token || pkg.id}
                              className="bg-[#09090B] border border-sky-500/30 hover:border-sky-400/60 rounded-xl px-4 py-3 flex items-center justify-between gap-3 transition-colors"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-medium text-[#F4F4F5] truncate">
                                    {pkg.clientName} — {pkg.title}
                                  </span>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/35 text-[10px] font-medium text-sky-300">
                                    <Package className="w-2.5 h-2.5" />
                                    <span>Avaliação de Pacotes</span>
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] font-semibold text-[#A1A1AA]">
                                    {formatPackageTypesLabel(pkg)}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#71717A]">
                                  <span className="text-sky-300 font-medium">
                                    {selectedCount} de {totalCount} talentos
                                    selecionados
                                  </span>
                                  {submittedCompany && (
                                    <span>• Enviado por {submittedCompany}</span>
                                  )}
                                  {pkg.clientSelection?.submittedAt && (
                                    <span>
                                      •{' '}
                                      {formatDatePtBr(
                                        pkg.clientSelection.submittedAt
                                      )}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => setEvaluatingPkg(pkg)}
                                className="px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer shrink-0"
                              >
                                Revisar seleção
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Atualizações de Polas & Medidas Pendentes */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] flex items-center gap-2">
                        <Camera className="w-3.5 h-3.5 text-amber-400" />
                        <span>Atualizações de Polas &amp; Medidas Pendentes</span>
                      </h3>
                      <span className="text-[11px] text-[#71717A] tabular-nums">
                        {pendingUpdates.length}
                      </span>
                    </div>

                    {pendingUpdates.length > 0 ? (
                      <div className="space-y-2.5">
                        {pendingUpdates.slice(0, 6).map((item) => (
                          <div
                            key={item.id}
                            className="bg-[#09090B] border border-[#27272A] hover:border-zinc-600 rounded-xl px-4 py-3 flex items-center justify-between gap-3 transition-colors"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium text-[#F4F4F5] truncate">
                                  {formatTitleCase(item.talentName)}
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-medium text-amber-400">
                                  Pendente
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#71717A]">
                                <span>
                                  Enviado em{' '}
                                  {formatDatePtBr(
                                    item.createdAt || item.createdAtIso
                                  )}
                                </span>
                                {item.photosCount > 0 && (
                                  <span>
                                    • {item.photosCount}{' '}
                                    {item.photosCount === 1 ? 'foto' : 'fotos'}
                                  </span>
                                )}
                                {item.measCount > 0 && (
                                  <span>
                                    • {item.measCount}{' '}
                                    {item.measCount === 1 ? 'medida' : 'medidas'}
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                navigate(
                                  item.talentId
                                    ? `/talentos?talent=${encodeURIComponent(
                                        String(item.talentId)
                                      )}`
                                    : '/talentos'
                                )
                              }
                              className="px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer shrink-0"
                            >
                              Revisar
                            </button>
                          </div>
                        ))}
                        {pendingUpdates.length > 6 && (
                          <button
                            type="button"
                            onClick={() => navigate('/talentos')}
                            className="text-xs text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer"
                          >
                            Ver todas as {pendingUpdates.length} atualizações em
                            Talentos →
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="bg-[#09090B] border border-[#27272A] rounded-xl px-4 py-3 text-xs text-[#71717A]">
                        Nenhuma atualização de Polas pendente no momento.
                      </div>
                    )}
                  </div>

                  {/* Novos Cadastros (Stand by / Ficha Online) */}
                  <div className="space-y-3 pt-2 border-t border-[#27272A]">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-[#F4F4F5]" />
                        <span>Novos Cadastros (Stand by / Ficha Online)</span>
                      </h3>
                      <span className="text-[11px] text-[#71717A] tabular-nums">
                        {standbyList.length}
                      </span>
                    </div>

                    {standbyList.length > 0 ? (
                      <div className="space-y-2.5">
                        {standbyList.slice(0, 5).map((talent) => (
                          <div
                            key={talent.id}
                            className="bg-[#09090B] border border-[#27272A] hover:border-zinc-600 rounded-xl px-4 py-3 flex items-center justify-between gap-3 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {talent.photoUrl ? (
                                <SmartImage
                                  src={talent.photoUrl}
                                  alt={talent.stageName}
                                  wrapperClassName="w-10 h-10 rounded-full border border-[#27272A] shrink-0"
                                  className="w-full h-full object-cover object-top"
                                  fallbackIcon="user"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-full bg-[#141417] border border-[#27272A] flex items-center justify-center text-xs font-semibold text-[#F4F4F5] shrink-0">
                                  {getTalentInitials(talent)}
                                </div>
                              )}

                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-medium text-[#F4F4F5] truncate">
                                    {formatTitleCase(talent.stageName)}
                                  </span>
                                  {talent.source === 'ficha_online' && (
                                    <span className="px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[10px] text-[#A1A1AA]">
                                      Ficha Online
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-[#71717A] truncate">
                                  {talent.code ? `${talent.code} • ` : ''}
                                  Recebido em{' '}
                                  {formatDatePtBr(
                                    talent.createdAt || talent.createdAtIso
                                  )}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                navigate(
                                  talent.id
                                    ? `/talentos?talent=${encodeURIComponent(
                                        String(talent.id)
                                      )}`
                                    : '/talentos?status=Stand%20by'
                                )
                              }
                              className="px-3 py-1.5 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#141417] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer shrink-0"
                            >
                              Avaliar
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="bg-[#09090B] border border-[#27272A] rounded-xl px-4 py-3 text-xs text-[#71717A]">
                        Nenhum talento em Stand by aguardando avaliação.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Envios & Pacotes */}
            <DashboardEnviosWidget
              packages={packages}
              pendingUpdates={pendingUpdates}
              activityLogs={activityLogs}
              talents={activeTalentsFull}
              isParentLoading={isLoading}
            />

            {/* Projetos */}
            <DashboardProjectsWidget />

            {/* Aniversariantes do Mês */}
            <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#27272A]">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#F4F4F5] shrink-0 mt-0.5">
                    <Cake className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-serif text-lg font-medium text-[#FAFAFA]">
                      Aniversariantes do Mês
                    </h2>
                    <p className="text-xs text-[#A1A1AA] mt-0.5">
                      Talentos celebrando aniversário neste mês
                    </p>
                  </div>
                </div>

                {!isLoading && (
                  <div className="flex items-center gap-2 shrink-0">
                    {todayBirthdaysCount > 0 && (
                      <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-medium text-amber-400">
                        {todayBirthdaysCount} hoje
                      </span>
                    )}
                    <span className="px-2.5 py-1 rounded-full bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5] tabular-nums">
                      {birthdaysThisMonth.length} este mês
                    </span>
                  </div>
                )}
              </div>

              {isLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="bg-[#09090B] border border-[#27272A] rounded-xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-3.5 w-32" />
                          <Skeleton className="h-3 w-24" />
                        </div>
                      </div>
                      <Skeleton className="h-8 w-24 rounded-lg" />
                    </div>
                  ))}
                </div>
              ) : birthdaysThisMonth.length === 0 ? (
                <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-6 text-center space-y-1.5">
                  <p className="text-xs font-medium text-[#A1A1AA]">
                    Nenhum aniversariante cadastrado neste mês
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {birthdaysThisMonth.map((talent) => (
                    <div
                      key={talent.id}
                      className={`bg-[#09090B] border rounded-xl px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                        talent.isToday
                          ? 'border-amber-500/40'
                          : 'border-[#27272A] hover:border-zinc-600'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {talent.photoUrl ? (
                          <SmartImage
                            src={talent.photoUrl}
                            alt={talent.stageName}
                            wrapperClassName="w-10 h-10 rounded-full border border-[#27272A] shrink-0"
                            className="w-full h-full object-cover object-top"
                            fallbackIcon="user"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-[#141417] border border-[#27272A] flex items-center justify-center text-xs font-semibold text-[#F4F4F5] shrink-0">
                            {getTalentInitials(talent)}
                          </div>
                        )}

                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-medium text-[#F4F4F5] truncate">
                              {formatTitleCase(talent.stageName)}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[9px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                              TALENTO
                            </span>
                            {talent.isToday && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-medium text-amber-400">
                                Hoje
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#71717A] tabular-nums">
                            {talent.dateLabel}
                            {talent.turningAge !== null && talent.turningAge >= 0
                              ? ` • Completa ${talent.turningAge} ${
                                  talent.turningAge === 1 ? 'ano' : 'anos'
                                }`
                              : ''}
                          </p>
                        </div>
                      </div>

                      {talent.whatsappUrl ? (
                        <a
                          href={talent.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Parabenizar</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigate('/talentos')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#141417] hover:border-zinc-500 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer shrink-0"
                        >
                          <span>Parabenizar</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column — Agenda, Elenco & Distribuição */}
          <div className="lg:col-span-5 space-y-5 min-w-0">
            <DashboardCalendarWidget
              talents={activeTalentsFull}
              isParentLoading={talentsLoading}
            />

            {/* Distribuição por Categoria */}
            <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#27272A]">
                <div>
                  <h2 className="font-serif text-lg font-medium text-[#FAFAFA]">
                    Distribuição por Categoria
                  </h2>
                  <p className="text-xs text-[#A1A1AA] mt-0.5">
                    Composição atual do casting ({totalTalents}{' '}
                    {totalTalents === 1 ? 'talento' : 'talentos'})
                  </p>
                </div>
                <Layers className="w-4 h-4 text-[#A1A1AA] shrink-0" />
              </div>

              {isLoading ? (
                <div className="space-y-3.5">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex justify-between">
                        <Skeleton className="h-3 w-28" />
                        <Skeleton className="h-3 w-12" />
                      </div>
                      <Skeleton className="h-2 w-full rounded-full" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3.5">
                  {categoryDistribution.map((cat) => (
                    <div key={cat.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#F4F4F5]">
                          {cat.label}
                        </span>
                        <span className="text-[#A1A1AA] tabular-nums">
                          {cat.count}{' '}
                          <span className="text-[#71717A]">
                            ({cat.percentage}%)
                          </span>
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#09090B] border border-[#27272A] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#FAFAFA] transition-all duration-500"
                          style={{ width: `${cat.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Últimas Atualizações do Elenco */}
            <div className="bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#27272A]">
                <div>
                  <h2 className="font-serif text-lg font-medium text-[#FAFAFA]">
                    Últimas Atualizações do Elenco
                  </h2>
                  <p className="text-xs text-[#A1A1AA] mt-0.5">
                    Criações, edições e exclusões recentes com autor e horário
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsActivityModalOpen(true)}
                  className="text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors cursor-pointer shrink-0"
                >
                  Ver log completo
                </button>
              </div>

              {isLoading || logsLoading ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <div className="flex items-center gap-3">
                        <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-3.5 w-32" />
                          <Skeleton className="h-2.5 w-24" />
                        </div>
                      </div>
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </div>
                  ))}
                </div>
              ) : activityLogs.length > 0 ? (
                <div className="divide-y divide-[#27272A] max-h-[460px] overflow-y-auto pr-1 pb-4">
                  {activityLogs.slice(0, 7).map((log) => {
                    const meta = getActivityActionMeta(log.action);
                    const target = resolveActivityLogTarget(
                      log,
                      allTalentsById,
                      allPackagesByToken
                    );
                    const isReviewDeletion = target.mode === 'review_deletion';
                    const isReviewPackageDeletion =
                      target.mode === 'review_package_deletion';
                    const isPurged =
                      target.mode === 'purged' ||
                      target.mode === 'purged_package';
                    const isDeletedLog =
                      log.action === 'deleted' ||
                      log.action === 'talent_purged' ||
                      log.action === 'package_purged' ||
                      log.action === 'package_expired' ||
                      isReviewDeletion;
                    const displayName = formatTitleCase(
                      log.talentName || 'Talento'
                    );
                    const formattedWhen = formatActivityDateTime(log);
                    const badgeLabel =
                      (isReviewDeletion || isReviewPackageDeletion) &&
                      target.pillLabel
                        ? target.pillLabel
                        : meta.label;
                    const canClick =
                      isReviewDeletion ||
                      isReviewPackageDeletion ||
                      target.mode === 'navigate_packages_trash' ||
                      target.mode === 'open_package' ||
                      isPurged ||
                      target.mode === 'open_active' ||
                      target.mode === 'navigate';

                    const rowInner = (
                      <>
                        <div className="flex items-start gap-3 min-w-0">
                          {isDeletedLog ? (
                            <div className="w-9 h-9 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0 mt-0.5">
                              <Trash2 className="w-4 h-4" />
                            </div>
                          ) : log.talentPhoto ? (
                            <SmartImage
                              src={log.talentPhoto}
                              alt={displayName}
                              wrapperClassName="w-9 h-9 rounded-full border border-[#27272A] shrink-0 mt-0.5"
                              className="w-full h-full object-cover object-top"
                              fallbackIcon="user"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[11px] font-semibold text-[#F4F4F5] shrink-0 mt-0.5">
                              {getTalentInitials({ stageName: log.talentName })}
                            </div>
                          )}

                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`text-sm font-medium text-[#F4F4F5] truncate ${
                                  isPurged ? 'line-through opacity-75' : ''
                                }`}
                              >
                                {displayName}
                              </span>
                              <ActivityActionBadge
                                action={
                                  isReviewDeletion ? 'deleted' : log.action
                                }
                                label={badgeLabel}
                              />
                            </div>
                            <p className="text-xs text-[#A1A1AA] truncate">
                              {log.details}
                            </p>
                            <p className="text-[11px] text-[#71717A] truncate tabular-nums">
                              Por {log.actorName} • {formattedWhen}
                              {isPurged
                                ? ' • Exclusão definitiva concluída'
                                : ''}
                            </p>
                          </div>
                        </div>

                        {(isReviewDeletion || isReviewPackageDeletion) && (
                          <span className="px-2.5 py-1 rounded-lg bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5] shrink-0">
                            Revisar
                          </span>
                        )}
                      </>
                    );

                    if (canClick) {
                      return (
                        <button
                          key={log.id}
                          type="button"
                          onClick={() => {
                            if (isReviewDeletion) {
                              if (target.talent?.id) {
                                setReviewTalentId(target.talent.id);
                              }
                            } else if (isReviewPackageDeletion) {
                              const tok = target.pkg?.token || target.pkg?.id;
                              navigate(
                                tok
                                  ? `/pacotes?view=trash&review=${encodeURIComponent(
                                      tok
                                    )}`
                                  : '/pacotes?view=trash'
                              );
                            } else if (
                              target.mode === 'navigate_packages_trash'
                            ) {
                              navigate('/pacotes?view=trash');
                            } else if (target.mode === 'open_package') {
                              setEvaluatingPkg(target.pkg);
                            } else if (target.mode === 'purged_package') {
                              showDashboardToast({
                                type: 'info',
                                title:
                                  'Este pacote já foi excluído definitivamente do sistema.',
                              });
                            } else if (isPurged) {
                              showDashboardToast({
                                type: 'info',
                                title:
                                  'Este perfil já foi excluído definitivamente do sistema.',
                              });
                            } else {
                              navigate(
                                log.talentId
                                  ? `/talentos?talent=${encodeURIComponent(
                                      log.talentId
                                    )}`
                                  : '/talentos'
                              );
                            }
                          }}
                          className="w-full py-3 first:pt-1 last:pb-2 flex items-center justify-between gap-3 text-left hover:opacity-90 transition-opacity cursor-pointer"
                        >
                          {rowInner}
                        </button>
                      );
                    }

                    return (
                      <div
                        key={log.id}
                        title={
                          isPurged
                            ? 'Exclusão definitiva concluída'
                            : undefined
                        }
                        className="w-full py-3 first:pt-1 last:pb-2 flex items-center justify-between gap-3 text-left opacity-85"
                      >
                        {rowInner}
                      </div>
                    );
                  })}
                </div>
              ) : recentTalents.length === 0 ? (
                <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-6 text-center text-xs text-[#71717A]">
                  Nenhum talento cadastrado no Firestore ainda.
                </div>
              ) : (
                <div className="divide-y divide-[#27272A]">
                  {recentTalents.map((talent) => {
                    const statusBadge =
                      STATUS_BADGE_MAP[talent.status] || STATUS_BADGE_MAP.Ativo;
                    const formattedDate = formatDatePtBr(
                      talent.updatedAt ||
                        talent.createdAt ||
                        talent.createdAtIso
                    );

                    return (
                      <button
                        key={talent.id}
                        type="button"
                        onClick={() =>
                          navigate(
                            `/talentos?talent=${encodeURIComponent(talent.id)}`
                          )
                        }
                        className="w-full py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left hover:opacity-90 transition-opacity cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {talent.photoUrl ? (
                            <SmartImage
                              src={talent.photoUrl}
                              alt={talent.stageName}
                              wrapperClassName="w-9 h-9 rounded-full border border-[#27272A] shrink-0"
                              className="w-full h-full object-cover object-top"
                              fallbackIcon="user"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[11px] font-semibold text-[#F4F4F5] shrink-0">
                              {getTalentInitials(talent)}
                            </div>
                          )}

                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#F4F4F5] truncate">
                              {formatTitleCase(talent.stageName)}
                            </p>
                            <p className="text-[11px] text-[#71717A] truncate">
                              Atualizado em {formattedDate}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-medium shrink-0 ${statusBadge.wrapper}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusBadge.dot}`}
                          />
                          <span>{talent.status}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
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

      <TalentOverviewModal
        talent={reviewTalent}
        onClose={() => setReviewTalentId(null)}
        onCancelDeletion={handleCancelDeletion}
        onConfirmDeletion={handleConfirmDeletion}
      />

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
