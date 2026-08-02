import { useMemo, useState } from 'react';
import { useQuery } from 'convex/react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppButton, AppScreen, AppText, GlassCard, PlanCard } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import type { Plan } from '@/convex/lib/entitlements';
import type { PaywallReason } from '@/lib/constants/routes';
import { colors, spacing } from '@/lib/theme';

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
  // Only the `ai-limit` reason maps to the credits/petMessages window `getUsageSummary` reports;
  // `checkin-limit` is bound by a different quota with no per-quota reset date exposed yet.
  const needsResetDate = reason === 'ai-limit';
  const catalog = useQuery(api.subscriptions.getPlanCatalog);
  const entitlements = useQuery(api.subscriptions.getEntitlements);
  const usageSummary = useQuery(api.usageLimits.getUsageSummary, needsResetDate ? {} : 'skip');
  const [showMockNotice, setShowMockNotice] = useState(false);

  const resetCopy = useMemo(() => {
    if (!needsResetDate || !usageSummary) return null;
    const resetDate = new Date(usageSummary.resetsAt).toLocaleDateString('es-HN', {
      day: 'numeric',
      month: 'long',
    });
    return `Tu límite actual se renueva el ${resetDate}.`;
  }, [needsResetDate, usageSummary]);

  if (
    catalog === undefined ||
    entitlements === undefined ||
    (needsResetDate && usageSummary === undefined)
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

      {(['free', 'pro', 'max'] as Plan[]).map((planId) => (
        <PlanCard
          copy={planCopy[planId]}
          isCurrent={planId === currentPlan}
          key={planId}
          limits={catalog[planId]}
          onUpgrade={() => setShowMockNotice(true)}
          planId={planId}
        />
      ))}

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
  noticeCard: { gap: spacing.xxs },
});
