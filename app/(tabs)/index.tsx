import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { ProgressRing, RewardCard, StatPill } from '@/components/gamification';
import { MissionBubble } from '@/components/missions';
import { PetStage } from '@/components/pet';
import { showToast } from '@/components/providers';
import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import { AppButton, AppScreen, AppText, GlassCard, ProgressBar } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { ROUTES } from '@/lib/constants/routes';
import { reportError, trackEvent } from '@/lib/observability';
import { getOrbitMoodAsset, resolveHomeOrbitMood, type BackendPetMood } from '@/lib/pet/orbit-mood';
import { colors, radius, shadows, spacing } from '@/lib/theme';

const missionTones = ['mint', 'lavender', 'coral'] as const;
const DAY_MS = 24 * 60 * 60 * 1000;

type MissionAction = 'complete' | 'delete' | 'move';

type MissionFeedback = {
  message: string;
  reward?: string;
};

function getTomorrowTimestamp() {
  return Date.now() + DAY_MS;
}

const rewardRequirementLabels = {
  challenge: 'Desafío',
  coins: 'Coins',
  goal: 'Meta',
  level: 'Nivel',
  none: 'Avance',
  plan: 'Plan',
  streak: 'Racha',
} as const;

function HomeLoading() {
  return (
    <AppScreen tone="sky">
      <View style={styles.centeredState}>
        <View style={styles.loadingOrbit}>
          <ActivityIndicator color={colors.skyDeep} size="large" />
        </View>
        <AppText align="center" variant="h2">
          Evo prepara tu día
        </AppText>
        <AppText align="center" tone="muted">
          Reuniendo tus próximos pequeños pasos…
        </AppText>
      </View>
    </AppScreen>
  );
}

function HomeContent() {
  const home = useQuery(api.home.getHomeState);
  const completeMission = useMutation(api.missions.completeMission);
  const moveMission = useMutation(api.missions.moveMission);
  const deleteMission = useMutation(api.missions.deleteMission);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const compact = width <= 375;
  const [dismissedMissionIds, setDismissedMissionIds] = useState<Set<string>>(() => new Set());
  const [selectedMissionId, setSelectedMissionId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<MissionAction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<MissionFeedback | null>(null);
  const trackedHome = useRef(false);

  const visibleMissions = (home?.missions ?? [])
    .filter((mission) => !dismissedMissionIds.has(mission._id))
    .slice(0, 3);
  const selectedMission =
    visibleMissions.find((mission) => mission._id === selectedMissionId) ?? visibleMissions[0];
  const selectedMissionPosition = selectedMission
    ? visibleMissions.findIndex((mission) => mission._id === selectedMission._id) + 1
    : 0;

  useEffect(() => {
    if (!home || trackedHome.current) return;
    trackedHome.current = true;
    trackEvent('home_viewed', { mission_count: home.missions.length });
  }, [home]);

  if (home === undefined) return <HomeLoading />;

  const xpLevelTotal = home.progress.xpIntoLevel + home.progress.xpToNextLevel;
  const xpPercent =
    xpLevelTotal > 0 ? Math.round((home.progress.xpIntoLevel / xpLevelTotal) * 100) : 100;
  const hasMissions = visibleMissions.length > 0;
  const celebrating = feedback?.message.includes('celebra') ?? false;
  const orbitMood = resolveHomeOrbitMood({
    backendMood: home.pet.mood as BackendPetMood,
    celebrating,
    hasMissions,
  });
  const petArtwork = getOrbitMoodAsset(orbitMood);

  const runMissionAction = async (action: MissionAction) => {
    if (!selectedMission || pendingAction) return;
    setPendingAction(action);
    setActionError(null);
    setFeedback(null);

    try {
      if (action === 'complete') {
        const result = await completeMission({ missionId: selectedMission._id });
        if (!result.alreadyCompleted) {
          trackEvent('mission_completed', { difficulty: selectedMission.difficulty });
          if (result.xpAwarded > 0) {
            trackEvent('xp_earned', { amount: result.xpAwarded, source: 'mission' });
          }
          if (result.coinsAwarded > 0) {
            trackEvent('coins_earned', { amount: result.coinsAwarded, source: 'mission' });
          }
          if (result.leveledUp) trackEvent('level_up', { level: result.level });
          result.newlyUnlocked?.forEach((item) => {
            trackEvent('item_unlocked', { target: item.targetType });
            showToast({
              title: 'Recompensa desbloqueada',
              body: item.name,
              tone: 'success',
              action: {
                label: 'Ver progreso',
                onPress: () => router.push(ROUTES.tabs.progress),
              },
            });
          });
          showToast({
            title: result.alreadyCompleted ? 'Misión ya completada' : '¡Misión completada!',
            body:
              result.xpAwarded > 0 || result.coinsAwarded > 0
                ? `+${result.xpAwarded} XP · +${result.coinsAwarded} coins`
                : undefined,
            tone: 'success',
          });
        }
        setFeedback({
          message: `¡Lo lograste! ${home.pet.name} celebra contigo.`,
          reward:
            result.xpAwarded > 0 || result.coinsAwarded > 0
              ? `+${result.xpAwarded} XP · +${result.coinsAwarded} coins`
              : 'Misión ya completada',
        });
      } else if (action === 'move') {
        await moveMission({
          missionId: selectedMission._id,
          targetDate: getTomorrowTimestamp(),
        });
        trackEvent('mission_moved', { destination: 'tomorrow' });
        setFeedback({ message: `${home.pet.name} guardó esta misión para mañana.` });
        showToast({
          title: 'Misión movida',
          body: `${home.pet.name} la guardó para mañana.`,
          tone: 'info',
        });
      } else {
        await deleteMission({ missionId: selectedMission._id });
        setFeedback({ message: `${home.pet.name} retiró esta misión de tu camino.` });
        showToast({
          title: 'Misión eliminada',
          body: `${home.pet.name} la retiró de tu camino.`,
          tone: 'info',
        });
      }

      setDismissedMissionIds((current) => new Set(current).add(selectedMission._id));
      setSelectedMissionId(null);
    } catch {
      reportError('mission_update');
      const message = 'No pudimos actualizar la misión. Revisa tu conexión e inténtalo de nuevo.';
      setActionError(message);
      showToast({ title: 'No se pudo actualizar', body: message, tone: 'error' });
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <AppScreen contentContainerStyle={styles.screen} scroll tone="sky">
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <AppText tone="sky" variant="overline">
            TU COMPAÑERO DE HOY
          </AppText>
          <AppText numberOfLines={1} variant="h1">
            Hola, soy {home.pet.name}
          </AppText>
          <AppText tone="muted">Un paso pequeño también cuenta.</AppText>
        </View>
        <ProgressRing
          color={colors.sky}
          label={`Nivel ${home.progress.level}`}
          max={100}
          size={compact ? 76 : 86}
          trackColor={colors.surface}
          value={xpPercent}
        />
      </View>

      <View style={styles.statsRow}>
        <StatPill
          icon="◆"
          label="Nivel"
          style={styles.stat}
          tone="sky"
          value={home.progress.level}
        />
        <StatPill
          icon="●"
          label="Racha"
          style={styles.stat}
          tone="gold"
          value={`${home.progress.currentStreak}d`}
        />
        <StatPill
          icon="★"
          label="Coins"
          style={styles.stat}
          tone="lavender"
          value={home.progress.coinBalance}
        />
      </View>

      <Animated.View entering={FadeInDown.duration(650).springify()}>
        <PetStage
          imageSource={petArtwork}
          level={home.progress.level}
          message={feedback?.message ?? home.petMessage}
          onPetPress={() => trackEvent('pet_tapped', {})}
          progress={xpPercent}
          style={[styles.petStage, compact && styles.petStageCompact]}
          title={`${home.pet.name} está ${hasMissions ? 'listo' : 'orgulloso de ti'}`}
          xpToNextLevel={home.progress.xpToNextLevel}
        >
          {visibleMissions.map((mission, index) => (
            <MissionBubble
              duration={`${mission.estimatedMinutes} min`}
              key={mission._id}
              reward={`${mission.xpReward} XP · ${mission.coinReward} coins`}
              style={[
                styles.missionBubble,
                index === 0 && styles.missionOne,
                index === 1 && styles.missionTwo,
                index === 2 && styles.missionThree,
                compact && styles.missionCompact,
              ]}
              title={mission.title}
              tone={missionTones[index]}
              onPress={() => {
                setSelectedMissionId(mission._id);
                setActionError(null);
                setFeedback(null);
              }}
            />
          ))}
          {!hasMissions ? (
            <View accessibilityLabel="Misiones de hoy completadas" style={styles.emptyMission}>
              <AppText align="center" variant="h3">
                Todo listo por hoy
              </AppText>
              <AppText align="center" tone="muted" variant="caption">
                Descansa. Evo te espera para el próximo paso.
              </AppText>
            </View>
          ) : null}
        </PetStage>
      </Animated.View>

      {selectedMission ? (
        <GlassCard accessibilityLabel="Acciones de la misión" style={styles.missionActions}>
          <View style={styles.missionActionHeading}>
            <View style={styles.missionActionCopy}>
              <AppText tone="mint" variant="overline">
                SIGUIENTE MISIÓN
              </AppText>
              <AppText numberOfLines={2} variant="h3">
                {selectedMission.title}
              </AppText>
            </View>
            <View style={styles.missionPosition}>
              <AppText variant="caption">
                {selectedMissionPosition} de {visibleMissions.length}
              </AppText>
            </View>
          </View>
          <AppButton
            disabled={pendingAction !== null}
            fullWidth
            label="Completar misión"
            loading={pendingAction === 'complete'}
            onPress={() => void runMissionAction('complete')}
            variant="primary"
          />
          <View style={styles.secondaryMissionActions}>
            <AppButton
              disabled={pendingAction !== null}
              label="Mover a mañana"
              loading={pendingAction === 'move'}
              onPress={() => void runMissionAction('move')}
              size="compact"
              style={styles.secondaryMissionButton}
              variant="secondary"
            />
            <AppButton
              disabled={pendingAction !== null}
              label="Eliminar"
              loading={pendingAction === 'delete'}
              onPress={() => void runMissionAction('delete')}
              size="compact"
              style={styles.secondaryMissionButton}
              variant="ghost"
            />
          </View>
        </GlassCard>
      ) : null}

      {feedback?.reward ? (
        <Animated.View
          accessibilityLiveRegion="polite"
          entering={FadeInDown.duration(280).springify()}
          style={styles.feedbackBanner}
        >
          <AppText align="center" tone="mint" variant="numeric">
            {feedback.reward}
          </AppText>
        </Animated.View>
      ) : null}

      {actionError ? (
        <View accessibilityLiveRegion="assertive" style={styles.actionError}>
          <AppText align="center" tone="coral" variant="caption">
            {actionError}
          </AppText>
        </View>
      ) : null}

      <View style={styles.primaryActions}>
        <AppButton
          fullWidth
          label="Check-in de mañana"
          onPress={() => router.push(ROUTES.tabs.morningCheckIn)}
          variant="secondary"
        />
        <AppButton
          fullWidth
          label="Reflexión nocturna"
          onPress={() => router.push(ROUTES.tabs.nightReflection)}
          variant="secondary"
        />
        <AppButton
          fullWidth
          label="Hablar con Evo"
          onPress={() => router.push(ROUTES.tabs.coach)}
          style={styles.talkButton}
          variant="navy"
        />
        <AppText align="center" tone="muted" variant="caption">
          {home.usage.aiRemaining} mensajes disponibles
        </AppText>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View style={styles.sectionCopy}>
            <AppText tone="mint" variant="overline">
              OBJETIVO PRINCIPAL
            </AppText>
            <AppText variant="h3">{home.mainGoal?.title ?? 'Elige tu próxima meta'}</AppText>
          </View>
          <AppText tone="mint" variant="numeric">
            {home.mainGoal?.progressPercent ?? 0}%
          </AppText>
        </View>
        <ProgressBar
          accessibilityLabel="Progreso del objetivo principal"
          color={colors.mint}
          height={10}
          value={home.mainGoal?.progressPercent ?? 0}
        />
        {!home.mainGoal ? (
          <AppText tone="muted" variant="caption">
            Cuando actives una meta, Evo organizará aquí tus siguientes pasos.
          </AppText>
        ) : null}
      </View>

      {home.nextReward ? (
        <View style={styles.sectionBlock}>
          <AppText tone="lavender" variant="overline">
            PRÓXIMA RECOMPENSA
          </AppText>
          <RewardCard
            icon="✦"
            locked
            meta={`${rewardRequirementLabels[home.nextReward.requirementType]} ${home.nextReward.current}/${home.nextReward.required}`}
            progress={home.nextReward.progressPercent}
            subtitle="Sigue avanzando para desbloquearla"
            title={home.nextReward.item.name}
          />
        </View>
      ) : null}

      <GlassCard accessibilityLabel="Acciones rápidas" style={styles.quickActions}>
        <View style={styles.quickCopy}>
          <AppText variant="bodyStrong">¿Qué quieres revisar?</AppText>
          <AppText tone="muted" variant="caption">
            Evo mantiene lo importante a un toque.
          </AppText>
        </View>
        <View style={styles.quickButtons}>
          <AppButton
            label="Ver progreso"
            onPress={() => router.push(ROUTES.tabs.progress)}
            size="compact"
            variant="secondary"
          />
          <AppButton
            label="Ajustar perfil"
            onPress={() => router.push(ROUTES.tabs.profile)}
            size="compact"
            variant="ghost"
          />
        </View>
      </GlassCard>
    </AppScreen>
  );
}

export default function HomeTabScreen() {
  return (
    <ScreenErrorBoundary
      message="No pudimos cargar tu espacio. Revisa tu conexión e inténtalo otra vez."
      reportOperation="home_render"
      title="Evo perdió la señal"
      tone="sky"
    >
      {(retryKey) => <HomeContent key={retryKey} />}
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  stat: {
    minWidth: 0,
    flex: 1,
  },
  petStage: {
    borderColor: colors.white,
  },
  petStageCompact: {
    marginHorizontal: -spacing.xs,
  },
  missionBubble: {
    position: 'absolute',
    minWidth: 0,
    width: 168,
  },
  missionOne: {
    top: 26,
    left: 12,
  },
  missionTwo: {
    top: 154,
    right: 10,
  },
  missionThree: {
    bottom: 24,
    left: 14,
  },
  missionCompact: {
    width: 148,
  },
  emptyMission: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    left: spacing.lg,
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  missionActions: {
    gap: spacing.sm,
  },
  missionActionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  missionActionCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  missionPosition: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.round,
    backgroundColor: colors.mintSoft,
  },
  secondaryMissionActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  secondaryMissionButton: {
    flex: 1,
    paddingHorizontal: spacing.xs,
  },
  feedbackBanner: {
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mint,
    ...shadows.soft,
  },
  actionError: {
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.coralSoft,
  },
  primaryActions: {
    gap: spacing.xxs,
    alignItems: 'center',
  },
  talkButton: {
    minHeight: 56,
  },
  section: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },
  sectionBlock: {
    gap: spacing.xs,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  sectionCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  quickActions: {
    gap: spacing.md,
  },
  quickCopy: {
    gap: spacing.xxs,
  },
  quickButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  loadingOrbit: {
    width: 92,
    height: 92,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
    backgroundColor: colors.surface,
    borderWidth: 8,
    borderColor: colors.skySoft,
    ...shadows.card,
  },
});
