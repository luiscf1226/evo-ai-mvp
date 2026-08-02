import { useMemo, useState } from 'react';
import { useQuery } from 'convex/react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppButton, AppScreen, AppText, GlassCard } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import type { Plan } from '@/convex/lib/entitlements';
import type { PaywallReason } from '@/lib/constants/routes';
import { colors, radius, spacing } from '@/lib/theme';

type QuotaKey =
  | 'activeGoals'
  | 'aiActions'
  | 'petMessages'
  | 'morningCheckIns'
  | 'nightReflections'
  | 'planRegenerations'
  | 'coinEarnings';
type QuotaPeriod = 'concurrent' | 'day' | 'week' | 'month' | 'goal';

// Prices are hardcoded pending #27 (RevenueCat): once real store products exist, source
// them from the store catalog instead of a literal here.
const planCopy: Record<
  Plan,
  { title: string; price: string; tone: 'default' | 'sky' | 'lavender' }
> = {
  free: { title: 'Free', price: 'Gratis', tone: 'default' },
  pro: { title: 'Pro', price: '$7.99/mes', tone: 'sky' },
  max: { title: 'Max', price: '$14.99/mes', tone: 'lavender' },
};

const quotaRows: { key: QuotaKey; label: string }[] = [
  { key: 'aiActions', label: 'Créditos de IA' },
  { key: 'petMessages', label: 'Mensajes con tu pet' },
  { key: 'morningCheckIns', label: 'Check-ins de mañana' },
  { key: 'nightReflections', label: 'Reflexiones nocturnas' },
  { key: 'activeGoals', label: 'Metas activas' },
  { key: 'planRegenerations', label: 'Regeneraciones de plan' },
  { key: 'coinEarnings', label: 'Coins' },
];

const periodSuffix: Record<QuotaPeriod, string> = {
  concurrent: ' a la vez',
  day: '/día',
  week: '/semana',
  month: '/mes',
  goal: ' por meta',
};

const reasonCopy: Record<PaywallReason, string> = {
  'ai-limit': 'Alcanzaste tu límite de mensajes con Evo.',
  'checkin-limit': 'Alcanzaste tu límite de check-ins con Evo.',
  'plan-item': 'Ese artículo pertenece a un plan superior.',
  'friend-challenge': 'Los retos con amigos están disponibles desde el plan Pro.',
};

function isPaywallReason(value: string): value is PaywallReason {
  return Object.hasOwn(reasonCopy, value);
}

function PaywallLoading() {
  return (
    <AppScreen tone="lavender">
      <View style={styles.centered}>
        <ActivityIndicator color={colors.navy} />
        <AppText tone="muted">Cargando los planes…</AppText>
      </View>
    </AppScreen>
  );
}

export default function PaywallScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ reason?: string }>();
  const reason = params.reason && isPaywallReason(params.reason) ? params.reason : undefined;
  // Only the `ai-limit` reason maps to the credits/petMessages window `getHomeState` reports;
  // `checkin-limit` is bound by a different quota with no per-quota reset date exposed yet.
  const needsResetDate = reason === 'ai-limit';
  const catalog = useQuery(api.subscriptions.getPlanCatalog);
  const entitlements = useQuery(api.subscriptions.getEntitlements);
  const home = useQuery(api.home.getHomeState, needsResetDate ? {} : 'skip');
  const [showMockNotice, setShowMockNotice] = useState(false);

  const resetCopy = useMemo(() => {
    if (!needsResetDate || !home) return null;
    const resetDate = new Date(home.usage.resetsAt).toLocaleDateString('es-HN', {
      day: 'numeric',
      month: 'long',
    });
    return `Tu límite actual se renueva el ${resetDate}.`;
  }, [needsResetDate, home]);

  if (
    catalog === undefined ||
    entitlements === undefined ||
    (needsResetDate && home === undefined)
  ) {
    return <PaywallLoading />;
  }

  const currentPlan = entitlements.plan;
  const reasonMessage = reason ? reasonCopy[reason] : undefined;

  return (
    <AppScreen contentContainerStyle={styles.screen} scroll tone="lavender">
      <View style={styles.header}>
        <AppButton label="Volver" onPress={() => router.back()} size="compact" variant="ghost" />
        <View style={styles.headerCopy}>
          <AppText tone="lavender" variant="overline">
            EVO PLANS
          </AppText>
          <AppText variant="h1">Elige tu plan</AppText>
        </View>
      </View>

      {reasonMessage ? (
        <GlassCard style={styles.reasonCard} tone="lavender">
          <AppText tone="coral" variant="bodyStrong">
            {reasonMessage}
          </AppText>
          {resetCopy ? (
            <AppText tone="muted" variant="caption">
              {resetCopy}
            </AppText>
          ) : null}
        </GlassCard>
      ) : null}

      {(['free', 'pro', 'max'] as Plan[]).map((planId) => {
        const copy = planCopy[planId];
        const limits = catalog[planId];
        const isCurrent = planId === currentPlan;

        return (
          <GlassCard
            key={planId}
            style={[styles.planCard, isCurrent && styles.planCardCurrent]}
            tone={copy.tone}
          >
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
                label={`Actualizar a ${copy.title}`}
                onPress={() => setShowMockNotice(true)}
                variant="navy"
              />
            ) : null}
          </GlassCard>
        );
      })}

      {showMockNotice ? (
        <GlassCard style={styles.noticeCard} tone="default">
          <AppText tone="muted" variant="caption">
            Los pagos aún no están disponibles en esta versión. Esta pantalla es una vista previa de
            los planes mientras integramos el cobro.
          </AppText>
        </GlassCard>
      ) : null}
    </AppScreen>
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
  reasonCard: { gap: spacing.xxs },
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
  noticeCard: { gap: spacing.xxs },
});
