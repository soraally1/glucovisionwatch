import { collection, doc, getDocs, limit, orderBy, query, setDoc } from 'firebase/firestore';

import { ENV } from '@/config/env';
import { getFirebaseServices } from '@/services/firebase-client';
import { PrandialState, TrainingSample } from '@/types/glucovision';

export function classifyClarkeZone(ref: number, pred: number): 'A' | 'B' | 'C' | 'D' | 'E' {
  if ((ref <= 70 && pred <= 70) || Math.abs(pred - ref) <= 0.2 * ref) {
    return 'A';
  }
  if ((ref >= 180 && pred <= 70) || (ref <= 70 && pred >= 180)) {
    return 'E';
  }
  if (
    (ref >= 70 && ref <= 290 && pred >= ref + 110) ||
    (ref >= 130 && ref <= 180 && pred <= (7 / 5) * ref - 182)
  ) {
    return 'C';
  }
  if (
    (ref >= 240 && pred >= 70 && pred <= 180) ||
    (ref <= 175 / 3 && pred <= 180 && pred >= 70) ||
    (ref >= 175 / 3 && ref <= 70 && pred >= (6 / 5) * ref)
  ) {
    return 'D';
  }
  return 'B';
}

export async function saveCalibrationToFirestore(
  userId: string,
  calibrationId: string,
  payload: Record<string, unknown>
): Promise<void> {
  const fb = getFirebaseServices();
  if (!fb) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const ref = doc(fb.db, 'users', userId, 'calibrations', calibrationId);
  await setDoc(ref, payload);
}

export async function saveMorphologyFeatureToFirestore(
  userId: string,
  featureId: string,
  payload: Record<string, unknown>
): Promise<void> {
  const fb = getFirebaseServices();
  if (!fb) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  const ref = doc(fb.db, 'users', userId, 'morphology_features', featureId);
  await setDoc(ref, payload);
}

export async function loadUserDatasetFromFirestore(userId: string): Promise<TrainingSample[]> {
  const fb = getFirebaseServices();
  if (!fb) return [];

  const [calSnap, featSnap] = await Promise.all([
    getDocs(
      query(
        collection(fb.db, 'users', userId, 'calibrations'),
        orderBy('calibrated_at', 'desc'),
        limit(100)
      )
    ),
    getDocs(
      query(
        collection(fb.db, 'users', userId, 'morphology_features'),
        orderBy('extracted_at', 'desc'),
        limit(100)
      )
    ),
  ]);

  const featureByScanId = new Map<string, Record<string, unknown>>();
  for (const d of featSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const scanId = typeof data.scan_id === 'string' ? data.scan_id : d.id;
    featureByScanId.set(scanId, data);
  }

  const results: TrainingSample[] = [];
  const usedScanIds = new Set<string>();

  for (const d of calSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const scanId = typeof data.scan_id === 'string' ? data.scan_id : d.id;
    usedScanIds.add(scanId);
    const feat = featureByScanId.get(scanId);

    const sqiRaw = Number(data.sqi_at_calibration ?? feat?.sqi_score ?? 0);
    const sqiPct = sqiRaw > 1 ? Math.round(sqiRaw) : Math.round(sqiRaw * 100);
    const predVal =
      data.predicted_glucose_mg_dl != null
        ? Number(data.predicted_glucose_mg_dl)
        : feat?.predicted_glucose_mg_dl != null
          ? Number(feat.predicted_glucose_mg_dl)
          : null;
    const needleVal =
      data.needle_glucose_mg_dl != null ? Number(data.needle_glucose_mg_dl) : null;

    results.push({
      id: d.id,
      userId,
      packet: {
        packetId: scanId,
        deviceId: 'ppg-watch-c3',
        deviceName: 'PPG-Watch-C3',
        deviceMac: String(data.device_mac ?? '-'),
        firmwareVersion: String(data.firmware_version ?? 'ble-live'),
        capturedAt: String(data.calibrated_at ?? feat?.extracted_at ?? new Date().toISOString()),
        sampleRateHz: 250,
        durationMs: 6000,
        green530nm: [],
        ir880nm: [],
        rawIoTPpgSeries: Array.isArray(data.raw_iot_ppg_series)
          ? (data.raw_iot_ppg_series as number[])
          : undefined,
        crc32Checksum: Number(data.crc32_checksum ?? 0),
        skinTempC: feat?.skin_temp_c != null ? Number(feat.skin_temp_c) : null,
        ambientLightUv: feat?.ambient_light_uv != null ? Number(feat.ambient_light_uv) : null,
        accelRmsG: null,
        heartRateBpm: feat?.heart_rate_bpm != null ? Number(feat.heart_rate_bpm) : null,
        spo2Estimate: data.spo2 != null ? Number(data.spo2) : null,
        hrvSdnnMs: feat?.hrv_sdnn_ms != null ? Number(feat.hrv_sdnn_ms) : null,
        hrvRmssdMs: feat?.hrv_rmssd_ms != null ? Number(feat.hrv_rmssd_ms) : null,
        signalQualityScore: sqiPct > 0 ? sqiPct : null,
        preliminaryEstimateMgDl: predVal,
        confidenceInterval95: null,
        clinicalAlertLevel:
          typeof feat?.clinical_alert_level === 'string' ? feat.clinical_alert_level : null,
        backendIngested: true,
        backendScanId: scanId,
        backendFeatureId: typeof feat?.feature_id === 'string' ? feat.feature_id : undefined,
      },
      needleGlucoseMgDl: needleVal,
      meterModel: String(data.glucometer_device_model ?? 'Glukometer Jarum'),
      prandialState: (data.prandial_state as PrandialState) ?? 'FASTING',
      glucometerPhotoB64:
        typeof data.glucometer_photo_b64 === 'string' ? data.glucometer_photo_b64 : null,
      verificationStatus: needleVal != null ? 'verified' : 'pending_needle',
      syncStatus: 'synced_backend',
      notes: typeof data.notes === 'string' ? data.notes : '',
      createdAt: String(data.calibrated_at ?? new Date().toISOString()),
      verifiedAt: needleVal != null ? String(data.calibrated_at ?? new Date().toISOString()) : null,
    });
  }

  for (const d of featSnap.docs) {
    const feat = d.data() as Record<string, unknown>;
    const scanId = typeof feat.scan_id === 'string' ? feat.scan_id : d.id;
    if (usedScanIds.has(scanId)) continue;

    const sqiRaw = Number(feat.sqi_score ?? 0);
    const sqiPct = sqiRaw > 1 ? Math.round(sqiRaw) : Math.round(sqiRaw * 100);
    const capturedIso = String(feat.extracted_at ?? feat.created_at ?? new Date().toISOString());
    const ciTuple =
      Array.isArray(feat.confidence_interval_95) && feat.confidence_interval_95.length === 2
        ? ([Number(feat.confidence_interval_95[0]), Number(feat.confidence_interval_95[1])] as [
            number,
            number,
          ])
        : null;

    results.push({
      id: scanId,
      userId,
      packet: {
        packetId: scanId,
        deviceId: 'ppg-watch-c3',
        deviceName: 'PPG-Watch-C3',
        deviceMac: typeof feat.device_mac === 'string' ? feat.device_mac : '-',
        firmwareVersion: 'ble-live',
        capturedAt: capturedIso,
        sampleRateHz: 250,
        durationMs: 6000,
        green530nm: [],
        ir880nm: [],
        rawIoTPpgSeries: Array.isArray(feat.raw_iot_ppg_series)
          ? (feat.raw_iot_ppg_series as number[])
          : undefined,
        crc32Checksum: 0,
        skinTempC: feat.skin_temp_c != null ? Number(feat.skin_temp_c) : null,
        ambientLightUv: feat.ambient_light_uv != null ? Number(feat.ambient_light_uv) : null,
        accelRmsG: null,
        heartRateBpm: feat.heart_rate_bpm != null ? Number(feat.heart_rate_bpm) : null,
        spo2Estimate: feat.spo2 != null ? Number(feat.spo2) : null,
        hrvSdnnMs: feat.hrv_sdnn_ms != null ? Number(feat.hrv_sdnn_ms) : null,
        hrvRmssdMs: feat.hrv_rmssd_ms != null ? Number(feat.hrv_rmssd_ms) : null,
        signalQualityScore: sqiPct > 0 ? sqiPct : null,
        preliminaryEstimateMgDl:
          feat.predicted_glucose_mg_dl != null ? Number(feat.predicted_glucose_mg_dl) : null,
        confidenceInterval95: ciTuple,
        clinicalAlertLevel:
          typeof feat.clinical_alert_level === 'string' ? feat.clinical_alert_level : null,
        categoryLabel:
          typeof feat.category_label === 'string' ? feat.category_label : undefined,
        stabilityScorePct:
          feat.stability_score_pct != null ? Number(feat.stability_score_pct) : undefined,
        windowsAnalyzed:
          feat.windows_analyzed != null ? Number(feat.windows_analyzed) : undefined,
        predictionConfidencePct:
          feat.prediction_confidence_pct != null
            ? Number(feat.prediction_confidence_pct)
            : undefined,
        modelIdUsed: typeof feat.model_id_used === 'string' ? feat.model_id_used : undefined,
        backendIngested: true,
        backendScanId: scanId,
        backendFeatureId: d.id,
      },
      needleGlucoseMgDl: null,
      meterModel: 'PPG-Watch-C3 (ONNX)',
      prandialState: (feat.prandial_state as PrandialState) ?? 'FASTING',
      glucometerPhotoB64: null,
      verificationStatus: 'pending_needle',
      syncStatus: 'synced_backend',
      notes: '',
      createdAt: capturedIso,
      verifiedAt: null,
    });
  }

  results.sort((a, b) => {
    const ta = Date.parse(a.createdAt || a.packet.capturedAt || '') || 0;
    const tb = Date.parse(b.createdAt || b.packet.capturedAt || '') || 0;
    return tb - ta;
  });

  return results;
}

export function buildDatasetCsvExport(samples: TrainingSample[]): string {
  const header = [
    'sample_id',
    'captured_at',
    'device_name',
    'prandial_state',
    'meter_model',
    'needle_glucose_mg_dl',
    'ppg_predicted_mg_dl',
    'abs_error_mg_dl',
    'ard_percent',
    'clarke_zone',
    'sqi_percent',
    'heart_rate_bpm',
    'spo2_percent',
    'crc32_checksum',
    'sync_status',
  ].join(',');

  const rows = samples.map((s) => {
    const needle = s.needleGlucoseMgDl;
    const pred = s.packet.preliminaryEstimateMgDl;
    const absErr = needle != null && pred != null ? Math.abs(pred - needle).toFixed(1) : '';
    const ard =
      needle != null && pred != null
        ? ((Math.abs(pred - needle) / Math.max(needle, 1)) * 100).toFixed(2)
        : '';
    const zone = needle != null && pred != null ? classifyClarkeZone(needle, pred) : '';

    return [
      s.id,
      s.createdAt,
      s.packet.deviceName,
      s.prandialState,
      `"${s.meterModel.replace(/"/g, '""')}"`,
      needle ?? '',
      pred ?? '',
      absErr,
      ard,
      zone,
      s.packet.signalQualityScore ?? '',
      s.packet.heartRateBpm ?? '',
      s.packet.spo2Estimate ?? '',
      s.packet.crc32Checksum,
      s.syncStatus,
    ].join(',');
  });

  return [header, ...rows].join('\n');
}

export function buildBackendPayloadPreview(sample: TrainingSample) {
  return {
    api_base_url: ENV.apiBaseUrl,
    endpoints: {
      ingest: 'POST /api/v1/ppg/ingest',
      train_manual: 'POST /api/v1/ppg/train-manual',
      insight: 'POST /api/v1/ai/insight',
    },
    ppg_raw_packet: {
      user_id: sample.userId,
      device_mac: sample.packet.deviceMac,
      firmware_version: sample.packet.firmwareVersion,
      sampling_rate_hz: sample.packet.sampleRateHz,
      duration_ms: sample.packet.durationMs,
      led_green_530nm_len: sample.packet.green530nm.length,
      led_ir_880nm_len: sample.packet.ir880nm.length,
      raw_iot_ppg_len: sample.packet.rawIoTPpgSeries?.length ?? 0,
      skin_temp_c: sample.packet.skinTempC,
      ambient_light_uv: sample.packet.ambientLightUv,
      accel_rms_g: sample.packet.accelRmsG,
      crc32_checksum: sample.packet.crc32Checksum,
      captured_at: sample.packet.capturedAt,
    },
    manual_training_payload: {
      needle_glucose_mg_dl: sample.needleGlucoseMgDl,
      glucometer_device_model: sample.meterModel,
      prandial_state: sample.prandialState,
      scan_id: sample.packet.backendScanId ?? null,
      has_glucometer_photo_b64: Boolean(sample.glucometerPhotoB64),
      notes: sample.notes,
    },
  };
}
