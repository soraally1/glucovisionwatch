import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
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

import { PpgWaveformChart } from '@/components/ppg-waveform-chart';
import { FingerstickMeterIllustration } from '@/components/visual-assets';
import { BrandPalette, MaxContentWidth } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useWatch } from '@/context/watch-context';
import { useTheme } from '@/hooks/use-theme';
import { pickAndCompressGlucometerPhoto } from '@/services/image-compression';
import {
  formatGlucoseValue,
  getGlucoseCategory,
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

export default function ConfirmScanModal() {
  const theme = useTheme();
  const { user } = useAuth();
  const {
    incomingPacket,
    activeSampleForConfirm,
    isSubmittingSample,
    clearActiveConfirm,
    confirmTrainingSample,
    savePendingSample,
    discardIncomingScan,
  } = useWatch();

  const unit = user?.unitPreference ?? 'mg/dL';
  const packet = activeSampleForConfirm?.packet ?? incomingPacket;

  const [needleInput, setNeedleInput] = useState(() => {
    if (activeSampleForConfirm?.needleGlucoseMgDl != null) {
      return formatGlucoseValue(activeSampleForConfirm.needleGlucoseMgDl, unit);
    }
    if (packet?.preliminaryEstimateMgDl != null) {
      return formatGlucoseValue(packet.preliminaryEstimateMgDl, unit);
    }
    return '';
  });

  const [meterModel, setMeterModel] = useState(
    () => activeSampleForConfirm?.meterModel ?? METER_OPTIONS[0]
  );
  const [prandialState, setPrandialState] = useState<PrandialState>(
    () => activeSampleForConfirm?.prandialState ?? 'POST_MEAL_1H'
  );
  const [photoB64, setPhotoB64] = useState<string | null>(
    () => activeSampleForConfirm?.glucometerPhotoB64 ?? null
  );
  const [notes, setNotes] = useState(() => activeSampleForConfirm?.notes ?? '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleClose = () => {
    clearActiveConfirm();
    router.back();
  };

  if (!packet) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
        <View style={styles.emptyCenter}>
          <FingerstickMeterIllustration size={86} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>Belum Ada Sinyal Watch</Text>
          <Pressable
            onPress={handleClose}
            style={[styles.primaryBtn, { backgroundColor: BrandPalette.crimson, paddingHorizontal: 24 }]}>
            <Text style={styles.primaryBtnText}>Tutup</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const parsedMgDl = parseGlucoseInputToMgDl(needleInput, unit);
  const category = parsedMgDl ? getGlucoseCategory(parsedMgDl) : null;
  const catColor =
    category?.tone === 'success'
      ? theme.success
      : category?.tone === 'warning'
        ? theme.warning
        : theme.danger;
  const catSoft =
    category?.tone === 'success'
      ? theme.successSoft
      : category?.tone === 'warning'
        ? theme.warningSoft
        : theme.dangerSoft;

  const stepValue = (deltaMgDl: number) => {
    const current = parsedMgDl ?? 100;
    const next = Math.max(30, Math.min(500, current + deltaMgDl));
    setNeedleInput(formatGlucoseValue(next, unit));
  };

  const handlePickPhoto = async (source: 'camera' | 'library') => {
    setErrorMsg(null);
    try {
      const b64 = await pickAndCompressGlucometerPhoto(source);
      if (b64) {
        setPhotoB64(b64);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat foto.');
    }
  };

  const handleConfirm = async () => {
    setErrorMsg(null);
    if (parsedMgDl == null || parsedMgDl < 20 || parsedMgDl > 600) {
      setErrorMsg('Masukkan angka glukometer jarum (20–600 mg/dL).');
      return;
    }

    await confirmTrainingSample({
      packet,
      existingSampleId: activeSampleForConfirm?.id,
      needleGlucoseMgDl: parsedMgDl,
      meterModel,
      prandialState,
      glucometerPhotoB64: photoB64,
      notes: notes.trim(),
    });
    router.back();
  };

  const handleSavePending = () => {
    savePendingSample({
      packet,
      meterModel,
      prandialState,
      glucometerPhotoB64: photoB64,
      notes: notes.trim(),
    });
    router.back();
  };

  const handleDiscard = () => {
    discardIncomingScan();
    router.back();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
          <Text style={[styles.modalTitle, { color: theme.text }]}>Konfirmasi Data Jarum</Text>
          <Pressable
            onPress={handleClose}
            hitSlop={10}
            style={[
              styles.closeBtn,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
            <Ionicons name="close" size={18} color={theme.text} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <View style={styles.container}>
            <View
              style={[
                styles.card,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}>
              <PpgWaveformChart
                green={packet.rawIoTPpgSeries ?? packet.green530nm}
                ir={packet.rawIoTPpgSeries ? undefined : packet.ir880nm}
                showChannelSelector={!packet.rawIoTPpgSeries}
                height={130}
              />

              <View style={styles.telemetryStrip}>
                <View style={[styles.teleItem, { backgroundColor: theme.background }]}>
                  <Text style={[styles.teleLbl, { color: theme.textSecondary }]}>Detak</Text>
                  <Text style={[styles.teleVal, { color: theme.text }]}>
                    {packet.heartRateBpm != null ? `${packet.heartRateBpm} bpm` : '--'}
                  </Text>
                </View>
                <View style={[styles.teleItem, { backgroundColor: theme.background }]}>
                  <Text style={[styles.teleLbl, { color: theme.textSecondary }]}>SQI</Text>
                  <Text style={[styles.teleVal, { color: theme.success }]}>
                    {packet.signalQualityScore != null ? `${packet.signalQualityScore}%` : '--'}
                  </Text>
                </View>
                <View style={[styles.teleItem, { backgroundColor: theme.background }]}>
                  <Text style={[styles.teleLbl, { color: theme.textSecondary }]}>PPG</Text>
                  <Text style={[styles.teleVal, { color: BrandPalette.crimson }]}>
                    {packet.preliminaryEstimateMgDl != null
                      ? `${formatGlucoseValue(packet.preliminaryEstimateMgDl, unit)}`
                      : '--'}
                  </Text>
                </View>
              </View>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: theme.backgroundElement, borderColor: BrandPalette.gold },
              ]}>
              <View style={styles.cardHeader}>
                <FingerstickMeterIllustration size={46} />
                <Text style={[styles.cardTitle, { color: theme.text }]}>Angka Tes Jarum</Text>
                {category && (
                  <View style={[styles.sqiBadge, { backgroundColor: catSoft }]}>
                    <Text style={[styles.sqiText, { color: catColor }]}>{category.label}</Text>
                  </View>
                )}
              </View>

              {errorMsg && (
                <View style={[styles.errorBanner, { backgroundColor: theme.dangerSoft }]}>
                  <Ionicons name="alert-circle" size={16} color={theme.danger} />
                  <Text style={[styles.errorText, { color: theme.danger }]}>{errorMsg}</Text>
                </View>
              )}

              <View style={styles.glucoseInputRow}>
                <Pressable
                  onPress={() => stepValue(-5)}
                  style={[
                    styles.stepBtn,
                    { backgroundColor: theme.background, borderColor: theme.border },
                  ]}>
                  <Text style={[styles.stepBtnText, { color: theme.text }]}>-5</Text>
                </Pressable>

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
                  <Text style={[styles.unitSuffix, { color: theme.textSecondary }]}>{unit}</Text>
                </View>

                <Pressable
                  onPress={() => stepValue(5)}
                  style={[
                    styles.stepBtn,
                    { backgroundColor: theme.background, borderColor: theme.border },
                  ]}>
                  <Text style={[styles.stepBtnText, { color: theme.text }]}>+5</Text>
                </Pressable>
              </View>

              <View style={styles.chipWrap}>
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

              <View style={styles.chipWrap}>
                {METER_OPTIONS.map((meter) => {
                  const selected = meterModel === meter;
                  return (
                    <Pressable
                      key={meter}
                      onPress={() => setMeterModel(meter)}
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
                        {meter}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.photoBtnRow}>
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
                <View style={styles.photoPreviewWrap}>
                  <Image source={{ uri: photoB64 }} style={styles.photoPreview} contentFit="cover" />
                  <Pressable
                    onPress={() => setPhotoB64(null)}
                    style={[styles.removePhotoBtn, { backgroundColor: theme.dangerSoft }]}>
                    <Text style={[styles.removePhotoText, { color: theme.danger }]}>Hapus</Text>
                  </Pressable>
                </View>
              )}

              <TextInput
                style={[
                  styles.notesInput,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
                placeholder="Catatan (opsional)"
                placeholderTextColor={theme.textMuted}
                value={notes}
                onChangeText={setNotes}
              />
            </View>

            <View style={styles.actionsCol}>
              <Pressable
                onPress={handleConfirm}
                disabled={isSubmittingSample}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  {
                    backgroundColor: BrandPalette.crimson,
                    opacity: pressed || isSubmittingSample ? 0.85 : 1,
                  },
                ]}>
                {isSubmittingSample ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Simpan &amp; Latih</Text>
                  </>
                )}
              </Pressable>

              {!activeSampleForConfirm && (
                <Pressable
                  onPress={handleSavePending}
                  disabled={isSubmittingSample}
                  style={[
                    styles.secondaryBtn,
                    { backgroundColor: BrandPalette.creamGold, borderColor: BrandPalette.gold },
                  ]}>
                  <Text style={[styles.secondaryBtnText, { color: BrandPalette.crimson }]}>
                    Simpan Sinyal Dulu
                  </Text>
                </Pressable>
              )}

              <Pressable onPress={handleDiscard} style={styles.discardBtn}>
                <Text style={[styles.discardText, { color: theme.danger }]}>Buang Sinyal</Text>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 14,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cardTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
  },
  sqiBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  sqiText: {
    fontSize: 11,
    fontWeight: '800',
  },
  telemetryStrip: {
    flexDirection: 'row',
    gap: 8,
  },
  teleItem: {
    flex: 1,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    gap: 2,
  },
  teleLbl: {
    fontSize: 11,
    fontWeight: '600',
  },
  teleVal: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  glucoseInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 54,
    height: 58,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
  glucoseBox: {
    flex: 1,
    height: 58,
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
  unitSuffix: {
    fontSize: 14,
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
  photoBtnRow: {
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
  photoPreviewWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  photoPreview: {
    width: 64,
    height: 64,
    borderRadius: 12,
  },
  removePhotoBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  removePhotoText: {
    fontSize: 12,
    fontWeight: '700',
  },
  notesInput: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  actionsCol: {
    gap: 10,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryBtn: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  discardBtn: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardText: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptyCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
});
