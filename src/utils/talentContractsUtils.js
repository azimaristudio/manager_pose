import { stripEmojis } from './fichaValidation';

export const ACTIVE_AGENCY_DEFAULT = 'Évora Models';

export const CONTRACT_TYPE_OPTIONS = [
  'Permanência',
  'Internacional',
  'Exclusividade',
  'Campanha / Job',
  'Agenciamento',
  'Cessão de Imagem',
  'Outro',
];

export const CONTRACT_STATUS_OPTIONS = [
  'Agendado',
  'Vigente',
  'Encerrado',
  'Cancelado',
  'Rascunho',
];

export const CONTRACT_CURRENCY_OPTIONS = [
  { code: 'BRL', label: 'BRL (R$)' },
  { code: 'USD', label: 'USD ($)' },
  { code: 'EUR', label: 'EUR (€)' },
];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function normalizeAgencyString(val) {
  return stripEmojis(String(val || ''))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function isTalentInActiveAgency(
  talent,
  agencyName = ACTIVE_AGENCY_DEFAULT
) {
  if (!talent || typeof talent !== 'object') return false;
  if (talent.isDeleted === true) return false;

  const targetNorm = normalizeAgencyString(agencyName || ACTIVE_AGENCY_DEFAULT);
  if (!targetNorm) return true;

  const officeCombined = normalizeAgencyString(
    `${talent.officeName || ''} ${talent.officeSubtitle || ''}`
  );
  const personalOffice = normalizeAgencyString(talent.personal?.office || '');
  const agencyField = normalizeAgencyString(talent.agencyName || '');

  // If no office metadata is set on legacy docs, include under default Évora Models scope
  if (!officeCombined && !agencyField) {
    return targetNorm.includes('evora');
  }

  if (targetNorm.includes('evora')) {
    return (
      officeCombined.includes('evora') ||
      agencyField.includes('evora') ||
      personalOffice === '2848'
    );
  }

  return (
    officeCombined.includes(targetNorm) || agencyField.includes(targetNorm)
  );
}

export function parseContractDateToLocal(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  if (typeof value === 'object') {
    if (typeof value.toDate === 'function') {
      const d = value.toDate();
      return d instanceof Date && !Number.isNaN(d.getTime())
        ? new Date(d.getFullYear(), d.getMonth(), d.getDate())
        : null;
    }
    if (typeof value.seconds === 'number') {
      const d = new Date(value.seconds * 1000);
      return !Number.isNaN(d.getTime())
        ? new Date(d.getFullYear(), d.getMonth(), d.getDate())
        : null;
    }
  }
  const str = String(value).trim();
  if (!str) return null;

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/.exec(str);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const d = new Date(year, month, day);
    if (
      d.getFullYear() === year &&
      d.getMonth() === month &&
      d.getDate() === day
    ) {
      return d;
    }
    return null;
  }

  const brMatch = /^(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})$/.exec(str);
  if (brMatch) {
    const day = Number(brMatch[1]);
    const month = Number(brMatch[2]) - 1;
    const year = Number(brMatch[3]);
    const d = new Date(year, month, day);
    if (
      d.getFullYear() === year &&
      d.getMonth() === month &&
      d.getDate() === day
    ) {
      return d;
    }
    return null;
  }

  return null;
}

export function formatContractDateIso(value) {
  const d = parseContractDateToLocal(value);
  if (!d) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatContractDateBr(value) {
  const d = parseContractDateToLocal(value);
  if (!d) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function parseContractAmount(raw) {
  if (raw === null || raw === undefined || raw === '') return 0;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  const str = String(raw).trim();
  if (!str) return 0;
  // Support Brazilian "1.500,50" or standard "1500.50"
  const normalized = str.includes(',')
    ? str.replace(/\./g, '').replace(',', '.')
    : str;
  const parsed = Number(normalized.replace(/[^\d.-]/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatContractCurrency(amount, currency = 'BRL') {
  const num = parseContractAmount(amount);
  const safeCurrency = ['BRL', 'USD', 'EUR'].includes(String(currency).toUpperCase())
    ? String(currency).toUpperCase()
    : 'BRL';
  try {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: safeCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${safeCurrency} ${num.toFixed(2)}`;
  }
}

export function getContractCategoryBucket(contract) {
  const raw = normalizeAgencyString(
    `${contract?.type || ''} ${contract?.title || ''} ${contract?.subtitle || ''}`
  );
  if (raw.includes('internacional') || raw.includes('international')) {
    return 'internacional';
  }
  return 'permanencia';
}

export function normalizeContractEntry(entry, idx = 0, talent = null) {
  if (!entry || typeof entry !== 'object') return null;

  const cleanStr = (val) => stripEmojis(String(val ?? '')).trim();
  const type = cleanStr(entry.type) || 'Permanência';
  const contractor =
    cleanStr(entry.contractor || entry.contratante || entry.client || entry.subtitle) ||
    '';
  const title =
    cleanStr(entry.title || entry.name) ||
    (contractor ? `${type} — ${contractor}` : type);

  const startDate =
    formatContractDateIso(entry.startDate || entry.dataInicio || entry.date) ||
    '';
  const endDate =
    formatContractDateIso(entry.endDate || entry.dataFim || entry.expiresAt) ||
    '';

  const status = cleanStr(entry.status) || 'Vigente';
  const currency = ['BRL', 'USD', 'EUR'].includes(
    String(entry.currency || '').toUpperCase()
  )
    ? String(entry.currency).toUpperCase()
    : 'BRL';

  const amountToPay = parseContractAmount(
    entry.amountToPay ?? entry.valorPagar ?? 0
  );
  const amountToReceive = parseContractAmount(
    entry.amountToReceive ?? entry.valorReceber ?? 0
  );

  const fileUrl = cleanStr(entry.fileUrl || entry.url || '');
  const fileName = cleanStr(entry.fileName || entry.attachedFileName || '');
  const fileKey = cleanStr(entry.fileKey || entry.key || '');
  const fileContentType = cleanStr(entry.fileContentType || entry.contentType || '');

  const id =
    cleanStr(entry.id) ||
    `ctr-${talent?.id || 'talent'}-${idx}-${startDate || 'nodate'}`;

  return {
    id,
    title,
    contractor,
    type,
    status,
    startDate,
    endDate,
    amountToPay,
    amountToReceive,
    currency,
    commissionPercent: cleanStr(entry.commissionPercent || ''),
    notes: cleanStr(entry.notes || entry.clauses || ''),
    mode: entry.mode === 'upload' ? 'upload' : 'builder',
    fileUrl: fileUrl || null,
    fileName: fileName || null,
    fileKey: fileKey || null,
    fileContentType: fileContentType || null,
    fileSize: typeof entry.fileSize === 'number' ? entry.fileSize : null,
    createdAt: entry.createdAt || new Date().toISOString(),
    updatedAt: entry.updatedAt || entry.createdAt || new Date().toISOString(),
    createdBy: cleanStr(entry.createdBy || ''),
    linkedCalendarEventId: cleanStr(entry.linkedCalendarEventId || '') || null,
    agencyName:
      cleanStr(entry.agencyName) ||
      cleanStr(
        talent?.officeName
          ? `${talent.officeName} ${talent.officeSubtitle || ''}`.trim()
          : ''
      ) ||
      ACTIVE_AGENCY_DEFAULT,
  };
}

export function extractTalentContracts(
  talent,
  { addedItems = [], deletedIds = new Set() } = {}
) {
  if (!talent || typeof talent !== 'object') return [];
  const byId = new Map();

  const pushRaw = (entry, idx) => {
    const normalized = normalizeContractEntry(entry, idx, talent);
    if (!normalized) return;
    if (deletedIds.has(normalized.id)) return;
    byId.set(normalized.id, normalized);
  };

  if (Array.isArray(talent.overview?.contratos)) {
    talent.overview.contratos.forEach((item, idx) => pushRaw(item, idx));
  }
  if (Array.isArray(talent.contracts)) {
    talent.contracts.forEach((item, idx) => pushRaw(item, idx));
  }
  if (Array.isArray(addedItems)) {
    addedItems.forEach((item, idx) => pushRaw(item, idx));
  }

  return Array.from(byId.values()).sort((a, b) => {
    const msA = Date.parse(a.createdAt || '') || 0;
    const msB = Date.parse(b.createdAt || '') || 0;
    return msB - msA;
  });
}

export function evaluateContractAlert(contract, referenceDate = new Date()) {
  const statusNorm = normalizeAgencyString(contract?.status || '');
  if (statusNorm === 'encerrado' || statusNorm === 'cancelado') {
    return {
      alertType: 'closed',
      severity: 'neutral',
      badgeLabel: contract?.status || 'Encerrado',
      detailLabel:
        statusNorm === 'cancelado'
          ? 'Contrato cancelado'
          : 'Contrato encerrado',
      daysUntilStart: null,
      daysUntilEnd: null,
      isUrgent: false,
    };
  }

  if (statusNorm === 'rascunho') {
    return {
      alertType: 'draft',
      severity: 'neutral',
      badgeLabel: 'Rascunho',
      detailLabel: 'Aguardando conclusão',
      daysUntilStart: null,
      daysUntilEnd: null,
      isUrgent: false,
    };
  }

  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const start = parseContractDateToLocal(contract?.startDate);
  const end = parseContractDateToLocal(contract?.endDate);

  const daysUntilStart = start
    ? Math.round((start.getTime() - today.getTime()) / MS_PER_DAY)
    : null;
  const daysUntilEnd = end
    ? Math.round((end.getTime() - today.getTime()) / MS_PER_DAY)
    : null;

  if (daysUntilEnd !== null && daysUntilEnd < 0) {
    const overdueDays = Math.abs(daysUntilEnd);
    return {
      alertType: 'overdue',
      severity: 'danger',
      badgeLabel: 'Vencido',
      detailLabel:
        overdueDays === 1
          ? 'Vencido há 1 dia'
          : `Vencido há ${overdueDays} dias`,
      daysUntilStart,
      daysUntilEnd,
      isUrgent: true,
    };
  }

  if (daysUntilEnd !== null && daysUntilEnd >= 0 && daysUntilEnd <= 30) {
    return {
      alertType: 'expiring_soon',
      severity: 'warning',
      badgeLabel:
        daysUntilEnd === 0
          ? 'Vence hoje'
          : daysUntilEnd === 1
          ? 'Vence amanhã'
          : `Vence em ${daysUntilEnd}d`,
      detailLabel:
        daysUntilEnd === 0
          ? 'Contrato vence hoje'
          : daysUntilEnd === 1
          ? 'Vence amanhã'
          : `Vence em ${daysUntilEnd} dias`,
      daysUntilStart,
      daysUntilEnd,
      isUrgent: true,
    };
  }

  if (daysUntilStart !== null && daysUntilStart >= 0 && daysUntilStart <= 15) {
    return {
      alertType: 'entering_force',
      severity: 'info',
      badgeLabel:
        daysUntilStart === 0
          ? 'Entra em vigor hoje'
          : `Inicia em ${daysUntilStart}d`,
      detailLabel:
        daysUntilStart === 0
          ? 'Entra em vigor hoje'
          : daysUntilStart === 1
          ? 'Entra em vigor amanhã'
          : `Entra em vigor em ${daysUntilStart} dias`,
      daysUntilStart,
      daysUntilEnd,
      isUrgent: true,
    };
  }

  if (daysUntilStart !== null && daysUntilStart < 0 && daysUntilStart >= -3) {
    return {
      alertType: 'entering_force',
      severity: 'info',
      badgeLabel: 'Entrou em vigor',
      detailLabel: 'Contrato recém-iniciado',
      daysUntilStart,
      daysUntilEnd,
      isUrgent: true,
    };
  }

  if (daysUntilStart !== null && daysUntilStart > 15) {
    return {
      alertType: 'scheduled',
      severity: 'neutral',
      badgeLabel: 'Agendado',
      detailLabel: `Início em ${formatContractDateBr(contract.startDate)}`,
      daysUntilStart,
      daysUntilEnd,
      isUrgent: false,
    };
  }

  return {
    alertType: 'active',
    severity: 'success',
    badgeLabel: 'Vigente',
    detailLabel: end
      ? `Vigente até ${formatContractDateBr(contract.endDate)}`
      : 'Contrato vigente',
    daysUntilStart,
    daysUntilEnd,
    isUrgent: false,
  };
}

export function collectAgencyContractsAndAlerts(
  activeTalents = [],
  agencyName = ACTIVE_AGENCY_DEFAULT,
  referenceDate = new Date()
) {
  const list = Array.isArray(activeTalents) ? activeTalents : [];
  const allContracts = [];

  list.forEach((talent) => {
    if (!isTalentInActiveAgency(talent, agencyName)) return;
    const talentContracts = extractTalentContracts(talent);
    if (talentContracts.length === 0) return;

    const talentDisplayName =
      stripEmojis(
        talent.stageName || talent.fullName || 'Talento'
      ).trim() || 'Talento';

    talentContracts.forEach((contract) => {
      const alert = evaluateContractAlert(contract, referenceDate);
      const bucket = getContractCategoryBucket(contract);
      allContracts.push({
        ...contract,
        talentId: String(talent.id),
        talentName: talentDisplayName,
        talentCode: talent.code || '',
        talentPhoto: talent.photoUrl || talent.coverUrl || null,
        bucket,
        alert,
      });
    });
  });

  const severityRank = {
    overdue: 0,
    expiring_soon: 1,
    entering_force: 2,
    active: 3,
    scheduled: 4,
    draft: 5,
    closed: 6,
  };

  allContracts.sort((a, b) => {
    const rankA = severityRank[a.alert?.alertType] ?? 9;
    const rankB = severityRank[b.alert?.alertType] ?? 9;
    if (rankA !== rankB) return rankA - rankB;
    const endA = a.endDate || '9999-12-31';
    const endB = b.endDate || '9999-12-31';
    return endA.localeCompare(endB);
  });

  const permanenciaContracts = allContracts.filter(
    (c) => c.bucket === 'permanencia'
  );
  const internacionalContracts = allContracts.filter(
    (c) => c.bucket === 'internacional'
  );
  const alertContracts = allContracts.filter((c) => c.alert?.isUrgent);

  const enteringForceCount = alertContracts.filter(
    (c) => c.alert?.alertType === 'entering_force'
  ).length;
  const expiringCount = alertContracts.filter(
    (c) => c.alert?.alertType === 'expiring_soon'
  ).length;
  const overdueCount = alertContracts.filter(
    (c) => c.alert?.alertType === 'overdue'
  ).length;

  return {
    allContracts,
    permanenciaContracts,
    internacionalContracts,
    alertContracts,
    enteringForceCount,
    expiringCount,
    overdueCount,
    totalAlertsCount: alertContracts.length,
    activeContractsCount: allContracts.filter(
      (c) => c.alert?.alertType !== 'closed' && c.alert?.alertType !== 'draft'
    ).length,
  };
}
