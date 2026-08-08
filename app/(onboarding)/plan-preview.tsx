import { useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useAction, useMutation, useQuery } from 'convex/react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useOnboardingDraft } from '@/components/onboarding';
import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import { AppButton, AppScreen, AppText, GlassCard, LimitReachedModal } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { paywallHref, ROUTES } from '@/lib/constants/routes';
import { reportError, trackEvent } from '@/lib/observability';
import { colors, radius, shadows, spacing } from '@/lib/theme';

const homeHero = require('@/assets/mvp/evo-ai-home-hero.png');

const difficultyLabels = {
  easy: 'Fácil',
  medium: 'Media',
  hard: 'Retadora',
} as const;
const missionTones = [colors.mintSoft, colors.skySoft, colors.lavenderSoft] as const;

type ScreenError = { message: string; retryable: boolean } | null;

function GenerationLoading() {
  return (
    <AppScreen tone="lavender">
      <View style={styles.loadingScreen}>
        <View style={styles.loadingOrbit}>
          <Image contentFit="cover" source={homeHero} style={styles.loadingImage} />
        </View>
        <ActivityIndicator color={colors.navy} />
        <AppText align="center" variant="h1">
          Orbit está preparando tres pasos para ti
        </AppText>
        <AppText align="center" tone="muted">
          Buscando un inicio pequeño, claro y posible.
        </AppText>
      </View>
    </AppScreen>
  );
}

function PlanPreviewContent() {
  const router = useRouter();
  const { draftGoalId, setStep } = useOnboardingDraft();
  const preview = useQuery(api.planPreviewStore.getLatestPreview);
  const usage = useQuery(
    api.usageLimits.getUsageSummary,
    preview ? { goalId: preview.draftGoalId } : 'skip',
  );
  const generatePreview = useAction(api.planGenerator.generatePreview);
  const activatePlan = useMutation(api.planActivation.activatePlan);
  const discardReadyPreview = useMutation(api.planPreviewStore.discardReadyPreview);
  const attemptedGeneration = useRef(false);
  const trackedPreviewId = useRef<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const [screenError, setScreenError] = useState<ScreenError>(null);
  const [showLimitModal, setShowLimitModal] = useState(false);

  useEffect(() => {
    if (preview !== null || !draftGoalId || attemptedGeneration.current) return;
    attemptedGeneration.current = true;
    void generatePreview({
      requestId: `initial-${draftGoalId}`,
      regenerate: false,
    })
      .then((result) => {
        if (!result.ok) {
          setScreenError({ message: result.error.message, retryable: result.error.retryable });
        }
      })
      .catch(() => {
        reportError('plan_generation');
        setScreenError({
          message: 'No pudimos generar el plan. Revisa tu conexión e inténtalo de nuevo.',
          retryable: true,
        });
      });
  }, [draftGoalId, generatePreview, preview]);

  useEffect(() => {
    if (!preview || trackedPreviewId.current === preview.previewId) return;
    trackedPreviewId.current = preview.previewId;
    trackEvent('plan_generated', {
      generation_kind: preview.generationNumber > 1 ? 'regeneration' : 'initial',
      mission_count: preview.missions.length,
    });
  }, [preview]);

  const retryGeneration = async () => {
    if (!draftGoalId) return;
    setIsWorking(true);
    setScreenError(null);
    try {
      const result = await generatePreview({
        requestId: `initial-${draftGoalId}-${Date.now()}`,
        regenerate: false,
      });
      if (!result.ok) {
        setScreenError({ message: result.error.message, retryable: result.error.retryable });
      }
    } catch {
      reportError('plan_generation');
      setScreenError({
        message: 'No pudimos generar el plan. Revisa tu conexión e inténtalo de nuevo.',
        retryable: true,
      });
    } finally {
      setIsWorking(false);
    }
  };

  if (preview === undefined || (preview === null && !screenError)) return <GenerationLoading />;

  if (!preview) {
    return (
      <AppScreen tone="lavender">
        <View style={styles.errorScreen}>
          <GlassCard style={styles.errorCard} tone="lavender">
            <AppText variant="h1">Orbit necesita otro intento</AppText>
            <AppText tone="muted">{screenError?.message}</AppText>
            {screenError?.retryable ? (
              <AppButton
                fullWidth
                label="Intentar de nuevo"
                loading={isWorking}
                onPress={retryGeneration}
                variant="navy"
              />
            ) : null}
          </GlassCard>
        </View>
      </AppScreen>
    );
  }

  const regenerationRemaining = usage?.actions.planRegenerations.remaining;
  const canRegenerate = regenerationRemaining !== undefined && regenerationRemaining > 0;
  const totalXp = preview.missions.reduce((total, mission) => total + mission.xpReward, 0);
  const totalCoins = preview.missions.reduce((total, mission) => total + mission.coinReward, 0);

  const regenerate = async () => {
    if (!canRegenerate) {
      setShowLimitModal(true);
      return;
    }
    setIsWorking(true);
    setScreenError(null);
    try {
      const result = await generatePreview({
        requestId: `regenerate-${preview.previewId}-${Date.now()}`,
        regenerate: true,
      });
      if (!result.ok) {
        setScreenError({ message: result.error.message, retryable: result.error.retryable });
      }
    } catch {
      reportError('plan_generation');
      setScreenError({
        message: 'No pudimos generar otra opción. Inténtalo de nuevo.',
        retryable: true,
      });
    } finally {
      setIsWorking(false);
    }
  };

  const adjustGoal = async () => {
    if (!canRegenerate) {
      setShowLimitModal(true);
      return;
    }
    setIsWorking(true);
    setScreenError(null);
    try {
      await discardReadyPreview({ draftGoalId: preview.draftGoalId });
      setStep(2);
      router.replace(ROUTES.onboarding.setup);
    } catch {
      reportError('plan_generation');
      setScreenError({
        message: 'No pudimos abrir tu objetivo para editarlo. Inténtalo de nuevo.',
        retryable: true,
      });
      setIsWorking(false);
    }
  };

  const activate = async () => {
    setIsWorking(true);
    setScreenError(null);
    try {
      await activatePlan({ previewId: preview.previewId });
      trackEvent('plan_accepted', { mission_count: preview.missions.length });
      router.replace(ROUTES.tabs.home);
    } catch {
      reportError('plan_activation');
      setScreenError({
        message: 'No pudimos activar el plan. Tu vista previa sigue segura; inténtalo de nuevo.',
        retryable: true,
      });
      setIsWorking(false);
    }
  };

  return (
    <AppScreen contentContainerStyle={styles.screen} scroll tone="lavender">
      <View style={styles.topBar}>
        <View style={styles.readyBadge}>
          <View style={styles.readyDot} />
          <AppText tone="lavender" variant="caption">
            PLAN {preview.generationNumber} · LISTO
          </AppText>
        </View>
        <View style={styles.brandMark}>
          <AppText variant="bodyStrong">e</AppText>
        </View>
      </View>

      <View style={styles.heading}>
        <AppText align="center" variant="display">
          Tu primer plan está listo
        </AppText>
        <AppText align="center" tone="muted">
          Vamos a empezar pequeño. Hoy solo ocupas tres misiones para avanzar.
        </AppText>
      </View>

      <GlassCard padded={false} style={styles.orbitCard}>
        <Image
          accessibilityLabel="Orbit presentando tu primer plan"
          contentFit="cover"
          contentPosition="center"
          source={homeHero}
          style={styles.orbitImage}
        />
        <View style={styles.orbitMessage}>
          <AppText variant="bodyStrong">
            “Yo coordino el camino; tú solo da el siguiente paso.”
          </AppText>
          <AppText tone="muted" variant="caption">
            Si algo cambia, puedes hablar conmigo y ajustaremos las misiones.
          </AppText>
        </View>
      </GlassCard>

      <GlassCard style={styles.goalCard} tone="lavender">
        <AppText tone="lavender" variant="overline">
          TU OBJETIVO GENERAL
        </AppText>
        <AppText variant="h1">{preview.goal.title}</AppText>
        <AppText tone="muted">{preview.goal.description}</AppText>
      </GlassCard>

      <View style={styles.milestoneGrid}>
        <GlassCard style={styles.milestoneCard} tone="sky">
          <AppText tone="sky" variant="overline">
            ESTA SEMANA
          </AppText>
          <AppText variant="bodyStrong">{preview.weeklyMilestone.title}</AppText>
          <AppText tone="muted" variant="caption">
            {preview.weeklyMilestone.description}
          </AppText>
        </GlassCard>
        <GlassCard style={styles.milestoneCard} tone="mint">
          <AppText tone="mint" variant="overline">
            HORIZONTE MENSUAL
          </AppText>
          <AppText variant="bodyStrong">{preview.monthlyMilestone.title}</AppText>
        </GlassCard>
      </View>

      <View style={styles.sectionHeader}>
        <View>
          <AppText variant="h2">Tus tres primeras misiones</AppText>
          <AppText tone="muted" variant="caption">
            Pequeñas, visibles y listas para hoy.
          </AppText>
        </View>
        <View style={styles.countBadge}>
          <AppText variant="bodyStrong">3</AppText>
        </View>
      </View>

      <View style={styles.missions}>
        {preview.missions.slice(0, 3).map((mission, index) => (
          <View
            accessibilityLabel={`${mission.title}. ${mission.estimatedMinutes} minutos. ${mission.xpReward} XP y ${mission.coinReward} coins.`}
            key={`${mission.title}-${index}`}
            style={[styles.missionCard, { backgroundColor: missionTones[index] }]}
          >
            <View style={styles.missionNumber}>
              <AppText tone="inverse" variant="bodyStrong">
                {index + 1}
              </AppText>
            </View>
            <View style={styles.missionCopy}>
              <AppText variant="bodyStrong">{mission.title}</AppText>
              <AppText tone="muted" variant="caption">
                {mission.description}
              </AppText>
              <View style={styles.chipRow}>
                <View style={styles.metaChip}>
                  <AppText variant="caption">◷ {mission.estimatedMinutes} min</AppText>
                </View>
                <View style={styles.metaChip}>
                  <AppText variant="caption">{difficultyLabels[mission.difficulty]}</AppText>
                </View>
                <View style={styles.rewardChip}>
                  <AppText tone="lavender" variant="caption">
                    +{mission.xpReward} XP
                  </AppText>
                </View>
                <View style={styles.coinChip}>
                  <AppText tone="coral" variant="caption">
                    +{mission.coinReward} coins
                  </AppText>
                </View>
              </View>
            </View>
          </View>
        ))}
      </View>

      <GlassCard style={styles.rewardCard} tone="navy">
        <View style={styles.rewardIcon}>
          <AppText variant="h2">✦</AppText>
        </View>
        <View style={styles.rewardCopy}>
          <AppText tone="inverse" variant="bodyStrong">
            Tu primera recompensa
          </AppText>
          <AppText tone="inverse" variant="caption">
            Completa las tres: +{totalXp} XP · +{totalCoins} coins
          </AppText>
        </View>
      </GlassCard>

      {screenError ? (
        <View accessibilityLiveRegion="polite" style={styles.errorBanner}>
          <AppText align="center" tone="coral" variant="caption">
            {screenError.message}
          </AppText>
        </View>
      ) : null}

      <View style={styles.actions}>
        <AppButton
          fullWidth
          label="Activar mi plan"
          loading={isWorking}
          onPress={activate}
          variant="navy"
        />
        <AppButton
          disabled={isWorking}
          fullWidth
          label="Generar otra opción"
          onPress={() => void regenerate()}
          variant="secondary"
        />
        <AppButton
          disabled={isWorking}
          fullWidth
          label="Ajustar mi objetivo"
          onPress={() => void adjustGoal()}
          variant="ghost"
        />
        <AppText align="center" tone={canRegenerate ? 'muted' : 'coral'} variant="caption">
          {regenerationRemaining === undefined
            ? 'Consultando regeneraciones disponibles…'
            : regenerationRemaining > 0
              ? `Te queda${regenerationRemaining === 1 ? '' : 'n'} ${regenerationRemaining} regeneración${regenerationRemaining === 1 ? '' : 'es'} para este objetivo.`
              : 'Ya usaste la regeneración disponible en tu plan. Este plan sigue listo para activar.'}
        </AppText>
      </View>

      <LimitReachedModal
        benefit="Con Pro o Max obtienes más regeneraciones de plan cada mes, además de mensajes ilimitados con Evo."
        onClose={() => setShowLimitModal(false)}
        onUpgrade={() => {
          setShowLimitModal(false);
          router.push(paywallHref('ai-limit'));
        }}
        title="Ya usaste tu regeneración disponible"
        visible={showLimitModal}
      />
    </AppScreen>
  );
}

export default function PlanPreviewScreen() {
  return (
    <ScreenErrorBoundary
      message="No pudimos cargar la vista previa del plan. Revisa tu conexión e inténtalo otra vez."
      reportOperation="plan_activation"
      title="El plan se tomó una pausa"
      tone="lavender"
    >
      {(retryKey) => <PlanPreviewContent key={retryKey} />}
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.xl, paddingTop: spacing.sm },
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  loadingOrbit: {
    width: 230,
    height: 230,
    overflow: 'hidden',
    borderRadius: 115,
    borderWidth: 4,
    borderColor: colors.lavender,
    backgroundColor: colors.surface,
    ...shadows.floating,
  },
  loadingImage: { width: '100%', height: '100%' },
  errorScreen: { flex: 1, justifyContent: 'center' },
  errorCard: { gap: spacing.md },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.round,
    backgroundColor: colors.surface,
  },
  readyDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lavender },
  brandMark: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: colors.mint,
  },
  heading: { alignItems: 'center', gap: spacing.sm },
  orbitCard: { minHeight: 310, backgroundColor: colors.surface },
  orbitImage: { width: '100%', height: 310 },
  orbitMessage: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    left: spacing.md,
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.glassStrong,
    ...shadows.card,
  },
  goalCard: { gap: spacing.sm },
  milestoneGrid: { flexDirection: 'row', gap: spacing.sm },
  milestoneCard: { flex: 1, gap: spacing.xs },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countBadge: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    backgroundColor: colors.mint,
  },
  missions: { gap: spacing.sm },
  missionCard: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },
  missionNumber: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: colors.navy,
  },
  missionCopy: { flex: 1, gap: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  metaChip: {
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.surface,
  },
  rewardChip: {
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.lavenderSoft,
  },
  coinChip: {
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.coralSoft,
  },
  rewardCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rewardIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: colors.mint,
  },
  rewardCopy: { flex: 1, gap: spacing.xxs },
  errorBanner: {
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.coralSoft,
  },
  actions: { gap: spacing.sm },
});
