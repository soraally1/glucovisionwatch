import { Redirect } from 'expo-router';
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { GlucoVisionLogo } from '@/components/glucovision-logo';
import { BrandPalette } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';

export default function RootIndexScreen() {
  const theme = useTheme();
  const { user, isInitializing } = useAuth();

  if (isInitializing) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <GlucoVisionLogo size={72} />
        <ActivityIndicator size="large" color={BrandPalette.crimson} />
      </View>
    );
  }

  return <Redirect href={user ? '/dashboard' : '/login'} />;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
});
