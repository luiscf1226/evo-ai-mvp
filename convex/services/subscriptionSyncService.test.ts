import type { Id } from '../_generated/dataModel';

import {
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
});
