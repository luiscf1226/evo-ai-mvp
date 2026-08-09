import { Platform } from 'react-native';

import { displayPriceForPlan, FALLBACK_PLAN_PRICES, REVENUECAT_PACKAGES } from './config';
import { isPaidPlan, planFromEntitlementIds } from './planMapping';
import {
  __resetBillingStateForTests,
  fallbackPriceForPlan,
  getBillingAvailability,
  purchasePlan,
  restorePurchases,
} from './revenueCat';

describe('billing plan mapping', () => {
  it('prefers max when both entitlements are active', () => {
    expect(planFromEntitlementIds(['pro', 'max'])).toBe('max');
    expect(planFromEntitlementIds(['pro'])).toBe('pro');
    expect(planFromEntitlementIds([])).toBe('free');
    expect(isPaidPlan('max')).toBe(true);
    expect(isPaidPlan('free')).toBe(false);
  });

  it('exposes package identifiers and fallback prices for the paywall', () => {
    expect(REVENUECAT_PACKAGES).toEqual({ pro: 'pro_monthly', max: 'max_monthly' });
    expect(fallbackPriceForPlan('pro')).toBe(FALLBACK_PLAN_PRICES.pro);
  });

  it('labels fallback store prices as estimates and prefers live StoreKit strings', () => {
    expect(displayPriceForPlan('free')).toBe('Gratis');
    expect(displayPriceForPlan('pro')).toBe('$7.99/mes (estimado)');
    expect(displayPriceForPlan('max', '$14.99')).toBe('$14.99');
    expect(displayPriceForPlan('pro', '  ')).toBe('$7.99/mes (estimado)');
  });
});

describe('billing availability', () => {
  const originalIos = process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY;
  const originalAndroid = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY;

  afterEach(() => {
    if (originalIos === undefined) delete process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY;
    else process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY = originalIos;
    if (originalAndroid === undefined) delete process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY;
    else process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY = originalAndroid;
    __resetBillingStateForTests();
    jest.resetModules();
  });

  it('reports missing API keys on native platforms', () => {
    delete process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY;
    delete process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY;
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const billing = require('./revenueCat') as typeof import('./revenueCat');
    const availability = billing.getBillingAvailability();
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      expect(availability).toEqual({ status: 'unavailable', reason: 'missing_api_key' });
    } else {
      expect(availability).toEqual({ status: 'unavailable', reason: 'unsupported_platform' });
    }
  });

  it('returns an explicit unavailable purchase result without configuring the SDK', async () => {
    delete process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY;
    delete process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY;
    await expect(purchasePlan('pro')).resolves.toMatchObject({
      ok: false,
      code: 'unavailable',
    });
    await expect(restorePurchases()).resolves.toMatchObject({
      ok: false,
      code: 'unavailable',
    });
    expect(getBillingAvailability().status).toBe('unavailable');
  });
});
