import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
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

import { WhiteIconBadge } from '@/components/gluco-custom-icons';
import { GlucoVisionLogo } from '@/components/glucovision-logo';
import { PpgWaveformChart } from '@/components/ppg-waveform-chart';
import {
  FingerstickMeterIllustration,
  GlucoseRingGauge,
} from '@/components/visual-assets';
import { BrandPalette, MaxContentWidth, Radius } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useWatch } from '@/context/watch-context';
import { useTheme } from '@/hooks/use-theme';
import { pickAndCompressGlucometerPhoto } from '@/services/image-compression';
import {
  formatGlucoseValue,
  parseGlucoseInputToMgDl,
  PRANDIAL_STATE_LABELS,
} from '@/services/ppg-generator';
import { PrandialState } from '@/types/glucovision';

const METER_OPTIONS = [
  'Accu-Chek Guide',
  'OneTouch Verio',
  'Contour Next',
  'FreeStyle Optium',
];

const PRANDIAL_STATES: PrandialState[] = [
  'FASTING',
  'PRE_MEAL',
  'POST_MEAL_1H',
  'POST_MEAL_2H',
  'BEDTIME',
];

export default function CalibrateScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const {
    readiness,
    samples,
    lastIngestedPacket,
    incomingPacket,
    watchFramesCount,
    scanPhase,
    isSubmittingSample,
    triggerRealWatchAnalyse,
    finalizeRealBleBuffer,
    confirmTrainingSample,
    openSampleForVerification,
  } = useWatch();

  const unit = user?.unitPreference ?? 'mg/dL';
  const activePacket = incomingPacket ?? lastIngestedPacket ?? samples[0]?.packet ?? null;
  const pendingSamples = samples.filter((s) => s.verificationStatus === 'pending_needle');
  const isStreaming = scanPhase === 'receiving_real_ble' || scanPhase === 'receiving_ble';

  const [needleInput, setNeedleInput] = useState('');
  const [prandialState, setPrandialState] = useState<PrandialState>('POST_MEAL_1H');
  const [meterModel, setMeterModel] = useState(METER_OPTIONS[0]);
  const [photoB64, setPhotoB64] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null
  );

  const handlePickPhoto = async (source: 'camera' | 'library') => {
    setFeedback(null);
    try {
      const b64 = await pickAndCompressGlucometerPhoto(source);
      if (b64) {
        setPhotoB64(b64);
      }
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Gagal memuat foto.',
      });
    }
  };

  const handleSubmit = async () => {
    setFeedback(null);
    if (!activePacket) {
      setFeedback({
        tone: 'error',
        text: 'Pindai sensor watch terlebih dahulu.',
      });
      return;
    }
    const mgDl = parseGlucoseInputToMgDl(needleInput, unit);
    if (mgDl == null || mgDl < 20 || mgDl > 600) {
      setFeedback({
        tone: 'error',
        text: 'Masukkan angka glukosa valid (20–600 mg/dL).',
      });
      return;
    }

    try {
      await confirmTrainingSample({
        packet: activePacket,
        needleGlucoseMgDl: mgDl,
        meterModel,
        prandialState,
        glucometerPhotoB64: photoB64,
        notes: '',
      });
      setPhotoB64(null);
      setNeedleInput('');
      setFeedback({
        tone: 'success',
        text: 'Kalibrasi tersimpan!',
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan kalibrasi.',
      });
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <View style={styles.container}>
            {/* Top Bento Header */}
            <View style={styles.topHeader}>
              <View style={styles.topHeaderLeft}>
                <GlucoVisionLogo size={38} variant="mark" />
                <Text style={[styles.displayTitle, { color: theme.text }]}>Kalibrasi Jarum</Text>
              </View>
              <WhiteIconBadge icon="droplet-plus" size={40} iconSize={20} backgroundColor={BrandPalette.sand} />
            </View>

            {/* Readiness Gauge Card (Soft Blush Bento) */}
            <View style={[styles.heroCard, { backgroundColor: BrandPalette.blush, borderColor: 'transparent' }]}>
              <GlucoseRingGauge
                valueText={`${readiness.total_calibrations}/${readiness.required_calibrations}`}
                unitText="Sampel"
                progressPct={readiness.progress_pct}
                accentColor={BrandPalette.crimson}
                size={112}
              />
              <View style={styles.heroStats}>
                <Text style={[styles.heroTitle, { color: theme.text }]}>Kesiapan Model</Text>
                <View style={styles.miniRow}>
                  <View style={[styles.miniPill, { backgroundColor: BrandPalette.creamGold }]}>
                    <Text style={[styles.miniPillText, { color: BrandPalette.crimson }]}>
                      MARD {readiness.mard_percent.toFixed(1)}%
                    </Text>
                  </View>
                  <View style={[styles.miniPill, { backgroundColor: theme.successSoft }]}>
                    <Text style={[styles.miniPillText, { color: theme.success }]}>
                      Zona A+B {readiness.clarke_zone_ab_pct.toFixed(0)}%
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Manual Entry Card (Warm Sand Bento) */}
            <View
              style={[
                styles.card,
                { backgroundColor: BrandPalette.sand, borderColor: 'transparent' },
              ]}>
              <View style={styles.formHeader}>
                <FingerstickMeterIllustration size={56} />
                <View style={styles.flex}>
                  <Text style={[styles.cardTitle, { color: theme.text }]}>Input Glukometer</Text>
                  <Text style={[styles.unitSub, { color: theme.textSecondary }]}>
                    Satuan {unit}
                  </Text>
                </View>
              </View>

              {feedback && (
                <View
                  style={[
                    styles.feedbackBanner,
                    {
                      backgroundColor:
                        feedback.tone === 'success' ? theme.successSoft : theme.dangerSoft,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.feedbackText,
                      { color: feedback.tone === 'success' ? theme.success : theme.danger },
                    ]}>
                    {feedback.text}
                  </Text>
                </View>
              )}

              <View
                style={[
                  styles.glucoseBox,
                  { backgroundColor: theme.background, borderColor: BrandPalette.crimson },
                ]}>
                <TextInput
                  style={[styles.glucoseInput, { color: theme.text }]}
                  keyboardType="decimal-pad"
                  value={needleInput}
                  onChangeText={setNeedleInput}
                  placeholder="0"
                  placeholderTextColor={theme.textMuted}
                />
                <Text style={[styles.unitTag, { color: theme.textSecondary }]}>{unit}</Text>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipRow}>
                  {PRANDIAL_STATES.map((stateKey) => {
                    const selected = prandialState === stateKey;
                    return (
                      <Pressable
                        key={stateKey}
                        onPress={() => setPrandialState(stateKey)}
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
                          {PRANDIAL_STATE_LABELS[stateKey]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>

              <View style={styles.chipWrap}>
                {METER_OPTIONS.map((m) => {
                  const selected = meterModel === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setMeterModel(m)}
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
                        {m}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.photoRow}>
                <Pressable
                  onPress={() => handlePickPhoto('camera')}
                  style={[
                    styles.photoBtn,
                    { backgroundColor: theme.background, borderColor: theme.border },
                  ]}>
                  <Ionicons name="camera-outline" size={16} color={BrandPalette.crimson} />
                  <Text style={[styles.photoBtnText, { color: theme.text }]}>Kamera</Text>
                </Pressable>
                <Pressable
                  onPress={() => handlePickPhoto('library')}
                  style={[
                    styles.photoBtn,
                    { backgroundColor: theme.background, borderColor: theme.border },
                  ]}>
                  <Ionicons name="image-outline" size={16} color={BrandPalette.crimson} />
                  <Text style={[styles.photoBtnText, { color: theme.text }]}>Galeri</Text>
                </Pressable>
              </View>

              {photoB64 && (
                <View style={styles.photoPreviewRow}>
                  <Image source={{ uri: photoB64 }} style={styles.photoThumb} contentFit="cover" />
                  <Pressable
                    onPress={() => setPhotoB64(null)}
                    style={[styles.removePhotoBtn, { backgroundColor: theme.dangerSoft }]}>
                    <Text style={[styles.removePhotoText, { color: theme.danger }]}>Hapus</Text>
                  </Pressable>
                </View>
              )}

              {/* Sensor Watch Verification */}
              <View style={styles.sensorBox}>
                <Pressable
                  onPress={() => {
                    if (watchFramesCount > 0) {
                      void finalizeRealBleBuffer(prandialState);
                    } else {
                      void triggerRealWatchAnalyse(prandialState).catch(() => {});
                    }
                  }}
                  style={[
                    styles.sensorBtn,
                    { backgroundColor: BrandPalette.creamGold, borderColor: BrandPalette.gold },
                  ]}>
                  {isStreaming ? (
                    <ActivityIndicator size="small" color={BrandPalette.crimson} />
                  ) : (
                    <Ionicons name="pulse" size={17} color={BrandPalette.crimson} />
                  )}
                  <Text style={[styles.sensorBtnText, { color: BrandPalette.crimson }]}>
                    {watchFramesCount > 0
                      ? `Pakai Sinyal Watch (${watchFramesCount} frame)`
                      : 'Ambil Sinyal Watch'}
                  </Text>
                </Pressable>

                {activePacket && (
                  <PpgWaveformChart
                    green={activePacket.rawIoTPpgSeries ?? activePacket.green530nm}
                    ir={activePacket.rawIoTPpgSeries ? undefined : activePacket.ir880nm}
                    height={84}
                    showChannelSelector={false}
                    compact
                  />
                )}
              </View>

              <Pressable
                onPress={handleSubmit}
                disabled={isSubmittingSample || isStreaming}
                style={({ pressed }) => [
                  styles.submitBtn,
                  {
                    backgroundColor: BrandPalette.crimson,
                    opacity: pressed || isSubmittingSample ? 0.85 : 1,
                  },
                ]}>
                {isSubmittingSample ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={19} color="#FFFFFF" />
                    <Text style={styles.submitBtnText}>Simpan Kalibrasi</Text>
                  </>
                )}
              </Pressable>
            </View>

            {/* Pending Verification List */}
            {pendingSamples.length > 0 && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: BrandPalette.peach, borderColor: 'transparent' },
                ]}>
                <Text style={[styles.cardTitle, { color: theme.text }]}>
                  Menunggu Jarum ({pendingSamples.length})
                </Text>
                {pendingSamples.map((s) => (
                  <Pressable
                    key={s.id}
                    onPress={() => openSampleForVerification(s)}
                    style={[
                      styles.pendingRow,
                      { backgroundColor: theme.background, borderColor: theme.border },
                    ]}>
                    <Text style={[styles.pendingId, { color: theme.text }]}>
                      {PRANDIAL_STATE_LABELS[s.prandialState]} •{' '}
                      {s.packet.preliminaryEstimateMgDl != null
                        ? `${formatGlucoseValue(s.packet.preliminaryEstimateMgDl, unit)} ${unit}`
                        : 'PPG'}
                    </Text>
                    <View style={[styles.verifyPill, { backgroundColor: BrandPalette.creamGold }]}>
                      <Text style={[styles.verifyPillText, { color: BrandPalette.crimson }]}>
                        Isi
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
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
    padding: 16,
    paddingBottom: 130,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 14,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  topHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  displayTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  heroCard: {
    borderRadius: Radius.card,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  heroStats: {
    flex: 1,
    gap: 8,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  miniRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  miniPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  miniPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  unitSub: {
    fontSize: 12,
    fontWeight: '600',
  },
  feedbackBanner: {
    padding: 10,
    borderRadius: 10,
  },
  feedbackText: {
    fontSize: 12,
    fontWeight: '700',
  },
  glucoseBox: {
    height: 60,
    borderRadius: 16,
    borderWidth: 2,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  glucoseInput: {
    flex: 1,
    fontSize: 28,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  unitTag: {
    fontSize: 14,
    fontWeight: '700',
  },
  chipRow: {
    flexDirection: 'row',
    gap: 7,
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
  photoRow: {
    flexDirection: 'row',
    gap: 10,
  },
  photoBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  photoBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  photoPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  photoThumb: {
    width: 60,
    height: 60,
    borderRadius: 12,
  },
  removePhotoBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  removePhotoText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sensorBox: {
    gap: 10,
  },
  sensorBtn: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sensorBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  submitBtn: {
    height: 52,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  pendingRow: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pendingId: {
    fontSize: 13,
    fontWeight: '700',
  },
  verifyPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  verifyPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
