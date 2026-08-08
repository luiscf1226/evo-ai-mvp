import { ConvexError } from 'convex/values';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';

export type Plan = 'free' | 'pro' | 'max';

const PLAN_RANK: Record<Plan, number> = {
  free: 0,
  pro: 1,
  max: 2,
};

export function planRank(plan: Plan): number {
  return PLAN_RANK[plan];
}

export function isPlanUpgrade(from: Plan, to: Plan): boolean {
  return planRank(to) > planRank(from);
}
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

/** Model IDs are exact strings from the claude-api skill — no date suffixes. */
export const AI_MODEL_IDS = {
  haiku: 'claude-haiku-4-5',
  sonnet: 'claude-sonnet-5',
} as const;

/**
 * Per-model USD rates per million tokens, kept next to the model mapping so both are
 * updated together. Sonnet 5 has introductory pricing through 2026-08-31; these are the
 * standard rates so cost doesn't silently understate once the intro window ends.
 */
export const AI_MODEL_RATES_USD_PER_MTOK: Record<string, { input: number; output: number }> = {
  [AI_MODEL_IDS.haiku]: { input: 1, output: 5 },
  [AI_MODEL_IDS.sonnet]: { input: 3, output: 15 },
};

export type AIModelActionType = Doc<'aiUsage'>['actionType'];

/** Structured/high-value actions that get Sonnet 5 on Pro/Max. Everything else — including
 * pet chat on every tier — stays on Haiku 4.5. */
const SONNET_ELIGIBLE_ACTIONS = new Set<AIModelActionType>([
  'plan_generation',
  'plan_regeneration',
  'morning_checkin',
  'night_reflection',
]);

export function resolveAIModel(plan: Plan, actionType: AIModelActionType): string {
  if ((plan === 'pro' || plan === 'max') && SONNET_ELIGIBLE_ACTIONS.has(actionType)) {
    return AI_MODEL_IDS.sonnet;
  }
  return AI_MODEL_IDS.haiku;
}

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
