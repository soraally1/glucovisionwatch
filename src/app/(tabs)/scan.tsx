import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ClinicalAlertBadge } from '@/components/clinical-alert-badge';
import { GlucoIcon, WhiteIconBadge } from '@/components/gluco-custom-icons';
import { GlucoVisionLogo } from '@/components/glucovision-logo';
import { PpgWaveformChart } from '@/components/ppg-waveform-chart';
import {
  GlucoseRingGauge,
  SmartwatchHeroIllustration,
} from '@/components/visual-assets';
import { BrandPalette, MaxContentWidth, Radius } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useWatch } from '@/context/watch-context';
import { useTheme } from '@/hooks/use-theme';
import { isWebBluetoothSupported } from '@/services/ble-watch-service';
import { formatGlucoseValue, PRANDIAL_STATE_LABELS } from '@/services/ppg-generator';
import { PrandialState } from '@/types/glucovision';

const PRANDIAL_OPTIONS: PrandialState[] = [
  'FASTING',
  'PRE_MEAL',
  'POST_MEAL_1H',
  'POST_MEAL_2H',
  'BEDTIME',
];

export default function ScanScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const {
    watch,
    scanPhase,
    liveWaveBuffer,
    liveIrBuffer,
    liveHeartRate,
    liveSpo2,
    livePpgAmplitude,
    liveFingerDetected,
    watchFramesCount,
    realBufferCount,
    scanProgress,
    discoveredDevices,
    isScanningBleDevices,
    isRecordingScan,
    isAnalyzingScan,
    lastIngestedPacket,
    samples,
    backendError,
    sqiGateError,
    latestScanAnalysis,
    latestInsight,
    isRequestingInsight,
    startNativeBleScan,
    stopNativeBleScan,
    connectRealBleDevice,
    disconnectRealBleDevice,
    triggerRealWatchAnalyse,
    finalizeRealBleBuffer,
    clearSqiGateError,
    requestAgenticInsight,
  } = useWatch();

  const [selectedPrandial, setSelectedPrandial] = useState<PrandialState>('POST_MEAL_1H');
  const [showReasoning, setShowReasoning] = useState(false);

  const unit = user?.unitPreference ?? 'mg/dL';
  const isRealConnected = watch.connectionState === 'connected';
  const isStreamingLive = scanPhase === 'receiving_real_ble' || scanPhase === 'receiving_ble';
  const displayPacket = lastIngestedPacket ?? samples[0]?.packet ?? null;
  const definitiveGlucoseMgDl =
    latestScanAnalysis?.final_glucose_mg_dl ??
    (displayPacket?.preliminaryEstimateMgDl != null
      ? Math.round(displayPacket.preliminaryEstimateMgDl)
      : null);
  const webBleReady = isWebBluetoothSupported();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.container}>
          {/* Top Header */}
          <View style={styles.screenHeader}>
            <View style={styles.screenHeaderLeft}>
              <GlucoVisionLogo size={38} variant="mark" />
              <Text style={[styles.screenDisplayTitle, { color: theme.text }]}>Diagnostik PPG</Text>
            </View>
            <Pressable
              onPress={() => router.push('/calibrate')}
              style={[styles.circleHeaderBtn, { backgroundColor: BrandPalette.sand }]}>
              <GlucoIcon name="droplet-plus" size={20} color={BrandPalette.ink} accentColor={BrandPalette.vermilion} />
            </Pressable>
          </View>

          {/* Watch Hero Card (Soft Peach Bento Card like "Customize your device" in reference) */}
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: BrandPalette.peach,
                borderColor: isRealConnected ? BrandPalette.gold : 'transparent',
              },
            ]}>
            <View style={styles.heroTop}>
              <View style={styles.watchInsetBox}>
                <SmartwatchHeroIllustration
                  connected={isRealConnected}
                  streaming={isStreamingLive}
                  bpm={liveHeartRate}
                  size={98}
                />
              </View>
              <View style={styles.heroInfo}>
                <WhiteIconBadge icon="ble-signal" size={34} iconSize={18} />
                <Text style={[styles.watchTitle, { color: theme.text }]}>{watch.name}</Text>
                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: isRealConnected
                        ? theme.successSoft
                        : '#FFFFFF',
                    },
                  ]}>
                  <View
                    style={[
                      styles.dot,
                      {
                        backgroundColor: isRealConnected
                          ? theme.success
                          : BrandPalette.vermilion,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusPillText,
                      {
                        color: isRealConnected ? theme.success : BrandPalette.crimson,
                      },
                    ]}>
                    {isRealConnected ? 'Terhubung' : 'Siap Koneksi'}
                  </Text>
                </View>

                {isRealConnected ? (
                  <Pressable
                    onPress={() => void disconnectRealBleDevice()}
                    style={[styles.smallAction, { backgroundColor: theme.dangerSoft }]}>
                    <Text style={[styles.smallActionText, { color: theme.danger }]}>Putuskan</Text>
                  </Pressable>
                ) : Platform.OS === 'web' ? (
                  <Pressable
                    onPress={() => void connectRealBleDevice().catch(() => {})}
                    disabled={!webBleReady || watch.connectionState === 'connecting'}
                    style={[styles.connectBtn, { backgroundColor: BrandPalette.crimson }]}>
                    <Ionicons name="bluetooth" size={16} color="#FFFFFF" />
                    <Text style={styles.connectBtnText}>Hubungkan BLE</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={
                      isScanningBleDevices
                        ? stopNativeBleScan
                        : () => void startNativeBleScan()
                    }
                    style={[
                      styles.connectBtn,
                      {
                        backgroundColor: isScanningBleDevices
                          ? BrandPalette.vermilion
                          : BrandPalette.crimson,
                      },
                    ]}>
                    {isScanningBleDevices ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="bluetooth" size={16} color="#FFFFFF" />
                    )}
                    <Text style={styles.connectBtnText}>
                      {isScanningBleDevices ? 'Mencari...' : 'Pindai Watch'}
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>

            {/* Discovered BLE list */}
            {!isRealConnected && discoveredDevices.length > 0 && (
              <View style={styles.deviceList}>
                {discoveredDevices.map((dev) => (
                  <Pressable
                    key={dev.id}
                    onPress={() => void connectRealBleDevice(dev.id).catch(() => {})}
                    style={[
                      styles.deviceRow,
                      { backgroundColor: theme.background, borderColor: theme.border },
                    ]}>
                    <Ionicons name="watch-outline" size={18} color={BrandPalette.crimson} />
                    <Text style={[styles.deviceName, { color: theme.text }]}>{dev.name}</Text>
                    <Text style={[styles.pairBadge, { color: BrandPalette.crimson }]}>
                      Sambung
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            {/* Live Sensor Tiles */}
            <View style={styles.tilesRow}>
              <View style={[styles.tile, { backgroundColor: theme.background }]}>
                <Ionicons name="heart" size={16} color={BrandPalette.crimson} />
                <Text style={[styles.tileVal, { color: theme.text }]}>
                  {liveHeartRate != null ? `${liveHeartRate}` : '--'}
                </Text>
                <Text style={[styles.tileLbl, { color: theme.textSecondary }]}>BPM</Text>
              </View>
              <View style={[styles.tile, { backgroundColor: theme.background }]}>
                <Ionicons name="water" size={16} color={BrandPalette.vermilion} />
                <Text style={[styles.tileVal, { color: theme.text }]}>
                  {liveSpo2 != null ? `${liveSpo2}%` : '--'}
                </Text>
                <Text style={[styles.tileLbl, { color: theme.textSecondary }]}>SpO₂</Text>
              </View>
              <View style={[styles.tile, { backgroundColor: theme.background }]}>
                <Ionicons name="pulse" size={16} color={BrandPalette.crimson} />
                <Text style={[styles.tileVal, { color: theme.text }]}>
                  {livePpgAmplitude != null ? `${livePpgAmplitude}` : '--'}
                </Text>
                <Text style={[styles.tileLbl, { color: theme.textSecondary }]}>PPG</Text>
              </View>
              <View style={[styles.tile, { backgroundColor: theme.background }]}>
                <Ionicons
                  name="finger-print"
                  size={16}
                  color={liveFingerDetected ? theme.success : theme.textMuted}
                />
                <Text
                  style={[
                    styles.tileVal,
                    { color: liveFingerDetected ? theme.success : theme.textMuted },
                  ]}>
                  {liveFingerDetected ? 'Ya' : 'Tidak'}
                </Text>
                <Text style={[styles.tileLbl, { color: theme.textSecondary }]}>Jari</Text>
              </View>
            </View>

            {/* Meal Condition Chips */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.prandialRow}>
                {PRANDIAL_OPTIONS.map((p) => {
                  const active = selectedPrandial === p;
                  return (
                    <Pressable
                      key={p}
                      onPress={() => setSelectedPrandial(p)}
                      style={[
                        styles.prandialChip,
                        {
                          backgroundColor: active ? BrandPalette.creamGold : theme.background,
                          borderColor: active ? BrandPalette.crimson : theme.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.prandialChipText,
                          { color: active ? BrandPalette.crimson : theme.textSecondary },
                        ]}>
                        {PRANDIAL_STATE_LABELS[p]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            {isRealConnected && (
              <View style={styles.actionRow}>
                <Pressable
                  onPress={() => void triggerRealWatchAnalyse(selectedPrandial).catch(() => {})}
                  disabled={isRecordingScan || isAnalyzingScan}
                  style={[
                    styles.primaryBtn,
                    {
                      backgroundColor: BrandPalette.crimson,
                      opacity: isRecordingScan || isAnalyzingScan ? 0.72 : 1,
                    },
                  ]}>
                  {isRecordingScan || isAnalyzingScan ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name="pulse" size={18} color="#FFFFFF" />
                  )}
                  <Text style={styles.primaryBtnText}>
                    {isRecordingScan
                      ? `Merekam (${watchFramesCount}/12)...`
                      : isAnalyzingScan
                        ? 'Menganalisis AI...'
                        : 'Mulai Scan'}
                  </Text>
                </Pressable>

                {(watchFramesCount >= 6 || realBufferCount >= 1250) && !isAnalyzingScan && (
                  <Pressable
                    onPress={() => void finalizeRealBleBuffer(selectedPrandial)}
                    style={[styles.analyzeBtn, { backgroundColor: BrandPalette.gold }]}>
                    <Text style={[styles.analyzeBtnText, { color: BrandPalette.crimson }]}>
                      Proses ({watchFramesCount > 0 ? watchFramesCount : realBufferCount})
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            {isRecordingScan && (
              <View style={styles.progressBox}>
                <View style={styles.progressHeader}>
                  <Text style={[styles.progressLabel, { color: theme.text }]}>
                    Mengumpulkan sinyal bersih untuk hasil pasti...
                  </Text>
                  <Text style={[styles.progressPctText, { color: BrandPalette.crimson }]}>
                    {scanProgress}%
                  </Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.max(8, scanProgress)}%`,
                        backgroundColor: BrandPalette.crimson,
                      },
                    ]}
                  />
                </View>
              </View>
            )}
          </View>

          {backendError && (
            <View style={[styles.errBanner, { backgroundColor: theme.dangerSoft }]}>
              <Ionicons name="alert-circle" size={16} color={theme.danger} />
              <Text style={[styles.errText, { color: theme.danger }]}>{backendError}</Text>
            </View>
          )}

          {sqiGateError && (
            <View
              style={[
                styles.sqiCard,
                { backgroundColor: theme.dangerSoft, borderColor: theme.danger },
              ]}>
              <View style={styles.sqiHeader}>
                <Ionicons name="hand-left-outline" size={18} color={theme.danger} />
                <Text style={[styles.sqiTitle, { color: theme.danger }]}>Sinyal Tidak Stabil</Text>
                <Pressable onPress={clearSqiGateError} hitSlop={8}>
                  <Ionicons name="close" size={18} color={theme.danger} />
                </Pressable>
              </View>
              <Text style={[styles.sqiBody, { color: theme.text }]}>{sqiGateError}</Text>
            </View>
          )}

          {/* Live Waveform (Blush Bento Diagnostics Card matching right phone "82 bpm") */}
          <View style={[styles.card, { backgroundColor: BrandPalette.blush, borderColor: 'transparent' }]}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleLeft}>
                <WhiteIconBadge icon="pulse-watch" size={36} iconSize={19} />
                <Text style={[styles.cardTitle, { color: theme.text }]}>Gelombang PPG</Text>
              </View>
              <View style={styles.bpmBigWrap}>
                <Text style={[styles.bpmBigVal, { color: theme.text }]}>
                  {liveHeartRate ?? displayPacket?.heartRateBpm ?? '--'}
                </Text>
                <Text style={[styles.bpmBigUnit, { color: theme.textSecondary }]}> bpm</Text>
              </View>
            </View>
            <View style={styles.whiteChartInset}>
              <PpgWaveformChart
                green={
                  isStreamingLive
                    ? liveWaveBuffer
                    : (displayPacket?.rawIoTPpgSeries ?? displayPacket?.green530nm ?? liveWaveBuffer)
                }
                ir={
                  isStreamingLive
                    ? liveIrBuffer
                    : displayPacket?.rawIoTPpgSeries
                      ? undefined
                      : displayPacket?.ir880nm
                }
                height={142}
                showChannelSelector={!isStreamingLive && !displayPacket?.rawIoTPpgSeries}
              />
            </View>
          </View>

          {/* Analyzing Stage Card (shown while ONNX consensus + Groq AI run at end of scan) */}
          {isAnalyzingScan && (
            <View style={[styles.card, { backgroundColor: BrandPalette.creamGold, borderColor: 'transparent' }]}>
              <View style={styles.analyzingRow}>
                <ActivityIndicator size="large" color={BrandPalette.crimson} />
                <View style={styles.analyzingTextCol}>
                  <Text style={[styles.cardTitle, { color: theme.text }]}>
                    Memproses Hasil Pasti &amp; Agentic AI Groq...
                  </Text>
                  <Text style={[styles.ciLabel, { color: theme.textSecondary }]}>
                    Menstabilkan konsensus multi-window ONNX dan menyusun analisis klinis Groq.
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* Definitive Post-Scan Glucose Prediction Result (Warm Sand Bento Card) */}
          {!isRecordingScan && !isAnalyzingScan && displayPacket && (
            <View style={[styles.card, { backgroundColor: BrandPalette.sand, borderColor: 'transparent' }]}>
              <View style={styles.resultTop}>
                <GlucoseRingGauge
                  valueText={
                    definitiveGlucoseMgDl != null
                      ? formatGlucoseValue(definitiveGlucoseMgDl, unit)
                      : '--'
                  }
                  unitText={unit}
                  progressPct={
                    definitiveGlucoseMgDl != null
                      ? Math.min(100, (definitiveGlucoseMgDl / 240) * 100)
                      : 0
                  }
                  accentColor={BrandPalette.crimson}
                  size={122}
                />
                <View style={styles.resultMeta}>
                  <View style={styles.resultTitleRow}>
                    <Text style={[styles.cardTitle, { color: theme.text }]}>Hasil Pasti Glukosa</Text>
                    {(latestScanAnalysis?.category_label ?? displayPacket.categoryLabel) && (
                      <View style={[styles.lockedPill, { backgroundColor: '#FFFFFF' }]}>
                        <Text style={[styles.lockedPillText, { color: BrandPalette.crimson }]}>
                          {latestScanAnalysis?.category_label ?? displayPacket.categoryLabel}
                        </Text>
                      </View>
                    )}
                  </View>
                  <ClinicalAlertBadge level={displayPacket.clinicalAlertLevel} />
                  <Text style={[styles.ciLabel, { color: theme.textSecondary }]}>
                    SQI {displayPacket.signalQualityScore ?? '--'}% • HRV{' '}
                    {displayPacket.hrvSdnnMs ?? '--'} ms
                    {(latestScanAnalysis?.stability_score_pct ?? displayPacket.stabilityScorePct) != null
                      ? ` • Stabilitas ${latestScanAnalysis?.stability_score_pct ?? displayPacket.stabilityScorePct}%`
                      : ''}
                  </Text>
                  <Pressable
                    onPress={() => router.push('/calibrate')}
                    style={[styles.calLinkBtn, { backgroundColor: BrandPalette.creamGold }]}>
                    <Text style={[styles.calLinkText, { color: BrandPalette.crimson }]}>
                      Verifikasi Jarum →
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          )}

          {/* Agentic AI Clinical Card powered by Groq (Cream-Gold Bento Card) */}
          {!isRecordingScan && !isAnalyzingScan && (
            <View
              style={[
                styles.card,
                { backgroundColor: BrandPalette.creamGold, borderColor: 'transparent' },
              ]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardTitleLeft}>
                  <WhiteIconBadge icon="ai-vision" size={36} iconSize={19} />
                  <View>
                    <Text style={[styles.cardTitle, { color: theme.text }]}>Analisis Agentic AI</Text>
                    {latestInsight && (
                      <Text style={[styles.providerMeta, { color: theme.textSecondary }]}>
                        {latestInsight.llm_provider === 'groq'
                          ? `Groq • ${latestInsight.llm_model}`
                          : latestInsight.llm_model}
                      </Text>
                    )}
                  </View>
                </View>
                <Pressable
                  onPress={() => requestAgenticInsight(displayPacket, selectedPrandial, true)}
                  disabled={isRequestingInsight || !displayPacket}
                  style={[
                    styles.aiBtn,
                    {
                      backgroundColor: BrandPalette.crimson,
                      opacity: isRequestingInsight || !displayPacket ? 0.6 : 1,
                    },
                  ]}>
                  {isRequestingInsight ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.aiBtnText}>
                      {latestInsight ? 'Analisis Ulang' : 'Analisis AI'}
                    </Text>
                  )}
                </Pressable>
              </View>

              {latestInsight ? (
                latestInsight.status === 'CALIBRATION_REQUIRED' ? (
                  <View style={[styles.calReqBox, { backgroundColor: '#FFFFFF' }]}>
                    <Text style={[styles.calReqTitle, { color: BrandPalette.crimson }]}>
                      Kalibrasi ({latestInsight.model_readiness.total_calibrations}/
                      {latestInsight.model_readiness.required_calibrations})
                    </Text>
                    <Pressable
                      onPress={() => router.push('/calibrate')}
                      style={[styles.calCtaBtn, { backgroundColor: BrandPalette.crimson }]}>
                      <Text style={styles.calCtaBtnText}>Kalibrasi Jarum Sekarang</Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.insightBody}>
                    {latestInsight.requires_needle_confirmation && (
                      <View style={[styles.needleBanner, { backgroundColor: theme.dangerSoft }]}>
                        <Ionicons name="alert-circle" size={16} color={theme.danger} />
                        <Text style={[styles.needleText, { color: theme.danger }]}>
                          Konfirmasi dengan glukometer jarum
                        </Text>
                      </View>
                    )}
                    <Text style={[styles.summaryText, { color: theme.text }]}>
                      {latestInsight.summary}
                    </Text>
                    {Boolean(latestInsight.glucose_interpretation) && (
                      <View style={styles.aiSubBox}>
                        <Text style={[styles.aiSubHeading, { color: BrandPalette.crimson }]}>
                          Interpretasi Glukosa
                        </Text>
                        <Text style={[styles.aiSubBody, { color: theme.textSecondary }]}>
                          {latestInsight.glucose_interpretation}
                        </Text>
                      </View>
                    )}
                    {Boolean(latestInsight.cardiovascular_ppg_note) && (
                      <View style={styles.aiSubBox}>
                        <Text style={[styles.aiSubHeading, { color: BrandPalette.crimson }]}>
                          Kondisi PPG &amp; Kardiovaskular
                        </Text>
                        <Text style={[styles.aiSubBody, { color: theme.textSecondary }]}>
                          {latestInsight.cardiovascular_ppg_note}
                        </Text>
                      </View>
                    )}
                    {latestInsight.recommendations.map((rec, idx) => (
                      <View key={idx} style={styles.recRow}>
                        <Ionicons name="checkmark-circle" size={15} color={theme.success} />
                        <Text style={[styles.recText, { color: theme.text }]}>{rec}</Text>
                      </View>
                    ))}
                    <Pressable
                      onPress={() => setShowReasoning((prev) => !prev)}
                      style={[styles.accordionBtn, { borderColor: theme.border, backgroundColor: '#FFFFFF' }]}>
                      <Text style={[styles.accordionText, { color: theme.textSecondary }]}>
                        Jejak Penalaran Agentic AI ({latestInsight.agent_reasoning_steps.length})
                      </Text>
                      <Ionicons
                        name={showReasoning ? 'chevron-up' : 'chevron-down'}
                        size={15}
                        color={theme.textSecondary}
                      />
                    </Pressable>
                    {showReasoning && (
                      <View style={[styles.accordionBody, { backgroundColor: theme.background }]}>
                        {latestInsight.agent_reasoning_steps.map((s, i) => (
                          <Text key={i} style={[styles.stepText, { color: theme.textSecondary }]}>
                            • {s}
                          </Text>
                        ))}
                      </View>
                    )}
                  </View>
                )
              ) : (
                <Text style={[styles.emptyHint, { color: theme.textMuted }]}>
                  Tekan Mulai Scan pada watch; setelah selesai, hasil pasti &amp; analisis Groq AI akan muncul otomatis.
                </Text>
              )}
            </View>
          )}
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
  screenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  screenHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  screenDisplayTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  circleHeaderBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    borderRadius: Radius.card,
    borderWidth: 1.5,
    padding: 16,
    gap: 14,
  },
  watchInsetBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.tile,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bpmBigWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  bpmBigVal: {
    fontSize: 26,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  bpmBigUnit: {
    fontSize: 12,
    fontWeight: '700',
  },
  whiteChartInset: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.tile,
    padding: 10,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroInfo: {
    flex: 1,
    gap: 8,
  },
  watchTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  connectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  connectBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  smallAction: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  smallActionText: {
    fontSize: 12,
    fontWeight: '800',
  },
  deviceList: {
    gap: 6,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  deviceName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  pairBadge: {
    fontSize: 12,
    fontWeight: '800',
  },
  tilesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tile: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  tileVal: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  tileLbl: {
    fontSize: 10,
    fontWeight: '700',
  },
  prandialRow: {
    flexDirection: 'row',
    gap: 7,
  },
  prandialChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  prandialChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  analyzeBtn: {
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  analyzeBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  errBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
  },
  errText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  sqiCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
    gap: 6,
  },
  sqiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sqiTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
  },
  sqiBody: {
    fontSize: 12,
  },
  card: {
    borderRadius: Radius.card,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  badgeMini: {
    fontSize: 12,
    fontWeight: '800',
  },
  resultTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  resultMeta: {
    flex: 1,
    gap: 7,
  },
  ciLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  calLinkBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  calLinkText: {
    fontSize: 11,
    fontWeight: '800',
  },
  aiBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  aiBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  calReqBox: {
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  calReqTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  calCtaBtn: {
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  calCtaBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  insightBody: {
    gap: 8,
  },
  needleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    padding: 9,
    borderRadius: 10,
  },
  needleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  summaryText: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  recRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recText: {
    flex: 1,
    fontSize: 12,
  },
  accordionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  accordionText: {
    fontSize: 11,
    fontWeight: '700',
  },
  accordionBody: {
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  stepText: {
    fontSize: 11,
  },
  emptyHint: {
    fontSize: 12,
    lineHeight: 18,
  },
  progressBox: {
    gap: 6,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  progressPctText: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  analyzingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  analyzingTextCol: {
    flex: 1,
    gap: 4,
  },
  resultTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  lockedPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  lockedPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  providerMeta: {
    fontSize: 10,
    fontWeight: '700',
  },
  aiSubBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 11,
    gap: 4,
  },
  aiSubHeading: {
    fontSize: 11,
    fontWeight: '800',
  },
  aiSubBody: {
    fontSize: 12,
    lineHeight: 18,
  },
});
