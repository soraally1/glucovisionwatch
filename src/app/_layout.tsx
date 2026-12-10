import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/context/auth-context';
import { WatchProvider } from '@/context/watch-context';
import { useColorScheme } from '@/hooks/use-color-scheme';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { user } = useAuth();
  const isLoggedIn = Boolean(user);

  return (
    <WatchProvider key={user?.uid ?? 'guest'} userId={user?.uid ?? null}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={!isLoggedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>

        <Stack.Protected guard={isLoggedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="confirm-scan"
            options={{
              presentation: 'modal',
              headerShown: false,
            }}
          />
        </Stack.Protected>
      </Stack>
    </WatchProvider>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  const handleLayout = useCallback(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider
        value={
          colorScheme === 'dark'
            ? DarkTheme
            : { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: '#FFFFFF' } }
        }>
        <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
        <View style={{ flex: 1 }} onLayout={handleLayout}>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </View>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
