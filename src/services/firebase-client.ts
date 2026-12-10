import AsyncStorage from '@react-native-async-storage/async-storage';
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import { Auth, getAuth, initializeAuth, Persistence } from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';

import { ENV, isFirebaseConfigured } from '@/config/env';

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

let cachedServices: FirebaseServices | null = null;

export function getFirebaseServices(): FirebaseServices | null {
  if (!isFirebaseConfigured()) {
    return null;
  }

  if (cachedServices) {
    return cachedServices;
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(ENV.firebase);

  let auth: Auth;
  if (Platform.OS === 'web') {
    auth = getAuth(app);
  } else {
    try {
      const rnModule = firebaseAuth as typeof firebaseAuth & {
        getReactNativePersistence?: (storage: typeof AsyncStorage) => Persistence;
      };
      if (typeof rnModule.getReactNativePersistence === 'function') {
        auth = initializeAuth(app, {
          persistence: rnModule.getReactNativePersistence(AsyncStorage),
        });
      } else {
        auth = getAuth(app);
      }
    } catch {
      auth = getAuth(app);
    }
  }

  const db = getFirestore(app);
  cachedServices = { app, auth, db };
  return cachedServices;
}
