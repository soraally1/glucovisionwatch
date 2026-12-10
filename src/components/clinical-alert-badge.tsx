import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/hooks/use-theme';
import { ClinicalAlertLevel } from '@/types/glucovision';

interface ClinicalAlertBadgeProps {
  level?: ClinicalAlertLevel | string | null;
}

const ALERT_META: Record<
  ClinicalAlertLevel,
  { label: string; tone: 'danger' | 'warning' | 'success'; pulse?: boolean }
> = {
  HYPOGLYCEMIA_CRITICAL: {
    label: 'KRITIS RENDAH (<54)',
    tone: 'danger',
    pulse: true,
  },
  HYPOGLYCEMIA_MILD: {
    label: 'RENDAH (54–69)',
    tone: 'warning',
  },
  EUGLYCEMIA_NORMAL: {
    label: 'NORMAL (70–140)',
    tone: 'success',
  },
  HYPERGLYCEMIA_ELEVATED: {
    label: 'TINGGI (141–240)',
    tone: 'warning',
  },
  HYPERGLYCEMIA_CRITICAL: {
    label: 'KRITIS TINGGI (>240)',
    tone: 'danger',
    pulse: true,
  },
};

export function ClinicalAlertBadge({ level }: ClinicalAlertBadgeProps) {
  const theme = useTheme();
  const pulseOpacity = useSharedValue(1);

  const meta =
    (level && ALERT_META[level as ClinicalAlertLevel]) || ALERT_META.EUGLYCEMIA_NORMAL;

  useEffect(() => {
    if (!meta.pulse) {
      pulseOpacity.value = 1;
      return;
    }
    pulseOpacity.value = withRepeat(
      withSequence(
        withTiming(0.45, { duration: 550 }),
        withTiming(1, { duration: 550 })
      ),
      -1,
      false
    );
  }, [meta.pulse, pulseOpacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
  }));

  const color =
    meta.tone === 'success'
      ? theme.success
      : meta.tone === 'warning'
        ? theme.warning
        : theme.danger;

  const soft =
    meta.tone === 'success'
      ? theme.successSoft
      : meta.tone === 'warning'
        ? theme.warningSoft
        : theme.dangerSoft;

  return (
    <Animated.View
      style={[
        styles.badge,
        { backgroundColor: soft, borderColor: color },
        meta.pulse ? animatedStyle : undefined,
      ]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.text, { color }]}>{meta.label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  text: {
    fontSize: 10,
    fontWeight: '800',
  },
});
