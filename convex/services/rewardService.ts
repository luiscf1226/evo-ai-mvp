import { ConvexError } from 'convex/values';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { getCurrentPlan, type Plan } from '../lib/entitlements';
import { getEffectiveStreak } from './gamificationService';
import { getUserTimezone } from './usageLimitService';

type ReadContext = Pick<QueryCtx | MutationCtx, 'db'>;
type WriteContext = Pick<MutationCtx, 'db'>;

export type UnlockSource = Doc<'userInventory'>['unlockSource'];

export type AppearanceItem = {
  _id: Id<'catalogItems'>;
  slug: string;
  name: string;
  itemType: Doc<'catalogItems'>['itemType'];
  targetType: Doc<'catalogItems'>['targetType'];
  rarity: Doc<'catalogItems'>['rarity'];
  assetUrl: string;
};

export function toAppearanceItem(item: Doc<'catalogItems'>): AppearanceItem {
  return {
    _id: item._id,
    slug: item.slug,
    name: item.name,
    itemType: item.itemType,
    targetType: item.targetType,
    rarity: item.rarity,
    assetUrl: item.assetUrl,
  };
}

/** Resolves owned/equipped catalog item ids to display-ready appearance items, skipping deactivated ones. */
export function resolveAppearanceItems(
  itemIds: Id<'catalogItems'>[],
  catalogById: Map<Id<'catalogItems'>, Doc<'catalogItems'>>,
) {
  return itemIds.flatMap((itemId) => {
    const item = catalogById.get(itemId);
    return item && item.isActive ? [toAppearanceItem(item)] : [];
  });
}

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
  now = Date.now(),
): Promise<UnlockSnapshot> {
  const [plan, progress, completedGoals, completedChallenges, timezone] = await Promise.all([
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
    getUserTimezone(ctx, userId),
  ]);

  if (!progress) throw new ConvexError({ code: 'PROGRESS_NOT_FOUND' });

  return {
    plan,
    level: progress.level,
    currentStreak: getEffectiveStreak(progress, now, timezone).currentStreak,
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

export type InventoryItem = {
  item: Doc<'catalogItems'>;
  unlocked: boolean;
  unlockedAt?: number;
  unlockSource?: UnlockSource;
  isEquipped: boolean;
  isUsableWithCurrentPlan: boolean;
  lockedReason?: 'plan' | 'requirement';
  requirement: ReturnType<typeof requirementProgress> & {
    type: Doc<'catalogItems'>['unlockRequirementType'];
  };
  progressPercent: number;
};

export type InventoryResult = {
  currentPlan: Plan;
  items: InventoryItem[];
};

export function requirementProgressPercent(requirement: { current: number; required: number }) {
  return requirement.required <= 0
    ? 100
    : Math.min(100, Math.round((requirement.current / requirement.required) * 100));
}

function resolveLockedReason(
  owned: boolean,
  eligibility: ReturnType<typeof itemEligibility>,
): InventoryItem['lockedReason'] {
  if (owned) return undefined;
  if (!eligibility.planEligible) return 'plan';
  if (!eligibility.requirement.met) return 'requirement';
  return undefined;
}

/** Full catalog with per-item unlock/equip status for the current user. Shared by rewards.getInventory and progress.getProgressOverview. */
export async function getInventoryForUser(
  ctx: ReadContext,
  userId: Id<'users'>,
): Promise<InventoryResult> {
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
        const requirement = { type: item.unlockRequirementType, ...eligibility.requirement };
        return {
          item,
          unlocked: Boolean(owned),
          unlockedAt: owned?.unlockedAt,
          unlockSource: owned?.unlockSource,
          isEquipped: equippedIds.has(item._id) || (owned?.isEquipped ?? false),
          isUsableWithCurrentPlan: eligibility.planEligible,
          lockedReason: resolveLockedReason(Boolean(owned), eligibility),
          requirement,
          progressPercent: requirementProgressPercent(requirement),
        };
      }),
  };
}

export type NextReward = {
  item: AppearanceItem;
  requirementType: Doc<'catalogItems'>['unlockRequirementType'];
  current: number;
  required: number;
  progressPercent: number;
} | null;

const NEXT_REWARD_REQUIREMENT_TYPES: Doc<'catalogItems'>['unlockRequirementType'][] = [
  'level',
  'streak',
  'goal',
  'challenge',
];

/** Picks the closest-to-unlocking eligible item from an already-computed inventory list (see getInventoryForUser). */
export function pickNextReward(items: InventoryItem[]): NextReward {
  const candidates = items
    .filter(
      (entry) =>
        !entry.unlocked &&
        entry.isUsableWithCurrentPlan &&
        NEXT_REWARD_REQUIREMENT_TYPES.includes(entry.requirement.type),
    )
    .sort(
      (left, right) =>
        right.progressPercent - left.progressPercent ||
        Math.max(left.requirement.required - left.requirement.current, 0) -
          Math.max(right.requirement.required - right.requirement.current, 0) ||
        left.item.createdAt - right.item.createdAt ||
        left.item.slug.localeCompare(right.item.slug),
    );
  const next = candidates[0];
  if (!next) return null;

  return {
    item: toAppearanceItem(next.item),
    requirementType: next.requirement.type,
    current: next.requirement.current,
    required: next.requirement.required,
    progressPercent: next.progressPercent,
  };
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
    getUnlockSnapshot(ctx, userId, now),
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
