import { getAuthUserId } from '@convex-dev/auth/server';
import { v } from 'convex/values';

import { internalQuery, query } from './_generated/server';
import {
  PLAN_LIMITS,
  assertUsageWithinLimit,
  getCurrentPlan,
  getPlanLimits,
  type Plan,
} from './lib/entitlements';
import { planValidator } from './validators';

const subscriptionStatusValidator = v.union(
  v.literal('active'),
  v.literal('trialing'),
  v.literal('past_due'),
  v.literal('cancelled'),
  v.literal('expired'),
);

const subscriptionProviderValidator = v.union(
  v.literal('revenuecat'),
  v.literal('app_store'),
  v.literal('play_store'),
  v.literal('manual'),
);

const quotaValidator = v.object({
  allowance: v.number(),
  period: v.union(
    v.literal('concurrent'),
    v.literal('day'),
    v.literal('week'),
    v.literal('month'),
    v.literal('goal'),
  ),
  advanced: v.boolean(),
});

const limitsValidator = v.object({
  activeGoals: quotaValidator,
  aiActions: quotaValidator,
  petMessages: quotaValidator,
  morningCheckIns: quotaValidator,
  nightReflections: quotaValidator,
  planRegenerations: quotaValidator,
  coinEarnings: quotaValidator,
});

async function requireCurrentUserId(ctx: Parameters<typeof getAuthUserId>[0]) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new Error('AUTH_REQUIRED');
  return userId;
}

export const getCurrentSubscription = query({
  args: {},
  returns: v.object({
    plan: planValidator,
    status: subscriptionStatusValidator,
    provider: subscriptionProviderValidator,
    currentPeriodStart: v.optional(v.number()),
    currentPeriodEnd: v.optional(v.number()),
    isFallback: v.boolean(),
  }),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const subscriptions = await ctx.db
      .query('subscriptions')
      .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
      .collect();
    const current = subscriptions
      .filter((subscription) => ['active', 'trialing'].includes(subscription.status))
      .sort((left, right) => right.updatedAt - left.updatedAt)[0];

    if (!current) {
      return {
        plan: 'free' as const,
        status: 'active' as const,
        provider: 'manual' as const,
        isFallback: true,
      };
    }

    return {
      plan: current.plan,
      status: current.status,
      provider: current.provider,
      currentPeriodStart: current.currentPeriodStart,
      currentPeriodEnd: current.currentPeriodEnd,
      isFallback: false,
    };
  },
});

export const getEntitlements = query({
  args: {},
  returns: v.object({
    plan: planValidator,
    limits: limitsValidator,
  }),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const plan = await getCurrentPlan(ctx, userId);
    return { plan, limits: getPlanLimits(plan) };
  },
});

const expectedMatrix = {
  free: [
    '2:concurrent:standard',
    '20:month:standard',
    '5:week:standard',
    '3:week:standard',
    '3:week:standard',
    '1:goal:standard',
    '150:week:standard',
  ],
  pro: [
    '8:concurrent:standard',
    '120:month:standard',
    '60:month:standard',
    '1:day:standard',
    '1:day:standard',
    '10:month:standard',
    '500:week:standard',
  ],
  max: [
    '20:concurrent:standard',
    '400:month:standard',
    '200:month:standard',
    '1:day:advanced',
    '1:day:advanced',
    '30:month:standard',
    '1200:week:standard',
  ],
} satisfies Record<Plan, string[]>;

/** Trusted CLI smoke test for the complete plan matrix and quota boundaries. */
export const verifyPlanMatrix = internalQuery({
  args: {},
  returns: v.object({
    verified: v.boolean(),
    plans: v.array(planValidator),
    quotasChecked: v.number(),
  }),
  handler: async () => {
    const plans: Plan[] = ['free', 'pro', 'max'];
    const keys = Object.keys(PLAN_LIMITS.free) as (keyof typeof PLAN_LIMITS.free)[];
    let quotasChecked = 0;

    for (const plan of plans) {
      const limits = getPlanLimits(plan);
      const signature = keys.map((key) => {
        const quota = limits[key];
        return `${quota.allowance}:${quota.period}:${quota.advanced ? 'advanced' : 'standard'}`;
      });
      if (JSON.stringify(signature) !== JSON.stringify(expectedMatrix[plan])) {
        throw new Error(`ENTITLEMENT_MATRIX_MISMATCH:${plan}`);
      }

      for (const key of keys) {
        const quota = limits[key];
        const boundary = assertUsageWithinLimit(plan, key, quota.allowance - 1, 1);
        if (boundary.remaining !== 0) {
          throw new Error(`ENTITLEMENT_BOUNDARY_MISMATCH:${plan}:${key}`);
        }

        let rejected = false;
        try {
          assertUsageWithinLimit(plan, key, quota.allowance, 1);
        } catch {
          rejected = true;
        }
        if (!rejected) {
          throw new Error(`ENTITLEMENT_OVERAGE_ACCEPTED:${plan}:${key}`);
        }
        quotasChecked += 1;
      }
    }

    return { verified: true, plans, quotasChecked };
  },
});
