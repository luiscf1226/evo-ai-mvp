import type { Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import { isPlanUpgrade, type Plan } from '../lib/entitlements';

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
  eventId?: string;
  eventTimestampMs?: number;
  now?: number;
  /** Webhook events may elevate plan; client snapshots may only refresh or downgrade. */
  source?: 'webhook' | 'client';
};

/** Existing per-user webhook watermark, read before applying a new event. */
export type RevenueCatSyncWatermark = {
  lastRevenueCatEventId?: string;
  lastRevenueCatEventTimestampMs?: number;
} | null;

const KNOWN_REVENUECAT_ENTITLEMENTS = new Set<string>(Object.values(REVENUECAT_ENTITLEMENTS));

/** True when the event names at least one entitlement and none of them are ones we recognize. */
export function hasOnlyUnknownEntitlements(entitlementIds: readonly string[]): boolean {
  return (
    entitlementIds.length > 0 &&
    entitlementIds.every((id) => !KNOWN_REVENUECAT_ENTITLEMENTS.has(id))
  );
}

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

export type RevenueCatSkipReason =
  'duplicate_event' | 'stale_event' | 'unknown_entitlement' | 'client_upgrade_blocked';

export type RevenueCatSyncDecision =
  | { apply: true; patch: ReturnType<typeof resolveSyncedSubscription> }
  | { apply: false; reason: RevenueCatSkipReason };

/**
 * Pure classification of a RevenueCat event against the subscription's current watermark.
 * Kept separate from `resolveSyncedSubscription` (and from the `ctx.db` read/write below) so
 * idempotency, ordering, and unknown-entitlement handling are unit-testable without a DB.
 */
export function evaluateRevenueCatSync(
  input: SubscriptionSyncInput,
  existing: RevenueCatSyncWatermark,
): RevenueCatSyncDecision {
  if (input.eventId !== undefined && existing?.lastRevenueCatEventId === input.eventId) {
    return { apply: false, reason: 'duplicate_event' };
  }
  if (
    input.eventTimestampMs !== undefined &&
    existing?.lastRevenueCatEventTimestampMs !== undefined &&
    input.eventTimestampMs < existing.lastRevenueCatEventTimestampMs
  ) {
    return { apply: false, reason: 'stale_event' };
  }

  const revokeImmediately = input.eventType === 'EXPIRATION' || input.eventType === 'REFUND';
  if (!revokeImmediately && hasOnlyUnknownEntitlements(input.entitlementIds)) {
    return { apply: false, reason: 'unknown_entitlement' };
  }

  return { apply: true, patch: resolveSyncedSubscription(input) };
}

export async function applySubscriptionSync(ctx: MutationCtx, input: SubscriptionSyncInput) {
  const existing = await ctx.db
    .query('subscriptions')
    .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', input.userId))
    .unique();

  if (input.source === 'client') {
    const currentPlan = existing?.plan ?? ('free' as const);
    const incomingPlan = planFromEntitlementIds(input.entitlementIds);
    if (isPlanUpgrade(currentPlan, incomingPlan)) {
      return {
        subscriptionId: existing?._id,
        plan: currentPlan,
        status: existing?.status ?? ('active' as const),
        applied: false as const,
        reason: 'client_upgrade_blocked' as const,
      };
    }
  }

  const decision = evaluateRevenueCatSync(input, existing);

  if (!decision.apply) {
    if (decision.reason === 'unknown_entitlement') {
      console.warn('revenuecat_unknown_entitlement', {
        userId: input.userId,
        entitlementIds: input.entitlementIds,
        eventType: input.eventType,
      });
    }
    return {
      subscriptionId: existing?._id,
      plan: existing?.plan ?? ('free' as const),
      status: existing?.status ?? ('active' as const),
      applied: false as const,
      reason: decision.reason,
    };
  }

  const patch = {
    ...decision.patch,
    lastRevenueCatEventId: input.eventId ?? existing?.lastRevenueCatEventId,
    lastRevenueCatEventTimestampMs:
      input.eventTimestampMs ?? existing?.lastRevenueCatEventTimestampMs,
  };

  if (!existing) {
    const id = await ctx.db.insert('subscriptions', {
      userId: input.userId,
      ...patch,
    });
    return { subscriptionId: id, ...patch, created: true as const, applied: true as const };
  }

  await ctx.db.patch(existing._id, patch);
  return {
    subscriptionId: existing._id,
    ...patch,
    created: false as const,
    applied: true as const,
  };
}

export type RevenueCatWebhookPayload = {
  api_version?: string;
  event?: {
    id?: string;
    type?: string;
    app_user_id?: string;
    entitlement_ids?: string[] | null;
    product_id?: string;
    expiration_at_ms?: number;
    purchased_at_ms?: number;
    event_timestamp_ms?: number;
    store?: string;
  };
};

export function parseRevenueCatWebhook(payload: unknown): RevenueCatWebhookPayload | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  return payload as RevenueCatWebhookPayload;
}
