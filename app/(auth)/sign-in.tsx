import { useEffect, useRef, useState } from 'react';
import { useAuthActions } from '@convex-dev/auth/react';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useRouter } from 'expo-router';
import { Linking, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { isConvexConfigured } from '@/components/providers';
import { OrbitPetImage } from '@/components/pet';
import { AppButton, AppScreen, AppText, GlassCard } from '@/components/ui';
import { PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from '@/lib/constants/legal';
import { ROUTES } from '@/lib/constants/routes';
import { env } from '@/lib/env';
import { isTimeoutError, withTimeout } from '@/lib/network/with-timeout';
import { reportError, trackEvent } from '@/lib/observability';
import { startOAuthSignIn } from '@/lib/auth/oauth';
import { colors, fontFamily, radius, spacing } from '@/lib/theme';

type AuthMode = 'signIn' | 'signUp';
type AuthStep = AuthMode | { email: string };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Match the validation below so the field cannot exceed what `submit` accepts. */
const NAME_MAX_LENGTH = 80;
const EMAIL_MAX_LENGTH = 254;
const PASSWORD_MAX_LENGTH = 128;
const CODE_MAX_LENGTH = 8;
/** Keep the button from spinning forever on dead networks. */
const AUTH_REQUEST_TIMEOUT_MS = 25_000;

function getFriendlyError(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  const normalizedMessage = message.toLowerCase();

  if (
    isTimeoutError(error) ||
    message.includes('TIMEOUT') ||
    normalizedMessage.includes('network request failed')
  ) {
    return 'Sin conexión o el servidor no responde. Revisa Wi‑Fi/datos e inténtalo de nuevo.';
  }
  if (normalizedMessage.includes('invalid credentials')) {
    return 'El correo o la contraseña no coinciden.';
  }
  if (normalizedMessage.includes('already exists') || normalizedMessage.includes('duplicate')) {
    return 'Ya existe una cuenta con ese correo. Prueba iniciar sesión.';
  }
  if (
    normalizedMessage.includes('could not send authentication email') ||
    normalizedMessage.includes('authentication email') ||
    normalizedMessage.includes('resend')
  ) {
    return 'No pudimos enviar el correo de verificación. Revisa la dirección e inténtalo de nuevo en un minuto.';
  }
  if (
    normalizedMessage.includes('invalid') ||
    normalizedMessage.includes('expired') ||
    normalizedMessage.includes('code')
  ) {
    return 'El código no es válido o ya expiró. Toca “Reenviar código” para pedir uno nuevo.';
  }

  return 'No pudimos completar la solicitud. Revisa tu conexión y tus datos e inténtalo de nuevo.';
}

function isUncertainSignUpDelivery(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  const normalizedMessage = message.toLowerCase();
  return (
    isTimeoutError(error) ||
    normalizedMessage.includes('timeout') ||
    normalizedMessage.includes('network request failed') ||
    normalizedMessage.includes('authentication email') ||
    normalizedMessage.includes('resend')
  );
}

function ConfiguredAuthForm() {
  const { signIn } = useAuthActions();
  const router = useRouter();
  const [step, setStep] = useState<AuthStep>('signIn');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [appleSubmitting, setAppleSubmitting] = useState(false);
  const appleInFlight = useRef(false);

  const mode: AuthMode = typeof step === 'string' ? step : 'signUp';

  useEffect(() => {
    if (Platform.OS !== 'ios' || !env.appleAuthEnabled) return;
    let mounted = true;
    void AppleAuthentication.isAvailableAsync()
      .then((available) => {
        if (mounted) setAppleAvailable(available);
      })
      .catch(() => {
        reportError('authentication');
      });
    return () => {
      mounted = false;
    };
  }, []);

  const selectMode = (nextMode: AuthMode) => {
    setStep(nextMode);
    setError(null);
    setInfo(null);
    setCode('');
  };

  const openVerificationStep = (normalizedEmail: string, message?: string) => {
    setStep({ email: normalizedEmail });
    setCode('');
    setInfo(
      message ??
        'Te enviamos un código de 8 dígitos. Revisa bandeja de entrada y spam; suele llegar en menos de un minuto.',
    );
  };

  const submitCredentials = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedName = name.trim();

    setError(null);
    setInfo(null);

    if (mode === 'signUp' && (normalizedName.length < 2 || normalizedName.length > 80)) {
      setError('Escribe un nombre de 2 a 80 caracteres.');
      return;
    }
    if (!emailPattern.test(normalizedEmail) || normalizedEmail.length > 254) {
      setError('Ingresa un correo electrónico válido.');
      return;
    }
    if (password.length < 10 || password.length > 128) {
      setError('La contraseña debe tener entre 10 y 128 caracteres.');
      return;
    }
    if (mode === 'signUp' && (!/[A-Za-z]/.test(password) || !/\d/.test(password))) {
      setError('Combina letras y al menos un número en tu contraseña.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await withTimeout(
        signIn('password', {
          email: normalizedEmail,
          password,
          flow: mode,
          ...(mode === 'signUp' ? { name: normalizedName } : {}),
        }),
        AUTH_REQUEST_TIMEOUT_MS,
      );
      if (mode === 'signUp') {
        trackEvent('signup_completed', { method: 'password' });
      }
      // Password + verify returns signingIn:false until the email OTP succeeds.
      if (!result.signingIn) {
        openVerificationStep(normalizedEmail);
        return;
      }
    } catch (caughtError) {
      reportError('authentication');
      // Account creation happens before email delivery. A provider/network
      // failure can therefore leave a valid unverified account behind. Keep
      // the user in the recoverable OTP flow instead of making sign-up retry
      // fail with "account already exists".
      if (mode === 'signUp' && isUncertainSignUpDelivery(caughtError)) {
        openVerificationStep(
          normalizedEmail,
          'Tu cuenta puede haberse creado, pero no confirmamos la entrega. Toca “Reenviar código” cuantas veces necesites y usa siempre el correo más reciente.',
        );
        return;
      }
      setError(getFriendlyError(caughtError));
    } finally {
      setSubmitting(false);
    }
  };

  const submitVerification = async () => {
    if (typeof step === 'string') return;
    setError(null);
    setInfo(null);

    if (code.trim().length < 6) {
      setError('Ingresa el código que recibiste por correo.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await withTimeout(
        signIn('password', {
          email: step.email,
          code: code.trim(),
          flow: 'email-verification',
        }),
        AUTH_REQUEST_TIMEOUT_MS,
      );
      if (!result.signingIn) {
        setError('No pudimos verificar el código. Pide uno nuevo e inténtalo otra vez.');
      }
    } catch (caughtError) {
      reportError('authentication');
      setError(getFriendlyError(caughtError));
    } finally {
      setSubmitting(false);
    }
  };

  const resendVerificationCode = async () => {
    if (typeof step === 'string') return;
    if (password.length < 10) {
      setError('Vuelve atrás, escribe tu contraseña y solicita el código de nuevo.');
      return;
    }

    setError(null);
    setResending(true);
    try {
      // Sign-in on an unverified account re-triggers the OTP email.
      const result = await withTimeout(
        signIn('password', {
          email: step.email,
          password,
          flow: 'signIn',
        }),
        AUTH_REQUEST_TIMEOUT_MS,
      );
      if (result.signingIn) {
        return;
      }
      setCode('');
      setInfo(
        'Listo: enviamos un código nuevo. Revisa también spam y usa el código del correo más reciente; puedes reenviarlo otra vez si hace falta.',
      );
    } catch (caughtError) {
      reportError('authentication');
      setError(getFriendlyError(caughtError));
    } finally {
      setResending(false);
    }
  };

  const submitApple = async () => {
    if (appleInFlight.current) return;
    appleInFlight.current = true;
    setAppleSubmitting(true);
    setError(null);
    setInfo(null);
    trackEvent('social_auth', { provider: 'apple', outcome: 'started' });

    try {
      const result = await startOAuthSignIn('apple', signIn);
      if (result === 'cancelled') {
        trackEvent('social_auth', { provider: 'apple', outcome: 'cancelled' });
        setInfo('Cancelaste el acceso con Apple. Puedes intentarlo de nuevo cuando quieras.');
        return;
      }
      trackEvent('social_auth', { provider: 'apple', outcome: 'succeeded' });
    } catch {
      reportError('authentication');
      trackEvent('social_auth', { provider: 'apple', outcome: 'failed' });
      setError('No pudimos completar el acceso con Apple. Inténtalo de nuevo.');
    } finally {
      appleInFlight.current = false;
      setAppleSubmitting(false);
    }
  };

  if (typeof step !== 'string') {
    const verificationEmail = step.email;
    return (
      <GlassCard style={styles.formCard}>
        <AppText variant="h3">Revisa tu correo</AppText>
        <AppText tone="muted">
          Orbit ya creó tu cuenta. Escribe el código de 8 dígitos que enviamos a {verificationEmail}
          .
        </AppText>
        <AppText tone="subtle" variant="caption">
          Cada código dura 30 minutos. Al reenviar, el código anterior deja de funcionar.
        </AppText>
        <AppText tone="subtle" variant="caption">
          Esto no es una pantalla de carga: el anillo en Orbit es parte de su diseño. Necesitas el
          código del correo para continuar.
        </AppText>
        <View style={styles.field}>
          <AppText variant="caption">Código</AppText>
          <TextInput
            accessibilityLabel="Código de verificación"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="number-pad"
            maxLength={CODE_MAX_LENGTH}
            onChangeText={setCode}
            placeholder="12345678"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
            value={code}
          />
        </View>
        {error ? (
          <View accessibilityLiveRegion="polite" style={styles.errorBox}>
            <AppText tone="coral" variant="caption">
              {error}
            </AppText>
          </View>
        ) : null}
        {info ? (
          <View accessibilityLiveRegion="polite" style={styles.infoBox}>
            <AppText tone="muted" variant="caption">
              {info}
            </AppText>
          </View>
        ) : null}
        <AppButton
          fullWidth
          label="Confirmar correo"
          loading={submitting}
          onPress={() => void submitVerification()}
          variant="navy"
        />
        <AppButton
          fullWidth
          label="Reenviar código"
          loading={resending}
          onPress={() => void resendVerificationCode()}
          variant="ghost"
        />
        <AppButton label="Volver" onPress={() => selectMode('signUp')} variant="ghost" />
      </GlassCard>
    );
  }

  return (
    <GlassCard style={styles.formCard}>
      <View accessibilityRole="tablist" style={styles.segmentedControl}>
        {(['signIn', 'signUp'] as const).map((option) => {
          const active = option === mode;
          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              key={option}
              onPress={() => selectMode(option)}
              style={[styles.segment, active && styles.segmentActive]}
            >
              <AppText align="center" tone={active ? 'inverse' : 'muted'} variant="bodyStrong">
                {option === 'signIn' ? 'Ingresar' : 'Crear cuenta'}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {appleAvailable ? (
        <View style={styles.socialAuthSection}>
          <AppleAuthentication.AppleAuthenticationButton
            accessibilityLabel="Continuar con Apple"
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            cornerRadius={radius.md}
            onPress={() => void submitApple()}
            pointerEvents={appleSubmitting ? 'none' : 'auto'}
            style={[styles.appleButton, appleSubmitting && styles.appleButtonDisabled]}
          />
          <AppText align="center" tone="subtle" variant="caption">
            o continúa con correo
          </AppText>
        </View>
      ) : null}

      {mode === 'signUp' ? (
        <View style={styles.field}>
          <AppText variant="caption">Tu nombre</AppText>
          <TextInput
            accessibilityLabel="Tu nombre"
            autoCapitalize="words"
            autoComplete="name"
            maxLength={NAME_MAX_LENGTH}
            onChangeText={setName}
            placeholder="¿Cómo te llamamos?"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
            textContentType="name"
            value={name}
          />
        </View>
      ) : null}

      <View style={styles.field}>
        <AppText variant="caption">Correo</AppText>
        <TextInput
          accessibilityLabel="Correo"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          inputMode="email"
          maxLength={EMAIL_MAX_LENGTH}
          onChangeText={setEmail}
          placeholder="tu@correo.com"
          placeholderTextColor={colors.textSubtle}
          style={styles.input}
          textContentType="emailAddress"
          value={email}
        />
      </View>

      <View style={styles.field}>
        <AppText variant="caption">Contraseña</AppText>
        <View style={styles.passwordField}>
          <TextInput
            accessibilityLabel="Contraseña"
            autoCapitalize="none"
            autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
            maxLength={PASSWORD_MAX_LENGTH}
            onChangeText={setPassword}
            onSubmitEditing={() => void submitCredentials()}
            returnKeyType="go"
            placeholder={mode === 'signUp' ? '10+ caracteres, letras y números' : 'Tu contraseña'}
            placeholderTextColor={colors.textSubtle}
            secureTextEntry={!showPassword}
            style={styles.passwordInput}
            textContentType={mode === 'signUp' ? 'newPassword' : 'password'}
            value={password}
          />
          <Pressable
            accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            accessibilityRole="button"
            onPress={() => setShowPassword((visible) => !visible)}
            style={styles.showButton}
          >
            <AppText tone="sky" variant="caption">
              {showPassword ? 'Ocultar' : 'Mostrar'}
            </AppText>
          </Pressable>
        </View>
      </View>

      {mode === 'signIn' ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(ROUTES.auth.forgotPassword)}
        >
          <AppText align="right" tone="sky" variant="caption">
            ¿Olvidaste tu contraseña?
          </AppText>
        </Pressable>
      ) : null}

      {error ? (
        <View accessibilityLiveRegion="polite" style={styles.errorBox}>
          <AppText tone="coral" variant="caption">
            {error}
          </AppText>
        </View>
      ) : null}
      {info ? (
        <View accessibilityLiveRegion="polite" style={styles.infoBox}>
          <AppText tone="muted" variant="caption">
            {info}
          </AppText>
        </View>
      ) : null}

      <AppButton
        fullWidth
        label={mode === 'signIn' ? 'Entrar a mi espacio' : 'Crear mi cuenta gratis'}
        loading={submitting}
        onPress={() => void submitCredentials()}
        variant="navy"
      />

      <AppText align="center" tone="subtle" variant="caption">
        Al continuar aceptas la Política de privacidad y los Términos de uso de Evo AI.
      </AppText>
      <View style={styles.legalRow}>
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
        >
          <AppText tone="sky" variant="caption">
            Política de privacidad
          </AppText>
        </Pressable>
        <AppText tone="subtle" variant="caption">
          ·
        </AppText>
        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(TERMS_OF_USE_URL)}>
          <AppText tone="sky" variant="caption">
            Términos de uso
          </AppText>
        </Pressable>
      </View>
    </GlassCard>
  );
}

export default function SignInScreen() {
  const router = useRouter();

  return (
    <AppScreen contentContainerStyle={styles.screen} keyboardAvoiding scroll tone="sky">
      <Pressable accessibilityRole="button" onPress={() => router.replace(ROUTES.auth.welcome)}>
        <AppText tone="muted">← Volver</AppText>
      </Pressable>

      <View style={styles.heading}>
        <OrbitPetImage mood="idle" size={76} style={styles.miniPet} />
        <AppText align="center" variant="display">
          Tu evolución te espera
        </AppText>
        <AppText align="center" tone="muted">
          Entra o crea tu cuenta. Orbit guardará cada pequeño avance.
        </AppText>
      </View>

      {isConvexConfigured ? (
        <ConfiguredAuthForm />
      ) : (
        <GlassCard tone="sky" style={styles.formCard}>
          <AppText variant="h2">Backend local pendiente</AppText>
          <AppText tone="muted">
            Ejecuta `npm run convex:dev` y reinicia Expo para activar el acceso.
          </AppText>
        </GlassCard>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: spacing.xl,
    paddingTop: spacing.sm,
  },
  heading: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  miniPet: {
    borderRadius: 38,
    backgroundColor: colors.lavenderSoft,
    borderWidth: 2,
    borderColor: colors.mint,
  },
  formCard: {
    gap: spacing.md,
  },
  segmentedControl: {
    flexDirection: 'row',
    padding: spacing.xxs,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
  },
  segment: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  segmentActive: {
    backgroundColor: colors.navy,
  },
  socialAuthSection: {
    gap: spacing.sm,
  },
  appleButton: {
    width: '100%',
    height: 52,
  },
  appleButtonDisabled: {
    opacity: 0.55,
  },
  field: {
    gap: spacing.xs,
  },
  input: {
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: fontFamily.body,
    fontSize: 16,
  },
  passwordField: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  passwordInput: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontFamily: fontFamily.body,
    fontSize: 16,
  },
  showButton: {
    padding: spacing.sm,
  },
  errorBox: {
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.coralSoft,
  },
  infoBox: {
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.skySoft,
  },
  legalRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
