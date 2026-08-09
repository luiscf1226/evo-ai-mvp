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
      .query('feedbackReports')
      .withIndex('by_userId', (b) => b.eq('userId', userId))
      .collect(),
  );
  await deleteAll(
    ctx,
    await ctx.db
      .query('notificationDeliveries')
      .withIndex('by_userId_and_dayKey', (b) => b.eq('userId', userId))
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
 * Deletes every @convex-dev/auth credential and session tied to this user —
 * password/OAuth secrets, active sessions, refresh tokens, and pending
 * verification codes — so a "deleted" account can't keep signing in and the
 * email becomes free for a future re-registration.
 */
async function deleteAuthDataForUser(ctx: MutationCtx, userId: Id<'users'>) {
  const accounts = await ctx.db
    .query('authAccounts')
    .withIndex('userIdAndProvider', (b) => b.eq('userId', userId))
    .collect();
  await Promise.all(
    accounts.map(async (account) => {
      const codes = await ctx.db
        .query('authVerificationCodes')
        .withIndex('accountId', (b) => b.eq('accountId', account._id))
        .collect();
      await deleteAll(ctx, codes);
      await ctx.db.delete(account._id);
    }),
  );

  const sessions = await ctx.db
    .query('authSessions')
    .withIndex('userId', (b) => b.eq('userId', userId))
    .collect();
  await Promise.all(
    sessions.map(async (session) => {
      const refreshTokens = await ctx.db
        .query('authRefreshTokens')
        .withIndex('sessionId', (b) => b.eq('sessionId', session._id))
        .collect();
      await deleteAll(ctx, refreshTokens);
      await ctx.db.delete(session._id);
    }),
  );
}

/**
 * Cascades a hard delete across every table the user owns, then tombstones the
 * users row (sets deletedAt + anonymizes PII) so historical references from
 * other users (e.g. a shared challenge) stay valid without retaining identity.
 */
export async function deleteAccountForUser(ctx: MutationCtx, userId: Id<'users'>) {
  await deleteOwnedRows(ctx, userId);
  await deleteFriendshipsForUser(ctx, userId);
  await detachCreatedChallenges(ctx, userId);
  await deleteAuthDataForUser(ctx, userId);

  const user = await ctx.db.get(userId);
  if (!user) {
    throw new Error('ACCOUNT_NOT_FOUND');
  }

  const deletedAt = Date.now();
  // Replace (not patch) so optional PII fields are cleared, not left behind.
  await ctx.db.replace(userId, {
    name: 'Deleted User',
    email: `deleted+${userId}@deleted.invalid`,
    authProvider: user.authProvider,
    createdAt: user.createdAt,
    updatedAt: deletedAt,
    deletedAt,
  });
  return deletedAt;
}
