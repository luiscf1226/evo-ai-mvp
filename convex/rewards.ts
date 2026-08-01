import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { internalMutation, internalQuery, mutation, query } from './_generated/server';
import {
  checkUnlocksForUser,
  getUnlockSnapshot,
  itemEligibility,
  planIncludes,
  requirementProgress,
  unlockItemForUser,
  type UnlockSnapshot,
} from './services/rewardService';
import {
  catalogItemDocumentValidator,
  catalogUnlockRequirementValidator,
  planValidator,
} from './validators';

async function requireCurrentUserId(ctx: Parameters<typeof getAuthUserId>[0]) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
  return userId;
}

const requirementProgressValidator = v.object({
  type: catalogUnlockRequirementValidator,
  current: v.number(),
  required: v.number(),
  met: v.boolean(),
});

const inventoryItemValidator = v.object({
  item: catalogItemDocumentValidator,
  unlocked: v.boolean(),
  unlockedAt: v.optional(v.number()),
  unlockSource: v.optional(
    v.union(
      v.literal('starter'),
      v.literal('plan'),
      v.literal('purchase'),
      v.literal('level'),
      v.literal('streak'),
      v.literal('challenge'),
      v.literal('goal'),
      v.literal('admin'),
    ),
  ),
  isEquipped: v.boolean(),
  isUsableWithCurrentPlan: v.boolean(),
  lockedReason: v.optional(v.union(v.literal('plan'), v.literal('requirement'))),
  requirement: requirementProgressValidator,
});

export const getInventory = query({
  args: {},
  returns: v.object({
    currentPlan: planValidator,
    items: v.array(inventoryItemValidator),
  }),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const [catalog, inventory, snapshot, avatarState, petState] = await Promise.all([
      ctx.db.query('catalogItems').collect(),
      ctx.db
        .query('userInventory')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .collect(),
      getUnlockSnapshot(ctx, userId),
      ctx.db
        .query('avatarStates')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
      ctx.db
        .query('petStates')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
    ]);
    const inventoryByItem = new Map(inventory.map((entry) => [entry.itemId, entry]));
    const equippedIds = new Set([
      ...(avatarState?.equippedItems ?? []),
      ...(avatarState?.currentAura ? [avatarState.currentAura] : []),
      ...(petState?.equippedItems ?? []),
    ]);

    return {
      currentPlan: snapshot.plan,
      items: catalog
        .filter((item) => item.isActive)
        .sort(
          (left, right) => left.createdAt - right.createdAt || left.slug.localeCompare(right.slug),
        )
        .map((item) => {
          const owned = inventoryByItem.get(item._id);
          const eligibility = itemEligibility(item, snapshot);
          return {
            item,
            unlocked: Boolean(owned),
            unlockedAt: owned?.unlockedAt,
            unlockSource: owned?.unlockSource,
            isEquipped: equippedIds.has(item._id) || (owned?.isEquipped ?? false),
            isUsableWithCurrentPlan: eligibility.planEligible,
            lockedReason: owned
              ? undefined
              : !eligibility.planEligible
                ? ('plan' as const)
                : !eligibility.requirement.met
                  ? ('requirement' as const)
                  : undefined,
            requirement: {
              type: item.unlockRequirementType,
              ...eligibility.requirement,
            },
          };
        }),
    };
  },
});

export const checkUnlocks = mutation({
  args: {},
  returns: v.object({ newlyUnlocked: v.array(catalogItemDocumentValidator) }),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    return { newlyUnlocked: await checkUnlocksForUser(ctx, userId) };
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
  handler: async (ctx, args) => unlockItemForUser(ctx, args),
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
