import type { Plan } from '@/convex/lib/entitlements';

/**
 * RevenueCat dashboard identifiers. These must match the entitlements/packages
 * created in the RevenueCat project before sandbox purchases can succeed.
 */
export const REVENUECAT_ENTITLEMENTS = {
  pro: 'pro',
  max: 'max',
} as const;

/** Package identifiers expected inside the current offering. */
export const REVENUECAT_PACKAGES: Record<Exclude<Plan, 'free'>, string> = {
  pro: 'pro_monthly',
  max: 'max_monthly',
};

/** Fallback copy shown when store offerings are unavailable. */
export const FALLBACK_PLAN_PRICES: Record<Plan, string> = {
  free: 'Gratis',
  pro: '$7.99/mes',
  max: '$14.99/mes',
};

/**
 * Price string for the paywall. Live StoreKit/Play Billing strings win; otherwise
 * fallback prices are labeled as estimates so reviewers never see fake readiness.
 */
export function displayPriceForPlan(plan: Plan, storePrice?: string): string {
  if (plan === 'free') {
    return FALLBACK_PLAN_PRICES.free;
  }
  if (storePrice && storePrice.trim().length > 0) {
    return storePrice;
  }
  return `${FALLBACK_PLAN_PRICES[plan]} (estimado)`;
}
