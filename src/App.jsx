import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Loader2 } from 'lucide-react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
} from 'react-router-dom';
import Login from './components/Login';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';
import AddTalent from './components/AddTalent';
import BackgroundJobs from './components/BackgroundJobs';
import Contacts from './components/Contacts';
import AddContact from './components/AddContact';
import ProjectsList from './components/projects/ProjectsList';
import MyAccount from './components/MyAccount';
import { lazyWithRetry } from './utils/lazyWithRetry';

const CompoMakeEditor = lazyWithRetry(
  () => import('./components/CompoMakeEditor'),
  'compomake'
);
const AccountingLayout = lazyWithRetry(
  () => import('./components/accounting/AccountingLayout'),
  'accounting'
);
const WebmailLayout = lazyWithRetry(
  () => import('./components/webmail/WebmailLayout'),
  'webmail'
);
const CalendarView = lazyWithRetry(
  () => import('./components/calendar/CalendarView'),
  'calendar'
);
const StatisticsLayout = lazyWithRetry(
  () => import('./components/statistics/StatisticsLayout'),
  'statistics'
);
const Suporte = lazyWithRetry(() => import('./pages/Suporte'), 'suporte');
const Aplicativo = lazyWithRetry(
  () => import('./pages/Aplicativo'),
  'aplicativo'
);

function LazyModuleFallback() {
  return (
    <div className="w-full min-h-[320px] flex items-center justify-center p-6">
      <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#141417] border border-[#27272A] text-xs font-medium text-[#A1A1AA]">
        <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />
        <span>Carregando módulo...</span>
      </div>
    </div>
  );
}
import SettingsLayout from './components/settings/SettingsLayout';
import Dashboard from './pages/Dashboard';
import Talentos from './pages/Talentos';
import Pacotes from './pages/Pacotes';
import PacotePublico from './pages/PacotePublico';
import FichaOnline from './pages/FichaOnline';
import AtualizarPolas from './pages/AtualizarPolas';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { PendingActionsContext } from './context/PendingActionsContext';
import { MediaTrashContext } from './context/MediaTrashContext';
import { AccountingProvider } from './context/AccountingContext';
import { TalentSettingsProvider } from './context/TalentSettingsContext';
import MediaTrashModal from './components/MediaTrashModal';
import ErrorBoundary from './components/ErrorBoundary';
import { auth } from './firebase';
import {
  purgeExpiredDeletedTalents,
  subscribeToTalents,
} from './services/talentsService';
import { subscribeToPendingTalentUpdates } from './services/talentUpdatesService';
import { subscribePackages } from './services/packagesService';
import {
  purgeExpiredTrashMedia,
  subscribeToMediaTrash,
} from './services/mediaTrashService';
import {
  ACTIVE_AGENCY_DEFAULT,
  collectAgencyContractsAndAlerts,
} from './utils/talentContractsUtils';
import {
  EMPTY_CONTACTS_DATA,
  subscribeToContacts,
  saveContactToFirestore,
  deleteContactFromFirestore,
  updateContactBookerInFirestore,
} from './services/contactsService';
import { subscribeProjects } from './services/projectsService';
import { subscribeToCalendarEvents } from './services/calendarEventsService';
import {
  buildAgencyNotifications,
  countUnreadNotifications,
  getLocalTodayIso,
  getReadNotificationsStorageKey,
  parseLocalDateSafe,
  readStoredReadNotificationIds,
  writeStoredReadNotificationIds,
} from './utils/agencyNotificationsUtils';

function AppRoutes() {
  const navigate = useNavigate();
  const { user, isAdmin, authLoading } = useAuth();
  const [talents, setTalents] = useState([]);
  const [talentsLoading, setTalentsLoading] = useState(true);
  const [talentsError, setTalentsError] = useState(null);
  const [pendingUpdates, setPendingUpdates] = useState([]);
  const [pendingUpdatesLoading, setPendingUpdatesLoading] = useState(true);
  const [activePackages, setActivePackages] = useState([]);
  const [allPackages, setAllPackages] = useState([]);
  const [trashItems, setTrashItems] = useState([]);
  const [trashLoading, setTrashLoading] = useState(true);
  const [isTrashOpen, setIsTrashOpen] = useState(false);
  const [contactsData, setContactsData] = useState(EMPTY_CONTACTS_DATA);
  const [contactsLoading, setContactsLoading] = useState(true);
  const [projects, setProjects] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [todayIso, setTodayIso] = useState(() => getLocalTodayIso());
  const [readNotificationIds, setReadNotificationIds] = useState(() =>
    readStoredReadNotificationIds(user?.uid)
  );

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    if (!user || !auth.currentUser) {
      setTalents([]);
      setTalentsError(null);
      setTalentsLoading(false);
      return undefined;
    }

    setTalentsLoading(true);
    setTalentsError(null);

    const unsubscribe = subscribeToTalents(
      (items) => {
        setTalents(Array.isArray(items) ? items : []);
        setTalentsLoading(false);
        setTalentsError(null);
      },
      (err) => {
        console.error('Erro ao carregar talentos do Firestore:', err);
        setTalentsError(err);
        setTalentsLoading(false);
      }
    );
    return () => unsubscribe();
  }, [user?.uid, authLoading]);

  useEffect(() => {
    if (
      !authLoading &&
      user?.uid &&
      auth.currentUser &&
      isAdmin &&
      Array.isArray(talents) &&
      talents.length > 0
    ) {
      purgeExpiredDeletedTalents(talents, { isAdmin });
    }
  }, [talents, isAdmin, user?.uid, authLoading]);

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    if (!user || !auth.currentUser) {
      setTrashItems([]);
      setTrashLoading(false);
      return undefined;
    }

    setTrashLoading(true);
    const unsubscribe = subscribeToMediaTrash(
      (items) => {
        const list = Array.isArray(items) ? items : [];
        setTrashItems(list);
        setTrashLoading(false);
        purgeExpiredTrashMedia(list);
      },
      (err) => {
        console.error('Erro ao carregar Lixeira de mídias:', err);
        setTrashLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid, authLoading]);

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    if (!user || !auth.currentUser) {
      setContactsData(EMPTY_CONTACTS_DATA);
      setContactsLoading(false);
      return undefined;
    }

    setContactsLoading(true);
    const unsubscribe = subscribeToContacts(
      (grouped) => {
        setContactsData(
          grouped && !Array.isArray(grouped) ? grouped : EMPTY_CONTACTS_DATA
        );
        setContactsLoading(false);
      },
      (err) => {
        console.error('Erro ao carregar contatos do Firestore:', err);
        setContactsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid, authLoading]);

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    if (!user || !auth.currentUser) {
      setPendingUpdates([]);
      setPendingUpdatesLoading(false);
      return undefined;
    }

    setPendingUpdatesLoading(true);
    const unsubscribe = subscribeToPendingTalentUpdates(
      (items) => {
        setPendingUpdates(Array.isArray(items) ? items : []);
        setPendingUpdatesLoading(false);
      },
      (err) => {
        console.error('Erro ao carregar atualizações pendentes:', err);
        setPendingUpdatesLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid, authLoading]);

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    if (!user || !auth.currentUser) {
      setActivePackages([]);
      setAllPackages([]);
      return undefined;
    }

    const unsubscribe = subscribePackages(
      (items, split) => {
        setAllPackages(Array.isArray(items) ? items : []);
        setActivePackages(Array.isArray(split?.active) ? split.active : []);
      },
      (err) => {
        console.error('Erro ao carregar pacotes:', err);
      },
      { includeDeleted: true }
    );

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [user?.uid, authLoading]);

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    if (!user || !auth.currentUser) {
      setProjects([]);
      return undefined;
    }

    const unsubscribe = subscribeProjects(
      (items) => {
        setProjects(Array.isArray(items) ? items : []);
      },
      (err) => {
        console.error('Erro ao carregar projetos:', err);
      }
    );

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [user?.uid, authLoading]);

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    if (!user || !auth.currentUser) {
      setCalendarEvents([]);
      return undefined;
    }

    const unsubscribe = subscribeToCalendarEvents(
      (items) => {
        setCalendarEvents(Array.isArray(items) ? items : []);
      },
      (err) => {
        console.error('Erro ao carregar eventos do calendário:', err);
      }
    );

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [user?.uid, authLoading]);

  useEffect(() => {
    const syncLocalDay = () => {
      const nextIso = getLocalTodayIso();
      setTodayIso((prev) => (prev === nextIso ? prev : nextIso));
    };

    const intervalId = window.setInterval(syncLocalDay, 60 * 1000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncLocalDay();
      }
    };

    window.addEventListener('focus', syncLocalDay);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncLocalDay);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    setReadNotificationIds(readStoredReadNotificationIds(user?.uid));
  }, [user?.uid]);

  useEffect(() => {
    const storageKey = getReadNotificationsStorageKey(user?.uid);
    const handleStorage = (event) => {
      if (event.key === storageKey) {
        setReadNotificationIds(readStoredReadNotificationIds(user?.uid));
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [user?.uid]);

  const markNotificationRead = useCallback(
    (notificationId) => {
      const normalizedId = String(notificationId || '').trim();
      if (!normalizedId) return;
      setReadNotificationIds((prev) => {
        if (prev.has(normalizedId)) return prev;
        const next = new Set(prev);
        next.add(normalizedId);
        return writeStoredReadNotificationIds(user?.uid, next);
      });
    },
    [user?.uid]
  );

  const activeTalents = useMemo(
    () =>
      (Array.isArray(talents) ? talents : []).filter(
        (t) => Boolean(t) && t.isDeleted !== true
      ),
    [talents]
  );

  const deletedTalentIds = useMemo(
    () =>
      new Set(
        (Array.isArray(talents) ? talents : [])
          .filter((t) => Boolean(t) && t.isDeleted === true && t.id != null)
          .map((t) => String(t.id))
      ),
    [talents]
  );

  const pendingActionsValue = useMemo(() => {
    const activePendingUpdates = pendingUpdates.filter((item) => {
      if (!item?.talentId) return true;
      return !deletedTalentIds.has(String(item.talentId));
    });

    const pendingUpdatesByTalentId = {};
    activePendingUpdates.forEach((item) => {
      if (item?.talentId) {
        pendingUpdatesByTalentId[item.talentId] =
          (pendingUpdatesByTalentId[item.talentId] || 0) + 1;
      }
    });

    const standByTalents = activeTalents.filter(
      (t) => String(t?.status || '').trim().toLowerCase() === 'stand by'
    );
    const standByCount = standByTalents.length;
    const pendingPolasCount = activePendingUpdates.length;
    const evaluatedPackages = activePackages.filter(
      (p) => p?.needsBookerReview === true && p?.isDeleted !== true
    );
    const evaluatedPackagesCount = evaluatedPackages.length;
    const contractsSummary = collectAgencyContractsAndAlerts(
      activeTalents,
      ACTIVE_AGENCY_DEFAULT
    );

    const localReferenceDate = parseLocalDateSafe(todayIso) || new Date();
    const notificationsBundle = buildAgencyNotifications({
      standByTalents,
      activePendingUpdates,
      evaluatedPackages,
      contractAlerts: contractsSummary.alertContracts,
      activeTalents,
      deletedTalentIds,
      calendarEvents,
      now: localReferenceDate,
    });

    const agencyNotifications = notificationsBundle.notifications;
    const notificationsCount = countUnreadNotifications(
      agencyNotifications,
      readNotificationIds
    );

    const markAllNotificationsRead = () => {
      if (agencyNotifications.length === 0) return;
      setReadNotificationIds((prev) => {
        const next = new Set(prev);
        let changed = false;
        agencyNotifications.forEach((item) => {
          if (item?.id && !next.has(item.id)) {
            next.add(item.id);
            changed = true;
          }
        });
        if (!changed) return prev;
        return writeStoredReadNotificationIds(user?.uid, next);
      });
    };

    return {
      pendingUpdates,
      activePendingUpdates,
      pendingUpdatesLoading,
      pendingUpdatesByTalentId,
      standByTalents,
      evaluatedPackages,
      agencyContracts: contractsSummary.allContracts,
      permanenciaContracts: contractsSummary.permanenciaContracts,
      internacionalContracts: contractsSummary.internacionalContracts,
      contractAlerts: contractsSummary.alertContracts,
      contractAlertsCount: contractsSummary.totalAlertsCount,
      activeContractsCount: contractsSummary.activeContractsCount,
      standByCount,
      pendingPolasCount,
      evaluatedPackagesCount,
      totalPendingCount: standByCount + pendingPolasCount,
      todayBirthdayEvents: notificationsBundle.todayBirthdayEvents,
      todayFlightEvents: notificationsBundle.todayFlightEvents,
      agencyNotifications,
      readNotificationIds,
      markNotificationRead,
      markAllNotificationsRead,
      notificationsTotalCount: agencyNotifications.length,
      notificationsCount,
    };
  }, [
    pendingUpdates,
    pendingUpdatesLoading,
    deletedTalentIds,
    activeTalents,
    activePackages,
    calendarEvents,
    todayIso,
    readNotificationIds,
    markNotificationRead,
    user?.uid,
  ]);

  const mediaTrashValue = useMemo(
    () => ({
      trashItems,
      trashCount: trashItems.length,
      trashLoading,
      isTrashOpen,
      openTrash: () => setIsTrashOpen(true),
      closeTrash: () => setIsTrashOpen(false),
    }),
    [trashItems, trashLoading, isTrashOpen]
  );

  const handleTalentCreated = (savedTalent) => {
    if (!savedTalent?.id) return;
    setTalents((prev) =>
      prev.some((t) => t.id === savedTalent.id)
        ? prev
        : [savedTalent, ...prev]
    );
  };

  const handleTalentUpdated = (updatedTalent) => {
    if (!updatedTalent?.id) return;
    setTalents((prev) =>
      prev.some((t) => String(t.id) === String(updatedTalent.id))
        ? prev.map((t) =>
            String(t.id) === String(updatedTalent.id) ? updatedTalent : t
          )
        : [updatedTalent, ...prev]
    );
  };

  const handleTalentsDeleted = (deletedIds = []) => {
    if (!Array.isArray(deletedIds) || deletedIds.length === 0) return;
    const deletedSet = new Set(deletedIds.map(String));
    setTalents((prev) => prev.filter((t) => !deletedSet.has(String(t.id))));
  };

  const handleTalentStatusUpdated = (talentId, newStatus) => {
    if (!talentId) return;
    setTalents((prev) =>
      prev.map((t) =>
        String(t.id) === String(talentId)
          ? {
              ...t,
              status: newStatus,
              overview: {
                ...t.overview,
                info: {
                  ...t.overview?.info,
                  status: newStatus,
                },
              },
            }
          : t
      )
    );
  };

  const handleSaveContact = async (groupKey, contactObj, options = {}) => {
    const targetGroup = groupKey || 'fornecedores';
    const isEdit = Boolean(options?.isEdit);
    const previousContacts = contactsData;

    if (isEdit && contactObj?.id) {
      setContactsData((prev) => {
        const cleaned = {
          clientes: (prev.clientes || []).filter((c) => c.id !== contactObj.id),
          fornecedores: (prev.fornecedores || []).filter(
            (c) => c.id !== contactObj.id
          ),
          outros: (prev.outros || []).filter((c) => c.id !== contactObj.id),
        };
        return {
          ...cleaned,
          [targetGroup]: [...cleaned[targetGroup], { ...contactObj, group: targetGroup }],
        };
      });
    }

    try {
      const saved = await saveContactToFirestore(targetGroup, contactObj, {
        isEdit,
      });
      if (!isEdit) {
        setContactsData((prev) => {
          const list = prev[targetGroup] || [];
          const exists = list.some((c) => c.id === saved.id);
          return {
            ...prev,
            [targetGroup]: exists ? list : [...list, saved],
          };
        });
      }
      return saved;
    } catch (error) {
      setContactsData(previousContacts);
      throw error;
    }
  };

  const handleDeleteContact = async (groupKey, contactId) => {
    const targetGroup = groupKey || 'fornecedores';
    const previousContacts = contactsData;

    setContactsData((prev) => ({
      ...prev,
      clientes: (prev.clientes || []).filter((c) => c.id !== contactId),
      fornecedores: (prev.fornecedores || []).filter((c) => c.id !== contactId),
      outros: (prev.outros || []).filter((c) => c.id !== contactId),
      [targetGroup]: (prev[targetGroup] || []).filter((c) => c.id !== contactId),
    }));

    try {
      await deleteContactFromFirestore(contactId);
    } catch (error) {
      setContactsData(previousContacts);
      throw error;
    }
  };

  const handleUpdateContactBooker = async (groupKey, contactId, newBooker) => {
    const previousContacts = contactsData;
    setContactsData((prev) => ({
      ...prev,
      [groupKey]: (prev[groupKey] || []).map((c) =>
        c.id === contactId ? { ...c, booker: newBooker } : c
      ),
    }));

    try {
      await updateContactBookerInFirestore(contactId, newBooker);
    } catch (error) {
      setContactsData(previousContacts);
      throw error;
    }
  };

  return (
    <PendingActionsContext.Provider value={pendingActionsValue}>
      <MediaTrashContext.Provider value={mediaTrashValue}>
        <AccountingProvider talents={activeTalents} projects={projects}>
          <div className="relative min-h-screen">
          <Routes>
        {/* Rota Inicial (/): Protegida — exibe Dashboard se autenticado ou redireciona para /login */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <Dashboard
                  talents={talents}
                  packages={activePackages}
                  allPackages={allPackages}
                  isLoading={talentsLoading}
                  updatesLoading={pendingUpdatesLoading}
                  error={talentsError}
                  onTalentsDeleted={handleTalentsDeleted}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/dashboard): Painel Operacional Principal */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <Dashboard
                  talents={talents}
                  packages={activePackages}
                  allPackages={allPackages}
                  isLoading={talentsLoading}
                  updatesLoading={pendingUpdatesLoading}
                  error={talentsError}
                  onTalentsDeleted={handleTalentsDeleted}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/talentos): Listagem Principal de Talentos */}
        <Route
          path="/talentos"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <Talentos
                  talents={activeTalents}
                  packages={activePackages}
                  isLoading={talentsLoading}
                  error={talentsError}
                  onOpenAddTalent={() => navigate('/talentos/novo')}
                  onTalentsDeleted={handleTalentsDeleted}
                  onTalentStatusUpdated={handleTalentStatusUpdated}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/talentos/novo): Cadastro de Talentos */}
        <Route
          path="/talentos/novo"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <AddTalent
                  talents={activeTalents}
                  onBackToList={() => navigate('/talentos')}
                  onTalentCreated={handleTalentCreated}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/talentos/editar/:id): Edição de Talento */}
        <Route
          path="/talentos/editar/:id"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <AddTalent
                  talents={activeTalents}
                  onBackToList={() => navigate('/talentos')}
                  onTalentCreated={handleTalentCreated}
                  onTalentUpdated={handleTalentUpdated}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/contatos): Módulo de Contatos */}
        <Route
          path="/contatos"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <Contacts
                  contactsData={contactsData}
                  onUpdateContactBooker={handleUpdateContactBooker}
                  isLoading={contactsLoading}
                  talents={activeTalents}
                  talentsLoading={talentsLoading}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/contatos/novo): Cadastro e Edição de Contatos */}
        <Route
          path="/contatos/novo"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <AddContact
                  onSaveContact={handleSaveContact}
                  onDeleteContact={handleDeleteContact}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rotas (/webmail e /webmail/:section): Módulo de Envios */}
        <Route
          path="/webmail"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <Suspense fallback={<LazyModuleFallback />}>
                  <WebmailLayout
                    talents={activeTalents}
                    contactsData={contactsData}
                  />
                </Suspense>
              </AppLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/webmail/packages"
          element={
            <ProtectedRoute>
              <Navigate to="/pacotes" replace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/webmail/:section"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <Suspense fallback={<LazyModuleFallback />}>
                  <WebmailLayout
                    talents={activeTalents}
                    contactsData={contactsData}
                  />
                </Suspense>
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/projetos): Listagem de Projetos */}
        <Route
          path="/projetos"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <ProjectsList
                  talents={activeTalents}
                  packages={activePackages}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/projetos/:id): Detalhes do Projeto */}
        <Route
          path="/projetos/:id"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <ProjectsList
                  talents={activeTalents}
                  packages={activePackages}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/calendario): Calendário Operacional */}
        <Route
          path="/calendario"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                calendarLightMode={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <Suspense fallback={<LazyModuleFallback />}>
                  <CalendarView talents={activeTalents} />
                </Suspense>
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/pacotes): Pacotes de Casting para Clientes */}
        <Route
          path="/pacotes"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <Pacotes talents={activeTalents} />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/pacotes/novo): Novo Pacote de Casting */}
        <Route
          path="/pacotes/novo"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <Pacotes talents={activeTalents} autoOpenCreate={true} />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/estatisticas): Estatísticas e Rankings */}
        <Route
          path="/estatisticas"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <Suspense fallback={<LazyModuleFallback />}>
                  <StatisticsLayout
                    talents={activeTalents}
                    contactsData={contactsData}
                    packages={activePackages}
                    projects={projects}
                    workspaceName="Évora Models"
                  />
                </Suspense>
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/contabilidade): Módulo de Contabilidade */}
        <Route
          path="/contabilidade"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <Suspense fallback={<LazyModuleFallback />}>
                  <AccountingLayout
                    talents={activeTalents}
                    contactsData={contactsData}
                  />
                </Suspense>
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/minha-conta): Minha Conta / Configurações de Perfil */}
        <Route
          path="/minha-conta"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <MyAccount />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/configuracoes): Módulo de Configurações */}
        <Route
          path="/configuracoes"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <SettingsLayout talents={activeTalents} />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/compomake): Editor do CompoMake */}
        <Route
          path="/compomake"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <ErrorBoundary variant="route" resetKey="compomake">
                  <Suspense fallback={<LazyModuleFallback />}>
                    <CompoMakeEditor talents={activeTalents} />
                  </Suspense>
                </ErrorBoundary>
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/background-jobs): Trabalhos em Segundo Plano */}
        <Route
          path="/background-jobs"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <BackgroundJobs />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/suporte): Central de Suporte */}
        <Route
          path="/suporte"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <ErrorBoundary variant="route" resetKey="suporte">
                  <Suspense fallback={<LazyModuleFallback />}>
                    <Suporte />
                  </Suspense>
                </ErrorBoundary>
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/aplicativo): Acesso Mobile / Instalação PWA */}
        <Route
          path="/aplicativo"
          element={
            <ProtectedRoute>
              <AppLayout
                hideSidebar={true}
                hideSubHeader={true}
                customTalents={activeTalents}
                onOpenAddTalent={() => navigate('/talentos/novo')}
              >
                <ErrorBoundary variant="route" resetKey="aplicativo">
                  <Suspense fallback={<LazyModuleFallback />}>
                    <Aplicativo />
                  </Suspense>
                </ErrorBoundary>
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Rota (/login): Tela de Autenticação */}
        <Route path="/login" element={<Login />} />

        {/* Rota Pública (/ficha-online): Auto-cadastro de talentos sem autenticação */}
        <Route path="/ficha-online" element={<FichaOnline />} />

        {/* Rotas Públicas (/atualizar-polas): Atualização semanal de Medidas & Polas */}
        <Route path="/atualizar-polas" element={<AtualizarPolas />} />
        <Route path="/atualizar-polas/:talentId" element={<AtualizarPolas />} />

        {/* Rota Pública (/pacote/:token): Visualização de Pacotes para Clientes */}
        <Route path="/pacote/:token" element={<PacotePublico />} />

        {/* Fallback para rotas desconhecidas */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      <ErrorBoundary
        variant="modal"
        isOpen={isTrashOpen}
        resetKey={isTrashOpen ? 'trash-open' : 'trash-closed'}
        onReset={() => setIsTrashOpen(false)}
      >
        <MediaTrashModal
          isOpen={isTrashOpen}
          onClose={() => setIsTrashOpen(false)}
          talents={talents}
        />
      </ErrorBoundary>
      </div>
        </AccountingProvider>
      </MediaTrashContext.Provider>
    </PendingActionsContext.Provider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
        <TalentSettingsProvider>
          <ErrorBoundary>
            <AppRoutes />
          </ErrorBoundary>
        </TalentSettingsProvider>
      </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
