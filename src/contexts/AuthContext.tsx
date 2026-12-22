import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth, googleProvider, testConnection } from '../lib/firebase';
import {
  checkIsAdminDoc,
  createUserAccountDocuments,
  CreateAccountProfileInput,
  getUserPrivateInfo,
  getUserProfile,
} from '../lib/profileService';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  UserPrivateInfo,
  UserProfile,
} from '../types/connectly';
import { useTheme } from './ThemeContext';

export type ToastTone = 'info' | 'success' | 'error';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
}

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  profileLoading: boolean;
  profileError: string | null;
  isAdmin: boolean;
  isOffline: boolean;
  needsVerification: boolean;
  needsProfileSetup: boolean;
  toasts: ToastItem[];
  notify: (message: string, tone?: ToastTone) => void;
  dismissToast: (id: string) => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (displayName: string, email: string, password: string) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  logout: () => Promise<void>;
  reloadProfileData: () => Promise<void>;
  completeProfileSetup: (
    input: Omit<CreateAccountProfileInput, 'uid' | 'email'>,
  ) => Promise<void>;
  setProfileState: (next: UserProfile) => void;
  setPrivateInfoState: (next: UserPrivateInfo) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { setTheme } = useTheme();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    [],
  );

  // Startup Firestore connectivity test per firebase-integration-rpc skill
  useEffect(() => {
    let active = true;
    testConnection().then((res) => {
      if (active && res.offline) {
        setIsOffline(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const loadUserRecords = useCallback(
    async (firebaseUser: User) => {
      if (!firebaseUser.emailVerified) {
        setProfile(null);
        setPrivateInfo(null);
        setIsAdmin(false);
        setProfileLoading(false);
        setProfileError(null);
        return;
      }

      setProfileLoading(true);
      setProfileError(null);
      try {
        const [prof, priv, adminDocExists] = await Promise.all([
          getUserProfile(firebaseUser.uid),
          getUserPrivateInfo(firebaseUser.uid),
          checkIsAdminDoc(firebaseUser.uid),
        ]);
        setProfile(prof);
        setPrivateInfo(priv);
        setIsAdmin(
          firebaseUser.emailVerified &&
            (firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL || adminDocExists),
        );
        if (priv?.themePreference) {
          setTheme(priv.themePreference);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load your profile.';
        setProfileError(msg);
      } finally {
        setProfileLoading(false);
      }
    },
    [setTheme],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        void loadUserRecords(firebaseUser);
      } else {
        setProfile(null);
        setPrivateInfo(null);
        setIsAdmin(false);
        setProfileError(null);
        setProfileLoading(false);
      }
    });
    return unsubscribe;
  }, [loadUserRecords]);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerWithEmail = async (displayName: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 80) });
    }
    await sendEmailVerification(cred.user);
    notify('Verification email sent. Please verify your inbox to continue.', 'success');
  };

  const sendResetEmail = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerification = async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    notify('A fresh verification link has been sent to your email.', 'success');
  };

  const refreshAuthUser = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const updated = auth.currentUser;
    if (updated) {
      // Force fresh ID token so email_verified claim updates immediately in Firestore rules
      await updated.getIdToken(true);
      setUser({ ...updated } as User);
      await loadUserRecords(updated);
      return updated.emailVerified;
    }
    return false;
  };

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
    setPrivateInfo(null);
    setIsAdmin(false);
    notify('Signed out of CONNECTLY.', 'info');
  };

  const reloadProfileData = async () => {
    if (!auth.currentUser) return;
    await loadUserRecords(auth.currentUser);
  };

  const completeProfileSetup = async (
    input: Omit<CreateAccountProfileInput, 'uid' | 'email'>,
  ) => {
    if (!auth.currentUser) throw new Error('You must be signed in to complete setup.');
    const created = await createUserAccountDocuments({
      ...input,
      uid: auth.currentUser.uid,
      email: auth.currentUser.email || '',
    });
    if (input.displayName.trim() && auth.currentUser.displayName !== input.displayName.trim()) {
      await updateProfile(auth.currentUser, { displayName: input.displayName.trim() }).catch(() => {});
    }
    setProfile(created.profile);
    setPrivateInfo(created.privateInfo);
    setTheme(created.privateInfo.themePreference);
    notify(`Welcome to CONNECTLY, @${created.profile.username}.`, 'success');
  };

  const needsVerification = Boolean(user && !user.emailVerified);
  const needsProfileSetup = Boolean(
    user && user.emailVerified && !profileLoading && !profile && !profileError,
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        privateInfo,
        profileLoading,
        profileError,
        isAdmin,
        isOffline,
        needsVerification,
        needsProfileSetup,
        toasts,
        notify,
        dismissToast,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendResetEmail,
        resendVerification,
        refreshAuthUser,
        logout,
        reloadProfileData,
        completeProfileSetup,
        setProfileState: setProfile,
        setPrivateInfoState: setPrivateInfo,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
