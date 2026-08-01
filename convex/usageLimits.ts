import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { internalMutation, internalQuery, query } from './_generated/server';
import { getPlanLimits, type Plan } from './lib/entitlements';
import { getUsagePeriodStart } from './lib/timeWindows';
import {
  assertCanUseAI,
  canEarnCoins,
  canRegeneratePlan,
  canUseAI,
  getAIActionCreditCost,
  getUsageSummaryForUser,
} from './services/usageLimitService';
import { aiActionTypeValidator, planValidator } from './validators';

const usageStatusValidator = v.union(
  v.literal('reserved'),
  v.literal('succeeded'),
  v.literal('failed'),
);

const coinSourceValidator = v.union(
  v.literal('mission'),
  v.literal('challenge'),
  v.literal('streak'),
);

function validateUsageMetadata(args: {
  requestId?: string;
  inputTokenEstimate?: number;
  outputTokenEstimate?: number;
  costEstimate?: number;
}) {
  if (args.requestId && (args.requestId.trim().length < 8 || args.requestId.length > 128)) {
    throw new ConvexError({ code: 'INVALID_REQUEST_ID' });
  }
  for (const value of [
    args.inputTokenEstimate ?? 0,
    args.outputTokenEstimate ?? 0,
    args.costEstimate ?? 0,
  ]) {
    if (!Number.isFinite(value) || value < 0) {
      throw new ConvexError({ code: 'INVALID_USAGE_METADATA' });
    }
  }
}

export const checkAI = internalQuery({
  args: {
    userId: v.id('users'),
    actionType: aiActionTypeValidator,
    goalId: v.optional(v.id('goals')),
    durationSeconds: v.optional(v.number()),
    now: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return canUseAI(ctx, args.userId, args.actionType, args);
  },
});

export const checkPlanRegeneration = internalQuery({
  args: {
    userId: v.id('users'),
    goalId: v.optional(v.id('goals')),
    now: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return canRegeneratePlan(ctx, args.userId, args.goalId, args.now);
  },
});

export const checkCoinEarning = internalQuery({
  args: {
    userId: v.id('users'),
    requestedAmount: v.number(),
    now: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return canEarnCoins(ctx, args.userId, args.requestedAmount, args.now);
  },
});

export const reserveAIUsage = internalMutation({
  args: {
    userId: v.id('users'),
    actionType: aiActionTypeValidator,
    requestId: v.string(),
    modelUsed: v.string(),
    goalId: v.optional(v.id('goals')),
    durationSeconds: v.optional(v.number()),
  },
  returns: v.object({
    usageId: v.id('aiUsage'),
    creditCost: v.number(),
    reused: v.boolean(),
    status: usageStatusValidator,
  }),
  handler: async (ctx, args) => {
    validateUsageMetadata({ requestId: args.requestId });
    const requestId = args.requestId.trim();
    const existing = await ctx.db
      .query('aiUsage')
      .withIndex('by_userId_and_requestId', (queryBuilder) =>
        queryBuilder.eq('userId', args.userId).eq('requestId', requestId),
      )
      .unique();

    if (existing) {
      return {
        usageId: existing._id,
        creditCost: existing.creditCost,
        reused: true,
        status: existing.status as 'reserved' | 'succeeded' | 'failed',
      };
    }

    const authorization = await assertCanUseAI(ctx, args.userId, args.actionType, args);
    const usageId = await ctx.db.insert('aiUsage', {
      userId: args.userId,
      actionType: args.actionType,
      status: 'reserved' as const,
      creditCost: authorization.creditCost,
      requestId,
      goalId: args.goalId,
      durationSeconds: args.durationSeconds,
      modelUsed: args.modelUsed.trim().slice(0, 120) || 'unknown',
      inputTokenEstimate: 0,
      outputTokenEstimate: 0,
      costEstimate: 0,
      createdAt: Date.now(),
    });

    return {
      usageId,
      creditCost: authorization.creditCost,
      reused: false,
      status: 'reserved' as const,
    };
  },
});

export const finalizeAIUsage = internalMutation({
  args: {
    userId: v.id('users'),
    usageId: v.id('aiUsage'),
    status: v.union(v.literal('succeeded'), v.literal('failed')),
    modelUsed: v.string(),
    inputTokenEstimate: v.number(),
    outputTokenEstimate: v.number(),
    costEstimate: v.number(),
    errorCode: v.optional(v.string()),
  },
  returns: v.object({ status: usageStatusValidator }),
  handler: async (ctx, args) => {
    validateUsageMetadata(args);
    const usage = await ctx.db.get(args.usageId);
    if (!usage || usage.userId !== args.userId) {
      throw new ConvexError({ code: 'USAGE_RESERVATION_NOT_FOUND' });
    }
    if (usage.status !== 'reserved') {
      return { status: usage.status };
    }

    await ctx.db.patch(usage._id, {
      status: args.status,
      modelUsed: args.modelUsed.trim().slice(0, 120) || usage.modelUsed,
      inputTokenEstimate: Math.floor(args.inputTokenEstimate),
      outputTokenEstimate: Math.floor(args.outputTokenEstimate),
      costEstimate: args.costEstimate,
      errorCode: args.errorCode?.trim().slice(0, 80),
    });
    return { status: args.status };
  },
});

export const recordAIUsage = internalMutation({
  args: {
    userId: v.id('users'),
    actionType: aiActionTypeValidator,
    requestId: v.optional(v.string()),
    goalId: v.optional(v.id('goals')),
    durationSeconds: v.optional(v.number()),
    modelUsed: v.string(),
    inputTokenEstimate: v.number(),
    outputTokenEstimate: v.number(),
    costEstimate: v.number(),
  },
  returns: v.object({ usageId: v.id('aiUsage'), creditCost: v.number() }),
  handler: async (ctx, args) => {
    validateUsageMetadata(args);
    if (args.requestId) {
      const requestId = args.requestId.trim();
      const existing = await ctx.db
        .query('aiUsage')
        .withIndex('by_userId_and_requestId', (queryBuilder) =>
          queryBuilder.eq('userId', args.userId).eq('requestId', requestId),
        )
        .unique();
      if (existing) return { usageId: existing._id, creditCost: existing.creditCost };
    }

    const authorization = await assertCanUseAI(ctx, args.userId, args.actionType, args);
    const usageId = await ctx.db.insert('aiUsage', {
      userId: args.userId,
      actionType: args.actionType,
      status: 'succeeded',
      creditCost: authorization.creditCost,
      requestId: args.requestId?.trim(),
      goalId: args.goalId,
      durationSeconds: args.durationSeconds,
      modelUsed: args.modelUsed.trim().slice(0, 120) || 'unknown',
      inputTokenEstimate: Math.floor(args.inputTokenEstimate),
      outputTokenEstimate: Math.floor(args.outputTokenEstimate),
      costEstimate: args.costEstimate,
      createdAt: Date.now(),
    });
    return { usageId, creditCost: authorization.creditCost };
  },
});

export const awardCoins = internalMutation({
  args: {
    userId: v.id('users'),
    requestId: v.string(),
    amount: v.number(),
    sourceType: coinSourceValidator,
    sourceId: v.optional(v.union(v.id('missions'), v.id('challenges'))),
    description: v.string(),
  },
  returns: v.object({
    coinBalance: v.number(),
    weeklyRemaining: v.number(),
    coinEventId: v.id('coinEvents'),
    reused: v.boolean(),
  }),
  handler: async (ctx, args) => {
    validateUsageMetadata({ requestId: args.requestId });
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
    };
  },
});

const summaryQuotaValidator = v.object({
  used: v.number(),
  limit: v.number(),
  remaining: v.number(),
  period: v.union(
    v.literal('concurrent'),
    v.literal('day'),
    v.literal('week'),
    v.literal('month'),
    v.literal('goal'),
  ),
  advanced: v.boolean(),
});

export const getUsageSummary = query({
  args: { goalId: v.optional(v.id('goals')) },
  returns: v.object({
    plan: planValidator,
    timezone: v.string(),
    credits: v.object({
      used: v.number(),
      limit: v.number(),
      remaining: v.number(),
      period: v.literal('month'),
    }),
    actions: v.object({
      petMessages: summaryQuotaValidator,
      morningCheckIns: summaryQuotaValidator,
      nightReflections: summaryQuotaValidator,
      planRegenerations: summaryQuotaValidator,
    }),
    coins: v.object({
      used: v.number(),
      limit: v.number(),
      remaining: v.number(),
      period: v.literal('week'),
    }),
  }),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error('AUTH_REQUIRED');
    return getUsageSummaryForUser(ctx, userId, args.goalId);
  },
});

const expectedCreditCosts = {
  coach_message: 1,
  morning_checkin: 1,
  night_reflection: 1,
  plan_generation: 8,
  plan_regeneration: 3,
  weekly_summary: 3,
  monthly_analysis: 8,
  challenge_generation: 3,
  speech_to_text: 2,
};

export const verifyUsageLimitCases = internalQuery({
  args: {},
  returns: v.object({
    verified: v.boolean(),
    plans: v.array(planValidator),
    actionWeightsChecked: v.number(),
    timezoneBoundariesChecked: v.number(),
  }),
  handler: async () => {
    const plans: Plan[] = ['free', 'pro', 'max'];
    for (const plan of plans) {
      const limits = getPlanLimits(plan);
      if (limits.aiActions.allowance <= 0 || limits.coinEarnings.allowance <= 0) {
        throw new Error(`INVALID_LIMIT:${plan}`);
      }
    }

    for (const [actionType, expected] of Object.entries(expectedCreditCosts)) {
      const actual = getAIActionCreditCost(
        actionType as Parameters<typeof getAIActionCreditCost>[0],
        actionType === 'speech_to_text' ? 61 : undefined,
      );
      if (actual !== expected) throw new Error(`INVALID_ACTION_WEIGHT:${actionType}`);
    }

    const summer = getUsagePeriodStart(Date.UTC(2026, 6, 31, 12), 'day', 'America/New_York');
    const winter = getUsagePeriodStart(Date.UTC(2026, 0, 31, 12), 'day', 'America/New_York');
    if (summer !== Date.UTC(2026, 6, 31, 4) || winter !== Date.UTC(2026, 0, 31, 5)) {
      throw new Error('INVALID_TIMEZONE_BOUNDARY');
    }

    return {
      verified: true,
      plans,
      actionWeightsChecked: Object.keys(expectedCreditCosts).length,
      timezoneBoundariesChecked: 2,
    };
  },
});
