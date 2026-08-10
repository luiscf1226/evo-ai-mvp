import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuthActions } from '@convex-dev/auth/react';
import { Redirect } from 'expo-router';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { StyleSheet, View } from 'react-native';

import { api } from '@/convex/_generated/api';
import { isConvexConfigured } from '@/components/providers';
import { AppButton, AppScreen, AppText, GlassCard } from '@/components/ui';
import { ROUTES } from '@/lib/constants/routes';
import { spacing } from '@/lib/theme';

import { AuthLoadingScreen } from './auth-loading-screen';

type GateMode = 'auth' | 'onboarding' | 'tabs';

/** After this, show a recoverable error instead of an endless Orbit/loading wait. */
const BOOTSTRAP_TIMEOUT_MS = 20_000;

function getDeviceTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function ConfigurationRequired() {
  return (
    <AppScreen tone="sky">
      <View style={styles.centered}>
        <GlassCard tone="sky" style={styles.card}>
          <AppText variant="h2">Conecta el backend local</AppText>
          <AppText tone="muted">
            Ejecuta `npm run convex:dev` y reinicia Expo para habilitar la sesión segura.
          </AppText>
        </GlassCard>
      </View>
    </AppScreen>
  );
}

function ConfiguredGate({ children, mode }: { children: ReactNode; mode: GateMode }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signOut } = useAuthActions();
  const session = useQuery(api.users.getSessionState, isAuthenticated ? {} : 'skip');
  const ensureCurrentUser = useMutation(api.users.ensureCurrentUser);
  const attemptedBootstrap = useRef(false);
  const [bootstrapError, setBootstrapError] = useState(false);
  const accountDeleted = Boolean(session && 'accountDeleted' in session);

  const runBootstrap = useCallback(() => {
    attemptedBootstrap.current = true;
    setBootstrapError(false);
    void ensureCurrentUser({ timezone: getDeviceTimezone() }).catch(() => {
      attemptedBootstrap.current = false;
      setBootstrapError(true);
    });
  }, [ensureCurrentUser]);

  useEffect(() => {
    if (
      isAuthenticated &&
      session !== undefined &&
      !accountDeleted &&
      (!session || !session.bootstrapComplete) &&
      !attemptedBootstrap.current
    ) {
      runBootstrap();
    }
  }, [accountDeleted, isAuthenticated, runBootstrap, session]);

  useEffect(() => {
    if (accountDeleted) {
      void signOut();
    }
  }, [accountDeleted, signOut]);

  useEffect(() => {
    if (!isAuthenticated || session?.bootstrapComplete || bootstrapError || accountDeleted) {
      return;
    }

    const timer = setTimeout(() => {
      attemptedBootstrap.current = false;
      setBootstrapError(true);
    }, BOOTSTRAP_TIMEOUT_MS);

    return () => clearTimeout(timer);
  }, [accountDeleted, bootstrapError, isAuthenticated, session]);

  if (isLoading) {
    return <AuthLoadingScreen message="Comprobando tu sesión…" />;
  }

  if (!isAuthenticated) {
    return mode === 'auth' ? children : <Redirect href={ROUTES.auth.signIn} />;
  }

  if (session && 'accountDeleted' in session) {
    return <AuthLoadingScreen message="Cerrando tu sesión…" />;
  }

  if (bootstrapError) {
    return (
      <AppScreen tone="lavender">
        <View style={styles.centered}>
          <GlassCard style={styles.card}>
            <AppText variant="h2">No pudimos preparar tu perfil</AppText>
            <AppText tone="muted">Revisa tu conexión e inténtalo de nuevo.</AppText>
            <AppButton label="Reintentar" onPress={runBootstrap} variant="navy" />
            <AppButton label="Cerrar sesión" onPress={() => void signOut()} variant="ghost" />
          </GlassCard>
        </View>
      </AppScreen>
    );
  }

  if (!session?.bootstrapComplete) {
    return <AuthLoadingScreen message="Preparando tu espacio… esto solo toma unos segundos." />;
  }

  if (mode === 'auth') {
    return (
      <Redirect href={session.onboardingCompleted ? ROUTES.tabs.home : ROUTES.onboarding.setup} />
    );
  }

  if (mode === 'onboarding' && session.onboardingCompleted) {
    return <Redirect href={ROUTES.tabs.home} />;
  }

  if (mode === 'tabs' && !session.onboardingCompleted) {
    return <Redirect href={ROUTES.onboarding.setup} />;
  }

  return children;
}

export function AuthRouteGate({ children, mode }: { children: ReactNode; mode: GateMode }) {
  if (!isConvexConfigured) {
    return mode === 'auth' ? children : <ConfigurationRequired />;
  }

  return <ConfiguredGate mode={mode}>{children}</ConfiguredGate>;
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
  },
  card: {
    gap: spacing.md,
  },
});
