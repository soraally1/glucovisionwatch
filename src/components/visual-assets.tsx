import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { BrandPalette } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function SmartwatchHeroIllustration({
  connected,
  streaming,
  bpm,
  size = 128,
}: {
  connected: boolean;
  streaming: boolean;
  bpm: number | null;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 140 140">
      <Defs>
        <LinearGradient id="watchLogoFace" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor={BrandPalette.vermilion} />
          <Stop offset="100%" stopColor={BrandPalette.crimson} />
        </LinearGradient>
        <LinearGradient id="dropletGlow" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={BrandPalette.terracotta} />
          <Stop offset="100%" stopColor="#A6342C" />
        </LinearGradient>
      </Defs>

      {/* Outer BLE signal arcs */}
      {connected && (
        <>
          <Path
            d="M19 46 C11 58, 11 82, 19 94"
            stroke={BrandPalette.vermilion}
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
            opacity={streaming ? 0.95 : 0.6}
          />
          <Path
            d="M121 46 C129 58, 129 82, 121 94"
            stroke={BrandPalette.vermilion}
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
            opacity={streaming ? 0.95 : 0.6}
          />
        </>
      )}

      {/* Watch Straps */}
      <Rect x="49" y="8" width="42" height="22" rx="8" fill={BrandPalette.crimson} opacity={0.9} />
      <Rect x="49" y="110" width="42" height="22" rx="8" fill={BrandPalette.crimson} opacity={0.9} />

      {/* Top-left signature watch crown button matching logo.png */}
      <Rect x="45" y="19" width="16" height="10" rx="3" fill={BrandPalette.vermilion} />

      {/* Watch Squircle Body matching logo.png */}
      <Rect
        x="29"
        y="26"
        width="82"
        height="88"
        rx="24"
        fill="url(#watchLogoFace)"
        stroke={connected ? BrandPalette.gold : '#FFFFFF'}
        strokeWidth="3"
      />

      {/* Golden mascot halo */}
      <Circle cx="70" cy="70" r="29" fill={BrandPalette.gold} fillOpacity={streaming ? 0.34 : 0.22} />

      {/* Stylized Blood-Droplet Mascot + Pulse Line inside watch */}
      <Path
        d="M70 43 C70 43 52 63 52 75 C52 85.5 60 94 70 94 C80 94 88 85.5 88 75 C88 63 70 43 70 43 Z"
        fill="url(#dropletGlow)"
        stroke={BrandPalette.gold}
        strokeWidth="2"
      />
      <Path
        d="M55 75 H62 L65 65 L69 83 L73 69 L77 77 L80 74 H85"
        stroke={BrandPalette.creamGold}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Live indicator */}
      <Circle
        cx="95"
        cy="38"
        r="4"
        fill={connected ? (streaming ? BrandPalette.gold : '#4ADE80') : BrandPalette.blush}
      />

      {bpm != null && (
        <Rect x="54" y="99" width="32" height="11" rx="5.5" fill={BrandPalette.gold} />
      )}
    </Svg>
  );
}

export function GlucoseRingGauge({
  valueText,
  unitText,
  progressPct,
  accentColor,
  trackColor = '#FFFFFF',
  size = 134,
}: {
  valueText: string;
  unitText: string;
  progressPct: number;
  accentColor?: string;
  trackColor?: string;
  size?: number;
}) {
  const theme = useTheme();
  const strokeColor = accentColor ?? BrandPalette.crimson;
  const r = 52;
  const circumference = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, progressPct));
  const strokeDashoffset = circumference * (1 - clamped / 100);

  return (
    <View style={[styles.gaugeWrap, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 130 130">
        <Circle
          cx="65"
          cy="65"
          r={r}
          stroke={trackColor}
          strokeOpacity={0.78}
          strokeWidth="11"
          fill="none"
        />
        <Circle
          cx="65"
          cy="65"
          r={r}
          stroke={strokeColor}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          transform="rotate(-90 65 65)"
          fill="none"
        />
      </Svg>
      <View style={styles.gaugeCenter}>
        <Text style={[styles.gaugeValue, { color: theme.text }]}>{valueText}</Text>
        <Text style={[styles.gaugeUnit, { color: theme.textSecondary }]}>{unitText}</Text>
      </View>
    </View>
  );
}

export function FingerstickMeterIllustration({ size = 82 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 96 96">
      <Defs>
        <LinearGradient id="meterGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor={BrandPalette.crimson} />
          <Stop offset="100%" stopColor={BrandPalette.vermilion} />
        </LinearGradient>
      </Defs>
      {/* Glucometer Body */}
      <Rect x="22" y="10" width="52" height="72" rx="16" fill="url(#meterGrad)" />
      {/* Screen */}
      <Rect x="30" y="19" width="36" height="24" rx="7" fill={BrandPalette.creamGold} />
      <Path
        d="M37 33 H43 L46 26 L49 36 L52 29 L55 33 H59"
        stroke={BrandPalette.crimson}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Smiling blood droplet cue from logo */}
      <Path
        d="M48 49 C48 49 38.5 60.5 38.5 66.8 A9.5 9.5 0 0 0 57.5 66.8 C57.5 60.5 48 49 48 49 Z"
        fill={BrandPalette.gold}
      />
      {/* Test strip slot */}
      <Rect x="42" y="80" width="12" height="10" rx="3" fill={BrandPalette.creamGold} />
    </Svg>
  );
}

export function EmptyStateIllustration({ size = 96 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 110 110">
      <Circle cx="55" cy="55" r="46" fill={BrandPalette.creamGold} fillOpacity={0.55} />
      <Circle
        cx="55"
        cy="55"
        r="34"
        stroke={BrandPalette.terracotta}
        strokeOpacity={0.45}
        strokeWidth="2"
        strokeDasharray="5 5"
        fill="none"
      />
      <Path
        d="M55 30 C55 30 39 49 39 60 C39 69.5 46.2 77 55 77 C63.8 77 71 69.5 71 60 C71 49 55 30 55 30 Z"
        fill={BrandPalette.terracotta}
        fillOpacity={0.22}
        stroke={BrandPalette.crimson}
        strokeWidth="2.4"
      />
      <Path
        d="M35 58 H45 L49 47 L54 67 L58 51 L62 60 L66 57 H75"
        stroke={BrandPalette.crimson}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Circle cx="76" cy="34" r="5" fill={BrandPalette.gold} stroke={BrandPalette.crimson} strokeWidth="1.5" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  gaugeWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeValue: {
    fontSize: 24,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  gaugeUnit: {
    fontSize: 11,
    fontWeight: '700',
  },
});
