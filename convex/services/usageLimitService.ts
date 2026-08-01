import { ConvexError } from 'convex/values';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import {
  getCurrentPlan,
  getPlanLimits,
  type EntitlementKey,
  type EntitlementPeriod,
  type Plan,
} from '../lib/entitlements';
import { getUsagePeriodStart } from '../lib/timeWindows';

export type AIActionType = Doc<'aiUsage'>['actionType'];
type ReadContext = Pick<QueryCtx | MutationCtx, 'db'>;

const AI_ACTION_CREDIT_COSTS: Record<Exclude<AIActionType, 'speech_to_text'>, number> = {
  coach_message: 1,
  morning_checkin: 1,
  night_reflection: 1,
  plan_regeneration: 3,
  weekly_summary: 3,
  challenge_generation: 3,
  plan_generation: 8,
  monthly_analysis: 8,
};

const ACTION_ENTITLEMENTS: Partial<Record<AIActionType, EntitlementKey>> = {
  coach_message: 'petMessages',
  morning_checkin: 'morningCheckIns',
  night_reflection: 'nightReflections',
  plan_regeneration: 'planRegenerations',
};

const countedStatuses = new Set<Doc<'aiUsage'>['status']>(['reserved', 'succeeded']);

export function getAIActionCreditCost(actionType: AIActionType, durationSeconds?: number) {
  if (actionType !== 'speech_to_text') {
    return AI_ACTION_CREDIT_COSTS[actionType];
  }

  const seconds = durationSeconds ?? 1;
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 60 * 60) {
    throw new ConvexError({ code: 'INVALID_VOICE_DURATION' });
  }

  return Math.max(1, Math.ceil(seconds / 60));
}

async function getUserTimezone(ctx: ReadContext, userId: Id<'users'>) {
  const profile = await ctx.db
    .query('profiles')
    .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
    .unique();
  return profile?.timezone ?? 'UTC';
}

async function getCountedAIUsage(
  ctx: ReadContext,
  userId: Id<'users'>,
  start: number,
  actionType?: AIActionType,
) {
  const usage = actionType
    ? await ctx.db
        .query('aiUsage')
        .withIndex('by_userId_and_actionType_and_createdAt', (queryBuilder) =>
          queryBuilder.eq('userId', userId).eq('actionType', actionType).gte('createdAt', start),
        )
        .collect()
    : await ctx.db
        .query('aiUsage')
        .withIndex('by_userId_and_createdAt', (queryBuilder) =>
          queryBuilder.eq('userId', userId).gte('createdAt', start),
        )
        .collect();

  return usage.filter((entry) => countedStatuses.has(entry.status));
}

function getPeriodStart(now: number, period: EntitlementPeriod, timezone: string) {
  if (period === 'day' || period === 'week' || period === 'month') {
    return getUsagePeriodStart(now, period, timezone);
  }
  return 0;
}

async function getActionQuotaUsage(
  ctx: ReadContext,
  userId: Id<'users'>,
  actionType: AIActionType,
  plan: Plan,
  timezone: string,
  now: number,
  goalId?: Id<'goals'>,
) {
  const entitlement = ACTION_ENTITLEMENTS[actionType];
  if (!entitlement) return null;

  const quota = getPlanLimits(plan)[entitlement];
  if (quota.period === 'goal' && !goalId) {
    return { entitlement, quota, used: 0, remaining: quota.allowance, requiresGoal: true };
  }

  const usage = await getCountedAIUsage(
    ctx,
    userId,
    getPeriodStart(now, quota.period, timezone),
    actionType,
  );
  const scopedUsage =
    quota.period === 'goal' ? usage.filter((entry) => entry.goalId === goalId) : usage;
  const used = scopedUsage.length;

  return {
    entitlement,
    quota,
    used,
    remaining: Math.max(quota.allowance - used, 0),
    requiresGoal: false,
  };
}

export type CanUseAIOptions = {
  durationSeconds?: number;
  goalId?: Id<'goals'>;
  now?: number;
};

export async function canUseAI(
  ctx: ReadContext,
  userId: Id<'users'>,
  actionType: AIActionType,
  options: CanUseAIOptions = {},
) {
  const now = options.now ?? Date.now();
  const [plan, timezone] = await Promise.all([
    getCurrentPlan(ctx, userId),
    getUserTimezone(ctx, userId),
  ]);
  const creditCost = getAIActionCreditCost(actionType, options.durationSeconds);
  const creditQuota = getPlanLimits(plan).aiActions;
  const monthStart = getUsagePeriodStart(now, 'month', timezone);
  const monthlyUsage = await getCountedAIUsage(ctx, userId, monthStart);
  const creditsUsed = monthlyUsage.reduce((total, entry) => total + entry.creditCost, 0);
  const creditsRemaining = Math.max(creditQuota.allowance - creditsUsed, 0);

  if (creditsUsed + creditCost > creditQuota.allowance) {
    return {
      allowed: false as const,
      reason: 'AI_CREDIT_LIMIT_REACHED' as const,
      plan,
      creditCost,
      credits: { used: creditsUsed, limit: creditQuota.allowance, remaining: creditsRemaining },
      actionQuota: null,
    };
  }

  const actionQuota = await getActionQuotaUsage(
    ctx,
    userId,
    actionType,
    plan,
    timezone,
    now,
    options.goalId,
  );

  if (actionQuota?.requiresGoal) {
    return {
      allowed: false as const,
      reason: 'GOAL_ID_REQUIRED' as const,
      plan,
      creditCost,
      credits: { used: creditsUsed, limit: creditQuota.allowance, remaining: creditsRemaining },
      actionQuota,
    };
  }

  if (actionQuota && actionQuota.used + 1 > actionQuota.quota.allowance) {
    return {
      allowed: false as const,
      reason: 'ACTION_LIMIT_REACHED' as const,
      plan,
      creditCost,
      credits: { used: creditsUsed, limit: creditQuota.allowance, remaining: creditsRemaining },
      actionQuota,
    };
  }

  return {
    allowed: true as const,
    reason: null,
    plan,
    creditCost,
    credits: {
      used: creditsUsed,
      limit: creditQuota.allowance,
      remaining: creditQuota.allowance - creditsUsed - creditCost,
    },
    actionQuota,
  };
}

export async function canRegeneratePlan(
  ctx: ReadContext,
  userId: Id<'users'>,
  goalId?: Id<'goals'>,
  now?: number,
) {
  return canUseAI(ctx, userId, 'plan_regeneration', { goalId, now });
}

export async function canEarnCoins(
  ctx: ReadContext,
  userId: Id<'users'>,
  requestedAmount: number,
  now = Date.now(),
) {
  if (!Number.isInteger(requestedAmount) || requestedAmount <= 0) {
    throw new ConvexError({ code: 'INVALID_COIN_AMOUNT' });
  }

  const [plan, timezone] = await Promise.all([
    getCurrentPlan(ctx, userId),
    getUserTimezone(ctx, userId),
  ]);
  const quota = getPlanLimits(plan).coinEarnings;
  const weekStart = getUsagePeriodStart(now, 'week', timezone);
  const events = await ctx.db
    .query('coinEvents')
    .withIndex('by_userId_and_direction_and_createdAt', (queryBuilder) =>
      queryBuilder.eq('userId', userId).eq('direction', 'earn').gte('createdAt', weekStart),
    )
    .collect();
  const used = events.reduce((total, event) => total + Math.max(event.amount, 0), 0);

  return {
    allowed: used + requestedAmount <= quota.allowance,
    plan,
    requestedAmount,
    used,
    limit: quota.allowance,
    remaining: Math.max(quota.allowance - used, 0),
  };
}

export async function getUsageSummaryForUser(
  ctx: ReadContext,
  userId: Id<'users'>,
  goalId?: Id<'goals'>,
  now = Date.now(),
) {
  const [plan, timezone] = await Promise.all([
    getCurrentPlan(ctx, userId),
    getUserTimezone(ctx, userId),
  ]);
  const limits = getPlanLimits(plan);
  const monthStart = getUsagePeriodStart(now, 'month', timezone);
  const usage = await getCountedAIUsage(ctx, userId, monthStart);
  const creditsUsed = usage.reduce((total, entry) => total + entry.creditCost, 0);
  const coinSummary = await canEarnCoins(ctx, userId, 1, now);
  const actionEntries = await Promise.all(
    (
      [
        ['petMessages', 'coach_message'],
        ['morningCheckIns', 'morning_checkin'],
        ['nightReflections', 'night_reflection'],
        ['planRegenerations', 'plan_regeneration'],
      ] as const
    ).map(async ([key, actionType]) => {
      const summary = await getActionQuotaUsage(
        ctx,
        userId,
        actionType,
        plan,
        timezone,
        now,
        goalId,
      );
      return [
        key,
        {
          used: summary?.used ?? 0,
          limit: summary?.quota.allowance ?? limits[key].allowance,
          remaining: summary?.remaining ?? limits[key].allowance,
          period: limits[key].period,
          advanced: limits[key].advanced,
        },
      ] as const;
    }),
  );

  return {
    plan,
    timezone,
    credits: {
      used: creditsUsed,
      limit: limits.aiActions.allowance,
      remaining: Math.max(limits.aiActions.allowance - creditsUsed, 0),
      period: 'month' as const,
    },
    actions: Object.fromEntries(actionEntries) as Record<
      'petMessages' | 'morningCheckIns' | 'nightReflections' | 'planRegenerations',
      {
        used: number;
        limit: number;
        remaining: number;
        period: EntitlementPeriod;
        advanced: boolean;
      }
    >,
    coins: {
      used: coinSummary.used,
      limit: coinSummary.limit,
      remaining: coinSummary.remaining,
      period: 'week' as const,
    },
  };
}

export async function assertCanUseAI(
  ctx: ReadContext,
  userId: Id<'users'>,
  actionType: AIActionType,
  options: CanUseAIOptions = {},
) {
  const result = await canUseAI(ctx, userId, actionType, options);
  if (!result.allowed) {
    throw new ConvexError({
      code: result.reason,
      plan: result.plan,
      actionType,
      creditsRemaining: result.credits.remaining,
      ...(result.actionQuota ? { actionRemaining: result.actionQuota.remaining } : {}),
    });
  }
  return result;
}
