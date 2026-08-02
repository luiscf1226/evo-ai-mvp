import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ConvexClientProvider, NotificationProvider } from '@/components/providers';
import { initializeObservability } from '@/lib/observability/posthog';
import { colors } from '@/lib/theme';

initializeObservability();

export default function RootLayout() {
  return (
    <ConvexClientProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <NotificationProvider>
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(onboarding)" />
              <Stack.Screen name="(tabs)" />
            </Stack>
          </NotificationProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ConvexClientProvider>
  );
}
