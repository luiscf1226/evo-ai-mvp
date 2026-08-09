import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { internalMutation, internalQuery, mutation, query } from './_generated/server';
import { queueRewardUnlockedPush } from './notifications';
import {
  checkUnlocksForUser,
  getInventoryForUser,
  planIncludes,
  requirementProgress,
  unlockItemForUser,
  type UnlockSnapshot,
} from './services/rewardService';
import { catalogItemDocumentValidator, inventoryItemValidator, planValidator } from './validators';

async function requireCurrentUserId(ctx: Parameters<typeof getAuthUserId>[0]) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
  return userId;
}

export const getInventory = query({
  args: {},
  returns: v.object({
    currentPlan: planValidator,
    items: v.array(inventoryItemValidator),
  }),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    return getInventoryForUser(ctx, userId);
  },
});

export const checkUnlocks = mutation({
  args: {},
  returns: v.object({ newlyUnlocked: v.array(catalogItemDocumentValidator) }),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const newlyUnlocked = await checkUnlocksForUser(ctx, userId);
    await queueRewardUnlockedPush(ctx, userId, newlyUnlocked);
    return { newlyUnlocked };
  },
});

/** Trusted entry point for backend workflows; clients cannot choose arbitrary grants. */
export const unlockItem = internalMutation({
  args: { userId: v.id('users'), itemId: v.id('catalogItems') },
  returns: v.object({
    inventoryId: v.id('userInventory'),
    item: catalogItemDocumentValidator,
    newlyUnlocked: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const result = await unlockItemForUser(ctx, args);
    if (result.newlyUnlocked) {
      await queueRewardUnlockedPush(ctx, args.userId, [result.item]);
    }
    return result;
  },
});

export const verifyUnlockCases = internalQuery({
  args: {},
  returns: v.object({
    verified: v.boolean(),
    eligibilityCasesChecked: v.number(),
    planCasesChecked: v.number(),
  }),
  handler: async () => {
    const snapshot: UnlockSnapshot = {
      plan: 'pro',
      level: 3,
      currentStreak: 7,
      completedGoals: 1,
      completedChallenges: 2,
    };
    const cases = [
      ['level', 3, true],
      ['level', 4, false],
      ['streak', 7, true],
      ['streak', 8, false],
      ['goal', 1, true],
      ['challenge', 2, true],
      ['coins', 1, false],
      ['none', undefined, true],
      ['plan', undefined, true],
    ] as const;
    for (const [type, value, expected] of cases) {
      const actual = requirementProgress(
        { unlockRequirementType: type, unlockRequirementValue: value },
        snapshot,
      ).met;
      if (actual !== expected) throw new Error(`INVALID_UNLOCK_ELIGIBILITY:${type}:${value}`);
    }

    const planCases = [
      ['free', 'free', true],
      ['free', 'pro', false],
      ['pro', 'free', true],
      ['pro', 'max', false],
      ['max', 'pro', true],
      ['max', 'max', true],
    ] as const;
    for (const [current, required, expected] of planCases) {
      if (planIncludes(current, required) !== expected) {
        throw new Error(`INVALID_PLAN_ELIGIBILITY:${current}:${required}`);
      }
    }

    return {
      verified: true,
      eligibilityCasesChecked: cases.length,
      planCasesChecked: planCases.length,
    };
  },
});
