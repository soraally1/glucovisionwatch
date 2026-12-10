import { ClinicalAlertLevel, GlucoseUnit, PrandialState } from '@/types/glucovision';

/**
 * Generates a physiologically plausible arterial PPG pulse sample at time `t` (seconds).
 * Produces systolic peak + dicrotic notch / diastolic reflection wave + gentle respiratory modulation,
 * clean enough to pass the backend's 0.5-8.0Hz Butterworth bandpass + SQI >= 0.75 quality gate.
 */
export function evaluatePpgPulse(t: number, bpm: number, phaseOffset = 0, amplitude = 1): number {
  const period = 60 / bpm;
  const phase = ((t + phaseOffset) % period) / period;

  const systolic = Math.exp(-Math.pow((phase - 0.18) / 0.08, 2));
  const diastolic = 0.42 * Math.exp(-Math.pow((phase - 0.44) / 0.11, 2));
  const resp = 0.05 * Math.sin(2 * Math.PI * 0.25 * t + phaseOffset);

  return (1.2 + (systolic + diastolic + resp) * 0.35) * amplitude;
}

/**
 * Generates synchronized dual-wavelength 250Hz PPG buffers:
 * default 1500 samples = 6 seconds (meets backend 1250..15000 sample constraint).
 */
export function generateDualChannel250HzPpg(
  sampleCount = 1500,
  bpm = 72,
  noiseLevel = 0.004,
  seedOffset = 0
): { green530nm: number[]; ir880nm: number[] } {
  const green530nm: number[] = [];
  const ir880nm: number[] = [];
  const dt = 1 / 250;

  for (let i = 0; i < sampleCount; i += 1) {
    const t = i * dt + seedOffset;
    const n1 = Math.sin(i * 1.7 + seedOffset) * noiseLevel;
    const n2 = Math.cos(i * 2.3 + seedOffset) * noiseLevel;

    green530nm.push(Number((evaluatePpgPulse(t, bpm, 0, 1.0) + n1).toFixed(5)));
    ir880nm.push(Number((evaluatePpgPulse(t, bpm, 0.015, 0.92) + n2).toFixed(5)));
  }

  return { green530nm, ir880nm };
}

export function downsampleForChart(samples: number[], targetPoints = 120): number[] {
  if (samples.length <= targetPoints) return samples;
  const step = samples.length / targetPoints;
  const out: number[] = [];
  for (let i = 0; i < targetPoints; i += 1) {
    out.push(samples[Math.floor(i * step)]);
  }
  return out;
}

export function formatGlucoseValue(mgDl: number, unit: GlucoseUnit): string {
  if (unit === 'mmol/L') {
    return (mgDl / 18.0182).toFixed(1);
  }
  return Math.round(mgDl).toString();
}

export function parseGlucoseInputToMgDl(rawValue: string, unit: GlucoseUnit): number | null {
  const normalized = rawValue.replace(',', '.').trim();
  const num = Number(normalized);
  if (!Number.isFinite(num) || num <= 0) {
    return null;
  }
  if (unit === 'mmol/L') {
    return Number((num * 18.0182).toFixed(1));
  }
  return Number(num.toFixed(1));
}

export function getGlucoseCategory(
  mgDl: number,
  alertLevel?: ClinicalAlertLevel | string | null
): {
  label: string;
  tone: 'danger' | 'success' | 'warning';
} {
  if (alertLevel === 'HYPOGLYCEMIA_CRITICAL' || mgDl < 54) {
    return { label: 'Rendah Kritis', tone: 'danger' };
  }
  if (alertLevel === 'HYPOGLYCEMIA_MILD' || mgDl < 70) {
    return { label: 'Rendah Ringan', tone: 'warning' };
  }
  if (alertLevel === 'EUGLYCEMIA_NORMAL' || mgDl <= 140) {
    return { label: 'Normal', tone: 'success' };
  }
  if (alertLevel === 'HYPERGLYCEMIA_ELEVATED' || mgDl <= 240) {
    return { label: 'Tinggi / Meningkat', tone: 'warning' };
  }
  return { label: 'Tinggi Kritis', tone: 'danger' };
}

export const PRANDIAL_STATE_LABELS: Record<PrandialState, string> = {
  FASTING: 'Puasa',
  PRE_MEAL: 'Sebelum Makan',
  POST_MEAL_1H: '1 Jam Stlh Makan',
  POST_MEAL_2H: '2 Jam Stlh Makan',
  BEDTIME: 'Sebelum Tidur',
};
