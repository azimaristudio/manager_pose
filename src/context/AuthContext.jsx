import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { isAdminRole, normalizeUserRole } from '../utils/roleUtils';

const AuthContext = createContext({
  user: null,
  userProfile: null,
  userRole: '',
  isAdmin: false,
  authLoading: true,
  logout: async () => {},
  updateLocalUserProfile: () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [isAdminClaim, setIsAdminClaim] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    let activeRequestId = 0;

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      const requestId = ++activeRequestId;

      if (!currentUser) {
        if (!isMounted) return;
        setUser(null);
        setUserProfile(null);
        setIsAdminClaim(false);
        setAuthLoading(false);
        return;
      }

      const baseUser = {
        uid: currentUser.uid,
        email: currentUser.email || '',
        displayName: currentUser.displayName || '',
        photoURL: currentUser.photoURL || '',
      };

      let profileData = {};
      let hasAdminClaim = false;
      try {
        const [userSnap, tokenResult] = await Promise.all([
          getDoc(doc(db, 'users', currentUser.uid)),
          currentUser.getIdTokenResult().catch(() => null),
        ]);
        if (userSnap.exists()) {
          profileData = userSnap.data() || {};
        }
        hasAdminClaim = Boolean(
          tokenResult?.claims?.admin === true ||
            isAdminRole(tokenResult?.claims?.role)
        );
      } catch (err) {
        console.warn('[Auth] Não foi possível carregar perfil estendido:', err);
      }

      if (!isMounted || requestId !== activeRequestId) return;

      const mergedUser = {
        ...profileData,
        ...baseUser,
        displayName: profileData.displayName || baseUser.displayName || '',
        photoURL: profileData.photoURL || baseUser.photoURL || '',
        email: baseUser.email || profileData.email || '',
      };

      setUserProfile(profileData);
      setUser(mergedUser);
      setIsAdminClaim(hasAdminClaim);
      setAuthLoading(false);
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const logout = async () => {
    await signOut(auth);
  };

  const updateLocalUserProfile = (patch = {}) => {
    setUserProfile((prev) => ({ ...(prev || {}), ...patch }));
    setUser((prev) =>
      prev
        ? {
            ...prev,
            ...patch,
          }
        : prev
    );
  };

  const userRole = normalizeUserRole(userProfile?.role || user?.role || '');
  const isAdmin = Boolean(
    !authLoading && user && (isAdminClaim || isAdminRole(userRole))
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        userRole,
        isAdmin,
        authLoading,
        logout,
        updateLocalUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
