import { memo, useEffect, useRef, useState } from 'react';
import { useAction, useMutation, useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import { AppButton, AppScreen, AppText, GlassCard, PromptChip } from '@/components/ui';
import { OrbitPetImage } from '@/components/pet';
import { api } from '@/convex/_generated/api';
import type { Doc, Id } from '@/convex/_generated/dataModel';
import { CRISIS_RESOURCE_URL } from '@/lib/constants/legal';
import { paywallHref } from '@/lib/constants/routes';
import { reportError } from '@/lib/observability';
import { resolveCoachOrbitMood } from '@/lib/pet/orbit-mood';
import { colors, fontFamily, radius, shadows, spacing } from '@/lib/theme';

const quickReplies = ['Ayúdame a empezar', 'Hazlo más pequeño', 'Necesito ánimo'] as const;

/** Mirrors the `normalizeContent` cap in `convex/conversations.ts`. */
const MESSAGE_MAX_LENGTH = 1_000;

function createCoachRequestId() {
  return `coach-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// Memoized so the composer TextInput's keystroke re-renders don't re-render every
// historical message bubble in a long-running conversation.
const CoachMessages = memo(function CoachMessages({
  messages,
}: {
  messages: Doc<'messages'>[];
}) {
  return (
    <>
      {messages.map((message) => (
        <View
          accessibilityLabel={`${message.role === 'assistant' ? 'Evo' : 'Tú'}: ${message.content}`}
          key={message._id}
          style={[
            styles.message,
            message.role === 'assistant' ? styles.assistantMessage : styles.userMessage,
          ]}
        >
          <AppText variant="caption" tone={message.role === 'assistant' ? 'sky' : 'inverse'}>
            {message.role === 'assistant' ? 'EVO' : 'TÚ'}
          </AppText>
          <AppText tone={message.role === 'assistant' ? 'default' : 'inverse'}>
            {message.content}
          </AppText>
        </View>
      ))}
    </>
  );
});

function CoachContent() {
  const router = useRouter();
  const createConversation = useMutation(api.conversations.createConversation);
  const sendCoachMessage = useAction(api.conversations.sendCoachMessage);
  const [conversationId, setConversationId] = useState<Id<'conversations'>>();
  const messages = useQuery(
    api.conversations.getConversationMessages,
    conversationId ? { conversationId } : 'skip',
  );
  const usage = useQuery(api.usageLimits.getUsageSummary, {});
  const started = useRef(false);
  const scrollRef = useRef<ScrollView>(null);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryable, setRetryable] = useState(false);
  const [offlineTip, setOfflineTip] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void createConversation({ type: 'coach' })
      .then((conversation) => setConversationId(conversation._id))
      .catch(() => setError('No pudimos abrir tu espacio con Evo. Inténtalo de nuevo.'));
  }, [createConversation]);

  // Keep the newest turn in view: a chat that stays pinned to the top hides the
  // reply the user just waited for.
  useEffect(() => {
    if (!messages?.length && !thinking) return;
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(timer);
  }, [messages?.length, thinking]);

  const remaining = usage
    ? Math.min(usage.credits.remaining, usage.actions.petMessages.remaining)
    : undefined;
  const limitReached = remaining === 0;
  const orbitMood = resolveCoachOrbitMood(thinking);

  const send = async () => {
    const content = input.trim();
    if (!conversationId || !content || thinking || limitReached) return;
    setThinking(true);
    setError(null);
    setRetryable(false);
    setOfflineTip(null);
    try {
      const result = await sendCoachMessage({
        conversationId,
        content,
        requestId: createCoachRequestId(),
      });
      if (!result.ok) {
        reportError('coach_render');
        setError(result.error.message);
        setRetryable(result.error.retryable);
        return;
      }
      setInput('');
    } catch {
      reportError('coach_render');
      setError('Evo no está disponible ahora. Inténtalo de nuevo en un momento.');
      setRetryable(true);
    } finally {
      setThinking(false);
    }
  };

  return (
    <AppScreen
      contentContainerStyle={styles.screen}
      keyboardAvoiding
      scroll
      scrollRef={scrollRef}
      tone="sky"
    >
      <View style={styles.header}>
        <AppButton label="Volver" onPress={() => router.back()} size="compact" variant="ghost" />
        <View style={styles.headerCopy}>
          <AppText tone="sky" variant="overline">
            TU COMPAÑERO
          </AppText>
          <AppText variant="h1">Hablar con Evo</AppText>
        </View>
        <View style={styles.petMark}>
          <OrbitPetImage mood={orbitMood} size={48} />
        </View>
      </View>

      <GlassCard style={styles.contextCard} tone="sky">
        <AppText variant="bodyStrong">Un espacio breve para destrabar tu siguiente paso.</AppText>
        <AppText tone="muted" variant="caption">
          Evo no es terapia ni un servicio de emergencia. Si estás en peligro, busca ayuda local
          inmediata o consulta recursos de tu país en la IASP.
        </AppText>
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(CRISIS_RESOURCE_URL)}
        >
          <AppText tone="sky" variant="caption">
            Abrir recursos de ayuda (IASP)
          </AppText>
        </Pressable>
      </GlassCard>

      <View accessibilityLabel="Mensajes con Evo" style={styles.messages}>
        {messages === undefined ? (
          <View style={styles.loadingMessages}>
            <ActivityIndicator color={colors.skyDeep} />
            <AppText tone="muted" variant="caption">
              Preparando la conversación…
            </AppText>
          </View>
        ) : messages.length === 0 ? (
          <View style={[styles.message, styles.assistantMessage]}>
            <AppText variant="caption" tone="sky">
              EVO
            </AppText>
            <AppText>Estoy aquí. Cuéntame qué se siente difícil hoy.</AppText>
          </View>
        ) : (
          <CoachMessages messages={messages} />
        )}

        {thinking ? (
          <View accessibilityLiveRegion="polite" style={[styles.message, styles.thinkingMessage]}>
            <ActivityIndicator color={colors.lavenderDeep} size="small" />
            <AppText tone="muted">Evo está pensando…</AppText>
          </View>
        ) : null}

        {offlineTip ? (
          <View accessibilityLiveRegion="polite" style={[styles.message, styles.assistantMessage]}>
            <AppText variant="caption" tone="sky">
              PASO SIN IA
            </AppText>
            <AppText>{offlineTip}</AppText>
          </View>
        ) : null}
      </View>

      {limitReached ? (
        <GlassCard style={styles.limitCard} tone="lavender">
          <AppText variant="h3">Evo necesita una pausa</AppText>
          <AppText tone="muted">
            Alcanzaste el límite de mensajes de tu plan. Tus misiones siguen disponibles y estas
            acciones no usan IA.
          </AppText>
          <View style={styles.limitActions}>
            <AppButton
              label="Volver a misiones"
              onPress={() => router.back()}
              size="compact"
              variant="secondary"
            />
            <AppButton
              label="Dame un paso sin IA"
              onPress={() =>
                setOfflineTip(
                  'Respira, elige la misión más corta y dedica solo dos minutos a empezar.',
                )
              }
              size="compact"
              variant="ghost"
            />
            <AppButton
              label="Ver planes"
              onPress={() => router.push(paywallHref('ai-limit'))}
              size="compact"
              variant="navy"
            />
          </View>
        </GlassCard>
      ) : (
        <View style={styles.composerSection}>
          <View style={styles.quickReplies}>
            {quickReplies.map((reply) => (
              <PromptChip key={reply} label={reply} onPress={() => setInput(reply)} />
            ))}
          </View>
          <TextInput
            accessibilityLabel="Mensaje para Evo"
            editable={!thinking && Boolean(conversationId)}
            maxLength={MESSAGE_MAX_LENGTH}
            multiline
            onChangeText={setInput}
            placeholder="Cuéntale a Evo qué necesitas…"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
            value={input}
          />
          <AppText align="right" tone="subtle" variant="caption">
            {input.length}/{MESSAGE_MAX_LENGTH}
          </AppText>
          <AppButton
            disabled={!input.trim() || !conversationId}
            fullWidth
            label="Enviar a Evo"
            loading={thinking}
            onPress={() => void send()}
            variant="navy"
          />
        </View>
      )}

      {error ? (
        <View accessibilityLiveRegion="assertive" style={styles.errorBanner}>
          <AppText align="center" tone="coral" variant="caption">
            {error}
          </AppText>
          {retryable ? (
            <AppButton
              label="Reintentar"
              onPress={() => void send()}
              size="compact"
              variant="secondary"
            />
          ) : null}
        </View>
      ) : null}

      <AppText align="center" tone={limitReached ? 'coral' : 'muted'} variant="caption">
        {remaining === undefined
          ? 'Consultando mensajes disponibles…'
          : `${remaining} mensaje${remaining === 1 ? '' : 's'} disponible${remaining === 1 ? '' : 's'}`}
      </AppText>
    </AppScreen>
  );
}

export default function CoachScreen() {
  return (
    <ScreenErrorBoundary
      message="No pudimos abrir tu conversación. Revisa tu conexión e inténtalo otra vez."
      reportOperation="coach_render"
      title="Evo perdió la señal"
      tone="sky"
    >
      {(retryKey) => <CoachContent key={retryKey} />}
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerCopy: { flex: 1 },
  petMark: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
    backgroundColor: colors.skySoft,
    ...shadows.card,
  },
  contextCard: { gap: spacing.xxs },
  messages: { gap: spacing.sm },
  loadingMessages: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xl,
  },
  message: {
    maxWidth: '88%',
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radius.xl,
  },
  assistantMessage: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  userMessage: {
    alignSelf: 'flex-end',
    backgroundColor: colors.navy,
  },
  thinkingMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.lavenderSoft,
  },
  composerSection: { gap: spacing.sm },
  quickReplies: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  input: {
    minHeight: 112,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: fontFamily.body,
    fontSize: 16,
    textAlignVertical: 'top',
  },
  limitCard: { gap: spacing.sm },
  limitActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  errorBanner: {
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.coralSoft,
  },
});
