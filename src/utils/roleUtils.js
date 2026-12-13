import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

export const ADMIN_ROLE_VALUES = [
  'admin',
  'Admin',
  'ADMIN',
  'administrador',
  'Administrador',
  'ADMINISTRADOR',
  'owner',
  'Owner',
  'OWNER',
];

const ADMIN_ROLE_SET = new Set(['admin', 'administrador', 'owner']);

export function normalizeUserRole(role) {
  if (typeof role !== 'string') return '';
  return role.trim();
}

export function isAdminRole(role) {
  const normalized = normalizeUserRole(role).toLowerCase();
  return normalized ? ADMIN_ROLE_SET.has(normalized) : false;
}

/**
 * Verifies whether the currently authenticated Firebase user has Administrator
 * privileges via Auth custom claims OR Firestore `users/{uid}.role`.
 * Strictly fails closed (`false`) on missing auth or errors.
 */
export async function verifyCurrentUserIsAdmin() {
  const currentUser = auth.currentUser;
  if (!currentUser) return false;

  try {
    const tokenResult = await currentUser
      .getIdTokenResult()
      .catch(() => null);
    if (
      tokenResult?.claims?.admin === true ||
      isAdminRole(tokenResult?.claims?.role)
    ) {
      return true;
    }

    const userSnap = await getDoc(doc(db, 'users', currentUser.uid));
    if (userSnap.exists()) {
      const data = userSnap.data() || {};
      return isAdminRole(data.role);
    }
  } catch {
    return false;
  }

  return false;
}
