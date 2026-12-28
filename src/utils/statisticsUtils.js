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

export function normalizeTextForMatch(value) {
  return stripEmojis(String(value ?? ''))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const TECHNICAL_AUDIT_ACTIONS = new Set([
  'media_trashed',
  'media_restored',
  'media_deleted_permanently',
  'media_expired',
  'media_updated',
  'package_trashed',
  'package_restored',
  'package_purged',
  'package_expired',
  'deleted',
  'talent_deleted',
  'talent_purged',
  'restored',
  'talent_restored',
  'updated',
  'talent_updated',
  'invite_revoked',
]);

export function isTechnicalAuditAction(action) {
  const norm = normalizeTextForMatch(action);
  if (!norm) return false;
  if (TECHNICAL_AUDIT_ACTIONS.has(norm)) return true;
  if (norm.startsWith('media_')) return true;
  return (
    norm.endsWith('_trashed') ||
    norm.endsWith('_purged') ||
    norm.endsWith('_expired') ||
    norm.endsWith('_restored')
  );
}

export function resolveActiveAgencyContext({
  user = null,
  userProfile = null,
  workspaceName = '',
} = {}) {
  const agencyId = stripEmojis(
    String(
      userProfile?.agencyId ||
        user?.agencyId ||
        userProfile?.workspaceId ||
        user?.workspaceId ||
        ''
    )
  ).trim();

  const agencyName =
    stripEmojis(
      String(
        workspaceName ||
          userProfile?.agencyName ||
          user?.agencyName ||
          userProfile?.agencyUnit ||
          user?.agencyUnit ||
          'Évora Models'
      )
    ).trim() || 'Évora Models';

  const aliases = new Set();
  const addAlias = (raw) => {
    const norm = normalizeTextForMatch(raw);
    if (norm) aliases.add(norm);
  };

  addAlias(agencyName);
  addAlias(userProfile?.agencyUnit);
  addAlias(user?.agencyUnit);

  const normAgency = normalizeTextForMatch(agencyName);
  const words = normAgency.split(/\s+/).filter(Boolean);
  if (words.length > 1 && words[0].length >= 4) {
    aliases.add(words[0]);
  }
  if (normAgency.includes('evora')) {
    aliases.add('evora models');
    aliases.add('evora');
    aliases.add('equipe evora');
  }

  return {
    agencyId,
    agencyName,
    aliases,
  };
}

export function matchesAgencyScope(record, agencyContext) {
  if (!record || typeof record !== 'object') return false;
  if (!agencyContext || typeof agencyContext !== 'object') return true;

  const targetAgencyId = String(agencyContext.agencyId || '').trim();
  const recordAgencyId = String(
    record.agencyId || record.workspaceId || ''
  ).trim();

  if (targetAgencyId && recordAgencyId) {
    return recordAgencyId === targetAgencyId;
  }

  const rawUnit = stripEmojis(
    String(record.agencyUnit || record.unit || '')
  ).trim();
  const normUnit = normalizeTextForMatch(rawUnit);

  if (normUnit && normUnit !== '0' && normUnit !== 'sem unidade') {
    const aliases = agencyContext.aliases;
    if (aliases instanceof Set && aliases.size > 0) {
      for (const alias of aliases) {
        if (normUnit === alias || normUnit.includes(alias) || alias.includes(normUnit)) {
          return true;
        }
      }
      return false;
    }
  }

  return true;
}

export function isAgencyOwnName(rawName, agencyContext) {
  const norm = normalizeTextForMatch(rawName);
  if (!norm) return false;
  const aliases = agencyContext?.aliases;
  if (!(aliases instanceof Set) || aliases.size === 0) return false;
  return aliases.has(norm);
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
  if (
    norm === 'feminino' ||
    norm === 'f' ||
    norm === 'female' ||
    norm === 'mulher' ||
    norm === 'woman'
  ) {
    return 'Feminino';
  }
  if (
    norm === 'masculino' ||
    norm === 'm' ||
    norm === 'male' ||
    norm === 'homem' ||
    norm === 'man'
  ) {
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

function resolveTalentDepartmentsList(talent) {
  if (!talent || typeof talent !== 'object') return ['Geral'];
  const rawList = [];
  const pushVal = (v) => {
    const clean = stripEmojis(String(v ?? '')).trim();
    if (clean) rawList.push(toBrazilianTitleCase(clean) || clean);
  };

  if (talent.division) pushVal(talent.division);
  if (talent.department) pushVal(talent.department);
  if (talent.category) pushVal(talent.category);
  if (Array.isArray(talent.categories)) {
    talent.categories.forEach((c) => pushVal(c));
  }
  if (typeof talent.overview?.info?.categorias === 'string') {
    talent.overview.info.categorias
      .split(/[,;/|]+/)
      .forEach((c) => pushVal(c));
  } else if (Array.isArray(talent.overview?.info?.categorias)) {
    talent.overview.info.categorias.forEach((c) => pushVal(c));
  }

  const deduped = [];
  const seen = new Set();
  rawList.forEach((item) => {
    const key = normalizeTextForMatch(item);
    if (key && !seen.has(key)) {
      seen.add(key);
      deduped.push(item);
    }
  });
  return deduped.length > 0 ? deduped : ['Geral'];
}

function resolveTalentDepartment(talent) {
  return resolveTalentDepartmentsList(talent)[0] || 'Geral';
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
  accountingEntries = [],
  filters = {},
  currentUser = null,
  agencyContext = null,
} = {}) {
  const resolvedAgency =
    agencyContext || resolveActiveAgencyContext({ user: currentUser });

  const dedupeById = (list) => {
    const seen = new Set();
    const out = [];
    (Array.isArray(list) ? list : []).forEach((item) => {
      if (!item) return;
      const docId = item.id ? String(item.id).trim() : '';
      if (docId) {
        if (seen.has(docId)) return;
        seen.add(docId);
      }
      out.push(item);
    });
    return out;
  };

  const safeTalents = Array.isArray(talents)
    ? talents.filter(
        (t) => t && t.isDeleted !== true && matchesAgencyScope(t, resolvedAgency)
      )
    : [];
  const safeProjects = dedupeById(
    Array.isArray(projects)
      ? projects.filter((p) => matchesAgencyScope(p, resolvedAgency))
      : []
  );
  const safePackages = Array.isArray(packages)
    ? packages.filter(
        (p) => p && p.isDeleted !== true && matchesAgencyScope(p, resolvedAgency)
      )
    : [];
  const safeEvents = dedupeById(
    Array.isArray(calendarEvents)
      ? calendarEvents.filter((e) => matchesAgencyScope(e, resolvedAgency))
      : []
  );
  const safeAccountingEntries = dedupeById(
    Array.isArray(accountingEntries)
      ? accountingEntries.filter(
          (e) =>
            e &&
            e.type === 'entrada' &&
            e.status !== 'Cancelado' &&
            !e.isBalanceAdjustment &&
            matchesAgencyScope(e, resolvedAgency)
        )
      : []
  );

  const talentsById = new Map();
  const talentsByName = new Map();
  safeTalents.forEach((t) => {
    if (t?.id) talentsById.set(String(t.id), t);
    const norm = normalizeTextForMatch(resolveTalentDisplayName(t));
    if (norm && !talentsByName.has(norm)) talentsByName.set(norm, t);
  });

  const clientsIndex = new Map();
  const clientsById = new Map();
  const clientContacts = Array.isArray(contactsData?.clientes)
    ? contactsData.clientes
    : [];
  clientContacts.forEach((c) => {
    if (!c) return;
    if (c.id) clientsById.set(String(c.id), c);
    const key = normalizeTextForMatch(c.name);
    if (key && !clientsIndex.has(key)) clientsIndex.set(key, c);
  });

  const shouldExcludeAgencyClient = (clientLabel, clientId = '') => {
    if (!isAgencyOwnName(clientLabel, resolvedAgency)) return false;
    const hasExplicitClientRecord =
      (clientId && clientsById.has(String(clientId))) ||
      clientsIndex.has(normalizeTextForMatch(clientLabel));
    return !hasExplicitClientRecord;
  };

  const fromMs = parseFlexibleDate(filters.dateFrom, { endOfDay: false });
  const toMs = parseFlexibleDate(filters.dateTo, { endOfDay: true });
  const targetCurrency = normalizeCurrencyCode(filters.currency);
  const onlyClosed = filters.jobType !== 'Todos os trabalhos';
  const analyzeByClosing = Boolean(filters.analyzeByClosingDate);
  const includeExtraCommission = Boolean(filters.includeExtraCommission);
  const genderFilter = normalizeGenderFilter(filters.gender);
  const bookerFilter =
    dimension === 'departamentos' ? 'Todos' : filters.booker || 'Todos';
  const responsibleBookerFilter =
    dimension === 'departamentos'
      ? 'Qualquer'
      : filters.responsibleBooker || 'Qualquer';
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
        _jobKeys: new Set(),
      });
    }
    return buckets.get(key);
  };

  const registerBucketJob = (bucket, jobKey) => {
    if (!bucket || !jobKey) return;
    if (!bucket._jobKeys.has(jobKey)) {
      bucket._jobKeys.add(jobKey);
      bucket.jobsCount = bucket._jobKeys.size;
    }
  };

  // Cross-index projects & accounting entries so projectId revenue is never double-counted
  // and sibling installments of the same project/job/invoice count as 1 distinct job.
  const projectsById = new Map();
  const projectsByNormName = new Map();
  safeProjects.forEach((proj) => {
    if (!proj || proj.status === 'CANCELADO') return;
    const pid = proj.id ? String(proj.id).trim() : '';
    if (pid) projectsById.set(pid, proj);
    const normName = normalizeTextForMatch(proj.name);
    if (normName && !projectsByNormName.has(normName)) {
      projectsByNormName.set(normName, proj);
    }
  });

  const resolveEntryProjectId = (entry) => {
    const explicitId = entry?.projectId ? String(entry.projectId).trim() : '';
    if (explicitId) return explicitId;
    const normProjName = normalizeTextForMatch(entry?.projectName);
    if (normProjName && projectsByNormName.has(normProjName)) {
      const matched = projectsByNormName.get(normProjName);
      if (matched?.id) return String(matched.id).trim();
    }
    return '';
  };

  const accountingProjectIds = new Set();
  safeAccountingEntries.forEach((entry) => {
    const entryCurrency = normalizeCurrencyCode(entry.currency || 'BRL');
    if (entryCurrency !== targetCurrency) return;
    const pid = resolveEntryProjectId(entry);
    if (pid) accountingProjectIds.add(pid);
  });

  const resolveAccountingJobKey = (entry, resolvedProjectId, entryIdx) => {
    if (resolvedProjectId) return `project:${resolvedProjectId}`;
    const eventId = String(entry?.calendarEventId || entry?.eventId || '').trim();
    if (eventId) return `event:${eventId}`;
    const groupId = String(
      entry?.jobId ||
        entry?.installmentGroupId ||
        entry?.parentEntryId ||
        entry?.repeatGroupId ||
        entry?.seriesId ||
        ''
    ).trim();
    if (groupId) return `group:${groupId}`;
    const normProjName = normalizeTextForMatch(entry?.projectName);
    if (normProjName) return `project_name:${normProjName}`;

    const clientScope = entry?.clientId
      ? String(entry.clientId).trim()
      : normalizeTextForMatch(entry?.clientName);
    const talentScope = entry?.talentId
      ? String(entry.talentId).trim()
      : normalizeTextForMatch(entry?.talentName);

    const rawInvoice = stripEmojis(String(entry?.invoiceNumber || '')).trim();
    if (rawInvoice) {
      const baseInvoice = normalizeTextForMatch(
        rawInvoice.replace(
          /(?:[\s\-_/]+|\(\s*)(?:parcela\s*|parc\.?\s*)?\d+\s*(?:\/|de|of)\s*\d+\)?$/i,
          ''
        )
      );
      return `invoice:${clientScope}:${talentScope}:${baseInvoice || normalizeTextForMatch(rawInvoice)}`;
    }

    const descRaw = stripEmojis(String(entry?.description || '')).trim();
    const subRaw = stripEmojis(String(entry?.subCategory || '')).trim();
    const notesRaw = stripEmojis(String(entry?.notes || '')).trim();
    const combinedText = `${descRaw} ${subRaw} ${notesRaw}`;
    const hasInstallmentSignal =
      Boolean(entry?.installment) ||
      Boolean(entry?.installmentNumber) ||
      Boolean(entry?.installmentIndex) ||
      Boolean(entry?.totalInstallments) ||
      (Boolean(entry?.repeat) && normalizeTextForMatch(entry.repeat) !== 'nunca') ||
      /\b(?:parcela|parc\.?|installment)\s*\d+/i.test(combinedText) ||
      /\b\d+[ªº]\s*(?:parcela|parc\.?)/i.test(combinedText) ||
      /(?:^|[\s(\-–—•|/])\d{1,2}\s*(?:\/|de)\s*\d{1,2}(?:$|[\s)\-–—•|])/i.test(
        combinedText
      );

    if (hasInstallmentSignal) {
      const strippedDesc = descRaw
        .replace(/\(?\s*(?:parcela|parc\.?|installment)\s*\d+(?:\s*(?:\/|de|of)\s*\d+)?\s*\)?/gi, '')
        .replace(/\b\d+[ªº]\s*(?:parcela|parc\.?)/gi, '')
        .replace(/(?:^|[\s(\-–—•|/])\d{1,2}\s*(?:\/|de)\s*\d{1,2}(?:$|[\s)\-–—•|])/gi, ' ')
        .trim();
      const baseDesc = normalizeTextForMatch(strippedDesc || entry?.category || '');
      if (baseDesc) {
        return `installment:${clientScope}:${talentScope}:${baseDesc}`;
      }
    }

    return `entry:${entry?.id || entryIdx}`;
  };

  // 1. Calendar Events (jobs, options, shoots, international contracts, or budgeted events)
  safeEvents.forEach((ev, evIdx) => {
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

    const evProjId = ev.projectId ? String(ev.projectId).trim() : '';
    const evJobKey = evProjId ? `project:${evProjId}` : `event:${ev.id || evIdx}`;

    // Avoid double-counting project/accounting revenue when an event is linked to a project
    let amount =
      evProjId && (accountingProjectIds.has(evProjId) || projectsById.has(evProjId))
        ? 0
        : rawAmount;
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
      registerBucketJob(bucket, evJobKey);
    } else if (dimension === 'clientes') {
      const clientLabel = stripEmojis(String(ev.client || '')).trim();
      if (!clientLabel) return;
      if (shouldExcludeAgencyClient(clientLabel, ev.clientId)) return;
      const key = `client_${normalizeTextForMatch(clientLabel)}`;
      const contactMeta =
        (ev.clientId && clientsById.get(String(ev.clientId))) ||
        clientsIndex.get(normalizeTextForMatch(clientLabel));
      const bucket = ensureBucket(key, {
        name: toBrazilianTitleCase(clientLabel) || clientLabel,
        subtitle: contactMeta?.category || contactMeta?.location || '',
      });
      bucket.revenue += amount;
      registerBucketJob(bucket, evJobKey);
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
      registerBucketJob(bucket, evJobKey);
    }
  });

  // 2. Projects (skip projects already represented in Contabilidade for targetCurrency)
  safeProjects.forEach((proj, projIdx) => {
    if (!proj) return;
    if (proj.status === 'CANCELADO') return;

    const projId = proj.id ? String(proj.id).trim() : '';
    if (projId && accountingProjectIds.has(projId)) {
      return;
    }

    if (onlyClosed && proj.status !== 'CONFIRMADO' && proj.status !== 'CONCLUIDO') {
      return;
    }

    const dateMs = analyzeByClosing
      ? parseFlexibleDate(proj.endDate || proj.updatedAt || proj.startDate || proj.createdAt)
      : parseFlexibleDate(proj.startDate || proj.createdAt || proj.updatedAt);

    if (!isTimestampInRange(dateMs, fromMs, toMs)) return;

    const projBooker = proj.responsibleBooker || proj.createdBy || '';
    if (
      !matchesBookerFilters(projBooker, proj.createdByUid || '', {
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

    const projJobKey = projId ? `project:${projId}` : `project_idx:${projIdx}`;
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
        registerBucketJob(bucket, projJobKey);
      });
    } else if (dimension === 'clientes') {
      const clientLabel = stripEmojis(String(proj.clientName || '')).trim();
      if (!clientLabel) return;
      if (shouldExcludeAgencyClient(clientLabel, proj.clientId)) return;
      const key = `client_${normalizeTextForMatch(clientLabel)}`;
      const contactMeta =
        (proj.clientId && clientsById.get(String(proj.clientId))) ||
        clientsIndex.get(normalizeTextForMatch(clientLabel));
      const bucket = ensureBucket(key, {
        name: toBrazilianTitleCase(clientLabel) || clientLabel,
        subtitle: contactMeta?.category || contactMeta?.location || '',
      });
      bucket.revenue += amount;
      registerBucketJob(bucket, projJobKey);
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
      registerBucketJob(bucket, projJobKey);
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
        if (shouldExcludeAgencyClient(clientLabel, pkg.clientId)) return;
        const key = `client_${normalizeTextForMatch(clientLabel)}`;
        const contactMeta =
          (pkg.clientId && clientsById.get(String(pkg.clientId))) ||
          clientsIndex.get(normalizeTextForMatch(clientLabel));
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

  // 3b. Accounting Entries (Entradas) synchronized from Contabilidade
  safeAccountingEntries.forEach((entry, entryIdx) => {
    const entryCurrency = normalizeCurrencyCode(entry.currency || 'BRL');
    if (entryCurrency !== targetCurrency) return;

    const isPaidOrPartial =
      entry.status === 'Pago' ||
      String(entry.status || '').startsWith('Parcial') ||
      parseMonetaryAmount(entry.amountSettled) > 0;

    if (onlyClosed && !isPaidOrPartial) return;

    const dateMs = analyzeByClosing
      ? parseFlexibleDate(entry.paymentDate || entry.dueDate || entry.referenceDate)
      : parseFlexibleDate(entry.referenceDate || entry.paymentDate);

    if (!isTimestampInRange(dateMs, fromMs, toMs)) return;

    if (
      !matchesBookerFilters(entry.createdBy || '', entry.createdByUid || '', {
        bookerFilter,
        responsibleBookerFilter,
        currentUser,
      })
    ) {
      return;
    }

    const amount = onlyClosed
      ? parseMonetaryAmount(entry.amountSettled) || parseMonetaryAmount(entry.amountBilled)
      : parseMonetaryAmount(entry.amountBilled);

    if (amount <= 0) return;
    hasFinancialRecords = true;

    const resolvedProjectId = resolveEntryProjectId(entry);
    const linkedProj = resolvedProjectId
      ? projectsById.get(resolvedProjectId) || null
      : null;
    const jobKey = resolveAccountingJobKey(entry, resolvedProjectId, entryIdx);

    if (dimension === 'talentos') {
      const t =
        (entry.talentId && talentsById.get(String(entry.talentId))) ||
        (entry.talentName &&
          talentsByName.get(normalizeTextForMatch(entry.talentName))) ||
        null;
      if (t || entry.talentName) {
        if (genderFilter !== 'Todos') {
          const resolvedGender = t
            ? resolveTalentGender(t)
            : normalizeGenderFilter(entry.gender || entry.talentGender || '');
          if (
            !resolvedGender ||
            resolvedGender === 'Todos' ||
            resolvedGender !== genderFilter
          ) {
            return;
          }
        }
        const key = t
          ? `talent_${t.id}`
          : `talent_name_${normalizeTextForMatch(entry.talentName)}`;
        const bucket = ensureBucket(key, {
          name: t
            ? resolveTalentDisplayName(t)
            : toBrazilianTitleCase(entry.talentName) || entry.talentName,
          subtitle: t?.code || '',
        });
        bucket.revenue += amount;
        registerBucketJob(bucket, jobKey);
      } else if (
        linkedProj &&
        Array.isArray(linkedProj.linkedTalentIds) &&
        linkedProj.linkedTalentIds.length > 0
      ) {
        const share = amount / linkedProj.linkedTalentIds.length;
        linkedProj.linkedTalentIds.forEach((tId) => {
          const linkedTalent = talentsById.get(String(tId));
          if (!linkedTalent) return;
          if (
            genderFilter !== 'Todos' &&
            resolveTalentGender(linkedTalent) !== genderFilter
          ) {
            return;
          }
          const bucket = ensureBucket(`talent_${linkedTalent.id}`, {
            name: resolveTalentDisplayName(linkedTalent),
            subtitle: linkedTalent.code || '',
          });
          bucket.revenue += share;
          registerBucketJob(bucket, jobKey);
        });
      }
    } else if (dimension === 'clientes') {
      const clientLabel = stripEmojis(
        String(entry.clientName || linkedProj?.clientName || '')
      ).trim();
      if (!clientLabel) return;
      const resolvedClientId = entry.clientId || linkedProj?.clientId || '';
      if (shouldExcludeAgencyClient(clientLabel, resolvedClientId)) return;
      const key = `client_${normalizeTextForMatch(clientLabel)}`;
      const contactMeta =
        (resolvedClientId && clientsById.get(String(resolvedClientId))) ||
        clientsIndex.get(normalizeTextForMatch(clientLabel));
      const bucket = ensureBucket(key, {
        name: toBrazilianTitleCase(clientLabel) || clientLabel,
        subtitle: contactMeta?.category || contactMeta?.location || '',
      });
      bucket.revenue += amount;
      registerBucketJob(bucket, jobKey);
    } else {
      const matchedTalent =
        (entry.talentId && talentsById.get(String(entry.talentId))) ||
        (entry.talentName &&
          talentsByName.get(normalizeTextForMatch(entry.talentName))) ||
        (linkedProj?.linkedTalentIds?.[0]
          ? talentsById.get(String(linkedProj.linkedTalentIds[0]))
          : null);
      const deptLabel =
        stripEmojis(
          String(
            entry.department ||
              entry.division ||
              linkedProj?.department ||
              linkedProj?.division ||
              ''
          )
        ).trim() ||
        (matchedTalent ? resolveTalentDepartment(matchedTalent) : '') ||
        'Geral';
      const key = `dept_${normalizeTextForMatch(deptLabel)}`;
      const bucket = ensureBucket(key, {
        name: toBrazilianTitleCase(deptLabel) || deptLabel,
        subtitle: 'Departamento',
      });
      bucket.revenue += amount;
      registerBucketJob(bucket, jobKey);
    }
  });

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

  const sortedAll = Array.from(buckets.values())
    .map(({ _jobKeys, ...cleanBucket }) => cleanBucket)
    .sort((a, b) => {
      if (b.revenue !== a.revenue) return b.revenue - a.revenue;
      if (b.jobsCount !== a.jobsCount) return b.jobsCount - a.jobsCount;
      if (b.packagesCount !== a.packagesCount) return b.packagesCount - a.packagesCount;
      return a.name.localeCompare(b.name, 'pt-BR');
    });

  const rows =
    dimension === 'departamentos' ? sortedAll : sortedAll.slice(0, limitNum);

  const totalRevenue = rows.reduce((acc, r) => acc + (r.revenue || 0), 0);
  const totalJobs = rows.reduce((acc, r) => acc + (r.jobsCount || 0), 0);
  const totalPackages = rows.reduce((acc, r) => acc + (r.packagesCount || 0), 0);

  return {
    rows,
    totalRevenue,
    totalJobs,
    totalPackages,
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
  agencyContext = null,
} = {}) {
  const resolvedAgency = agencyContext || resolveActiveAgencyContext();

  const safeLogs = Array.isArray(activityLogs)
    ? activityLogs.filter((l) => l && matchesAgencyScope(l, resolvedAgency))
    : [];
  const safeEvents = Array.isArray(calendarEvents)
    ? calendarEvents.filter((e) => e && matchesAgencyScope(e, resolvedAgency))
    : [];
  const safePackages = Array.isArray(packages)
    ? packages.filter(
        (p) => p && p.isDeleted !== true && matchesAgencyScope(p, resolvedAgency)
      )
    : [];
  const safeProjects = Array.isArray(projects)
    ? projects.filter((p) => p && matchesAgencyScope(p, resolvedAgency))
    : [];
  const safeTalents = Array.isArray(talents)
    ? talents.filter(
        (t) => t && t.isDeleted !== true && matchesAgencyScope(t, resolvedAgency)
      )
    : [];

  const talentsById = new Map();
  const talentsByName = new Map();
  safeTalents.forEach((t) => {
    if (t?.id) talentsById.set(String(t.id), t);
    const norm = normalizeTextForMatch(resolveTalentDisplayName(t));
    if (norm && !talentsByName.has(norm)) talentsByName.set(norm, t);
  });

  const cleanBookerLabel = (raw, fallback = 'Equipe') => {
    const clean = stripEmojis(String(raw ?? '')).trim();
    if (!clean) return fallback;
    return toBrazilianTitleCase(clean) || clean;
  };

  const cleanDeptList = (rawDept, matchedTalent) => {
    const explicit = stripEmojis(String(rawDept ?? '')).trim();
    const list = [];
    if (explicit) {
      explicit
        .split(/[,;/|]+/)
        .map((part) => stripEmojis(part).trim())
        .filter(Boolean)
        .forEach((part) => list.push(toBrazilianTitleCase(part) || part));
    }
    if (matchedTalent) {
      resolveTalentDepartmentsList(matchedTalent).forEach((d) => {
        if (d && d !== 'Geral') list.push(d);
      });
    }
    const deduped = [];
    const seen = new Set();
    list.forEach((d) => {
      const k = normalizeTextForMatch(d);
      if (k && !seen.has(k)) {
        seen.add(k);
        deduped.push(d);
      }
    });
    return deduped.length > 0 ? deduped : ['Geral'];
  };

  const unified = [];
  const includedPackageTokens = new Set();

  safeEvents.forEach((ev) => {
    if (!ev) return;
    const ms = parseFlexibleDate(ev.dateIso || ev.dateKey || ev.createdAt) || 0;
    const matchedTalent =
      (ev.talentId && talentsById.get(String(ev.talentId))) ||
      (ev.talentName && talentsByName.get(normalizeTextForMatch(ev.talentName))) ||
      null;
    const talentId = matchedTalent?.id
      ? String(matchedTalent.id)
      : ev.talentId
      ? String(ev.talentId)
      : '';
    const talentCode = matchedTalent?.code ? String(matchedTalent.code) : '';
    const talentName = matchedTalent
      ? resolveTalentDisplayName(matchedTalent)
      : toBrazilianTitleCase(ev.talentName || '') || 'Elenco';
    const talentNames =
      talentName && talentName !== 'Elenco' ? [talentName] : [];
    const departments = cleanDeptList(
      ev.division || ev.department,
      matchedTalent
    );
    unified.push({
      id: `cal_${ev.id}`,
      timestampMs: ms,
      dateLabel: ev.dateKey || (ms ? new Date(ms).toLocaleDateString('pt-BR') : '—'),
      sourceType: 'calendar',
      businessBucket: 'calendar',
      isTechnical: false,
      actionKey: ev.categoryKey || 'compromisso',
      categoryLabel: ev.type || 'Agenda',
      talentId,
      talentIds: talentId ? [talentId] : [],
      talentCode,
      talentName,
      talentNames,
      bookerUid: ev.createdByUid ? String(ev.createdByUid) : '',
      bookerEmail: '',
      bookerName: cleanBookerLabel(ev.bookerName || ev.createdBy, 'Booker'),
      department: departments[0],
      departments,
      details: ev.client
        ? `${ev.title || ev.type} • Cliente: ${ev.client}`
        : ev.title || ev.notes || ev.type || 'Evento de agenda',
    });
  });

  safeProjects.forEach((proj) => {
    if (!proj) return;
    const ms =
      parseFlexibleDate(proj.startDate || proj.updatedAt || proj.createdAt) || 0;
    const linkedIds = Array.isArray(proj.linkedTalentIds)
      ? proj.linkedTalentIds.map(String).filter(Boolean)
      : [];
    const linkedTalents = linkedIds
      .map((id) => talentsById.get(id))
      .filter(Boolean);
    const firstTalent = linkedTalents[0] || null;
    const talentNames = linkedTalents.map(resolveTalentDisplayName);
    const departments = cleanDeptList(
      proj.department || proj.division,
      firstTalent
    );
    if (
      departments.length === 1 &&
      departments[0] === 'Geral' &&
      !proj.department &&
      !proj.division
    ) {
      departments[0] = 'Projetos';
    }
    unified.push({
      id: `proj_${proj.id}`,
      timestampMs: ms,
      dateLabel: ms ? new Date(ms).toLocaleDateString('pt-BR') : '—',
      sourceType: 'project',
      businessBucket: 'project',
      isTechnical: false,
      actionKey: 'created',
      categoryLabel: 'Projeto',
      talentId: firstTalent?.id ? String(firstTalent.id) : linkedIds[0] || '',
      talentIds: linkedIds,
      talentCode: firstTalent?.code ? String(firstTalent.code) : '',
      talentName:
        talentNames.length > 0
          ? talentNames.join(', ')
          : proj.clientName || proj.name || 'Projeto',
      talentNames,
      bookerUid: proj.createdByUid ? String(proj.createdByUid) : '',
      bookerEmail: '',
      bookerName: cleanBookerLabel(
        proj.responsibleBooker || proj.createdBy,
        'Booker'
      ),
      department: departments[0],
      departments,
      details: `${proj.name || 'Projeto'}${
        proj.clientName ? ` • ${proj.clientName}` : ''
      }`,
    });
  });

  if (filters.showSentPackages) {
    safePackages.forEach((pkg) => {
      if (!pkg) return;
      const dispatchStatus = resolvePackageDispatchStatus(pkg);
      const isOpenedOrResponded =
        dispatchStatus === 'aberto' || Boolean(pkg.clientSelection);
      const isSent =
        dispatchStatus !== 'link_gerado' ||
        Boolean(pkg.sentAt) ||
        isOpenedOrResponded;
      if (!isSent) return;

      const token = String(pkg.token || pkg.id || '').trim();
      if (token) includedPackageTokens.add(token);

      const ms =
        parseFlexibleDate(pkg.sentAt || pkg.createdAt || pkg.updatedAt) || 0;
      const pkgTalents = Array.isArray(pkg.talents) ? pkg.talents : [];
      const talentIds = pkgTalents
        .map((t) => (t?.talentId ? String(t.talentId) : ''))
        .filter(Boolean);
      const talentNames = pkgTalents
        .map((t) => toBrazilianTitleCase(t?.nomeArtistico || ''))
        .filter(Boolean);
      const firstLive = talentIds[0] ? talentsById.get(talentIds[0]) : null;
      const deptSet = new Set();
      talentIds.forEach((tId) => {
        const live = talentsById.get(tId);
        if (live) {
          resolveTalentDepartmentsList(live).forEach((d) => deptSet.add(d));
        }
      });
      const departments =
        deptSet.size > 0 ? Array.from(deptSet) : ['Pacotes'];

      unified.push({
        id: `pkg_${token || Math.random().toString(36).slice(2)}`,
        timestampMs: ms,
        dateLabel: ms ? new Date(ms).toLocaleDateString('pt-BR') : '—',
        sourceType: 'package',
        businessBucket: 'package',
        isTechnical: false,
        actionKey: 'package_created',
        categoryLabel: isOpenedOrResponded ? 'Pacote avaliado' : 'Pacote enviado',
        talentId: talentIds[0] || '',
        talentIds,
        talentCode: firstLive?.code ? String(firstLive.code) : '',
        talentName: talentNames.join(', ') || pkg.clientName || 'Pacote',
        talentNames,
        bookerUid: String(pkg.sentByUid || pkg.createdByUid || ''),
        bookerEmail: String(pkg.createdByEmail || ''),
        bookerName: cleanBookerLabel(pkg.sentBy || pkg.createdBy, 'Booker'),
        department: departments[0],
        departments,
        details: `${pkg.title || 'Pacote'} (${formatPackageTypesLabel(pkg)}) • ${
          pkg.clientName || 'Cliente'
        }`,
      });
    });
  }

  const FICHA_ACTIONS = new Set([
    'ficha_online',
    'pola_submitted',
    'invite_created',
    'created',
    'approved',
    'stand_by',
    'status_changed',
  ]);

  safeLogs.forEach((log) => {
    if (!log) return;
    const actionKey = String(log.action || 'updated').trim();
    if (
      !filters.showSentPackages &&
      actionKey === 'package_created'
    ) {
      return;
    }
    if (
      filters.showSentPackages &&
      actionKey === 'package_created' &&
      log.packageToken &&
      includedPackageTokens.has(String(log.packageToken))
    ) {
      return;
    }

    const ms = getActivityTimestampMs(log);
    const meta = getActivityActionMeta(actionKey);
    const matchedTalent =
      (log.talentId && talentsById.get(String(log.talentId))) ||
      (log.talentName &&
        talentsByName.get(normalizeTextForMatch(log.talentName))) ||
      null;
    const talentId = matchedTalent?.id
      ? String(matchedTalent.id)
      : log.talentId
      ? String(log.talentId)
      : '';
    const talentName = matchedTalent
      ? resolveTalentDisplayName(matchedTalent)
      : toBrazilianTitleCase(log.talentName || 'Talento');
    const talentNames =
      talentName && talentName !== 'Talento' ? [talentName] : [];
    const departments = cleanDeptList(
      log.department || log.division,
      matchedTalent
    );
    const isTechnical = isTechnicalAuditAction(actionKey);
    const businessBucket = isTechnical
      ? 'technical'
      : FICHA_ACTIONS.has(actionKey)
      ? 'ficha'
      : 'dispatch';

    unified.push({
      id: `log_${log.id}`,
      timestampMs: ms,
      dateLabel: ms ? new Date(ms).toLocaleDateString('pt-BR') : '—',
      sourceType: 'audit',
      businessBucket,
      isTechnical,
      actionKey,
      categoryLabel: meta.label,
      talentId,
      talentIds: talentId ? [talentId] : [],
      talentCode: String(log.talentCode || matchedTalent?.code || ''),
      talentName,
      talentNames,
      bookerUid: log.actorUid ? String(log.actorUid) : '',
      bookerEmail: log.actorEmail ? String(log.actorEmail) : '',
      bookerName: cleanBookerLabel(log.actorName, 'Equipe'),
      department: departments[0],
      departments,
      details: log.details || meta.label,
    });
  });

  const fromMs = parseFlexibleDate(filters.dateFrom, { endOfDay: false });
  const toMs = parseFlexibleDate(filters.dateTo, { endOfDay: true });
  const queryNorm = normalizeTextForMatch(filters.talentQuery);
  const filterBy = filters.filterBy || 'Talento';
  const includeTechnicalLogs = Boolean(filters.includeTechnicalLogs);

  const matchesDimensionQuery = (item) => {
    if (!queryNorm) return true;
    if (filterBy === 'Booker') {
      return (
        normalizeTextForMatch(item.bookerName).includes(queryNorm) ||
        normalizeTextForMatch(item.bookerUid).includes(queryNorm) ||
        normalizeTextForMatch(item.bookerEmail).includes(queryNorm)
      );
    }
    if (filterBy === 'Departamento') {
      const deptMatch = Array.isArray(item.departments)
        ? item.departments.some((d) =>
            normalizeTextForMatch(d).includes(queryNorm)
          )
        : normalizeTextForMatch(item.department).includes(queryNorm);
      return (
        deptMatch ||
        normalizeTextForMatch(item.categoryLabel).includes(queryNorm)
      );
    }
    const talentNameMatch =
      normalizeTextForMatch(item.talentName).includes(queryNorm) ||
      (Array.isArray(item.talentNames) &&
        item.talentNames.some((n) =>
          normalizeTextForMatch(n).includes(queryNorm)
        ));
    const talentIdMatch =
      normalizeTextForMatch(item.talentId).includes(queryNorm) ||
      (Array.isArray(item.talentIds) &&
        item.talentIds.some((id) =>
          normalizeTextForMatch(id).includes(queryNorm)
        ));
    const talentCodeMatch = normalizeTextForMatch(item.talentCode).includes(
      queryNorm
    );
    return (
      talentNameMatch ||
      talentIdMatch ||
      talentCodeMatch ||
      normalizeTextForMatch(item.details).includes(queryNorm)
    );
  };

  let hiddenTechnicalCount = 0;

  const items = unified
    .filter((item) => {
      if (
        (fromMs !== null || toMs !== null) &&
        !isTimestampInRange(item.timestampMs, fromMs, toMs)
      ) {
        return false;
      }
      if (!matchesDimensionQuery(item)) return false;
      if (item.isTechnical && !includeTechnicalLogs) {
        hiddenTechnicalCount += 1;
        return false;
      }
      return true;
    })
    .sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));

  const categoryCounts = new Map();
  const monthCounts = new Map();
  const segmentCounts = new Map();
  let calendarCount = 0;
  let projectsCount = 0;
  let packagesCount = 0;
  let fichasCount = 0;
  let auditCount = 0;
  let technicalCount = 0;

  const pushSegment = (key, label, sublabel = '') => {
    if (!key) return;
    const prev = segmentCounts.get(key) || {
      key,
      label,
      sublabel,
      count: 0,
    };
    prev.count += 1;
    if (!prev.sublabel && sublabel) prev.sublabel = sublabel;
    segmentCounts.set(key, prev);
  };

  items.forEach((item) => {
    if (item.sourceType === 'calendar') calendarCount += 1;
    else if (item.sourceType === 'project') projectsCount += 1;
    else if (item.sourceType === 'package') packagesCount += 1;
    else if (item.sourceType === 'audit') auditCount += 1;

    if (item.businessBucket === 'ficha') fichasCount += 1;
    if (item.isTechnical) technicalCount += 1;

    if (filterBy === 'Booker') {
      const bLabel = item.bookerName || 'Equipe';
      const bKey =
        item.bookerUid || `booker_${normalizeTextForMatch(bLabel)}`;
      pushSegment(bKey, bLabel, item.bookerEmail || 'Booker');
    } else if (filterBy === 'Departamento') {
      const depts =
        Array.isArray(item.departments) && item.departments.length > 0
          ? item.departments
          : [item.department || 'Geral'];
      const seenItemDepts = new Set();
      depts.forEach((d) => {
        const dKey = `dept_${normalizeTextForMatch(d)}`;
        if (seenItemDepts.has(dKey)) return;
        seenItemDepts.add(dKey);
        pushSegment(dKey, d, 'Departamento / Categoria');
      });
    } else {
      const tNames =
        Array.isArray(item.talentNames) && item.talentNames.length > 0
          ? item.talentNames
          : item.talentName &&
            item.talentName !== 'Elenco' &&
            item.talentName !== 'Talento'
          ? [item.talentName]
          : ['Sem talento vinculado'];
      const seenItemTalents = new Set();
      tNames.forEach((tName, idx) => {
        const tId = item.talentIds?.[idx] || '';
        const tKey = tId ? `talent_${tId}` : `talent_${normalizeTextForMatch(tName)}`;
        if (seenItemTalents.has(tKey)) return;
        seenItemTalents.add(tKey);
        pushSegment(tKey, tName, item.talentCode || item.categoryLabel);
      });
    }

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

  const segmentEntries = Array.from(segmentCounts.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.label.localeCompare(b.label, 'pt-BR');
  });
  const maxSegmentCount = Math.max(1, ...segmentEntries.map((s) => s.count));
  const bySegment = segmentEntries.slice(0, 8).map((s) => ({
    ...s,
    percent: Math.round((s.count / Math.max(1, items.length)) * 100),
    barPercent: Math.round((s.count / maxSegmentCount) * 100),
  }));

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
      uniqueSegments: segmentCounts.size,
      topSegmentLabel: bySegment[0]?.label || '—',
      topSegmentCount: bySegment[0]?.count || 0,
      calendarCount,
      projectsCount,
      packagesCount,
      fichasCount,
      auditCount,
      technicalCount,
      hiddenTechnicalCount,
      businessOpsCount: calendarCount + projectsCount,
      packagesAndIntakeCount: packagesCount + fichasCount,
    },
    bySegment,
    byCategory,
    byMonth,
  };
}

export function computePackagesStats({
  packages = [],
  filters = {},
  currentUser = null,
  agencyContext = null,
} = {}) {
  const resolvedAgency =
    agencyContext || resolveActiveAgencyContext({ user: currentUser });

  const safePackages = Array.isArray(packages)
    ? packages.filter(
        (p) => p && p.isDeleted !== true && matchesAgencyScope(p, resolvedAgency)
      )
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

  const pushToGroup = (groupKey, label, { isSent, isLinkOnly, isOpenedOrResponded }, selectedCount) => {
    if (!groupsMap.has(groupKey)) {
      groupsMap.set(groupKey, {
        key: groupKey,
        label,
        totalPackages: 0,
        sentPackages: 0,
        linksGenerated: 0,
        openedOrResponded: 0,
        selectedTalentsCount: 0,
      });
    }
    const g = groupsMap.get(groupKey);
    g.totalPackages += 1;
    if (isSent) g.sentPackages += 1;
    if (isLinkOnly) g.linksGenerated += 1;
    if (isOpenedOrResponded) g.openedOrResponded += 1;
    g.selectedTalentsCount += selectedCount;
  };

  let totalSent = 0;
  let totalLinksGenerated = 0;
  let totalResponded = 0;

  filteredPackages.forEach((pkg) => {
    const dispatchStatus = resolvePackageDispatchStatus(pkg);
    const isOpenedOrResponded =
      dispatchStatus === 'aberto' || Boolean(pkg.clientSelection);
    const isSent =
      dispatchStatus !== 'link_gerado' ||
      Boolean(pkg.sentAt) ||
      isOpenedOrResponded;
    const isLinkOnly = !isSent;

    if (isSent) totalSent += 1;
    if (isLinkOnly) totalLinksGenerated += 1;
    if (isOpenedOrResponded) totalResponded += 1;

    const statusFlags = { isSent, isLinkOnly, isOpenedOrResponded };
    const selectedIds = Array.isArray(pkg.clientSelection?.selectedTalentIds)
      ? pkg.clientSelection.selectedTalentIds
      : [];

    if (byFilter === 'Cliente') {
      const rawClient = stripEmojis(String(pkg.clientName || '')).trim();
      const clientLabel =
        isAgencyOwnName(rawClient, resolvedAgency)
          ? 'Uso interno (sem cliente externo)'
          : toBrazilianTitleCase(rawClient) || 'Cliente não informado';
      pushToGroup(
        `client_${normalizeTextForMatch(clientLabel)}`,
        clientLabel,
        statusFlags,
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
          statusFlags,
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
        statusFlags,
        selectedIds.length
      );
    }
  });

  const rows = Array.from(groupsMap.values())
    .map((g) => ({
      ...g,
      conversionRate:
        g.sentPackages > 0
          ? Math.min(100, Math.round((g.openedOrResponded / g.sentPackages) * 100))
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
    totalSent > 0
      ? Math.min(100, Math.round((totalResponded / totalSent) * 100))
      : 0;

  return {
    rows,
    summary: {
      totalPackages,
      totalSent,
      totalLinksGenerated,
      totalResponded,
      overallConversionRate,
    },
  };
}
