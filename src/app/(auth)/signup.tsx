import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GlucoVisionLogo } from '@/components/glucovision-logo';
import { BrandPalette, MaxContentWidth } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { BiologicalSex, DiabetesType, GlucoseUnit } from '@/types/glucovision';

const DIABETES_OPTIONS: { value: DiabetesType; label: string }[] = [
  { value: 'NONE', label: 'Non-Diabetes' },
  { value: 'PRE', label: 'Pra-Diabetes' },
  { value: 'T1D', label: 'Tipe 1' },
  { value: 'T2D', label: 'Tipe 2' },
  { value: 'GDM', label: 'Gestasional' },
];

const SEX_OPTIONS: { value: BiologicalSex; label: string }[] = [
  { value: 'M', label: 'Laki-laki' },
  { value: 'F', label: 'Perempuan' },
  { value: 'O', label: 'Lainnya' },
];

const FITZPATRICK_LEVELS = [1, 2, 3, 4, 5, 6];

export default function SignupScreen() {
  const theme = useTheme();
  const { signUp, isSubmitting } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [ageInput, setAgeInput] = useState('25');
  const [biologicalSex, setBiologicalSex] = useState<BiologicalSex>('M');
  const [diabetesType, setDiabetesType] = useState<DiabetesType>('NONE');
  const [skinToneFitzpatrick, setSkinToneFitzpatrick] = useState(3);
  const [unitPreference, setUnitPreference] = useState<GlucoseUnit>('mg/dL');
  const [consentResearchData, setConsentResearchData] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSignup = async () => {
    setErrorMsg(null);
    if (password !== confirmPassword) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    const age = Number(ageInput);
    if (!Number.isFinite(age) || age < 18 || age > 120) {
      setErrorMsg('Usia harus 18–120 tahun.');
      return;
    }
    if (!consentResearchData) {
      setErrorMsg('Setujui penyimpanan data PPG & kalibrasi jarum terlebih dahulu.');
      return;
    }
    try {
      await signUp({
        displayName,
        email,
        password,
        age: Math.round(age),
        biologicalSex,
        diabetesType,
        skinToneFitzpatrick,
        unitPreference,
        consentResearchData,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat akun.');
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <View style={styles.container}>
            <View style={styles.header}>
              <Pressable
                onPress={() => router.replace('/login')}
                style={[
                  styles.backBtn,
                  { backgroundColor: BrandPalette.sand, borderColor: 'transparent' },
                ]}>
                <Ionicons name="arrow-back" size={18} color={theme.text} />
              </Pressable>
              <Text style={[styles.title, { color: theme.text }]}>Daftar Akun</Text>
              <GlucoVisionLogo variant="mark" size={44} />
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                },
              ]}>
              {errorMsg && (
                <View style={[styles.errorBanner, { backgroundColor: theme.dangerSoft }]}>
                  <Ionicons name="alert-circle" size={18} color={theme.danger} />
                  <Text style={[styles.errorText, { color: theme.danger }]}>{errorMsg}</Text>
                </View>
              )}

              <View
                style={[
                  styles.inputWrap,
                  { backgroundColor: theme.background, borderColor: theme.border },
                ]}>
                <Ionicons name="person-outline" size={18} color={BrandPalette.crimson} />
                <TextInput
                  style={[styles.input, { color: theme.text }]}
                  placeholder="Nama Lengkap"
                  placeholderTextColor={theme.textMuted}
                  value={displayName}
                  onChangeText={setDisplayName}
                />
              </View>

              <View
                style={[
                  styles.inputWrap,
                  { backgroundColor: theme.background, borderColor: theme.border },
                ]}>
                <Ionicons name="mail-outline" size={18} color={BrandPalette.crimson} />
                <TextInput
                  style={[styles.input, { color: theme.text }]}
                  placeholder="Email"
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <View style={styles.rowTwo}>
                <View style={[styles.fieldGroup, styles.flex]}>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>Usia</Text>
                  <View
                    style={[
                      styles.inputWrap,
                      { backgroundColor: theme.background, borderColor: theme.border },
                    ]}>
                    <TextInput
                      style={[styles.input, { color: theme.text }]}
                      keyboardType="number-pad"
                      value={ageInput}
                      onChangeText={setAgeInput}
                    />
                  </View>
                </View>

                <View style={[styles.fieldGroup, { flex: 1.8 }]}>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>Jenis Kelamin</Text>
                  <View style={styles.unitRow}>
                    {SEX_OPTIONS.map((opt) => {
                      const selected = biologicalSex === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          onPress={() => setBiologicalSex(opt.value)}
                          style={[
                            styles.unitBtn,
                            {
                              height: 48,
                              backgroundColor: selected ? BrandPalette.creamGold : theme.background,
                              borderColor: selected ? BrandPalette.crimson : theme.border,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.chipText,
                              { color: selected ? BrandPalette.crimson : theme.textSecondary },
                            ]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>

              <View
                style={[
                  styles.inputWrap,
                  { backgroundColor: theme.background, borderColor: theme.border },
                ]}>
                <Ionicons name="lock-closed-outline" size={18} color={BrandPalette.crimson} />
                <TextInput
                  style={[styles.input, { color: theme.text }]}
                  placeholder="Kata Sandi (min. 6 karakter)"
                  placeholderTextColor={theme.textMuted}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                />
                <Pressable onPress={() => setShowPassword((prev) => !prev)} hitSlop={8}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={theme.textMuted}
                  />
                </Pressable>
              </View>

              <View
                style={[
                  styles.inputWrap,
                  { backgroundColor: theme.background, borderColor: theme.border },
                ]}>
                <Ionicons name="shield-checkmark-outline" size={18} color={BrandPalette.crimson} />
                <TextInput
                  style={[styles.input, { color: theme.text }]}
                  placeholder="Ulangi Kata Sandi"
                  placeholderTextColor={theme.textMuted}
                  secureTextEntry={!showPassword}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>Riwayat Diabetes</Text>
                <View style={styles.chipWrap}>
                  {DIABETES_OPTIONS.map((opt) => {
                    const selected = diabetesType === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        onPress={() => setDiabetesType(opt.value)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: selected ? BrandPalette.creamGold : theme.background,
                            borderColor: selected ? BrandPalette.crimson : theme.border,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.chipText,
                            { color: selected ? BrandPalette.crimson : theme.textSecondary },
                          ]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Warna Kulit (Fitzpatrick 1–6)
                </Text>
                <View style={styles.unitRow}>
                  {FITZPATRICK_LEVELS.map((level) => {
                    const selected = skinToneFitzpatrick === level;
                    return (
                      <Pressable
                        key={level}
                        onPress={() => setSkinToneFitzpatrick(level)}
                        style={[
                          styles.unitBtn,
                          {
                            backgroundColor: selected ? BrandPalette.creamGold : theme.background,
                            borderColor: selected ? BrandPalette.crimson : theme.border,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.unitBtnText,
                            { color: selected ? BrandPalette.crimson : theme.textSecondary },
                          ]}>
                          {level}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>Satuan Glukosa</Text>
                <View style={styles.unitRow}>
                  {(['mg/dL', 'mmol/L'] as GlucoseUnit[]).map((unit) => {
                    const selected = unitPreference === unit;
                    return (
                      <Pressable
                        key={unit}
                        onPress={() => setUnitPreference(unit)}
                        style={[
                          styles.unitBtn,
                          {
                            backgroundColor: selected ? BrandPalette.creamGold : theme.background,
                            borderColor: selected ? BrandPalette.crimson : theme.border,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.unitBtnText,
                            { color: selected ? BrandPalette.crimson : theme.textSecondary },
                          ]}>
                          {unit}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View
                style={[
                  styles.consentBox,
                  { backgroundColor: theme.background, borderColor: theme.border },
                ]}>
                <Text style={[styles.consentTitle, { color: theme.text }]}>
                  Persetujuan Data PPG &amp; Jarum
                </Text>
                <Switch
                  value={consentResearchData}
                  onValueChange={setConsentResearchData}
                  trackColor={{ false: theme.border, true: BrandPalette.crimson }}
                />
              </View>

              <Pressable
                onPress={handleSignup}
                disabled={isSubmitting}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  {
                    backgroundColor: BrandPalette.crimson,
                    opacity: pressed || isSubmitting ? 0.85 : 1,
                  },
                ]}>
                {isSubmitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.primaryBtnText}>Buat Akun</Text>
                    <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                  </>
                )}
              </Pressable>
            </View>

            <View style={styles.footerRow}>
              <Text style={[styles.footerText, { color: theme.textSecondary }]}>
                Sudah punya akun?
              </Text>
              <Pressable onPress={() => router.replace('/login')} hitSlop={8}>
                <Text style={[styles.footerLink, { color: BrandPalette.crimson }]}>Masuk</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: Math.min(MaxContentWidth, 480),
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 13,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
  },
  input: {
    flex: 1,
    fontSize: 15,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  unitRow: {
    flexDirection: 'row',
    gap: 6,
  },
  unitBtn: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  consentBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  consentTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  primaryBtn: {
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 12,
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '800',
  },
});
