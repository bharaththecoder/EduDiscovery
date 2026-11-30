import React, { createContext, useContext, useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithCredential,
  GoogleAuthProvider,
  signOut,
  updateProfile
} from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, googleProvider, db, isFirestoreReady } from '@/services/firebase';

// ─── Types ────────────────────────────────────────────────────
export interface AppUser {
  id: string;
  email: string | null;
  name: string;
  photoURL: string | null;
  bio?: string;
  city?: string;
  tags?: string[];
  isNewUser?: boolean;
  quizResults?: {
    answers: Record<string, string>;
    topMatches: { id: string; name: string; match: number }[];
    completedAt: string;
    skipped?: boolean;
  };
  [key: string]: unknown;
}

interface AuthContextType {
  currentUser: AppUser | null;
  loading: boolean;
  profileLoaded: boolean;
  signup: (email: string, password: string, name: string) => Promise<unknown>;
  login: (email: string, password: string) => Promise<unknown>;
  logout: () => Promise<void>;
  loginWithGoogle: () => Promise<unknown>;
  updateUserDoc: (data: Record<string, unknown>) => Promise<void>;
  profileStrength: number;
}

const defaultAuthContext: AuthContextType = {
  currentUser: null,
  loading: false,
  profileLoaded: false,
  signup: async () => {},
  login: async () => {},
  logout: async () => {},
  loginWithGoogle: async () => {},
  updateUserDoc: async () => {},
  profileStrength: 0,
};

const AuthContext = createContext<AuthContextType>(defaultAuthContext);

export const useAuth = (): AuthContextType => {
  try {
    const ctx = useContext(AuthContext);
    return ctx || defaultAuthContext;
  } catch (err) {
    console.warn('[useAuth] Context resolution fallback:', err);
    return defaultAuthContext;
  }
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileLoaded, setProfileLoaded] = useState(false);

  // Listen to Firebase auth state changes
  useEffect(() => {
    if (!auth) {
      setLoading(false);
      setProfileLoaded(true);
      return;
    }

    let unsubscribeFirestore: (() => void) | null = null;
    let timeout: NodeJS.Timeout | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubscribeFirestore) {
        unsubscribeFirestore();
        unsubscribeFirestore = null;
      }
      if (timeout) {
        clearTimeout(timeout);
        timeout = null;
      }

      if (user) {
        const baseUser: AppUser = {
          id: user.uid,
          email: user.email,
          name: user.displayName || (user.email?.split('@')[0] ?? 'Scholar'),
          photoURL: user.photoURL || null,
        };

        // Immediately set base user so UI can start rendering if needed
        setProfileLoaded(false);
        setCurrentUser(baseUser);

        if (isFirestoreReady(db)) {
          try {
            const userDocRef = doc(db, 'users', user.uid);

            unsubscribeFirestore = onSnapshot(userDocRef, {
              next: (docSnap) => {
                if (docSnap.exists()) {
                  const docData = docSnap.data();
                  setCurrentUser({
                    ...baseUser,
                    ...docData,
                  } as AppUser);

                  // Sync Firestore quizResults down to localStorage for instant cross-device cache
                  if (docData?.quizResults?.completedAt) {
                    try {
                      localStorage.setItem('edudiscovery_quiz_completed', 'true');
                      if (docData.quizResults.answers && Object.keys(docData.quizResults.answers).length > 0) {
                        localStorage.setItem('edudiscovery_quiz_answers', JSON.stringify(docData.quizResults.answers));
                      }
                    } catch {
                      // Ignore localStorage quota/privacy mode errors
                    }
                  }
                } else {
                  setCurrentUser(baseUser);
                  // Seed document asynchronously without blocking
                  setDoc(userDocRef, {
                    name: baseUser.name,
                    email: baseUser.email,
                    bio: 'Aspiring Engineer • AP Student',
                    tags: ["Early Action", "Stem Scholar"],
                    isNewUser: true,
                    updatedAt: new Date().toISOString()
                  }, { merge: true }).catch(err => {
                    console.warn("[Auth] Error seeding user doc:", err);
                  });
                }
                setProfileLoaded(true);
                setLoading(false);
              },
              error: (err) => {
                console.warn("[Auth] Firestore user doc error:", err);
                setProfileLoaded(true);
                setLoading(false);
              }
            });
          } catch (err) {
            console.warn("[Auth] Failed to attach firestore listener:", err);
            setProfileLoaded(true);
            setLoading(false);
          }
        } else {
          // Firestore not available/ready: continue with authenticated baseUser
          setProfileLoaded(true);
          setLoading(false);
        }

        // Fail-safe: if Firestore hasn't responded in 600ms, stop loading
        timeout = setTimeout(() => {
          setLoading(false);
        }, 600);

      } else {
        setCurrentUser(null);
        setProfileLoaded(false);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeFirestore) {
        (unsubscribeFirestore as () => void)();
      }
      if (timeout) {
        clearTimeout(timeout);
      }
    };
  }, []);

  const signup = React.useCallback(async (email: string, password: string, name: string) => {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      if (userCredential.user) {
        await updateProfile(userCredential.user, { displayName: name });
      }
      return userCredential.user;
    } catch (error) {
      throw error;
    }
  }, []);

  const login = React.useCallback(async (email: string, password: string) => {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      return userCredential.user;
    } catch (error) {
      throw error;
    }
  }, []);

  const loginWithGoogle = React.useCallback(async () => {
    // 1. Native Android / iOS APK Shell via @capacitor-firebase/authentication
    if (Capacitor.isNativePlatform()) {
      try {
        const result = await FirebaseAuthentication.signInWithGoogle();
        const idToken = result.credential?.idToken;

        if (idToken) {
          // Connect native credential back to Web Firebase Auth so onAuthStateChanged,
          // Firestore permissions, and reactive user state stay perfectly in sync
          const credential = GoogleAuthProvider.credential(idToken);
          const userCredential = await signInWithCredential(auth, credential);
          return userCredential.user;
        }

        // Fallback if plugin directly authenticated native user
        if (result.user) {
          return result.user;
        }

        throw new Error('Google Sign-In completed but no credential was returned.');
      } catch (nativeError: any) {
        console.error('[Auth] Native Google Sign-In error:', nativeError);
        // If user cancelled the picker dialog or closed it
        if (
          nativeError?.message?.includes('cancelled') ||
          nativeError?.message?.includes('16') || // Sign-in was cancelled
          nativeError?.code === '16'
        ) {
          throw new Error('Google sign-in was cancelled.');
        }
        // If Google Play Services or SHA-1 is missing in Firebase Console
        if (
          nativeError?.message?.includes('10') || // DEVELOPER_ERROR / SHA-1 mismatch
          nativeError?.message?.includes('12500') ||
          nativeError?.code === '10'
        ) {
          throw new Error(
            'Google Sign-In configuration error (SHA-1 fingerprint needed in Firebase Console). Please use Email & Password in the meantime.'
          );
        }
        throw new Error(nativeError?.message || 'Google sign-in failed. Please try with Email & Password.');
      }
    }

    // 2. Web Browser Environment
    try {
      googleProvider.setCustomParameters({
        prompt: "select_account"
      });
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (error: any) {
      console.error("Google login error:", error);
      // Helpful diagnostic message for storage-partitioned environments (e.g. Brave Shields / Private Mode)
      if (
        error?.code === 'auth/popup-blocked' ||
        error?.code === 'auth/cancelled-popup-request' ||
        error?.message?.includes('missing initial state') ||
        error?.message?.includes('sessionStorage')
      ) {
        throw new Error(
          'Sign-in was blocked by your browser privacy shields or popup blocker. If using Brave or private mode, please temporarily disable Shields for this site or sign in using email & password.'
        );
      }
      throw error;
    }
  }, []);

  const logout = React.useCallback(async () => {
    try {
      if (Capacitor.isNativePlatform()) {
        try {
          await FirebaseAuthentication.signOut();
        } catch (e) {
          console.warn("[Auth] Native sign out warning:", e);
        }
      }
      await signOut(auth);
    } catch (error) {
      console.error("Logout Error:", error);
    }
  }, []);

  const updateUserDoc = React.useCallback(async (data: Record<string, unknown>) => {
    if (!currentUser) return;
    setCurrentUser(prev => prev ? ({ ...prev, ...data }) : null);
    if (!isFirestoreReady(db)) {
      return;
    }
    try {
      const userDocRef = doc(db, 'users', currentUser.id);
      await setDoc(userDocRef, { ...data, updatedAt: new Date().toISOString() }, { merge: true });
    } catch (error) {
      console.error("[Auth] Error updating user doc:", error);
      throw error;
    }
  }, [currentUser]);

  const calculateProfileStrength = (user: AppUser | null) => {
    if (!user) return 0;
    let score = 30;
    if (user.photoURL) score += 20;
    if (user.bio && user.bio !== 'Aspiring Engineer • AP Student') score += 15;
    if (user.city) score += 10;
    if (user.tags && user.tags.length > 2) score += 10;
    if (user.quizResults) score += 15;
    return Math.min(score, 100);
  };

  const value: AuthContextType = React.useMemo(() => ({
    currentUser,
    loading,
    profileLoaded,
    signup,
    login,
    logout,
    loginWithGoogle,
    updateUserDoc,
    profileStrength: calculateProfileStrength(currentUser),
  }), [currentUser, loading, profileLoaded, signup, login, logout, loginWithGoogle, updateUserDoc]);

  return (
    <AuthContext.Provider value={value}>
      {loading ? (
        <div style={{
          position: 'fixed',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg)',
          gap: '16px',
          zIndex: 9999,
          margin: 0,
          padding: '20px',
          textAlign: 'center',
          boxSizing: 'border-box',
          overflow: 'hidden'
        }}>
          <div style={{
            width: '40px', height: '40px', border: '3px solid var(--primary-light)',
            borderTopColor: 'var(--primary)', borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }} />
          <p style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text-muted)', margin: 0 }}>Initializing EduDiscovery...</p>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      ) : children}
    </AuthContext.Provider>
  );
};
