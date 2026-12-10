const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function decodeBase64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/=]/g, '');
  const len = clean.length;
  let padding = 0;
  if (len >= 2 && clean[len - 1] === '=') padding += 1;
  if (len >= 2 && clean[len - 2] === '=') padding += 1;

  const byteLen = Math.floor((len * 3) / 4) - padding;
  const bytes = new Uint8Array(Math.max(0, byteLen));

  let byteIndex = 0;
  for (let i = 0; i < len; i += 4) {
    const c1 = BASE64_CHARS.indexOf(clean[i]);
    const c2 = BASE64_CHARS.indexOf(clean[i + 1]);
    const c3 = BASE64_CHARS.indexOf(clean[i + 2]);
    const c4 = BASE64_CHARS.indexOf(clean[i + 3]);

    const triplet =
      ((c1 & 0x3f) << 18) |
      ((c2 & 0x3f) << 12) |
      ((Math.max(0, c3) & 0x3f) << 6) |
      (Math.max(0, c4) & 0x3f);

    if (byteIndex < byteLen) bytes[byteIndex++] = (triplet >> 16) & 0xff;
    if (byteIndex < byteLen) bytes[byteIndex++] = (triplet >> 8) & 0xff;
    if (byteIndex < byteLen) bytes[byteIndex++] = triplet & 0xff;
  }

  return bytes;
}

export function encodeUtf8ToBase64(text: string): string {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) {
    bytes[i] = text.charCodeAt(i) & 0xff;
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triplet = (b1 << 16) | (b2 << 8) | b3;

    out += BASE64_CHARS[(triplet >> 18) & 0x3f];
    out += BASE64_CHARS[(triplet >> 12) & 0x3f];
    out += i + 1 < bytes.length ? BASE64_CHARS[(triplet >> 6) & 0x3f] : '=';
    out += i + 2 < bytes.length ? BASE64_CHARS[triplet & 0x3f] : '=';
  }
  return out;
}

export interface ParsedBlePpgResult {
  deviceName?: string;
  greenSamples: number[];
  irSamples: number[];
  ppgAmplitude?: number;
  spo2?: number;
  finger?: number;
  skinTempC?: number;
  ambientLightUv?: number;
  accelRmsG?: number;
  heartRateBpm?: number;
  event?: 'START' | 'DONE';
  previewLabel: string;
}

function bytesToAscii(bytes: Uint8Array): string {
  let str = '';
  for (let i = 0; i < bytes.length; i += 1) {
    str += String.fromCharCode(bytes[i]);
  }
  return str;
}

function isMostlyPrintableText(bytes: Uint8Array): boolean {
  if (bytes.length === 0) return false;
  let printable = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    if ((b >= 32 && b <= 126) || b === 10 || b === 13 || b === 9) {
      printable += 1;
    }
  }
  return printable / bytes.length >= 0.85;
}

function extractNumberArray(val: unknown): number[] {
  if (!Array.isArray(val)) return [];
  return val.map((v) => Number(v)).filter((n) => Number.isFinite(n));
}

function parseJsonPayload(obj: Record<string, unknown>, out: ParsedBlePpgResult): void {
  if (typeof obj.name === 'string' && obj.name.trim()) {
    out.deviceName = obj.name.trim();
  }

  const evt = String(obj.event ?? obj.status ?? '').toUpperCase();
  if (evt.includes('START')) out.event = 'START';
  if (evt.includes('DONE') || evt.includes('COMPLETE') || evt.includes('END')) {
    out.event = 'DONE';
  }

  const greenArr = extractNumberArray(
    obj.led_green_530nm ?? obj.green530nm ?? obj.green ?? obj.g_arr
  );
  const irArr = extractNumberArray(obj.led_ir_880nm ?? obj.ir880nm ?? obj.ir ?? obj.ir_arr);

  if (greenArr.length > 0) out.greenSamples.push(...greenArr);
  if (irArr.length > 0) out.irSamples.push(...irArr);

  // Format: {"name":"PPG-Watch-C3","bpm":78,"spo2":98,"ppg":142,"finger":1}
  const scalarPpg = Number(obj.ppg ?? obj.g ?? obj.green_val ?? obj.ppg_green ?? obj.ch1);
  if (Number.isFinite(scalarPpg)) {
    out.ppgAmplitude = scalarPpg;
    if (greenArr.length === 0) {
      out.greenSamples.push(scalarPpg);
    }
  }

  const singleIr = obj.ir_val ?? obj.ppg_ir ?? obj.ch2 ?? (Array.isArray(obj.ir) ? undefined : obj.ir);
  const irNum = Number(singleIr);
  if (Number.isFinite(irNum) && irArr.length === 0) {
    out.irSamples.push(irNum);
  } else if (Number.isFinite(scalarPpg) && irArr.length === 0) {
    out.irSamples.push(Number((scalarPpg * 0.92).toFixed(4)));
  }

  const spo2Val = Number(obj.spo2 ?? obj.SpO2);
  if (Number.isFinite(spo2Val) && spo2Val >= 50 && spo2Val <= 100) {
    out.spo2 = spo2Val;
  }

  if (obj.finger !== undefined) {
    out.finger = Number(obj.finger) ? 1 : 0;
  }

  const temp = Number(obj.skin_temp_c ?? obj.temp ?? obj.temperature);
  if (Number.isFinite(temp) && temp >= 20 && temp <= 45) out.skinTempC = temp;

  const uv = Number(obj.ambient_light_uv ?? obj.uv ?? obj.ambient);
  if (Number.isFinite(uv) && uv >= 0 && uv <= 1000) out.ambientLightUv = uv;

  const accel = Number(obj.accel_rms_g ?? obj.accel ?? obj.motion);
  if (Number.isFinite(accel) && accel >= 0 && accel <= 20) {
    out.accelRmsG = accel;
  } else {
    const ax = Number(obj.ax);
    const ay = Number(obj.ay);
    const az = Number(obj.az);
    if (Number.isFinite(ax) && Number.isFinite(ay) && Number.isFinite(az)) {
      const mag = Math.abs(Math.sqrt(ax * ax + ay * ay + az * az) - 1.0);
      out.accelRmsG = Number(mag.toFixed(3));
    }
  }

  const bpm = Number(obj.heart_rate_bpm ?? obj.bpm ?? obj.hr);
  if (Number.isFinite(bpm) && bpm >= 0 && bpm <= 240) out.heartRateBpm = bpm;
}

/**
 * Parses real IoT Bluetooth chunks into PPG dual-wavelength samples + telemetry.
 * Supports:
 * 1) JSON objects / NDJSON lines ({"green":[...],"ir":[...]} or {"g":...,"ir":...})
 * 2) CSV lines ("green,ir" or "green,ir,temp,accel")
 * 3) Binary Little-Endian Float32 pairs (8 bytes/sample) or Uint16 pairs (4 bytes/sample)
 */
export function parseIncomingBleChunk(
  bytes: Uint8Array,
  pendingTextBuffer: { current: string }
): ParsedBlePpgResult {
  const out: ParsedBlePpgResult = {
    greenSamples: [],
    irSamples: [],
    previewLabel: `${bytes.length}B`,
  };

  if (bytes.length === 0) return out;

  if (isMostlyPrintableText(bytes)) {
    const chunkText = bytesToAscii(bytes);
    pendingTextBuffer.current += chunkText;

    // Handle complete JSON objects or newline-delimited lines
    const lines = pendingTextBuffer.current.split(/\r?\n/);
    const endsWithNewline = chunkText.endsWith('\n') || chunkText.endsWith('\r');

    let completeCount = endsWithNewline ? lines.length : lines.length - 1;
    // If single packet JSON without trailing newline is valid JSON, parse it immediately
    if (!endsWithNewline && lines.length === 1) {
      const trimmed = lines[0].trim();
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        completeCount = 1;
        pendingTextBuffer.current = '';
      }
    } else {
      pendingTextBuffer.current = endsWithNewline ? '' : lines[lines.length - 1];
    }

    for (let i = 0; i < completeCount; i += 1) {
      const line = lines[i].trim();
      if (!line) continue;

      const upper = line.toUpperCase();
      if (upper === 'ANALYSE_START' || upper === 'START') {
        out.event = 'START';
        continue;
      }
      if (upper === 'ANALYSE_DONE' || upper === 'DONE' || upper === 'END') {
        out.event = 'DONE';
        continue;
      }

      if (line.startsWith('{')) {
        try {
          const parsed = JSON.parse(line) as Record<string, unknown>;
          parseJsonPayload(parsed, out);
          continue;
        } catch {
          // Ignore malformed partial line
        }
      }

      // CSV format: green,ir[,temp,accel]
      const parts = line.split(/[,\s;]+/).map((p) => Number(p));
      if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
        out.greenSamples.push(parts[0]);
        out.irSamples.push(parts[1]);
        if (parts.length >= 3 && Number.isFinite(parts[2]) && parts[2] >= 20 && parts[2] <= 45) {
          out.skinTempC = parts[2];
        }
        if (parts.length >= 4 && Number.isFinite(parts[3]) && parts[3] >= 0 && parts[3] <= 20) {
          out.accelRmsG = parts[3];
        }
      } else if (parts.length === 1 && Number.isFinite(parts[0])) {
        out.greenSamples.push(parts[0]);
        out.irSamples.push(parts[0] * 0.92);
      }
    }

    out.previewLabel = `UTF8 +${out.greenSamples.length} pts`;
    return out;
  }

  // Binary Little-Endian payload
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Check if Float32 pairs (multiple of 8 bytes) look like valid floats
  if (bytes.length >= 8 && bytes.length % 8 === 0) {
    let validFloats = true;
    const gTemp: number[] = [];
    const irTemp: number[] = [];
    for (let offset = 0; offset < bytes.length; offset += 8) {
      const g = view.getFloat32(offset, true);
      const ir = view.getFloat32(offset + 4, true);
      if (
        !Number.isFinite(g) ||
        !Number.isFinite(ir) ||
        Math.abs(g) > 1e7 ||
        Math.abs(ir) > 1e7 ||
        (Math.abs(g) > 0 && Math.abs(g) < 1e-6)
      ) {
        validFloats = false;
        break;
      }
      gTemp.push(Number(g.toFixed(5)));
      irTemp.push(Number(ir.toFixed(5)));
    }
    if (validFloats && gTemp.length > 0) {
      out.greenSamples.push(...gTemp);
      out.irSamples.push(...irTemp);
      out.previewLabel = `F32 +${gTemp.length} pts`;
      return out;
    }
  }

  // Fallback: Uint16 Little-Endian pairs [green_u16, ir_u16]
  if (bytes.length >= 4 && bytes.length % 4 === 0) {
    for (let offset = 0; offset < bytes.length; offset += 4) {
      const gRaw = view.getUint16(offset, true);
      const irRaw = view.getUint16(offset + 2, true);
      out.greenSamples.push(Number(((gRaw / 65535) * 2.5).toFixed(5)));
      out.irSamples.push(Number(((irRaw / 65535) * 2.5).toFixed(5)));
    }
    out.previewLabel = `U16 +${out.greenSamples.length} pts`;
    return out;
  }

  // Standard BLE Heart Rate Measurement (0x2A37): [flags, hr_u8/u16]
  if (bytes.length >= 2) {
    const flags = bytes[0];
    const isUint16 = (flags & 0x01) !== 0;
    const hr = isUint16 && bytes.length >= 3 ? view.getUint16(1, true) : bytes[1];
    if (hr >= 30 && hr <= 220) {
      out.heartRateBpm = hr;
      out.previewLabel = `HR ${hr} bpm`;
    }
  }

  return out;
}
