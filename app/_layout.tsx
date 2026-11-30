import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, router, useRootNavigationState, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { useAuthStore } from '../src/store/authStore';
import { useCurrentSession } from '../src/hooks/useAuth';
import { useSettings } from '../src/hooks/useSettings';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 1000 * 20,
    },
  },
});

function AppNavigator() {
  const user = useAuthStore((s) => s.user);
  const isLoading = useAuthStore((s) => s.isLoading);
  const { isLoading: sessionLoading } = useCurrentSession();
  const [firstSegment] = useSegments();
  const navigationKey = useRootNavigationState()?.key;
  useSettings();

  useEffect(() => {
    if (!navigationKey || sessionLoading || isLoading) return;

    if (!user && firstSegment !== 'login') {
      router.replace('/login');
    } else if (user?.role === 'owner' && firstSegment !== '(owner)') {
      router.replace('/(owner)/dashboard');
    } else if (user?.role === 'agent' && firstSegment !== '(agent)') {
      router.replace('/(agent)/today');
    }
  }, [navigationKey, user, sessionLoading, isLoading, firstSegment]);

  if (sessionLoading || isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="(agent)" />
      <Stack.Screen name="(owner)" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <AppNavigator />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' },
});
