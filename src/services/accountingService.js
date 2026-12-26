import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { logActivity } from './auditLogService';
import { stripEmojis } from '../utils/fichaValidation';
import {
  DEFAULT_BANK_ACCOUNT,
  isoFromFlexibleDate,
  normalizeAccountingEntry,
  normalizeBankAccount,
  normalizeCurrencyCode,
  normalizeTalentStatement,
  parseAccountingAmount,
} from '../utils/accountingLedger';

export const ACCOUNTING_ENTRIES_COLLECTION = 'accounting_entries';
export const ACCOUNTING_ACCOUNTS_COLLECTION = 'accounting_accounts';
export const ACCOUNTING_TALENT_STATEMENTS_COLLECTION = 'accounting_talent_statements';

export function formatFirestoreAccountingError(err) {
  const code = String(err?.code || '').toLowerCase();
  const message = String(err?.message || '').toLowerCase();
  const combined = `${code} ${message}`;

  if (
    combined.includes('ns_binding_aborted') ||
    combined.includes('err_blocked_by_client') ||
    combined.includes('failed to fetch') ||
    combined.includes('network') ||
    combined.includes('unavailable') ||
    combined.includes('aborted') ||
    combined.includes('cancelled') ||
    combined.includes('deadline-exceeded')
  ) {
    return 'A requisição foi bloqueada ou interrompida (possivelmente por um bloqueador de anúncios ou extensão do navegador). Desative o bloqueador para este site e tente novamente.';
  }

  if (code === 'permission-denied' || combined.includes('permission-denied')) {
    return 'Sem permissão para alterar este lançamento contábil.';
  }

  if (code === 'not-found' || combined.includes('not-found')) {
    return 'Lançamento não encontrado no banco de dados. Atualize a página e tente novamente.';
  }

  return err?.message || 'Não foi possível concluir a operação. Tente novamente.';
}

function toNormalizedAccountingError(err) {
  const normalized = new Error(formatFirestoreAccountingError(err));
  if (err?.code) normalized.code = err.code;
  if (err !== undefined) normalized.cause = err;
  return normalized;
}

function sanitizeEntryPayload(raw = {}, actor = null) {
  const type =
    raw.type === 'saida' || raw.type === 'transferencia' ? raw.type : 'entrada';
  const amountBilled = parseAccountingAmount(raw.amountBilled ?? raw.amount);
  const amountSettled = parseAccountingAmount(
    raw.amountSettled ?? raw.paidAmount ?? raw.receivedAmount
  );
  const grossAmount = parseAccountingAmount(
    raw.grossAmount ?? raw.bruto ?? amountBilled
  );
  const taxAmount = parseAccountingAmount(raw.taxAmount ?? raw.imposto);

  const actorName =
    stripEmojis(
      String(
        actor?.displayName ||
          actor?.email ||
          raw.createdBy ||
          'Usuário'
      )
    ).trim() || 'Usuário';

  return {
    type,
    entryKind: stripEmojis(
      String(
        raw.entryKind ||
          (type === 'saida'
            ? 'Despesa'
            : type === 'transferencia'
            ? 'Transferência'
            : 'Receita')
      )
    ).trim(),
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
    accountName: stripEmojis(
      String(raw.accountName || DEFAULT_BANK_ACCOUNT.name)
    ).trim(),
    targetAccountId: raw.targetAccountId ? String(raw.targetAccountId) : '',
    targetAccountName: stripEmojis(String(raw.targetAccountName || '')).trim(),
    transferDirection:
      raw.transferDirection === 'in' || raw.transferDirection === 'out'
        ? raw.transferDirection
        : '',
    transferGroupId: raw.transferGroupId ? String(raw.transferGroupId) : '',
    currency: normalizeCurrencyCode(raw.currency || 'BRL'),
    amountBilled,
    amountSettled,
    grossAmount,
    taxAmount,
    invoiceNumber: stripEmojis(String(raw.invoiceNumber || '')).trim(),
    paymentMethod: stripEmojis(
      String(raw.paymentMethod || 'Transferência Bancária')
    ).trim(),
    repeat: stripEmojis(String(raw.repeat || 'Nunca')).trim(),
    referenceDate:
      isoFromFlexibleDate(raw.referenceDate) ||
      new Date().toISOString().slice(0, 10),
    dueDate: isoFromFlexibleDate(raw.dueDate) || '',
    paymentDate: isoFromFlexibleDate(raw.paymentDate) || '',
    status: stripEmojis(String(raw.status || '')).trim(),
    attachmentName: stripEmojis(String(raw.attachmentName || '')).trim(),
    attachmentUrl: stripEmojis(String(raw.attachmentUrl || '')).trim(),
    reconciled: Boolean(raw.reconciled),
    isDirectTalent: Boolean(raw.isDirectTalent),
    isBalanceAdjustment: Boolean(raw.isBalanceAdjustment),
    balanceDelta: Number.isFinite(Number(raw.balanceDelta))
      ? Number(raw.balanceDelta)
      : 0,
    agencyId: raw.agencyId ? String(raw.agencyId) : '',
    agencyUnit: stripEmojis(String(raw.agencyUnit || 'Évora Models')).trim(),
    createdBy: actorName,
    createdByUid: actor?.uid ? String(actor.uid) : raw.createdByUid || '',
  };
}

async function safeAuditLog(payload) {
  try {
    await logActivity(payload);
  } catch (err) {
    console.warn('[Contabilidade] Falha não bloqueante ao registrar log:', err);
  }
}

export function isTransientAbortError(err) {
  const code = String(err?.code || '').toLowerCase();
  const message = String(err?.message || '').toLowerCase();
  const combined = `${code} ${message}`;
  return (
    combined.includes('ns_base_stream_closed') ||
    combined.includes('ns_binding_aborted') ||
    combined.includes('stream_closed') ||
    combined.includes('stream closed') ||
    combined.includes('aborted') ||
    combined.includes('cancelled')
  );
}

function createSafeUnsubscribe(rawUnsub, onUnsubscribe) {
  let called = false;
  return () => {
    if (called) return;
    called = true;
    if (typeof onUnsubscribe === 'function') {
      onUnsubscribe();
    }
    if (typeof rawUnsub === 'function') {
      try {
        rawUnsub();
      } catch (err) {
        if (!isTransientAbortError(err)) {
          console.warn('[Contabilidade] Erro não bloqueante ao encerrar listener:', err);
        }
      }
    }
  };
}

export function subscribeAccountingEntries(onNext, onError) {
  if (!auth.currentUser) {
    onNext([]);
    return () => {};
  }
  let unsubscribed = false;
  try {
    const q = query(
      collection(db, ACCOUNTING_ENTRIES_COLLECTION),
      orderBy('createdAt', 'desc')
    );
    const rawUnsub = onSnapshot(
      q,
      (snap) => {
        if (unsubscribed) return;
        onNext(snap.docs.map(normalizeAccountingEntry));
      },
      (err) => {
        if (unsubscribed || isTransientAbortError(err)) return;
        if (onError) onError(err);
      }
    );
    return createSafeUnsubscribe(rawUnsub, () => {
      unsubscribed = true;
    });
  } catch (err) {
    if (!unsubscribed && onError) onError(err);
    return () => {
      unsubscribed = true;
    };
  }
}

export function subscribeAccountingAccounts(onNext, onError) {
  if (!auth.currentUser) {
    onNext([]);
    return () => {};
  }
  let unsubscribed = false;
  try {
    const rawUnsub = onSnapshot(
      collection(db, ACCOUNTING_ACCOUNTS_COLLECTION),
      (snap) => {
        if (unsubscribed) return;
        onNext(snap.docs.map(normalizeBankAccount));
      },
      (err) => {
        if (unsubscribed || isTransientAbortError(err)) return;
        if (onError) onError(err);
      }
    );
    return createSafeUnsubscribe(rawUnsub, () => {
      unsubscribed = true;
    });
  } catch (err) {
    if (!unsubscribed && onError) onError(err);
    return () => {
      unsubscribed = true;
    };
  }
}

export function subscribeTalentStatements(onNext, onError) {
  if (!auth.currentUser) {
    onNext([]);
    return () => {};
  }
  let unsubscribed = false;
  try {
    const rawUnsub = onSnapshot(
      collection(db, ACCOUNTING_TALENT_STATEMENTS_COLLECTION),
      (snap) => {
        if (unsubscribed) return;
        onNext(snap.docs.map(normalizeTalentStatement));
      },
      (err) => {
        if (unsubscribed || isTransientAbortError(err)) return;
        if (onError) onError(err);
      }
    );
    return createSafeUnsubscribe(rawUnsub, () => {
      unsubscribed = true;
    });
  } catch (err) {
    if (!unsubscribed && onError) onError(err);
    return () => {
      unsubscribed = true;
    };
  }
}

export async function fetchAccountingEntriesSnapshot() {
  if (!auth.currentUser) return [];
  const snap = await getDocs(collection(db, ACCOUNTING_ENTRIES_COLLECTION));
  return snap.docs.map(normalizeAccountingEntry);
}

export async function createAccountingEntry(payload, actor = null) {
  const sanitized = sanitizeEntryPayload(payload, actor);
  const nowIso = new Date().toISOString();
  let docRef;
  try {
    docRef = await addDoc(collection(db, ACCOUNTING_ENTRIES_COLLECTION), {
      ...sanitized,
      createdAt: serverTimestamp(),
      createdAtIso: nowIso,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    throw toNormalizedAccountingError(err);
  }

  await safeAuditLog({
    action: 'accounting_created',
    talentId: sanitized.talentId || null,
    talentName: sanitized.talentName || sanitized.description || 'Contabilidade',
    details: `${sanitized.type === 'saida' ? 'Saída' : 'Entrada'} (${sanitized.category}) • ${sanitized.currency} ${sanitized.amountBilled.toFixed(2)}`,
    actorName: sanitized.createdBy,
    actorUid: actor?.uid || null,
    actorEmail: actor?.email || null,
  });

  return normalizeAccountingEntry({
    id: docRef.id,
    ...sanitized,
    createdAtIso: nowIso,
  });
}

export async function updateAccountingEntry(entryId, patch, actor = null) {
  if (!entryId) throw new Error('ID do lançamento é obrigatório.');
  const cleanPatch = {};
  Object.entries(patch || {}).forEach(([k, v]) => {
    if (v === undefined) return;
    if (typeof v === 'number' && Number.isNaN(v)) return;
    if (typeof v === 'string') cleanPatch[k] = stripEmojis(v).trim();
    else cleanPatch[k] = v;
  });

  try {
    await updateDoc(doc(db, ACCOUNTING_ENTRIES_COLLECTION, String(entryId)), {
      ...cleanPatch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    throw toNormalizedAccountingError(err);
  }

  await safeAuditLog({
    action: 'accounting_updated',
    talentId: cleanPatch.talentId || null,
    talentName: cleanPatch.talentName || cleanPatch.description || 'Contabilidade',
    details: `Lançamento atualizado (${String(entryId)})`,
    actorName: actor?.displayName || actor?.email || 'Usuário',
    actorUid: actor?.uid || null,
    actorEmail: actor?.email || null,
  });
}

export async function deleteAccountingEntry(entry, actor = null) {
  const entryId = typeof entry === 'string' ? entry : entry?.id;
  if (!entryId) throw new Error('ID do lançamento é obrigatório.');
  try {
    await deleteDoc(doc(db, ACCOUNTING_ENTRIES_COLLECTION, String(entryId)));
  } catch (err) {
    throw toNormalizedAccountingError(err);
  }

  await safeAuditLog({
    action: 'accounting_deleted',
    talentId: entry?.talentId || null,
    talentName: entry?.talentName || entry?.description || 'Contabilidade',
    details: `Lançamento excluído (${entry?.category || entryId})`,
    actorName: actor?.displayName || actor?.email || 'Usuário',
    actorUid: actor?.uid || null,
    actorEmail: actor?.email || null,
  });
}

export async function createAccountTransfer(payload, actor = null) {
  const amount = parseAccountingAmount(payload?.amount);
  if (amount <= 0) {
    throw new Error('Informe um valor válido maior que zero.');
  }
  if (!payload?.sourceAccountId || !payload?.targetAccountId) {
    throw new Error('Selecione as contas de origem e destino.');
  }
  if (String(payload.sourceAccountId) === String(payload.targetAccountId)) {
    throw new Error('A conta de destino deve ser diferente da conta de origem.');
  }

  const groupId = `xfer_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();
  const refDate = isoFromFlexibleDate(payload.date) || nowIso.slice(0, 10);
  const currency = normalizeCurrencyCode(payload.currency || 'BRL');

  const outDoc = sanitizeEntryPayload(
    {
      type: 'transferencia',
      entryKind: 'Transferência (Saída)',
      category: payload.category || 'Transferência Interna',
      subCategory: payload.subCategory || 'Padrão',
      description:
        payload.description ||
        `Transferência para ${payload.targetAccountName || 'conta destino'}`,
      notes: payload.notes || '',
      accountId: payload.sourceAccountId,
      accountName: payload.sourceAccountName,
      targetAccountId: payload.targetAccountId,
      targetAccountName: payload.targetAccountName,
      transferDirection: 'out',
      transferGroupId: groupId,
      currency,
      amountBilled: amount,
      amountSettled: amount,
      referenceDate: refDate,
      paymentDate: refDate,
      status: 'Pago',
      paymentMethod: 'Transferência Bancária',
    },
    actor
  );

  const inDoc = sanitizeEntryPayload(
    {
      type: 'transferencia',
      entryKind: 'Transferência (Entrada)',
      category: payload.category || 'Transferência Interna',
      subCategory: payload.subCategory || 'Padrão',
      description:
        payload.description ||
        `Transferência de ${payload.sourceAccountName || 'conta origem'}`,
      notes: payload.notes || '',
      accountId: payload.targetAccountId,
      accountName: payload.targetAccountName,
      targetAccountId: payload.sourceAccountId,
      targetAccountName: payload.sourceAccountName,
      transferDirection: 'in',
      transferGroupId: groupId,
      currency,
      amountBilled: amount,
      amountSettled: amount,
      referenceDate: refDate,
      paymentDate: refDate,
      status: 'Pago',
      paymentMethod: 'Transferência Bancária',
    },
    actor
  );

  const batch = writeBatch(db);
  const outRef = doc(collection(db, ACCOUNTING_ENTRIES_COLLECTION));
  const inRef = doc(collection(db, ACCOUNTING_ENTRIES_COLLECTION));

  batch.set(outRef, {
    ...outDoc,
    createdAt: serverTimestamp(),
    createdAtIso: nowIso,
    updatedAt: serverTimestamp(),
  });
  batch.set(inRef, {
    ...inDoc,
    createdAt: serverTimestamp(),
    createdAtIso: nowIso,
    updatedAt: serverTimestamp(),
  });

  await batch.commit();

  await safeAuditLog({
    action: 'accounting_transfer',
    talentName: `${payload.sourceAccountName} → ${payload.targetAccountName}`,
    details: `Transferência ${currency} ${amount.toFixed(2)}`,
    actorName: actor?.displayName || actor?.email || 'Usuário',
    actorUid: actor?.uid || null,
    actorEmail: actor?.email || null,
  });

  return [
    normalizeAccountingEntry({ id: outRef.id, ...outDoc, createdAtIso: nowIso }),
    normalizeAccountingEntry({ id: inRef.id, ...inDoc, createdAtIso: nowIso }),
  ];
}

export async function reconcileAccountingEntries(
  entryIds = [],
  reconciled = true,
  actor = null
) {
  const ids = (Array.isArray(entryIds) ? entryIds : []).filter(Boolean);
  if (ids.length === 0) return;

  const actorName =
    stripEmojis(String(actor?.displayName || actor?.email || 'Usuário')).trim() ||
    'Usuário';

  const CHUNK_SIZE = 400;
  for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
    const chunk = ids.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((id) => {
      batch.update(doc(db, ACCOUNTING_ENTRIES_COLLECTION, String(id)), {
        reconciled: Boolean(reconciled),
        reconciledAt: reconciled ? serverTimestamp() : null,
        reconciledBy: reconciled ? actorName : '',
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  }

  await safeAuditLog({
    action: 'accounting_reconciled',
    talentName: 'Conciliação Bancária',
    details: `${ids.length} lançamento(s) marcado(s) como ${
      reconciled ? 'conciliado(s)' : 'pendente(s) de conciliação'
    }`,
    actorName,
    actorUid: actor?.uid || null,
    actorEmail: actor?.email || null,
  });
}

export async function upsertBankAccount(payload, actor = null) {
  const id = payload?.id
    ? String(payload.id)
    : `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const clean = {
    name: stripEmojis(String(payload?.name || '')).trim(),
    bankName: stripEmojis(String(payload?.bankName || '')).trim(),
    agency: stripEmojis(String(payload?.agency || '')).trim(),
    accountNumber: stripEmojis(String(payload?.accountNumber || '')).trim(),
    currency: normalizeCurrencyCode(payload?.currency || 'BRL'),
    initialBalance: parseAccountingAmount(payload?.initialBalance, {
      allowNegative: true,
    }),
    isDefault: Boolean(payload?.isDefault),
    notes: stripEmojis(String(payload?.notes || '')).trim(),
    updatedAt: serverTimestamp(),
  };
  if (!clean.name) throw new Error('Informe o nome da conta bancária.');

  await setDoc(doc(db, ACCOUNTING_ACCOUNTS_COLLECTION, id), clean, {
    merge: true,
  });

  await safeAuditLog({
    action: 'accounting_updated',
    talentName: clean.name,
    details: `Conta bancária salva (${clean.currency})`,
    actorName: actor?.displayName || actor?.email || 'Usuário',
    actorUid: actor?.uid || null,
    actorEmail: actor?.email || null,
  });

  return normalizeBankAccount({ id, ...clean });
}

export async function createBalanceAdjustmentEntry(
  { accountId, accountName, currency = 'BRL', delta = 0, notes = '' },
  actor = null
) {
  const numericDelta = Number(delta);
  if (!Number.isFinite(numericDelta) || numericDelta === 0) {
    throw new Error('Informe um ajuste de saldo diferente de zero.');
  }
  const type = numericDelta > 0 ? 'entrada' : 'saida';
  const absVal = Math.abs(numericDelta);
  const entry = await createAccountingEntry(
    {
      type,
      entryKind: 'Ajuste de Saldo',
      category: 'Ajuste de Saldo',
      subCategory: 'Conciliação',
      description: notes || `Ajuste de saldo (${accountName || 'Conta'})`,
      notes,
      accountId: accountId || DEFAULT_BANK_ACCOUNT.id,
      accountName: accountName || DEFAULT_BANK_ACCOUNT.name,
      currency,
      amountBilled: absVal,
      amountSettled: absVal,
      status: 'Pago',
      paymentDate: new Date().toISOString().slice(0, 10),
      referenceDate: new Date().toISOString().slice(0, 10),
      reconciled: true,
      isBalanceAdjustment: true,
      balanceDelta: numericDelta,
    },
    actor
  );

  await safeAuditLog({
    action: 'accounting_balance_adjusted',
    talentName: accountName || 'Conta Bancária',
    details: `Ajuste de ${currency} ${numericDelta.toFixed(2)}`,
    actorName: actor?.displayName || actor?.email || 'Usuário',
    actorUid: actor?.uid || null,
    actorEmail: actor?.email || null,
  });

  return entry;
}

export async function upsertTalentStatement(payload, actor = null) {
  const talentId = String(payload?.talentId || payload?.id || '').trim();
  if (!talentId) throw new Error('Selecione um talento para o extrato.');
  const clean = {
    talentId,
    talentName: stripEmojis(String(payload?.talentName || '')).trim(),
    currency: normalizeCurrencyCode(payload?.currency || 'BRL'),
    periodLabel: stripEmojis(String(payload?.periodLabel || 'Período atual')).trim(),
    initialBalance: parseAccountingAmount(payload?.initialBalance, {
      allowNegative: true,
    }),
    taxAmount: parseAccountingAmount(payload?.taxAmount),
    otherIncomes: parseAccountingAmount(payload?.otherIncomes),
    directTalent: parseAccountingAmount(payload?.directTalent),
    notes: stripEmojis(String(payload?.notes || '')).trim(),
    reconciled: Boolean(payload?.reconciled),
    updatedAt: serverTimestamp(),
  };

  await setDoc(
    doc(db, ACCOUNTING_TALENT_STATEMENTS_COLLECTION, talentId),
    clean,
    { merge: true }
  );

  await safeAuditLog({
    action: 'accounting_updated',
    talentId,
    talentName: clean.talentName || 'Talento',
    details: `Extrato de talento atualizado (${clean.periodLabel})`,
    actorName: actor?.displayName || actor?.email || 'Usuário',
    actorUid: actor?.uid || null,
    actorEmail: actor?.email || null,
  });

  return normalizeTalentStatement({ id: talentId, ...clean });
}

export async function importAccountingBatch({
  targetType,
  rows = [],
  actor = null,
}) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Nenhuma linha válida selecionada para importação.');
  }

  const nowIso = new Date().toISOString();
  const CHUNK_SIZE = 400;
  let importedCount = 0;

  if (targetType === 'extratos-talentos') {
    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const chunk = rows.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((row) => {
        const docId = String(
          row.talentId ||
            `ext_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
        );
        batch.set(
          doc(db, ACCOUNTING_TALENT_STATEMENTS_COLLECTION, docId),
          {
            talentId: docId,
            talentName: stripEmojis(String(row.talentName || 'Talento')).trim(),
            currency: normalizeCurrencyCode(row.currency || 'BRL'),
            periodLabel: stripEmojis(String(row.periodLabel || 'Importado')).trim(),
            initialBalance: parseAccountingAmount(row.initialBalance, {
              allowNegative: true,
            }),
            taxAmount: parseAccountingAmount(row.taxAmount),
            otherIncomes: parseAccountingAmount(row.otherIncomes),
            directTalent: parseAccountingAmount(row.directTalent),
            notes: stripEmojis(String(row.notes || '')).trim(),
            reconciled: Boolean(row.reconciled),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        importedCount += 1;
      });
      await batch.commit();
    }
  } else {
    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const chunk = rows.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((row) => {
        const sanitized = sanitizeEntryPayload(row, actor);
        const ref = doc(collection(db, ACCOUNTING_ENTRIES_COLLECTION));
        batch.set(ref, {
          ...sanitized,
          createdAt: serverTimestamp(),
          createdAtIso: nowIso,
          updatedAt: serverTimestamp(),
        });
        importedCount += 1;
      });
      await batch.commit();
    }
  }

  await safeAuditLog({
    action: 'accounting_imported',
    talentName: `Importação (${targetType})`,
    details: `${importedCount} registro(s) importado(s) via Excel/CSV`,
    actorName: actor?.displayName || actor?.email || 'Usuário',
    actorUid: actor?.uid || null,
    actorEmail: actor?.email || null,
  });

  return importedCount;
}
