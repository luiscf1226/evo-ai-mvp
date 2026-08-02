import type { Plan } from '@/convex/lib/entitlements';

import { REVENUECAT_ENTITLEMENTS } from './config';

/**
 * Maps RevenueCat entitlement identifiers to the app's Free/Pro/Max plan.
 * Max wins when both entitlements are active.
 */
export function planFromEntitlementIds(entitlementIds: readonly string[]): Plan {
  const ids = new Set(entitlementIds);
  if (ids.has(REVENUECAT_ENTITLEMENTS.max)) return 'max';
  if (ids.has(REVENUECAT_ENTITLEMENTS.pro)) return 'pro';
  return 'free';
}

export function isPaidPlan(plan: Plan): plan is 'pro' | 'max' {
  return plan === 'pro' || plan === 'max';
}
