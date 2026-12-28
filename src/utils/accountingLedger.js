import { stripEmojis } from './fichaValidation';
import { toBrazilianTitleCase } from './textFormatters';

export const ACCOUNTING_CURRENCIES = [
  { code: 'BRL', label: 'BRL - Real Brasileiro', symbol: 'R$' },
  { code: 'USD', label: 'USD - Dólar Americano', symbol: '$' },
  { code: 'EUR', label: 'EUR - Euro', symbol: '€' },
];

export const ACCOUNTING_STATUS_OPTIONS = [
  {
    value: 'Todos',
    label: 'Todos',
    pill: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/20',
    dot: 'bg-zinc-400',
  },
  {
    value: 'Pendente',
    label: 'Pendente',
    pill: 'bg-zinc-500/15 text-zinc-200 border-zinc-500/25',
    dot: 'bg-zinc-300',
  },
  {
    value: 'Pendente - Na Hora',
    label: 'Pendente - Na Hora',
    pill: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
    dot: 'bg-amber-400',
  },
  {
    value: 'Pendente - Atrasado',
    label: 'Pendente - Atrasado',
    pill: 'bg-red-500/15 text-red-400 border-red-500/20',
    dot: 'bg-red-400',
  },
  {
    value: 'Parcial - Na Hora',
    label: 'Parcial - Na Hora',
    pill: 'bg-orange-500/15 text-orange-400 border-orange-500/20',
    dot: 'bg-orange-400',
  },
  {
    value: 'Parcial - Atrasado',
    label: 'Parcial - Atrasado',
    pill: 'bg-rose-500/15 text-rose-400 border-rose-500/20',
    dot: 'bg-rose-400',
  },
  {
    value: 'Pago',
    label: 'Pago',
    pill: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
    dot: 'bg-emerald-400',
  },
  {
    value: 'Cancelado',
    label: 'Cancelado',
    pill: 'bg-zinc-700/30 text-zinc-400 border-zinc-600/30',
    dot: 'bg-zinc-500',
  },
];

export const INCOME_CATEGORIES = [
  'Cachê',
  'Comissão',
  'Book',
  'Campanha',
  'Licenciamento',
  'Reembolso',
  'Ajuste de Saldo',
  'Outros',
];

export const EXPENSE_CATEGORIES = [
  'Repasse Talento',
  'Produção',
  'Fornecedor',
  'Impostos',
  'Operacional',
  'Viagem / Transporte',
  'Ajuste de Saldo',
  'Outros',
];

export const TRANSFER_CATEGORIES = [
  'Transferência Interna',
  'Câmbio / Conversão',
  'Resgate / Aplicação',
  'Outros',
];

export const PAYMENT_METHODS = [
  'PIX',
  'Transferência Bancária',
  'TED / DOC',
  'Boleto',
  'Cartão Corporativo',
  'Dinheiro',
  'Direct Talent',
];

export const DEFAULT_BANK_ACCOUNT = {
  id: 'default-account',
  name: 'Conta Principal — Évora Models',
  bankName: 'Conta Principal',
  currency: 'BRL',
  initialBalance: 0,
  isDefault: true,
};

export function normalizeCurrencyCode(raw) {
  const clean = stripEmojis(String(raw ?? '')).trim().toUpperCase();
  if (clean.startsWith('USD')) return 'USD';
  if (clean.startsWith('EUR')) return 'EUR';
  return 'BRL';
}

export function normalizeAccountingTextKey(raw) {
  return stripEmojis(String(raw ?? ''))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Parses localized BRL/USD/numeric amounts safely (allows negative only when allowNegative is true).
 */
export function parseAccountingAmount(raw, { allowNegative = false } = {}) {
  if (raw === null || raw === undefined || raw === '') return 0;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return 0;
    return allowNegative ? raw : Math.max(0, raw);
  }

  let str = stripEmojis(String(raw)).trim();
  if (!str) return 0;

  const isNegative = str.startsWith('-') || (str.startsWith('(') && str.endsWith(')'));
  str = str.replace(/[^\d.,]/g, '');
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
  if (!Number.isFinite(parsed)) return 0;
  const signed = isNegative ? -Math.abs(parsed) : parsed;
  return allowNegative ? signed : Math.max(0, signed);
}

export function formatCurrencyByCode(amount, currencyCode = 'BRL') {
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

export function parseFlexibleAccountingDate(raw) {
  if (!raw) return null;
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime())
      ? null
      : new Date(raw.getFullYear(), raw.getMonth(), raw.getDate());
  }
  if (typeof raw === 'object') {
    if (typeof raw.toDate === 'function') {
      const d = raw.toDate();
      if (d instanceof Date && !Number.isNaN(d.getTime())) {
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
      }
    }
    if (typeof raw.seconds === 'number') {
      const d = new Date(raw.seconds * 1000);
      if (!Number.isNaN(d.getTime())) {
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
      }
    }
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    // Handle Excel serial date (roughly 20000..80000) vs unix ms
    if (raw > 20000 && raw < 90000) {
      const excelEpoch = new Date(Date.UTC(1899, 11, 30));
      const d = new Date(excelEpoch.getTime() + raw * 86400000);
      if (!Number.isNaN(d.getTime())) {
        return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
      }
    }
    const d = new Date(raw);
    return Number.isNaN(d.getTime())
      ? null
      : new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  const str = stripEmojis(String(raw)).trim();
  if (!str) return null;

  const brMatch = /^(\d{1,2})[/\-](\d{1,2})[/\-](\d{2,4})$/.exec(str);
  if (brMatch) {
    const day = Number(brMatch[1]);
    const month = Number(brMatch[2]) - 1;
    let year = Number(brMatch[3]);
    if (year < 100) year += year >= 30 ? 1900 : 2000;
    const candidate = new Date(year, month, day);
    if (
      candidate.getFullYear() === year &&
      candidate.getMonth() === month &&
      candidate.getDate() === day
    ) {
      return candidate;
    }
  }

  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(str);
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
      return candidate;
    }
  }

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  }
  return null;
}

export function isoFromFlexibleDate(raw) {
  const d = parseFlexibleAccountingDate(raw);
  if (!d) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatDateBrFromIso(raw) {
  const d = parseFlexibleAccountingDate(raw);
  if (!d) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatMonthYearShort(raw) {
  const d = parseFlexibleAccountingDate(raw);
  if (!d) return '—';
  const months = [
    'Jan',
    'Fev',
    'Mar',
    'Abr',
    'Mai',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Out',
    'Nov',
    'Dez',
  ];
  return `${d.getFullYear()}/${months[d.getMonth()]}`;
}

export function computeEffectiveEntryStatus(entry, referenceDate = new Date()) {
  if (!entry || typeof entry !== 'object') return 'Pendente';
  const rawStatus = stripEmojis(String(entry.status || '')).trim();
  if (rawStatus === 'Cancelado') return 'Cancelado';

  const billed = parseAccountingAmount(entry.amountBilled ?? entry.amount);
  const settled = parseAccountingAmount(entry.amountSettled ?? entry.paidAmount ?? entry.receivedAmount);

  if (rawStatus === 'Pago' || (billed > 0 && settled >= billed - 0.009)) {
    return 'Pago';
  }

  const due = parseFlexibleAccountingDate(entry.dueDate || entry.referenceDate);
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const isLate = Boolean(due && due.getTime() < today.getTime());

  if (settled > 0 && settled < billed) {
    return isLate ? 'Parcial - Atrasado' : 'Parcial - Na Hora';
  }

  if (due) {
    return isLate ? 'Pendente - Atrasado' : 'Pendente - Na Hora';
  }

  if (rawStatus && rawStatus !== 'Não pago' && rawStatus !== 'NÃO PAGO') {
    return rawStatus;
  }

  return 'Pendente';
}

export function getStatusMeta(status) {
  const found = ACCOUNTING_STATUS_OPTIONS.find((opt) => opt.value === status);
  if (found) return found;
  return ACCOUNTING_STATUS_OPTIONS[1];
}

export function normalizeAccountingEntry(docSnapOrObj) {
  const isSnap = typeof docSnapOrObj?.data === 'function';
  const raw = isSnap ? docSnapOrObj.data() || {} : docSnapOrObj || {};
  const id = isSnap ? docSnapOrObj.id : String(raw.id || '');

  const rawType = normalizeAccountingTextKey(raw.type);
  let type = 'entrada';
  if (rawType === 'saida' || rawType === 'saída' || rawType === 'expense') {
    type = 'saida';
  } else if (rawType === 'transferencia' || rawType === 'transfer') {
    type = 'transferencia';
  }

  const amountBilled = parseAccountingAmount(raw.amountBilled ?? raw.amount);
  const amountSettled = parseAccountingAmount(
    raw.amountSettled ?? raw.paidAmount ?? raw.receivedAmount
  );
  const grossAmount = parseAccountingAmount(raw.grossAmount ?? raw.bruto ?? amountBilled);
  const taxAmount = parseAccountingAmount(raw.taxAmount ?? raw.imposto);
  const currency = normalizeCurrencyCode(raw.currency || raw.moeda || 'BRL');

  const referenceDate = isoFromFlexibleDate(raw.referenceDate || raw.createdAtIso || raw.date);
  const dueDate = isoFromFlexibleDate(raw.dueDate);
  const paymentDate = isoFromFlexibleDate(raw.paymentDate);

  const normalized = {
    id,
    type,
    entryKind: stripEmojis(String(raw.entryKind || (type === 'saida' ? 'Despesa' : type === 'transferencia' ? 'Transferência' : 'Receita'))).trim(),
    category: stripEmojis(String(raw.category || 'Outros')).trim(),
    subCategory: stripEmojis(String(raw.subCategory || 'Padrão')).trim(),
    description: stripEmojis(String(raw.description || '')).trim(),
    notes: stripEmojis(String(raw.notes || '')).trim(),
    clientName: stripEmojis(String(raw.clientName || raw.client || '')).trim(),
    clientId: raw.clientId ? String(raw.clientId) : '',
    talentId: raw.talentId ? String(raw.talentId) : '',
    talentName: stripEmojis(String(raw.talentName || '')).trim(),
    projectId: raw.projectId ? String(raw.projectId) : '',
    projectName: stripEmojis(String(raw.projectName || '')).trim(),
    accountId: raw.accountId ? String(raw.accountId) : DEFAULT_BANK_ACCOUNT.id,
    accountName: stripEmojis(String(raw.accountName || DEFAULT_BANK_ACCOUNT.name)).trim(),
    targetAccountId: raw.targetAccountId ? String(raw.targetAccountId) : '',
    targetAccountName: stripEmojis(String(raw.targetAccountName || '')).trim(),
    transferDirection: raw.transferDirection === 'in' || raw.transferDirection === 'out' ? raw.transferDirection : '',
    transferGroupId: raw.transferGroupId ? String(raw.transferGroupId) : '',
    currency,
    amountBilled,
    amountSettled,
    grossAmount,
    taxAmount,
    invoiceNumber: stripEmojis(String(raw.invoiceNumber || raw.invoice || '')).trim(),
    paymentMethod: stripEmojis(String(raw.paymentMethod || 'Transferência Bancária')).trim(),
    repeat: stripEmojis(String(raw.repeat || 'Nunca')).trim(),
    referenceDate,
    dueDate,
    paymentDate,
    attachmentName: stripEmojis(String(raw.attachmentName || '')).trim(),
    attachmentUrl: stripEmojis(String(raw.attachmentUrl || '')).trim(),
    reconciled: Boolean(raw.reconciled),
    reconciledAt: raw.reconciledAt || null,
    reconciledBy: stripEmojis(String(raw.reconciledBy || '')).trim(),
    isDirectTalent: Boolean(raw.isDirectTalent || normalizeAccountingTextKey(raw.paymentMethod) === 'direct talent'),
    isBalanceAdjustment: Boolean(raw.isBalanceAdjustment),
    balanceDelta: Number.isFinite(Number(raw.balanceDelta)) ? Number(raw.balanceDelta) : 0,
    agencyId: raw.agencyId ? String(raw.agencyId) : '',
    agencyUnit: stripEmojis(String(raw.agencyUnit || raw.unit || '')).trim(),
    createdBy: stripEmojis(String(raw.createdBy || raw.userName || 'Usuário')).trim(),
    createdByUid: raw.createdByUid ? String(raw.createdByUid) : '',
    createdAt: raw.createdAt || null,
    createdAtIso: raw.createdAtIso || '',
    updatedAt: raw.updatedAt || null,
  };

  normalized.status = computeEffectiveEntryStatus({
    ...normalized,
    status: raw.status,
  });

  return normalized;
}

export function normalizeBankAccount(docSnapOrObj) {
  const isSnap = typeof docSnapOrObj?.data === 'function';
  const raw = isSnap ? docSnapOrObj.data() || {} : docSnapOrObj || {};
  const id = isSnap ? docSnapOrObj.id : String(raw.id || '');
  return {
    id,
    name: stripEmojis(String(raw.name || DEFAULT_BANK_ACCOUNT.name)).trim(),
    bankName: stripEmojis(String(raw.bankName || '')).trim(),
    agency: stripEmojis(String(raw.agency || '')).trim(),
    accountNumber: stripEmojis(String(raw.accountNumber || '')).trim(),
    currency: normalizeCurrencyCode(raw.currency || raw.moeda || 'BRL'),
    initialBalance: parseAccountingAmount(raw.initialBalance ?? raw.saldoInicial, {
      allowNegative: true,
    }),
    isDefault: Boolean(raw.isDefault),
    notes: stripEmojis(String(raw.notes || '')).trim(),
    updatedAt: raw.updatedAt || null,
  };
}

export function normalizeTalentStatement(docSnapOrObj) {
  const isSnap = typeof docSnapOrObj?.data === 'function';
  const raw = isSnap ? docSnapOrObj.data() || {} : docSnapOrObj || {};
  const id = isSnap ? docSnapOrObj.id : String(raw.id || '');
  return {
    id,
    talentId: raw.talentId ? String(raw.talentId) : id,
    talentName: stripEmojis(String(raw.talentName || '')).trim(),
    currency: normalizeCurrencyCode(raw.currency || raw.moeda || 'BRL'),
    periodLabel: stripEmojis(String(raw.periodLabel || raw.periodo || '')).trim(),
    initialBalance: parseAccountingAmount(raw.initialBalance ?? raw.saldoInicial, {
      allowNegative: true,
    }),
    taxAmount: parseAccountingAmount(raw.taxAmount ?? raw.imposto),
    otherIncomes: parseAccountingAmount(raw.otherIncomes ?? raw.outrasEntradas),
    directTalent: parseAccountingAmount(raw.directTalent),
    notes: stripEmojis(String(raw.notes || '')).trim(),
    reconciled: Boolean(raw.reconciled),
    updatedAt: raw.updatedAt || null,
  };
}

function extractTalentBankAccountsLabel(talent) {
  if (!talent || typeof talent !== 'object') return '—';
  const parts = [];

  if (Array.isArray(talent.bankAccounts) && talent.bankAccounts.length > 0) {
    talent.bankAccounts.forEach((acc) => {
      if (!acc || typeof acc !== 'object') return;
      const bank = stripEmojis(String(acc.bank || acc.bankName || '')).trim();
      const number = stripEmojis(String(acc.account || acc.accountNumber || '')).trim();
      const pix = stripEmojis(String(acc.pixKey || '')).trim();
      if (bank && number) parts.push(`${bank} • ${number}`);
      else if (bank) parts.push(bank);
      else if (pix) parts.push(`PIX: ${pix}`);
    });
  }

  const pay = talent.paymentInfo || {};
  if (parts.length === 0) {
    const bankName = stripEmojis(
      String(pay.bankName || pay.bank?.bankName || '')
    ).trim();
    const accountNum = stripEmojis(
      String(pay.accountNumber || pay.bank?.accountNumber || '')
    ).trim();
    const pixKey = stripEmojis(
      String(pay.pixKey || pay.pix?.key || '')
    ).trim();
    if (bankName && accountNum) parts.push(`${bankName} • ${accountNum}`);
    else if (bankName) parts.push(bankName);
    else if (pixKey) parts.push(`PIX: ${pixKey}`);
  }

  return parts.length > 0 ? parts.join(' | ') : '—';
}

function resolveTalentName(talent) {
  if (!talent || typeof talent !== 'object') return 'Talento';
  const raw =
    talent.stageName ||
    talent.personal?.stageName ||
    talent.artisticName ||
    talent.fullName ||
    talent.personal?.fullName ||
    talent.name ||
    'Talento';
  const clean = stripEmojis(String(raw)).trim();
  return toBrazilianTitleCase(clean) || clean || 'Talento';
}

function createEmptyCurrencyTotals() {
  return {
    currentBalance: 0,
    totalIncomes: 0,
    totalExpenses: 0,
    receivedIncomes: 0,
    paidExpenses: 0,
    pendingIncomes: 0,
    pendingExpenses: 0,
    netPending: 0,
  };
}

/**
 * Single source of truth for all Contabilidade totals, bank statements,
 * talent statements, and project financials.
 */
export function computeAccountingLedger({
  entries = [],
  accounts = [],
  talentStatements = [],
  talents = [],
  projects = [],
} = {}) {
  const normalizedEntries = (Array.isArray(entries) ? entries : [])
    .map((e) => (e && typeof e.type === 'string' && 'amountBilled' in e ? e : normalizeAccountingEntry(e)))
    .filter((e) => e && e.status !== 'Cancelado');

  const rawAccountsList = (Array.isArray(accounts) ? accounts : []).map((a) =>
    a && 'initialBalance' in a ? a : normalizeBankAccount(a)
  );
  const effectiveAccounts =
    rawAccountsList.length > 0 ? rawAccountsList : [DEFAULT_BANK_ACCOUNT];

  const totalsByCurrency = {
    BRL: createEmptyCurrencyTotals(),
    USD: createEmptyCurrencyTotals(),
    EUR: createEmptyCurrencyTotals(),
  };

  let reconciledCount = 0;
  let unreconciledCount = 0;

  // Bank account accumulator map
  const accountMap = new Map();
  effectiveAccounts.forEach((acc, idx) => {
    if (!acc || typeof acc !== 'object') return;
    const accId = acc.id ? String(acc.id) : `${DEFAULT_BANK_ACCOUNT.id}-${idx}`;
    const curr = normalizeCurrencyCode(acc.currency || 'BRL');
    const rawInitial =
      typeof acc.initialBalance === 'number'
        ? acc.initialBalance
        : parseAccountingAmount(acc.initialBalance, { allowNegative: true });
    const safeInitialBalance = Number.isFinite(rawInitial) ? rawInitial : 0;

    accountMap.set(accId, {
      id: accId,
      name: acc.name || DEFAULT_BANK_ACCOUNT.name,
      bankName: acc.bankName || '',
      agency: acc.agency || '',
      accountNumber: acc.accountNumber || '',
      currency: curr,
      initialBalance: safeInitialBalance,
      credits: 0,
      debits: 0,
      periodBalance: 0,
      overallBalance: safeInitialBalance,
      reconciledCount: 0,
      pendingCount: 0,
      entries: [],
    });
  });

  // Seed each unique account's opening balance into its currency currentBalance
  accountMap.forEach((acc) => {
    const curr = normalizeCurrencyCode(acc.currency || 'BRL');
    const bucket = totalsByCurrency[curr] || totalsByCurrency.BRL;
    const initVal = Number(acc.initialBalance);
    if (Number.isFinite(initVal)) {
      bucket.currentBalance += initVal;
    }
  });

  const ensureAccountBucket = (accountId, accountName, currency) => {
    const id = accountId || DEFAULT_BANK_ACCOUNT.id;
    if (!accountMap.has(id)) {
      const byName = Array.from(accountMap.values()).find(
        (b) => normalizeAccountingTextKey(b.name) === normalizeAccountingTextKey(accountName)
      );
      if (byName) return byName;
      const created = {
        id,
        name: accountName || DEFAULT_BANK_ACCOUNT.name,
        bankName: '',
        agency: '',
        accountNumber: '',
        currency: normalizeCurrencyCode(currency || 'BRL'),
        initialBalance: 0,
        credits: 0,
        debits: 0,
        periodBalance: 0,
        overallBalance: 0,
        reconciledCount: 0,
        pendingCount: 0,
        entries: [],
      };
      accountMap.set(id, created);
    }
    return accountMap.get(id);
  };

  // Project accumulator map
  const projectMap = new Map();
  if (Array.isArray(projects)) {
    projects.forEach((p) => {
      if (!p?.id) return;
      projectMap.set(String(p.id), {
        projectId: String(p.id),
        projectName: p.name || '',
        totalBilled: 0,
        totalReceived: 0,
        totalExpenses: 0,
        netMargin: 0,
        pendingAmount: 0,
        entriesCount: 0,
        entries: [],
      });
    });
  }

  // Talent statement accumulators
  const statementByTalentId = new Map();
  (Array.isArray(talentStatements) ? talentStatements : []).forEach((st) => {
    const norm = st && 'talentId' in st ? st : normalizeTalentStatement(st);
    if (norm.talentId) {
      statementByTalentId.set(String(norm.talentId), norm);
    }
  });

  const talentsById = new Map();
  const talentsByName = new Map();
  (Array.isArray(talents) ? talents : [])
    .filter((t) => t && t.isDeleted !== true)
    .forEach((t) => {
      if (t?.id) talentsById.set(String(t.id), t);
      const key = normalizeAccountingTextKey(resolveTalentName(t));
      if (key && !talentsByName.has(key)) talentsByName.set(key, t);
    });

  const talentEntriesMap = new Map();

  normalizedEntries.forEach((entry) => {
    const curr = normalizeCurrencyCode(entry.currency || 'BRL');
    const bucket = totalsByCurrency[curr] || totalsByCurrency.BRL;

    if (entry.reconciled) reconciledCount += 1;
    else unreconciledCount += 1;

    const billed = parseAccountingAmount(entry.amountBilled);
    const settled = parseAccountingAmount(entry.amountSettled);
    const effectiveSettled =
      entry.status === 'Pago' && settled <= 0 ? billed : settled;
    const pending = Math.max(0, billed - effectiveSettled);

    // Agency-wide revenue/expense totals (exclude internal transfers)
    if (entry.type === 'entrada') {
      if (entry.isBalanceAdjustment) {
        bucket.currentBalance += Number(entry.balanceDelta) || effectiveSettled;
      } else {
        bucket.totalIncomes += billed;
        bucket.receivedIncomes += effectiveSettled;
        bucket.pendingIncomes += pending;
        bucket.currentBalance += effectiveSettled;
      }
    } else if (entry.type === 'saida') {
      if (entry.isBalanceAdjustment) {
        bucket.currentBalance -= Math.abs(Number(entry.balanceDelta) || effectiveSettled);
      } else {
        bucket.totalExpenses += billed;
        bucket.paidExpenses += effectiveSettled;
        bucket.pendingExpenses += pending;
        bucket.currentBalance -= effectiveSettled;
      }
    }

    // Bank account ledger (includes transfers)
    const accBucket = ensureAccountBucket(
      entry.accountId,
      entry.accountName,
      curr
    );
    let credit = 0;
    let debit = 0;
    if (entry.type === 'entrada') {
      credit = entry.isBalanceAdjustment
        ? Math.max(0, Number(entry.balanceDelta) || effectiveSettled)
        : effectiveSettled;
      if (entry.isBalanceAdjustment && (Number(entry.balanceDelta) || 0) < 0) {
        debit = Math.abs(Number(entry.balanceDelta));
      }
    } else if (entry.type === 'saida') {
      debit = entry.isBalanceAdjustment
        ? Math.abs(Number(entry.balanceDelta) || effectiveSettled)
        : effectiveSettled;
    } else if (entry.type === 'transferencia') {
      const xferVal = effectiveSettled > 0 ? effectiveSettled : billed;
      if (entry.transferDirection === 'in') {
        credit = xferVal;
      } else {
        debit = xferVal;
      }
    }

    accBucket.credits += credit;
    accBucket.debits += debit;
    accBucket.periodBalance = accBucket.credits - accBucket.debits;
    accBucket.overallBalance = accBucket.initialBalance + accBucket.periodBalance;
    if (entry.reconciled) accBucket.reconciledCount += 1;
    else accBucket.pendingCount += 1;
    accBucket.entries.push({
      ...entry,
      credit,
      debit,
    });

    // Project financials
    if (entry.projectId && entry.type !== 'transferencia') {
      if (!projectMap.has(entry.projectId)) {
        projectMap.set(entry.projectId, {
          projectId: entry.projectId,
          projectName: entry.projectName || '',
          totalBilled: 0,
          totalReceived: 0,
          totalExpenses: 0,
          netMargin: 0,
          pendingAmount: 0,
          entriesCount: 0,
          entries: [],
        });
      }
      const pBucket = projectMap.get(entry.projectId);
      if (entry.type === 'entrada') {
        pBucket.totalBilled += billed;
        pBucket.totalReceived += effectiveSettled;
        pBucket.pendingAmount += pending;
      } else if (entry.type === 'saida') {
        pBucket.totalExpenses += effectiveSettled > 0 ? effectiveSettled : billed;
      }
      pBucket.netMargin = pBucket.totalReceived - pBucket.totalExpenses;
      pBucket.entriesCount += 1;
      pBucket.entries.push(entry);
    }

    // Link to talent
    let resolvedTalentId = entry.talentId || '';
    if (!resolvedTalentId && entry.talentName) {
      const matched = talentsByName.get(normalizeAccountingTextKey(entry.talentName));
      if (matched?.id) resolvedTalentId = String(matched.id);
    }
    if (resolvedTalentId) {
      if (!talentEntriesMap.has(resolvedTalentId)) {
        talentEntriesMap.set(resolvedTalentId, []);
      }
      talentEntriesMap.get(resolvedTalentId).push(entry);
    }
  });

  Object.values(totalsByCurrency).forEach((t) => {
    t.netPending = t.pendingIncomes - t.pendingExpenses;
  });

  // Compute running balance per bank account
  const bankAccountSummaries = Array.from(accountMap.values()).map((acc) => {
    const sorted = [...acc.entries].sort((a, b) => {
      const da = parseFlexibleAccountingDate(a.paymentDate || a.referenceDate)?.getTime() || 0;
      const db = parseFlexibleAccountingDate(b.paymentDate || b.referenceDate)?.getTime() || 0;
      return da - db;
    });
    let running = acc.initialBalance;
    const entriesWithBalance = sorted.map((item) => {
      running = running + (item.credit || 0) - (item.debit || 0);
      return {
        ...item,
        runningBalance: running,
      };
    });
    return {
      ...acc,
      entries: entriesWithBalance.reverse(),
    };
  });

  const bankAccountSummariesById = {};
  bankAccountSummaries.forEach((b) => {
    bankAccountSummariesById[b.id] = b;
  });

  // Build Talent Statements
  const talentIdsSet = new Set([
    ...Array.from(talentsById.keys()),
    ...Array.from(statementByTalentId.keys()),
    ...Array.from(talentEntriesMap.keys()),
  ]);

  const talentStatementSummaries = Array.from(talentIdsSet)
    .map((tId) => {
      const talent = talentsById.get(tId) || null;
      const st = statementByTalentId.get(tId) || null;
      const linked = talentEntriesMap.get(tId) || [];

      const talentName = talent
        ? resolveTalentName(talent)
        : st?.talentName || linked[0]?.talentName || 'Talento';
      const status = talent?.status || 'Ativo';
      const moeda = normalizeCurrencyCode(
        st?.currency || linked[0]?.currency || 'BRL'
      );

      let liquido = 0;
      let outrasEntradas = Number(st?.otherIncomes) || 0;
      let imposto = Number(st?.taxAmount) || 0;
      let saidas = 0;
      let directTalent = Number(st?.directTalent) || 0;
      let recebido = 0;
      let pendenteEntradas = 0;

      linked.forEach((entry) => {
        const billed = parseAccountingAmount(entry.amountBilled);
        const settled = parseAccountingAmount(entry.amountSettled);
        const effectiveSettled =
          entry.status === 'Pago' && settled <= 0 ? billed : settled;

        if (entry.isDirectTalent) {
          directTalent += effectiveSettled > 0 ? effectiveSettled : billed;
          return;
        }

        if (entry.type === 'entrada') {
          liquido += billed;
          recebido += effectiveSettled;
          pendenteEntradas += Math.max(0, billed - effectiveSettled);
          imposto += parseAccountingAmount(entry.taxAmount);
        } else if (entry.type === 'saida') {
          saidas += effectiveSettled > 0 ? effectiveSettled : billed;
        }
      });

      const saldoInicial = Number(st?.initialBalance) || 0;
      const pendente =
        saldoInicial +
        liquido +
        outrasEntradas -
        imposto -
        saidas -
        recebido +
        pendenteEntradas -
        liquido;
      // Simplified clear formula: available pending = initial + net + other - tax - expenses - received
      const safePendente =
        saldoInicial + liquido + outrasEntradas - imposto - saidas - recebido;

      return {
        talentId: tId,
        statementId: st?.id || tId,
        talentName,
        status,
        photoUrl: talent?.photoUrl || talent?.coverUrl || '',
        contasBancarias: extractTalentBankAccountsLabel(talent),
        periodo: st?.periodLabel || 'Período atual',
        moeda,
        saldoInicial,
        liquido,
        outrasEntradas,
        imposto,
        saidas,
        directTalent,
        recebido,
        pendente: Number.isFinite(safePendente) ? safePendente : 0,
        reconciled: Boolean(st?.reconciled || (linked.length > 0 && linked.every((e) => e.reconciled))),
        notes: st?.notes || '',
        linkedEntries: linked,
      };
    })
    .sort((a, b) => a.talentName.localeCompare(b.talentName, 'pt-BR'));

  const talentStatementSummariesById = {};
  talentStatementSummaries.forEach((item) => {
    talentStatementSummariesById[item.talentId] = item;
  });

  const projectFinancialsById = {};
  projectMap.forEach((val, key) => {
    projectFinancialsById[key] = val;
  });

  return {
    entries: normalizedEntries,
    totalsByCurrency,
    reconciledCount,
    unreconciledCount,
    bankAccountSummaries,
    bankAccountSummariesById,
    talentStatementSummaries,
    talentStatementSummariesById,
    projectFinancialsById,
  };
}

const MONTH_LABEL_TO_INDEX = {
  jan: 0,
  fev: 1,
  mar: 2,
  abr: 3,
  mai: 4,
  jun: 5,
  jul: 6,
  ago: 7,
  set: 8,
  out: 9,
  nov: 10,
  dez: 11,
};

export function computeCashFlowSeries({
  entries = [],
  year = '2026',
  month = 'Todos',
  flowType = 'Realizado',
  currency = 'BRL',
  bankAccountId = 'Todas as contas',
  showGroups = false,
} = {}) {
  const targetCurrency = normalizeCurrencyCode(currency);
  const targetYear = Number.parseInt(String(year), 10);
  const monthKey = normalizeAccountingTextKey(month);
  const targetMonthIdx =
    monthKey && monthKey !== 'todos' ? MONTH_LABEL_TO_INDEX[monthKey] ?? null : null;

  const filtered = (Array.isArray(entries) ? entries : []).filter((entry) => {
    if (!entry || entry.status === 'Cancelado' || entry.type === 'transferencia') {
      return false;
    }
    if (normalizeCurrencyCode(entry.currency) !== targetCurrency) return false;
    if (
      bankAccountId &&
      bankAccountId !== 'Todas as contas' &&
      entry.accountId !== bankAccountId &&
      entry.accountName !== bankAccountId
    ) {
      return false;
    }

    const isRealized = entry.status === 'Pago' || parseAccountingAmount(entry.amountSettled) > 0;
    if (flowType === 'Realizado' && !isRealized) return false;
    if (flowType === 'Previsto' && entry.status === 'Pago') return false;

    const dateVal = parseFlexibleAccountingDate(
      flowType === 'Realizado'
        ? entry.paymentDate || entry.referenceDate
        : entry.dueDate || entry.referenceDate
    );
    if (!dateVal) return false;
    if (Number.isFinite(targetYear) && dateVal.getFullYear() !== targetYear) return false;
    if (targetMonthIdx !== null && dateVal.getMonth() !== targetMonthIdx) return false;

    return true;
  });

  let totalIncomes = 0;
  let totalExpenses = 0;
  const groupsMap = new Map();

  filtered.forEach((entry) => {
    const amount =
      flowType === 'Realizado'
        ? parseAccountingAmount(entry.amountSettled) || parseAccountingAmount(entry.amountBilled)
        : parseAccountingAmount(entry.amountBilled);

    if (entry.type === 'entrada') totalIncomes += amount;
    else if (entry.type === 'saida') totalExpenses += amount;

    const groupKey = showGroups
      ? `${entry.type}:${entry.category || 'Outros'}`
      : `${entry.id}`;
    if (!groupsMap.has(groupKey)) {
      groupsMap.set(groupKey, {
        key: groupKey,
        type: entry.type,
        category: entry.category || 'Outros',
        subCategory: showGroups ? 'Agrupado' : entry.subCategory || 'Padrão',
        description: showGroups
          ? `${entry.category || 'Outros'} (agrupado)`
          : entry.description || entry.category || 'Lançamento',
        date: formatDateBrFromIso(
          flowType === 'Realizado'
            ? entry.paymentDate || entry.referenceDate
            : entry.dueDate || entry.referenceDate
        ),
        inflow: 0,
        outflow: 0,
        count: 0,
      });
    }
    const row = groupsMap.get(groupKey);
    if (entry.type === 'entrada') row.inflow += amount;
    else row.outflow += amount;
    row.count += 1;
  });

  return {
    rows: Array.from(groupsMap.values()),
    totalIncomes,
    totalExpenses,
    netFlow: totalIncomes - totalExpenses,
  };
}
