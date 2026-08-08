import { ConvexError } from 'convex/values';

import type { Id } from '../_generated/dataModel';
import {
  assertCanUseAI,
  buildAiUsageWindow,
  canEarnCoins,
  canRegeneratePlan,
  canUseAI,
  getAIBurstLimitPerMinute,
  getAIActionCreditCost,
  getUsageSummaryForUser,
} from './usageLimitService';

const userId = 'user-1' as Id<'users'>;
const goalId = 'goal-1' as Id<'goals'>;
const now = Date.parse('2026-08-15T12:00:00.000Z');

type Row = Record<string, unknown>;

function context(tables: Record<string, Row[]> = {}) {
  return {
    db: {
      get: async (id: unknown) => {
        for (const rows of Object.values(tables)) {
          const match = rows.find((row) => row._id === id);
          if (match) return match;
        }
        return { _id: userId, createdAt: now - 48 * 60 * 60 * 1000 };
      },
      query: (table: string) => ({
        withIndex: (_index: string, buildRange: (range: unknown) => unknown) => {
          const predicates: ((row: Row) => boolean)[] = [];
          const range = {
            eq(field: string, value: unknown) {
              predicates.push((row) => row[field] === value);
              return range;
            },
            gte(field: string, value: unknown) {
              predicates.push((row) => Number(row[field]) >= Number(value));
              return range;
            },
          };
          buildRange(range);
          const rows = () => (tables[table] ?? []).filter((row) => predicates.every((p) => p(row)));
          return {
            collect: async () => rows(),
            unique: async () => rows()[0] ?? null,
          };
        },
      }),
    },
  } as never;
}

function aiUsage(overrides: Row = {}): Row {
  return {
    userId,
    actionType: 'coach_message',
    status: 'succeeded',
    creditCost: 1,
    createdAt: now,
    ...overrides,
  };
}

describe('getAIActionCreditCost', () => {
  it.each([
    ['coach_message', 1],
    ['morning_checkin', 1],
    ['night_reflection', 1],
    ['plan_regeneration', 3],
    ['weekly_summary', 3],
    ['challenge_generation', 3],
    ['plan_generation', 8],
    ['monthly_analysis', 8],
  ] as const)('charges %s at %s credit(s)', (action, credits) => {
    expect(getAIActionCreditCost(action)).toBe(credits);
  });

  it.each([
    [undefined, 1],
    [1, 1],
    [60, 1],
    [61, 2],
    [3600, 60],
  ])('rounds %s seconds of voice up to %s credit(s)', (duration, credits) => {
    expect(getAIActionCreditCost('speech_to_text', duration)).toBe(credits);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, 3601])(
    'rejects invalid voice duration %s',
    (duration) => {
      expect(() => getAIActionCreditCost('speech_to_text', duration)).toThrow(ConvexError);
    },
  );
});

describe('usage limit decisions', () => {
  it('allows an action and excludes failed usage from monthly credits', async () => {
    const ctx = context({
      profiles: [{ userId, timezone: 'UTC' }],
      subscriptions: [],
      aiUsage: [
        aiUsage({ status: 'succeeded', creditCost: 4, actionType: 'plan_generation' }),
        aiUsage({ status: 'failed', creditCost: 20 }),
      ],
    });

    await expect(canUseAI(ctx, userId, 'coach_message', { now })).resolves.toMatchObject({
      allowed: true,
      reason: null,
      plan: 'free',
      creditCost: 1,
      credits: { used: 4, limit: 20, remaining: 15 },
      actionQuota: { entitlement: 'petMessages', used: 0, remaining: 5 },
    });
  });

  it('denies actions that exceed monthly credits before checking action quota', async () => {
    const ctx = context({
      profiles: [{ userId, timezone: 'UTC' }],
      subscriptions: [],
      aiUsage: [aiUsage({ creditCost: 18, actionType: 'monthly_analysis' })],
    });

    await expect(canUseAI(ctx, userId, 'plan_regeneration', { goalId, now })).resolves.toEqual({
      allowed: false,
      reason: 'AI_CREDIT_LIMIT_REACHED',
      plan: 'free',
      creditCost: 3,
      credits: { used: 18, limit: 20, remaining: 2 },
      actionQuota: null,
    });
  });

  it('enforces action-specific limits for counted statuses only', async () => {
    const ctx = context({
      profiles: [{ userId, timezone: 'UTC' }],
      subscriptions: [],
      aiUsage: [
        ...Array.from({ length: 4 }, () => aiUsage()),
        aiUsage({ status: 'reserved' }),
        aiUsage({ status: 'failed' }),
      ],
    });

    await expect(canUseAI(ctx, userId, 'coach_message', { now })).resolves.toMatchObject({
      allowed: false,
      reason: 'ACTION_LIMIT_REACHED',
      credits: { used: 5 },
      actionQuota: { used: 5, remaining: 0 },
    });
  });

  it('requires a goal for a per-goal regeneration quota', async () => {
    const ctx = context({ profiles: [], subscriptions: [], aiUsage: [] });

    await expect(canRegeneratePlan(ctx, userId, undefined, now)).resolves.toMatchObject({
      allowed: false,
      reason: 'GOAL_ID_REQUIRED',
      actionQuota: { requiresGoal: true, used: 0, remaining: 1 },
    });
  });

  it('scopes free plan regeneration usage to the requested goal', async () => {
    const ctx = context({
      profiles: [],
      subscriptions: [],
      aiUsage: [aiUsage({ actionType: 'plan_regeneration', creditCost: 3, goalId: 'other-goal' })],
    });

    await expect(canRegeneratePlan(ctx, userId, goalId, now)).resolves.toMatchObject({
      allowed: true,
      actionQuota: { used: 0, remaining: 1, requiresGoal: false },
    });
  });

  it('uses the latest active paid plan and the profile timezone', async () => {
    const ctx = context({
      profiles: [{ userId, timezone: 'America/Tegucigalpa' }],
      subscriptions: [
        { userId, plan: 'free', status: 'active', updatedAt: 1 },
        { userId, plan: 'pro', status: 'trialing', updatedAt: 2 },
      ],
      aiUsage: [],
    });

    await expect(canUseAI(ctx, userId, 'morning_checkin', { now })).resolves.toMatchObject({
      allowed: true,
      plan: 'pro',
      credits: { limit: 120 },
      actionQuota: { entitlement: 'morningCheckIns', remaining: 1 },
    });
  });

  it('throws a stable Convex error from the assertion wrapper', async () => {
    const ctx = context({
      profiles: [],
      subscriptions: [],
      aiUsage: [aiUsage({ creditCost: 20 })],
    });

    try {
      await assertCanUseAI(ctx, userId, 'coach_message', { now });
      throw new Error('Expected a ConvexError');
    } catch (error) {
      expect(error).toBeInstanceOf(ConvexError);
      expect(
        (
          error as ConvexError<{
            code: string;
            plan: string;
            actionType: string;
            creditsRemaining: number;
          }>
        ).data,
      ).toMatchObject({
        code: 'AI_CREDIT_LIMIT_REACHED',
        plan: 'free',
        actionType: 'coach_message',
        creditsRemaining: 0,
      });
    }
  });
});

describe('coin and summary limits', () => {
  it('sums nonnegative weekly coin earnings and reports the request separately', async () => {
    const ctx = context({
      profiles: [],
      subscriptions: [],
      coinEvents: [
        { userId, direction: 'earn', amount: 80, createdAt: now },
        { userId, direction: 'earn', amount: -10, createdAt: now },
        { userId, direction: 'spend', amount: 500, createdAt: now },
      ],
    });

    await expect(canEarnCoins(ctx, userId, 71, now)).resolves.toEqual({
      allowed: false,
      plan: 'free',
      requestedAmount: 71,
      used: 80,
      limit: 150,
      remaining: 70,
    });
  });

  it.each([0, -1, 1.5])('rejects invalid coin amount %s', async (amount) => {
    await expect(canEarnCoins(context(), userId, amount, now)).rejects.toThrow(ConvexError);
  });

  it('builds a complete usage summary across credits, actions, and coins', async () => {
    const ctx = context({
      profiles: [{ userId, timezone: 'UTC' }],
      subscriptions: [],
      aiUsage: [
        aiUsage({ actionType: 'coach_message', creditCost: 1 }),
        aiUsage({ actionType: 'morning_checkin', creditCost: 1 }),
        aiUsage({ actionType: 'plan_regeneration', creditCost: 3, goalId }),
      ],
      coinEvents: [{ userId, direction: 'earn', amount: 25, createdAt: now }],
    });

    const summary = await getUsageSummaryForUser(ctx, userId, goalId, now);
    expect(summary).toMatchObject({
      plan: 'free',
      timezone: 'UTC',
      credits: { used: 5, limit: 20, remaining: 15, period: 'month' },
      actions: {
        petMessages: { used: 1, limit: 5, remaining: 4, period: 'week' },
        morningCheckIns: { used: 1, limit: 3, remaining: 2, period: 'week' },
        nightReflections: { used: 0, limit: 3, remaining: 3, period: 'week' },
        planRegenerations: { used: 1, limit: 1, remaining: 0, period: 'goal' },
      },
      coins: { used: 25, limit: 150, remaining: 125, period: 'week' },
    });
    // petMessages remaining (4) binds over credits (15) → week window
    expect(buildAiUsageWindow(summary, now)).toMatchObject({
      aiRemaining: 4,
      period: 'week',
    });
  });

  it('uses the month window when credits bind the AI remaining count', () => {
    const usage = {
      plan: 'free' as const,
      timezone: 'UTC',
      credits: { used: 19, limit: 20, remaining: 1, period: 'month' as const },
      actions: {
        petMessages: {
          used: 0,
          limit: 5,
          remaining: 5,
          period: 'week' as const,
          advanced: false,
        },
        morningCheckIns: {
          used: 0,
          limit: 3,
          remaining: 3,
          period: 'week' as const,
          advanced: false,
        },
        nightReflections: {
          used: 0,
          limit: 3,
          remaining: 3,
          period: 'week' as const,
          advanced: false,
        },
        planRegenerations: {
          used: 0,
          limit: 1,
          remaining: 1,
          period: 'goal' as const,
          advanced: false,
        },
      },
      coins: { used: 0, limit: 150, remaining: 150, period: 'week' as const },
    };

    expect(buildAiUsageWindow(usage, now)).toMatchObject({
      aiRemaining: 1,
      period: 'month',
    });
  });
});

describe('AI burst rate limits', () => {
  const originalBurst = process.env.AI_BURST_LIMIT_PER_MINUTE;
  const originalNewBurst = process.env.AI_BURST_LIMIT_NEW_ACCOUNT_PER_MINUTE;

  afterEach(() => {
    if (originalBurst === undefined) delete process.env.AI_BURST_LIMIT_PER_MINUTE;
    else process.env.AI_BURST_LIMIT_PER_MINUTE = originalBurst;
    if (originalNewBurst === undefined) delete process.env.AI_BURST_LIMIT_NEW_ACCOUNT_PER_MINUTE;
    else process.env.AI_BURST_LIMIT_NEW_ACCOUNT_PER_MINUTE = originalNewBurst;
  });

  it('uses a stricter default burst limit for young accounts', () => {
    expect(getAIBurstLimitPerMinute(false)).toBe(20);
    expect(getAIBurstLimitPerMinute(true)).toBe(5);
  });
});
