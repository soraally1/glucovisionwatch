import React, { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';

import { EmptyStateIllustration } from '@/components/visual-assets';
import { BrandPalette } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface GlucoseTrendPoint {
  label: string;
  predictedMgDl: number | null;
  needleMgDl?: number | null;
  sqiPct: number | null;
}

interface GlucoseTrendChartProps {
  points: GlucoseTrendPoint[];
}

export function GlucoseTrendChart({ points }: GlucoseTrendChartProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(310);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - width) > 2) {
      setWidth(w);
    }
  };

  const validPoints = points.filter((p) => p.predictedMgDl != null || p.needleMgDl != null);

  if (validPoints.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <EmptyStateIllustration size={74} />
        <Text style={[styles.emptyLabel, { color: theme.textSecondary }]}>Belum ada tren</Text>
      </View>
    );
  }

  const height = 140;
  const padX = 18;
  const padY = 16;
  const usableW = Math.max(40, width - padX * 2);
  const usableH = height - padY * 2;
  const minG = 50;
  const maxG = 220;

  const mapY = (mg: number) => {
    const clamped = Math.max(minG, Math.min(maxG, mg));
    const norm = (clamped - minG) / (maxG - minG);
    return padY + usableH * (1 - norm);
  };

  const mapX = (idx: number) => {
    if (validPoints.length <= 1) return padX + usableW / 2;
    return padX + (idx / (validPoints.length - 1)) * usableW;
  };

  const predCoords = validPoints
    .map((pt, idx) =>
      pt.predictedMgDl != null
        ? `${mapX(idx).toFixed(1)},${mapY(pt.predictedMgDl).toFixed(1)}`
        : null
    )
    .filter((v): v is string => v !== null);

  return (
    <View onLayout={handleLayout} style={styles.wrap}>
      <View
        style={[
          styles.chartBox,
          { backgroundColor: theme.background, borderColor: theme.border },
        ]}>
        <Svg width={width} height={height}>
          <Rect
            x={0}
            y={mapY(140)}
            width={width}
            height={mapY(70) - mapY(140)}
            fill={BrandPalette.creamGold}
            opacity={0.32}
          />
          <Line
            x1={0}
            y1={mapY(140)}
            x2={width}
            y2={mapY(140)}
            stroke={BrandPalette.gold}
            strokeWidth={1}
            strokeDasharray="4 4"
          />
          <Line
            x1={0}
            y1={mapY(70)}
            x2={width}
            y2={mapY(70)}
            stroke={BrandPalette.gold}
            strokeWidth={1}
            strokeDasharray="4 4"
          />

          {predCoords.length >= 2 && (
            <Polyline
              points={predCoords.join(' ')}
              fill="none"
              stroke={BrandPalette.crimson}
              strokeWidth={2.4}
            />
          )}

          {validPoints.map((pt, idx) => {
            const x = mapX(idx);
            return (
              <React.Fragment key={`${idx}-${pt.label}`}>
                {pt.predictedMgDl != null && (
                  <Circle cx={x} cy={mapY(pt.predictedMgDl)} r={4} fill={BrandPalette.crimson} />
                )}
                {pt.needleMgDl != null && (
                  <Circle
                    cx={x}
                    cy={mapY(pt.needleMgDl)}
                    r={4.5}
                    fill={BrandPalette.gold}
                    stroke={BrandPalette.crimson}
                    strokeWidth={1.4}
                  />
                )}
              </React.Fragment>
            );
          })}
        </Svg>
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: BrandPalette.crimson }]} />
          <Text style={[styles.legendText, { color: theme.textSecondary }]}>PPG</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: BrandPalette.gold }]} />
          <Text style={[styles.legendText, { color: theme.textSecondary }]}>Jarum</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 6,
  },
  emptyLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  chartBox: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  legendRow: {
    flexDirection: 'row',
    gap: 14,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
