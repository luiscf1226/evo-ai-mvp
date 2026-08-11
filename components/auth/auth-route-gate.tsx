import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuthActions } from '@convex-dev/auth/react';
import { Redirect } from 'expo-router';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { StyleSheet, View } from 'react-native';

import { api } from '@/convex/_generated/api';
import { isConvexConfigured } from '@/components/providers';
import { AppButton, AppScreen, AppText, GlassCard } from '@/components/ui';
import { ROUTES } from '@/lib/constants/routes';
import { withTimeout } from '@/lib/network/with-timeout';
import { spacing } from '@/lib/theme';

import { AuthLoadingScreen } from './auth-loading-screen';

type GateMode = 'auth' | 'onboarding' | 'tabs';

/** Fail closed with a recoverable UI instead of an endless spinner. */
const AUTH_CHECK_TIMEOUT_MS = 12_000;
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

function ConnectionProblemCard({
  title,
  body,
  onRetry,
  secondaryAction,
}: {
  title: string;
  body: string;
  onRetry: () => void;
  secondaryAction?: { label: string; onPress: () => void };
}) {
  return (
    <AppScreen tone="lavender">
      <View style={styles.centered}>
        <GlassCard style={styles.card}>
          <AppText variant="h2">{title}</AppText>
          <AppText tone="muted">{body}</AppText>
          <AppButton label="Reintentar" onPress={onRetry} variant="navy" />
          {secondaryAction ? (
            <AppButton
              label={secondaryAction.label}
              onPress={secondaryAction.onPress}
              variant="ghost"
            />
          ) : null}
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
  // Retain the retry number that timed out instead of resetting state from an
  // effect. A new retry gets a new number, so an older timeout can never keep
  // the replacement attempt stuck on the error screen.
  const [timedOutAuthCheckKey, setTimedOutAuthCheckKey] = useState<number | null>(null);
  const [continueOfflineAuth, setContinueOfflineAuth] = useState(false);
  const [bootstrapRetryKey, setBootstrapRetryKey] = useState(0);
  const accountDeleted = Boolean(session && 'accountDeleted' in session);

  const runBootstrap = useCallback(() => {
    attemptedBootstrap.current = true;
    setBootstrapError(false);
    void withTimeout(
      ensureCurrentUser({ timezone: getDeviceTimezone() }),
      BOOTSTRAP_TIMEOUT_MS,
      'BOOTSTRAP_TIMEOUT',
    ).catch(() => {
      attemptedBootstrap.current = false;
      setBootstrapError(true);
    });
  }, [ensureCurrentUser]);

  useEffect(() => {
    if (!isLoading) return;
    const timer = setTimeout(
      () => setTimedOutAuthCheckKey(bootstrapRetryKey),
      AUTH_CHECK_TIMEOUT_MS,
    );
    return () => clearTimeout(timer);
  }, [isLoading, bootstrapRetryKey]);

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
    // A deleted account must never fall through to ensureCurrentUser above,
    // which would silently recreate every table deleteAccount just cleared.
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

  const retryConnection = () => {
    attemptedBootstrap.current = false;
    setBootstrapError(false);
    setContinueOfflineAuth(false);
    setBootstrapRetryKey((value) => value + 1);
    if (isAuthenticated) {
      runBootstrap();
    }
  };

  const authCheckTimedOut = isLoading && timedOutAuthCheckKey === bootstrapRetryKey;

  if (isLoading && !authCheckTimedOut && !continueOfflineAuth) {
    return (
      <AuthLoadingScreen
        detail="Si tarda mucho, revisa tu conexión a internet."
        message="Comprobando tu sesión…"
      />
    );
  }

  if (isLoading && authCheckTimedOut && !continueOfflineAuth) {
    return (
      <ConnectionProblemCard
        body="No hay respuesta del servidor. Comprueba Wi‑Fi/datos móviles y vuelve a intentarlo."
        onRetry={retryConnection}
        secondaryAction={
          mode === 'auth'
            ? {
                label: 'Continuar de todos modos',
                onPress: () => setContinueOfflineAuth(true),
              }
            : undefined
        }
        title="Sin conexión"
      />
    );
  }

  if (!isAuthenticated) {
    return mode === 'auth' ? children : <Redirect href={ROUTES.auth.signIn} />;
  }

  if (session && 'accountDeleted' in session) {
    return <AuthLoadingScreen message="Cerrando tu sesión…" />;
  }

  if (bootstrapError) {
    return (
      <ConnectionProblemCard
        body="Revisa tu conexión a internet e inténtalo de nuevo. Si el problema continúa, cierra sesión y vuelve a entrar."
        onRetry={retryConnection}
        secondaryAction={{ label: 'Cerrar sesión', onPress: () => void signOut() }}
        title="No pudimos preparar tu perfil"
      />
    );
  }

  if (!session?.bootstrapComplete) {
    return (
      <AuthLoadingScreen
        detail="Esto solo debería tomar unos segundos."
        message="Preparando tu espacio…"
        secondaryAction={{
          label: 'Cancelar y cerrar sesión',
          onPress: () => void signOut(),
        }}
      />
    );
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
