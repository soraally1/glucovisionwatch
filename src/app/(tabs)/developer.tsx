import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PpgWaveformChart } from '@/components/ppg-waveform-chart';
import { BrandPalette, Fonts, MaxContentWidth } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useWatch } from '@/context/watch-context';
import { useTheme } from '@/hooks/use-theme';
import { pickAndCompressGlucometerPhoto } from '@/services/image-compression';
import {
  formatGlucoseValue,
  parseGlucoseInputToMgDl,
  PRANDIAL_STATE_LABELS,
} from '@/services/ppg-generator';
import {
  buildBackendPayloadPreview,
  classifyClarkeZone,
} from '@/services/training-sync-service';
import { PpgTelemetryPacket, PrandialState } from '@/types/glucovision';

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

export default function DeveloperDatasetScreen() {
  const { user } = useAuth();

  // Only users with `isDeveloper: true` in Firestore may access the Developer menu
  if (user?.isDeveloper !== true) {
    return <Redirect href="/dashboard" />;
  }

  return <DeveloperDatasetContent />;
}

function DeveloperDatasetContent() {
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
    bleUuidConfig,
    discoveredDevices,
    isScanningBleDevices,
    lastIngestedPacket,
    incomingPacket,
    samples,
    bleLogs,
    backendError,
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
    confirmTrainingSample,
    syncVerifiedSamples,
    exportDatasetText,
  } = useWatch();

  const unit = user?.unitPreference ?? 'mg/dL';
  const activePacket = incomingPacket ?? lastIngestedPacket ?? samples[0]?.packet ?? null;
  const isRealConnected = watch.connectionState === 'connected';
  const isStreaming = scanPhase === 'receiving_real_ble' || scanPhase === 'receiving_ble';

  const [needleInput, setNeedleInput] = useState('');
  const [prandialState, setPrandialState] = useState<PrandialState>('POST_MEAL_1H');
  const [meterModel, setMeterModel] = useState(METER_OPTIONS[0]);
  const [photoB64, setPhotoB64] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [expandedJsonId, setExpandedJsonId] = useState<string | null>(null);
  const [devMessage, setDevMessage] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const signalStats = useMemo(() => {
    const arr = isStreaming
      ? liveWaveBuffer
      : (activePacket?.rawIoTPpgSeries ?? activePacket?.green530nm ?? liveWaveBuffer);
    if (!arr.length) return null;
    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    for (const v of arr) {
      if (v < min) min = v;
      if (v > max) max = v;
      sum += v;
    }
    return {
      count: arr.length,
      min: min.toFixed(3),
      max: max.toFixed(3),
      mean: (sum / arr.length).toFixed(3),
      peakToPeak: (max - min).toFixed(3),
    };
  }, [activePacket?.green530nm, activePacket?.rawIoTPpgSeries, isStreaming, liveWaveBuffer]);

  const parsedNeedleMgDl = parseGlucoseInputToMgDl(needleInput, unit);
  const predMgDl = activePacket?.preliminaryEstimateMgDl ?? null;

  const verificationMetrics = useMemo(() => {
    if (parsedNeedleMgDl == null || predMgDl == null) return null;
    const absErr = Math.abs(predMgDl - parsedNeedleMgDl);
    const ard = (absErr / Math.max(parsedNeedleMgDl, 1)) * 100;
    const zone = classifyClarkeZone(parsedNeedleMgDl, predMgDl);
    return {
      absErr: absErr.toFixed(1),
      ard: ard.toFixed(2),
      zone,
    };
  }, [parsedNeedleMgDl, predMgDl]);

  const handlePickPhoto = async (source: 'camera' | 'library') => {
    setDevMessage(null);
    try {
      const b64 = await pickAndCompressGlucometerPhoto(source);
      if (b64) setPhotoB64(b64);
    } catch (err) {
      setDevMessage(err instanceof Error ? err.message : 'Gagal mengambil foto.');
    }
  };

  const handleSaveDatasetSample = async () => {
    setDevMessage(null);
    if (parsedNeedleMgDl == null || parsedNeedleMgDl < 20 || parsedNeedleMgDl > 600) {
      setDevMessage('Masukkan angka glukometer jarum yang valid (20–600 mg/dL).');
      return;
    }

    let targetPacket: PpgTelemetryPacket | null = activePacket;
    if (!targetPacket && (watchFramesCount >= 1 || realBufferCount >= 1250)) {
      targetPacket = await finalizeRealBleBuffer(prandialState);
    }

    if (!targetPacket) {
      setDevMessage('Belum ada sinyal PPG aktif. Ambil sinyal dari PPG-Watch-C3 terlebih dahulu.');
      return;
    }

    try {
      await confirmTrainingSample({
        packet: targetPacket,
        needleGlucoseMgDl: parsedNeedleMgDl,
        meterModel,
        prandialState,
        glucometerPhotoB64: photoB64,
        notes: notes.trim(),
      });
      setNeedleInput('');
      setPhotoB64(null);
      setNotes('');
      setDevMessage('Sampel dataset terkirim ke backend & tersimpan di Firestore.');
    } catch (err) {
      setDevMessage(err instanceof Error ? err.message : 'Gagal mengirim ke backend.');
    }
  };

  const handleExport = async (format: 'csv' | 'json') => {
    if (samples.length === 0) {
      setDevMessage('Belum ada dataset untuk diekspor.');
      return;
    }
    const content = exportDatasetText(format);
    await Share.share({
      title: `GlucoPulse Dataset (${format.toUpperCase()})`,
      message: content,
    });
  };

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const count = await syncVerifiedSamples();
      setDevMessage(`Sinkronisasi selesai (${count} sampel baru dikirim ke backend).`);
    } catch (err) {
      setDevMessage(err instanceof Error ? err.message : 'Gagal sinkronisasi.');
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.container}>
          {/* Header Developer */}
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: theme.text }]}>
                Menu Developer: Pengambilan Dataset
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Verifikasi sinyal PPG BLE (`PPG-Watch-C3`) terhadap angka glukometer jarum (needle)
              </Text>
            </View>
          </View>

          {backendError && (
            <View style={[styles.errBanner, { backgroundColor: theme.dangerSoft }]}>
              <Ionicons name="alert-circle" size={16} color={theme.danger} />
              <Text style={[styles.errText, { color: theme.danger }]}>{backendError}</Text>
            </View>
          )}

          {devMessage && (
            <View style={[styles.infoBanner, { backgroundColor: BrandPalette.creamGold }]}>
              <Ionicons name="information-circle" size={16} color={BrandPalette.crimson} />
              <Text style={[styles.infoText, { color: BrandPalette.crimson }]}>{devMessage}</Text>
            </View>
          )}

          {/* 1. Konfigurasi BLE PPG-Watch-C3 & Akuisisi Sinyal */}
          <View
            style={[
              styles.card,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                1. Koneksi BLE &amp; Konfigurasi GATT
              </Text>
              <Text style={[styles.monoTag, { color: BrandPalette.crimson }]}>
                {isRealConnected ? 'TERHUBUNG' : 'TERPUTUS'}
              </Text>
            </View>

            <View style={styles.chipWrap}>
              {(
                [
                  { key: 'ppg_watch_c3', label: 'PPG-Watch-C3' },
                  { key: 'auto', label: 'Auto-Discover' },
                  { key: 'nordic_uart', label: 'Nordic UART' },
                  { key: 'custom', label: 'Custom UUID' },
                ] as const
              ).map((item) => {
                const active = bleUuidConfig.preset === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setBleUuidPreset(item.key)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? BrandPalette.creamGold : theme.background,
                        borderColor: active ? BrandPalette.crimson : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? BrandPalette.crimson : theme.textSecondary },
                      ]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.uuidGrid}>
              <TextInput
                style={[
                  styles.uuidInput,
                  { backgroundColor: theme.background, borderColor: theme.border, color: theme.text },
                ]}
                placeholder="Nama Perangkat Target (PPG-Watch-C3)"
                placeholderTextColor={theme.textMuted}
                value={bleUuidConfig.targetDeviceName}
                onChangeText={(t) => updateBleUuidConfig({ targetDeviceName: t })}
              />
              <TextInput
                style={[
                  styles.uuidInput,
                  { backgroundColor: theme.background, borderColor: theme.border, color: theme.text },
                ]}
                placeholder="Service UUID"
                placeholderTextColor={theme.textMuted}
                value={bleUuidConfig.serviceUuid}
                onChangeText={(t) => updateBleUuidConfig({ serviceUuid: t })}
              />
              <TextInput
                style={[
                  styles.uuidInput,
                  { backgroundColor: theme.background, borderColor: theme.border, color: theme.text },
                ]}
                placeholder="Notify Characteristic UUID"
                placeholderTextColor={theme.textMuted}
                value={bleUuidConfig.notifyCharacteristicUuid}
                onChangeText={(t) => updateBleUuidConfig({ notifyCharacteristicUuid: t })}
              />
            </View>

            <View style={styles.btnRow}>
              {!isRealConnected ? (
                <Pressable
                  onPress={() => {
                    if (Platform.OS === 'web') {
                      void connectRealBleDevice().catch(() => {});
                    } else if (isScanningBleDevices) {
                      stopNativeBleScan();
                    } else {
                      void startNativeBleScan();
                    }
                  }}
                  style={[styles.primaryBtn, { backgroundColor: BrandPalette.crimson }]}>
                  <Ionicons name="bluetooth" size={16} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>
                    {Platform.OS === 'web'
                      ? 'Hubungkan PPG-Watch-C3 (Web BLE)'
                      : isScanningBleDevices
                        ? 'Hentikan Scan BLE'
                        : 'Pindai & Sambung PPG-Watch-C3'}
                  </Text>
                </Pressable>
              ) : (
                <>
                  <Pressable
                    onPress={() => void triggerRealWatchAnalyse(prandialState).catch(() => {})}
                    style={[styles.primaryBtn, { backgroundColor: BrandPalette.crimson }]}>
                    <Ionicons name="radio" size={16} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Rekam Buffer Baru</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void disconnectRealBleDevice()}
                    style={[
                      styles.secondaryBtn,
                      { backgroundColor: theme.dangerSoft, borderColor: theme.danger },
                    ]}>
                    <Text style={[styles.secondaryBtnText, { color: theme.danger }]}>Putus</Text>
                  </Pressable>
                </>
              )}
            </View>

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
                    <Text style={[styles.deviceName, { color: theme.text }]}>
                      {dev.name} ({dev.id})
                    </Text>
                    <Text style={[styles.monoTag, { color: BrandPalette.crimson }]}>
                      {dev.rssi ?? '-'} dBm • Sambung
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            {(watchFramesCount >= 1 || realBufferCount >= 1250) && (
              <View style={styles.btnRow}>
                <Pressable
                  onPress={() => void finalizeRealBleBuffer(prandialState)}
                  style={[styles.secondaryBtn, { flex: 1, backgroundColor: BrandPalette.gold }]}>
                  <Text style={[styles.secondaryBtnText, { color: BrandPalette.crimson }]}>
                    Kirim &amp; Ingest ke Backend ({watchFramesCount || realBufferCount})
                  </Text>
                </Pressable>
                <Pressable
                  onPress={resetRealBleBuffer}
                  style={[
                    styles.secondaryBtn,
                    { backgroundColor: theme.background, borderColor: theme.border },
                  ]}>
                  <Ionicons name="refresh" size={15} color={theme.textSecondary} />
                </Pressable>
              </View>
            )}
          </View>

          {/* 2. Verifikasi Sinyal PPG Real-Time */}
          <View
            style={[
              styles.card,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                2. Verifikasi Sinyal PPG &amp; Telemetri Watch
              </Text>
              <Text style={[styles.monoTag, { color: BrandPalette.crimson }]}>
                Frame: {watchFramesCount} • Jari: {liveFingerDetected ? '1' : '0'}
              </Text>
            </View>

            <PpgWaveformChart
              green={
                isStreaming
                  ? liveWaveBuffer
                  : (activePacket?.rawIoTPpgSeries ?? activePacket?.green530nm ?? liveWaveBuffer)
              }
              ir={
                isStreaming
                  ? liveIrBuffer
                  : activePacket?.rawIoTPpgSeries
                    ? undefined
                    : activePacket?.ir880nm
              }
              showChannelSelector={!isStreaming && !activePacket?.rawIoTPpgSeries}
              height={150}
            />

            {((isStreaming && liveWaveBuffer.length > 0) ||
              (activePacket?.rawIoTPpgSeries?.length ?? 0) > 0) && (
              <Text style={[styles.rawSeriesText, { color: theme.textSecondary }]}>
                Data PPG Sensor Asli:{' '}
                {(isStreaming
                  ? liveWaveBuffer
                  : (activePacket?.rawIoTPpgSeries ?? [])
                )
                  .slice(-16)
                  .join(', ')}
              </Text>
            )}

            <View style={styles.metricsGrid}>
              <View style={[styles.metricBox, { backgroundColor: theme.background }]}>
                <Text style={[styles.metricLbl, { color: theme.textSecondary }]}>BPM / SpO₂</Text>
                <Text style={[styles.metricVal, { color: theme.text }]}>
                  {liveHeartRate ?? activePacket?.heartRateBpm ?? '--'} /{' '}
                  {liveSpo2 ?? activePacket?.spo2Estimate ?? '--'}%
                </Text>
              </View>
              <View style={[styles.metricBox, { backgroundColor: theme.background }]}>
                <Text style={[styles.metricLbl, { color: theme.textSecondary }]}>PPG Amp</Text>
                <Text style={[styles.metricVal, { color: BrandPalette.crimson }]}>
                  {livePpgAmplitude ?? '--'}
                </Text>
              </View>
              <View style={[styles.metricBox, { backgroundColor: theme.background }]}>
                <Text style={[styles.metricLbl, { color: theme.textSecondary }]}>Min / Max</Text>
                <Text style={[styles.metricVal, { color: theme.text }]}>
                  {signalStats ? `${signalStats.min} / ${signalStats.max}` : '--'}
                </Text>
              </View>
              <View style={[styles.metricBox, { backgroundColor: theme.background }]}>
                <Text style={[styles.metricLbl, { color: theme.textSecondary }]}>SQI / CRC-32</Text>
                <Text style={[styles.metricVal, { color: theme.success }]}>
                  {activePacket?.signalQualityScore != null
                    ? `${activePacket.signalQualityScore}%`
                    : '--'}{' '}
                  / {activePacket ? activePacket.crc32Checksum.toString(16).toUpperCase() : '--'}
                </Text>
              </View>
            </View>
          </View>

          {/* 3. Input Jarum (Needle) & Verifikasi Hasil Angka */}
          <View
            style={[
              styles.card,
              { backgroundColor: theme.backgroundElement, borderColor: BrandPalette.gold },
            ]}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              3. Input Glukometer Jarum &amp; Verifikasi Angka
            </Text>

            <View style={styles.compareGrid}>
              <View style={[styles.compareBox, { backgroundColor: theme.background }]}>
                <Text style={[styles.compareLbl, { color: theme.textSecondary }]}>
                  Prediksi Backend PPG
                </Text>
                <Text style={[styles.compareVal, { color: BrandPalette.crimson }]}>
                  {predMgDl != null ? `${formatGlucoseValue(predMgDl, unit)} ${unit}` : '--'}
                </Text>
              </View>

              <View style={[styles.compareBox, { backgroundColor: theme.background }]}>
                <Text style={[styles.compareLbl, { color: theme.textSecondary }]}>
                  Hasil Jarum (Ground Truth)
                </Text>
                <View style={styles.inlineInputRow}>
                  <TextInput
                    style={[styles.needleInput, { color: theme.text }]}
                    keyboardType="decimal-pad"
                    value={needleInput}
                    onChangeText={setNeedleInput}
                    placeholder="0"
                    placeholderTextColor={theme.textMuted}
                  />
                  <Text style={[styles.unitSmall, { color: theme.textSecondary }]}>{unit}</Text>
                </View>
              </View>
            </View>

            {verificationMetrics && (
              <View style={[styles.verifyResultBar, { backgroundColor: BrandPalette.creamGold }]}>
                <Text style={[styles.verifyResultText, { color: BrandPalette.crimson }]}>
                  Selisih: {verificationMetrics.absErr} mg/dL • ARD: {verificationMetrics.ard}% •
                  Zona Clarke: {verificationMetrics.zone}
                </Text>
              </View>
            )}

            <View style={styles.chipWrap}>
              {PRANDIAL_STATES.map((st) => {
                const active = prandialState === st;
                return (
                  <Pressable
                    key={st}
                    onPress={() => setPrandialState(st)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? BrandPalette.creamGold : theme.background,
                        borderColor: active ? BrandPalette.crimson : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? BrandPalette.crimson : theme.textSecondary },
                      ]}>
                      {PRANDIAL_STATE_LABELS[st]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.chipWrap}>
              {METER_OPTIONS.map((m) => {
                const active = meterModel === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setMeterModel(m)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? BrandPalette.creamGold : theme.background,
                        borderColor: active ? BrandPalette.crimson : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? BrandPalette.crimson : theme.textSecondary },
                      ]}>
                      {m}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.btnRow}>
              <Pressable
                onPress={() => handlePickPhoto('camera')}
                style={[
                  styles.secondaryBtn,
                  { flex: 1, backgroundColor: theme.background, borderColor: theme.border },
                ]}>
                <Ionicons name="camera-outline" size={16} color={BrandPalette.crimson} />
                <Text style={[styles.secondaryBtnText, { color: theme.text }]}>Foto Jarum</Text>
              </Pressable>
              <Pressable
                onPress={() => handlePickPhoto('library')}
                style={[
                  styles.secondaryBtn,
                  { flex: 1, backgroundColor: theme.background, borderColor: theme.border },
                ]}>
                <Ionicons name="image-outline" size={16} color={BrandPalette.crimson} />
                <Text style={[styles.secondaryBtnText, { color: theme.text }]}>Galeri</Text>
              </Pressable>
            </View>

            {photoB64 && (
              <View style={styles.photoRow}>
                <Image source={{ uri: photoB64 }} style={styles.photoThumb} contentFit="cover" />
                <Pressable onPress={() => setPhotoB64(null)}>
                  <Text style={[styles.monoTag, { color: theme.danger }]}>Hapus Foto</Text>
                </Pressable>
              </View>
            )}

            <TextInput
              style={[
                styles.uuidInput,
                { backgroundColor: theme.background, borderColor: theme.border, color: theme.text },
              ]}
              placeholder="Catatan eksperimen (mis. posisi jari, suhu ruangan)..."
              placeholderTextColor={theme.textMuted}
              value={notes}
              onChangeText={setNotes}
            />

            <Pressable
              onPress={handleSaveDatasetSample}
              disabled={isSubmittingSample}
              style={[styles.primaryBtn, { backgroundColor: BrandPalette.crimson }]}>
              {isSubmittingSample ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-done" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>
                    Verifikasi &amp; Simpan ke Dataset
                  </Text>
                </>
              )}
            </Pressable>
          </View>

          {/* 4. Tabel Dataset Terkumpul & Ekspor */}
          <View
            style={[
              styles.card,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                4. Dataset Terkumpul ({samples.length})
              </Text>
              <View style={styles.exportRow}>
                <Pressable
                  onPress={handleSync}
                  disabled={isSyncing}
                  style={[styles.miniBtn, { backgroundColor: BrandPalette.creamGold }]}>
                  <Text style={[styles.miniBtnText, { color: BrandPalette.crimson }]}>
                    {isSyncing ? '...' : 'Sync'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleExport('csv')}
                  style={[styles.miniBtn, { backgroundColor: BrandPalette.crimson }]}>
                  <Text style={[styles.miniBtnText, { color: '#FFFFFF' }]}>CSV</Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleExport('json')}
                  style={[styles.miniBtn, { backgroundColor: BrandPalette.vermilion }]}>
                  <Text style={[styles.miniBtnText, { color: '#FFFFFF' }]}>JSON</Text>
                </Pressable>
              </View>
            </View>

            {samples.length === 0 ? (
              <Text style={[styles.emptyDevText, { color: theme.textSecondary }]}>
                Belum ada sampel dataset. Hubungkan `PPG-Watch-C3`, rekam sinyal PPG, lalu masukkan
                angka glukometer jarum di atas.
              </Text>
            ) : (
              samples.map((s) => {
                const needle = s.needleGlucoseMgDl;
                const pred = s.packet.preliminaryEstimateMgDl;
                const ard =
                  needle != null && pred != null
                    ? `${((Math.abs(pred - needle) / Math.max(needle, 1)) * 100).toFixed(1)}%`
                    : '--';
                const zone =
                  needle != null && pred != null ? classifyClarkeZone(needle, pred) : '--';
                const isJsonOpen = expandedJsonId === s.id;

                return (
                  <View
                    key={s.id}
                    style={[
                      styles.datasetRow,
                      { backgroundColor: theme.background, borderColor: theme.border },
                    ]}>
                    <View style={styles.cardHeader}>
                      <Text style={[styles.sampleId, { color: theme.text }]}>
                        {s.id} • {PRANDIAL_STATE_LABELS[s.prandialState]}
                      </Text>
                      <Text style={[styles.monoTag, { color: BrandPalette.crimson }]}>
                        Zona {zone} • ARD {ard}
                      </Text>
                    </View>
                    <Text style={[styles.sampleSub, { color: theme.textSecondary }]}>
                      Jarum: {needle ?? '--'} mg/dL | PPG: {pred != null ? pred.toFixed(1) : '--'}{' '}
                      mg/dL | SQI: {s.packet.signalQualityScore ?? '--'}% | BPM:{' '}
                      {s.packet.heartRateBpm ?? '--'}
                    </Text>

                    <Pressable
                      onPress={() => setExpandedJsonId((prev) => (prev === s.id ? null : s.id))}>
                      <Text style={[styles.monoTag, { color: BrandPalette.crimson }]}>
                        {isJsonOpen ? 'Tutup JSON Payload ▲' : 'Lihat JSON Payload ▼'}
                      </Text>
                    </Pressable>

                    {isJsonOpen && (
                      <View style={[styles.jsonBox, { backgroundColor: theme.backgroundElement }]}>
                        <Text style={[styles.jsonCode, { color: theme.textSecondary }]}>
                          {JSON.stringify(buildBackendPayloadPreview(s), null, 2)}
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>

          {/* 5. Log Konsol BLE Mentah */}
          <View
            style={[
              styles.card,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              5. Log Konsol BLE &amp; Backend
            </Text>
            <View style={[styles.logBox, { backgroundColor: theme.background }]}>
              {bleLogs.slice(0, 12).map((line, i) => (
                <Text key={i} style={[styles.logLine, { color: theme.textSecondary }]}>
                  {line}
                </Text>
              ))}
            </View>
          </View>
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
  header: {
    gap: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 18,
  },
  errBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 12,
  },
  errText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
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
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  monoTag: {
    fontFamily: Fonts.mono,
    fontSize: 11,
    fontWeight: '700',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  uuidGrid: {
    gap: 7,
  },
  uuidInput: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontFamily: Fonts.mono,
    fontSize: 11,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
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
  secondaryBtn: {
    height: 42,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  deviceList: {
    gap: 6,
  },
  deviceRow: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  deviceName: {
    fontSize: 12,
    fontWeight: '700',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricBox: {
    flex: 1,
    minWidth: '45%',
    borderRadius: 12,
    padding: 10,
    gap: 2,
  },
  metricLbl: {
    fontSize: 10,
    fontWeight: '600',
  },
  metricVal: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  compareGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  compareBox: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  compareLbl: {
    fontSize: 11,
    fontWeight: '600',
  },
  compareVal: {
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  inlineInputRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  needleInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    padding: 0,
    fontVariant: ['tabular-nums'],
  },
  unitSmall: {
    fontSize: 12,
    fontWeight: '700',
  },
  verifyResultBar: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  verifyResultText: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  photoThumb: {
    width: 58,
    height: 58,
    borderRadius: 10,
  },
  exportRow: {
    flexDirection: 'row',
    gap: 6,
  },
  miniBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  miniBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  emptyDevText: {
    fontSize: 12,
    lineHeight: 18,
  },
  datasetRow: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  sampleId: {
    fontSize: 13,
    fontWeight: '800',
  },
  sampleSub: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  rawSeriesText: {
    fontFamily: Fonts.mono,
    fontSize: 10,
    lineHeight: 15,
  },
  jsonBox: {
    borderRadius: 10,
    padding: 10,
  },
  jsonCode: {
    fontFamily: Fonts.mono,
    fontSize: 10,
    lineHeight: 14,
  },
  logBox: {
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  logLine: {
    fontFamily: Fonts.mono,
    fontSize: 10,
    lineHeight: 14,
  },
});
