import { ConvexError } from 'convex/values';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import { getCurrentPlan } from '../lib/entitlements';
import { planIncludes } from './rewardService';

type WriteContext = Pick<MutationCtx, 'db'>;

export type EquipResult = {
  item: Doc<'catalogItems'>;
  equipped: boolean;
};

async function requireEquippableItem(
  ctx: WriteContext,
  userId: Id<'users'>,
  itemId: Id<'catalogItems'>,
  targetType: Doc<'catalogItems'>['targetType'],
) {
  const item = await ctx.db.get(itemId);
  if (!item || !item.isActive) throw new ConvexError({ code: 'CATALOG_ITEM_NOT_FOUND' });
  if (item.targetType !== targetType) throw new ConvexError({ code: 'CATALOG_ITEM_WRONG_TARGET' });

  const owned = await ctx.db
    .query('userInventory')
    .withIndex('by_userId_and_itemId', (builder) =>
      builder.eq('userId', userId).eq('itemId', itemId),
    )
    .first();
  if (!owned) throw new ConvexError({ code: 'ITEM_NOT_UNLOCKED' });

  const plan = await getCurrentPlan(ctx, userId);
  if (!planIncludes(plan, item.planRequired)) {
    throw new ConvexError({ code: 'PLAN_REQUIRED', planRequired: item.planRequired });
  }

  return item;
}

/** Marks an inventory row equipped/unequipped, if it exists. No-op for items with no inventory row. */
async function setInventoryEquipped(
  ctx: WriteContext,
  userId: Id<'users'>,
  itemId: Id<'catalogItems'>,
  isEquipped: boolean,
) {
  const entry = await ctx.db
    .query('userInventory')
    .withIndex('by_userId_and_itemId', (builder) =>
      builder.eq('userId', userId).eq('itemId', itemId),
    )
    .first();
  if (entry && entry.isEquipped !== isEquipped) {
    await ctx.db.patch(entry._id, { isEquipped });
  }
}

/**
 * Toggles `itemId` within an equipped-items array, keeping at most one item per
 * itemType equipped at a time (e.g. one skin, one accessory). Equipping an item
 * silently replaces any other item of the same itemType.
 */
function toggleSlot(
  equippedItems: Id<'catalogItems'>[],
  item: Doc<'catalogItems'>,
  equippedDocs: Map<Id<'catalogItems'>, Doc<'catalogItems'>>,
) {
  const isCurrentlyEquipped = equippedItems.includes(item._id);
  if (isCurrentlyEquipped) {
    return {
      equipped: false,
      nextEquipped: equippedItems.filter((id) => id !== item._id),
      replacedIds: [] as Id<'catalogItems'>[],
    };
  }

  const replacedIds = equippedItems.filter(
    (id) => equippedDocs.get(id)?.itemType === item.itemType,
  );
  return {
    equipped: true,
    nextEquipped: [...equippedItems.filter((id) => !replacedIds.includes(id)), item._id],
    replacedIds,
  };
}

async function loadEquippedDocs(ctx: WriteContext, equippedItems: Id<'catalogItems'>[]) {
  const pairs = await Promise.all(
    equippedItems.map(async (id) => [id, await ctx.db.get(id)] as const),
  );
  return new Map(pairs.flatMap(([id, doc]) => (doc ? [[id, doc] as const] : [])));
}

export async function equipAvatarItemForUser(
  ctx: WriteContext,
  userId: Id<'users'>,
  itemId: Id<'catalogItems'>,
  now = Date.now(),
): Promise<EquipResult> {
  const item = await requireEquippableItem(ctx, userId, itemId, 'avatar');
  const avatarState = await ctx.db
    .query('avatarStates')
    .withIndex('by_userId', (builder) => builder.eq('userId', userId))
    .unique();
  if (!avatarState) throw new ConvexError({ code: 'AVATAR_STATE_NOT_FOUND' });

  if (item.itemType === 'aura') {
    const previousAuraId = avatarState.currentAura;
    const equipping = previousAuraId !== itemId;
    await ctx.db.patch(avatarState._id, {
      currentAura: equipping ? itemId : undefined,
      updatedAt: now,
    });
    await setInventoryEquipped(ctx, userId, itemId, equipping);
    if (equipping && previousAuraId && previousAuraId !== itemId) {
      await setInventoryEquipped(ctx, userId, previousAuraId, false);
    }
    return { item, equipped: equipping };
  }

  const equippedDocs = await loadEquippedDocs(ctx, avatarState.equippedItems);
  const { equipped, nextEquipped, replacedIds } = toggleSlot(
    avatarState.equippedItems,
    item,
    equippedDocs,
  );
  await ctx.db.patch(avatarState._id, { equippedItems: nextEquipped, updatedAt: now });
  await setInventoryEquipped(ctx, userId, itemId, equipped);
  await Promise.all(replacedIds.map((id) => setInventoryEquipped(ctx, userId, id, false)));
  return { item, equipped };
}

export async function equipPetItemForUser(
  ctx: WriteContext,
  userId: Id<'users'>,
  itemId: Id<'catalogItems'>,
  now = Date.now(),
): Promise<EquipResult> {
  const item = await requireEquippableItem(ctx, userId, itemId, 'pet');
  const petState = await ctx.db
    .query('petStates')
    .withIndex('by_userId', (builder) => builder.eq('userId', userId))
    .unique();
  if (!petState) throw new ConvexError({ code: 'PET_STATE_NOT_FOUND' });

  const equippedDocs = await loadEquippedDocs(ctx, petState.equippedItems);
  const { equipped, nextEquipped, replacedIds } = toggleSlot(
    petState.equippedItems,
    item,
    equippedDocs,
  );
  await ctx.db.patch(petState._id, { equippedItems: nextEquipped, updatedAt: now });
  await setInventoryEquipped(ctx, userId, itemId, equipped);
  await Promise.all(replacedIds.map((id) => setInventoryEquipped(ctx, userId, id, false)));
  return { item, equipped };
}
