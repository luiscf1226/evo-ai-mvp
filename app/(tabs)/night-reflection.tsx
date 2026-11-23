import { useState } from 'react';
import { useAction, useMutation, useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import { AppButton, AppScreen, AppText, GlassCard } from '@/components/ui';
import { VoiceInputButton } from '@/components/voice';
import { OrbitPetImage } from '@/components/pet';
import { api } from '@/convex/_generated/api';
import type { Id } from '@/convex/_generated/dataModel';
import { isBillingEnabled } from '@/lib/billing';
import { paywallHref } from '@/lib/constants/routes';
import { reportError, trackEvent } from '@/lib/observability';
import { colors, fontFamily, radius, spacing } from '@/lib/theme';

/** Mirrors the `normalizeText` cap in `convex/reflections.ts`. */
const REFLECTION_MAX_LENGTH = 2_000;

type ReflectionMission = {
  missionId: string;
  title: string;
  reason: string;
  estimatedMinutes: number;
};

type ReflectionSuggestion = {
  message: string;
  daySummary: string;
  tomorrowRecommendation: string;
  completedMissions: ReflectionMission[];
  missionsToMove: ReflectionMission[];
  missionsToSimplify: ReflectionMission[];
};

type ReflectionSuccess = {
  checkInId: Id<'checkIns'>;
  suggestion: ReflectionSuggestion;
};

type SelectionKey = 'completed' | 'move' | 'simplify';

function reflectionRequestId() {
  return `reflection-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function SelectableMission({
  checked,
  item,
  label,
  onPress,
}: {
  checked: boolean;
  item: ReflectionMission;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={`${label}: ${item.title}`}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onPress}
      style={[styles.missionCard, checked && styles.missionCardSelected]}
    >
      <View style={[styles.checkbox, checked && styles.checkboxSelected]}>
        <AppText tone={checked ? 'inverse' : 'muted'} variant="caption">
          {checked ? '✓' : ''}
        </AppText>
      </View>
      <View style={styles.missionCopy}>
        <AppText tone="lavender" variant="overline">
          {label}
        </AppText>
        <AppText variant="bodyStrong">{item.title}</AppText>
        <AppText tone="muted" variant="caption">
          {item.reason}
        </AppText>
      </View>
      <AppText tone="muted" variant="caption">
        {item.estimatedMinutes} min
      </AppText>
    </Pressable>
  );
}

function NightReflectionContent() {
  const router = useRouter();
  const runReflection = useAction(api.reflections.nightReflection);
  const applySuggestions = useMutation(api.reflections.applyReflectionSuggestions);
  const usage = useQuery(api.usageLimits.getUsageSummary, {});
  const [reflection, setReflection] = useState('');
  const [working, setWorking] = useState(false);
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState<ReflectionSuccess | null>(null);
  const [selection, setSelection] = useState<Record<SelectionKey, Set<number>>>(() => ({
    completed: new Set(),
    move: new Set(),
    simplify: new Set(),
  }));
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);
  const [reward, setReward] = useState<{
    xpAwarded: number;
    coinsAwarded: number;
    currentStreak: number;
    completed: number;
    moved: number;
    simplified: number;
  } | null>(null);

  const remaining = usage
    ? Math.min(usage.credits.remaining, usage.actions.nightReflections.remaining)
    : undefined;
  const limitReached = remaining === 0;

  const submit = async () => {
    if (reflection.trim().length < 10 || working || limitReached) return;
    setWorking(true);
    setError(null);
    try {
      const response = await runReflection({
        reflection: reflection.trim(),
        requestId: reflectionRequestId(),
      });
      if (!response.ok) {
        setError(response.error);
        return;
      }
      setResult(response);
      setSelection({
        completed: new Set(response.suggestion.completedMissions.map((_, index) => index)),
        move: new Set(response.suggestion.missionsToMove.map((_, index) => index)),
        simplify: new Set(response.suggestion.missionsToSimplify.map((_, index) => index)),
      });
    } catch {
      reportError('night_reflection');
      setError({ message: 'Evo perdió la señal. Inténtalo de nuevo.', retryable: true });
    } finally {
      setWorking(false);
    }
  };

  const toggle = (key: SelectionKey, index: number) => {
    setSelection((current) => {
      const nextSet = new Set(current[key]);
      if (nextSet.has(index)) nextSet.delete(index);
      else nextSet.add(index);
      return { ...current, [key]: nextSet };
    });
  };

  const finalize = async (acceptDetected: boolean) => {
    if (!result || applying) return;
    setApplying(true);
    setError(null);
    try {
      const applied = await applySuggestions({
        checkInId: result.checkInId,
        completedIndexes: acceptDetected ? [...selection.completed] : [],
        moveIndexes: acceptDetected ? [...selection.move] : [],
        simplifyIndexes: acceptDetected ? [...selection.simplify] : [],
      });
      trackEvent('night_reflection_completed', {
        completed_count: applied.completed,
        moved_count: applied.moved,
        simplified_count: applied.simplified,
      });
      if (applied.xpAwarded > 0) {
        trackEvent('xp_earned', { amount: applied.xpAwarded, source: 'night_reflection' });
      }
      if (applied.coinsAwarded > 0) {
        trackEvent('coins_earned', { amount: applied.coinsAwarded, source: 'night_reflection' });
      }
      setReward(applied);
    } catch {
      reportError('night_reflection');
      setError({
        message: 'No pudimos guardar tu decisión. Ningún cambio pendiente fue aplicado.',
        retryable: true,
      });
    } finally {
      setApplying(false);
    }
  };

  const suggestionCount = result
    ? result.suggestion.completedMissions.length +
      result.suggestion.missionsToMove.length +
      result.suggestion.missionsToSimplify.length
    : 0;

  return (
    <AppScreen contentContainerStyle={styles.screen} keyboardAvoiding scroll tone="lavender">
      <View style={styles.header}>
        <AppButton label="Volver" onPress={() => router.back()} size="compact" variant="ghost" />
        <View style={styles.headerCopy}>
          <AppText tone="lavender" variant="overline">
            CERRAR EL DÍA
          </AppText>
          <AppText variant="h1">Reflexión con Evo</AppText>
        </View>
      </View>

      <GlassCard style={styles.petCard} tone="lavender">
        <View style={styles.petMark}>
          <OrbitPetImage mood="sleepy" size={48} />
        </View>
        <View style={styles.petCopy}>
          <AppText variant="bodyStrong">Cuéntame qué avanzó y qué se hizo pesado.</AppText>
          <AppText tone="muted" variant="caption">
            Tu texto es privado. Evo sugiere; tú confirmas cada cambio.
          </AppText>
        </View>
      </GlassCard>

      {reward ? (
        <GlassCard style={styles.rewardCard} tone="navy">
          <AppText align="center" tone="inverse" variant="h2">
            +{reward.xpAwarded} XP · +{reward.coinsAwarded} coins
          </AppText>
          <AppText align="center" tone="inverse">
            Racha: {reward.currentStreak} día{reward.currentStreak === 1 ? '' : 's'}
          </AppText>
          <AppText align="center" tone="subtle" variant="caption">
            {reward.completed} completada{reward.completed === 1 ? '' : 's'} · {reward.moved} movida
            {reward.moved === 1 ? '' : 's'} · {reward.simplified} simplificada
            {reward.simplified === 1 ? '' : 's'}
          </AppText>
          <AppButton label="Volver a Home" onPress={() => router.back()} variant="primary" />
        </GlassCard>
      ) : result ? (
        <View style={styles.results}>
          <GlassCard style={styles.summaryCard} tone="sky">
            <AppText variant="h3">{result.suggestion.message}</AppText>
            <AppText>{result.suggestion.daySummary}</AppText>
            <View style={styles.tomorrowBox}>
              <AppText tone="lavender" variant="overline">
                PARA MAÑANA
              </AppText>
              <AppText variant="bodyStrong">{result.suggestion.tomorrowRecommendation}</AppText>
            </View>
          </GlassCard>

          {suggestionCount === 0 ? (
            <GlassCard style={styles.emptyState}>
              <AppText variant="h3">Sin cambios detectados</AppText>
              <AppText tone="muted">
                Evo no marcará ni moverá misiones sin evidencia clara en tu reflexión.
              </AppText>
            </GlassCard>
          ) : null}

          {result.suggestion.completedMissions.map((item, index) => (
            <SelectableMission
              checked={selection.completed.has(index)}
              item={item}
              key={`completed-${item.missionId}`}
              label="Marcar completada"
              onPress={() => toggle('completed', index)}
            />
          ))}
          {result.suggestion.missionsToMove.map((item, index) => (
            <SelectableMission
              checked={selection.move.has(index)}
              item={item}
              key={`move-${item.missionId}`}
              label="Mover a mañana"
              onPress={() => toggle('move', index)}
            />
          ))}
          {result.suggestion.missionsToSimplify.map((item, index) => (
            <SelectableMission
              checked={selection.simplify.has(index)}
              item={item}
              key={`simplify-${item.missionId}`}
              label="Simplificar"
              onPress={() => toggle('simplify', index)}
            />
          ))}

          <AppButton
            fullWidth
            label={suggestionCount === 0 ? 'Cerrar reflexión' : 'Confirmar seleccionadas'}
            loading={applying}
            onPress={() => void finalize(true)}
            variant="navy"
          />
          {suggestionCount > 0 ? (
            <AppButton
              disabled={applying}
              fullWidth
              label="No cambiar misiones"
              onPress={() => void finalize(false)}
              variant="ghost"
            />
          ) : null}
        </View>
      ) : limitReached ? (
        <GlassCard style={styles.limitCard} tone="lavender">
          <AppText variant="h3">La reflexión con IA está en pausa</AppText>
          <AppText tone="muted">
            Alcanzaste el límite de reflexiones con IA por ahora. Puedes cerrar el día sin enviar
            texto a IA.
          </AppText>
          <View style={styles.privatePrompt}>
            <AppText variant="bodyStrong">Pausa sin IA</AppText>
            <AppText tone="muted" variant="caption">
              Nombra una victoria pequeña y el primer paso de mañana solo para ti.
            </AppText>
          </View>
          <AppButton label="Volver a Home" onPress={() => router.back()} variant="navy" />
          {isBillingEnabled() ? (
            <AppButton
              label="Ver planes"
              onPress={() => router.push(paywallHref('checkin-limit'))}
              variant="secondary"
            />
          ) : null}
        </GlassCard>
      ) : (
        <View style={styles.form}>
          <GlassCard style={styles.inputCard}>
            <View style={styles.inputHeading}>
              <AppText variant="h3">¿Cómo te fue hoy?</AppText>
              <VoiceInputButton
                accessibilityLabel="Usar voz para la reflexión"
                disabled={working || limitReached}
                maxLength={REFLECTION_MAX_LENGTH}
                onChangeText={setReflection}
                value={reflection}
              />
            </View>
            <AppText tone="muted" variant="caption">
              Incluye qué completaste, qué quedó pendiente y qué se sintió difícil.
            </AppText>
            <TextInput
              accessibilityLabel="Reflexión del día"
              maxLength={REFLECTION_MAX_LENGTH}
              multiline
              onChangeText={setReflection}
              placeholder="Hoy avancé en… Quedó pendiente… Se me hizo difícil…"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
              value={reflection}
            />
            <AppText align="right" tone="subtle" variant="caption">
              {reflection.length}/{REFLECTION_MAX_LENGTH}
            </AppText>
          </GlassCard>
          <AppButton
            disabled={reflection.trim().length < 10}
            fullWidth
            label="Revisar mi día con Evo"
            loading={working}
            onPress={() => void submit()}
            variant="navy"
          />
        </View>
      )}

      {error ? (
        <View accessibilityLiveRegion="assertive" style={styles.errorBanner}>
          <AppText align="center" tone="coral">
            {error.message}
          </AppText>
          {error.retryable && !reward ? (
            <AppButton
              label="Intentar de nuevo"
              onPress={() => (result ? void finalize(true) : void submit())}
              size="compact"
              variant="secondary"
            />
          ) : null}
        </View>
      ) : null}

      <AppText align="center" tone={limitReached ? 'coral' : 'muted'} variant="caption">
        {remaining === undefined
          ? 'Consultando reflexiones disponibles…'
          : `${remaining} reflexión${remaining === 1 ? '' : 'es'} con IA disponible${remaining === 1 ? '' : 's'}`}
      </AppText>
    </AppScreen>
  );
}

export default function NightReflectionScreen() {
  return (
    <ScreenErrorBoundary
      message="No pudimos cargar tu reflexión. Revisa tu conexión e inténtalo otra vez."
      reportOperation="night_reflection"
      title="Evo perdió la señal"
      tone="lavender"
    >
      {(retryKey) => <NightReflectionContent key={retryKey} />}
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerCopy: { flex: 1 },
  petCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  petMark: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
    backgroundColor: colors.lavenderSoft,
  },
  petCopy: { flex: 1, gap: spacing.xxs },
  form: { gap: spacing.md },
  inputCard: { gap: spacing.sm },
  inputHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  input: {
    minHeight: 180,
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
  results: { gap: spacing.sm },
  summaryCard: { gap: spacing.sm },
  tomorrowBox: {
    gap: spacing.xxs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  emptyState: { gap: spacing.xs },
  missionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  missionCardSelected: { borderColor: colors.lavender, backgroundColor: colors.lavenderSoft },
  checkbox: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.round,
  },
  checkboxSelected: { borderColor: colors.lavender, backgroundColor: colors.lavender },
  missionCopy: { flex: 1, gap: spacing.xxs },
  rewardCard: { gap: spacing.sm },
  limitCard: { gap: spacing.sm },
  privatePrompt: {
    gap: spacing.xxs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  errorBanner: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.coralSoft,
  },
});
