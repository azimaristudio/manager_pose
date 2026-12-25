import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { normalizeTalentDoc } from './talentsService';
import {
  CONTACTS_COLLECTION,
  EMPTY_CONTACTS_DATA,
  normalizeContactGroup,
} from './contactsService';
import { normalizeProject, PROJECTS_COLLECTION } from './projectsService';
import {
  CALENDAR_COLLECTION,
  dateKeyToIso,
  isoToDateKey,
  resolveCategoryMeta,
} from './calendarEventsService';
import { stripEmojis } from '../utils/fichaValidation';
import { toBrazilianTitleCase } from '../utils/textFormatters';
import { matchesAgencyScope } from '../utils/statisticsUtils';
import { ACCOUNTING_ENTRIES_COLLECTION } from './accountingService';
import { normalizeAccountingEntry } from '../utils/accountingLedger';

function normalizeCalendarEventSnapshot(docSnap) {
  const data = docSnap?.data ? docSnap.data() : docSnap;
  if (!data || typeof data !== 'object') return null;

  const category = resolveCategoryMeta(data.categoryKey || data.type);
  const dateKey =
    isoToDateKey(data.dateIso || data.dateKey || data.startDate || data.date) ||
    String(data.dateKey || '').trim();
  const dateIso = dateKeyToIso(data.dateIso || dateKey);
  const endDateKey =
    isoToDateKey(data.endDateIso || data.endDateKey || data.endDate) ||
    dateKey;
  const endDateIso = dateKeyToIso(data.endDateIso || endDateKey) || dateIso;

  const rawTalentName = stripEmojis(
    String(data.talentName || data.talent || '')
  ).trim();

  return {
    id: docSnap.id || data.id || '',
    ...data,
    type: data.type || category.label,
    categoryKey: data.categoryKey || category.key,
    dateKey,
    dateIso,
    endDateKey,
    endDateIso,
    talentId: data.talentId ? String(data.talentId) : '',
    talentName: rawTalentName ? toBrazilianTitleCase(rawTalentName) : '',
    client: stripEmojis(String(data.client || '')).trim(),
    clientId: data.clientId ? String(data.clientId) : '',
    division: stripEmojis(
      String(data.division || data.department || '')
    ).trim(),
    department: stripEmojis(
      String(data.department || data.division || '')
    ).trim(),
    bookerName: stripEmojis(
      String(data.bookerName || data.createdBy || '')
    ).trim(),
    createdBy: stripEmojis(String(data.createdBy || '')).trim(),
    createdByUid: data.createdByUid ? String(data.createdByUid) : '',
    agencyId: data.agencyId ? String(data.agencyId) : '',
    agencyUnit: stripEmojis(String(data.agencyUnit || data.unit || '')).trim(),
    workspaceId: data.workspaceId ? String(data.workspaceId) : '',
    budgetAmount: data.budgetAmount ?? data.budget ?? data.amount ?? '',
    budgetCurrency: data.budgetCurrency || data.currency || 'BRL',
    budgetExtraPercent: data.budgetExtraPercent ?? data.extraCommissionPercent ?? 0,
    closed: Boolean(data.closed),
  };
}

function normalizeActivityLogSnapshot(docSnap) {
  const data = docSnap?.data ? docSnap.data() : {};
  return {
    id: docSnap.id,
    action: data.action || 'updated',
    talentId: data.talentId ? String(data.talentId) : '',
    talentName: data.talentName || 'Talento',
    talentCode: data.talentCode || '',
    talentPhoto: data.talentPhoto || null,
    details: data.details || '',
    actorName: data.actorName || 'Usuário',
    actorEmail: data.actorEmail || null,
    actorUid: data.actorUid || null,
    packageToken: data.packageToken || '',
    dispatchMeta: data.dispatchMeta || null,
    department: stripEmojis(String(data.department || data.division || '')).trim(),
    division: stripEmojis(String(data.division || data.department || '')).trim(),
    agencyId: data.agencyId ? String(data.agencyId) : '',
    agencyUnit: stripEmojis(String(data.agencyUnit || data.unit || '')).trim(),
    workspaceId: data.workspaceId ? String(data.workspaceId) : '',
    createdAt: data.createdAt || null,
    createdAtIso: data.createdAtIso || '',
  };
}

/**
 * Loads real agency collections on demand for the Estatísticas module with
 * Promise.allSettled isolation so partial permission/network errors never crash the view.
 */
export async function fetchAgencyStatisticsSnapshot({
  fallbackTalents = [],
  fallbackContacts = null,
  fallbackPackages = [],
  agencyContext = null,
} = {}) {
  const safeFallbackTalents = Array.isArray(fallbackTalents)
    ? fallbackTalents.filter(
        (t) =>
          t &&
          t.isDeleted !== true &&
          (!agencyContext || matchesAgencyScope(t, agencyContext))
      )
    : [];
  const safeFallbackContacts =
    fallbackContacts && typeof fallbackContacts === 'object'
      ? {
          clientes: Array.isArray(fallbackContacts.clientes)
            ? fallbackContacts.clientes
            : [],
          fornecedores: Array.isArray(fallbackContacts.fornecedores)
            ? fallbackContacts.fornecedores
            : [],
          outros: Array.isArray(fallbackContacts.outros)
            ? fallbackContacts.outros
            : [],
        }
      : { ...EMPTY_CONTACTS_DATA };
  const safeFallbackPackages = Array.isArray(fallbackPackages)
    ? fallbackPackages.filter(
        (p) =>
          p &&
          p.isDeleted !== true &&
          (!agencyContext || matchesAgencyScope(p, agencyContext))
      )
    : [];

  if (!auth.currentUser) {
    return {
      talents: safeFallbackTalents,
      contactsData: safeFallbackContacts,
      projects: [],
      packages: safeFallbackPackages,
      calendarEvents: [],
      activityLogs: [],
      accountingEntries: [],
      loadedAt: Date.now(),
      partialErrors: [],
    };
  }

  const [
    talentsRes,
    contactsRes,
    projectsRes,
    packagesRes,
    calendarRes,
    logsRes,
    accountingRes,
  ] = await Promise.allSettled([
    getDocs(collection(db, 'talents')),
    getDocs(collection(db, CONTACTS_COLLECTION)),
    getDocs(collection(db, PROJECTS_COLLECTION)),
    getDocs(collection(db, 'packages')),
    getDocs(collection(db, CALENDAR_COLLECTION)),
    getDocs(
      query(
        collection(db, 'activity_logs'),
        orderBy('createdAt', 'desc'),
        limit(250)
      )
    ),
    getDocs(collection(db, ACCOUNTING_ENTRIES_COLLECTION)),
  ]);

  const partialErrors = [];

  let talents = safeFallbackTalents;
  if (talentsRes.status === 'fulfilled') {
    talents = talentsRes.value.docs
      .map(normalizeTalentDoc)
      .filter(
        (t) =>
          t &&
          t.isDeleted !== true &&
          (!agencyContext || matchesAgencyScope(t, agencyContext))
      );
  } else {
    partialErrors.push('Talentos');
  }

  let contactsData = safeFallbackContacts;
  if (contactsRes.status === 'fulfilled') {
    const grouped = { clientes: [], fornecedores: [], outros: [] };
    contactsRes.value.docs.forEach((docSnap) => {
      const data = docSnap.data() || {};
      if (agencyContext && !matchesAgencyScope(data, agencyContext)) return;
      const group = normalizeContactGroup(data.group);
      grouped[group].push({
        ...data,
        id: docSnap.id,
        group,
      });
    });
    contactsData = grouped;
  } else {
    partialErrors.push('Contatos');
  }

  let projects = [];
  if (projectsRes.status === 'fulfilled') {
    projects = projectsRes.value.docs
      .map((d) => normalizeProject(d))
      .filter((p) => p && (!agencyContext || matchesAgencyScope(p, agencyContext)));
  } else {
    partialErrors.push('Projetos');
  }

  let packages = safeFallbackPackages;
  if (packagesRes.status === 'fulfilled') {
    packages = packagesRes.value.docs
      .map((d) => ({
        token: d.id,
        id: d.id,
        ...(d.data() || {}),
      }))
      .filter(
        (p) =>
          p &&
          p.isDeleted !== true &&
          (!agencyContext || matchesAgencyScope(p, agencyContext))
      );
  } else {
    partialErrors.push('Pacotes');
  }

  let calendarEvents = [];
  if (calendarRes.status === 'fulfilled') {
    calendarEvents = calendarRes.value.docs
      .map(normalizeCalendarEventSnapshot)
      .filter((e) => e && (!agencyContext || matchesAgencyScope(e, agencyContext)));
  } else {
    partialErrors.push('Agenda');
  }

  let activityLogs = [];
  if (logsRes.status === 'fulfilled') {
    activityLogs = logsRes.value.docs
      .map(normalizeActivityLogSnapshot)
      .filter((l) => l && (!agencyContext || matchesAgencyScope(l, agencyContext)));
  } else {
    partialErrors.push('Logs de Atividade');
  }

  let accountingEntries = [];
  if (accountingRes.status === 'fulfilled') {
    accountingEntries = accountingRes.value.docs
      .map(normalizeAccountingEntry)
      .filter((e) => e && (!agencyContext || matchesAgencyScope(e, agencyContext)));
  } else {
    partialErrors.push('Contabilidade');
  }

  return {
    talents,
    contactsData,
    projects,
    packages,
    calendarEvents,
    activityLogs,
    accountingEntries,
    loadedAt: Date.now(),
    partialErrors,
  };
}
