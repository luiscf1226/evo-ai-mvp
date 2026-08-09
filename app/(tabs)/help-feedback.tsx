import { useRef, useState } from 'react';
import { useMutation } from 'convex/react';
import * as Application from 'expo-application';
import { useRouter } from 'expo-router';
import { Linking, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import { AppButton, AppScreen, AppText, GlassCard, OptionCard } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/lib/constants/support';
import { env } from '@/lib/env';
import { reportError, trackEvent } from '@/lib/observability';
import { colors, fontFamily, radius, spacing } from '@/lib/theme';

type FeedbackCategory = 'bug' | 'idea' | 'confusing' | 'other';

const MESSAGE_MAX_LENGTH = 500;

const categories: {
  value: FeedbackCategory;
  title: string;
  description: string;
}[] = [
  { value: 'bug', title: 'Error', description: 'Algo no funciona como debería.' },
  { value: 'idea', title: 'Idea', description: 'Una mejora que te gustaría ver.' },
  { value: 'confusing', title: 'Confuso', description: 'Un paso o pantalla poco claro.' },
  { value: 'other', title: 'Otro', description: 'Cualquier otro comentario.' },
];

function resolvePlatform(): 'ios' | 'android' | 'web' | 'unknown' {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') return 'android';
  if (Platform.OS === 'web') return 'web';
  return 'unknown';
}

function createClientRequestId() {
  return `fb-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function friendlyFeedbackError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('FEEDBACK_RATE_LIMITED')) {
    return 'Ya enviaste varios reportes. Espera un rato e inténtalo de nuevo.';
  }
  if (message.includes('FEEDBACK_MESSAGE_TOO_LONG')) {
    return `El mensaje puede tener hasta ${MESSAGE_MAX_LENGTH} caracteres.`;
  }
  return 'No pudimos enviar tu reporte. Revisa tu conexión e inténtalo de nuevo.';
}

function HelpFeedbackContent() {
  const router = useRouter();
  const submitFeedback = useMutation(api.feedback.submitFeedback);
  const [category, setCategory] = useState<FeedbackCategory>('bug');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRequestId = useRef<string | null>(null);

  const submit = async () => {
    if (submitting || submitted) return;
    setError(null);
    setSubmitting(true);
    const clientRequestId = inFlightRequestId.current ?? createClientRequestId();
    inFlightRequestId.current = clientRequestId;
    try {
      await submitFeedback({
        category,
        message: message.trim() || undefined,
        appVersion: Application.nativeApplicationVersion ?? '0.0.0',
        platform: resolvePlatform(),
        appEnv: env.appEnv,
        clientRequestId,
      });
      trackEvent('feedback_submitted', { category });
      setSubmitted(true);
      inFlightRequestId.current = null;
    } catch (caught) {
      reportError('help_feedback_render');
      setError(friendlyFeedbackError(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppScreen contentContainerStyle={styles.screen} keyboardAvoiding scroll tone="lavender">
      <View style={styles.header}>
        <AppButton label="Volver" onPress={() => router.back()} size="compact" variant="ghost" />
        <View style={styles.headerCopy}>
          <AppText tone="lavender" variant="overline">
            AYUDA
          </AppText>
          <AppText variant="h1">Ayuda y comentarios</AppText>
          <AppText tone="muted">
            Cuéntanos un problema o idea. No adjuntamos tu diario, coach ni metas.
          </AppText>
        </View>
      </View>

      {submitted ? (
        <GlassCard style={styles.successCard} tone="mint">
          <AppText variant="h2">Gracias, lo recibimos</AppText>
          <AppText tone="muted">
            Tu reporte quedó registrado. Si es urgente o sobre privacidad, escríbenos a{' '}
            {SUPPORT_EMAIL}.
          </AppText>
          <AppButton
            label="Enviar otro comentario"
            onPress={() => {
              setSubmitted(false);
              setMessage('');
              setCategory('bug');
            }}
            variant="secondary"
          />
        </GlassCard>
      ) : (
        <>
          <View style={styles.section}>
            <AppText variant="h3">Tipo de reporte</AppText>
            <View style={styles.categoryList}>
              {categories.map((option) => (
                <OptionCard
                  description={option.description}
                  key={option.value}
                  onPress={() => {
                    setError(null);
                    setCategory(option.value);
                  }}
                  selected={category === option.value}
                  title={option.title}
                />
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <AppText variant="h3">Mensaje (opcional)</AppText>
            <TextInput
              accessibilityLabel="Mensaje de comentarios"
              editable={!submitting}
              maxLength={MESSAGE_MAX_LENGTH}
              multiline
              onChangeText={(value) => {
                setError(null);
                setMessage(value);
              }}
              placeholder="Describe el problema sin pegar contenido privado…"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
              value={message}
            />
            <AppText align="right" tone="subtle" variant="caption">
              {message.length}/{MESSAGE_MAX_LENGTH}
            </AppText>
          </View>

          {error ? (
            <View accessibilityLiveRegion="polite" style={styles.errorBox}>
              <AppText tone="coral" variant="caption">
                {error}
              </AppText>
            </View>
          ) : null}

          <AppButton
            fullWidth
            label="Enviar reporte"
            loading={submitting}
            onPress={() => void submit()}
            variant="navy"
          />
        </>
      )}

      <GlassCard style={styles.supportCard} tone="sky">
        <AppText variant="h3">Soporte urgente o de privacidad</AppText>
        <AppText tone="muted" variant="caption">
          Para cuenta, privacidad o algo urgente, escribe a {SUPPORT_EMAIL}.
        </AppText>
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(SUPPORT_MAILTO)}
          style={styles.supportLink}
        >
          <AppText tone="sky" variant="bodyStrong">
            Abrir correo de soporte
          </AppText>
        </Pressable>
      </GlassCard>
    </AppScreen>
  );
}

export default function HelpFeedbackScreen() {
  return (
    <ScreenErrorBoundary
      message="No pudimos cargar la ayuda. Revisa tu conexión e inténtalo otra vez."
      reportOperation="help_feedback_render"
      title="Evo perdió la señal"
      tone="lavender"
    >
      {(retryKey) => <HelpFeedbackContent key={retryKey} />}
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg },
  header: { gap: spacing.lg },
  headerCopy: { gap: spacing.xs },
  section: { gap: spacing.sm },
  categoryList: { gap: spacing.sm },
  input: {
    minHeight: 120,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: fontFamily.body,
    fontSize: 16,
    textAlignVertical: 'top',
  },
  errorBox: {
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.coralSoft,
  },
  successCard: { gap: spacing.md },
  supportCard: { gap: spacing.sm },
  supportLink: { paddingVertical: spacing.xs },
});
