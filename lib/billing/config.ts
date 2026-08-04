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
