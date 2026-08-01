import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Image, type ImageSource } from 'expo-image';
import { useQuery } from 'convex/react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { ProgressRing, RewardCard, StatPill } from '@/components/gamification';
import { AppButton, AppScreen, AppText, GlassCard, ProgressBar } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { colors, radius, shadows, spacing } from '@/lib/theme';

const avatarArtwork: ImageSource = require('../../assets/mvp/evo-ai-non-human-avatar-options.png');
const petArtwork: ImageSource = require('../../assets/mvp/evo-ai-pet-final-reference.png');

const rewardRequirementLabels = {
  challenge: 'Desafío',
  coins: 'Coins',
  goal: 'Meta',
  level: 'Nivel',
  none: 'Avance',
  plan: 'Plan',
  streak: 'Racha',
} as const;

const rewardIcons = {
  skin: '✨',
  accessory: '🎀',
  aura: '🌟',
  background: '🖼',
  badge: '🏅',
  effect: '💫',
  animation: '🎬',
} as const;

type BoundaryProps = { children: (retryKey: number) => ReactNode };
type BoundaryState = { error: boolean; retryKey: number };

class ProgressErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: false, retryKey: 0 };

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { error: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Convex reports the underlying query error. Progress keeps the recovery copy friendly.
  }

  retry = () => {
    this.setState(({ retryKey }) => ({ error: false, retryKey: retryKey + 1 }));
  };

  render() {
    if (this.state.error) {
      return (
        <AppScreen tone="lavender">
          <View style={styles.centeredState}>
            <AppText align="center" variant="h2">
              Evo perdió la señal
            </AppText>
            <AppText align="center" tone="muted">
              No pudimos cargar tu evolución. Revisa tu conexión e inténtalo otra vez.
            </AppText>
            <AppButton label="Reintentar" onPress={this.retry} variant="navy" />
          </View>
        </AppScreen>
      );
    }

    return this.props.children(this.state.retryKey);
  }
}

function ProgressLoading() {
  return (
    <AppScreen tone="lavender">
      <View style={styles.centeredState}>
        <ActivityIndicator color={colors.navy} size="large" />
        <AppText align="center" tone="muted">
          Reuniendo tu evolución…
        </AppText>
      </View>
    </AppScreen>
  );
}

function ProgressContent() {
  const overview = useQuery(api.progress.getProgressOverview);

  if (overview === undefined) return <ProgressLoading />;

  const { avatar, mainGoal, nextReward, pet, progress, rewards } = overview;
  const xpLevelTotal = progress.xpIntoLevel + progress.xpToNextLevel;
  const xpPercent =
    xpLevelTotal > 0 ? Math.round((progress.xpIntoLevel / xpLevelTotal) * 100) : 100;
  const message = `Te faltan ${progress.xpToNextLevel} XP para subir de nivel${
    nextReward ? ` y desbloquear ${nextReward.item.name}` : ''
  }.`;

  return (
    <AppScreen contentContainerStyle={styles.screen} scroll tone="lavender">
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <AppText tone="lavender" variant="overline">
            TU EVOLUCIÓN
          </AppText>
          <AppText variant="h1">Nivel {progress.level}</AppText>
          <AppText tone="muted">{message}</AppText>
        </View>
        <ProgressRing
          color={colors.lavender}
          label="XP"
          max={100}
          size={86}
          trackColor={colors.surface}
          value={xpPercent}
        />
      </View>

      <View style={styles.statsRow}>
        <StatPill
          icon="★"
          label="Coins"
          style={styles.stat}
          tone="gold"
          value={progress.coinBalance}
        />
        <StatPill
          icon="●"
          label="Racha"
          style={styles.stat}
          tone="coral"
          value={`${progress.currentStreak}d`}
        />
        <StatPill
          icon="◆"
          label="XP semana"
          style={styles.stat}
          tone="sky"
          value={progress.weeklyXp}
        />
      </View>

      <View style={styles.evolutionRow}>
        <GlassCard style={styles.evolutionCard} tone="lavender">
          <AppText tone="lavender" variant="overline">
            AVATAR EVO
          </AppText>
          <Image
            accessibilityLabel="Tu avatar Evo, una forma no humana"
            contentFit="contain"
            source={avatarArtwork}
            style={styles.evolutionImage}
          />
          <AppText variant="bodyStrong">{avatar.baseForm}</AppText>
          <AppText tone="muted" variant="caption">
            Etapa {avatar.evolutionStage} · {avatar.colorTheme}
          </AppText>
          <EquippedItemsRow
            emptyLabel="Aún sin accesorios"
            items={
              avatar.currentAura
                ? [...avatar.equippedItems, avatar.currentAura]
                : avatar.equippedItems
            }
          />
        </GlassCard>

        <GlassCard style={styles.evolutionCard} tone="mint">
          <AppText tone="mint" variant="overline">
            PET
          </AppText>
          <Image
            accessibilityLabel={`${pet.name}, tu pet companion`}
            contentFit="contain"
            source={petArtwork}
            style={styles.evolutionImage}
          />
          <AppText variant="bodyStrong">{pet.name}</AppText>
          <AppText tone="muted" variant="caption">
            Etapa {pet.evolutionStage} · {pet.mood}
          </AppText>
          <EquippedItemsRow emptyLabel="Aún sin accesorios" items={pet.equippedItems} />
        </GlassCard>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View style={styles.sectionCopy}>
            <AppText tone="mint" variant="overline">
              OBJETIVO PRINCIPAL
            </AppText>
            <AppText variant="h3">{mainGoal?.title ?? 'Elige tu próxima meta'}</AppText>
          </View>
          <AppText tone="mint" variant="numeric">
            {mainGoal?.progressPercent ?? 0}%
          </AppText>
        </View>
        <ProgressBar
          accessibilityLabel="Progreso del objetivo principal"
          color={colors.mint}
          height={10}
          value={mainGoal?.progressPercent ?? 0}
        />
        {!mainGoal ? (
          <AppText tone="muted" variant="caption">
            Cuando actives una meta, aquí verás su avance.
          </AppText>
        ) : null}
      </View>

      {nextReward ? (
        <View style={styles.sectionBlock}>
          <AppText tone="lavender" variant="overline">
            PRÓXIMA RECOMPENSA
          </AppText>
          <RewardCard
            icon={rewardIcons[nextReward.item.itemType]}
            locked
            meta={`${rewardRequirementLabels[nextReward.requirementType]} ${nextReward.current}/${nextReward.required}`}
            progress={nextReward.progressPercent}
            subtitle="Sigue avanzando para desbloquearla"
            title={nextReward.item.name}
          />
        </View>
      ) : (
        <View style={styles.sectionBlock}>
          <AppText tone="lavender" variant="overline">
            PRÓXIMA RECOMPENSA
          </AppText>
          <AppText tone="muted" variant="caption">
            Tienes todo lo disponible por ahora. ¡Vuelve pronto por más!
          </AppText>
        </View>
      )}

      <View style={styles.sectionBlock}>
        <AppText tone="lavender" variant="overline">
          RECOMPENSAS
        </AppText>
        <ScrollView
          horizontal
          contentContainerStyle={styles.rewardsRow}
          showsHorizontalScrollIndicator={false}
        >
          {rewards.map((reward) => {
            const locked = !reward.unlocked;
            const isPlanLocked = locked && reward.lockedReason === 'plan';

            return (
              <RewardCard
                icon={rewardIcons[reward.item.itemType]}
                key={reward.item._id}
                locked={locked}
                meta={
                  isPlanLocked
                    ? `Plan ${reward.item.planRequired.toUpperCase()}`
                    : locked
                      ? `${rewardRequirementLabels[reward.requirement.type]} ${reward.requirement.current}/${reward.requirement.required}`
                      : undefined
                }
                progress={locked && !isPlanLocked ? reward.progressPercent : undefined}
                style={styles.rewardCard}
                subtitle={reward.item.description}
                title={reward.item.name}
              />
            );
          })}
        </ScrollView>
      </View>
    </AppScreen>
  );
}

type EquippedItemsRowProps = {
  emptyLabel: string;
  items: { _id: string; name: string }[];
};

function EquippedItemsRow({ emptyLabel, items }: EquippedItemsRowProps) {
  if (items.length === 0) {
    return (
      <AppText tone="subtle" variant="caption">
        {emptyLabel}
      </AppText>
    );
  }

  return (
    <View style={styles.chipRow}>
      {items.map((item) => (
        <View key={item._id} style={styles.chip}>
          <AppText tone="muted" variant="caption">
            {item.name}
          </AppText>
        </View>
      ))}
    </View>
  );
}

export default function ProgressTabScreen() {
  return (
    <ProgressErrorBoundary>
      {(retryKey) => <ProgressContent key={retryKey} />}
    </ProgressErrorBoundary>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: spacing.lg,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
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
  evolutionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  evolutionCard: {
    flex: 1,
    gap: spacing.xxs,
  },
  evolutionImage: {
    width: '100%',
    height: 120,
    marginVertical: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xxs,
    marginTop: spacing.xxs,
  },
  chip: {
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.surfaceMuted,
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
  rewardsRow: {
    gap: spacing.sm,
    paddingRight: spacing.md,
    paddingBottom: spacing.xxs,
  },
  rewardCard: {
    minWidth: 240,
  },
});
