import { Stack } from 'expo-router';

/**
 * Auth route group: Bienvenida (pantalla 1) and sign in / sign up.
 * The real flows arrive in Issue 05.
 */
export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
