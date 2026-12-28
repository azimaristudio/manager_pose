import { createContext, useContext } from 'react';

const DEFAULT_PENDING_ACTIONS = {
  pendingUpdates: [],
  activePendingUpdates: [],
  pendingUpdatesLoading: false,
  pendingUpdatesByTalentId: {},
  standByTalents: [],
  evaluatedPackages: [],
  agencyContracts: [],
  permanenciaContracts: [],
  internacionalContracts: [],
  contractAlerts: [],
  contractAlertsCount: 0,
  activeContractsCount: 0,
  standByCount: 0,
  pendingPolasCount: 0,
  evaluatedPackagesCount: 0,
  totalPendingCount: 0,
  todayBirthdayEvents: [],
  todayFlightEvents: [],
  agencyNotifications: [],
  readNotificationIds: new Set(),
  markNotificationRead: () => {},
  markAllNotificationsRead: () => {},
  notificationsTotalCount: 0,
  notificationsCount: 0,
};

export const PendingActionsContext = createContext(DEFAULT_PENDING_ACTIONS);

export function usePendingActions() {
  return useContext(PendingActionsContext) || DEFAULT_PENDING_ACTIONS;
}
