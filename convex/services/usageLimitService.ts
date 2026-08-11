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
import { getUsagePeriodEnd, getUsagePeriodStart } from '../lib/timeWindows';

export type AIActionType = Doc<'aiUsage'>['actionType'];
export type CoinSourceType = Extract<
  Doc<'coinEvents'>['sourceType'],
  'mission' | 'reflection' | 'challenge' | 'streak'
>;
type ReadContext = Pick<QueryCtx | MutationCtx, 'db'>;
type WriteContext = Pick<MutationCtx, 'db'>;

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

const DEFAULT_BURST_LIMIT_PER_MINUTE = 20;
const NEW_ACCOUNT_BURST_LIMIT_PER_MINUTE = 5;
const NEW_ACCOUNT_AGE_MS = 24 * 60 * 60 * 1000;
const BURST_WINDOW_MS = 60_000;

function readPositiveEnv(name: string, fallback: number) {
  const raw = (
    globalThis as typeof globalThis & { process?: { env?: Record<string, string | undefined> } }
  ).process?.env?.[name];
  const parsed = raw ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getAIBurstLimitPerMinute(isNewAccount: boolean) {
  const establishedLimit = readPositiveEnv(
    'AI_BURST_LIMIT_PER_MINUTE',
    DEFAULT_BURST_LIMIT_PER_MINUTE,
  );
  if (!isNewAccount) return establishedLimit;
  return readPositiveEnv(
    'AI_BURST_LIMIT_NEW_ACCOUNT_PER_MINUTE',
    NEW_ACCOUNT_BURST_LIMIT_PER_MINUTE,
  );
}

async function countRecentAIRequests(ctx: ReadContext, userId: Id<'users'>, since: number) {
  const usage = await ctx.db
    .query('aiUsage')
    .withIndex('by_userId_and_createdAt', (queryBuilder) =>
      queryBuilder.eq('userId', userId).gte('createdAt', since),
    )
    .collect();
  return usage.filter((entry) => countedStatuses.has(entry.status)).length;
}

async function assertAIRequestRateLimit(ctx: ReadContext, userId: Id<'users'>, now: number) {
  const user = await ctx.db.get(userId);
  const isNewAccount = user ? now - user.createdAt < NEW_ACCOUNT_AGE_MS : true;
  const limit = getAIBurstLimitPerMinute(isNewAccount);
  const used = await countRecentAIRequests(ctx, userId, now - BURST_WINDOW_MS);
  if (used >= limit) {
    throw new ConvexError({
      code: 'AI_RATE_LIMIT_EXCEEDED',
      limit,
      windowSeconds: BURST_WINDOW_MS / 1000,
    });
  }
}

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

export async function getUserTimezone(ctx: ReadContext, userId: Id<'users'>) {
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
  /** Skip the plan lookup when the caller already resolved it (e.g. for AI model selection). */
  plan?: Plan;
};

export async function canUseAI(
  ctx: ReadContext,
  userId: Id<'users'>,
  actionType: AIActionType,
  options: CanUseAIOptions = {},
) {
  const now = options.now ?? Date.now();
  const [plan, timezone] = await Promise.all([
    options.plan ? Promise.resolve(options.plan) : getCurrentPlan(ctx, userId),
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

/**
 * `aiRemaining` is the winner of `Math.min(credits, petMessages)`; `period`/`resetsAt`
 * describe whichever of those two quotas actually produced that number (ties favor
 * petMessages, the more specific and actionable quota) so callers can render an accurate
 * "resets in N days" upsell instead of a bare count.
 */
export function buildAiUsageWindow(
  usage: Awaited<ReturnType<typeof getUsageSummaryForUser>>,
  now: number,
) {
  const petMessagesBinds = usage.actions.petMessages.remaining <= usage.credits.remaining;
  const period: 'week' | 'month' =
    petMessagesBinds && usage.actions.petMessages.period === 'week' ? 'week' : 'month';

  return {
    aiRemaining: Math.min(usage.credits.remaining, usage.actions.petMessages.remaining),
    period,
    resetsAt: getUsagePeriodEnd(now, period, usage.timezone),
  };
}

export type AwardCoinsArgs = {
  userId: Id<'users'>;
  requestId: string;
  amount: number;
  sourceType: CoinSourceType;
  sourceId?: Id<'missions'> | Id<'checkIns'> | Id<'challenges'>;
  description: string;
};

export type AwardCoinsResult = {
  coinBalance: number;
  weeklyRemaining: number;
  coinEventId: Id<'coinEvents'>;
  reused: boolean;
  capped: boolean;
};

/**
 * Shared coin-award logic used both by the `usageLimits.awardCoins` internalMutation
 * (invoked via `ctx.runMutation` from actions) and directly by mutations, such as
 * `missions.completeMission`, that cannot call another mutation through `ctx.runMutation`.
 */
export async function awardCoinsForUser(
  ctx: WriteContext,
  args: AwardCoinsArgs,
): Promise<AwardCoinsResult> {
  if (args.requestId.trim().length < 8 || args.requestId.length > 128) {
    throw new ConvexError({ code: 'INVALID_REQUEST_ID' });
  }
  const requestId = args.requestId.trim();
  const existing = await ctx.db
    .query('coinEvents')
    .withIndex('by_userId_and_requestId', (queryBuilder) =>
      queryBuilder.eq('userId', args.userId).eq('requestId', requestId),
    )
    .unique();
  if (existing) {
    const progress = await ctx.db
      .query('userProgress')
      .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', args.userId))
      .unique();
    const summary = await canEarnCoins(ctx, args.userId, 1);
    return {
      coinBalance: progress?.coinBalance ?? 0,
      weeklyRemaining: summary.remaining,
      coinEventId: existing._id,
      reused: true,
      capped: false,
    };
  }

  const authorization = await canEarnCoins(ctx, args.userId, args.amount);
  if (!authorization.allowed) {
    throw new ConvexError({
      code: 'WEEKLY_COIN_LIMIT_REACHED',
      plan: authorization.plan,
      limit: authorization.limit,
      remaining: authorization.remaining,
    });
  }
  if (args.description.trim().length < 2 || args.description.length > 160) {
    throw new ConvexError({ code: 'INVALID_COIN_DESCRIPTION' });
  }

  const progress = await ctx.db
    .query('userProgress')
    .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', args.userId))
    .unique();
  if (!progress) throw new ConvexError({ code: 'PROGRESS_NOT_FOUND' });

  const now = Date.now();
  const coinBalance = progress.coinBalance + args.amount;
  const coinEventId = await ctx.db.insert('coinEvents', {
    userId: args.userId,
    requestId,
    sourceType: args.sourceType,
    sourceId: args.sourceId,
    amount: args.amount,
    direction: 'earn',
    description: args.description.trim(),
    createdAt: now,
  });
  await ctx.db.patch(progress._id, { coinBalance, updatedAt: now });

  return {
    coinBalance,
    weeklyRemaining: authorization.remaining - args.amount,
    coinEventId,
    reused: false,
    capped: false,
  };
}

export async function assertCanUseAI(
  ctx: ReadContext,
  userId: Id<'users'>,
  actionType: AIActionType,
  options: CanUseAIOptions = {},
) {
  const now = options.now ?? Date.now();
  await assertAIRequestRateLimit(ctx, userId, now);
  const result = await canUseAI(ctx, userId, actionType, { ...options, now });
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
