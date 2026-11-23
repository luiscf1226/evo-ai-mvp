import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';

import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import { AppButton, AppScreen, AppText, GlassCard, PlanCard } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import type { Plan } from '@/convex/lib/entitlements';
import {
  displayPriceForPlan,
  getBillingAvailability,
  getBillingOfferings,
  isBillingEnabled,
  purchasePlan,
  restorePurchases,
  type BillingOfferings,
} from '@/lib/billing';
import { PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from '@/lib/constants/legal';
import { ROUTES, type PaywallReason } from '@/lib/constants/routes';
import { env } from '@/lib/env';
import { trackEvent } from '@/lib/observability/analytics';
import { colors, spacing } from '@/lib/theme';

const planTitles: Record<Plan, string> = {
  free: 'Free',
  pro: 'Pro',
  max: 'Max',
};

const planTones: Record<Plan, 'default' | 'sky' | 'lavender'> = {
  free: 'default',
  pro: 'sky',
  max: 'lavender',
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

/** Maps the route's hyphenated `reason` to the analytics event's underscored `source`. */
const reasonToSource: Record<
  PaywallReason,
  'plan_item' | 'ai_limit' | 'checkin_limit' | 'friend_challenge'
> = {
  'plan-item': 'plan_item',
  'ai-limit': 'ai_limit',
  'checkin-limit': 'checkin_limit',
  'friend-challenge': 'friend_challenge',
};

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

function PaywallContent() {
  const router = useRouter();
  const params = useLocalSearchParams<{ reason?: string }>();
  const reason = params.reason && isPaywallReason(params.reason) ? params.reason : undefined;
  // Only the `ai-limit` reason maps to the credits/petMessages window `getUsageSummary` reports;
  // `checkin-limit` is bound by a different quota with no per-quota reset date exposed yet.
  const needsResetDate = reason === 'ai-limit';
  const catalog = useQuery(api.subscriptions.getPlanCatalog);
  const entitlements = useQuery(api.subscriptions.getEntitlements);
  const session = useQuery(api.users.getSessionState);
  const usageSummary = useQuery(api.usageLimits.getUsageSummary, needsResetDate ? {} : 'skip');
  const syncFromRevenueCat = useMutation(api.subscriptions.syncFromRevenueCat);

  const [offerings, setOfferings] = useState<BillingOfferings | null>(null);
  const [busyPlan, setBusyPlan] = useState<Plan | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const billingAvailability = getBillingAvailability();
  const appUserId = session && !('accountDeleted' in session) ? String(session.userId) : undefined;

  useEffect(() => {
    let cancelled = false;
    void getBillingOfferings(appUserId).then((next) => {
      if (!cancelled) setOfferings(next);
    });
    return () => {
      cancelled = true;
    };
  }, [appUserId]);

  useEffect(() => {
    trackEvent('paywall_viewed', { source: reason ? reasonToSource[reason] : 'profile' });
  }, [reason]);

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
    session === undefined ||
    (needsResetDate && usageSummary === undefined)
  ) {
    return <PaywallLoading />;
  }

  const currentPlan = entitlements.plan;
  const reasonMessage = reason ? reasonCopy[reason] : undefined;
  const billingReady = billingAvailability.status === 'ready' && Boolean(offerings?.available);

  const syncSnapshot = async (
    snapshot: {
      entitlementIds: string[];
      productId?: string;
      expirationAtMs?: number;
      purchasedAtMs?: number;
      store?: string;
    },
    plan: Plan,
  ) => {
    await syncFromRevenueCat(snapshot);
    if (plan === 'pro' || plan === 'max') {
      trackEvent('subscription_started', { plan });
    }
  };

  const onUpgrade = async (plan: Plan) => {
    setNotice(null);
    if (!billingReady) {
      setNotice(
        billingAvailability.status === 'unavailable' &&
          billingAvailability.reason === 'unsupported_platform'
          ? 'Las compras están solo en iOS o Android con RevenueCat configurado.'
          : 'Las compras reales aún no están configuradas. Falta la cuenta/API keys de RevenueCat, productos de tienda y el webhook de Convex.',
      );
      return;
    }

    setBusyPlan(plan);
    try {
      const result = await purchasePlan(plan, appUserId);
      if (!result.ok) {
        if (result.code !== 'cancelled') setNotice(result.message);
        return;
      }
      await syncSnapshot(result.snapshot, result.plan);
      setNotice(
        result.plan === 'free'
          ? 'Compra completada, pero no hay un entitlement Pro/Max activo todavía.'
          : `Compra recibida. Tu plan ${planTitles[result.plan]} se activará en cuanto RevenueCat confirme el pago.`,
      );
    } catch {
      setNotice('No se pudo completar la compra.');
    } finally {
      setBusyPlan(null);
    }
  };

  const onRestore = async () => {
    setNotice(null);
    if (!billingReady) {
      setNotice(
        'Restaurar compras requiere RevenueCat configurado en este build (API key + productos).',
      );
      return;
    }

    setRestoring(true);
    try {
      const result = await restorePurchases(appUserId);
      if (!result.ok) {
        setNotice(result.message);
        return;
      }
      await syncSnapshot(result.snapshot, result.plan);
      setNotice(
        result.plan === 'free'
          ? 'No encontramos una suscripción activa para restaurar.'
          : `Restauración recibida. Tu plan ${planTitles[result.plan]} se activará en cuanto RevenueCat confirme el estado.`,
      );
    } catch {
      setNotice('No se pudo restaurar la compra.');
    } finally {
      setRestoring(false);
    }
  };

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
        const storePrice = planId === 'free' ? undefined : offerings?.plans[planId]?.priceString;
        return (
          <PlanCard
            copy={{
              title: planTitles[planId],
              price: displayPriceForPlan(planId, storePrice),
              tone: planTones[planId],
            }}
            isCurrent={planId === currentPlan}
            key={planId}
            limits={catalog[planId]}
            onUpgrade={() => void onUpgrade(planId)}
            planId={planId}
            upgradeDisabled={busyPlan !== null || restoring || !billingReady}
            upgradeLabel={
              busyPlan === planId ? 'Procesando…' : `Actualizar a ${planTitles[planId]}`
            }
          />
        );
      })}

      <AppButton
        disabled={busyPlan !== null || restoring || !billingReady}
        label={restoring ? 'Restaurando…' : 'Restaurar compras'}
        onPress={() => void onRestore()}
        variant="ghost"
      />

      <GlassCard style={styles.noticeCard} tone="default">
        <AppText tone="muted" variant="caption">
          Las suscripciones Pro y Max se renuevan automáticamente cada mes salvo que las canceles al
          menos 24 horas antes del final del periodo. El cobro se carga a tu cuenta de Apple o
          Google. Puedes gestionar o cancelar en Ajustes → [tu nombre] → Suscripciones (iOS) o en
          Google Play → Pagos y suscripciones (Android).
        </AppText>
        <View style={styles.legalRow}>
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
          >
            <AppText tone="sky" variant="caption">
              Política de privacidad
            </AppText>
          </Pressable>
          <AppText tone="subtle" variant="caption">
            ·
          </AppText>
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL(TERMS_OF_USE_URL)}
          >
            <AppText tone="sky" variant="caption">
              Términos de uso
            </AppText>
          </Pressable>
        </View>
      </GlassCard>

      {notice ? (
        <GlassCard style={styles.noticeCard} tone="default">
          <AppText tone="muted" variant="caption">
            {notice}
          </AppText>
        </GlassCard>
      ) : null}

      {!billingReady ? (
        <GlassCard style={styles.noticeCard} tone="default">
          <AppText tone="muted" variant="caption">
            {env.appEnv === 'production'
              ? 'Las compras no están disponibles en este momento. Inténtalo más tarde o usa Restaurar compras cuando el servicio vuelva a estar listo.'
              : 'Modo scaffold: la UI de compra/restore está cableada, pero este build no tiene RevenueCat sandbox listo (API keys públicas, offerings `pro_monthly`/`max_monthly`, y el webhook de Convex configurado en el deployment).'}
          </AppText>
        </GlassCard>
      ) : null}
    </AppScreen>
  );
}

export default function PaywallScreen() {
  // Nothing can be bought in a build without billing, so the plans screen must not exist.
  if (!isBillingEnabled()) return <Redirect href={ROUTES.tabs.home} />;

  return (
    <ScreenErrorBoundary
      message="No pudimos cargar los planes. Revisa tu conexión e inténtalo otra vez."
      reportOperation="paywall_render"
      title="Evo perdió la señal"
      tone="lavender"
    >
      {(retryKey) => <PaywallContent key={retryKey} />}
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
  reasonCard: { gap: spacing.xxs },
  noticeCard: { gap: spacing.xxs },
  legalRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
});
