import type { Id } from '../_generated/dataModel';

import {
  evaluateRevenueCatSync,
  hasOnlyUnknownEntitlements,
  parseRevenueCatWebhook,
  planFromEntitlementIds,
  providerFromStore,
  resolveSyncedSubscription,
  statusFromRevenueCatEvent,
} from './subscriptionSyncService';

const userId = 'users_revenuecat_1' as Id<'users'>;

describe('subscriptionSyncService', () => {
  it('maps entitlement identifiers with max winning ties', () => {
    expect(planFromEntitlementIds(['pro', 'max'])).toBe('max');
    expect(planFromEntitlementIds(['pro'])).toBe('pro');
    expect(planFromEntitlementIds([])).toBe('free');
  });

  it('maps store providers and event statuses', () => {
    expect(providerFromStore('APP_STORE')).toBe('app_store');
    expect(providerFromStore('PLAY_STORE')).toBe('play_store');
    expect(providerFromStore('PROMOTIONAL')).toBe('revenuecat');
    expect(statusFromRevenueCatEvent('EXPIRATION', 'pro')).toBe('expired');
    expect(statusFromRevenueCatEvent('BILLING_ISSUE', 'pro')).toBe('past_due');
    expect(statusFromRevenueCatEvent('CANCELLATION', 'pro')).toBe('cancelled');
    expect(statusFromRevenueCatEvent('INITIAL_PURCHASE', 'max')).toBe('active');
  });

  it('resolves purchase sync patches and expiration downgrades', () => {
    const purchased = resolveSyncedSubscription({
      userId,
      entitlementIds: ['pro'],
      productId: 'evo_pro_monthly',
      purchasedAtMs: 100,
      expirationAtMs: 200,
      store: 'APP_STORE',
      eventType: 'INITIAL_PURCHASE',
      now: 150,
    });
    expect(purchased).toMatchObject({
      plan: 'pro',
      status: 'active',
      provider: 'app_store',
      providerSubscriptionId: 'evo_pro_monthly',
      currentPeriodStart: 100,
      currentPeriodEnd: 200,
      updatedAt: 150,
    });

    const expired = resolveSyncedSubscription({
      userId,
      entitlementIds: ['pro'],
      eventType: 'EXPIRATION',
      now: 300,
    });
    expect(expired).toMatchObject({ plan: 'free', status: 'expired' });
  });

  it('rejects non-object webhook payloads', () => {
    expect(parseRevenueCatWebhook(null)).toBeNull();
    expect(parseRevenueCatWebhook('nope')).toBeNull();
    expect(parseRevenueCatWebhook({ event: { type: 'INITIAL_PURCHASE' } })).toEqual({
      event: { type: 'INITIAL_PURCHASE' },
    });
  });

  it('flags entitlement lists that contain only unrecognized ids', () => {
    expect(hasOnlyUnknownEntitlements([])).toBe(false);
    expect(hasOnlyUnknownEntitlements(['pro'])).toBe(false);
    expect(hasOnlyUnknownEntitlements(['pro', 'mystery'])).toBe(false);
    expect(hasOnlyUnknownEntitlements(['mystery'])).toBe(true);
  });

  describe('evaluateRevenueCatSync', () => {
    const base = {
      userId,
      entitlementIds: ['pro'],
      eventType: 'INITIAL_PURCHASE',
      eventId: 'evt_1',
      eventTimestampMs: 1_000,
    };

    it('applies a fresh event when there is no watermark yet', () => {
      const decision = evaluateRevenueCatSync(base, null);
      expect(decision).toMatchObject({ apply: true, patch: { plan: 'pro', status: 'active' } });
    });

    it('skips an exact replay of the last-applied event id', () => {
      const decision = evaluateRevenueCatSync(base, {
        lastRevenueCatEventId: 'evt_1',
        lastRevenueCatEventTimestampMs: 1_000,
      });
      expect(decision).toEqual({ apply: false, reason: 'duplicate_event' });
    });

    it('skips an event timestamped before the last-applied one', () => {
      const decision = evaluateRevenueCatSync(
        { ...base, eventId: 'evt_0', eventTimestampMs: 500 },
        { lastRevenueCatEventId: 'evt_1', lastRevenueCatEventTimestampMs: 1_000 },
      );
      expect(decision).toEqual({ apply: false, reason: 'stale_event' });
    });

    it('applies a newer event even if the id differs from the watermark', () => {
      const decision = evaluateRevenueCatSync(
        { ...base, eventId: 'evt_2', eventTimestampMs: 2_000 },
        { lastRevenueCatEventId: 'evt_1', lastRevenueCatEventTimestampMs: 1_000 },
      );
      expect(decision.apply).toBe(true);
    });

    it('no-ops an unrecognized entitlement instead of downgrading to free', () => {
      const decision = evaluateRevenueCatSync({ ...base, entitlementIds: ['mystery_tier'] }, null);
      expect(decision).toEqual({ apply: false, reason: 'unknown_entitlement' });
    });

    it('still revokes on EXPIRATION/REFUND even with an unrecognized entitlement id', () => {
      const decision = evaluateRevenueCatSync(
        { ...base, entitlementIds: ['mystery_tier'], eventType: 'EXPIRATION' },
        null,
      );
      expect(decision).toMatchObject({ apply: true, patch: { plan: 'free', status: 'expired' } });
    });
  });
});
