import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { EmptyStateIllustration } from '@/components/visual-assets';
import { BrandPalette, Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { downsampleForChart } from '@/services/ppg-generator';
import { PpgChannelKey } from '@/types/glucovision';

interface PpgWaveformChartProps {
  green: number[];
  ir?: number[];
  height?: number;
  showChannelSelector?: boolean;
  compact?: boolean;
}

function buildPolylinePath(data: number[], width: number, height: number, padding = 12): string {
  if (data.length < 2 || width <= 0) {
    return '';
  }

  let min = Infinity;
  let max = -Infinity;
  for (const val of data) {
    if (val < min) min = val;
    if (val > max) max = val;
  }

  const range = max - min || 1;
  const usableHeight = height - padding * 2;
  const stepX = width / (data.length - 1);

  return data
    .map((val, idx) => {
      const x = idx * stepX;
      const normalized = (val - min) / range;
      const y = padding + usableHeight * (1 - normalized);
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

function buildAreaPath(linePath: string, width: number, height: number): string {
  if (!linePath) return '';
  return `${linePath} L ${width.toFixed(1)} ${height.toFixed(1)} L 0 ${height.toFixed(1)} Z`;
}

export function PpgWaveformChart({
  green,
  ir,
  height = 148,
  showChannelSelector = true,
  compact = false,
}: PpgWaveformChartProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(300);
  const [selectedChannel, setSelectedChannel] = useState<PpgChannelKey | 'all'>('green');

  const handleLayout = (event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.width;
    if (measured > 0 && Math.abs(measured - width) > 2) {
      setWidth(measured);
    }
  };

  const sampledGreen = useMemo(() => downsampleForChart(green, 120), [green]);
  const sampledIr = useMemo(() => (ir?.length ? downsampleForChart(ir, 120) : []), [ir]);

  const activeData = useMemo(() => {
    if (selectedChannel === 'ir' && sampledIr.length) return sampledIr;
    return sampledGreen;
  }, [sampledGreen, sampledIr, selectedChannel]);

  const stats = useMemo(() => {
    if (activeData.length === 0) return null;
    let min = Infinity;
    let max = -Infinity;
    for (const v of activeData) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return {
      min,
      max,
      latest: activeData[activeData.length - 1],
    };
  }, [activeData]);

  const primaryColor = selectedChannel === 'ir' ? BrandPalette.gold : BrandPalette.crimson;

  const greenPath = useMemo(
    () => buildPolylinePath(sampledGreen, width, height),
    [sampledGreen, width, height]
  );
  const irPath = useMemo(
    () => (sampledIr.length ? buildPolylinePath(sampledIr, width, height) : ''),
    [sampledIr, width, height]
  );
  const singlePath = useMemo(
    () => buildPolylinePath(activeData, width, height),
    [activeData, width, height]
  );
  const areaPath = useMemo(
    () => buildAreaPath(singlePath, width, height),
    [singlePath, width, height]
  );

  // Show point markers when displaying discrete IoT packets (<= 60 points)
  const pointCoords = useMemo(() => {
    if (activeData.length < 2 || activeData.length > 60 || width <= 0) return [];
    const padding = 12;
    let min = Infinity;
    let max = -Infinity;
    for (const val of activeData) {
      if (val < min) min = val;
      if (val > max) max = val;
    }
    const range = max - min || 1;
    const usableHeight = height - padding * 2;
    const stepX = width / (activeData.length - 1);
    return activeData.map((val, idx) => ({
      x: idx * stepX,
      y: padding + usableHeight * (1 - (val - min) / range),
    }));
  }, [activeData, width, height]);

  const hasDualChannel = sampledIr.length > 1;

  if (sampledGreen.length < 2) {
    return (
      <View
        style={[
          styles.emptyChart,
          {
            height,
            borderColor: theme.border,
            backgroundColor: theme.background,
            borderRadius: compact ? 12 : 16,
          },
        ]}>
        <EmptyStateIllustration size={60} />
        <Text style={[styles.emptyLabel, { color: theme.textMuted }]}>
          {sampledGreen.length === 1
            ? `Sampel pertama: ${sampledGreen[0]} (menunggu titik berikutnya...)`
            : 'Menunggu sinyal PPG'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {showChannelSelector && hasDualChannel && (
        <View style={styles.channelRow}>
          {(
            [
              { key: 'green', label: '530nm', color: BrandPalette.crimson },
              { key: 'ir', label: '880nm', color: BrandPalette.gold },
              { key: 'all', label: 'Gabungan', color: BrandPalette.vermilion },
            ] as const
          ).map((item) => {
            const active = selectedChannel === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setSelectedChannel(item.key)}
                style={[
                  styles.channelPill,
                  {
                    backgroundColor: active ? theme.backgroundSelected : 'transparent',
                    borderColor: active ? item.color : theme.border,
                  },
                ]}>
                <View style={[styles.dot, { backgroundColor: item.color }]} />
                <Text
                  style={[
                    styles.channelLabel,
                    { color: active ? theme.text : theme.textSecondary },
                  ]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <View
        onLayout={handleLayout}
        style={[
          styles.chartBox,
          {
            height,
            borderColor: theme.border,
            backgroundColor: theme.background,
            borderRadius: compact ? 12 : 16,
          },
        ]}>
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="ppgCrimsonFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={primaryColor} stopOpacity="0.34" />
              <Stop offset="100%" stopColor={BrandPalette.creamGold} stopOpacity="0.04" />
            </LinearGradient>
          </Defs>

          {[0.25, 0.5, 0.75].map((ratio) => (
            <Line
              key={ratio}
              x1={0}
              y1={height * ratio}
              x2={width}
              y2={height * ratio}
              stroke={theme.border}
              strokeWidth={1}
              strokeDasharray="4 4"
            />
          ))}

          {selectedChannel === 'all' && hasDualChannel ? (
            <>
              <Path d={irPath} stroke={BrandPalette.gold} strokeWidth={2} fill="none" opacity={0.9} />
              <Path d={greenPath} stroke={BrandPalette.crimson} strokeWidth={2.3} fill="none" />
            </>
          ) : (
            <>
              <Path d={areaPath} fill="url(#ppgCrimsonFill)" />
              <Path
                d={singlePath}
                stroke={primaryColor}
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              {pointCoords.map((pt, idx) => (
                <Circle
                  key={idx}
                  cx={pt.x}
                  cy={pt.y}
                  r={2.8}
                  fill={BrandPalette.gold}
                  stroke={primaryColor}
                  strokeWidth={1.2}
                />
              ))}
            </>
          )}
        </Svg>

        {stats && !compact && (
          <View style={[styles.valueOverlay, { backgroundColor: BrandPalette.creamGold }]}>
            <Text style={[styles.valueOverlayText, { color: BrandPalette.crimson }]}>
              PPG: {stats.latest} ({stats.min}–{stats.max})
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  emptyChart: {
    width: '100%',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  emptyLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  channelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  channelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  channelLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  chartBox: {
    width: '100%',
    borderWidth: 1,
    overflow: 'hidden',
  },
  valueOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  valueOverlayText: {
    fontFamily: Fonts.mono,
    fontSize: 10,
    fontWeight: '800',
  },
});
