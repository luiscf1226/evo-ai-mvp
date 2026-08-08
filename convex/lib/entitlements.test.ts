import { ConvexError } from 'convex/values';

import type { Id } from '../_generated/dataModel';
import {
  AI_MODEL_IDS,
  AI_MODEL_RATES_USD_PER_MTOK,
  PLAN_LIMITS,
  assertUsageWithinLimit,
  getCurrentPlan,
  getPlanLimits,
  isPlanUpgrade,
  planRank,
  requireEntitlement,
  resolveAIModel,
} from './entitlements';

const userId = 'user-1' as Id<'users'>;

function contextWithSubscriptions(
  subscriptions: { plan: 'free' | 'pro' | 'max'; status: string; updatedAt: number }[],
) {
  return {
    db: {
      query: jest.fn(() => ({
        withIndex: jest.fn(() => ({
          collect: jest.fn(async () => subscriptions),
        })),
      })),
    },
  } as never;
}

function expectCode(callback: () => unknown, code: string) {
  try {
    callback();
    throw new Error('Expected a ConvexError');
  } catch (error) {
    expect(error).toBeInstanceOf(ConvexError);
    expect((error as ConvexError<{ code: string }>).data.code).toBe(code);
  }
}

describe('entitlements', () => {
  it('orders plan tiers for upgrade checks', () => {
    expect(planRank('free')).toBeLessThan(planRank('pro'));
    expect(planRank('pro')).toBeLessThan(planRank('max'));
    expect(isPlanUpgrade('free', 'pro')).toBe(true);
    expect(isPlanUpgrade('pro', 'free')).toBe(false);
    expect(isPlanUpgrade('max', 'max')).toBe(false);
  });

  it('returns the complete quota matrix for each plan', () => {
    expect(getPlanLimits('free')).toBe(PLAN_LIMITS.free);
    expect(getPlanLimits('pro').aiActions).toMatchObject({ allowance: 120, period: 'month' });
    expect(getPlanLimits('max').morningCheckIns).toMatchObject({
      allowance: 1,
      advanced: true,
      period: 'day',
    });
  });

  it('allows usage at the exact boundary and reports remaining units', () => {
    expect(assertUsageWithinLimit('free', 'aiActions', 18, 2)).toEqual({
      plan: 'free',
      entitlement: 'aiActions',
      quota: PLAN_LIMITS.free.aiActions,
      remaining: 0,
    });
  });

  it.each([
    [-1, 1],
    [1.5, 1],
    [0, 0],
    [0, -1],
    [0, 1.5],
  ])('rejects invalid usage values (%s, %s)', (currentUsage, requestedUnits) => {
    expectCode(
      () => assertUsageWithinLimit('free', 'aiActions', currentUsage, requestedUnits),
      'INVALID_ENTITLEMENT_USAGE',
    );
  });

  it('rejects requests beyond the plan allowance with useful error data', () => {
    try {
      assertUsageWithinLimit('free', 'activeGoals', 2);
      throw new Error('Expected a ConvexError');
    } catch (error) {
      expect(error).toBeInstanceOf(ConvexError);
      expect(
        (
          error as ConvexError<{
            code: string;
            entitlement: string;
            plan: string;
            allowance: number;
            period: string;
          }>
        ).data,
      ).toEqual({
        code: 'ENTITLEMENT_LIMIT_REACHED',
        entitlement: 'activeGoals',
        plan: 'free',
        allowance: 2,
        period: 'concurrent',
      });
    }
  });

  it('uses the most recently updated active or trialing subscription', async () => {
    const ctx = contextWithSubscriptions([
      { plan: 'max', status: 'canceled', updatedAt: 400 },
      { plan: 'free', status: 'active', updatedAt: 100 },
      { plan: 'pro', status: 'trialing', updatedAt: 300 },
    ]);

    await expect(getCurrentPlan(ctx, userId)).resolves.toBe('pro');
  });

  it('falls back to free and applies that plan in the async guard', async () => {
    const ctx = contextWithSubscriptions([]);

    await expect(getCurrentPlan(ctx, userId)).resolves.toBe('free');
    await expect(requireEntitlement(ctx, userId, 'petMessages', 4)).resolves.toMatchObject({
      plan: 'free',
      remaining: 0,
    });
  });

  describe('resolveAIModel', () => {
    it('uses Haiku for every action on the Free plan', () => {
      for (const actionType of [
        'coach_message',
        'plan_generation',
        'plan_regeneration',
        'morning_checkin',
        'night_reflection',
        'weekly_summary',
      ] as const) {
        expect(resolveAIModel('free', actionType)).toBe(AI_MODEL_IDS.haiku);
      }
    });

    it.each(['pro', 'max'] as const)(
      'uses Sonnet for structured actions on the %s plan',
      (plan) => {
        for (const actionType of [
          'plan_generation',
          'plan_regeneration',
          'morning_checkin',
          'night_reflection',
        ] as const) {
          expect(resolveAIModel(plan, actionType)).toBe(AI_MODEL_IDS.sonnet);
        }
      },
    );

    it.each(['pro', 'max'] as const)('keeps pet chat on Haiku for the %s plan', (plan) => {
      expect(resolveAIModel(plan, 'coach_message')).toBe(AI_MODEL_IDS.haiku);
    });

    it('has a rate entry for every routed model', () => {
      expect(AI_MODEL_RATES_USD_PER_MTOK[AI_MODEL_IDS.haiku]).toEqual({ input: 1, output: 5 });
      expect(AI_MODEL_RATES_USD_PER_MTOK[AI_MODEL_IDS.sonnet]).toEqual({ input: 3, output: 15 });
    });
  });
});
