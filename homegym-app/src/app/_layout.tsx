import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { initAudio } from '@/services/audio';
import { useApp } from '@/store/app-store';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const hydrated = useApp((s) => s.hydrated);
  useEffect(() => { initAudio(); }, []);
  useEffect(() => { if (hydrated) SplashScreen.hideAsync(); }, [hydrated]);
  if (!hydrated) return null;
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade_from_bottom' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="workout/[id]" options={{ gestureEnabled: false, animation: 'slide_from_right' }} />
      </Stack>
    </>
  );
}
