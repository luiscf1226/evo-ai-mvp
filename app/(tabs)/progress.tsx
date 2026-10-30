import { Image, type ImageSource } from 'expo-image';
import { useState } from 'react';
import { useQuery } from 'convex/react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ProgressRing, RewardCard, StatPill } from '@/components/gamification';
import { OrbitPetImage } from '@/components/pet';
import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import {
  AppIcon,
  AppScreen,
  AppText,
  DisclosureCard,
  GlassCard,
  ProgressBar,
} from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { isBillingEnabled } from '@/lib/billing';
import { mapBackendMoodToOrbitMood, type BackendPetMood } from '@/lib/pet/orbit-mood';
import { colors, radius, shadows, spacing } from '@/lib/theme';

const avatarArtwork: ImageSource = require('../../assets/mvp/evo-ai-non-human-avatar-options.png');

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
  skin: <AppIcon color={colors.lavenderDeep} name="sparkle" size={24} />,
  accessory: <AppIcon color={colors.lavenderDeep} name="gift" size={24} />,
  aura: <AppIcon color={colors.lavenderDeep} name="sparkle" size={24} />,
  background: <AppIcon color={colors.lavenderDeep} name="gift" size={24} />,
  badge: <AppIcon color={colors.lavenderDeep} name="target" size={24} />,
  effect: <AppIcon color={colors.lavenderDeep} name="sparkle" size={24} />,
  animation: <AppIcon color={colors.lavenderDeep} name="sparkle" size={24} />,
} as const;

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
  const [rewardsExpanded, setRewardsExpanded] = useState(false);
  const [evolutionExpanded, setEvolutionExpanded] = useState(false);

  if (overview === undefined) return <ProgressLoading />;

  const { avatar, mainGoal, nextReward, pet, progress } = overview;
  // Without purchasable plans, plan-locked rewards would be teasers nobody can unlock.
  const rewards = isBillingEnabled()
    ? overview.rewards
    : overview.rewards.filter(
        (reward) => reward.item.planRequired === 'free' || reward.isUsableWithCurrentPlan,
      );
  const xpLevelTotal = progress.xpIntoLevel + progress.xpToNextLevel;
  const xpPercent =
    xpLevelTotal > 0 ? Math.round((progress.xpIntoLevel / xpLevelTotal) * 100) : 100;
  const message = `Te faltan ${progress.xpToNextLevel} XP para subir de nivel${
    nextReward ? ` y desbloquear ${nextReward.item.name}` : ''
  }.`;
  const orbitMood = mapBackendMoodToOrbitMood(pet.mood as BackendPetMood);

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

      <DisclosureCard
        expanded={evolutionExpanded}
        onToggle={() => setEvolutionExpanded((current) => !current)}
        subtitle="Avatar, Orbit y accesorios equipados"
        title="Tu evolución"
      >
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
            <OrbitPetImage
              accessibilityLabel={`${pet.name}, tu pet companion`}
              mood={orbitMood}
              style={styles.evolutionImage}
            />
            <AppText variant="bodyStrong">{pet.name}</AppText>
            <AppText tone="muted" variant="caption">
              Etapa {pet.evolutionStage} · {pet.mood}
            </AppText>
            <EquippedItemsRow emptyLabel="Aún sin accesorios" items={pet.equippedItems} />
          </GlassCard>
        </View>
      </DisclosureCard>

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

      <DisclosureCard
        badge={`${rewards.filter((reward) => reward.unlocked).length}/${rewards.length}`}
        expanded={rewardsExpanded}
        onToggle={() => setRewardsExpanded((current) => !current)}
        subtitle="Desbloqueos, hitos y premios disponibles"
        title="Recompensas"
      >
        <View style={styles.rewardsRow}>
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
        </View>
      </DisclosureCard>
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
    <ScreenErrorBoundary
      message="No pudimos cargar tu evolución. Revisa tu conexión e inténtalo otra vez."
      reportOperation="progress_render"
      title="Evo perdió la señal"
      tone="lavender"
    >
      {(retryKey) => <ProgressContent key={retryKey} />}
    </ScreenErrorBoundary>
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
  },
  rewardCard: {
    minWidth: 0,
  },
});
