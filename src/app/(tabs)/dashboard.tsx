import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ClarkeErrorGridChart } from '@/components/clarke-error-grid-chart';
import { ClinicalAlertBadge } from '@/components/clinical-alert-badge';
import { GlucoIcon, WhiteIconBadge } from '@/components/gluco-custom-icons';
import { GlucoseTrendChart } from '@/components/glucose-trend-chart';
import { GlucoVisionLogo } from '@/components/glucovision-logo';
import { IncomingBleBanner } from '@/components/incoming-ble-banner';
import { EmptyStateIllustration } from '@/components/visual-assets';
import { BrandPalette, MaxContentWidth, Radius } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useWatch } from '@/context/watch-context';
import { useTheme } from '@/hooks/use-theme';
import { formatGlucoseValue, PRANDIAL_STATE_LABELS } from '@/services/ppg-generator';

export default function DashboardScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const {
    watch,
    liveHeartRate,
    liveSpo2,
    lastIngestedPacket,
    latestScanAnalysis,
    samples,
    isLoadingDataset,
    readiness,
    clarkeMetrics,
    refreshUserDataset,
    syncVerifiedSamples,
    openSampleForVerification,
  } = useWatch();

  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const unit = user?.unitPreference ?? 'mg/dL';
  const verifiedSamples = samples.filter(
    (s) => s.verificationStatus === 'verified' && s.needleGlucoseMgDl != null
  );
  const latestSample = samples[0] ?? null;

  const useLiveInMemoryScan = useMemo(() => {
    if (!lastIngestedPacket && !latestScanAnalysis) return false;
    if (!latestSample) return true;
    const memTime = Date.parse(lastIngestedPacket?.capturedAt ?? '') || 0;
    const sampleTime =
      Date.parse(latestSample.verifiedAt ?? latestSample.createdAt ?? '') || 0;
    return memTime >= sampleTime;
  }, [lastIngestedPacket, latestSample, latestScanAnalysis]);

  const latestGlucose = useLiveInMemoryScan
    ? (latestScanAnalysis?.final_glucose_mg_dl ??
      lastIngestedPacket?.preliminaryEstimateMgDl ??
      latestSample?.needleGlucoseMgDl ??
      latestSample?.packet.preliminaryEstimateMgDl ??
      null)
    : (latestSample?.needleGlucoseMgDl ??
      latestSample?.packet.preliminaryEstimateMgDl ??
      latestScanAnalysis?.final_glucose_mg_dl ??
      null);

  const latestAlertLevel = useLiveInMemoryScan
    ? (latestScanAnalysis?.clinical_alert_level ??
      lastIngestedPacket?.clinicalAlertLevel ??
      latestSample?.packet.clinicalAlertLevel ??
      null)
    : (latestSample?.packet.clinicalAlertLevel ??
      latestScanAnalysis?.clinical_alert_level ??
      null);

  const latestSqiPct = useLiveInMemoryScan
    ? (latestScanAnalysis != null
        ? Math.round(latestScanAnalysis.sqi_score * 100)
        : lastIngestedPacket?.signalQualityScore ?? latestSample?.packet.signalQualityScore ?? null)
    : (latestSample?.packet.signalQualityScore ?? null);

  const latestStabilityPct = useLiveInMemoryScan
    ? (latestScanAnalysis?.stability_score_pct ?? lastIngestedPacket?.stabilityScorePct ?? null)
    : (latestSample?.packet.stabilityScorePct ?? null);

  const isLiveWatchStreaming =
    watch.connectionState === 'connected' && liveHeartRate != null && liveHeartRate > 0;
  const displayedHeartRate = isLiveWatchStreaming
    ? Math.round(liveHeartRate as number)
    : useLiveInMemoryScan
      ? (latestScanAnalysis?.features.heart_rate_bpm ??
        lastIngestedPacket?.heartRateBpm ??
        latestSample?.packet.heartRateBpm ??
        null)
      : (latestSample?.packet.heartRateBpm ??
        latestScanAnalysis?.features.heart_rate_bpm ??
        null);

  const totalCalibrationsCount = Math.max(
    readiness.total_calibrations,
    verifiedSamples.length
  );

  const trendPoints = useMemo(
    () =>
      [...samples]
        .reverse()
        .map((s, idx) => ({
          label: `#${idx + 1}`,
          predictedMgDl: s.packet.preliminaryEstimateMgDl,
          needleMgDl: s.needleGlucoseMgDl,
          sqiPct: s.packet.signalQualityScore,
        })),
    [samples]
  );

  const clarkePoints = useMemo(
    () =>
      verifiedSamples
        .filter((s) => s.packet.preliminaryEstimateMgDl != null)
        .map((s) => ({
          reference: s.needleGlucoseMgDl as number,
          predicted: s.packet.preliminaryEstimateMgDl as number,
          label: s.id,
        })),
    [verifiedSamples]
  );

  const handleEvaluateClarke = async () => {
    setIsEvaluating(true);
    try {
      await syncVerifiedSamples();
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshUserDataset();
    } finally {
      setIsRefreshing(false);
    }
  };

  const firstName = user?.displayName?.split(' ')[0] ?? 'Pengguna';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={BrandPalette.crimson}
            colors={[BrandPalette.crimson]}
          />
        }>
        <View style={styles.container}>
          {/* Top Bar: Logo Mark + Greeting + Wordmark + Notification Bell */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <GlucoVisionLogo size={42} variant="mark" />
              <View style={styles.greetingCol}>
                <Text style={[styles.greeting, { color: theme.text }]}>Halo, {firstName}!</Text>
                <GlucoVisionLogo variant="wordmark" width={116} />
              </View>
            </View>
            <Pressable
              onPress={() => router.push('/calibrate')}
              style={[styles.bellBtn, { backgroundColor: BrandPalette.sand }]}>
              <GlucoIcon
                name="bell-dot"
                size={20}
                color={BrandPalette.ink}
                accentColor={
                  samples.some((s) => s.verificationStatus === 'pending_needle')
                    ? BrandPalette.vermilion
                    : BrandPalette.gold
                }
              />
            </Pressable>
          </View>

          <Text style={[styles.heroTitle, { color: theme.text }]}>Kesehatan{'\n'}Glukosa</Text>

          <IncomingBleBanner />

          {/* Hero Bento Card (matching middle reference phone's pastel card + inset mascot box) */}
          <View style={[styles.heroCard, { backgroundColor: BrandPalette.blush }]}>
            <View style={styles.heroLeftCol}>
              <WhiteIconBadge icon="glucose-gauge" color={BrandPalette.ink} accentColor={BrandPalette.vermilion} />
              <View style={styles.heroValueWrap}>
                <Text style={[styles.heroCardHeading, { color: theme.text }]}>Glukosa</Text>
                <View style={styles.heroNumberRow}>
                  <Text style={[styles.heroNumber, { color: theme.text }]}>
                    {latestGlucose != null ? formatGlucoseValue(latestGlucose, unit) : '--'}
                  </Text>
                  <Text style={[styles.heroUnit, { color: theme.textSecondary }]}> {unit}</Text>
                </View>
                <Text style={[styles.heroSubMeta, { color: theme.textSecondary }]}>
                  {latestSqiPct != null
                    ? latestStabilityPct != null
                      ? `SQI ${latestSqiPct}% • Stabil ${latestStabilityPct}%`
                      : `SQI ${latestSqiPct}%`
                    : 'Siap pindai PPG'}
                </Text>
              </View>
              <Pressable
                onPress={() => router.push('/scan')}
                style={[styles.diagnosticOutlinePill, { borderColor: BrandPalette.ink }]}>
                <Text style={[styles.diagnosticOutlineText, { color: BrandPalette.ink }]}>
                  Diagnostik
                </Text>
              </Pressable>
            </View>

            <View style={styles.heroRightInset}>
              <GlucoVisionLogo size={94} variant="mark" />
              {latestAlertLevel ? (
                <ClinicalAlertBadge level={latestAlertLevel} />
              ) : (
                <View style={[styles.statusMiniChip, { backgroundColor: BrandPalette.creamGold }]}>
                  <Text style={[styles.statusMiniText, { color: BrandPalette.crimson }]}>
                    ONNX v2 Aktif
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* 2-Column Stat Bento Row (matching 123/80 and 67/min cards in reference) */}
          <View style={styles.statRow}>
            <View style={[styles.statTile, { backgroundColor: BrandPalette.sand }]}>
              <WhiteIconBadge icon="droplet-plus" color={BrandPalette.ink} accentColor={BrandPalette.vermilion} />
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Kalibrasi ML</Text>
              <View style={styles.statValRow}>
                <Text style={[styles.statValPrimary, { color: theme.text }]}>
                  {totalCalibrationsCount}
                </Text>
                <Text style={[styles.statValSlash, { color: theme.textSecondary }]}>
                  {' '}
                  / {readiness.required_calibrations}
                </Text>
              </View>
            </View>

            <View style={[styles.statTile, { backgroundColor: BrandPalette.sand }]}>
              <WhiteIconBadge icon="heart-rhythm" color={BrandPalette.ink} accentColor={BrandPalette.vermilion} />
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
                {isLiveWatchStreaming ? 'Detak Jantung (Live)' : 'Detak Jantung'}
              </Text>
              <View style={styles.statValRow}>
                <Text style={[styles.statValPrimary, { color: theme.text }]}>
                  {displayedHeartRate != null ? Math.round(displayedHeartRate) : '--'}
                </Text>
                <Text style={[styles.statValSlash, { color: theme.textSecondary }]}>
                  {isLiveWatchStreaming && liveSpo2 != null
                    ? ` / min • ${liveSpo2}%`
                    : ' / min'}
                </Text>
              </View>
            </View>
          </View>

          {/* Warm Gold Connect / Scan Action Bar */}
          <Pressable
            onPress={() => router.push('/scan')}
            style={({ pressed }) => [
              styles.actionBar,
              { backgroundColor: BrandPalette.gold, opacity: pressed ? 0.9 : 1 },
            ]}>
            <View style={styles.actionBarIcon}>
              <GlucoIcon
                name="pulse-watch"
                size={20}
                color={BrandPalette.crimson}
                accentColor={BrandPalette.vermilion}
              />
            </View>
            <View style={styles.actionCenterWrap}>
              <Text style={[styles.actionBarText, { color: BrandPalette.ink }]}>
                Pindai PPG-Watch-C3
              </Text>
              <GlucoIcon name="connect-chevrons" size={18} color={BrandPalette.crimson} />
            </View>
            <View style={styles.actionBarIcon}>
              <GlucoIcon
                name="ble-signal"
                size={20}
                color={BrandPalette.crimson}
                accentColor={BrandPalette.vermilion}
              />
            </View>
          </Pressable>

          {/* Daily Trend (Soft Peach Bento Card) */}
          <View style={[styles.card, { backgroundColor: BrandPalette.peach }]}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleLeft}>
                <WhiteIconBadge icon="pulse-watch" size={34} iconSize={18} />
                <Text style={[styles.cardTitle, { color: theme.text }]}>Tren Glukosa</Text>
              </View>
              <View style={[styles.countChip, { backgroundColor: '#FFFFFF' }]}>
                <Text style={[styles.countChipText, { color: BrandPalette.crimson }]}>
                  {samples.length} scan
                </Text>
              </View>
            </View>

            <View style={styles.whiteInsetBox}>
              <GlucoseTrendChart points={trendPoints} />
            </View>
          </View>

          {/* Clarke Error Grid (Soft Blush Bento Card) */}
          <View style={[styles.card, { backgroundColor: BrandPalette.blush }]}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleLeft}>
                <WhiteIconBadge icon="clarke-target" size={34} iconSize={18} />
                <Text style={[styles.cardTitle, { color: theme.text }]}>Clarke Error Grid</Text>
              </View>
              <Pressable
                onPress={handleEvaluateClarke}
                disabled={isEvaluating}
                style={[styles.evalBtn, { backgroundColor: BrandPalette.crimson }]}>
                {isEvaluating ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.evalBtnText}>Hitung</Text>
                )}
              </Pressable>
            </View>

            <View style={styles.whiteInsetBox}>
              {clarkePoints.length === 0 ? (
                <View style={styles.emptyBox}>
                  <EmptyStateIllustration size={74} />
                  <Text style={[styles.emptyLabel, { color: theme.textSecondary }]}>
                    Belum ada pasangan jarum &amp; PPG
                  </Text>
                </View>
              ) : (
                <>
                  <ClarkeErrorGridChart points={clarkePoints} />
                  {clarkeMetrics && (
                    <View style={styles.clarkeMetricsRow}>
                      <View style={[styles.metricBox, { backgroundColor: BrandPalette.sand }]}>
                        <Text style={[styles.metricLbl, { color: theme.textSecondary }]}>Zona A+B</Text>
                        <Text style={[styles.metricVal, { color: theme.success }]}>
                          {clarkeMetrics.clinically_acceptable_ab_pct}%
                        </Text>
                      </View>
                      <View style={[styles.metricBox, { backgroundColor: BrandPalette.sand }]}>
                        <Text style={[styles.metricLbl, { color: theme.textSecondary }]}>MARD</Text>
                        <Text style={[styles.metricVal, { color: BrandPalette.crimson }]}>
                          {clarkeMetrics.mard_percent}%
                        </Text>
                      </View>
                      <View style={[styles.metricBox, { backgroundColor: BrandPalette.sand }]}>
                        <Text style={[styles.metricLbl, { color: theme.textSecondary }]}>RMSE</Text>
                        <Text style={[styles.metricVal, { color: theme.text }]}>
                          {clarkeMetrics.rmse_mg_dl}
                        </Text>
                      </View>
                    </View>
                  )}
                </>
              )}
            </View>
          </View>

          {/* Compact History (Warm Sand Bento Card) */}
          <View style={[styles.card, { backgroundColor: BrandPalette.sand }]}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleLeft}>
                <WhiteIconBadge icon="home-watch" size={34} iconSize={18} />
                <Text style={[styles.cardTitle, { color: theme.text }]}>Riwayat</Text>
              </View>
              {user?.isDeveloper === true && (
                <Pressable onPress={() => router.push('/developer')}>
                  <Text style={[styles.linkText, { color: BrandPalette.crimson }]}>Developer →</Text>
                </Pressable>
              )}
            </View>

            {isLoadingDataset ? (
              <ActivityIndicator color={BrandPalette.crimson} />
            ) : samples.length === 0 ? (
              <View style={styles.emptyBox}>
                <EmptyStateIllustration size={66} />
                <Text style={[styles.emptyLabel, { color: theme.textSecondary }]}>
                  Belum ada data tersimpan
                </Text>
              </View>
            ) : (
              samples.slice(0, 6).map((s) => {
                const isPending = s.verificationStatus === 'pending_needle';
                const rowGlucose =
                  s.needleGlucoseMgDl ?? s.packet.preliminaryEstimateMgDl ?? null;
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => (isPending ? openSampleForVerification(s) : undefined)}
                    style={[
                      styles.historyRow,
                      {
                        backgroundColor: '#FFFFFF',
                        borderColor: isPending ? BrandPalette.gold : 'transparent',
                      },
                    ]}>
                    <View style={styles.historyLeft}>
                      <Text style={[styles.historyId, { color: theme.text }]}>
                        {PRANDIAL_STATE_LABELS[s.prandialState]}
                      </Text>
                      <Text style={[styles.historySub, { color: theme.textSecondary }]}>
                        {s.packet.signalQualityScore != null
                          ? `SQI ${s.packet.signalQualityScore}%`
                          : 'PPG'}{' '}
                        •{' '}
                        {s.packet.heartRateBpm != null
                          ? `${Math.round(s.packet.heartRateBpm)} bpm`
                          : '--'}{' '}
                        • {isPending ? 'PPG • Ketuk verifikasi' : 'Jarum'}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.historyBadge,
                        {
                          backgroundColor: isPending
                            ? BrandPalette.creamGold
                            : theme.successSoft,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.historyBadgeText,
                          { color: isPending ? BrandPalette.crimson : theme.success },
                        ]}>
                        {rowGlucose != null
                          ? `${formatGlucoseValue(rowGlucose, unit)} ${unit}`
                          : 'Verifikasi'}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            )}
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
    padding: 18,
    paddingBottom: 130,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  greetingCol: {
    gap: 1,
  },
  greeting: {
    fontSize: 13,
    fontWeight: '800',
  },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 36,
    lineHeight: 40,
    fontWeight: '800',
    letterSpacing: -1,
    marginTop: 2,
  },
  heroCard: {
    borderRadius: Radius.card,
    padding: 16,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'stretch',
  },
  heroLeftCol: {
    flex: 1.05,
    justifyContent: 'space-between',
    gap: 10,
  },
  heroValueWrap: {
    gap: 2,
  },
  heroCardHeading: {
    fontSize: 16,
    fontWeight: '800',
  },
  heroNumberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  heroNumber: {
    fontSize: 30,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  heroUnit: {
    fontSize: 12,
    fontWeight: '700',
  },
  heroSubMeta: {
    fontSize: 11,
    fontWeight: '600',
  },
  diagnosticOutlinePill: {
    alignSelf: 'flex-start',
    borderWidth: 1.4,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  diagnosticOutlineText: {
    fontSize: 12,
    fontWeight: '800',
  },
  heroRightInset: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.tile,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  statusMiniChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  statusMiniText: {
    fontSize: 10,
    fontWeight: '800',
  },
  statRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statTile: {
    flex: 1,
    borderRadius: Radius.tile,
    padding: 15,
    gap: 8,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  statValRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  statValPrimary: {
    fontSize: 28,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statValSlash: {
    fontSize: 14,
    fontWeight: '700',
  },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radius.pill,
    padding: 8,
  },
  actionBarIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCenterWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionBarText: {
    fontSize: 14,
    fontWeight: '800',
  },
  card: {
    borderRadius: Radius.card,
    padding: 16,
    gap: 12,
  },
  whiteInsetBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.tile,
    padding: 12,
    gap: 10,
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
    gap: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  countChip: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  countChipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  evalBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  evalBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 6,
  },
  emptyLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  clarkeMetricsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metricBox: {
    flex: 1,
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
    gap: 2,
  },
  metricLbl: {
    fontSize: 10,
    fontWeight: '600',
  },
  metricVal: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  linkText: {
    fontSize: 12,
    fontWeight: '800',
  },
  historyRow: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  historyLeft: {
    flex: 1,
    gap: 2,
  },
  historyId: {
    fontSize: 13,
    fontWeight: '700',
  },
  historySub: {
    fontSize: 11,
  },
  historyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  historyBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
