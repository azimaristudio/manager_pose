import {
  normalizeCurrencyCode,
  parseAccountingAmount,
  parseFlexibleAccountingDate,
} from './accountingLedger.js';

export const FINANCIAL_PERIOD_OPTIONS = [
  { id: '1m', label: '1 mês', shortLabel: '1M' },
  { id: '3m', label: '3 meses', shortLabel: '3M' },
  { id: '6m', label: '6 meses', shortLabel: '6M' },
  { id: '1y', label: '1 ano', shortLabel: '1A' },
];

const PT_BR_MONTHS_SHORT = [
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

function toStartOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatDayMonthBr(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '—';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

function resolveValidReferenceDate(raw) {
  const parsed = parseFlexibleAccountingDate(raw);
  if (parsed && !Number.isNaN(parsed.getTime())) {
    return toStartOfDay(parsed);
  }
  return toStartOfDay(new Date());
}

export function formatCompactCurrency(value, currency = 'BRL') {
  const num = Number.isFinite(Number(value)) ? Number(value) : 0;
  const code = normalizeCurrencyCode(currency);
  const symbol = code === 'USD' ? '$' : code === 'EUR' ? '€' : 'R$';
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';

  if (abs >= 1000000) {
    return `${sign}${symbol} ${(abs / 1000000).toFixed(1).replace('.', ',')}M`;
  }
  if (abs >= 1000) {
    return `${sign}${symbol} ${(abs / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return `${sign}${symbol} ${abs.toFixed(0)}`;
}

function buildWeeklyBuckets(refDate) {
  // 4 contiguous 7-day buckets covering the 28-day window ending on refDate
  const endAnchor = toStartOfDay(refDate);
  const buckets = [];

  for (let i = 3; i >= 0; i -= 1) {
    const bucketEnd = new Date(
      endAnchor.getFullYear(),
      endAnchor.getMonth(),
      endAnchor.getDate() - i * 7
    );
    const bucketStart = new Date(
      bucketEnd.getFullYear(),
      bucketEnd.getMonth(),
      bucketEnd.getDate() - 6
    );
    const weekNumber = 4 - i;
    buckets.push({
      key: `w-${bucketStart.getTime()}`,
      label: `Sem ${weekNumber}`,
      fullLabel: `${formatDayMonthBr(bucketStart)} – ${formatDayMonthBr(bucketEnd)}`,
      startDate: bucketStart,
      endDate: new Date(
        bucketEnd.getFullYear(),
        bucketEnd.getMonth(),
        bucketEnd.getDate(),
        23,
        59,
        59,
        999
      ),
      incomes: 0,
      expenses: 0,
      pendingIncomes: 0,
      net: 0,
      count: 0,
    });
  }

  return buckets;
}

function buildMonthlyBuckets(refDate, monthCount) {
  const buckets = [];
  const baseYear = refDate.getFullYear();
  const baseMonth = refDate.getMonth();

  for (let i = monthCount - 1; i >= 0; i -= 1) {
    const startDate = new Date(baseYear, baseMonth - i, 1);
    const endDate = new Date(
      startDate.getFullYear(),
      startDate.getMonth() + 1,
      0,
      23,
      59,
      59,
      999
    );
    const monthShort = PT_BR_MONTHS_SHORT[startDate.getMonth()];
    const yearShort = String(startDate.getFullYear()).slice(-2);
    buckets.push({
      key: `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}`,
      label: monthCount > 6 ? monthShort : `${monthShort}/${yearShort}`,
      fullLabel: `${monthShort}/${startDate.getFullYear()}`,
      startDate,
      endDate,
      incomes: 0,
      expenses: 0,
      pendingIncomes: 0,
      net: 0,
      count: 0,
    });
  }

  return buckets;
}

function resolveEntryDateAndAmount(entry, flowType) {
  if (!entry || typeof entry !== 'object') {
    return { date: null, amount: 0, include: false };
  }
  if (entry.status === 'Cancelado' || entry.type === 'transferencia') {
    return { date: null, amount: 0, include: false };
  }

  const billed = parseAccountingAmount(entry.amountBilled ?? entry.amount);
  const settled = parseAccountingAmount(
    entry.amountSettled ?? entry.paidAmount ?? entry.receivedAmount
  );

  if (flowType === 'Realizado') {
    const isRealized = entry.status === 'Pago' || settled > 0;
    if (!isRealized) return { date: null, amount: 0, include: false };
    const date = parseFlexibleAccountingDate(
      entry.paymentDate || entry.referenceDate || entry.dueDate || entry.createdAtIso
    );
    const amount = entry.isBalanceAdjustment
      ? Math.abs(Number(entry.balanceDelta) || settled || billed)
      : settled > 0
      ? settled
      : billed;
    return { date, amount, include: Boolean(date) };
  }

  if (flowType === 'Previsto') {
    if (entry.status === 'Pago') {
      return { date: null, amount: 0, include: false };
    }
    const date = parseFlexibleAccountingDate(
      entry.dueDate || entry.referenceDate || entry.createdAtIso
    );
    const amount = entry.isBalanceAdjustment
      ? Math.abs(Number(entry.balanceDelta) || billed)
      : billed;
    return { date, amount, include: Boolean(date) };
  }

  // 'all'
  const date = parseFlexibleAccountingDate(
    entry.paymentDate || entry.referenceDate || entry.dueDate || entry.createdAtIso
  );
  const amount = entry.isBalanceAdjustment
    ? Math.abs(Number(entry.balanceDelta) || settled || billed)
    : billed;
  return { date, amount, include: Boolean(date) };
}

/**
 * Aggregates accounting ledger entries into chronological buckets for 1m / 3m / 6m / 1y.
 * Future hook: `compareYearOverYear` is accepted so a prior-year overlay can be added
 * without changing callers.
 */
export function aggregateFinancialTimeSeries({
  entries = [],
  period = '6m',
  currency = 'BRL',
  flowType = 'all',
  referenceDate = new Date(),
  compareYearOverYear = false,
} = {}) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const targetCurrency = normalizeCurrencyCode(currency);
  const refDate = resolveValidReferenceDate(referenceDate);
  const normalizedPeriod = ['1m', '3m', '6m', '1y'].includes(period)
    ? period
    : '6m';

  const buckets =
    normalizedPeriod === '1m'
      ? buildWeeklyBuckets(refDate)
      : normalizedPeriod === '3m'
      ? buildMonthlyBuckets(refDate, 3)
      : normalizedPeriod === '1y'
      ? buildMonthlyBuckets(refDate, 12)
      : buildMonthlyBuckets(refDate, 6);

  const windowStartMs = buckets[0]?.startDate?.getTime() ?? 0;
  const windowEndMs = buckets[buckets.length - 1]?.endDate?.getTime() ?? 0;

  let totalIncomes = 0;
  let totalExpenses = 0;
  let totalPendingIncomes = 0;
  let maxValue = 0;
  let hasData = false;

  safeEntries.forEach((entry) => {
    if (!entry || typeof entry !== 'object') return;
    if (normalizeCurrencyCode(entry.currency || 'BRL') !== targetCurrency) {
      return;
    }

    const { date, amount, include } = resolveEntryDateAndAmount(entry, flowType);

    if (
      entry.type === 'entrada' &&
      !entry.isBalanceAdjustment &&
      entry.status !== 'Cancelado'
    ) {
      const billed = parseAccountingAmount(entry.amountBilled ?? entry.amount);
      const settled = parseAccountingAmount(
        entry.amountSettled ?? entry.paidAmount ?? entry.receivedAmount
      );
      const effectiveSettled =
        entry.status === 'Pago' && settled <= 0 ? billed : settled;
      const pending = Math.max(0, billed - effectiveSettled);

      if (pending > 0) {
        const pendingDate =
          flowType === 'Realizado'
            ? parseFlexibleAccountingDate(
                entry.dueDate || entry.referenceDate || entry.createdAtIso
              )
            : date ||
              parseFlexibleAccountingDate(
                entry.dueDate || entry.referenceDate || entry.createdAtIso
              );
        if (pendingDate) {
          const pendingMs = pendingDate.getTime();
          if (pendingMs >= windowStartMs && pendingMs <= windowEndMs) {
            const pendingBucket = buckets.find(
              (b) =>
                pendingMs >= b.startDate.getTime() &&
                pendingMs <= b.endDate.getTime()
            );
            if (pendingBucket) {
              pendingBucket.pendingIncomes += pending;
              totalPendingIncomes += pending;
            }
          }
        }
      }
    }

    if (!include || !date || !Number.isFinite(amount) || amount <= 0) return;

    const ms = date.getTime();
    if (ms < windowStartMs || ms > windowEndMs) return;

    const bucket = buckets.find(
      (b) => ms >= b.startDate.getTime() && ms <= b.endDate.getTime()
    );
    if (!bucket) return;

    if (entry.type === 'entrada') {
      bucket.incomes += amount;
      bucket.count += 1;
    } else if (entry.type === 'saida') {
      bucket.expenses += amount;
      bucket.count += 1;
    }
  });

  buckets.forEach((b) => {
    b.net = b.incomes - b.expenses;
    totalIncomes += b.incomes;
    totalExpenses += b.expenses;
    if (b.incomes > maxValue) maxValue = b.incomes;
    if (b.expenses > maxValue) maxValue = b.expenses;
    if (b.count > 0 || b.incomes > 0 || b.expenses > 0) {
      hasData = true;
    }
  });

  const firstLabel = buckets[0]?.fullLabel || '';
  const lastLabel = buckets[buckets.length - 1]?.fullLabel || '';
  const rangeLabel =
    firstLabel && lastLabel && firstLabel !== lastLabel
      ? `${firstLabel} – ${lastLabel}`
      : firstLabel;

  // Placeholder for future YoY comparison without rendering unfinished UI
  const comparisonBuckets = compareYearOverYear ? null : null;

  return {
    period: normalizedPeriod,
    currency: targetCurrency,
    flowType,
    buckets,
    totals: {
      incomes: totalIncomes,
      expenses: totalExpenses,
      pendingIncomes: totalPendingIncomes,
      net: totalIncomes - totalExpenses,
    },
    maxValue: Math.max(maxValue, 1),
    hasData,
    rangeLabel,
    comparisonBuckets,
  };
}
