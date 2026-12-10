import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BrandPalette } from '@/constants/theme';
import { useWatch } from '@/context/watch-context';
import { useTheme } from '@/hooks/use-theme';

export function IncomingBleBanner() {
  const theme = useTheme();
  const { incomingPacket, openIncomingConfirmModal } = useWatch();

  if (!incomingPacket) {
    return null;
  }

  return (
    <Pressable
      onPress={openIncomingConfirmModal}
      style={({ pressed }) => [
        styles.banner,
        {
          backgroundColor: theme.warningSoft,
          borderColor: BrandPalette.gold,
          opacity: pressed ? 0.88 : 1,
        },
      ]}>
      <View style={[styles.iconCircle, { backgroundColor: BrandPalette.crimson }]}>
        <Ionicons name="bluetooth" size={18} color="#FFFFFF" />
      </View>
      <View style={styles.textCol}>
        <Text style={[styles.title, { color: theme.text }]}>Sinyal PPG Diterima</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {incomingPacket.signalQualityScore != null
            ? `SQI ${incomingPacket.signalQualityScore}%`
            : 'Siap konfirmasi jarum'}
        </Text>
      </View>
      <View style={[styles.ctaPill, { backgroundColor: BrandPalette.crimson }]}>
        <Text style={styles.ctaText}>Konfirmasi</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 11,
  },
  ctaPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
});
