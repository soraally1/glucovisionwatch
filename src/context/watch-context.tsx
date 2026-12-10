import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { useAuth } from '@/context/auth-context';
import { ParsedBlePpgResult } from '@/services/ble-packet-parser';
import {
  ActiveBleSession,
  buildPpgTelemetryPacketFromSamples,
  buildPpgTelemetryPacketFromWatchFrames,
  connectNativeBleDevice,
  connectViaWebBluetooth,
  DEFAULT_BLE_UUID_CONFIG,
  DEFAULT_WATCH_DEVICE,
  NORDIC_UART_RX_CHAR_UUID,
  NORDIC_UART_SERVICE_UUID,
  NORDIC_UART_TX_CHAR_UUID,
  PPG_WATCH_C3_CHAR_UUID,
  PPG_WATCH_C3_NAME,
  PPG_WATCH_C3_SERVICE_UUID,
  scanNativeBleDevices,
  toBackendRawPacket,
} from '@/services/ble-watch-service';
import { ApiHttpError, GlucoPulseApi } from '@/services/glucopulse-api';
import {
  buildDatasetCsvExport,
  loadUserDatasetFromFirestore,
  saveCalibrationToFirestore,
  saveMorphologyFeatureToFirestore,
} from '@/services/training-sync-service';
import {
  AgenticInsightResponse,
  BackendHealthResponse,
  BleDiscoveredDevice,
  BleUuidConfig,
  ClarkeErrorGridMetrics,
  ModelReadinessStatus,
  PpgTelemetryPacket,
  PrandialState,
  ScanAnalyzeResponse,
  TrainingSample,
  WatchDevice,
  WatchTelemetryFrame,
} from '@/types/glucovision';

export type ScanPhase = 'idle' | 'receiving_real_ble' | 'receiving_ble' | 'awaiting_confirm';

export interface ConfirmSamplePayload {
  packet: PpgTelemetryPacket;
  existingSampleId?: string;
  needleGlucoseMgDl: number;
  meterModel: string;
  prandialState: PrandialState;
  glucometerPhotoB64?: string | null;
  notes: string;
}

export interface SavePendingPayload {
  packet: PpgTelemetryPacket;
  meterModel: string;
  prandialState: PrandialState;
  glucometerPhotoB64?: string | null;
  notes: string;
}

interface WatchContextValue {
  watch: WatchDevice;
  scanPhase: ScanPhase;
  scanProgress: number;
  liveWaveBuffer: number[];
  liveIrBuffer: number[];
  liveHeartRate: number | null;
  liveSpo2: number | null;
  livePpgAmplitude: number | null;
  liveFingerDetected: boolean;
  latestWatchFrame: WatchTelemetryFrame | null;
  watchFramesCount: number;
  liveSkinTempC: number | null;
  liveAmbientUv: number | null;
  liveAccelRmsG: number | null;
  realBufferCount: number;
  discoveredDevices: BleDiscoveredDevice[];
  isScanningBleDevices: boolean;
  bleUuidConfig: BleUuidConfig;
  incomingPacket: PpgTelemetryPacket | null;
  lastIngestedPacket: PpgTelemetryPacket | null;
  activeSampleForConfirm: TrainingSample | null;
  samples: TrainingSample[];
  isLoadingDataset: boolean;
  bleLogs: string[];
  backendHealth: BackendHealthResponse | null;
  backendError: string | null;
  sqiGateError: string | null;
  readiness: ModelReadinessStatus;
  clarkeMetrics: ClarkeErrorGridMetrics | null;
  latestScanAnalysis: ScanAnalyzeResponse | null;
  latestInsight: AgenticInsightResponse | null;
  isRecordingScan: boolean;
  isAnalyzingScan: boolean;
  isRequestingInsight: boolean;
  isSubmittingSample: boolean;
  setBleUuidPreset: (preset: BleUuidConfig['preset']) => void;
  updateBleUuidConfig: (partial: Partial<BleUuidConfig>) => void;
  startNativeBleScan: () => Promise<void>;
  stopNativeBleScan: () => void;
  connectRealBleDevice: (deviceId?: string) => Promise<void>;
  disconnectRealBleDevice: () => Promise<void>;
  triggerRealWatchAnalyse: (prandialState?: PrandialState) => Promise<void>;
  finalizeRealBleBuffer: (prandialState?: PrandialState) => Promise<PpgTelemetryPacket | null>;
  resetRealBleBuffer: () => void;
  toggleWatchConnection: () => void;
  clearSqiGateError: () => void;
  openIncomingConfirmModal: () => void;
  openSampleForVerification: (sample: TrainingSample) => void;
  clearActiveConfirm: () => void;
  confirmTrainingSample: (payload: ConfirmSamplePayload) => Promise<void>;
  savePendingSample: (payload: SavePendingPayload) => void;
  discardIncomingScan: () => void;
  requestAgenticInsight: (
    packet?: PpgTelemetryPacket | null,
    prandialState?: PrandialState,
    forcePreview?: boolean
  ) => Promise<AgenticInsightResponse>;
  refreshBackendStatus: () => Promise<void>;
  refreshUserDataset: () => Promise<void>;
  syncVerifiedSamples: () => Promise<number>;
  exportDatasetText: (format: 'csv' | 'json') => string;
}

const WatchContext = createContext<WatchContextValue | null>(null);

function sortSamplesNewestFirst(list: TrainingSample[]): TrainingSample[] {
  return [...list].sort((a, b) => {
    const ta = Date.parse(a.createdAt || a.packet.capturedAt || '') || 0;
    const tb = Date.parse(b.createdAt || b.packet.capturedAt || '') || 0;
    return tb - ta;
  });
}

function formatLogTime() {
  return new Date().toTimeString().slice(0, 8);
}

function emptyReadiness(userId: string): ModelReadinessStatus {
  return {
    user_id: userId,
    total_calibrations: 0,
    required_calibrations: 5,
    progress_pct: 0,
    mard_percent: 0,
    clarke_zone_ab_pct: 0,
    is_ready_for_agent_insight: false,
    stage: 'NEEDS_MORE_DATA',
    guidance_message: '',
  };
}

export function WatchProvider({
  userId,
  children,
}: {
  userId: string | null;
  children: React.ReactNode;
}) {
  const { user, getIdToken } = useAuth();
  const effectiveUserId = userId ?? '';

  const [watch, setWatch] = useState<WatchDevice>(DEFAULT_WATCH_DEVICE);
  const [scanPhase, setScanPhase] = useState<ScanPhase>('idle');
  const [scanProgress, setScanProgress] = useState(0);
  const [liveWaveBuffer, setLiveWaveBuffer] = useState<number[]>([]);
  const [liveIrBuffer, setLiveIrBuffer] = useState<number[]>([]);
  const [liveHeartRate, setLiveHeartRate] = useState<number | null>(null);
  const [liveSpo2, setLiveSpo2] = useState<number | null>(null);
  const [livePpgAmplitude, setLivePpgAmplitude] = useState<number | null>(null);
  const [liveFingerDetected, setLiveFingerDetected] = useState(false);
  const [latestWatchFrame, setLatestWatchFrame] = useState<WatchTelemetryFrame | null>(null);
  const [watchFramesCount, setWatchFramesCount] = useState(0);
  const [liveSkinTempC, setLiveSkinTempC] = useState<number | null>(null);
  const [liveAmbientUv, setLiveAmbientUv] = useState<number | null>(null);
  const [liveAccelRmsG, setLiveAccelRmsG] = useState<number | null>(null);
  const [realBufferCount, setRealBufferCount] = useState(0);
  const [discoveredDevices, setDiscoveredDevices] = useState<BleDiscoveredDevice[]>([]);
  const [isScanningBleDevices, setIsScanningBleDevices] = useState(false);
  const [bleUuidConfig, setBleUuidConfig] = useState<BleUuidConfig>(DEFAULT_BLE_UUID_CONFIG);
  const [incomingPacket, setIncomingPacket] = useState<PpgTelemetryPacket | null>(null);
  const [lastIngestedPacket, setLastIngestedPacket] = useState<PpgTelemetryPacket | null>(null);
  const [activeSampleForConfirm, setActiveSampleForConfirm] = useState<TrainingSample | null>(null);
  const [samples, setSamples] = useState<TrainingSample[]>([]);
  const [isLoadingDataset, setIsLoadingDataset] = useState(false);
  const [backendHealth, setBackendHealth] = useState<BackendHealthResponse | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [sqiGateError, setSqiGateError] = useState<string | null>(null);
  const [serverReadiness, setServerReadiness] = useState<ModelReadinessStatus | null>(null);
  const [serverClarke, setServerClarke] = useState<ClarkeErrorGridMetrics | null>(null);
  const [latestScanAnalysis, setLatestScanAnalysis] = useState<ScanAnalyzeResponse | null>(null);
  const [latestInsight, setLatestInsight] = useState<AgenticInsightResponse | null>(null);
  const [isRecordingScan, setIsRecordingScan] = useState(false);
  const [isAnalyzingScan, setIsAnalyzingScan] = useState(false);
  const [isRequestingInsight, setIsRequestingInsight] = useState(false);
  const [isSubmittingSample, setIsSubmittingSample] = useState(false);
  const [bleLogs, setBleLogs] = useState<string[]>([
    `[${formatLogTime()}] Siap memindai perangkat BLE ${PPG_WATCH_C3_NAME}`,
  ]);

  const stopNativeScanRef = useRef<(() => void) | null>(null);
  const activeBleSessionRef = useRef<ActiveBleSession | null>(null);
  const autoConnectInFlightRef = useRef(false);
  const autoIngestPendingRef = useRef(false);

  const realGreenRef = useRef<number[]>([]);
  const realIrRef = useRef<number[]>([]);
  const watchFramesRef = useRef<WatchTelemetryFrame[]>([]);
  const realMetaRef = useRef<{
    skinTempC: number | null;
    ambientLightUv: number | null;
    accelRmsG: number | null;
    heartRateBpm: number | null;
    prandialState: PrandialState;
    isFinalizing: boolean;
  }>({
    skinTempC: null,
    ambientLightUv: null,
    accelRmsG: null,
    heartRateBpm: null,
    prandialState: 'POST_MEAL_1H',
    isFinalizing: false,
  });

  const appendLog = useCallback((entry: string) => {
    setBleLogs((prev) => [`[${formatLogTime()}] ${entry}`, ...prev].slice(0, 30));
  }, []);

  const triggerHaptic = (style: Haptics.NotificationFeedbackType) => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(style).catch(() => {});
    }
  };

  const withTokenRetry = useCallback(
    async <T,>(fn: (token: string) => Promise<T>): Promise<T> => {
      const token = await getIdToken(false);
      try {
        return await fn(token);
      } catch (err) {
        if (err instanceof ApiHttpError && err.status === 401) {
          const refreshed = await getIdToken(true);
          return fn(refreshed);
        }
        throw err;
      }
    },
    [getIdToken]
  );

  const refreshBackendStatus = useCallback(async () => {
    try {
      const health = await GlucoPulseApi.getHealth();
      setBackendHealth(health);
      setBackendError(null);
      appendLog(`Server aktif (${health.service})`);

      if (user?.uid) {
        const ready = await withTokenRetry((token) => GlucoPulseApi.getReadiness(token));
        setServerReadiness(ready);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Server tidak dapat dijangkau';
      setBackendError(msg);
      appendLog(`Error backend: ${msg}`);
    }
  }, [appendLog, user, withTokenRetry]);

  useEffect(() => {
    let active = true;
    GlucoPulseApi.getHealth()
      .then((health) => {
        if (!active) return;
        setBackendHealth(health);
        setBackendError(null);
      })
      .catch((err) => {
        if (!active) return;
        setBackendError(err instanceof Error ? err.message : 'Server offline');
      });

    if (user?.uid) {
      Promise.resolve().then(() => {
        if (active) setIsLoadingDataset(true);
      });

      loadUserDatasetFromFirestore(user.uid)
        .then((loaded) => {
          if (!active) return;
          setSamples(loaded);

          const paired = loaded.filter(
            (s) =>
              s.verificationStatus === 'verified' &&
              s.needleGlucoseMgDl != null &&
              s.packet.preliminaryEstimateMgDl != null
          );
          if (paired.length > 0) {
            void withTokenRetry((token) =>
              GlucoPulseApi.evaluateClarkeGrid(
                token,
                paired.map((s) => s.needleGlucoseMgDl as number),
                paired.map((s) => s.packet.preliminaryEstimateMgDl as number)
              )
            )
              .then((metrics) => {
                if (active) setServerClarke(metrics);
              })
              .catch(() => {});
          }
        })
        .catch((err) => {
          if (active) {
            setBackendError(err instanceof Error ? err.message : 'Gagal memuat riwayat Firestore.');
          }
        })
        .finally(() => {
          if (active) setIsLoadingDataset(false);
        });

      withTokenRetry((token) => GlucoPulseApi.getReadiness(token))
        .then((ready) => {
          if (active) {
            setServerReadiness(ready);
          }
        })
        .catch((err) => {
          if (active) {
            setBackendError(err instanceof Error ? err.message : 'Gagal mengambil readiness ML.');
          }
        });
    }

    return () => {
      active = false;
      stopNativeScanRef.current?.();
      void activeBleSessionRef.current?.disconnect();
    };
  }, [user?.uid, withTokenRetry]);

  const readiness = serverReadiness ?? emptyReadiness(effectiveUserId);
  const clarkeMetrics = serverClarke;

  const refreshUserDataset = useCallback(async () => {
    if (!user?.uid) return;
    setIsLoadingDataset(true);
    try {
      const loaded = await loadUserDatasetFromFirestore(user.uid);
      setSamples(sortSamplesNewestFirst(loaded));

      const paired = loaded.filter(
        (s) =>
          s.verificationStatus === 'verified' &&
          s.needleGlucoseMgDl != null &&
          s.packet.preliminaryEstimateMgDl != null
      );
      if (paired.length > 0) {
        try {
          const metrics = await withTokenRetry((token) =>
            GlucoPulseApi.evaluateClarkeGrid(
              token,
              paired.map((s) => s.needleGlucoseMgDl as number),
              paired.map((s) => s.packet.preliminaryEstimateMgDl as number)
            )
          );
          setServerClarke(metrics);
        } catch {
          // Ignore optional evaluation error on refresh
        }
      }

      try {
        const ready = await withTokenRetry((token) => GlucoPulseApi.getReadiness(token));
        setServerReadiness(ready);
      } catch {
        // Ignore offline readiness refresh error
      }
    } catch (err) {
      setBackendError(err instanceof Error ? err.message : 'Gagal menyegarkan riwayat Firestore.');
    } finally {
      setIsLoadingDataset(false);
    }
  }, [user?.uid, withTokenRetry]);

  const setBleUuidPreset = (preset: BleUuidConfig['preset']) => {
    if (preset === 'ppg_watch_c3') {
      setBleUuidConfig({
        preset: 'ppg_watch_c3',
        targetDeviceName: PPG_WATCH_C3_NAME,
        serviceUuid: PPG_WATCH_C3_SERVICE_UUID,
        notifyCharacteristicUuid: PPG_WATCH_C3_CHAR_UUID,
        writeCharacteristicUuid: '',
      });
    } else if (preset === 'auto') {
      setBleUuidConfig({
        preset: 'auto',
        targetDeviceName: '',
        serviceUuid: '',
        notifyCharacteristicUuid: '',
        writeCharacteristicUuid: '',
      });
    } else if (preset === 'nordic_uart') {
      setBleUuidConfig({
        preset: 'nordic_uart',
        targetDeviceName: '',
        serviceUuid: NORDIC_UART_SERVICE_UUID,
        notifyCharacteristicUuid: NORDIC_UART_TX_CHAR_UUID,
        writeCharacteristicUuid: NORDIC_UART_RX_CHAR_UUID,
      });
    } else {
      setBleUuidConfig((prev) => ({ ...prev, preset: 'custom' }));
    }
  };

  const updateBleUuidConfig = (partial: Partial<BleUuidConfig>) => {
    setBleUuidConfig((prev) => ({ ...prev, ...partial, preset: 'custom' }));
  };

  const requestAgenticInsight = useCallback(
    async (
      packet?: PpgTelemetryPacket | null,
      prandialState: PrandialState = 'POST_MEAL_1H',
      forcePreview = true
    ): Promise<AgenticInsightResponse> => {
      setIsRequestingInsight(true);
      setBackendError(null);
      try {
        const targetPacket = packet ?? lastIngestedPacket ?? incomingPacket ?? samples[0]?.packet ?? null;
        if (!targetPacket) {
          throw new Error('Belum ada data scan PPG untuk dikirim ke /api/v1/ai/insight.');
        }

        const recentHistory = samples
          .filter((s) => s.needleGlucoseMgDl != null)
          .slice(0, 5)
          .map((s) => s.needleGlucoseMgDl as number);

        const insight = await withTokenRetry((token) =>
          GlucoPulseApi.getAgenticInsight(token, {
            scan_id: targetPacket.backendScanId ?? null,
            features: targetPacket.backendFeatures ?? null,
            predicted_glucose_mg_dl: targetPacket.preliminaryEstimateMgDl,
            confidence_interval_95: targetPacket.confidenceInterval95,
            prandial_state: prandialState,
            recent_glucose_history_mg_dl: recentHistory,
            language: 'id',
            force_preview: forcePreview,
          })
        );

        setLatestInsight(insight);
        setServerReadiness(insight.model_readiness);
        appendLog(`POST /api/v1/ai/insight (${insight.llm_model}) -> ${insight.status}`);
        return insight;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal meminta analisis AI dari backend.';
        setBackendError(msg);
        appendLog(`Error /api/v1/ai/insight: ${msg}`);
        throw err;
      } finally {
        setIsRequestingInsight(false);
      }
    },
    [appendLog, incomingPacket, lastIngestedPacket, samples, withTokenRetry]
  );

  const finishScanAndIngest = useCallback(
    async (
      basePacket: PpgTelemetryPacket,
      openModal: boolean,
      prandialState: PrandialState
    ): Promise<PpgTelemetryPacket | null> => {
      if (!user?.uid) {
        const msg = 'Harap masuk dengan akun Firebase terlebih dahulu.';
        setBackendError(msg);
        return null;
      }

      setIsRecordingScan(false);
      setIsAnalyzingScan(true);
      setBackendError(null);

      try {
        appendLog(
          `POST /api/v1/ppg/analyze-scan (${basePacket.green530nm.length} sampel @ 250Hz -> ONNX Consensus + Groq AI)`
        );
        const rawPayload = toBackendRawPacket(basePacket, user.uid);
        const recentHistory = samples
          .filter((s) => s.needleGlucoseMgDl != null)
          .slice(0, 5)
          .map((s) => s.needleGlucoseMgDl as number);

        const analyzeRes = await withTokenRetry((token) =>
          GlucoPulseApi.analyzeCompletedScan(token, {
            raw_packet: rawPayload,
            prandial_state: prandialState,
            recent_glucose_history_mg_dl: recentHistory,
            spo2_estimate: basePacket.spo2Estimate ?? null,
            language: 'id',
          })
        );

        const finalPacket: PpgTelemetryPacket = {
          ...basePacket,
          backendIngested: true,
          backendScanId: analyzeRes.scan_id,
          backendFeatureId: analyzeRes.feature_id,
          backendFeatures: analyzeRes.features,
          signalQualityScore: Math.round(analyzeRes.sqi_score * 100),
          heartRateBpm: Math.round(analyzeRes.features.heart_rate_bpm),
          hrvSdnnMs: Number(analyzeRes.features.hrv_sdnn_ms.toFixed(1)),
          hrvRmssdMs: Number(analyzeRes.features.hrv_rmssd_ms.toFixed(1)),
          preliminaryEstimateMgDl: analyzeRes.final_glucose_mg_dl,
          confidenceInterval95: analyzeRes.confidence_interval_95,
          clinicalAlertLevel: analyzeRes.clinical_alert_level,
          categoryLabel: analyzeRes.category_label,
          stabilityScorePct: analyzeRes.stability_score_pct,
          windowsAnalyzed: analyzeRes.windows_analyzed,
          predictionConfidencePct: analyzeRes.prediction_confidence_pct,
          modelIdUsed: analyzeRes.model_id_used,
        };

        setServerReadiness(analyzeRes.model_readiness);
        setLatestScanAnalysis(analyzeRes);
        setLatestInsight(analyzeRes.agentic_analysis);

        await saveMorphologyFeatureToFirestore(user.uid, analyzeRes.feature_id, {
          ...analyzeRes.features,
          predicted_glucose_mg_dl: analyzeRes.final_glucose_mg_dl,
          clinical_alert_level: analyzeRes.clinical_alert_level,
          prandial_state: prandialState,
          spo2: finalPacket.spo2Estimate ?? null,
          device_mac: finalPacket.deviceMac,
          category_label: analyzeRes.category_label,
          stability_score_pct: analyzeRes.stability_score_pct,
          windows_analyzed: analyzeRes.windows_analyzed,
          prediction_confidence_pct: analyzeRes.prediction_confidence_pct,
          confidence_interval_95: analyzeRes.confidence_interval_95,
          raw_iot_ppg_series: finalPacket.rawIoTPpgSeries ?? null,
          model_id_used: analyzeRes.model_id_used,
          extracted_at: analyzeRes.features.extracted_at ?? new Date().toISOString(),
        }).catch(() => {});

        const scannedSample: TrainingSample = {
          id: analyzeRes.scan_id,
          userId: effectiveUserId,
          packet: finalPacket,
          needleGlucoseMgDl: null,
          meterModel: 'PPG-Watch-C3 (ONNX)',
          prandialState,
          glucometerPhotoB64: null,
          verificationStatus: 'pending_needle',
          syncStatus: 'synced_backend',
          notes: `Scan ONNX (${analyzeRes.category_label})`,
          createdAt: finalPacket.capturedAt,
          verifiedAt: null,
        };
        setSamples((prev) =>
          sortSamplesNewestFirst([
            scannedSample,
            ...prev.filter(
              (item) =>
                item.id !== scannedSample.id &&
                item.packet.packetId !== finalPacket.packetId &&
                item.packet.backendScanId !== analyzeRes.scan_id
            ),
          ])
        );

        appendLog(
          `Hasil Pasti Scan: ${analyzeRes.final_glucose_mg_dl} mg/dL (${analyzeRes.category_label}) | Stabilitas ${analyzeRes.stability_score_pct}% (${analyzeRes.windows_analyzed} window) | AI: ${analyzeRes.agentic_analysis.llm_provider}`
        );

        setIncomingPacket(finalPacket);
        setLastIngestedPacket(finalPacket);
        setScanPhase('awaiting_confirm');
        setWatch((prev) => ({ ...prev, lastSyncAt: finalPacket.capturedAt }));
        triggerHaptic(Haptics.NotificationFeedbackType.Success);

        if (openModal) {
          router.push('/confirm-scan');
        }

        return finalPacket;
      } catch (err) {
        if (err instanceof ApiHttpError && err.status === 422) {
          const msg = `Kualitas sinyal ditolak backend (HTTP 422): ${err.message}`;
          setSqiGateError(msg);
          setScanPhase('idle');
          setScanProgress(0);
          appendLog(msg);
          return null;
        }
        const msg = err instanceof Error ? err.message : 'Gagal menganalisis sinyal scan di backend.';
        setBackendError(msg);
        setScanPhase('idle');
        appendLog(`Error /api/v1/ppg/analyze-scan: ${msg}`);
        return null;
      } finally {
        setIsAnalyzingScan(false);
      }
    },
    [appendLog, samples, user?.uid, withTokenRetry]
  );

  const finalizeRealBleBuffer = useCallback(
    async (prandialOverride?: PrandialState): Promise<PpgTelemetryPacket | null> => {
      if (realMetaRef.current.isFinalizing) return null;
      const green = realGreenRef.current;
      const ir = realIrRef.current;
      const frames = watchFramesRef.current;

      if (frames.length > 0 && green.length < 1250) {
        const validFrames = frames.filter((f) => f.finger === 1);
        if (validFrames.length === 0) {
          setBackendError(
            'Jari belum terdeteksi (finger: 0). Tempelkan jari ke sensor PPG-Watch-C3.'
          );
          return null;
        }

        autoIngestPendingRef.current = false;
        setIsRecordingScan(false);
        realMetaRef.current.isFinalizing = true;
        const currentDevice = activeBleSessionRef.current?.device ?? watch;
        const packet = buildPpgTelemetryPacketFromWatchFrames(currentDevice, validFrames);

        watchFramesRef.current = [];
        realGreenRef.current = [];
        realIrRef.current = [];
        setWatchFramesCount(0);
        setRealBufferCount(0);
        setScanPhase('receiving_ble');
        setScanProgress(100);

        try {
          return await finishScanAndIngest(
            packet,
            false,
            prandialOverride ?? realMetaRef.current.prandialState
          );
        } finally {
          realMetaRef.current.isFinalizing = false;
        }
      }

      if (green.length < 1250) {
        setBackendError(
          `Data BLE belum mencukupi (${frames.length} frame / ${green.length} sampel).`
        );
        return null;
      }

      autoIngestPendingRef.current = false;
      setIsRecordingScan(false);
      realMetaRef.current.isFinalizing = true;
      const sliceLen = Math.min(15000, green.length);
      const greenSlice = green.slice(0, sliceLen);
      const irSlice =
        ir.length >= sliceLen
          ? ir.slice(0, sliceLen)
          : greenSlice.map((val, i) => (i < ir.length ? ir[i] : Number((val * 0.92).toFixed(5))));

      const currentDevice = activeBleSessionRef.current?.device ?? watch;
      const packet = buildPpgTelemetryPacketFromSamples({
        device: currentDevice,
        green530nm: greenSlice,
        ir880nm: irSlice,
        skinTempC: realMetaRef.current.skinTempC,
        ambientLightUv: realMetaRef.current.ambientLightUv,
        accelRmsG: realMetaRef.current.accelRmsG,
        heartRateBpm: realMetaRef.current.heartRateBpm,
      });

      realGreenRef.current = [];
      realIrRef.current = [];
      watchFramesRef.current = [];
      setRealBufferCount(0);
      setWatchFramesCount(0);
      setScanPhase('receiving_ble');
      setScanProgress(100);

      try {
        return await finishScanAndIngest(
          packet,
          false,
          prandialOverride ?? realMetaRef.current.prandialState
        );
      } finally {
        realMetaRef.current.isFinalizing = false;
      }
    },
    [finishScanAndIngest, watch]
  );

  const handleParsedRealBleChunk = useCallback(
    (parsed: ParsedBlePpgResult, charUuid: string) => {
      if (parsed.skinTempC !== undefined) {
        realMetaRef.current.skinTempC = parsed.skinTempC;
        setLiveSkinTempC(parsed.skinTempC);
      }
      if (parsed.ambientLightUv !== undefined) {
        realMetaRef.current.ambientLightUv = parsed.ambientLightUv;
        setLiveAmbientUv(parsed.ambientLightUv);
      }
      if (parsed.accelRmsG !== undefined) {
        realMetaRef.current.accelRmsG = parsed.accelRmsG;
        setLiveAccelRmsG(parsed.accelRmsG);
      }
      if (parsed.heartRateBpm !== undefined && parsed.heartRateBpm > 0) {
        realMetaRef.current.heartRateBpm = parsed.heartRateBpm;
        setLiveHeartRate(parsed.heartRateBpm);
      }
      if (parsed.spo2 !== undefined) {
        setLiveSpo2(parsed.spo2);
      }
      if (parsed.ppgAmplitude !== undefined) {
        setLivePpgAmplitude(parsed.ppgAmplitude);
      }
      if (parsed.finger !== undefined) {
        setLiveFingerDetected(parsed.finger === 1);
      }

      if (
        parsed.ppgAmplitude !== undefined ||
        parsed.spo2 !== undefined ||
        parsed.finger !== undefined
      ) {
        const frame: WatchTelemetryFrame = {
          name: parsed.deviceName ?? PPG_WATCH_C3_NAME,
          bpm: parsed.heartRateBpm ?? realMetaRef.current.heartRateBpm ?? 0,
          spo2: parsed.spo2 ?? 0,
          ppg: parsed.ppgAmplitude ?? 0,
          finger: parsed.finger ?? 0,
          receivedAt: new Date().toISOString(),
        };

        setLatestWatchFrame(frame);
        setLiveWaveBuffer((prev) => [...prev, frame.ppg].slice(-60));
        setLiveIrBuffer([]);

        // Only accumulate & count scan frames when an explicit scan session is active
        if (!autoIngestPendingRef.current) {
          return;
        }

        if (frame.finger === 1) {
          watchFramesRef.current.push(frame);
        }
        setWatchFramesCount(watchFramesRef.current.length);
        setScanPhase('receiving_real_ble');
        setScanProgress(Math.min(100, Math.round((watchFramesRef.current.length / 12) * 100)));

        appendLog(
          `[Rekam Scan ${watchFramesRef.current.length}/12] bpm=${frame.bpm} spo2=${frame.spo2}% ppg=${frame.ppg} finger=${frame.finger}`
        );

        if (
          watchFramesRef.current.length >= 12 &&
          !realMetaRef.current.isFinalizing
        ) {
          autoIngestPendingRef.current = false;
          setIsRecordingScan(false);
          appendLog('12 frame PPG terkumpul -> menghitung hasil pasti & analisis Groq AI...');
          void finalizeRealBleBuffer();
        }
        return;
      }

      if (parsed.event === 'START' && autoIngestPendingRef.current) {
        realGreenRef.current = [];
        realIrRef.current = [];
        watchFramesRef.current = [];
        setRealBufferCount(0);
        setWatchFramesCount(0);
        setScanPhase('receiving_real_ble');
        setScanProgress(0);
        appendLog(`Sinyal START dari BLE (${charUuid.slice(0, 8)})`);
      }

      if (parsed.greenSamples.length > 0) {
        const irToAdd =
          parsed.irSamples.length === parsed.greenSamples.length
            ? parsed.irSamples
            : parsed.greenSamples.map((v, idx) =>
                idx < parsed.irSamples.length ? parsed.irSamples[idx] : Number((v * 0.92).toFixed(5))
              );

        setLiveWaveBuffer((prev) => [...prev, ...parsed.greenSamples].slice(-96));
        setLiveIrBuffer((prev) => [...prev, ...irToAdd].slice(-96));

        if (!autoIngestPendingRef.current) {
          return;
        }

        realGreenRef.current.push(...parsed.greenSamples);
        realIrRef.current.push(...irToAdd);

        const total = realGreenRef.current.length;
        setRealBufferCount(total);
        setScanPhase('receiving_real_ble');
        setScanProgress(Math.min(100, Math.round((total / 1500) * 100)));

        if (total >= 1500) {
          autoIngestPendingRef.current = false;
          setIsRecordingScan(false);
          void finalizeRealBleBuffer();
        }
      }

      if (parsed.event === 'DONE' && autoIngestPendingRef.current) {
        if (realGreenRef.current.length >= 1250 || watchFramesRef.current.length > 0) {
          autoIngestPendingRef.current = false;
          setIsRecordingScan(false);
          void finalizeRealBleBuffer();
        }
      }
    },
    [appendLog, finalizeRealBleBuffer]
  );

  const stopNativeBleScan = useCallback(() => {
    stopNativeScanRef.current?.();
    stopNativeScanRef.current = null;
    setIsScanningBleDevices(false);
  }, []);

  const connectRealBleDevice = useCallback(
    async (deviceId?: string) => {
      setBackendError(null);
      setWatch((prev) => ({ ...prev, connectionState: 'connecting' }));

      try {
        await activeBleSessionRef.current?.disconnect();
        activeBleSessionRef.current = null;
        stopNativeBleScan();

        const callbacks = {
          onParsedChunk: handleParsedRealBleChunk,
          onDisconnected: (reason?: string) => {
            activeBleSessionRef.current = null;
            setWatch((prev) => ({ ...prev, connectionState: 'disconnected' }));
            appendLog(reason || 'Koneksi Bluetooth terputus');
          },
          onLog: appendLog,
        };

        const session =
          Platform.OS === 'web'
            ? await connectViaWebBluetooth(bleUuidConfig, callbacks)
            : await (async () => {
                if (!deviceId) {
                  throw new Error('Pilih perangkat BLE dari daftar scan terlebih dahulu.');
                }
                return connectNativeBleDevice(deviceId, bleUuidConfig, callbacks);
              })();

        activeBleSessionRef.current = session;
        setWatch(session.device);
        realGreenRef.current = [];
        realIrRef.current = [];
        watchFramesRef.current = [];
        setRealBufferCount(0);
        setWatchFramesCount(0);
        appendLog(`Terhubung ke ${session.device.name} (${session.device.macAddress})`);
        triggerHaptic(Haptics.NotificationFeedbackType.Success);
      } catch (err) {
        setWatch((prev) => ({ ...prev, connectionState: 'disconnected' }));
        const msg = err instanceof Error ? err.message : 'Gagal menghubungkan perangkat BLE';
        setBackendError(msg);
        appendLog(`Error BLE: ${msg}`);
        throw err;
      }
    },
    [appendLog, bleUuidConfig, handleParsedRealBleChunk, stopNativeBleScan]
  );

  const startNativeBleScan = async () => {
    setBackendError(null);
    setDiscoveredDevices([]);
    setIsScanningBleDevices(true);
    autoConnectInFlightRef.current = false;
    appendLog(`Memindai BLE untuk ${bleUuidConfig.targetDeviceName || 'perangkat IoT'}...`);

    try {
      const stopFn = await scanNativeBleDevices(
        (dev) => {
          setDiscoveredDevices((prev) => {
            const exists = prev.some((item) => item.id === dev.id);
            if (exists) {
              return prev.map((item) => (item.id === dev.id ? dev : item));
            }
            return [dev, ...prev];
          });

          const target = bleUuidConfig.targetDeviceName.trim().toLowerCase();
          if (
            target &&
            dev.name.toLowerCase() === target &&
            !autoConnectInFlightRef.current &&
            !activeBleSessionRef.current
          ) {
            autoConnectInFlightRef.current = true;
            appendLog(`Ditemukan ${dev.name} -> menyambungkan otomatis...`);
            void connectRealBleDevice(dev.id).catch(() => {
              autoConnectInFlightRef.current = false;
            });
          }
        },
        (errMsg) => {
          setBackendError(errMsg);
          setIsScanningBleDevices(false);
        }
      );
      stopNativeScanRef.current = stopFn;

      setTimeout(() => {
        stopNativeBleScan();
      }, 12000);
    } catch (err) {
      setIsScanningBleDevices(false);
      const msg = err instanceof Error ? err.message : 'Gagal memulai pemindaian BLE.';
      setBackendError(msg);
      appendLog(msg);
    }
  };

  const disconnectRealBleDevice = async () => {
    await activeBleSessionRef.current?.disconnect();
    activeBleSessionRef.current = null;
    setWatch((prev) => ({ ...prev, connectionState: 'disconnected' }));
    setScanPhase('idle');
    appendLog('Koneksi Bluetooth diputus.');
  };

  const resetRealBleBuffer = () => {
    realGreenRef.current = [];
    realIrRef.current = [];
    watchFramesRef.current = [];
    autoIngestPendingRef.current = false;
    setIsRecordingScan(false);
    setIsAnalyzingScan(false);
    setRealBufferCount(0);
    setWatchFramesCount(0);
    setScanProgress(0);
    setScanPhase('idle');
    appendLog('Buffer sinyal PPG dibersihkan.');
  };

  const triggerRealWatchAnalyse = async (prandialState: PrandialState = 'POST_MEAL_1H') => {
    const session = activeBleSessionRef.current;
    if (!session) {
      throw new Error('Hubungkan PPG-Watch-C3 via Bluetooth terlebih dahulu.');
    }

    realMetaRef.current.prandialState = prandialState;
    autoIngestPendingRef.current = true;
    realGreenRef.current = [];
    realIrRef.current = [];
    watchFramesRef.current = [];
    setLatestScanAnalysis(null);
    setLatestInsight(null);
    setIsRecordingScan(true);
    setIsAnalyzingScan(false);
    setLiveWaveBuffer([]);
    setLiveIrBuffer([]);
    setRealBufferCount(0);
    setWatchFramesCount(0);
    setScanProgress(0);
    setSqiGateError(null);
    setBackendError(null);
    setScanPhase('receiving_real_ble');

    const sent = await session.sendCommand('ANALYSE\n');
    appendLog(
      sent
        ? 'Perintah ANALYSE terkirim -> merekam 12 frame bersih untuk analisis pasti...'
        : 'Merekam 12 frame PPG-Watch-C3 untuk menghitung hasil pasti...'
    );
  };

  const toggleWatchConnection = () => {
    if (activeBleSessionRef.current) {
      void disconnectRealBleDevice();
      return;
    }
    if (Platform.OS === 'web') {
      void connectRealBleDevice().catch(() => {});
    } else {
      void startNativeBleScan();
    }
  };

  const clearSqiGateError = () => setSqiGateError(null);

  const openIncomingConfirmModal = () => {
    if (!incomingPacket) return;
    setActiveSampleForConfirm(null);
    router.push('/confirm-scan');
  };

  const openSampleForVerification = (sample: TrainingSample) => {
    setActiveSampleForConfirm(sample);
    router.push('/confirm-scan');
  };

  const clearActiveConfirm = () => {
    setActiveSampleForConfirm(null);
  };

  const confirmTrainingSample = async ({
    packet,
    existingSampleId,
    needleGlucoseMgDl,
    meterModel,
    prandialState,
    glucometerPhotoB64,
    notes,
  }: ConfirmSamplePayload) => {
    if (!user?.uid) {
      throw new Error('Harap masuk dengan akun Firebase terlebih dahulu.');
    }
    setIsSubmittingSample(true);
    setBackendError(null);
    const nowIso = new Date().toISOString();

    try {
      appendLog(`POST /api/v1/ppg/train-manual (jarum=${needleGlucoseMgDl} mg/dL)`);
      const res = await withTokenRetry((token) =>
        GlucoPulseApi.trainManualSample(token, {
          needle_glucose_mg_dl: needleGlucoseMgDl,
          glucometer_device_model: meterModel,
          prandial_state: prandialState,
          scan_id: packet.backendScanId ?? null,
          features: packet.backendFeatures ?? null,
          raw_packet: packet.backendFeatures ? null : toBackendRawPacket(packet, user.uid),
          glucometer_photo_b64: glucometerPhotoB64 ?? null,
          notes: notes || null,
        })
      );

      if (res.model_readiness) {
        setServerReadiness(res.model_readiness);
      }
      if (res.clarke_metrics) {
        setServerClarke(res.clarke_metrics);
      }

      const calId =
        typeof res.calibration?.calibration_id === 'string'
          ? res.calibration.calibration_id
          : `CAL-${Date.now()}`;

      await saveCalibrationToFirestore(user.uid, calId, {
        calibration_id: calId,
        user_id: user.uid,
        scan_id: packet.backendScanId ?? packet.packetId,
        predicted_glucose_mg_dl: packet.preliminaryEstimateMgDl,
        needle_glucose_mg_dl: needleGlucoseMgDl,
        glucometer_device_model: meterModel,
        prandial_state: prandialState,
        sqi_at_calibration: (packet.signalQualityScore ?? 90) / 100,
        spo2: packet.spo2Estimate ?? null,
        raw_iot_ppg_series: packet.rawIoTPpgSeries ?? null,
        glucometer_photo_b64: glucometerPhotoB64 ?? null,
        notes: notes || '',
        calibrated_at: nowIso,
        ...(res.calibration ?? {}),
      });

      appendLog(`Terkirim ke backend & Firestore (${calId})`);

      const matchedExistingId =
        existingSampleId ??
        samples.find(
          (item) =>
            item.id === packet.packetId ||
            (packet.backendScanId != null &&
              (item.id === packet.backendScanId ||
                item.packet.backendScanId === packet.backendScanId))
        )?.id;

      if (matchedExistingId) {
        setSamples((prev) =>
          sortSamplesNewestFirst(
            prev.map((item) =>
              item.id === matchedExistingId
                ? {
                    ...item,
                    id: calId,
                    needleGlucoseMgDl,
                    meterModel,
                    prandialState,
                    glucometerPhotoB64: glucometerPhotoB64 ?? item.glucometerPhotoB64,
                    notes,
                    verificationStatus: 'verified',
                    syncStatus: 'synced_backend',
                    verifiedAt: nowIso,
                  }
                : item
            )
          )
        );
      } else {
        const newSample: TrainingSample = {
          id: calId,
          userId: effectiveUserId,
          packet,
          needleGlucoseMgDl,
          meterModel,
          prandialState,
          glucometerPhotoB64: glucometerPhotoB64 ?? null,
          verificationStatus: 'verified',
          syncStatus: 'synced_backend',
          notes,
          createdAt: packet.capturedAt,
          verifiedAt: nowIso,
        };
        setSamples((prev) => sortSamplesNewestFirst([newSample, ...prev]));
      }

      if (incomingPacket?.packetId === packet.packetId) {
        setIncomingPacket(null);
        setScanPhase('idle');
        setScanProgress(0);
      }
      setActiveSampleForConfirm(null);
      triggerHaptic(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim kalibrasi ke backend.';
      setBackendError(msg);
      appendLog(`Error /api/v1/ppg/train-manual: ${msg}`);
      throw err;
    } finally {
      setIsSubmittingSample(false);
    }
  };

  const savePendingSample = ({
    packet,
    meterModel,
    prandialState,
    glucometerPhotoB64,
    notes,
  }: SavePendingPayload) => {
    const pendingSample: TrainingSample = {
      id: packet.backendScanId ?? packet.packetId,
      userId: effectiveUserId,
      packet,
      needleGlucoseMgDl: null,
      meterModel,
      prandialState,
      glucometerPhotoB64: glucometerPhotoB64 ?? null,
      verificationStatus: 'pending_needle',
      syncStatus: packet.backendIngested ? 'synced_backend' : 'queued_firebase',
      notes,
      createdAt: packet.capturedAt,
      verifiedAt: null,
    };

    setSamples((prev) =>
      sortSamplesNewestFirst([
        pendingSample,
        ...prev.filter(
          (item) =>
            item.id !== pendingSample.id &&
            item.packet.packetId !== packet.packetId &&
            (!packet.backendScanId || item.packet.backendScanId !== packet.backendScanId)
        ),
      ])
    );
    setIncomingPacket(null);
    setScanPhase('idle');
    setScanProgress(0);
    setActiveSampleForConfirm(null);
  };

  const discardIncomingScan = () => {
    if (activeSampleForConfirm) {
      setSamples((prev) => prev.filter((item) => item.id !== activeSampleForConfirm.id));
    }
    setIncomingPacket(null);
    setActiveSampleForConfirm(null);
    setScanPhase('idle');
    setScanProgress(0);
  };

  const syncVerifiedSamples = async (): Promise<number> => {
    if (!user?.uid) {
      throw new Error('Harap masuk dengan akun Firebase terlebih dahulu.');
    }

    const toSync = samples.filter(
      (s) => s.verificationStatus === 'verified' && s.syncStatus !== 'synced_backend'
    );

    if (toSync.length > 0) {
      await withTokenRetry(async (token) => {
        for (const sample of toSync) {
          await GlucoPulseApi.trainManualSample(token, {
            needle_glucose_mg_dl: sample.needleGlucoseMgDl as number,
            glucometer_device_model: sample.meterModel,
            prandial_state: sample.prandialState,
            scan_id: sample.packet.backendScanId ?? null,
            features: sample.packet.backendFeatures ?? null,
            raw_packet: sample.packet.backendFeatures
              ? null
              : toBackendRawPacket(sample.packet, user.uid),
            glucometer_photo_b64: sample.glucometerPhotoB64 ?? null,
            notes: sample.notes || null,
          });
        }
        return true;
      });
      setSamples((prev) =>
        prev.map((s) =>
          s.verificationStatus === 'verified' ? { ...s, syncStatus: 'synced_backend' } : s
        )
      );
    }

    const paired = samples.filter(
      (s) =>
        s.verificationStatus === 'verified' &&
        s.needleGlucoseMgDl != null &&
        s.packet.preliminaryEstimateMgDl != null
    );

    if (paired.length > 0) {
      const metrics = await withTokenRetry((token) =>
        GlucoPulseApi.evaluateClarkeGrid(
          token,
          paired.map((s) => s.needleGlucoseMgDl as number),
          paired.map((s) => s.packet.preliminaryEstimateMgDl as number)
        )
      );
      setServerClarke(metrics);
      appendLog(
        `Clarke Grid backend: Zona A+B ${metrics.clinically_acceptable_ab_pct}% (MARD ${metrics.mard_percent}%)`
      );
    }

    const ready = await withTokenRetry((token) => GlucoPulseApi.getReadiness(token));
    setServerReadiness(ready);
    triggerHaptic(Haptics.NotificationFeedbackType.Success);
    return toSync.length;
  };

  const exportDatasetText = (format: 'csv' | 'json'): string => {
    if (format === 'csv') {
      return buildDatasetCsvExport(samples);
    }
    return JSON.stringify(
      samples.map((s) => ({
        id: s.id,
        captured_at: s.createdAt,
        prandial_state: s.prandialState,
        meter_model: s.meterModel,
        needle_glucose_mg_dl: s.needleGlucoseMgDl,
        ppg_predicted_mg_dl: s.packet.preliminaryEstimateMgDl,
        sqi_pct: s.packet.signalQualityScore,
        heart_rate_bpm: s.packet.heartRateBpm,
        spo2_pct: s.packet.spo2Estimate,
        raw_iot_ppg_series: s.packet.rawIoTPpgSeries ?? [],
        crc32_checksum: s.packet.crc32Checksum,
        notes: s.notes,
      })),
      null,
      2
    );
  };

  return (
    <WatchContext.Provider
      value={{
        watch,
        scanPhase,
        scanProgress,
        liveWaveBuffer,
        liveIrBuffer,
        liveHeartRate,
        liveSpo2,
        livePpgAmplitude,
        liveFingerDetected,
        latestWatchFrame,
        watchFramesCount,
        liveSkinTempC,
        liveAmbientUv,
        liveAccelRmsG,
        realBufferCount,
        discoveredDevices,
        isScanningBleDevices,
        bleUuidConfig,
        incomingPacket,
        lastIngestedPacket,
        activeSampleForConfirm,
        samples,
        isLoadingDataset,
        bleLogs,
        backendHealth,
        backendError,
        sqiGateError,
        readiness,
        clarkeMetrics,
        latestScanAnalysis,
        latestInsight,
        isRecordingScan,
        isAnalyzingScan,
        isRequestingInsight,
        isSubmittingSample,
        setBleUuidPreset,
        updateBleUuidConfig,
        startNativeBleScan,
        stopNativeBleScan,
        connectRealBleDevice,
        disconnectRealBleDevice,
        triggerRealWatchAnalyse,
        finalizeRealBleBuffer,
        resetRealBleBuffer,
        toggleWatchConnection,
        clearSqiGateError,
        openIncomingConfirmModal,
        openSampleForVerification,
        clearActiveConfirm,
        confirmTrainingSample,
        savePendingSample,
        discardIncomingScan,
        requestAgenticInsight,
        refreshBackendStatus,
        refreshUserDataset,
        syncVerifiedSamples,
        exportDatasetText,
      }}>
      {children}
    </WatchContext.Provider>
  );
}

export function useWatch() {
  const ctx = useContext(WatchContext);
  if (!ctx) {
    throw new Error('useWatch must be used inside WatchProvider');
  }
  return ctx;
}
