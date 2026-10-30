import { useState } from 'react';
import { useAction, useMutation, useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import { AppButton, AppScreen, AppText, GlassCard, PromptChip } from '@/components/ui';
import { VoiceInputButton } from '@/components/voice';
import { OrbitPetImage } from '@/components/pet';
import { api } from '@/convex/_generated/api';
import type { Id } from '@/convex/_generated/dataModel';
import { isBillingEnabled } from '@/lib/billing';
import { paywallHref } from '@/lib/constants/routes';
import { reportError, trackEvent } from '@/lib/observability';
import { resolveMorningCheckInOrbitMood } from '@/lib/pet/orbit-mood';
import { colors, fontFamily, radius, spacing } from '@/lib/theme';

/** Mirror the server caps in `convex/checkIns.ts` so input never silently fails. */
const PRIORITY_MAX_LENGTH = 160;
const OBSTACLE_MAX_LENGTH = 240;

type Adjustment = {
  action: 'keep' | 'reduce' | 'reorder' | 'move' | 'add';
  missionId: string;
  title: string;
  reason: string;
  description: string;
  estimatedMinutes: number;
  order: number;
};

type Suggestion = {
  message: string;
  summary: string;
  adjustments: Adjustment[];
};

type MorningSuccess = {
  checkInId: Id<'checkIns'>;
  suggestion: Suggestion;
};

const moodOptions = [
  { value: 2, label: 'Bajo' },
  { value: 3, label: 'Neutral' },
  { value: 5, label: 'Bien' },
] as const;

const energyOptions = [
  { value: 1, label: 'Muy baja' },
  { value: 3, label: 'Media' },
  { value: 5, label: 'Alta' },
] as const;

const timeOptions = [10, 20, 45] as const;

const actionLabels: Record<Adjustment['action'], string> = {
  keep: 'Mantener',
  reduce: 'Hacer más pequeña',
  reorder: 'Cambiar prioridad',
  move: 'Mover a mañana',
  add: 'Agregar paso',
};

function morningRequestId() {
  return `morning-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function MorningCheckInContent() {
  const router = useRouter();
  const runCheckIn = useAction(api.checkIns.morningCheckIn);
  const applyAdjustments = useMutation(api.checkIns.applyMissionAdjustments);
  const usage = useQuery(api.usageLimits.getUsageSummary, {});
  const [mood, setMood] = useState(3);
  const [energy, setEnergy] = useState(3);
  const [availableMinutes, setAvailableMinutes] = useState(20);
  const [priority, setPriority] = useState('');
  const [obstacle, setObstacle] = useState('');
  const [working, setWorking] = useState(false);
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState<MorningSuccess | null>(null);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);
  const [reward, setReward] = useState<{ xpAwarded: number; applied: number } | null>(null);

  const remaining = usage
    ? Math.min(usage.credits.remaining, usage.actions.morningCheckIns.remaining)
    : undefined;
  const limitReached = remaining === 0;
  const orbitMood = resolveMorningCheckInOrbitMood({ reportedMood: mood });

  const submit = async () => {
    if (!priority.trim() || working || limitReached) return;
    setWorking(true);
    setError(null);
    try {
      const response = await runCheckIn({
        mood,
        energy,
        availableMinutes,
        priority: priority.trim(),
        obstacle: obstacle.trim(),
        requestId: morningRequestId(),
      });
      if (!response.ok) {
        setError(response.error);
        return;
      }
      setResult(response);
      setSelected(
        new Set(
          response.suggestion.adjustments
            .map((adjustment, index) => (adjustment.action === 'keep' ? -1 : index))
            .filter((index) => index >= 0),
        ),
      );
    } catch {
      reportError('morning_checkin');
      setError({ message: 'Evo perdió la señal. Inténtalo de nuevo.', retryable: true });
    } finally {
      setWorking(false);
    }
  };

  const finalize = async (acceptedAdjustmentIndexes: number[]) => {
    if (!result || applying) return;
    setApplying(true);
    setError(null);
    try {
      const applied = await applyAdjustments({
        checkInId: result.checkInId,
        acceptedAdjustmentIndexes,
      });
      trackEvent('morning_checkin_completed', {
        accepted_adjustment_count: applied.applied,
        available_minutes: availableMinutes,
        energy,
        mood,
      });
      if (applied.xpAwarded > 0) {
        trackEvent('xp_earned', { amount: applied.xpAwarded, source: 'morning_checkin' });
      }
      setReward({ xpAwarded: applied.xpAwarded, applied: applied.applied });
    } catch {
      reportError('morning_checkin');
      setError({
        message: 'No pudimos guardar tu decisión. Tus misiones siguen sin cambios.',
        retryable: true,
      });
    } finally {
      setApplying(false);
    }
  };

  const acceptedIndexes = () => [...selected].sort((left, right) => left - right);

  return (
    <AppScreen contentContainerStyle={styles.screen} keyboardAvoiding scroll tone="mint">
      <View style={styles.header}>
        <AppButton label="Volver" onPress={() => router.back()} size="compact" variant="ghost" />
        <View style={styles.headerCopy}>
          <AppText tone="mint" variant="overline">
            EMPEZAR EL DÍA
          </AppText>
          <AppText variant="h1">Check-in con Evo</AppText>
        </View>
      </View>

      <GlassCard style={styles.petCard} tone="mint">
        <View style={styles.petMark}>
          <OrbitPetImage mood={orbitMood} size={48} />
        </View>
        <View style={styles.petCopy}>
          <AppText variant="bodyStrong">Buenos días. Hagamos que hoy sí quepa en tu vida.</AppText>
          <AppText tone="muted" variant="caption">
            Son cinco señales rápidas; tú confirmas cualquier cambio.
          </AppText>
        </View>
      </GlassCard>

      {reward ? (
        <GlassCard style={styles.rewardCard} tone="mint">
          <AppText align="center" variant="h2">
            +{reward.xpAwarded} XP
          </AppText>
          <AppText align="center" tone="muted">
            Check-in listo · {reward.applied} ajuste{reward.applied === 1 ? '' : 's'} aplicado
            {reward.applied === 1 ? '' : 's'}
          </AppText>
          <AppButton label="Volver a Home" onPress={() => router.back()} variant="navy" />
        </GlassCard>
      ) : result ? (
        <View style={styles.suggestionSection}>
          <GlassCard style={styles.summaryCard} tone="sky">
            <AppText variant="h3">{result.suggestion.message}</AppText>
            <AppText tone="muted">{result.suggestion.summary}</AppText>
          </GlassCard>

          {result.suggestion.adjustments.length === 0 ? (
            <GlassCard style={styles.emptyAdjustments}>
              <AppText variant="h3">Tu plan ya se ve posible</AppText>
              <AppText tone="muted">Evo no propone cambios para hoy.</AppText>
            </GlassCard>
          ) : (
            result.suggestion.adjustments.map((adjustment, index) => {
              const checked = selected.has(index);
              return (
                <Pressable
                  accessibilityLabel={`${actionLabels[adjustment.action]}: ${adjustment.title}`}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  key={`${adjustment.action}-${adjustment.missionId}-${index}`}
                  onPress={() =>
                    setSelected((current) => {
                      const next = new Set(current);
                      if (next.has(index)) next.delete(index);
                      else next.add(index);
                      return next;
                    })
                  }
                  style={[styles.adjustmentCard, checked && styles.adjustmentSelected]}
                >
                  <View style={styles.adjustmentHeading}>
                    <View style={[styles.checkbox, checked && styles.checkboxSelected]}>
                      <AppText tone={checked ? 'inverse' : 'muted'} variant="caption">
                        {checked ? '✓' : ''}
                      </AppText>
                    </View>
                    <View style={styles.adjustmentCopy}>
                      <AppText tone="lavender" variant="overline">
                        {actionLabels[adjustment.action]}
                      </AppText>
                      <AppText variant="bodyStrong">{adjustment.title}</AppText>
                    </View>
                    {adjustment.estimatedMinutes > 0 ? (
                      <AppText tone="muted" variant="caption">
                        {adjustment.estimatedMinutes} min
                      </AppText>
                    ) : null}
                  </View>
                  <AppText tone="muted" variant="caption">
                    {adjustment.reason}
                  </AppText>
                </Pressable>
              );
            })
          )}

          <AppButton
            fullWidth
            label={
              result.suggestion.adjustments.length === 0
                ? 'Cerrar check-in'
                : 'Aplicar ajustes seleccionados'
            }
            loading={applying}
            onPress={() => void finalize(acceptedIndexes())}
            variant="navy"
          />
          {result.suggestion.adjustments.length > 0 ? (
            <AppButton
              disabled={applying}
              fullWidth
              label="Mantener mi plan"
              onPress={() => void finalize([])}
              variant="ghost"
            />
          ) : null}
        </View>
      ) : limitReached ? (
        <GlassCard style={styles.limitCard} tone="lavender">
          <AppText variant="h3">Tu check-in con IA está en pausa</AppText>
          <AppText tone="muted">
            Alcanzaste el límite de check-ins con IA por ahora. Puedes mantener el día simple sin
            usar IA.
          </AppText>
          <AppButton
            label="Conservar misiones de hoy"
            onPress={() => router.back()}
            variant="navy"
          />
          {isBillingEnabled() ? (
            <AppButton
              label="Ver planes"
              onPress={() => router.push(paywallHref('checkin-limit'))}
              variant="secondary"
            />
          ) : null}
          <AppText tone="muted" variant="caption">
            Acción rápida: elige la misión más corta y empieza por dos minutos.
          </AppText>
        </GlassCard>
      ) : (
        <View style={styles.form}>
          <GlassCard style={styles.questionCard}>
            <AppText variant="h3">¿Cómo amaneciste?</AppText>
            <View style={styles.chips}>
              {moodOptions.map((option) => (
                <PromptChip
                  key={option.value}
                  label={option.label}
                  onPress={() => setMood(option.value)}
                  selected={mood === option.value}
                />
              ))}
            </View>
          </GlassCard>

          <GlassCard style={styles.questionCard}>
            <AppText variant="h3">¿Cuánta energía tienes?</AppText>
            <View style={styles.chips}>
              {energyOptions.map((option) => (
                <PromptChip
                  key={option.value}
                  label={option.label}
                  onPress={() => setEnergy(option.value)}
                  selected={energy === option.value}
                />
              ))}
            </View>
          </GlassCard>

          <GlassCard style={styles.questionCard}>
            <AppText variant="h3">¿Cuánto tiempo cabe hoy?</AppText>
            <View style={styles.chips}>
              {timeOptions.map((minutes) => (
                <PromptChip
                  key={minutes}
                  label={`${minutes} min`}
                  onPress={() => setAvailableMinutes(minutes)}
                  selected={availableMinutes === minutes}
                />
              ))}
            </View>
          </GlassCard>

          <GlassCard style={styles.questionCard}>
            <View style={styles.questionHeading}>
              <AppText variant="h3">¿Qué es lo más importante?</AppText>
              <VoiceInputButton
                accessibilityLabel="Usar voz para la prioridad"
                disabled={working || limitReached}
                maxLength={PRIORITY_MAX_LENGTH}
                onChangeText={setPriority}
                value={priority}
              />
            </View>
            <TextInput
              accessibilityLabel="Prioridad de hoy"
              maxLength={PRIORITY_MAX_LENGTH}
              onChangeText={setPriority}
              placeholder="Ej. preparar la presentación"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
              value={priority}
            />
            <AppText variant="h3">¿Qué podría estorbar?</AppText>
            <TextInput
              accessibilityLabel="Obstáculo de hoy"
              maxLength={OBSTACLE_MAX_LENGTH}
              multiline
              onChangeText={setObstacle}
              placeholder="Opcional: cansancio, reuniones, distracciones…"
              placeholderTextColor={colors.textSubtle}
              style={[styles.input, styles.obstacleInput]}
              value={obstacle}
            />
          </GlassCard>

          <AppButton
            disabled={!priority.trim()}
            fullWidth
            label="Organizar mi día con Evo"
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
              onPress={() => (result ? void finalize(acceptedIndexes()) : void submit())}
              size="compact"
              variant="secondary"
            />
          ) : null}
        </View>
      ) : null}

      <AppText align="center" tone={limitReached ? 'coral' : 'muted'} variant="caption">
        {remaining === undefined
          ? 'Consultando check-ins disponibles…'
          : `${remaining} check-in${remaining === 1 ? '' : 's'} con IA disponible${remaining === 1 ? '' : 's'}`}
      </AppText>
    </AppScreen>
  );
}

export default function MorningCheckInScreen() {
  return (
    <ScreenErrorBoundary
      message="No pudimos cargar tu check-in. Revisa tu conexión e inténtalo otra vez."
      reportOperation="morning_checkin"
      title="Evo perdió la señal"
      tone="mint"
    >
      {(retryKey) => <MorningCheckInContent key={retryKey} />}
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
    backgroundColor: colors.mintSoft,
  },
  petCopy: { flex: 1, gap: spacing.xxs },
  form: { gap: spacing.md },
  questionCard: { gap: spacing.sm },
  questionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  input: {
    minHeight: 50,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: fontFamily.body,
    fontSize: 16,
  },
  obstacleInput: { minHeight: 84, paddingVertical: spacing.sm, textAlignVertical: 'top' },
  suggestionSection: { gap: spacing.sm },
  summaryCard: { gap: spacing.xs },
  emptyAdjustments: { gap: spacing.xs },
  adjustmentCard: {
    gap: spacing.xs,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  adjustmentSelected: { borderColor: colors.lavender, backgroundColor: colors.lavenderSoft },
  adjustmentHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  adjustmentCopy: { flex: 1 },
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
  limitCard: { gap: spacing.sm },
  rewardCard: { gap: spacing.sm },
  errorBanner: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.coralSoft,
  },
});
