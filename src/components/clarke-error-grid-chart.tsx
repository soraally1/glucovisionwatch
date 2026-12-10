import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { BrandPalette } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { classifyClarkeZone } from '@/services/training-sync-service';

export interface ClarkePoint {
  reference: number;
  predicted: number;
  label?: string;
}

interface ClarkeErrorGridChartProps {
  points: ClarkePoint[];
}

export function ClarkeErrorGridChart({ points }: ClarkeErrorGridChartProps) {
  const theme = useTheme();
  const [containerWidth, setContainerWidth] = useState(320);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - containerWidth) > 2) {
      setContainerWidth(w);
    }
  };

  const size = Math.min(containerWidth, 340);
  const padL = 32;
  const padB = 24;
  const padT = 10;
  const padR = 10;
  const plotW = size - padL - padR;
  const plotH = size - padT - padB;
  const maxVal = 400;

  const toX = (mg: number) => padL + (Math.min(maxVal, Math.max(0, mg)) / maxVal) * plotW;
  const toY = (mg: number) => padT + plotH - (Math.min(maxVal, Math.max(0, mg)) / maxVal) * plotH;

  const zonePolylines = useMemo(() => {
    const mapX = (mg: number) => padL + (Math.min(maxVal, Math.max(0, mg)) / maxVal) * plotW;
    const mapY = (mg: number) =>
      padT + plotH - (Math.min(maxVal, Math.max(0, mg)) / maxVal) * plotH;

    const upperA = `${mapX(0)},${mapY(70)} ${mapX(58.3)},${mapY(70)} ${mapX(333.3)},${mapY(400)}`;
    const lowerA = `${mapX(70)},${mapY(0)} ${mapX(70)},${mapY(56)} ${mapX(400)},${mapY(320)}`;
    const upperC = `${mapX(70)},${mapY(180)} ${mapX(290)},${mapY(400)}`;
    const upperDLeft = `${mapX(0)},${mapY(70)} ${mapX(70)},${mapY(70)} ${mapX(70)},${mapY(180)}`;
    const lowerDRight = `${mapX(240)},${mapY(70)} ${mapX(400)},${mapY(70)} ${mapX(400)},${mapY(180)} ${mapX(240)},${mapY(180)} ${mapX(240)},${mapY(70)}`;
    return { upperA, lowerA, upperC, upperDLeft, lowerDRight };
  }, [padL, padT, plotW, plotH, maxVal]);

  return (
    <View onLayout={handleLayout} style={styles.wrap}>
      <Svg width={size} height={size}>
        <Rect
          x={padL}
          y={padT}
          width={plotW}
          height={plotH}
          fill={theme.background}
          stroke={theme.border}
          strokeWidth={1}
        />

        {[100, 200, 300, 400].map((val) => (
          <React.Fragment key={val}>
            <Line
              x1={toX(val)}
              y1={padT}
              x2={toX(val)}
              y2={padT + plotH}
              stroke={theme.border}
              strokeWidth={0.8}
              strokeDasharray="3 3"
            />
            <Line
              x1={padL}
              y1={toY(val)}
              x2={padL + plotW}
              y2={toY(val)}
              stroke={theme.border}
              strokeWidth={0.8}
              strokeDasharray="3 3"
            />
            <SvgText
              x={toX(val)}
              y={padT + plotH + 15}
              fill={theme.textMuted}
              fontSize={9}
              textAnchor="middle">
              {val}
            </SvgText>
            <SvgText
              x={padL - 5}
              y={toY(val) + 3}
              fill={theme.textMuted}
              fontSize={9}
              textAnchor="end">
              {val}
            </SvgText>
          </React.Fragment>
        ))}

        <Line
          x1={toX(0)}
          y1={toY(0)}
          x2={toX(400)}
          y2={toY(400)}
          stroke={theme.textMuted}
          strokeWidth={1}
          strokeDasharray="4 4"
        />

        <Polyline points={zonePolylines.upperA} fill="none" stroke={theme.success} strokeWidth={1.3} />
        <Polyline points={zonePolylines.lowerA} fill="none" stroke={theme.success} strokeWidth={1.3} />
        <Polyline points={zonePolylines.upperC} fill="none" stroke={BrandPalette.gold} strokeWidth={1.1} />
        <Polyline points={zonePolylines.upperDLeft} fill="none" stroke={BrandPalette.crimson} strokeWidth={1.1} />
        <Polyline points={zonePolylines.lowerDRight} fill="none" stroke={BrandPalette.crimson} strokeWidth={1.1} />

        <SvgText x={toX(220)} y={toY(205)} fill={theme.success} fontSize={12} fontWeight="700">
          A
        </SvgText>
        <SvgText x={toX(140)} y={toY(240)} fill={BrandPalette.vermilion} fontSize={11} fontWeight="700">
          B
        </SvgText>
        <SvgText x={toX(280)} y={toY(170)} fill={BrandPalette.vermilion} fontSize={11} fontWeight="700">
          B
        </SvgText>
        <SvgText x={toX(145)} y={toY(340)} fill={theme.warning} fontSize={11} fontWeight="700">
          C
        </SvgText>
        <SvgText x={toX(320)} y={toY(125)} fill={BrandPalette.crimson} fontSize={11} fontWeight="700">
          D
        </SvgText>
        <SvgText x={toX(35)} y={toY(330)} fill={BrandPalette.crimson} fontSize={11} fontWeight="700">
          E
        </SvgText>

        {points.map((pt, idx) => {
          const zone = classifyClarkeZone(pt.reference, pt.predicted);
          const color =
            zone === 'A'
              ? theme.success
              : zone === 'B'
                ? BrandPalette.gold
                : BrandPalette.crimson;
          return (
            <Circle
              key={`${idx}-${pt.reference}-${pt.predicted}`}
              cx={toX(pt.reference)}
              cy={toY(pt.predicted)}
              r={4.8}
              fill={color}
              stroke="#FFFFFF"
              strokeWidth={1.2}
            />
          );
        })}
      </Svg>

      <View style={styles.axisRow}>
        <Text style={[styles.axisLabel, { color: theme.textSecondary }]}>
          X: Jarum • Y: Prediksi PPG (mg/dL)
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 6,
    width: '100%',
  },
  axisRow: {
    alignItems: 'center',
  },
  axisLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
});
