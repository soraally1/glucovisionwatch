import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WhiteIconBadge } from '@/components/gluco-custom-icons';
import { GlucoVisionLogo } from '@/components/glucovision-logo';
import { BrandPalette, MaxContentWidth, Radius } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useWatch } from '@/context/watch-context';
import { useTheme } from '@/hooks/use-theme';
import { pickAndCompressAvatarPhoto } from '@/services/image-compression';
import { BiologicalSex, DiabetesType, GlucoseUnit } from '@/types/glucovision';

const SEX_OPTIONS: { value: BiologicalSex; label: string }[] = [
  { value: 'M', label: 'Laki-laki' },
  { value: 'F', label: 'Perempuan' },
  { value: 'O', label: 'Lainnya' },
];

const DIABETES_OPTIONS: { value: DiabetesType; label: string }[] = [
  { value: 'NONE', label: 'Normal' },
  { value: 'PRE', label: 'Pra-DM' },
  { value: 'T1D', label: 'Tipe 1' },
  { value: 'T2D', label: 'Tipe 2' },
  { value: 'GDM', label: 'GDM' },
];

const FITZPATRICK_LEVELS = [1, 2, 3, 4, 5, 6];

export default function ProfileScreen() {
  const theme = useTheme();
  const {
    user,
    signOut,
    updateUnitPreference,
    updateMedicalProfile,
    isSubmitting,
    firebaseConfigured,
  } = useAuth();
  const { backendHealth, refreshBackendStatus } = useWatch();

  const [displayName, setDisplayName] = useState(() => user?.displayName ?? '');
  const [ageInput, setAgeInput] = useState(() => String(user?.age ?? 25));
  const [biologicalSex, setBiologicalSex] = useState<BiologicalSex>(
    () => user?.biologicalSex ?? 'M'
  );
  const [diabetesType, setDiabetesType] = useState<DiabetesType>(
    () => user?.diabetesType ?? 'NONE'
  );
  const [skinTone, setSkinTone] = useState(() => user?.skinToneFitzpatrick ?? 3);
  const [avatarB64, setAvatarB64] = useState<string | null>(() => user?.avatarB64 ?? null);
  const [saveFeedback, setSaveFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  const initials = (displayName || 'GP')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleAvatarPick = async (source: 'camera' | 'library') => {
    setSaveFeedback(null);
    try {
      const b64 = await pickAndCompressAvatarPhoto(source);
      if (b64) {
        setAvatarB64(b64);
      }
    } catch (err) {
      setSaveFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Gagal memuat foto.',
      });
    }
  };

  const handleSaveProfile = async () => {
    setSaveFeedback(null);
    const parsedAge = Number(ageInput);
    try {
      await updateMedicalProfile({
        displayName,
        age: parsedAge,
        biologicalSex,
        diabetesType,
        skinToneFitzpatrick: skinTone,
        avatarB64,
        unitPreference: user?.unitPreference ?? 'mg/dL',
      });
      setSaveFeedback({
        tone: 'success',
        text: 'Profil tersimpan!',
      });
    } catch (err) {
      setSaveFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan profil.',
      });
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.container}>
          {/* Top Branding Header */}
          <View style={styles.brandHeader}>
            <GlucoVisionLogo variant="wordmark" width={160} />
            <WhiteIconBadge icon="user-badge" size={40} iconSize={20} backgroundColor={BrandPalette.sand} />
          </View>

          {/* Avatar & Profile Header */}
          <View
            style={[
              styles.card,
              { backgroundColor: BrandPalette.sand, borderColor: 'transparent' },
            ]}>
            <View style={styles.userRow}>
              {avatarB64 ? (
                <Image source={{ uri: avatarB64 }} style={styles.avatarImage} contentFit="cover" />
              ) : (
                <View style={[styles.avatar, { backgroundColor: BrandPalette.creamGold }]}>
                  <Text style={[styles.avatarText, { color: BrandPalette.crimson }]}>
                    {initials}
                  </Text>
                </View>
              )}

              <View style={styles.userMeta}>
                <Text style={[styles.userName, { color: theme.text }]}>
                  {displayName || 'Pengguna'}
                </Text>
                <Text style={[styles.userEmail, { color: theme.textSecondary }]}>
                  {user?.email}
                </Text>
                <View style={styles.avatarBtnRow}>
                  <Pressable
                    onPress={() => handleAvatarPick('library')}
                    style={[
                      styles.avatarSmallBtn,
                      { backgroundColor: BrandPalette.creamGold, borderColor: BrandPalette.gold },
                    ]}>
                    <Ionicons name="camera-outline" size={14} color={BrandPalette.crimson} />
                    <Text style={[styles.avatarSmallText, { color: BrandPalette.crimson }]}>
                      Ubah Foto
                    </Text>
                  </Pressable>
                  {avatarB64 && (
                    <Pressable
                      onPress={() => setAvatarB64(null)}
                      style={[
                        styles.avatarSmallBtn,
                        { backgroundColor: theme.dangerSoft, borderColor: theme.danger },
                      ]}>
                      <Text style={[styles.avatarSmallText, { color: theme.danger }]}>Hapus</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </View>

            {saveFeedback && (
              <View
                style={[
                  styles.feedbackBanner,
                  {
                    backgroundColor:
                      saveFeedback.tone === 'success' ? theme.successSoft : theme.dangerSoft,
                  },
                ]}>
                <Text
                  style={[
                    styles.feedbackText,
                    { color: saveFeedback.tone === 'success' ? theme.success : theme.danger },
                  ]}>
                  {saveFeedback.text}
                </Text>
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Nama</Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
                value={displayName}
                onChangeText={setDisplayName}
              />
            </View>

            <View style={styles.rowTwo}>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>Usia</Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                  keyboardType="number-pad"
                  value={ageInput}
                  onChangeText={setAgeInput}
                />
              </View>
              <View style={[styles.fieldGroup, { flex: 1.8 }]}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>Kelamin</Text>
                <View style={styles.chipRow}>
                  {SEX_OPTIONS.map((opt) => {
                    const active = biologicalSex === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        onPress={() => setBiologicalSex(opt.value)}
                        style={[
                          styles.smallChip,
                          {
                            backgroundColor: active ? BrandPalette.creamGold : theme.background,
                            borderColor: active ? BrandPalette.crimson : theme.border,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.smallChipText,
                            { color: active ? BrandPalette.crimson : theme.textSecondary },
                          ]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Kategori</Text>
              <View style={styles.chipWrap}>
                {DIABETES_OPTIONS.map((opt) => {
                  const active = diabetesType === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => setDiabetesType(opt.value)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? BrandPalette.creamGold : theme.background,
                          borderColor: active ? BrandPalette.crimson : theme.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.chipText,
                          { color: active ? BrandPalette.crimson : theme.textSecondary },
                        ]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Fitzpatrick</Text>
              <View style={styles.chipRow}>
                {FITZPATRICK_LEVELS.map((lvl) => {
                  const active = skinTone === lvl;
                  return (
                    <Pressable
                      key={lvl}
                      onPress={() => setSkinTone(lvl)}
                      style={[
                        styles.smallChip,
                        {
                          backgroundColor: active ? BrandPalette.creamGold : theme.background,
                          borderColor: active ? BrandPalette.crimson : theme.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.smallChipText,
                          { color: active ? BrandPalette.crimson : theme.textSecondary },
                        ]}>
                        {lvl}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.settingRow}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Satuan</Text>
              <View style={styles.unitToggle}>
                {(['mg/dL', 'mmol/L'] as GlucoseUnit[]).map((unit) => {
                  const active = user?.unitPreference === unit;
                  return (
                    <Pressable
                      key={unit}
                      onPress={() => updateUnitPreference(unit)}
                      style={[
                        styles.unitChip,
                        {
                          backgroundColor: active ? BrandPalette.crimson : theme.background,
                          borderColor: active ? BrandPalette.crimson : theme.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.unitChipText,
                          { color: active ? '#FFFFFF' : theme.textSecondary },
                        ]}>
                        {unit}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Pressable
              onPress={handleSaveProfile}
              disabled={isSubmitting}
              style={[
                styles.primaryBtn,
                { backgroundColor: BrandPalette.crimson, opacity: isSubmitting ? 0.75 : 1 },
              ]}>
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Simpan Profil</Text>
              )}
            </Pressable>
          </View>

          {/* Compact System Status */}
          <View
            style={[
              styles.statusCard,
              { backgroundColor: BrandPalette.peach, borderColor: 'transparent' },
            ]}>
            <View style={styles.statusItem}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: backendHealth ? theme.success : BrandPalette.gold },
                ]}
              />
              <Text style={[styles.statusLabel, { color: theme.text }]}>
                {backendHealth ? 'Server Aktif' : 'Menghubungkan'}
              </Text>
            </View>
            <View style={styles.statusItem}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: firebaseConfigured ? theme.success : BrandPalette.gold },
                ]}
              />
              <Text style={[styles.statusLabel, { color: theme.text }]}>
                {firebaseConfigured ? 'Firebase Aktif' : 'Mode Lokal'}
              </Text>
            </View>
            <Pressable onPress={refreshBackendStatus} hitSlop={8}>
              <Ionicons name="refresh" size={18} color={BrandPalette.crimson} />
            </Pressable>
          </View>

          <Pressable
            onPress={signOut}
            disabled={isSubmitting}
            style={({ pressed }) => [
              styles.signOutBtn,
              {
                backgroundColor: theme.dangerSoft,
                borderColor: theme.danger,
                opacity: pressed || isSubmitting ? 0.8 : 1,
              },
            ]}>
            <Ionicons name="log-out-outline" size={18} color={theme.danger} />
            <Text style={[styles.signOutText, { color: theme.danger }]}>Keluar</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 130,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 14,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  card: {
    borderRadius: Radius.card,
    borderWidth: 1,
    padding: 18,
    gap: 13,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 64,
    height: 64,
    borderRadius: 22,
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
  },
  userMeta: {
    flex: 1,
    gap: 3,
  },
  userName: {
    fontSize: 17,
    fontWeight: '800',
  },
  userEmail: {
    fontSize: 12,
  },
  avatarBtnRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  avatarSmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  avatarSmallText: {
    fontSize: 11,
    fontWeight: '700',
  },
  feedbackBanner: {
    padding: 10,
    borderRadius: 10,
  },
  feedbackText: {
    fontSize: 12,
    fontWeight: '700',
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
  textInput: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 6,
  },
  smallChip: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  unitToggle: {
    flexDirection: 'row',
    gap: 6,
  },
  unitChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  unitChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  primaryBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  statusCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  signOutBtn: {
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '800',
  },
});
