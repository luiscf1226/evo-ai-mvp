import { StyleSheet, View } from 'react-native';

import type {
  EntitlementKey,
  EntitlementPeriod,
  Plan,
  PlanLimits,
} from '@/convex/lib/entitlements';
import { colors, radius, spacing } from '@/lib/theme';

import { AppText } from './app-text';
import { AppButton } from './buttons';
import { GlassCard } from './glass-card';

export type PlanCardCopy = { title: string; price: string; tone: 'default' | 'sky' | 'lavender' };

const quotaRows: { key: EntitlementKey; label: string }[] = [
  { key: 'aiActions', label: 'Créditos de IA' },
  { key: 'petMessages', label: 'Mensajes con tu pet' },
  { key: 'morningCheckIns', label: 'Check-ins de mañana' },
  { key: 'nightReflections', label: 'Reflexiones nocturnas' },
  { key: 'activeGoals', label: 'Metas activas' },
  { key: 'planRegenerations', label: 'Regeneraciones de plan' },
  { key: 'coinEarnings', label: 'Coins' },
];

const periodSuffix: Record<EntitlementPeriod, string> = {
  concurrent: ' a la vez',
  day: '/día',
  week: '/semana',
  month: '/mes',
  goal: ' por meta',
};

type PlanCardProps = {
  planId: Plan;
  copy: PlanCardCopy;
  limits: PlanLimits;
  isCurrent: boolean;
  onUpgrade: () => void;
  upgradeDisabled?: boolean;
  upgradeLabel?: string;
};

export function PlanCard({
  planId,
  copy,
  limits,
  isCurrent,
  onUpgrade,
  upgradeDisabled = false,
  upgradeLabel,
}: PlanCardProps) {
  return (
    <GlassCard style={[styles.planCard, isCurrent && styles.planCardCurrent]} tone={copy.tone}>
      <View style={styles.planHeading}>
        <View>
          <AppText variant="h2">{copy.title}</AppText>
          <AppText tone="muted" variant="caption">
            {copy.price}
          </AppText>
        </View>
        {isCurrent ? (
          <View style={styles.currentBadge}>
            <AppText tone="inverse" variant="caption">
              TU PLAN
            </AppText>
          </View>
        ) : null}
      </View>

      <View style={styles.quotaList}>
        {quotaRows.map((row) => {
          const quota = limits[row.key];
          return (
            <View key={row.key} style={styles.quotaRow}>
              <AppText tone="muted" variant="caption">
                {row.label}
              </AppText>
              <AppText variant="bodyStrong">
                {quota.allowance}
                {periodSuffix[quota.period]}
              </AppText>
            </View>
          );
        })}
      </View>

      {!isCurrent && planId !== 'free' ? (
        <AppButton
          disabled={upgradeDisabled}
          label={upgradeLabel ?? `Actualizar a ${copy.title}`}
          onPress={onUpgrade}
          variant="navy"
        />
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  planCard: { gap: spacing.md },
  planCardCurrent: {
    borderWidth: 2,
    borderColor: colors.navy,
  },
  planHeading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  currentBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.navy,
  },
  quotaList: { gap: spacing.xs },
  quotaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
