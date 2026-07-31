import { ConvexError } from 'convex/values';

import type { Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';

export type Plan = 'free' | 'pro' | 'max';
export type EntitlementPeriod = 'concurrent' | 'day' | 'week' | 'month' | 'goal';

export type EntitlementQuota = {
  allowance: number;
  period: EntitlementPeriod;
  advanced: boolean;
};

export type PlanLimits = {
  activeGoals: EntitlementQuota;
  aiActions: EntitlementQuota;
  petMessages: EntitlementQuota;
  morningCheckIns: EntitlementQuota;
  nightReflections: EntitlementQuota;
  planRegenerations: EntitlementQuota;
  coinEarnings: EntitlementQuota;
};

export type EntitlementKey = keyof PlanLimits;

export const PLAN_LIMITS = {
  free: {
    activeGoals: { allowance: 2, period: 'concurrent', advanced: false },
    aiActions: { allowance: 20, period: 'month', advanced: false },
    petMessages: { allowance: 5, period: 'week', advanced: false },
    morningCheckIns: { allowance: 3, period: 'week', advanced: false },
    nightReflections: { allowance: 3, period: 'week', advanced: false },
    planRegenerations: { allowance: 1, period: 'goal', advanced: false },
    coinEarnings: { allowance: 150, period: 'week', advanced: false },
  },
  pro: {
    activeGoals: { allowance: 8, period: 'concurrent', advanced: false },
    aiActions: { allowance: 120, period: 'month', advanced: false },
    petMessages: { allowance: 60, period: 'month', advanced: false },
    morningCheckIns: { allowance: 1, period: 'day', advanced: false },
    nightReflections: { allowance: 1, period: 'day', advanced: false },
    planRegenerations: { allowance: 10, period: 'month', advanced: false },
    coinEarnings: { allowance: 500, period: 'week', advanced: false },
  },
  max: {
    activeGoals: { allowance: 20, period: 'concurrent', advanced: false },
    aiActions: { allowance: 400, period: 'month', advanced: false },
    petMessages: { allowance: 200, period: 'month', advanced: false },
    morningCheckIns: { allowance: 1, period: 'day', advanced: true },
    nightReflections: { allowance: 1, period: 'day', advanced: true },
    planRegenerations: { allowance: 30, period: 'month', advanced: false },
    coinEarnings: { allowance: 1200, period: 'week', advanced: false },
  },
} as const satisfies Record<Plan, PlanLimits>;

type DatabaseContext = Pick<QueryCtx | MutationCtx, 'db'>;

export function getPlanLimits(plan: Plan): PlanLimits {
  return PLAN_LIMITS[plan];
}

export async function getCurrentPlan(ctx: DatabaseContext, userId: Id<'users'>): Promise<Plan> {
  const subscriptions = await ctx.db
    .query('subscriptions')
    .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
    .collect();
  const current = subscriptions
    .filter((subscription) => ['active', 'trialing'].includes(subscription.status))
    .sort((left, right) => right.updatedAt - left.updatedAt)[0];

  return current?.plan ?? 'free';
}

export function assertUsageWithinLimit(
  plan: Plan,
  entitlement: EntitlementKey,
  currentUsage: number,
  requestedUnits = 1,
) {
  if (
    !Number.isInteger(currentUsage) ||
    currentUsage < 0 ||
    !Number.isInteger(requestedUnits) ||
    requestedUnits <= 0
  ) {
    throw new ConvexError({ code: 'INVALID_ENTITLEMENT_USAGE' });
  }

  const quota = getPlanLimits(plan)[entitlement];

  if (currentUsage + requestedUnits > quota.allowance) {
    throw new ConvexError({
      code: 'ENTITLEMENT_LIMIT_REACHED',
      entitlement,
      plan,
      allowance: quota.allowance,
      period: quota.period,
    });
  }

  return { plan, entitlement, quota, remaining: quota.allowance - currentUsage - requestedUnits };
}

/**
 * Server-side guard for mutations/actions that consume a metered capability.
 * Callers supply usage calculated from authoritative backend data.
 */
export async function requireEntitlement(
  ctx: DatabaseContext,
  userId: Id<'users'>,
  entitlement: EntitlementKey,
  currentUsage: number,
  requestedUnits = 1,
) {
  const plan = await getCurrentPlan(ctx, userId);
  return assertUsageWithinLimit(plan, entitlement, currentUsage, requestedUnits);
}
