import { ConvexError } from 'convex/values';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { getCurrentPlan, type Plan } from '../lib/entitlements';

type ReadContext = Pick<QueryCtx | MutationCtx, 'db'>;
type WriteContext = Pick<MutationCtx, 'db'>;

export type UnlockSource = Doc<'userInventory'>['unlockSource'];

export type UnlockSnapshot = {
  plan: Plan;
  level: number;
  currentStreak: number;
  completedGoals: number;
  completedChallenges: number;
};

const PLAN_RANK: Record<Plan, number> = { free: 0, pro: 1, max: 2 };

export function planIncludes(currentPlan: Plan, requiredPlan: Plan) {
  return PLAN_RANK[currentPlan] >= PLAN_RANK[requiredPlan];
}

export function requirementProgress(
  item: Pick<Doc<'catalogItems'>, 'unlockRequirementType' | 'unlockRequirementValue'>,
  snapshot: UnlockSnapshot,
) {
  switch (item.unlockRequirementType) {
    case 'none':
    case 'plan':
      return { current: 1, required: 1, met: true };
    case 'level': {
      const required = item.unlockRequirementValue ?? 0;
      return {
        current: snapshot.level,
        required,
        met: item.unlockRequirementValue !== undefined && snapshot.level >= required,
      };
    }
    case 'streak': {
      const required = item.unlockRequirementValue ?? 0;
      return {
        current: snapshot.currentStreak,
        required,
        met: item.unlockRequirementValue !== undefined && snapshot.currentStreak >= required,
      };
    }
    case 'goal': {
      const required = item.unlockRequirementValue ?? 0;
      return {
        current: snapshot.completedGoals,
        required,
        met: item.unlockRequirementValue !== undefined && snapshot.completedGoals >= required,
      };
    }
    case 'challenge': {
      const required = item.unlockRequirementValue ?? 0;
      return {
        current: snapshot.completedChallenges,
        required,
        met: item.unlockRequirementValue !== undefined && snapshot.completedChallenges >= required,
      };
    }
    case 'coins': {
      const required = item.unlockRequirementValue ?? 0;
      return { current: 0, required, met: false };
    }
  }
}

export function unlockSourceFor(item: Doc<'catalogItems'>): UnlockSource {
  switch (item.unlockRequirementType) {
    case 'none':
      return 'starter';
    case 'plan':
      return 'plan';
    case 'level':
      return 'level';
    case 'streak':
      return 'streak';
    case 'goal':
      return 'goal';
    case 'challenge':
      return 'challenge';
    case 'coins':
      return 'purchase';
  }
}

export function itemEligibility(item: Doc<'catalogItems'>, snapshot: UnlockSnapshot) {
  const planEligible = planIncludes(snapshot.plan, item.planRequired);
  const requirement = requirementProgress(item, snapshot);
  return {
    planEligible,
    requirement,
    eligible: item.isActive && planEligible && requirement.met,
  };
}

export async function getUnlockSnapshot(
  ctx: ReadContext,
  userId: Id<'users'>,
): Promise<UnlockSnapshot> {
  const [plan, progress, completedGoals, completedChallenges] = await Promise.all([
    getCurrentPlan(ctx, userId),
    ctx.db
      .query('userProgress')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique(),
    ctx.db
      .query('goals')
      .withIndex('by_userId_and_status', (builder) =>
        builder.eq('userId', userId).eq('status', 'completed'),
      )
      .collect(),
    ctx.db
      .query('challengeParticipants')
      .withIndex('by_userId_and_status', (builder) =>
        builder.eq('userId', userId).eq('status', 'completed'),
      )
      .collect(),
  ]);

  if (!progress) throw new ConvexError({ code: 'PROGRESS_NOT_FOUND' });

  return {
    plan,
    level: progress.level,
    currentStreak: progress.currentStreak,
    completedGoals: completedGoals.length,
    completedChallenges: completedChallenges.length,
  };
}

/** Idempotent, server-only primitive. All eligibility is checked from authoritative data. */
export async function unlockItemForUser(
  ctx: WriteContext,
  args: { userId: Id<'users'>; itemId: Id<'catalogItems'>; now?: number },
) {
  const item = await ctx.db.get(args.itemId);
  if (!item) throw new ConvexError({ code: 'CATALOG_ITEM_NOT_FOUND' });

  const existing = await ctx.db
    .query('userInventory')
    .withIndex('by_userId_and_itemId', (builder) =>
      builder.eq('userId', args.userId).eq('itemId', args.itemId),
    )
    .first();
  if (existing) return { inventoryId: existing._id, item, newlyUnlocked: false };

  const snapshot = await getUnlockSnapshot(ctx, args.userId);
  if (!itemEligibility(item, snapshot).eligible) {
    throw new ConvexError({ code: 'ITEM_REQUIREMENTS_NOT_MET' });
  }

  const inventoryId = await ctx.db.insert('userInventory', {
    userId: args.userId,
    itemId: item._id,
    unlockedAt: args.now ?? Date.now(),
    unlockSource: unlockSourceFor(item),
    isEquipped: false,
  });
  return { inventoryId, item, newlyUnlocked: true };
}

/** Discovers and grants every currently eligible active item exactly once. */
export async function checkUnlocksForUser(
  ctx: WriteContext,
  userId: Id<'users'>,
  now = Date.now(),
) {
  const [items, inventory, snapshot] = await Promise.all([
    ctx.db.query('catalogItems').collect(),
    ctx.db
      .query('userInventory')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .collect(),
    getUnlockSnapshot(ctx, userId),
  ]);
  const ownedIds = new Set(inventory.map((entry) => entry.itemId));
  const newlyUnlocked: Doc<'catalogItems'>[] = [];

  for (const item of items) {
    if (ownedIds.has(item._id) || !itemEligibility(item, snapshot).eligible) continue;
    await ctx.db.insert('userInventory', {
      userId,
      itemId: item._id,
      unlockedAt: now,
      unlockSource: unlockSourceFor(item),
      isEquipped: false,
    });
    ownedIds.add(item._id);
    newlyUnlocked.push(item);
  }

  return newlyUnlocked;
}
