import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider, useTheme } from '../src/ThemeProvider';
import { AuthProvider, useAuth } from '../src/AuthProvider';
import MentorFAB from '../src/components/MentorFAB';
import Loader from '../src/components/Loader';
import { View } from 'react-native';

function RootGate() {
  const { colors, scheme } = useTheme();
  const { profile, initializing } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (initializing) return;
    const inAuthGroup = segments[0] === 'login' || segments[0] === 'signup' || segments[0] === 'onboarding';
    const atRoot = segments.length === 0;
    if (!profile && !inAuthGroup) {
      router.replace('/login');
    } else if (profile && (inAuthGroup || atRoot)) {
      router.replace('/(tabs)/home');
    }
  }, [profile, initializing, segments, router]);

  if (initializing) return <Loader />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      />
      <MentorFAB />
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <RootGate />
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
