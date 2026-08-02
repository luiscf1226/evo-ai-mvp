import type { Id, TableNames } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';

async function deleteAll(ctx: MutationCtx, rows: { _id: Id<TableNames> }[]) {
  await Promise.all(rows.map((row) => ctx.db.delete(row._id)));
}

/**
 * Hard-deletes every row this user owns across every user-scoped table.
 * catalogItems is deliberately excluded — it's global seed data, not user data.
 */
async function deleteOwnedRows(ctx: MutationCtx, userId: Id<'users'>) {
  await deleteAll(
    ctx,
    await ctx.db
      .query('messages')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('conversations')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('checkIns')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('xpEvents')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('coinEvents')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('userInventory')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('missions')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('milestones')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('goals')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('growthAreas')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('onboardingDrafts')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('planPreviews')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('pushTokens')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('notificationPreferences')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('aiUsage')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('subscriptions')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('avatarStates')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('petStates')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('userProgress')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('challengeParticipants')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  // profiles last: nothing above reads it, and it's the most-referenced-elsewhere row.
  await deleteAll(
    ctx,
    await ctx.db
      .query('profiles')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
}

async function deleteFriendshipsForUser(ctx: MutationCtx, userId: Id<'users'>) {
  const [sent, received] = await Promise.all([
    ctx.db
      .query('friendships')
      .withIndex('by_requesterUserId', (b) => b.eq('requesterUserId', userId))
      .collect(),
    ctx.db
      .query('friendships')
      .withIndex('by_receiverUserId', (b) => b.eq('receiverUserId', userId))
      .collect(),
  ]);
  await deleteAll(ctx, [...sent, ...received]);
}

/**
 * Challenges the user created stay alive when other participants remain (their
 * challengeParticipants rows still reference the challenge) — only the creator
 * link is cleared. A challenge with no other participants is hard-deleted.
 * Must run after this user's own challengeParticipants rows are already gone,
 * so "other participants" only counts people who are still actually in it.
 */
async function detachCreatedChallenges(ctx: MutationCtx, userId: Id<'users'>) {
  const created = await ctx.db
    .query('challenges')
    .withIndex('by_creatorUserId', (b) => b.eq('creatorUserId', userId))
    .collect();

  await Promise.all(
    created.map(async (challenge) => {
      const remainingParticipants = await ctx.db
        .query('challengeParticipants')
        .withIndex('by_challengeId', (b) => b.eq('challengeId', challenge._id))
        .collect();
      if (remainingParticipants.length === 0) {
        await ctx.db.delete(challenge._id);
      } else {
        await ctx.db.patch(challenge._id, { creatorUserId: undefined });
      }
    }),
  );
}

/**
 * Cascades a hard delete across every table the user owns, then soft-deletes
 * the users row itself (sets deletedAt) so it can still be referenced by other
 * users' historical data (e.g. a challenge they won together).
 */
export async function deleteAccountForUser(ctx: MutationCtx, userId: Id<'users'>) {
  await deleteOwnedRows(ctx, userId);
  await deleteFriendshipsForUser(ctx, userId);
  await detachCreatedChallenges(ctx, userId);

  const deletedAt = Date.now();
  await ctx.db.patch(userId, { deletedAt, updatedAt: deletedAt });
  return deletedAt;
}
