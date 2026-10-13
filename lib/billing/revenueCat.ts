import { Platform } from 'react-native';
import type { CustomerInfo, PurchasesPackage } from '@revenuecat/purchases-typescript-internal';

import type { Plan } from '@/convex/lib/entitlements';
import { env } from '@/lib/env';

import { FALLBACK_PLAN_PRICES, REVENUECAT_PACKAGES } from './config';
import { isPaidPlan, planFromEntitlementIds } from './planMapping';
import type {
  BillingAvailability,
  BillingOfferings,
  CustomerEntitlementSnapshot,
  PlanOffering,
  PurchaseOutcome,
} from './types';

type PurchasesApi = typeof import('react-native-purchases').default;

let configured = false;
let purchases: PurchasesApi | null = null;

function getApiKey() {
  if (Platform.OS === 'ios') return env.revenueCatIosApiKey;
  if (Platform.OS === 'android') return env.revenueCatAndroidApiKey;
  return '';
}

export function getBillingAvailability(): BillingAvailability {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    return { status: 'unavailable', reason: 'unsupported_platform' };
  }
  if (!getApiKey()) {
    return { status: 'unavailable', reason: 'missing_api_key' };
  }
  return { status: 'ready' };
}

/** Upsells must stay hidden when the build cannot actually sell a plan. */
export function isBillingEnabled() {
  return getBillingAvailability().status === 'ready';
}

async function loadPurchases(): Promise<PurchasesApi | null> {
  const availability = getBillingAvailability();
  if (availability.status !== 'ready') return null;
  if (purchases) return purchases;
  const mod = await import('react-native-purchases');
  purchases = mod.default;
  return purchases;
}

export async function ensureBillingConfigured(appUserId?: string): Promise<boolean> {
  const Purchases = await loadPurchases();
  if (!Purchases) return false;

  const apiKey = getApiKey();
  if (!configured) {
    Purchases.configure({
      apiKey,
      appUserID: appUserId,
    });
    configured = true;
    return true;
  }

  if (appUserId) {
    await Purchases.logIn(appUserId);
  }
  return true;
}

function snapshotFromCustomerInfo(info: CustomerInfo): CustomerEntitlementSnapshot {
  const active = Object.values(info.entitlements.active);
  const entitlementIds = active.map((entry) => entry.identifier);
  const primary = active[0];
  return {
    entitlementIds,
    productId: primary?.productIdentifier,
    expirationAtMs: primary?.expirationDate ? Date.parse(primary.expirationDate) : undefined,
    purchasedAtMs: primary?.latestPurchaseDate ? Date.parse(primary.latestPurchaseDate) : undefined,
    store: primary?.store,
  };
}

function offeringForPackage(
  plan: Exclude<Plan, 'free'>,
  pkg: PurchasesPackage | undefined,
): PlanOffering | undefined {
  if (!pkg) return undefined;
  return {
    plan,
    packageIdentifier: pkg.identifier,
    productIdentifier: pkg.product.identifier,
    priceString: pkg.product.priceString,
    title: pkg.product.title,
  };
}

export async function getBillingOfferings(appUserId?: string): Promise<BillingOfferings> {
  const ready = await ensureBillingConfigured(appUserId);
  if (!ready || !purchases) {
    return { available: false, plans: {} };
  }

  const offerings = await purchases.getOfferings();
  const current = offerings.current;
  if (!current) {
    return { available: false, plans: {} };
  }

  const byId = new Map<string, PurchasesPackage>(
    current.availablePackages.map((pkg: PurchasesPackage) => [pkg.identifier, pkg]),
  );
  const plans: BillingOfferings['plans'] = {};
  const pro = offeringForPackage('pro', byId.get(REVENUECAT_PACKAGES.pro));
  const max = offeringForPackage('max', byId.get(REVENUECAT_PACKAGES.max));
  if (pro) plans.pro = pro;
  if (max) plans.max = max;

  return {
    available: Boolean(pro || max),
    plans,
  };
}

export function fallbackPriceForPlan(plan: Plan): string {
  return FALLBACK_PLAN_PRICES[plan];
}

export async function purchasePlan(plan: Plan, appUserId?: string): Promise<PurchaseOutcome> {
  if (!isPaidPlan(plan)) {
    return { ok: false, code: 'no_package', message: 'Free plan does not require a purchase.' };
  }

  const ready = await ensureBillingConfigured(appUserId);
  if (!ready || !purchases) {
    return {
      ok: false,
      code: 'unavailable',
      message: 'RevenueCat is not configured for this build.',
    };
  }

  const offerings = await purchases.getOfferings();
  const pkg = offerings.current?.availablePackages.find(
    (entry: PurchasesPackage) => entry.identifier === REVENUECAT_PACKAGES[plan],
  );
  if (!pkg) {
    return {
      ok: false,
      code: 'no_package',
      message: `No RevenueCat package "${REVENUECAT_PACKAGES[plan]}" is available in the current offering.`,
    };
  }

  try {
    const result = await purchases.purchasePackage(pkg);
    const snapshot = snapshotFromCustomerInfo(result.customerInfo);
    return {
      ok: true,
      plan: planFromEntitlementIds(snapshot.entitlementIds),
      snapshot,
    };
  } catch (error) {
    const purchasesError = error as { userCancelled?: boolean; message?: string };
    if (purchasesError.userCancelled) {
      return { ok: false, code: 'cancelled', message: 'Purchase cancelled.' };
    }
    return {
      ok: false,
      code: 'failed',
      message: purchasesError.message ?? 'Purchase failed.',
    };
  }
}

export async function restorePurchases(appUserId?: string): Promise<PurchaseOutcome> {
  const ready = await ensureBillingConfigured(appUserId);
  if (!ready || !purchases) {
    return {
      ok: false,
      code: 'unavailable',
      message: 'RevenueCat is not configured for this build.',
    };
  }

  try {
    const info = await purchases.restorePurchases();
    const snapshot = snapshotFromCustomerInfo(info);
    return {
      ok: true,
      plan: planFromEntitlementIds(snapshot.entitlementIds),
      snapshot,
    };
  } catch (error) {
    const purchasesError = error as { message?: string };
    return {
      ok: false,
      code: 'failed',
      message: purchasesError.message ?? 'Restore failed.',
    };
  }
}

/** Test-only reset so unit tests can reconfigure the singleton. */
export function __resetBillingStateForTests() {
  configured = false;
  purchases = null;
}
