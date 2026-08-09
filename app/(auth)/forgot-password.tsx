import { useState } from 'react';
import { useAuthActions } from '@convex-dev/auth/react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { isConvexConfigured } from '@/components/providers';
import { OrbitPetImage } from '@/components/pet';
import { AppButton, AppScreen, AppText, GlassCard } from '@/components/ui';
import { ROUTES } from '@/lib/constants/routes';
import { reportError, trackEvent } from '@/lib/observability';
import { colors, fontFamily, radius, spacing } from '@/lib/theme';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_MAX_LENGTH = 254;
const PASSWORD_MAX_LENGTH = 128;
const CODE_MAX_LENGTH = 8;

const RESET_REQUEST_ACK =
  'Si existe una cuenta con ese correo, enviamos un código. Revisa tu bandeja e intenta en unos minutos si no llega.';

type Step = 'request' | 'verify';

function getFriendlyError(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('Invalid') || message.includes('expired') || message.includes('code')) {
    return 'El código no es válido o ya expiró. Solicita uno nuevo.';
  }
  if (message.includes('10 y 128') || message.includes('letras')) {
    return message;
  }
  return 'No pudimos completar la solicitud. Inténtalo de nuevo en un momento.';
}

function ForgotPasswordForm() {
  const { signIn } = useAuthActions();
  const router = useRouter();
  const [step, setStep] = useState<Step>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const requestReset = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    setError(null);
    setInfo(null);

    if (!emailPattern.test(normalizedEmail) || normalizedEmail.length > EMAIL_MAX_LENGTH) {
      setError('Ingresa un correo electrónico válido.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn('password', {
        email: normalizedEmail,
        flow: 'reset',
      });
      trackEvent('password_reset_requested', {});
      setEmail(normalizedEmail);
      setStep('verify');
      setInfo(RESET_REQUEST_ACK);
    } catch {
      // Anti-enumeration: same acknowledgement whether the account exists or not.
      reportError('authentication');
      trackEvent('password_reset_requested', {});
      setEmail(normalizedEmail);
      setStep('verify');
      setInfo(RESET_REQUEST_ACK);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmReset = async () => {
    setError(null);
    setInfo(null);

    if (code.trim().length < 6) {
      setError('Ingresa el código que recibiste por correo.');
      return;
    }
    if (newPassword.length < 10 || newPassword.length > PASSWORD_MAX_LENGTH) {
      setError('La contraseña debe tener entre 10 y 128 caracteres.');
      return;
    }
    if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError('Combina letras y al menos un número en tu contraseña.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn('password', {
        email,
        code: code.trim(),
        newPassword,
        flow: 'reset-verification',
      });
      router.replace(ROUTES.tabs.home);
    } catch (caught) {
      reportError('authentication');
      setError(getFriendlyError(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlassCard style={styles.formCard}>
      {step === 'request' ? (
        <>
          <View style={styles.field}>
            <AppText variant="caption">Correo de tu cuenta</AppText>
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
          <AppButton
            fullWidth
            label="Enviar código"
            loading={submitting}
            onPress={() => void requestReset()}
            variant="navy"
          />
        </>
      ) : (
        <>
          {info ? (
            <View accessibilityLiveRegion="polite" style={styles.infoBox}>
              <AppText tone="muted" variant="caption">
                {info}
              </AppText>
            </View>
          ) : null}
          <View style={styles.field}>
            <AppText variant="caption">Código</AppText>
            <TextInput
              accessibilityLabel="Código de restablecimiento"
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
          <View style={styles.field}>
            <AppText variant="caption">Nueva contraseña</AppText>
            <View style={styles.passwordField}>
              <TextInput
                accessibilityLabel="Nueva contraseña"
                autoCapitalize="none"
                autoComplete="new-password"
                maxLength={PASSWORD_MAX_LENGTH}
                onChangeText={setNewPassword}
                placeholder="10+ caracteres, letras y números"
                placeholderTextColor={colors.textSubtle}
                secureTextEntry={!showPassword}
                style={styles.passwordInput}
                textContentType="newPassword"
                value={newPassword}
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
          <AppButton
            fullWidth
            label="Guardar nueva contraseña"
            loading={submitting}
            onPress={() => void confirmReset()}
            variant="navy"
          />
          <AppButton
            label="Usar otro correo"
            onPress={() => {
              setStep('request');
              setCode('');
              setNewPassword('');
              setError(null);
              setInfo(null);
            }}
            variant="ghost"
          />
        </>
      )}

      {error ? (
        <View accessibilityLiveRegion="polite" style={styles.errorBox}>
          <AppText tone="coral" variant="caption">
            {error}
          </AppText>
        </View>
      ) : null}
    </GlassCard>
  );
}

export default function ForgotPasswordScreen() {
  const router = useRouter();

  return (
    <AppScreen contentContainerStyle={styles.screen} keyboardAvoiding scroll tone="sky">
      <Pressable accessibilityRole="button" onPress={() => router.replace(ROUTES.auth.signIn)}>
        <AppText tone="muted">← Volver al acceso</AppText>
      </Pressable>

      <View style={styles.heading}>
        <OrbitPetImage mood="greeting" size={72} style={styles.miniPet} />
        <AppText align="center" variant="display">
          Recupera tu acceso
        </AppText>
        <AppText align="center" tone="muted">
          Te enviaremos un código de un solo uso. No revelamos si el correo está registrado.
        </AppText>
      </View>

      {isConvexConfigured ? (
        <ForgotPasswordForm />
      ) : (
        <GlassCard tone="sky" style={styles.formCard}>
          <AppText variant="h2">Backend local pendiente</AppText>
          <AppText tone="muted">
            Ejecuta `npm run convex:dev` y reinicia Expo para activar la recuperación.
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
    borderRadius: 36,
    backgroundColor: colors.lavenderSoft,
    borderWidth: 2,
    borderColor: colors.mint,
  },
  formCard: {
    gap: spacing.md,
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
});
