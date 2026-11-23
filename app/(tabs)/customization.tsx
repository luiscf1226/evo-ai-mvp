import { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import {
  AppButton,
  AppScreen,
  AppText,
  GlassCard,
  LimitReachedModal,
  ProgressBar,
} from '@/components/ui';
import { api } from '@/convex/_generated/api';
import type { Id } from '@/convex/_generated/dataModel';
import { isBillingEnabled } from '@/lib/billing';
import { paywallHref } from '@/lib/constants/routes';
import { colors, radius, shadows, spacing } from '@/lib/theme';

type Target = 'avatar' | 'pet';

const targetCopy: Record<Target, { label: string; tone: 'lavender' | 'mint'; emptyLabel: string }> =
  {
    avatar: { label: 'Avatar', tone: 'lavender', emptyLabel: 'Aún no equipas nada en tu avatar.' },
    pet: { label: 'Pet', tone: 'mint', emptyLabel: 'Aún no equipas nada en tu pet.' },
  };

const itemIcons = {
  skin: '✨',
  accessory: '🎀',
  aura: '🌟',
  background: '🖼',
  badge: '🏅',
  effect: '💫',
  animation: '🎬',
} as const;

const requirementLabels = {
  challenge: 'Desafío',
  coins: 'Coins',
  goal: 'Meta',
  level: 'Nivel',
  none: 'Avance',
  plan: 'Plan',
  streak: 'Racha',
} as const;

function CustomizationLoading() {
  return (
    <AppScreen tone="lavender">
      <View style={styles.centered}>
        <ActivityIndicator color={colors.navy} />
        <AppText tone="muted">Preparando tu vestidor…</AppText>
      </View>
    </AppScreen>
  );
}

function CustomizationContent() {
  const router = useRouter();
  const inventory = useQuery(api.customization.getInventory);
  const equipAvatarItem = useMutation(api.customization.equipAvatarItem);
  const equipPetItem = useMutation(api.customization.equipPetItem);
  const [target, setTarget] = useState<Target>('avatar');
  const [pendingItemId, setPendingItemId] = useState<Id<'catalogItems'> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planBlockedItem, setPlanBlockedItem] = useState<{
    name: string;
    description: string;
  } | null>(null);

  if (inventory === undefined) {
    return <CustomizationLoading />;
  }

  const copy = targetCopy[target];
  // Without purchasable plans, paid-only items would be permanently locked teasers.
  const billingEnabled = isBillingEnabled();
  const items = inventory.items.filter(
    (entry) =>
      entry.item.targetType === target &&
      (billingEnabled || entry.item.planRequired === 'free' || entry.isUsableWithCurrentPlan),
  );
  const equippedItems = items.filter((entry) => entry.isEquipped);

  const toggleEquip = async (itemId: Id<'catalogItems'>) => {
    setError(null);
    setPendingItemId(itemId);
    try {
      const equip = target === 'avatar' ? equipAvatarItem : equipPetItem;
      await equip({ itemId });
    } catch {
      setError('No pudimos actualizar tu equipo. Inténtalo de nuevo.');
    } finally {
      setPendingItemId(null);
    }
  };

  return (
    <AppScreen contentContainerStyle={styles.screen} scroll tone={copy.tone}>
      <View style={styles.header}>
        <AppButton label="Volver" onPress={() => router.back()} size="compact" variant="ghost" />
        <View style={styles.headerCopy}>
          <AppText tone={copy.tone} variant="overline">
            PERSONALIZACIÓN
          </AppText>
          <AppText variant="h1">Tu avatar y tu pet</AppText>
        </View>
      </View>

      <View accessibilityRole="tablist" style={styles.segmented}>
        {(Object.keys(targetCopy) as Target[]).map((option) => {
          const selected = option === target;
          return (
            <Pressable
              accessibilityLabel={`Ver ${targetCopy[option].label}`}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              key={option}
              onPress={() => setTarget(option)}
              style={[styles.segment, selected && styles.segmentSelected]}
            >
              <AppText tone={selected ? 'inverse' : 'muted'} variant="bodyStrong">
                {targetCopy[option].label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <GlassCard style={styles.equippedCard} tone={copy.tone}>
        <AppText tone={copy.tone} variant="overline">
          {target === 'avatar' ? 'AVATAR EQUIPADO' : 'PET EQUIPADO'}
        </AppText>
        {equippedItems.length === 0 ? (
          <AppText tone="muted" variant="caption">
            {copy.emptyLabel}
          </AppText>
        ) : (
          <View style={styles.chipRow}>
            {equippedItems.map((entry) => (
              <View key={entry.item._id} style={styles.chip}>
                <AppText variant="caption">
                  {itemIcons[entry.item.itemType]} {entry.item.name}
                </AppText>
              </View>
            ))}
          </View>
        )}
      </GlassCard>

      <View style={styles.grid}>
        {items.map((entry) => {
          const planBlocked = !entry.isUsableWithCurrentPlan;
          const requirementBlocked = !entry.unlocked && !planBlocked;
          const canEquip = entry.unlocked && entry.isUsableWithCurrentPlan;
          const isPremium = entry.item.planRequired !== 'free';
          const isPending = pendingItemId === entry.item._id;
          // A downgrade can leave a previously-equipped item plan-blocked. It stays inert
          // rather than offering an upgrade modal that contradicts the "Equipado" state shown.
          // Items that are also requirement-gated stay inert too — an upgrade alone wouldn't
          // unlock them, so the CTA would promise access it can't deliver.
          const offersUpgrade = planBlocked && !entry.isEquipped && entry.requirement.met;

          return (
            <Pressable
              accessibilityLabel={`${entry.item.name}. ${
                entry.isEquipped
                  ? 'Equipado'
                  : canEquip
                    ? 'Disponible para equipar'
                    : planBlocked
                      ? `Requiere plan ${entry.item.planRequired.toUpperCase()}`
                      : `Requiere ${requirementLabels[entry.requirement.type]} ${entry.requirement.current} de ${entry.requirement.required}`
              }`}
              accessibilityRole="button"
              accessibilityState={{
                disabled: !canEquip && !offersUpgrade,
                selected: entry.isEquipped,
              }}
              disabled={(!canEquip && !offersUpgrade) || isPending}
              key={entry.item._id}
              onPress={() => {
                if (offersUpgrade) {
                  setPlanBlockedItem({
                    name: entry.item.name,
                    description: entry.item.description,
                  });
                  return;
                }
                void toggleEquip(entry.item._id);
              }}
              style={styles.cardPressable}
            >
              <GlassCard
                style={[
                  styles.card,
                  entry.isEquipped && styles.cardEquipped,
                  !canEquip && styles.cardLocked,
                ]}
                tone={entry.isEquipped ? copy.tone : 'default'}
              >
                {isPremium ? (
                  <View style={styles.premiumBadge}>
                    <AppText tone="inverse" variant="caption">
                      {entry.item.planRequired.toUpperCase()}
                    </AppText>
                  </View>
                ) : null}

                <View style={[styles.iconBubble, !canEquip && styles.iconBubbleLocked]}>
                  <AppText variant="h2">
                    {canEquip || entry.isEquipped ? itemIcons[entry.item.itemType] : '⌁'}
                  </AppText>
                </View>

                <AppText numberOfLines={1} variant="bodyStrong">
                  {entry.item.name}
                </AppText>
                <AppText numberOfLines={2} tone="muted" variant="caption">
                  {entry.item.description}
                </AppText>

                {entry.isEquipped ? (
                  <AppText tone={copy.tone} variant="caption">
                    ✓ Equipado
                  </AppText>
                ) : planBlocked ? (
                  <AppText tone="coral" variant="caption">
                    Requiere plan {entry.item.planRequired.toUpperCase()}
                  </AppText>
                ) : requirementBlocked ? (
                  <View style={styles.requirementBlock}>
                    <AppText tone="muted" variant="caption">
                      {requirementLabels[entry.requirement.type]} {entry.requirement.current}/
                      {entry.requirement.required}
                    </AppText>
                    <ProgressBar
                      accessibilityLabel={`Progreso de ${entry.item.name}`}
                      color={colors.borderStrong}
                      height={6}
                      value={entry.progressPercent}
                    />
                  </View>
                ) : (
                  <AppText tone="mint" variant="caption">
                    Toca para equipar
                  </AppText>
                )}

                {isPending ? (
                  <ActivityIndicator color={colors.navy} size="small" style={styles.cardSpinner} />
                ) : null}
              </GlassCard>
            </Pressable>
          );
        })}

        {items.length === 0 ? (
          <AppText align="center" tone="muted">
            Aún no hay artículos para esta categoría.
          </AppText>
        ) : null}
      </View>

      {error ? (
        <View accessibilityLiveRegion="assertive" style={styles.errorBanner}>
          <AppText align="center" tone="coral" variant="caption">
            {error}
          </AppText>
        </View>
      ) : null}

      <LimitReachedModal
        benefit={planBlockedItem?.description ?? ''}
        onClose={() => setPlanBlockedItem(null)}
        onUpgrade={() => {
          setPlanBlockedItem(null);
          router.push(paywallHref('plan-item'));
        }}
        title={planBlockedItem ? `${planBlockedItem.name} es exclusivo de un plan superior` : ''}
        visible={planBlockedItem !== null}
      />
    </AppScreen>
  );
}

export default function CustomizationScreen() {
  return (
    <ScreenErrorBoundary
      message="No pudimos cargar tu vestidor. Revisa tu conexión e inténtalo otra vez."
      reportOperation="customization_render"
      title="Evo perdió la señal"
      tone="lavender"
    >
      {(retryKey) => <CustomizationContent key={retryKey} />}
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerCopy: { flex: 1 },
  segmented: {
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.surfaceMuted,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.round,
  },
  segmentSelected: {
    backgroundColor: colors.navy,
  },
  equippedCard: { gap: spacing.xs },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xxs,
  },
  chip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.surface,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  cardPressable: {
    width: '47%',
  },
  card: {
    gap: spacing.xxs,
    minHeight: 168,
  },
  cardEquipped: {
    borderWidth: 2,
    borderColor: colors.navy,
  },
  cardLocked: {
    opacity: 0.72,
  },
  premiumBadge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.gold,
    ...shadows.soft,
  },
  iconBubble: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.lavenderSoft,
  },
  iconBubbleLocked: {
    backgroundColor: colors.border,
  },
  requirementBlock: { gap: spacing.xxs },
  cardSpinner: {
    position: 'absolute',
    bottom: spacing.sm,
    right: spacing.sm,
  },
  errorBanner: {
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.coralSoft,
  },
});
