import type { Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import type { Plan } from '../lib/entitlements';

export const REVENUECAT_ENTITLEMENTS = {
  pro: 'pro',
  max: 'max',
} as const;

export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'cancelled' | 'expired';
export type SubscriptionProvider = 'revenuecat' | 'app_store' | 'play_store' | 'manual';

export type SubscriptionSyncInput = {
  userId: Id<'users'>;
  entitlementIds: string[];
  productId?: string;
  expirationAtMs?: number;
  purchasedAtMs?: number;
  store?: string;
  eventType?: string;
  now?: number;
};

export function planFromEntitlementIds(entitlementIds: readonly string[]): Plan {
  const ids = new Set(entitlementIds);
  if (ids.has(REVENUECAT_ENTITLEMENTS.max)) return 'max';
  if (ids.has(REVENUECAT_ENTITLEMENTS.pro)) return 'pro';
  return 'free';
}

export function providerFromStore(store: string | undefined): SubscriptionProvider {
  if (store === 'APP_STORE' || store === 'MAC_APP_STORE') return 'app_store';
  if (store === 'PLAY_STORE') return 'play_store';
  return 'revenuecat';
}

export function statusFromRevenueCatEvent(
  eventType: string | undefined,
  plan: Plan,
): SubscriptionStatus {
  switch (eventType) {
    case 'EXPIRATION':
    case 'REFUND':
      return 'expired';
    case 'BILLING_ISSUE':
      return 'past_due';
    case 'CANCELLATION':
      return 'cancelled';
    case 'INITIAL_PURCHASE':
    case 'RENEWAL':
    case 'UNCANCELLATION':
    case 'PRODUCT_CHANGE':
    case 'SUBSCRIPTION_EXTENDED':
    case 'NON_RENEWING_PURCHASE':
      return plan === 'free' ? 'expired' : 'active';
    default:
      return plan === 'free' ? 'expired' : 'active';
  }
}

export function resolveSyncedSubscription(input: SubscriptionSyncInput) {
  const now = input.now ?? Date.now();
  const eventType = input.eventType;
  const revokeImmediately = eventType === 'EXPIRATION' || eventType === 'REFUND';
  const plan = revokeImmediately ? 'free' : planFromEntitlementIds(input.entitlementIds);
  const status = statusFromRevenueCatEvent(eventType, plan);

  return {
    plan: status === 'expired' ? ('free' as const) : plan,
    status,
    provider: providerFromStore(input.store),
    providerCustomerId: String(input.userId),
    providerSubscriptionId: input.productId,
    currentPeriodStart: input.purchasedAtMs,
    currentPeriodEnd: input.expirationAtMs,
    updatedAt: now,
  };
}

export async function applySubscriptionSync(ctx: MutationCtx, input: SubscriptionSyncInput) {
  const patch = resolveSyncedSubscription(input);
  const existing = await ctx.db
    .query('subscriptions')
    .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', input.userId))
    .unique();

  if (!existing) {
    const id = await ctx.db.insert('subscriptions', {
      userId: input.userId,
      ...patch,
    });
    return { subscriptionId: id, ...patch, created: true as const };
  }

  await ctx.db.patch(existing._id, patch);
  return { subscriptionId: existing._id, ...patch, created: false as const };
}

export type RevenueCatWebhookPayload = {
  api_version?: string;
  event?: {
    type?: string;
    app_user_id?: string;
    entitlement_ids?: string[] | null;
    product_id?: string;
    expiration_at_ms?: number;
    purchased_at_ms?: number;
    store?: string;
  };
};

export function parseRevenueCatWebhook(payload: unknown): RevenueCatWebhookPayload | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  return payload as RevenueCatWebhookPayload;
}
