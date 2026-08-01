import { Stack } from 'expo-router';

import { AuthRouteGate } from '@/components/auth';
import { OnboardingProvider } from '@/components/onboarding';

/**
 * Onboarding route group: setup de areas y objetivo (pantalla 2) y preview del
 * plan generado por IA (pantalla 3). Arrives in Issues 09-13.
 */
export default function OnboardingLayout() {
  return (
    <AuthRouteGate mode="onboarding">
      <OnboardingProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </OnboardingProvider>
    </AuthRouteGate>
  );
}
