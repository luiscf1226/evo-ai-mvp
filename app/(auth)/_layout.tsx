import { Stack } from 'expo-router';

import { AuthRouteGate } from '@/components/auth';

/**
 * Auth route group: Bienvenida (pantalla 1) and sign in / sign up.
 * The real flows arrive in Issue 05.
 */
export default function AuthLayout() {
  return (
    <AuthRouteGate mode="auth">
      <Stack screenOptions={{ headerShown: false }} />
    </AuthRouteGate>
  );
}
