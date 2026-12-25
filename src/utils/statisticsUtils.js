import { stripEmojis } from './fichaValidation';
import { toBrazilianTitleCase } from './textFormatters';
import {
  formatPackageTypesLabel,
  resolvePackageDispatchStatus,
} from '../services/packagesService';
import {
  getActivityActionMeta,
  getActivityTimestampMs,
} from '../services/auditLogService';

const WORK_CATEGORY_KEYS = new Set([
  'trabalho',
  'opcao',
  'ensaio',
  'contrato_internacional',
]);

const CLOSED_WORK_CATEGORY_KEYS = new Set([
  'trabalho',
  'contrato_internacional',
]);

function normalizeTextForMatch(value) {
  return stripEmojis(String(value ?? ''))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function getDefaultYearRange() {
  const year = new Date().getFullYear();
  return {
    from: `01/01/${year}`,
    to: `31/12/${year}`,
  };
}

export function parseFlexibleDate(value, { endOfDay = false } = {}) {
  if (!value) return null;

  let dateObj = null;

  if (value instanceof Date) {
    if (!Number.isNaN(value.getTime())) {
      dateObj = new Date(value.getFullYear(), value.getMonth(), value.getDate());
    }
  } else if (typeof value === 'object') {
    if (typeof value.toMillis === 'function') {
      const ms = value.toMillis();
      if (Number.isFinite(ms)) dateObj = new Date(ms);
    } else if (typeof value.toDate === 'function') {
      const d = value.toDate();
      if (d instanceof Date && !Number.isNaN(d.getTime())) dateObj = d;
    } else if (typeof value.seconds === 'number') {
      const d = new Date(value.seconds * 1000);
      if (!Number.isNaN(d.getTime())) dateObj = d;
    }
  } else if (typeof value === 'number') {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) dateObj = d;
  } else {
    const str = stripEmojis(String(value)).trim();
    if (!str) return null;

    const brMatch = /^(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})$/.exec(str);
    if (brMatch) {
      const day = Number(brMatch[1]);
      const month = Number(brMatch[2]) - 1;
      const year = Number(brMatch[3]);
      const candidate = new Date(year, month, day);
      if (
        candidate.getFullYear() === year &&
        candidate.getMonth() === month &&
        candidate.getDate() === day
      ) {
        dateObj = candidate;
      }
    } else {
      const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/.exec(str);
      if (isoMatch) {
        const year = Number(isoMatch[1]);
        const month = Number(isoMatch[2]) - 1;
        const day = Number(isoMatch[3]);
        const candidate = new Date(year, month, day);
        if (
          candidate.getFullYear() === year &&
          candidate.getMonth() === month &&
          candidate.getDate() === day
        ) {
          dateObj = candidate;
        }
      } else {
        const parsed = new Date(str);
        if (!Number.isNaN(parsed.getTime())) {
          dateObj = parsed;
        }
      }
    }
  }

  if (!dateObj || Number.isNaN(dateObj.getTime())) return null;

  if (endOfDay) {
    return new Date(
      dateObj.getFullYear(),
      dateObj.getMonth(),
      dateObj.getDate(),
      23,
      59,
      59,
      999
    ).getTime();
  }

  return new Date(
    dateObj.getFullYear(),
    dateObj.getMonth(),
    dateObj.getDate(),
    0,
    0,
    0,
    0
  ).getTime();
}

export function isTimestampInRange(ms, fromMs, toMs) {
  if (fromMs !== null && fromMs !== undefined && Number.isFinite(fromMs)) {
    if (!Number.isFinite(ms) || ms <= 0 || ms < fromMs) return false;
  }
  if (toMs !== null && toMs !== undefined && Number.isFinite(toMs)) {
    if (!Number.isFinite(ms) || ms <= 0 || ms > toMs) return false;
  }
  return true;
}

export function parseMonetaryAmount(raw) {
  if (raw === null || raw === undefined || raw === '') return 0;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  }
  let str = stripEmojis(String(raw)).trim();
  if (!str) return 0;
  str = str.replace(/[^\d.,-]/g, '');
  if (!str) return 0;

  const hasComma = str.includes(',');
  const hasDot = str.includes('.');
  if (hasComma && hasDot) {
    const lastComma = str.lastIndexOf(',');
    const lastDot = str.lastIndexOf('.');
    if (lastComma > lastDot) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = str.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      str = str.replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (hasDot) {
    const parts = str.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      str = str.replace(/\./g, '');
    }
  }

  const parsed = Number.parseFloat(str);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function normalizeCurrencyCode(raw) {
  const upper = stripEmojis(String(raw ?? '')).trim().toUpperCase();
  if (upper.startsWith('USD')) return 'USD';
  if (upper.startsWith('EUR')) return 'EUR';
  return 'BRL';
}

export function formatCurrencyValue(amount, currencyCode = 'BRL') {
  const safeAmount = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const code = normalizeCurrencyCode(currencyCode);
  try {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeAmount);
  } catch {
    const symbol = code === 'USD' ? '$' : code === 'EUR' ? '€' : 'R$';
    return `${symbol} ${safeAmount.toFixed(2).replace('.', ',')}`;
  }
}

export function normalizeGenderFilter(raw) {
  const norm = normalizeTextForMatch(raw);
  if (!norm || norm === 'todos' || norm === 'all') return 'Todos';
  if (norm === 'feminino' || norm === 'f' || norm === 'female' || norm === 'mulher') {
    return 'Feminino';
  }
  if (norm === 'masculino' || norm === 'm' || norm === 'male' || norm === 'homem') {
    return 'Masculino';
  }
  return stripEmojis(String(raw ?? '')).trim();
}

function resolveTalentGender(talent) {
  if (!talent || typeof talent !== 'object') return '';
  const raw =
    talent.gender ||
    talent.personal?.gender ||
    talent.attributes?.gender ||
    talent.overview?.info?.genero ||
    '';
  const normalized = normalizeGenderFilter(raw);
  return normalized === 'Todos' ? '' : normalized;
}

function resolveTalentDisplayName(talent) {
  if (!talent || typeof talent !== 'object') return 'Talento';
  const raw =
    talent.stageName ||
    talent.personal?.stageName ||
    talent.nomeArtistico ||
    talent.fullName ||
    talent.personal?.fullName ||
    talent.nomeCompleto ||
    talent.name ||
    'Talento';
  const clean = stripEmojis(String(raw)).trim();
  return toBrazilianTitleCase(clean) || clean || 'Talento';
}

function resolveTalentBooker(talent) {
  if (!talent || typeof talent !== 'object') return '';
  return stripEmojis(
    String(
      talent.booker ||
        talent.responsibleBooker ||
        talent.personal?.booker ||
        talent.overview?.info?.booker ||
        talent.createdBy ||
        ''
    )
  ).trim();
}

function resolveTalentDepartment(talent) {
  if (!talent || typeof talent !== 'object') return 'Geral';
  const raw =
    talent.division ||
    talent.department ||
    talent.category ||
    (Array.isArray(talent.categories) ? talent.categories[0] : '') ||
    talent.overview?.info?.categorias ||
    'Geral';
  const clean = stripEmojis(String(raw)).trim();
  return clean || 'Geral';
}

export function matchesCurrentUser(value, currentUser, uidValue = '') {
  if (!currentUser) return false;
  const uid = String(uidValue || '').trim();
  if (uid && currentUser.uid && uid === String(currentUser.uid).trim()) {
    return true;
  }

  const target = normalizeTextForMatch(value);
  if (!target) return false;

  const candidates = [];
  if (currentUser.displayName) candidates.push(currentUser.displayName);
  if (currentUser.email) {
    candidates.push(currentUser.email);
    const local = String(currentUser.email.split('@')[0] || '').trim();
    if (local) {
      candidates.push(local);
      candidates.push(local.replace(/[._-]+/g, ' '));
    }
  }

  return candidates.some((c) => {
    const normC = normalizeTextForMatch(c);
    if (!normC) return false;
    return target === normC || target.includes(normC) || normC.includes(target);
  });
}

export function extractAvailableBookers({
  talents = [],
  contactsData = {},
  projects = [],
  calendarEvents = [],
  packages = [],
  currentUser = null,
} = {}) {
  const seen = new Map();
  const pushName = (raw) => {
    const clean = stripEmojis(String(raw ?? '')).trim();
    if (!clean) return;
    const key = normalizeTextForMatch(clean);
    if (!key || key === 'booker' || key === 'usuario' || key === 'equipe evora') {
      return;
    }
    if (!seen.has(key)) {
      seen.set(key, toBrazilianTitleCase(clean) || clean);
    }
  };

  if (currentUser?.displayName) pushName(currentUser.displayName);
  if (Array.isArray(talents)) {
    talents.forEach((t) => pushName(resolveTalentBooker(t)));
  }
  const allContacts = [
    ...(Array.isArray(contactsData?.clientes) ? contactsData.clientes : []),
    ...(Array.isArray(contactsData?.fornecedores) ? contactsData.fornecedores : []),
    ...(Array.isArray(contactsData?.outros) ? contactsData.outros : []),
  ];
  allContacts.forEach((c) => pushName(c?.booker));
  if (Array.isArray(projects)) {
    projects.forEach((p) => {
      pushName(p?.responsibleBooker);
      pushName(p?.createdBy);
    });
  }
  if (Array.isArray(calendarEvents)) {
    calendarEvents.forEach((e) => {
      pushName(e?.bookerName);
      pushName(e?.createdBy);
    });
  }
  if (Array.isArray(packages)) {
    packages.forEach((pkg) => {
      pushName(pkg?.sentBy);
      pushName(pkg?.createdBy);
    });
  }

  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

function matchesBookerFilters(
  bookerName,
  uidValue,
  { bookerFilter, responsibleBookerFilter, currentUser }
) {
  if (bookerFilter === 'Você') {
    if (!matchesCurrentUser(bookerName, currentUser, uidValue)) {
      return false;
    }
  }
  if (
    responsibleBookerFilter &&
    responsibleBookerFilter !== 'Qualquer' &&
    responsibleBookerFilter !== 'Todos'
  ) {
    const normTarget = normalizeTextForMatch(responsibleBookerFilter);
    const normVal = normalizeTextForMatch(bookerName);
    if (!normVal || (!normVal.includes(normTarget) && !normTarget.includes(normVal))) {
      return false;
    }
  }
  return true;
}

export function computeRankingStats({
  dimension = 'talentos',
  talents = [],
  contactsData = {},
  projects = [],
  packages = [],
  calendarEvents = [],
  filters = {},
  currentUser = null,
} = {}) {
  const safeTalents = Array.isArray(talents)
    ? talents.filter((t) => t && t.isDeleted !== true)
    : [];
  const safeProjects = Array.isArray(projects) ? projects : [];
  const safePackages = Array.isArray(packages)
    ? packages.filter((p) => p && p.isDeleted !== true)
    : [];
  const safeEvents = Array.isArray(calendarEvents) ? calendarEvents : [];

  const talentsById = new Map();
  const talentsByName = new Map();
  safeTalents.forEach((t) => {
    if (t?.id) talentsById.set(String(t.id), t);
    const norm = normalizeTextForMatch(resolveTalentDisplayName(t));
    if (norm && !talentsByName.has(norm)) talentsByName.set(norm, t);
  });

  const clientsIndex = new Map();
  const clientContacts = Array.isArray(contactsData?.clientes)
    ? contactsData.clientes
    : [];
  clientContacts.forEach((c) => {
    const key = normalizeTextForMatch(c?.name);
    if (key && !clientsIndex.has(key)) clientsIndex.set(key, c);
  });

  const fromMs = parseFlexibleDate(filters.dateFrom, { endOfDay: false });
  const toMs = parseFlexibleDate(filters.dateTo, { endOfDay: true });
  const targetCurrency = normalizeCurrencyCode(filters.currency);
  const onlyClosed = filters.jobType !== 'Todos os trabalhos';
  const analyzeByClosing = Boolean(filters.analyzeByClosingDate);
  const includeExtraCommission = Boolean(filters.includeExtraCommission);
  const genderFilter = normalizeGenderFilter(filters.gender);
  const bookerFilter = filters.booker || 'Todos';
  const responsibleBookerFilter = filters.responsibleBooker || 'Qualquer';
  const limitNum = Math.max(1, Number.parseInt(filters.classificationLimit || '10', 10) || 10);

  const buckets = new Map();
  let hasFinancialRecords = false;

  const ensureBucket = (key, initial) => {
    if (!buckets.has(key)) {
      buckets.set(key, {
        key,
        name: initial.name,
        subtitle: initial.subtitle || '',
        revenue: 0,
        jobsCount: 0,
        packagesCount: 0,
      });
    }
    return buckets.get(key);
  };

  // 1. Calendar Events (jobs, options, shoots, international contracts, or budgeted events)
  safeEvents.forEach((ev) => {
    if (!ev) return;
    const rawAmount = parseMonetaryAmount(ev.budgetAmount);
    const isWorkCategory = WORK_CATEGORY_KEYS.has(ev.categoryKey);
    if (!isWorkCategory && rawAmount <= 0) return;

    if (onlyClosed && !ev.closed && !CLOSED_WORK_CATEGORY_KEYS.has(ev.categoryKey)) {
      return;
    }

    const evCurrency = normalizeCurrencyCode(ev.budgetCurrency || 'BRL');
    if (rawAmount > 0 && evCurrency !== targetCurrency) return;

    const dateMs = analyzeByClosing
      ? parseFlexibleDate(ev.endDateIso || ev.endDateKey || ev.updatedAt || ev.dateIso || ev.dateKey)
      : parseFlexibleDate(ev.dateIso || ev.dateKey || ev.createdAt);

    if (!isTimestampInRange(dateMs, fromMs, toMs)) return;

    const evBooker = ev.bookerName || ev.createdBy || '';
    if (
      !matchesBookerFilters(evBooker, ev.createdByUid, {
        bookerFilter,
        responsibleBookerFilter,
        currentUser,
      })
    ) {
      return;
    }

    let amount = rawAmount;
    if (
      amount > 0 &&
      includeExtraCommission &&
      (dimension === 'clientes' || dimension === 'departamentos')
    ) {
      const extraPct = Number.parseFloat(String(ev.budgetExtraPercent || 0)) || 0;
      if (extraPct > 0) {
        amount += amount * (extraPct / 100);
      }
    }
    if (amount > 0) hasFinancialRecords = true;

    const matchedTalent =
      (ev.talentId && talentsById.get(String(ev.talentId))) ||
      (ev.talentName && talentsByName.get(normalizeTextForMatch(ev.talentName))) ||
      null;

    if (dimension === 'talentos') {
      if (genderFilter !== 'Todos') {
        const tGender = resolveTalentGender(matchedTalent);
        if (tGender !== genderFilter) return;
      }
      const displayName = matchedTalent
        ? resolveTalentDisplayName(matchedTalent)
        : toBrazilianTitleCase(ev.talentName || 'Talento não identificado');
      const key = matchedTalent?.id
        ? `talent_${matchedTalent.id}`
        : `talent_name_${normalizeTextForMatch(displayName)}`;
      const bucket = ensureBucket(key, {
        name: displayName,
        subtitle: matchedTalent?.code || ev.type || '',
      });
      bucket.revenue += amount;
      bucket.jobsCount += 1;
    } else if (dimension === 'clientes') {
      const clientLabel = stripEmojis(String(ev.client || '')).trim();
      if (!clientLabel) return;
      const key = `client_${normalizeTextForMatch(clientLabel)}`;
      const contactMeta = clientsIndex.get(normalizeTextForMatch(clientLabel));
      const bucket = ensureBucket(key, {
        name: toBrazilianTitleCase(clientLabel) || clientLabel,
        subtitle: contactMeta?.category || contactMeta?.location || '',
      });
      bucket.revenue += amount;
      bucket.jobsCount += 1;
    } else {
      const deptLabel =
        stripEmojis(String(ev.division || '')).trim() ||
        (matchedTalent ? resolveTalentDepartment(matchedTalent) : 'Geral');
      const key = `dept_${normalizeTextForMatch(deptLabel)}`;
      const bucket = ensureBucket(key, {
        name: toBrazilianTitleCase(deptLabel) || deptLabel,
        subtitle: 'Departamento',
      });
      bucket.revenue += amount;
      bucket.jobsCount += 1;
    }
  });

  // 2. Projects
  safeProjects.forEach((proj) => {
    if (!proj) return;
    if (proj.status === 'CANCELADO') return;
    if (onlyClosed && proj.status !== 'CONFIRMADO' && proj.status !== 'CONCLUIDO') {
      return;
    }

    const dateMs = analyzeByClosing
      ? parseFlexibleDate(proj.endDate || proj.updatedAt || proj.startDate || proj.createdAt)
      : parseFlexibleDate(proj.startDate || proj.createdAt || proj.updatedAt);

    if (!isTimestampInRange(dateMs, fromMs, toMs)) return;

    const projBooker = proj.responsibleBooker || proj.createdBy || '';
    if (
      !matchesBookerFilters(projBooker, '', {
        bookerFilter,
        responsibleBookerFilter,
        currentUser,
      })
    ) {
      return;
    }

    const rawAmount = parseMonetaryAmount(
      proj.budget ?? proj.value ?? proj.amount ?? proj.totalValue ?? 0
    );
    const projCurrency = normalizeCurrencyCode(proj.currency || 'BRL');
    let amount = rawAmount > 0 && projCurrency === targetCurrency ? rawAmount : 0;
    if (
      amount > 0 &&
      includeExtraCommission &&
      (dimension === 'clientes' || dimension === 'departamentos')
    ) {
      const extraPct = Number.parseFloat(String(proj.extraCommissionPercent || 0)) || 0;
      if (extraPct > 0) amount += amount * (extraPct / 100);
    }
    if (amount > 0) hasFinancialRecords = true;

    const linkedIds = Array.isArray(proj.linkedTalentIds)
      ? proj.linkedTalentIds
      : [];

    if (dimension === 'talentos') {
      if (linkedIds.length === 0) return;
      const share = amount > 0 ? amount / linkedIds.length : 0;
      linkedIds.forEach((tId) => {
        const t = talentsById.get(String(tId));
        if (!t) return;
        if (genderFilter !== 'Todos' && resolveTalentGender(t) !== genderFilter) {
          return;
        }
        const bucket = ensureBucket(`talent_${t.id}`, {
          name: resolveTalentDisplayName(t),
          subtitle: t.code || '',
        });
        bucket.revenue += share;
        bucket.jobsCount += 1;
      });
    } else if (dimension === 'clientes') {
      const clientLabel = stripEmojis(String(proj.clientName || '')).trim();
      if (!clientLabel) return;
      const key = `client_${normalizeTextForMatch(clientLabel)}`;
      const contactMeta = clientsIndex.get(normalizeTextForMatch(clientLabel));
      const bucket = ensureBucket(key, {
        name: toBrazilianTitleCase(clientLabel) || clientLabel,
        subtitle: contactMeta?.category || contactMeta?.location || '',
      });
      bucket.revenue += amount;
      bucket.jobsCount += 1;
    } else {
      const firstTalent = linkedIds[0] ? talentsById.get(String(linkedIds[0])) : null;
      const deptLabel =
        stripEmojis(String(proj.department || proj.division || '')).trim() ||
        (firstTalent ? resolveTalentDepartment(firstTalent) : 'Projetos');
      const key = `dept_${normalizeTextForMatch(deptLabel)}`;
      const bucket = ensureBucket(key, {
        name: toBrazilianTitleCase(deptLabel) || deptLabel,
        subtitle: 'Departamento',
      });
      bucket.revenue += amount;
      bucket.jobsCount += 1;
    }
  });

  // 3. Packages volume attribution (especially for Clientes / Departamentos activity context)
  if (dimension === 'clientes' || dimension === 'departamentos') {
    safePackages.forEach((pkg) => {
      if (!pkg) return;
      const pkgDateMs = parseFlexibleDate(pkg.sentAt || pkg.createdAt || pkg.updatedAt);
      if (!isTimestampInRange(pkgDateMs, fromMs, toMs)) return;

      const pkgBooker = pkg.sentBy || pkg.createdBy || '';
      if (
        !matchesBookerFilters(pkgBooker, pkg.createdByUid, {
          bookerFilter,
          responsibleBookerFilter,
          currentUser,
        })
      ) {
        return;
      }

      if (dimension === 'clientes') {
        const clientLabel = stripEmojis(String(pkg.clientName || '')).trim();
        if (!clientLabel) return;
        const key = `client_${normalizeTextForMatch(clientLabel)}`;
        const contactMeta = clientsIndex.get(normalizeTextForMatch(clientLabel));
        const bucket = ensureBucket(key, {
          name: toBrazilianTitleCase(clientLabel) || clientLabel,
          subtitle: contactMeta?.category || contactMeta?.location || '',
        });
        bucket.packagesCount += 1;
      } else {
        const pkgTalents = Array.isArray(pkg.talents) ? pkg.talents : [];
        const deptSet = new Set();
        pkgTalents.forEach((snap) => {
          const live = snap?.talentId ? talentsById.get(String(snap.talentId)) : null;
          deptSet.add(live ? resolveTalentDepartment(live) : 'Geral');
        });
        if (deptSet.size === 0) deptSet.add('Geral');
        deptSet.forEach((deptLabel) => {
          const key = `dept_${normalizeTextForMatch(deptLabel)}`;
          const bucket = ensureBucket(key, {
            name: toBrazilianTitleCase(deptLabel) || deptLabel,
            subtitle: 'Departamento',
          });
          bucket.packagesCount += 1;
        });
      }
    });
  }

  // 4. Optional active talents without jobs
  if (dimension === 'talentos' && filters.showActiveTalentsWithoutJobs) {
    safeTalents.forEach((t) => {
      if (String(t?.status || '').trim().toLowerCase() !== 'ativo') return;
      if (genderFilter !== 'Todos' && resolveTalentGender(t) !== genderFilter) {
        return;
      }
      const tBooker = resolveTalentBooker(t);
      if (
        bookerFilter === 'Você' &&
        !matchesCurrentUser(tBooker, currentUser, t.createdByUid || '')
      ) {
        return;
      }
      if (
        responsibleBookerFilter !== 'Qualquer' &&
        responsibleBookerFilter !== 'Todos'
      ) {
        const normTarget = normalizeTextForMatch(responsibleBookerFilter);
        const normVal = normalizeTextForMatch(tBooker);
        if (!normVal || (!normVal.includes(normTarget) && !normTarget.includes(normVal))) {
          return;
        }
      }
      ensureBucket(`talent_${t.id}`, {
        name: resolveTalentDisplayName(t),
        subtitle: t.code || '',
      });
    });
  }

  const sortedAll = Array.from(buckets.values()).sort((a, b) => {
    if (b.revenue !== a.revenue) return b.revenue - a.revenue;
    if (b.jobsCount !== a.jobsCount) return b.jobsCount - a.jobsCount;
    if (b.packagesCount !== a.packagesCount) return b.packagesCount - a.packagesCount;
    return a.name.localeCompare(b.name, 'pt-BR');
  });

  const rows =
    dimension === 'departamentos' ? sortedAll : sortedAll.slice(0, limitNum);

  const totalRevenue = rows.reduce((acc, r) => acc + (r.revenue || 0), 0);
  const totalJobs = rows.reduce((acc, r) => acc + (r.jobsCount || 0), 0);

  return {
    rows,
    totalRevenue,
    totalJobs,
    hasFinancialRecords,
    totalUnfilteredRows: sortedAll.length,
  };
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getExportDateSlug() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function exportRankingToCsv({
  rows = [],
  dimension = 'talentos',
  dimensionLabel = 'Talento',
  currencyCode = 'BRL',
} = {}) {
  if (!Array.isArray(rows) || rows.length === 0) return false;
  const escapeCell = (val) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const header = [
    'Posição',
    dimensionLabel,
    'Trabalhos',
    'Pacotes',
    `Faturamento (${currencyCode})`,
  ]
    .map(escapeCell)
    .join(';');

  const lines = rows.map((row, idx) =>
    [
      idx + 1,
      row.name || '',
      row.jobsCount || 0,
      row.packagesCount || 0,
      formatCurrencyValue(row.revenue || 0, currencyCode),
    ]
      .map(escapeCell)
      .join(';')
  );

  const csvContent = `\uFEFF${[header, ...lines].join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(
    blob,
    `estatisticas-ranking-${dimension}-${getExportDateSlug()}.csv`
  );
  return true;
}

export function exportRankingToJson({
  rows = [],
  dimension = 'talentos',
  dimensionLabel = 'Talento',
  currencyCode = 'BRL',
  dateFrom = '',
  dateTo = '',
  totalRevenue = 0,
  totalJobs = 0,
} = {}) {
  if (!Array.isArray(rows) || rows.length === 0) return false;
  const payload = {
    exportedAt: new Date().toISOString(),
    dimension,
    dimensionLabel,
    currency: currencyCode,
    period: { from: dateFrom, to: dateTo },
    summary: {
      totalRevenue,
      totalJobs,
      count: rows.length,
    },
    rows: rows.map((row, idx) => ({
      rank: idx + 1,
      name: row.name,
      subtitle: row.subtitle || '',
      jobsCount: row.jobsCount || 0,
      packagesCount: row.packagesCount || 0,
      revenue: Number((row.revenue || 0).toFixed(2)),
    })),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  triggerBlobDownload(
    blob,
    `estatisticas-ranking-${dimension}-${getExportDateSlug()}.json`
  );
  return true;
}

export function computeActivitiesStats({
  activityLogs = [],
  calendarEvents = [],
  packages = [],
  projects = [],
  talents = [],
  filters = {},
} = {}) {
  const safeLogs = Array.isArray(activityLogs) ? activityLogs : [];
  const safeEvents = Array.isArray(calendarEvents) ? calendarEvents : [];
  const safePackages = Array.isArray(packages)
    ? packages.filter((p) => p && p.isDeleted !== true)
    : [];
  const safeProjects = Array.isArray(projects) ? projects : [];
  const safeTalents = Array.isArray(talents)
    ? talents.filter((t) => t && t.isDeleted !== true)
    : [];

  const talentsById = new Map();
  safeTalents.forEach((t) => {
    if (t?.id) talentsById.set(String(t.id), t);
  });

  const unified = [];

  safeEvents.forEach((ev) => {
    if (!ev) return;
    const ms = parseFlexibleDate(ev.dateIso || ev.dateKey || ev.createdAt) || 0;
    const matchedTalent = ev.talentId ? talentsById.get(String(ev.talentId)) : null;
    const talentName = matchedTalent
      ? resolveTalentDisplayName(matchedTalent)
      : toBrazilianTitleCase(ev.talentName || '') || 'Elenco';
    const department =
      stripEmojis(String(ev.division || '')).trim() ||
      (matchedTalent ? resolveTalentDepartment(matchedTalent) : 'Geral');
    unified.push({
      id: `cal_${ev.id}`,
      timestampMs: ms,
      dateLabel: ev.dateKey || (ms ? new Date(ms).toLocaleDateString('pt-BR') : '—'),
      sourceType: 'calendar',
      actionKey: ev.categoryKey || 'compromisso',
      categoryLabel: ev.type || 'Agenda',
      talentName,
      bookerName: ev.bookerName || ev.createdBy || 'Booker',
      department,
      details: ev.client
        ? `${ev.title || ev.type} • Cliente: ${ev.client}`
        : ev.title || ev.notes || ev.type || 'Evento de agenda',
    });
  });

  safeLogs.forEach((log) => {
    if (!log) return;
    const ms = getActivityTimestampMs(log);
    const meta = getActivityActionMeta(log.action);
    const matchedTalent = log.talentId ? talentsById.get(String(log.talentId)) : null;
    const department = matchedTalent
      ? resolveTalentDepartment(matchedTalent)
      : 'Geral';
    unified.push({
      id: `log_${log.id}`,
      timestampMs: ms,
      dateLabel: ms ? new Date(ms).toLocaleDateString('pt-BR') : '—',
      sourceType: 'audit',
      actionKey: log.action || 'updated',
      categoryLabel: meta.label,
      talentName: toBrazilianTitleCase(log.talentName || 'Talento'),
      bookerName: log.actorName || 'Usuário',
      department,
      details: log.details || meta.label,
    });
  });

  safeProjects.forEach((proj) => {
    if (!proj) return;
    const ms =
      parseFlexibleDate(proj.startDate || proj.updatedAt || proj.createdAt) || 0;
    const firstTalent = proj.linkedTalentIds?.[0]
      ? talentsById.get(String(proj.linkedTalentIds[0]))
      : null;
    unified.push({
      id: `proj_${proj.id}`,
      timestampMs: ms,
      dateLabel: ms ? new Date(ms).toLocaleDateString('pt-BR') : '—',
      sourceType: 'project',
      actionKey: 'created',
      categoryLabel: 'Projeto',
      talentName: firstTalent
        ? resolveTalentDisplayName(firstTalent)
        : proj.clientName || proj.name || 'Projeto',
      bookerName: proj.responsibleBooker || proj.createdBy || 'Booker',
      department: firstTalent ? resolveTalentDepartment(firstTalent) : 'Projetos',
      details: `${proj.name}${proj.clientName ? ` • ${proj.clientName}` : ''}`,
    });
  });

  if (filters.showSentPackages) {
    safePackages.forEach((pkg) => {
      if (!pkg) return;
      const ms = parseFlexibleDate(pkg.sentAt || pkg.createdAt || pkg.updatedAt) || 0;
      const pkgTalents = Array.isArray(pkg.talents) ? pkg.talents : [];
      const talentNames = pkgTalents
        .map((t) => toBrazilianTitleCase(t?.nomeArtistico || ''))
        .filter(Boolean);
      const firstLive = pkgTalents[0]?.talentId
        ? talentsById.get(String(pkgTalents[0].talentId))
        : null;
      unified.push({
        id: `pkg_${pkg.token || pkg.id}`,
        timestampMs: ms,
        dateLabel: ms ? new Date(ms).toLocaleDateString('pt-BR') : '—',
        sourceType: 'package',
        actionKey: 'package_created',
        categoryLabel: 'Pacote enviado',
        talentName: talentNames.join(', ') || pkg.clientName || 'Pacote',
        bookerName: pkg.sentBy || pkg.createdBy || 'Booker',
        department: firstLive ? resolveTalentDepartment(firstLive) : 'Pacotes',
        details: `${pkg.title || 'Pacote'} (${formatPackageTypesLabel(pkg)}) • ${
          pkg.clientName || 'Cliente'
        }`,
      });
    });
  }

  const fromMs = parseFlexibleDate(filters.dateFrom, { endOfDay: false });
  const toMs = parseFlexibleDate(filters.dateTo, { endOfDay: true });
  const queryNorm = normalizeTextForMatch(filters.talentQuery);
  const filterBy = filters.filterBy || 'Talento';

  const items = unified
    .filter((item) => {
      if ((fromMs !== null || toMs !== null) && !isTimestampInRange(item.timestampMs, fromMs, toMs)) {
        return false;
      }
      if (!queryNorm) return true;
      if (filterBy === 'Booker') {
        return normalizeTextForMatch(item.bookerName).includes(queryNorm);
      }
      if (filterBy === 'Departamento') {
        return normalizeTextForMatch(item.department).includes(queryNorm);
      }
      return (
        normalizeTextForMatch(item.talentName).includes(queryNorm) ||
        normalizeTextForMatch(item.details).includes(queryNorm)
      );
    })
    .sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));

  const categoryCounts = new Map();
  const monthCounts = new Map();
  let calendarCount = 0;
  let packagesCount = 0;
  let auditCount = 0;

  items.forEach((item) => {
    if (item.sourceType === 'calendar') calendarCount += 1;
    else if (item.sourceType === 'package') packagesCount += 1;
    else if (item.sourceType === 'audit') auditCount += 1;

    const cat = item.categoryLabel || 'Outro';
    categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);

    if (item.timestampMs > 0) {
      const d = new Date(item.timestampMs);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      const prev = monthCounts.get(key) || { key, label, count: 0 };
      prev.count += 1;
      monthCounts.set(key, prev);
    }
  });

  const maxCatCount = Math.max(1, ...Array.from(categoryCounts.values()));
  const byCategory = Array.from(categoryCounts.entries())
    .map(([label, count]) => ({
      label,
      count,
      percent: Math.round((count / Math.max(1, items.length)) * 100),
      barPercent: Math.round((count / maxCatCount) * 100),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const byMonth = Array.from(monthCounts.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(-8);

  return {
    items,
    summary: {
      total: items.length,
      calendarCount,
      packagesCount,
      auditCount,
    },
    byCategory,
    byMonth,
  };
}

export function computePackagesStats({
  packages = [],
  filters = {},
  currentUser = null,
} = {}) {
  const safePackages = Array.isArray(packages)
    ? packages.filter((p) => p && p.isDeleted !== true)
    : [];

  const fromMs = parseFlexibleDate(filters.dateFrom, { endOfDay: false });
  const toMs = parseFlexibleDate(filters.dateTo, { endOfDay: true });
  const clientNorm = normalizeTextForMatch(filters.clientQuery);
  const talentNorm = normalizeTextForMatch(filters.talentQuery);
  const sentByYou = filters.sentByYou || 'Todos';
  const byFilter = filters.byFilter || 'Usuário';

  const filteredPackages = safePackages.filter((pkg) => {
    const ms = parseFlexibleDate(pkg.sentAt || pkg.createdAt || pkg.updatedAt);
    if ((fromMs !== null || toMs !== null) && !isTimestampInRange(ms, fromMs, toMs)) {
      return false;
    }

    if (sentByYou === 'Você') {
      const actor = pkg.sentBy || pkg.createdBy || '';
      const uid = pkg.sentByUid || pkg.createdByUid || '';
      if (!matchesCurrentUser(actor, currentUser, uid)) return false;
    }

    if (clientNorm) {
      const cName = normalizeTextForMatch(pkg.clientName);
      const pTitle = normalizeTextForMatch(pkg.title);
      if (!cName.includes(clientNorm) && !pTitle.includes(clientNorm)) return false;
    }

    if (talentNorm) {
      const pkgTalents = Array.isArray(pkg.talents) ? pkg.talents : [];
      const hasTalent = pkgTalents.some((t) =>
        normalizeTextForMatch(t?.nomeArtistico).includes(talentNorm)
      );
      if (!hasTalent) return false;
    }

    return true;
  });

  const groupsMap = new Map();

  const pushToGroup = (groupKey, label, pkg, selectedCount) => {
    if (!groupsMap.has(groupKey)) {
      groupsMap.set(groupKey, {
        key: groupKey,
        label,
        totalPackages: 0,
        sentPackages: 0,
        openedOrResponded: 0,
        selectedTalentsCount: 0,
      });
    }
    const g = groupsMap.get(groupKey);
    const dispatchStatus = resolvePackageDispatchStatus(pkg);
    const isSent = dispatchStatus !== 'link_gerado' || Boolean(pkg.sentAt);
    const isResponded =
      pkg.status === 'client_responded' ||
      pkg.status === 'reviewed' ||
      Boolean(pkg.clientSelection);

    g.totalPackages += 1;
    if (isSent) g.sentPackages += 1;
    if (isResponded) g.openedOrResponded += 1;
    g.selectedTalentsCount += selectedCount;
  };

  let totalSent = 0;
  let totalResponded = 0;

  filteredPackages.forEach((pkg) => {
    const dispatchStatus = resolvePackageDispatchStatus(pkg);
    const isSent = dispatchStatus !== 'link_gerado' || Boolean(pkg.sentAt);
    const isResponded =
      pkg.status === 'client_responded' ||
      pkg.status === 'reviewed' ||
      Boolean(pkg.clientSelection);
    if (isSent) totalSent += 1;
    if (isResponded) totalResponded += 1;

    const selectedIds = Array.isArray(pkg.clientSelection?.selectedTalentIds)
      ? pkg.clientSelection.selectedTalentIds
      : [];

    if (byFilter === 'Cliente') {
      const clientLabel =
        toBrazilianTitleCase(stripEmojis(String(pkg.clientName || '')).trim()) ||
        'Cliente não informado';
      pushToGroup(
        `client_${normalizeTextForMatch(clientLabel)}`,
        clientLabel,
        pkg,
        selectedIds.length
      );
    } else if (byFilter === 'Talento') {
      const pkgTalents = Array.isArray(pkg.talents) ? pkg.talents : [];
      const selectedSet = new Set(selectedIds.map(String));
      pkgTalents.forEach((t) => {
        const tName =
          toBrazilianTitleCase(stripEmojis(String(t?.nomeArtistico || '')).trim()) ||
          'Talento';
        if (talentNorm && !normalizeTextForMatch(tName).includes(talentNorm)) {
          return;
        }
        const tId = String(t?.talentId || '');
        const wasSelected = tId && selectedSet.has(tId) ? 1 : 0;
        pushToGroup(
          `talent_${tId || normalizeTextForMatch(tName)}`,
          tName,
          pkg,
          wasSelected
        );
      });
    } else {
      const userLabel =
        toBrazilianTitleCase(
          stripEmojis(String(pkg.sentBy || pkg.createdBy || '')).trim()
        ) || 'Booker';
      pushToGroup(
        `user_${normalizeTextForMatch(userLabel)}`,
        userLabel,
        pkg,
        selectedIds.length
      );
    }
  });

  const rows = Array.from(groupsMap.values())
    .map((g) => ({
      ...g,
      conversionRate:
        g.totalPackages > 0
          ? Math.round((g.openedOrResponded / g.totalPackages) * 100)
          : 0,
    }))
    .sort((a, b) => {
      if (b.totalPackages !== a.totalPackages) return b.totalPackages - a.totalPackages;
      if (b.openedOrResponded !== a.openedOrResponded) {
        return b.openedOrResponded - a.openedOrResponded;
      }
      return a.label.localeCompare(b.label, 'pt-BR');
    });

  const totalPackages = filteredPackages.length;
  const overallConversionRate =
    totalPackages > 0 ? Math.round((totalResponded / totalPackages) * 100) : 0;

  return {
    rows,
    summary: {
      totalPackages,
      totalSent,
      totalResponded,
      overallConversionRate,
    },
  };
}
