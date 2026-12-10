# GlucoPulse PPG — Panduan Implementasi Frontend

Dokumen ini berisi seluruh spesifikasi fitur, alur UX, struktur data Firestore, integrasi BLE sensor, kompresi gambar (tanpa Firebase Storage), dan kontrak API backend yang perlu diimplementasikan di aplikasi **Frontend (Web / Next.js / React / Mobile)**.

---

## 1. Setup Environment & Firebase di Frontend

### 1.1 Environment Variables Frontend (`.env.local`)
Tambahkan variabel berikut di project frontend Anda:

```env
NEXT_PUBLIC_API_BASE_URL=https://<nama-project-backend-anda>.vercel.app

# Firebase Client SDK (Auth & Firestore saja — TANPA Firebase Storage)
NEXT_PUBLIC_FIREBASE_API_KEY=your_web_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=glucowatch-58883.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=glucowatch-58883
NEXT_PUBLIC_FIREBASE_APP_ID=your_web_app_id
```

> **ATURAN KEAMANAN KETAT:**
> - **JANGAN PERNAH** menaruh `GROQ_API_KEY`, `FIREBASE_PRIVATE_KEY`, atau `FIREBASE_SERVICE_ACCOUNT_B64` di frontend.
> - Pastikan domain frontend Anda (contoh `https://app-anda.vercel.app` dan `http://localhost:3000`) sudah didaftarkan di variabel `ALLOWED_ORIGINS` pada backend Vercel agar tidak diblokir **CORS**.

---

## 2. Daftar Modul yang Harus Diimplementasikan di Frontend

### Modul 1: Autentikasi & Profil Medis Pasien (Firebase Auth + Firestore)
- [ ] **Login / Register** menggunakan Firebase Authentication (Email/Password atau Google Sign-In).
- [ ] **Token Management**: Setiap request `POST` dan `GET /api/v1/ml/readiness` ke backend wajib menyertakan header:
  ```http
  Authorization: Bearer <await auth.currentUser.getIdToken()>
  ```
- [ ] **Onboarding Profil Pasien** — simpan ke Firestore `/users/{uid}` dengan field wajib sesuai `firestore.rules`:
  - `user_id`: `string` (harus sama dengan `auth.currentUser.uid`, immutable)
  - `email`: `string`
  - `display_name`: `string` (`1..120` karakter)
  - `age`: `number` (`18..120`)
  - `biological_sex`: `"M" | "F" | "O"`
  - `diabetes_type`: `"NONE" | "T1D" | "T2D" | "PRE" | "GDM"`
  - `skin_tone_fitzpatrick`: `number` (`1..6`)
  - `calibration_count`: `0` (wajib `0` saat create pertama kali)
  - `avatar_b64`: `string` *(opsional, gambar profil terkompresi Base64 maks. `300.000` karakter)*
  - `created_at` & `updated_at`: ISO-8601 string atau Firestore `serverTimestamp()`

---

### Modul 2: Koneksi Smartwatch BLE GATT & Akuisisi Sinyal PPG 250Hz
- [ ] **Koneksi BLE**: Gunakan **Web Bluetooth API** (`navigator.bluetooth.requestDevice`) untuk Web atau `react-native-ble-plx` untuk Mobile.
- [ ] **Buffering Dual-Wavelength 250Hz**:
  - Tangkap 2 channel secara sinkron: `led_green_530nm` dan `led_ir_880nm`.
  - Durasi minimal **5 detik (`1.250` sampel/channel)** dan maksimal **60 detik (`15.000` sampel/channel)**.
  - Rekomendasi UX: gunakan jendela **6–8 detik (`1.500–2.000` sampel)** agar cepat diproses dan akurasi HRV optimal.
- [ ] **Live Waveform & Motion Indicator**:
  - Tampilkan grafik real-time sinyal PPG saat proses scanning berlangsung.
  - Pantau `accel_rms_g` secara live; tampilkan peringatan *"Jangan gerakkan pergelangan tangan"* jika `accel_rms_g > 0.35`.
- [ ] **Generator Checksum IEEE 802.3 CRC-32**:
  - Frontend wajib menghitung `crc32_checksum` (Float32 Little-Endian atas `[led_green_530nm || led_ir_880nm]`) sebelum mengirim ke backend (lihat kode siap pakai di Bagian 4).

---

### Modul 3: Kompresi Gambar Client-Side (Simpan di Firestore Tanpa Firebase Storage)
Karena backend & Firebase **tidak menggunakan Firebase Storage**, seluruh gambar (foto profil, foto layar glukometer jarum, atau snapshot grafik) wajib dikompresi di frontend menjadi Base64 sebelum dikirim/disimpan:
- [ ] Kompresi gambar dengan resize maksimal `800px` dan kualitas JPEG/WebP `0.6–0.7`.
- [ ] Validasi panjang string Base64 sebelum submit (batas aman di bawah limit 1 MiB dokumen Firestore):
  - `avatar_b64` $\le 300.000$ karakter
  - `compressed_image_b64` & `glucometer_photo_b64` $\le 500.000$ karakter ($\approx 375\text{ KB}$)

---

### Modul 4: Live Scan & Estimasi Glukosa (`POST /api/v1/ppg/ingest`)
- [ ] **Tombol "Analyze"**:
  1. Kumpulkan buffer 250Hz (`led_green_530nm`, `led_ir_880nm`), `skin_temp_c`, `ambient_light_uv`, `accel_rms_g`.
  2. Hitung `crc32_checksum`.
  3. Kirim ke `POST /api/v1/ppg/ingest`.
- [ ] **Tampilan Hasil Scan**:
  - Nilai utama: `predicted_glucose_mg_dl` (`mg/dL`) + rentang `confidence_interval_95` (`[low, high]`).
  - Badge status warna berdasarkan `clinical_alert_level`:
    - `HYPOGLYCEMIA_CRITICAL` ($< 54$) $\rightarrow$ Merah Berkedip + Peringatan Darurat
    - `HYPOGLYCEMIA_MILD` ($54\text{–}69.9$) $\rightarrow$ Oranye
    - `EUGLYCEMIA_NORMAL` ($70\text{–}140$) $\rightarrow$ Hijau
    - `HYPERGLYCEMIA_ELEVATED` ($140.1\text{–}240$) $\rightarrow$ Kuning/Oranye
    - `HYPERGLYCEMIA_CRITICAL` ($> 240$) $\rightarrow$ Merah + Wajib Konfirmasi Jarum
  - Metrik kardiovaskular PPG: `features.heart_rate_bpm`, `features.hrv_sdnn_ms`, `features.hrv_rmssd_ms`, dan `sqi_score` (tampilkan sebagai persentase kualitas sinyal, misal `91%`).
  - Simpan `scan_id`, `feature_id`, dan `features` di state lokal agar bisa langsung dipakai untuk **Agentic AI Insight** atau **Kalibrasi Tusuk Jari**.
- [ ] **Penanganan Error SQI (`HTTP 422`)**:
  - Jika backend mengembalikan `422`, tampilkan modal/toast instruksi agar pasien merilekskan tangan dan mengulang scan.

---

### Modul 5: Alur Manual Training 1-per-1 (Glukometer Jarum + Sensor PPG)
Alur utama untuk melatih model ML personal pasien satu per satu hingga akurasinya mendekati nilai normal:

- [ ] **Halaman / Modal "Kalibrasi & Training Manual"**:
  1. **Step 1 — Input Tes Jarum**: Pasien melakukan tes darah dengan glukometer tusuk jari lalu memasukkan:
     - `needle_glucose_mg_dl` (`20.0–600.0 mg/dL`)
     - `prandial_state`: `"FASTING"` (Puasa) | `"PRE_MEAL"` (Sebelum Makan) | `"POST_MEAL_1H"` (1 Jam Setelah Makan) | `"POST_MEAL_2H"` (2 Jam Setelah Makan) | `"BEDTIME"` (Sebelum Tidur)
     - `glucometer_device_model` (contoh: `"Accu-Chek Guide"`)
     - *(Opsional)* Upload/ambil foto layar glukometer $\rightarrow$ kompres ke `glucometer_photo_b64`
  2. **Step 2 — Verifikasi Sinyal Sensor**: Pasien menekan tombol **"Scan Sensor untuk Verifikasi"** (atau memakai `features` dari scan yang baru selesai).
  3. **Step 3 — Submit ke `POST /api/v1/ppg/train-manual`**:
     - Kirim `needle_glucose_mg_dl` + `raw_packet` (atau `features`) + `glucometer_photo_b64`.
     - Simpan juga record `calibration` yang dikembalikan backend ke Firestore `/users/{uid}/calibrations/{calibration_id}` agar riwayat pasien tersimpan permanen.
- [ ] **Widget Progress Bar Kesiapan Model (`GET /api/v1/ml/readiness`)**:
  - Tampilkan `total_calibrations / required_calibrations` (default `5` sampel), `progress_pct`, `mard_percent`, dan `clarke_zone_ab_pct`.
  - Tampilkan badge status `stage`:
    - `NEEDS_MORE_DATA`: *"Tahap Pengumpulan Data Kalibrasi (X/5)"*
    - `CALIBRATING_ACCURACY`: *"Menyesuaikan Akurasi Model..."*
    - `READY_NORMAL_CONVERGED`: *"Model Personal Siap & Terkalibrasi — Agentic AI Aktif"*

---

### Modul 6: Agentic AI Clinical Interpreter (`POST /api/v1/ai/insight`)
- [ ] **Trigger Otomatis / Tombol "Analisis Agentic AI"** di halaman hasil akhir scanning:
  - Kirim `features` (dari response `/api/v1/ppg/ingest`), `predicted_glucose_mg_dl`, `confidence_interval_95`, `prandial_state`, `recent_glucose_history_mg_dl` (ambil 3–5 nilai glukosa terakhir dari Firestore), dan `language: "id"`.
- [ ] **Render 2 Kondisi Response**:
  1. Jika `status === "CALIBRATION_REQUIRED"`:
     - Tampilkan pesan `summary` & progress bar `model_readiness` beserta tombol CTA **"Lakukan Kalibrasi Tusuk Jari Sekarang"**.
  2. Jika `status === "INSIGHT_GENERATED"`:
     - Tampilkan kartu **Ringkasan AI (`summary`)**
     - **Interpretasi Glukosa (`glucose_interpretation`)**
     - **Catatan Sinyal Jantung & PPG (`cardiovascular_ppg_note`)**
     - **Daftar Rekomendasi (`recommendations[]`)**
     - **Banner Peringatan Wajib** jika `requires_needle_confirmation === true` (*"Disarankan melakukan konfirmasi dengan glukometer tusuk jari"*)
     - *(Opsional Accordion)* **Jejak Penalaran Agentic (`agent_reasoning_steps[]`)**
     - **Footer Disclaimer Medis (`disclaimer`)**

---

### Modul 7: Dashboard Riwayat & Clarke Error Grid Chart
- [ ] **Grafik Tren Glukosa Harian**: Ambil dari Firestore `/users/{uid}/morphology_features` (urutkan berdasarkan `extracted_at`).
- [ ] **Grafik Akurasi Klinis (Clarke Error Grid Zones A–E)**:
  - Kumpulkan pasangan `(needle_glucose_mg_dl, predicted_glucose_mg_dl)` dari riwayat kalibrasi pasien di Firestore.
  - Kirim array ke `POST /api/v1/ml/clarke-evaluate`.
  - Tampilkan scatter plot Clarke Error Grid beserta metrik **Zone A+B (%)**, **MARD (%)**, **RMSE**, dan badge **Clinical Gate Passed**.

---

## 3. Ringkasan Seluruh Endpoint API

| Method | Endpoint | Auth | Fungsi Utama di Frontend |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Cek status server & konfigurasi Groq/ML |
| `GET` | `/api/v1/ml/readiness` | Firebase JWT | Cek progress kalibrasi & kesiapan Agentic AI |
| `POST` | `/api/v1/ppg/ingest` | Firebase JWT | Kirim sinyal BLE 250Hz saat tekan "Analyze" $\rightarrow$ hasil glukosa + SQI |
| `POST` | `/api/v1/ppg/train-manual` | Firebase JWT | Training manual 1-per-1 (nilai glukometer jarum + sinyal sensor + foto) |
| `POST` | `/api/v1/ppg/calibrate` | Firebase JWT | Kalibrasi berbasis `scan_id` yang baru di-ingest |
| `POST` | `/api/v1/ai/insight` | Firebase JWT | Keterangan & rekomendasi hasil akhir scan oleh Groq Agentic AI |
| `POST` | `/api/v1/ml/clarke-evaluate` | Firebase JWT | Hitung metrik Clarke Error Grid (Zones A–E, MARD, RMSE) untuk chart |

---

## 4. Kode Helper TypeScript Siap Pakai (`src/lib/glucopulseClient.ts`)

```typescript
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "https://your-backend.vercel.app";

export type PrandialState =
  | "FASTING"
  | "PRE_MEAL"
  | "POST_MEAL_1H"
  | "POST_MEAL_2H"
  | "BEDTIME";

/**
 * 1. Hitung IEEE 802.3 CRC-32 (Float32 Little-Endian) atas [green530nm || ir880nm]
 */
export function computePpgCrc32(green530nm: number[], ir880nm: number[]): number {
  const buffer = new ArrayBuffer((green530nm.length + ir880nm.length) * 4);
  const view = new DataView(buffer);
  let offset = 0;

  for (let i = 0; i < green530nm.length; i++, offset += 4) {
    view.setFloat32(offset, green530nm[i], true);
  }
  for (let i = 0; i < ir880nm.length; i++, offset += 4) {
    view.setFloat32(offset, ir880nm[i], true);
  }

  const bytes = new Uint8Array(buffer);
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * 2. Kompresi File Gambar ke Base64 Data URI (aman untuk Firestore < 500.000 chars)
 */
export async function compressImageToBase64(
  file: File,
  maxWidth = 800,
  quality = 0.65,
  maxChars = 480000
): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  if (dataUrl.length > maxChars) {
    dataUrl = canvas.toDataURL("image/jpeg", 0.45);
  }
  if (dataUrl.length > maxChars) {
    throw new Error("Gambar terlalu besar untuk disimpan di Firestore; gunakan foto lebih kecil.");
  }
  return dataUrl;
}

async function apiRequest<T>(path: string, token: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = await res.json();
  if (!res.ok) {
    throw {
      status: res.status,
      message: data?.detail || data?.error?.message || `HTTP ${res.status}`,
    };
  }
  return data as T;
}

export const GlucoPulseApi = {
  getReadiness: (token: string) =>
    apiRequest("/api/v1/ml/readiness", token),

  ingestPpgScan: (token: string, payload: Record<string, unknown>) =>
    apiRequest("/api/v1/ppg/ingest", token, payload),

  trainManualSample: (
    token: string,
    payload: {
      needle_glucose_mg_dl: number;
      glucometer_device_model: string;
      prandial_state: PrandialState;
      raw_packet?: Record<string, unknown>;
      features?: Record<string, unknown>;
      scan_id?: string;
      glucometer_photo_b64?: string;
      notes?: string;
    }
  ) => apiRequest("/api/v1/ppg/train-manual", token, payload),

  getAgenticInsight: (
    token: string,
    payload: {
      scan_id?: string;
      features?: Record<string, unknown>;
      predicted_glucose_mg_dl?: number;
      confidence_interval_95?: [number, number];
      prandial_state: PrandialState;
      recent_glucose_history_mg_dl: number[];
      language?: "id" | "en";
      force_preview?: boolean;
    }
  ) => apiRequest("/api/v1/ai/insight", token, payload),

  evaluateClarkeGrid: (
    token: string,
    reference_mg_dl: number[],
    predicted_mg_dl: number[]
  ) =>
    apiRequest("/api/v1/ml/clarke-evaluate", token, {
      reference_mg_dl,
      predicted_mg_dl,
    }),
};
```

---

## 5. Penanganan Status Error HTTP di UI Frontend

| HTTP Status | Penyebab | Aksi UI yang Disarankan |
| :--- | :--- | :--- |
| **`400`** | Checksum CRC-32 salah, sampel $< 1250$, atau parameter tidak valid | Minta user mengulang scan BLE. |
| **`401`** | Firebase ID Token expired / belum login | Panggil `user.getIdToken(true)` lalu retry, atau redirect ke Login. |
| **`403`** | `user_id` di payload tidak cocok dengan UID token | Pastikan `user_id` selalu diambil dari `auth.currentUser.uid`. |
| **`404`** | `scan_id` tidak ada di cache instance Vercel (cold start) | Sertakan objek `features` lengkap saat memanggil `/train-manual` atau `/ai/insight`. |
| **`413`** | Ukuran payload $> 2\text{ MB}$ atau sampel $> 15.000$ | Kurangi durasi scan ($\le 60\text{ detik}$) atau kecilkan resolusi kompresi gambar. |
| **`422`** | **SQI Quality Gate ditolak** ($\text{SQI} < 0.75$ atau gerakan tangan $> 0.35g$) | Tampilkan panduan *"Diamkan pergelangan tangan & pastikan sensor menempel erat di kulit"*. |
| **`429`** | Rate limit terlampaui ($> 60$ request/menit) | Nonaktifkan tombol scan selama 60 detik dengan countdown timer. |
