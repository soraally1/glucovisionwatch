import { ENV } from '@/config/env';
import {
  AgenticInsightRequest,
  AgenticInsightResponse,
  BackendHealthResponse,
  ClarkeErrorGridMetrics,
  IngestResponse,
  ManualTrainingResponse,
  ManualTrainingSampleRequest,
  ModelReadinessStatus,
  OnnxModelInfoResponse,
  OnnxPredictRequest,
  OnnxPredictResponse,
  PpgRawPacket,
  ScanAnalyzeRequest,
  ScanAnalyzeResponse,
} from '@/types/glucovision';

export class ApiHttpError extends Error {
  status: number;
  detail: unknown;

  constructor(status: number, message: string, detail?: unknown) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
    this.detail = detail;
  }
}

/**
 * IEEE 802.3 CRC-32 over Float32 Little-Endian [led_green_530nm || led_ir_880nm].
 * Required by POST /api/v1/ppg/ingest & /api/v1/ppg/train-manual.
 */
export function computePpgCrc32(green530nm: number[], ir880nm: number[]): number {
  const buffer = new ArrayBuffer((green530nm.length + ir880nm.length) * 4);
  const view = new DataView(buffer);
  let offset = 0;

  for (let i = 0; i < green530nm.length; i += 1, offset += 4) {
    view.setFloat32(offset, green530nm[i], true);
  }
  for (let i = 0; i < ir880nm.length; i += 1, offset += 4) {
    view.setFloat32(offset, ir880nm[i], true);
  }

  const bytes = new Uint8Array(buffer);
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  const unsigned = (crc ^ 0xffffffff) >>> 0;
  return unsigned === 0 ? 1 : unsigned;
}

function extractErrorMessage(data: unknown, status: number): string {
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (typeof obj.detail === 'string') return obj.detail;
    if (Array.isArray(obj.detail) && obj.detail.length > 0) {
      const first = obj.detail[0] as Record<string, unknown>;
      if (typeof first?.msg === 'string') return first.msg;
    }
    if (obj.error && typeof obj.error === 'object') {
      const errObj = obj.error as Record<string, unknown>;
      if (typeof errObj.message === 'string') return errObj.message;
    }
  }
  return `HTTP ${status}`;
}

async function apiRequest<T>(
  path: string,
  token?: string | null,
  body?: unknown
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${ENV.apiBaseUrl}${path}`, {
    method: body ? 'POST' : 'GET',
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text };
  }

  if (!res.ok) {
    throw new ApiHttpError(res.status, extractErrorMessage(data, res.status), data);
  }

  return data as T;
}

export const GlucoPulseApi = {
  getHealth: () => apiRequest<BackendHealthResponse>('/health'),

  getOnnxModelInfo: () => apiRequest<OnnxModelInfoResponse>('/api/v1/ml/onnx-model'),

  getReadiness: (token: string) =>
    apiRequest<ModelReadinessStatus>('/api/v1/ml/readiness', token),

  ingestPpgScan: (token: string, payload: PpgRawPacket) =>
    apiRequest<IngestResponse>('/api/v1/ppg/ingest', token, payload),

  analyzeCompletedScan: (token: string, payload: ScanAnalyzeRequest) =>
    apiRequest<ScanAnalyzeResponse>('/api/v1/ppg/analyze-scan', token, payload),

  predictOnnx: (token: string, payload: OnnxPredictRequest) =>
    apiRequest<OnnxPredictResponse>('/api/v1/ppg/predict-onnx', token, payload),

  trainManualSample: (token: string, payload: ManualTrainingSampleRequest) =>
    apiRequest<ManualTrainingResponse>('/api/v1/ppg/train-manual', token, payload),

  getAgenticInsight: (token: string, payload: AgenticInsightRequest) =>
    apiRequest<AgenticInsightResponse>('/api/v1/ai/insight', token, payload),

  evaluateClarkeGrid: (
    token: string,
    reference_mg_dl: number[],
    predicted_mg_dl: number[]
  ) =>
    apiRequest<ClarkeErrorGridMetrics>('/api/v1/ml/clarke-evaluate', token, {
      reference_mg_dl,
      predicted_mg_dl,
    }),
};
