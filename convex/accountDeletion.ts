import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { mutation } from './_generated/server';
import { deleteAccountForUser } from './services/accountDeletionService';

async function requireCurrentUserId(ctx: Parameters<typeof getAuthUserId>[0]) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
  return userId;
}

/**
 * Deletes the caller's account: cascades a hard delete across every table
 * they own (see services/accountDeletionService) and soft-deletes the users
 * row. The client must sign the user out immediately after this succeeds.
 */
export const deleteAccount = mutation({
  args: {},
  returns: v.object({ deletedAt: v.number() }),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const user = await ctx.db.get(userId);
    if (!user || user.deletedAt) throw new ConvexError({ code: 'USER_NOT_FOUND' });

    const deletedAt = await deleteAccountForUser(ctx, userId);
    return { deletedAt };
  },
});
