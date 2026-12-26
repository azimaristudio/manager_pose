import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { stripEmojis } from '../utils/fichaValidation';
import { sanitizeDashboardLayout } from '../components/dashboard/dashboardWidgetRegistry';

const STORAGE_PREFIX = 'pose_manager_dashboard_layout_v1';

export function normalizeWorkspaceLayoutKey(workspaceName = 'evora_models') {
  const cleaned = stripEmojis(String(workspaceName || 'evora_models'))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  return cleaned || 'evora_models';
}

export function getDashboardLayoutStorageKey(uid, workspaceName) {
  const safeUid = String(uid || 'anon').trim() || 'anon';
  const workspaceKey = normalizeWorkspaceLayoutKey(workspaceName);
  return `${STORAGE_PREFIX}:${safeUid}:${workspaceKey}`;
}

export function readLocalDashboardLayout(uid, workspaceName) {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const key = getDashboardLayoutStorageKey(uid, workspaceName);
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.widgets)) {
      return null;
    }
    return sanitizeDashboardLayout(parsed);
  } catch {
    return null;
  }
}

export function writeLocalDashboardLayout(uid, workspaceName, layout) {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    const key = getDashboardLayoutStorageKey(uid, workspaceName);
    const sanitized = sanitizeDashboardLayout(layout);
    window.localStorage.setItem(key, JSON.stringify(sanitized));
    return true;
  } catch {
    return false;
  }
}

export async function readFirestoreDashboardLayout(
  uid,
  workspaceName,
  userProfile = null
) {
  const workspaceKey = normalizeWorkspaceLayoutKey(workspaceName);
  const fromProfile = userProfile?.dashboardLayouts?.[workspaceKey];
  if (fromProfile && Array.isArray(fromProfile.widgets)) {
    return sanitizeDashboardLayout(fromProfile);
  }

  if (!uid || !auth.currentUser) return null;

  try {
    const snap = await getDoc(doc(db, 'users', String(uid)));
    if (!snap.exists()) return null;
    const data = snap.data() || {};
    const remote = data.dashboardLayouts?.[workspaceKey];
    if (!remote || !Array.isArray(remote.widgets)) return null;
    return sanitizeDashboardLayout(remote);
  } catch (err) {
    console.warn('[DashboardLayout] Falha ao ler layout remoto:', err);
    return null;
  }
}

export async function saveFirestoreDashboardLayout(uid, workspaceName, layout) {
  if (!uid || !auth.currentUser) return false;
  const workspaceKey = normalizeWorkspaceLayoutKey(workspaceName);
  const sanitized = sanitizeDashboardLayout(layout);

  try {
    await setDoc(
      doc(db, 'users', String(uid)),
      {
        dashboardLayouts: {
          [workspaceKey]: sanitized,
        },
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch (err) {
    console.warn('[DashboardLayout] Falha ao salvar layout no Firestore:', err);
    return false;
  }
}
