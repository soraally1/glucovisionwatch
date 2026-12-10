export type GlucoseUnit = 'mg/dL' | 'mmol/L';

export type DiabetesType = 'NONE' | 'T1D' | 'T2D' | 'PRE' | 'GDM';

export type BiologicalSex = 'M' | 'F' | 'O';

export type PrandialState =
  | 'FASTING'
  | 'PRE_MEAL'
  | 'POST_MEAL_1H'
  | 'POST_MEAL_2H'
  | 'BEDTIME';

export type ClinicalAlertLevel =
  | 'HYPOGLYCEMIA_CRITICAL'
  | 'HYPOGLYCEMIA_MILD'
  | 'EUGLYCEMIA_NORMAL'
  | 'HYPERGLYCEMIA_ELEVATED'
  | 'HYPERGLYCEMIA_CRITICAL';

export type ReadinessStage =
  | 'NEEDS_MORE_DATA'
  | 'CALIBRATING_ACCURACY'
  | 'READY_NORMAL_CONVERGED';

export type VerificationStatus = 'pending_needle' | 'verified' | 'discarded';
export type SyncStatus = 'local_only' | 'synced_backend' | 'queued_firebase';
export type PpgChannelKey = 'green' | 'ir';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  age: number;
  biologicalSex: BiologicalSex;
  diabetesType: DiabetesType;
  skinToneFitzpatrick: number;
  calibrationCount: number;
  isDeveloper: boolean;
  avatarB64?: string | null;
  unitPreference: GlucoseUnit;
  consentResearchData: boolean;
  authMode: 'firebase';
  createdAt: string;
  updatedAt: string;
}

export type WatchConnectionState = 'disconnected' | 'scanning' | 'connecting' | 'connected';

export type BleTransportType = 'simulated' | 'web_bluetooth' | 'native_ble';

export interface BleDiscoveredDevice {
  id: string;
  name: string;
  rssi: number | null;
  serviceUuids: string[];
}

export interface BleUuidConfig {
  preset: 'ppg_watch_c3' | 'auto' | 'nordic_uart' | 'custom';
  targetDeviceName: string;
  serviceUuid: string;
  notifyCharacteristicUuid: string;
  writeCharacteristicUuid: string;
}

export interface WatchTelemetryFrame {
  name: string;
  bpm: number;
  spo2: number;
  ppg: number;
  finger: number;
  receivedAt: string;
}

export interface WatchDevice {
  id: string;
  name: string;
  macAddress: string;
  firmwareVersion: string;
  batteryPercent: number;
  rssi: number;
  connectionState: WatchConnectionState;
  connectionTransport: BleTransportType;
  activeWavelengths: ('530nm' | '880nm')[];
  lastSyncAt: string | null;
}

export interface PpgRawPacket {
  scan_id?: string | null;
  user_id: string;
  device_mac: string;
  firmware_version: string;
  sampling_rate_hz: number;
  duration_ms: number;
  led_green_530nm: number[];
  led_ir_880nm: number[];
  ambient_light_uv: number;
  skin_temp_c: number;
  accel_rms_g: number;
  crc32_checksum: number;
  compressed_image_b64?: string | null;
  captured_at: string;
}

export interface ExtractedMorphologyFeatures {
  feature_id?: string;
  scan_id: string;
  user_id: string;
  sqi_score: number;
  sqi_passed: boolean;
  heart_rate_bpm: number;
  hrv_sdnn_ms: number;
  hrv_rmssd_ms: number;
  systolic_peak_amp_green: number;
  systolic_peak_amp_ir: number;
  diastolic_peak_amp_ir: number;
  dicrotic_notch_ratio: number;
  augmentation_index: number;
  pulse_width_half_max_ms: number;
  crest_time_ms: number;
  delta_t_stiffness_ms: number;
  ac_dc_ratio_green: number;
  ac_dc_ratio_ir: number;
  r_ratio_optical: number;
  apg_b_over_a: number;
  apg_d_over_a: number;
  apg_aging_index: number;
  spectral_entropy: number;
  skin_temp_c?: number;
  ambient_light_uv?: number;
  predicted_glucose_mg_dl?: number | null;
  prediction_confidence?: number | null;
  clarke_zone_estimate?: string | null;
  model_id_used?: string | null;
  storage_blob_uri?: string;
  extracted_at?: string;
}

export interface ModelReadinessStatus {
  user_id: string;
  total_calibrations: number;
  required_calibrations: number;
  progress_pct: number;
  mard_percent: number;
  clarke_zone_ab_pct: number;
  is_ready_for_agent_insight: boolean;
  stage: ReadinessStage;
  guidance_message: string;
}

export interface IngestResponse {
  status: string;
  scan_id: string;
  feature_id: string;
  sqi_score: number;
  sqi_passed: boolean;
  predicted_glucose_mg_dl: number | null;
  confidence_interval_95: [number, number] | null;
  prediction_confidence?: number | null;
  model_id_used?: string | null;
  clinical_alert_level: ClinicalAlertLevel | string | null;
  model_readiness?: ModelReadinessStatus | null;
  features: ExtractedMorphologyFeatures;
}

export interface ManualTrainingSampleRequest {
  needle_glucose_mg_dl: number;
  glucometer_device_model: string;
  prandial_state: PrandialState;
  scan_id?: string | null;
  raw_packet?: PpgRawPacket | null;
  features?: ExtractedMorphologyFeatures | null;
  glucometer_photo_b64?: string | null;
  notes?: string | null;
}

export interface ManualTrainingResponse {
  status?: string;
  calibration?: Record<string, unknown>;
  model_readiness?: ModelReadinessStatus;
  clarke_metrics?: ClarkeErrorGridMetrics;
  message?: string;
  [key: string]: unknown;
}

export interface AgenticInsightRequest {
  scan_id?: string | null;
  features?: ExtractedMorphologyFeatures | null;
  predicted_glucose_mg_dl?: number | null;
  confidence_interval_95?: [number, number] | null;
  prandial_state: PrandialState;
  recent_glucose_history_mg_dl: number[];
  language?: 'id' | 'en';
  force_preview?: boolean;
}

export interface AgenticInsightResponse {
  status: 'INSIGHT_GENERATED' | 'CALIBRATION_REQUIRED';
  model_readiness: ModelReadinessStatus;
  final_glucose_mg_dl?: number | null;
  category_label?: string | null;
  agent_reasoning_steps: string[];
  summary: string;
  glucose_interpretation: string;
  cardiovascular_ppg_note: string;
  recommendations: string[];
  requires_needle_confirmation: boolean;
  disclaimer: string;
  llm_provider: string;
  llm_model: string;
}

export interface ScanAnalyzeRequest {
  raw_packet: PpgRawPacket;
  prandial_state: PrandialState;
  recent_glucose_history_mg_dl: number[];
  spo2_estimate?: number | null;
  language?: 'id' | 'en';
}

export interface ScanAnalyzeResponse {
  status: string;
  scan_id: string;
  feature_id: string;
  final_glucose_mg_dl: number;
  final_glucose_mmol_l: number;
  category_label: string;
  clinical_alert_level: ClinicalAlertLevel | string;
  prediction_confidence: number;
  prediction_confidence_pct: number;
  stability_score_pct: number;
  windows_analyzed: number;
  sqi_score: number;
  sqi_passed: boolean;
  confidence_interval_95: [number, number];
  model_id_used: string;
  model_readiness: ModelReadinessStatus;
  features: ExtractedMorphologyFeatures;
  agentic_analysis: AgenticInsightResponse;
}

export interface ClarkeErrorGridMetrics {
  total_samples: number;
  zone_a_count: number;
  zone_b_count: number;
  zone_c_count: number;
  zone_d_count: number;
  zone_e_count: number;
  zone_a_pct: number;
  zone_b_pct: number;
  zone_c_pct: number;
  zone_d_pct: number;
  zone_e_pct: number;
  clinically_acceptable_ab_pct: number;
  mard_percent: number;
  rmse_mg_dl: number;
  mae_mg_dl: number;
  clinical_gate_passed: boolean;
}

export interface BackendHealthResponse {
  service: string;
  status: string;
  environment?: string;
  xgboost_enabled?: boolean;
  pytorch_1dcnn_enabled?: boolean;
  numpy_1dcnn_fallback_ready?: boolean;
  onnx_runtime_enabled?: boolean;
  onnx_model_path?: string | null;
  groq_agent_configured?: boolean;
  groq_model?: string;
  global_model_id?: string;
  global_clarke_ab_pct?: number;
  global_mard_percent?: number;
}

export interface OnnxModelInfoResponse {
  status: string;
  onnx_runtime_enabled: boolean;
  active_global_model_id: string;
  registered_models_count: number;
  personalized_users_count: number;
  model_id: string;
  architecture: string;
  version: string;
  trained_at_utc?: string;
  feature_columns: string[];
  blend_weights?: Record<string, number>;
  onnx_spec?: Record<string, unknown>;
  dataset_report?: Record<string, unknown>;
  oof_5fold_subject_grouped_metrics?: Record<string, unknown>;
  full_cohort_fit_metrics?: Record<string, unknown>;
  confidence_and_precision_oof?: Record<string, unknown>;
  confidence_and_precision_full_onnx?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface OnnxPredictRequest {
  user_id?: string | null;
  prandial_state?: PrandialState;
  raw_packet?: PpgRawPacket | null;
  raw_iot_ppg_series?: number[] | null;
  heart_rate_bpm?: number;
  skin_temp_c?: number;
  ambient_light_uv?: number;
  accel_rms_g?: number;
  feature_vector?: number[] | null;
  sqi_score?: number;
  features?: ExtractedMorphologyFeatures | null;
}

export interface OnnxPredictResponse {
  status: string;
  input_mode:
    | 'raw_packet_250hz'
    | 'iot_watch_ppg_series'
    | 'feature_vector_20d'
    | 'extracted_features';
  scan_id: string;
  model_id_used: string;
  onnx_runtime_active: boolean;
  predicted_glucose_mg_dl: number;
  predicted_glucose_mmol_l: number;
  confidence_interval_95: [number, number];
  prediction_confidence: number;
  prediction_confidence_pct: number;
  clinical_alert_level: ClinicalAlertLevel | string;
  sqi_score: number;
  feature_columns: string[];
  feature_values: Record<string, number>;
  model_readiness: ModelReadinessStatus;
}

export interface PpgTelemetryPacket {
  packetId: string;
  deviceId: string;
  deviceName: string;
  deviceMac: string;
  firmwareVersion: string;
  capturedAt: string;
  sampleRateHz: number;
  durationMs: number;
  green530nm: number[];
  ir880nm: number[];
  rawIoTPpgSeries?: number[];
  rawWatchFrames?: WatchTelemetryFrame[];
  crc32Checksum: number;
  skinTempC: number | null;
  ambientLightUv: number | null;
  accelRmsG: number | null;
  heartRateBpm: number | null;
  spo2Estimate?: number | null;
  hrvSdnnMs: number | null;
  hrvRmssdMs: number | null;
  signalQualityScore: number | null; // 0..100
  preliminaryEstimateMgDl: number | null;
  confidenceInterval95: [number, number] | null;
  clinicalAlertLevel: ClinicalAlertLevel | string | null;
  categoryLabel?: string | null;
  stabilityScorePct?: number | null;
  windowsAnalyzed?: number | null;
  predictionConfidencePct?: number | null;
  modelIdUsed?: string | null;
  backendIngested: boolean;
  backendScanId?: string;
  backendFeatureId?: string;
  backendFeatures?: ExtractedMorphologyFeatures;
}

export interface TrainingSample {
  id: string;
  userId: string;
  packet: PpgTelemetryPacket;
  needleGlucoseMgDl: number | null;
  meterModel: string;
  prandialState: PrandialState;
  glucometerPhotoB64?: string | null;
  verificationStatus: VerificationStatus;
  syncStatus: SyncStatus;
  notes: string;
  createdAt: string;
  verifiedAt: string | null;
}
