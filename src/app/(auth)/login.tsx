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
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GlucoVisionLogo } from '@/components/glucovision-logo';
import { BrandPalette, MaxContentWidth } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';

export default function LoginScreen() {
  const theme = useTheme();
  const { signIn, isSubmitting, firebaseConfigured } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    setErrorMsg(null);
    try {
      await signIn({ email, password });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk.');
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
            <View style={styles.hero}>
              <GlucoVisionLogo variant="wordmark" width={230} />
              <Text style={[styles.brandTag, { color: theme.textSecondary }]}>
                Non-Invasive PPG Blood Glucose Monitor
              </Text>
              <View
                style={[
                  styles.statusChip,
                  {
                    backgroundColor: firebaseConfigured ? theme.successSoft : theme.dangerSoft,
                  },
                ]}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={13}
                  color={firebaseConfigured ? theme.success : theme.danger}
                />
                <Text
                  style={[
                    styles.statusChipText,
                    { color: firebaseConfigured ? theme.success : theme.danger },
                  ]}>
                  {firebaseConfigured ? 'Firebase & Backend Aktif' : 'Firebase Belum Dikonfigurasi'}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: BrandPalette.sand,
                  borderColor: 'transparent',
                },
              ]}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>Masuk</Text>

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
                <Ionicons name="mail-outline" size={18} color={BrandPalette.crimson} />
                <TextInput
                  style={[styles.input, { color: theme.text }]}
                  placeholder="Email"
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <View
                style={[
                  styles.inputWrap,
                  { backgroundColor: theme.background, borderColor: theme.border },
                ]}>
                <Ionicons name="lock-closed-outline" size={18} color={BrandPalette.crimson} />
                <TextInput
                  style={[styles.input, { color: theme.text }]}
                  placeholder="Kata Sandi"
                  placeholderTextColor={theme.textMuted}
                  secureTextEntry={!showPassword}
                  autoComplete="password"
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

              <Pressable
                onPress={handleLogin}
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
                    <Text style={styles.primaryBtnText}>Masuk</Text>
                    <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                  </>
                )}
              </Pressable>
            </View>

            <View style={styles.footerRow}>
              <Text style={[styles.footerText, { color: theme.textSecondary }]}>
                Belum punya akun?
              </Text>
              <Pressable onPress={() => router.push('/signup')} hitSlop={8}>
                <Text style={[styles.footerLink, { color: BrandPalette.crimson }]}>Daftar</Text>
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
    maxWidth: Math.min(MaxContentWidth, 440),
    gap: 22,
  },
  hero: {
    alignItems: 'center',
    gap: 10,
  },
  brandTag: {
    fontSize: 12,
    fontWeight: '700',
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusChipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  card: {
    borderRadius: 28,
    borderWidth: 0,
    padding: 22,
    gap: 14,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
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
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 16,
    height: 50,
  },
  input: {
    flex: 1,
    fontSize: 15,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 999,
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
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '800',
  },
});
