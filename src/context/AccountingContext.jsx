import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from './AuthContext';
import { auth } from '../firebase';
import {
  createAccountTransfer,
  createAccountingEntry,
  createBalanceAdjustmentEntry,
  deleteAccountingEntry,
  importAccountingBatch,
  isTransientAbortError,
  reconcileAccountingEntries,
  subscribeAccountingAccounts,
  subscribeAccountingEntries,
  subscribeTalentStatements,
  updateAccountingEntry,
  upsertBankAccount,
  upsertTalentStatement,
} from '../services/accountingService';
import {
  computeAccountingLedger,
  normalizeAccountingEntry,
} from '../utils/accountingLedger';

const AccountingContext = createContext(null);

function safeUnsubscribe(fn) {
  if (typeof fn !== 'function') return;
  try {
    fn();
  } catch {
    // Ignore teardown errors when closing Firestore listeners
  }
}

export function AccountingProvider({
  children,
  talents = [],
  projects = [],
}) {
  const { user, authLoading } = useAuth();
  const [entries, setEntries] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [talentStatements, setTalentStatements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const unsubsRef = useRef([]);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    unsubsRef.current.forEach(safeUnsubscribe);
    unsubsRef.current = [];

    if (authLoading) return undefined;
    if (!user || !auth.currentUser) {
      setEntries([]);
      setAccounts([]);
      setTalentStatements([]);
      setLoading(false);
      setError(null);
      return undefined;
    }

    let isActive = true;
    setLoading(true);
    setError(null);

    const unsubEntries = subscribeAccountingEntries(
      (items) => {
        if (!isActive) return;
        setEntries(Array.isArray(items) ? items : []);
        setLoading(false);
      },
      (err) => {
        if (!isActive || isTransientAbortError(err)) return;
        console.error('[AccountingContext] Erro ao assinar lançamentos:', err);
        setError(err);
        setLoading(false);
      }
    );

    const unsubAccounts = subscribeAccountingAccounts(
      (items) => {
        if (!isActive) return;
        setAccounts(Array.isArray(items) ? items : []);
      },
      (err) => {
        if (!isActive || isTransientAbortError(err)) return;
        console.error('[AccountingContext] Erro ao assinar contas:', err);
      }
    );

    const unsubStatements = subscribeTalentStatements(
      (items) => {
        if (!isActive) return;
        setTalentStatements(Array.isArray(items) ? items : []);
      },
      (err) => {
        if (!isActive || isTransientAbortError(err)) return;
        console.error('[AccountingContext] Erro ao assinar extratos:', err);
      }
    );

    const activeUnsubs = [unsubEntries, unsubAccounts, unsubStatements];
    unsubsRef.current = activeUnsubs;

    return () => {
      isActive = false;
      activeUnsubs.forEach(safeUnsubscribe);
      if (unsubsRef.current === activeUnsubs) {
        unsubsRef.current = [];
      }
    };
  }, [user?.uid, authLoading]);

  const ledger = useMemo(
    () =>
      computeAccountingLedger({
        entries,
        accounts,
        talentStatements,
        talents,
        projects,
      }),
    [entries, accounts, talentStatements, talents, projects]
  );

  const addEntry = useCallback(
    async (payload) => {
      const tempId = `opt_${Date.now()}`;
      const optimistic = normalizeAccountingEntry({
        id: tempId,
        ...payload,
        createdAtIso: new Date().toISOString(),
      });
      let prevEntries = null;
      setEntries((curr) => {
        prevEntries = curr;
        return [optimistic, ...curr];
      });
      try {
        const saved = await createAccountingEntry(payload, user);
        if (!isMountedRef.current) return saved;
        setEntries((curr) =>
          curr.map((item) => (item.id === tempId ? saved : item))
        );
        return saved;
      } catch (err) {
        if (isMountedRef.current && prevEntries) setEntries(prevEntries);
        throw err;
      }
    },
    [user]
  );

  const editEntry = useCallback(
    async (entryId, patch) => {
      let prevEntry = null;
      setEntries((curr) =>
        curr.map((item) => {
          if (item.id !== entryId) return item;
          prevEntry = item;
          return normalizeAccountingEntry({ ...item, ...patch, id: entryId });
        })
      );
      try {
        await updateAccountingEntry(entryId, patch, user);
      } catch (err) {
        if (isMountedRef.current && prevEntry) {
          setEntries((curr) =>
            curr.map((item) => (item.id === entryId ? prevEntry : item))
          );
        }
        throw err;
      }
    },
    [user]
  );

  const removeEntry = useCallback(
    async (entry) => {
      const entryId = typeof entry === 'string' ? entry : entry?.id;
      let prevEntries = null;
      setEntries((curr) => {
        prevEntries = curr;
        return curr.filter((item) => item.id !== entryId);
      });
      try {
        await deleteAccountingEntry(entry, user);
      } catch (err) {
        if (isMountedRef.current && prevEntries) setEntries(prevEntries);
        throw err;
      }
    },
    [user]
  );

  const addTransfer = useCallback(
    async (payload) => {
      const created = await createAccountTransfer(payload, user);
      return created;
    },
    [user]
  );

  const toggleReconcile = useCallback(
    async (entryIds, reconciled) => {
      const idSet = new Set((Array.isArray(entryIds) ? entryIds : []).map(String));
      let prevEntries = null;
      setEntries((curr) => {
        prevEntries = curr;
        return curr.map((item) =>
          idSet.has(String(item.id))
            ? { ...item, reconciled: Boolean(reconciled) }
            : item
        );
      });
      try {
        await reconcileAccountingEntries(entryIds, reconciled, user);
      } catch (err) {
        if (isMountedRef.current && prevEntries) setEntries(prevEntries);
        throw err;
      }
    },
    [user]
  );

  const saveAccount = useCallback(
    async (payload) => upsertBankAccount(payload, user),
    [user]
  );

  const adjustAccountBalance = useCallback(
    async (payload) => createBalanceAdjustmentEntry(payload, user),
    [user]
  );

  const saveTalentStatement = useCallback(
    async (payload) => upsertTalentStatement(payload, user),
    [user]
  );

  const importBatch = useCallback(
    async ({ targetType, rows }) =>
      importAccountingBatch({ targetType, rows, actor: user }),
    [user]
  );

  const value = useMemo(
    () => ({
      entries,
      accounts: ledger.bankAccountSummaries,
      rawAccounts: accounts,
      talentStatements,
      ledger,
      loading,
      error,
      addEntry,
      editEntry,
      removeEntry,
      addTransfer,
      toggleReconcile,
      saveAccount,
      adjustAccountBalance,
      saveTalentStatement,
      importBatch,
    }),
    [
      entries,
      accounts,
      talentStatements,
      ledger,
      loading,
      error,
      addEntry,
      editEntry,
      removeEntry,
      addTransfer,
      toggleReconcile,
      saveAccount,
      adjustAccountBalance,
      saveTalentStatement,
      importBatch,
    ]
  );

  return (
    <AccountingContext.Provider value={value}>
      {children}
    </AccountingContext.Provider>
  );
}

export function useAccounting() {
  const ctx = useContext(AccountingContext);
  if (!ctx) {
    return {
      entries: [],
      accounts: [],
      rawAccounts: [],
      talentStatements: [],
      ledger: computeAccountingLedger(),
      loading: false,
      error: null,
      addEntry: async () => {},
      editEntry: async () => {},
      removeEntry: async () => {},
      addTransfer: async () => {},
      toggleReconcile: async () => {},
      saveAccount: async () => {},
      adjustAccountBalance: async () => {},
      saveTalentStatement: async () => {},
      importBatch: async () => 0,
    };
  }
  return ctx;
}
