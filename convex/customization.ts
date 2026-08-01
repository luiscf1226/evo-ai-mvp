import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { mutation, query } from './_generated/server';
import { equipAvatarItemForUser, equipPetItemForUser } from './services/customizationService';
import { getInventoryForUser } from './services/rewardService';
import { catalogItemDocumentValidator, inventoryItemValidator, planValidator } from './validators';

async function requireCurrentUserId(ctx: Parameters<typeof getAuthUserId>[0]) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
  return userId;
}

const equipResultValidator = v.object({
  item: catalogItemDocumentValidator,
  equipped: v.boolean(),
});

/** Full active catalog, independent of the current user's unlock/equip status. */
export const getCatalog = query({
  args: {},
  returns: v.array(catalogItemDocumentValidator),
  handler: async (ctx) => {
    await requireCurrentUserId(ctx);
    const items = await ctx.db.query('catalogItems').collect();
    return items
      .filter((item) => item.isActive)
      .sort(
        (left, right) => left.createdAt - right.createdAt || left.slug.localeCompare(right.slug),
      );
  },
});

/** Per-user unlock/equip status for every catalog item (see services/rewardService.getInventoryForUser). */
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

/** Toggles an owned avatar item on/off. Equipping replaces any other equipped item of the same itemType. */
export const equipAvatarItem = mutation({
  args: { itemId: v.id('catalogItems') },
  returns: equipResultValidator,
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    return equipAvatarItemForUser(ctx, userId, args.itemId);
  },
});

/** Toggles an owned pet item on/off. Equipping replaces any other equipped item of the same itemType. */
export const equipPetItem = mutation({
  args: { itemId: v.id('catalogItems') },
  returns: equipResultValidator,
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    return equipPetItemForUser(ctx, userId, args.itemId);
  },
});
