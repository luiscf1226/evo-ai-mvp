import { Stack } from 'expo-router';

import { AuthRouteGate } from '@/components/auth';

/**
 * Onboarding route group: setup de areas y objetivo (pantalla 2) y preview del
 * plan generado por IA (pantalla 3). Arrives in Issues 09-13.
 */
export default function OnboardingLayout() {
  return (
    <AuthRouteGate mode="onboarding">
      <Stack screenOptions={{ headerShown: false }} />
    </AuthRouteGate>
  );
}
