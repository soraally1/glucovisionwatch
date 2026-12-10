import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

import { isFirebaseConfigured } from '@/config/env';
import { getFirebaseServices } from '@/services/firebase-client';
import {
  BiologicalSex,
  DiabetesType,
  GlucoseUnit,
  UserProfile,
} from '@/types/glucovision';

export interface SignInInput {
  email: string;
  password: string;
}

export interface SignUpInput {
  displayName: string;
  email: string;
  password: string;
  age: number;
  biologicalSex: BiologicalSex;
  diabetesType: DiabetesType;
  skinToneFitzpatrick: number;
  unitPreference: GlucoseUnit;
  consentResearchData: boolean;
}

function mapFirestoreUserDoc(
  uid: string,
  data: Record<string, unknown>,
  fallbackEmail: string,
  fallbackName: string,
  nowIso: string
): UserProfile {
  return {
    uid,
    email: String(data.email ?? fallbackEmail),
    displayName: String(data.display_name ?? fallbackName),
    age: Number(data.age ?? 25),
    biologicalSex: (data.biological_sex as BiologicalSex) ?? 'M',
    diabetesType: (data.diabetes_type as DiabetesType) ?? 'NONE',
    skinToneFitzpatrick: Number(data.skin_tone_fitzpatrick ?? 3),
    calibrationCount: Number(data.calibration_count ?? 0),
    isDeveloper: data.isDeveloper === true,
    avatarB64: typeof data.avatar_b64 === 'string' ? data.avatar_b64 : null,
    unitPreference: (data.unit_preference as GlucoseUnit) ?? 'mg/dL',
    consentResearchData: Boolean(data.consent_research_data ?? true),
    authMode: 'firebase',
    createdAt: String(data.created_at ?? nowIso),
    updatedAt: String(data.updated_at ?? nowIso),
  };
}

export const authService = {
  isFirebaseActive(): boolean {
    return isFirebaseConfigured();
  },

  async getIdToken(forceRefresh = false): Promise<string> {
    const fb = getFirebaseServices();
    if (!fb) {
      throw new Error('Firebase belum dikonfigurasi di .env.local.');
    }
    if (!fb.auth.currentUser) {
      throw new Error('Sesi Firebase tidak aktif. Silakan masuk kembali.');
    }
    return fb.auth.currentUser.getIdToken(forceRefresh);
  },

  async fetchOrCreateFirestoreProfile(
    uid: string,
    email: string,
    fallbackName: string,
    overrides?: Partial<SignUpInput>
  ): Promise<UserProfile> {
    const fb = getFirebaseServices();
    if (!fb) {
      throw new Error('Firebase belum dikonfigurasi di .env.local.');
    }

    const nowIso = new Date().toISOString();
    const userRef = doc(fb.db, 'users', uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      return mapFirestoreUserDoc(uid, data, email, fallbackName, nowIso);
    }

    const newDoc = {
      user_id: uid,
      email,
      display_name: fallbackName,
      age: overrides?.age ?? 25,
      biological_sex: overrides?.biologicalSex ?? 'M',
      diabetes_type: overrides?.diabetesType ?? 'NONE',
      skin_tone_fitzpatrick: overrides?.skinToneFitzpatrick ?? 3,
      calibration_count: 0,
      avatar_b64: null,
      unit_preference: overrides?.unitPreference ?? 'mg/dL',
      consent_research_data: overrides?.consentResearchData ?? true,
      created_at: nowIso,
      updated_at: nowIso,
    };

    await setDoc(userRef, newDoc);

    return {
      uid,
      email,
      displayName: newDoc.display_name,
      age: newDoc.age,
      biologicalSex: newDoc.biological_sex,
      diabetesType: newDoc.diabetes_type,
      skinToneFitzpatrick: newDoc.skin_tone_fitzpatrick,
      calibrationCount: 0,
      isDeveloper: false,
      avatarB64: null,
      unitPreference: newDoc.unit_preference,
      consentResearchData: newDoc.consent_research_data,
      authMode: 'firebase',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  },

  mapFirestoreUserDoc,

  async updateMedicalProfile(
    current: UserProfile,
    updates: {
      displayName: string;
      age: number;
      biologicalSex: BiologicalSex;
      diabetesType: DiabetesType;
      skinToneFitzpatrick: number;
      avatarB64?: string | null;
      unitPreference?: GlucoseUnit;
    }
  ): Promise<UserProfile> {
    if (!updates.displayName.trim() || updates.displayName.trim().length > 120) {
      throw new Error('Nama harus terdiri dari 1–120 karakter.');
    }
    if (updates.age < 18 || updates.age > 120) {
      throw new Error('Usia harus antara 18 sampai 120 tahun.');
    }
    if (updates.skinToneFitzpatrick < 1 || updates.skinToneFitzpatrick > 6) {
      throw new Error('Skala Fitzpatrick harus 1 sampai 6.');
    }
    if (updates.avatarB64 && updates.avatarB64.length > 300000) {
      throw new Error('Ukuran avatar melebihi batas 300.000 karakter.');
    }

    const fb = getFirebaseServices();
    if (!fb) {
      throw new Error('Firebase belum dikonfigurasi di .env.local.');
    }

    const nowIso = new Date().toISOString();
    const userRef = doc(fb.db, 'users', current.uid);
    await updateDoc(userRef, {
      display_name: updates.displayName.trim(),
      age: Math.round(updates.age),
      biological_sex: updates.biologicalSex,
      diabetes_type: updates.diabetesType,
      skin_tone_fitzpatrick: updates.skinToneFitzpatrick,
      avatar_b64: updates.avatarB64 ?? null,
      unit_preference: updates.unitPreference ?? current.unitPreference,
      updated_at: nowIso,
    });

    return {
      ...current,
      displayName: updates.displayName.trim(),
      age: Math.round(updates.age),
      biologicalSex: updates.biologicalSex,
      diabetesType: updates.diabetesType,
      skinToneFitzpatrick: updates.skinToneFitzpatrick,
      avatarB64: updates.avatarB64 !== undefined ? updates.avatarB64 : current.avatarB64,
      unitPreference: updates.unitPreference ?? current.unitPreference,
      updatedAt: nowIso,
    };
  },

  async signIn({ email, password }: SignInInput): Promise<UserProfile> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail.includes('@')) {
      throw new Error('Masukkan alamat email yang valid.');
    }
    if (password.length < 6) {
      throw new Error('Kata sandi minimal 6 karakter.');
    }

    const fb = getFirebaseServices();
    if (!fb) {
      throw new Error('Firebase belum dikonfigurasi di .env.local.');
    }

    const cred = await signInWithEmailAndPassword(fb.auth, normalizedEmail, password);
    const fbUser = cred.user;
    return this.fetchOrCreateFirestoreProfile(
      fbUser.uid,
      fbUser.email ?? normalizedEmail,
      fbUser.displayName ?? normalizedEmail.split('@')[0]
    );
  },

  async signUp(input: SignUpInput): Promise<UserProfile> {
    const normalizedEmail = input.email.trim().toLowerCase();
    if (!input.displayName.trim()) {
      throw new Error('Masukkan nama lengkap Anda.');
    }
    if (!normalizedEmail.includes('@')) {
      throw new Error('Masukkan alamat email yang valid.');
    }
    if (input.password.length < 6) {
      throw new Error('Kata sandi minimal 6 karakter.');
    }
    if (input.age < 18 || input.age > 120) {
      throw new Error('Usia harus antara 18 sampai 120 tahun.');
    }

    const fb = getFirebaseServices();
    if (!fb) {
      throw new Error('Firebase belum dikonfigurasi di .env.local.');
    }

    const cred = await createUserWithEmailAndPassword(fb.auth, normalizedEmail, input.password);
    await updateProfile(cred.user, { displayName: input.displayName.trim() });
    return this.fetchOrCreateFirestoreProfile(
      cred.user.uid,
      normalizedEmail,
      input.displayName.trim(),
      input
    );
  },

  async signOut(): Promise<void> {
    const fb = getFirebaseServices();
    if (fb) {
      await firebaseSignOut(fb.auth);
    }
  },
};
