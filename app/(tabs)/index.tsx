import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { ProgressRing, RewardCard, StatPill } from '@/components/gamification';
import { MissionBubble } from '@/components/missions';
import { PetStage } from '@/components/pet';
import { AppButton, AppScreen, AppText, GlassCard, ProgressBar } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { colors, radius, shadows, spacing } from '@/lib/theme';

const petArtwork = require('../../assets/mvp/evo-ai-home-hero.png');

const missionTones = ['mint', 'lavender', 'coral'] as const;

const rewardRequirementLabels = {
  challenge: 'Desafío',
  coins: 'Coins',
  goal: 'Meta',
  level: 'Nivel',
  none: 'Avance',
  plan: 'Plan',
  streak: 'Racha',
} as const;

type BoundaryProps = {
  children: (retryKey: number) => ReactNode;
};

type BoundaryState = {
  error: boolean;
  retryKey: number;
};

class HomeErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: false, retryKey: 0 };

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { error: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // TODO(#31): report the captured error once app-wide observability is wired.
  }

  retry = () => {
    this.setState(({ retryKey }) => ({ error: false, retryKey: retryKey + 1 }));
  };

  render() {
    if (this.state.error) {
      return (
        <AppScreen tone="sky">
          <View style={styles.centeredState}>
            <View style={styles.statePet}>
              <AppText variant="h1">⌁</AppText>
            </View>
            <AppText align="center" variant="h2">
              Evo perdió la señal
            </AppText>
            <AppText align="center" tone="muted">
              No pudimos cargar tu espacio. Revisa tu conexión e inténtalo otra vez.
            </AppText>
            <AppButton label="Reintentar" onPress={this.retry} variant="navy" />
          </View>
        </AppScreen>
      );
    }

    return this.props.children(this.state.retryKey);
  }
}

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
  const router = useRouter();
  const { width } = useWindowDimensions();
  const compact = width <= 375;

  if (home === undefined) return <HomeLoading />;

  const xpLevelTotal = home.progress.xpIntoLevel + home.progress.xpToNextLevel;
  const xpPercent =
    xpLevelTotal > 0 ? Math.round((home.progress.xpIntoLevel / xpLevelTotal) * 100) : 100;
  const visibleMissions = home.missions.slice(0, 3);
  const hasMissions = visibleMissions.length > 0;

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
          message={home.petMessage}
          progress={xpPercent}
          style={[styles.petStage, compact && styles.petStageCompact]}
          title={`${home.pet.name} está ${hasMissions ? 'listo' : 'orgulloso de ti'}`}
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

      <View style={styles.primaryActions}>
        <AppButton
          accessibilityHint="La conversación con Evo estará disponible próximamente"
          disabled
          fullWidth
          label={home.usage.aiRemaining > 0 ? 'Hablar con Evo · Próximamente' : 'Mensajes agotados'}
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
            onPress={() => router.push('/progress')}
            size="compact"
            variant="secondary"
          />
          <AppButton
            label="Ajustar perfil"
            onPress={() => router.push('/profile')}
            size="compact"
            variant="ghost"
          />
        </View>
      </GlassCard>
    </AppScreen>
  );
}

export default function HomeTabScreen() {
  return <HomeErrorBoundary>{(retryKey) => <HomeContent key={retryKey} />}</HomeErrorBoundary>;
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
  statePet: {
    width: 82,
    height: 82,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
});
