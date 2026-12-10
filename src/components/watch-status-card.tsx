import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { SmartwatchHeroIllustration } from '@/components/visual-assets';
import { BrandPalette } from '@/constants/theme';
import { useWatch } from '@/context/watch-context';
import { useTheme } from '@/hooks/use-theme';

export function WatchStatusCard() {
  const theme = useTheme();
  const {
    watch,
    scanPhase,
    scanProgress,
    liveHeartRate,
    toggleWatchConnection,
  } = useWatch();

  const isScanning =
    scanPhase === 'receiving_ble' || scanPhase === 'receiving_real_ble';
  const isConnected = watch.connectionState === 'connected';
  const isConnecting = watch.connectionState === 'connecting';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: isConnected ? BrandPalette.gold : theme.border,
        },
      ]}>
      <View style={styles.row}>
        <SmartwatchHeroIllustration
          connected={isConnected}
          streaming={isScanning}
          bpm={liveHeartRate}
          size={78}
        />
        <View style={styles.meta}>
          <Text style={[styles.name, { color: theme.text }]}>{watch.name}</Text>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: isConnected ? theme.successSoft : theme.warningSoft,
              },
            ]}>
            <View
              style={[
                styles.dot,
                { backgroundColor: isConnected ? theme.success : BrandPalette.crimson },
              ]}
            />
            <Text
              style={[
                styles.badgeText,
                { color: isConnected ? theme.success : BrandPalette.crimson },
              ]}>
              {isConnecting
                ? 'Menyambungkan...'
                : isConnected
                  ? 'BLE Terhubung'
                  : 'Belum Terhubung'}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={toggleWatchConnection}
          disabled={isConnecting}
          style={[
            styles.btn,
            { backgroundColor: isConnected ? theme.background : BrandPalette.crimson },
          ]}>
          {isConnecting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons
              name="bluetooth"
              size={18}
              color={isConnected ? BrandPalette.crimson : '#FFFFFF'}
            />
          )}
        </Pressable>
      </View>

      {isScanning && (
        <View style={[styles.track, { backgroundColor: theme.background }]}>
          <View
            style={[
              styles.fill,
              { width: `${scanProgress}%`, backgroundColor: BrandPalette.crimson },
            ]}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  meta: {
    flex: 1,
    gap: 6,
  },
  name: {
    fontSize: 16,
    fontWeight: '800',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  btn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
