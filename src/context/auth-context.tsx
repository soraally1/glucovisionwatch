import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

import { isFirebaseConfigured } from '@/config/env';
import { authService, SignInInput, SignUpInput } from '@/services/auth-service';
import { getFirebaseServices } from '@/services/firebase-client';
import {
  BiologicalSex,
  DiabetesType,
  GlucoseUnit,
  UserProfile,
} from '@/types/glucovision';

interface AuthContextValue {
  user: UserProfile | null;
  isInitializing: boolean;
  isSubmitting: boolean;
  firebaseConfigured: boolean;
  signIn: (input: SignInInput) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
  updateUnitPreference: (unit: GlucoseUnit) => void;
  updateMedicalProfile: (updates: {
    displayName: string;
    age: number;
    biologicalSex: BiologicalSex;
    diabetesType: DiabetesType;
    skinToneFitzpatrick: number;
    avatarB64?: string | null;
    unitPreference?: GlucoseUnit;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const firebaseConfigured = isFirebaseConfigured();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isInitializing, setIsInitializing] = useState(firebaseConfigured);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const profileUnsubRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const fb = getFirebaseServices();
    if (!fb) {
      return;
    }

    const unsubscribeAuth = onAuthStateChanged(fb.auth, async (fbUser) => {
      if (profileUnsubRef.current) {
        profileUnsubRef.current();
        profileUnsubRef.current = null;
      }

      try {
        if (fbUser) {
          const fallbackName = fbUser.displayName ?? fbUser.email?.split('@')[0] ?? 'Pengguna';
          const fallbackEmail = fbUser.email ?? '';
          const profile = await authService.fetchOrCreateFirestoreProfile(
            fbUser.uid,
            fallbackEmail,
            fallbackName
          );
          setUser(profile);

          // Live-sync user profile flags (e.g. when isDeveloper is toggled in Firestore Console)
          const userRef = doc(fb.db, 'users', fbUser.uid);
          profileUnsubRef.current = onSnapshot(
            userRef,
            (snap) => {
              if (!snap.exists()) return;
              const data = snap.data() as Record<string, unknown>;
              setUser((prev) =>
                authService.mapFirestoreUserDoc(
                  fbUser.uid,
                  data,
                  fallbackEmail,
                  prev?.displayName ?? fallbackName,
                  prev?.createdAt ?? new Date().toISOString()
                )
              );
            },
            () => {
              // Ignore transient snapshot listener errors; initial fetch already populated profile
            }
          );
        } else {
          setUser(null);
        }
      } catch {
        setUser(null);
      } finally {
        setIsInitializing(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (profileUnsubRef.current) {
        profileUnsubRef.current();
        profileUnsubRef.current = null;
      }
    };
  }, []);

  const signIn = async (input: SignInInput) => {
    setIsSubmitting(true);
    try {
      const profile = await authService.signIn(input);
      setUser(profile);
    } finally {
      setIsSubmitting(false);
    }
  };

  const signUp = async (input: SignUpInput) => {
    setIsSubmitting(true);
    try {
      const profile = await authService.signUp(input);
      setUser(profile);
    } finally {
      setIsSubmitting(false);
    }
  };

  const signOut = async () => {
    setIsSubmitting(true);
    try {
      await authService.signOut();
      setUser(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getIdToken = useCallback(async (forceRefresh = false): Promise<string> => {
    return authService.getIdToken(forceRefresh);
  }, []);

  const updateUnitPreference = (unit: GlucoseUnit) => {
    setUser((prev) => (prev ? { ...prev, unitPreference: unit } : prev));
  };

  const updateMedicalProfile = async (updates: {
    displayName: string;
    age: number;
    biologicalSex: BiologicalSex;
    diabetesType: DiabetesType;
    skinToneFitzpatrick: number;
    avatarB64?: string | null;
    unitPreference?: GlucoseUnit;
  }) => {
    if (!user) return;
    setIsSubmitting(true);
    try {
      const updated = await authService.updateMedicalProfile(user, updates);
      setUser(updated);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isInitializing,
        isSubmitting,
        firebaseConfigured,
        signIn,
        signUp,
        signOut,
        getIdToken,
        updateUnitPreference,
        updateMedicalProfile,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
