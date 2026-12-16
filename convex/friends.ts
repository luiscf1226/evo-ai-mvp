import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import { mutation, query } from './_generated/server';
import { getEffectiveStreak } from './services/gamificationService';
import { getUserTimezone } from './services/usageLimitService';

const relationshipValidator = v.union(
  v.literal('none'),
  v.literal('pending_sent'),
  v.literal('pending_received'),
  v.literal('friend'),
);

const userSnippetValidator = v.object({
  userId: v.id('users'),
  name: v.string(),
  image: v.optional(v.string()),
});

const searchResultValidator = v.object({
  ...userSnippetValidator.fields,
  relationship: relationshipValidator,
});

const friendValidator = v.object({
  ...userSnippetValidator.fields,
  level: v.number(),
  currentStreak: v.number(),
});

const requestValidator = v.object({
  requestId: v.id('friendships'),
  ...userSnippetValidator.fields,
  createdAt: v.number(),
});

type FriendsContext = Pick<QueryCtx | MutationCtx, 'db'>;

function socialError(code: string): never {
  throw new ConvexError({ code });
}

async function requireCurrentUser(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) socialError('AUTH_REQUIRED');

  const user = await ctx.db.get(userId);
  if (!user || user.deletedAt) socialError('USER_NOT_FOUND');

  return { userId, user };
}

async function findRelationship(
  ctx: FriendsContext,
  firstUserId: Id<'users'>,
  secondUserId: Id<'users'>,
) {
  const [forward, reverse] = await Promise.all([
    ctx.db
      .query('friendships')
      .withIndex('by_requesterUserId_and_receiverUserId', (builder) =>
        builder.eq('requesterUserId', firstUserId).eq('receiverUserId', secondUserId),
      )
      .first(),
    ctx.db
      .query('friendships')
      .withIndex('by_requesterUserId_and_receiverUserId', (builder) =>
        builder.eq('requesterUserId', secondUserId).eq('receiverUserId', firstUserId),
      )
      .first(),
  ]);

  return forward ?? reverse;
}

function relationshipForUser(
  friendship: Doc<'friendships'> | null | undefined,
  userId: Id<'users'>,
) {
  if (!friendship || friendship.status === 'rejected') return 'none' as const;
  if (friendship.status === 'accepted') return 'friend' as const;
  if (friendship.status === 'blocked') return 'none' as const;
  return friendship.requesterUserId === userId
    ? ('pending_sent' as const)
    : ('pending_received' as const);
}

function normalizeSearch(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('es');
}

export const searchUsers = query({
  args: { searchTerm: v.string() },
  returns: v.array(searchResultValidator),
  handler: async (ctx, args) => {
    const { userId } = await requireCurrentUser(ctx);
    const searchTerm = normalizeSearch(args.searchTerm);
    if (searchTerm.length < 2 || searchTerm.length > 50) {
      socialError('INVALID_SEARCH_TERM');
    }

    const users = await ctx.db.query('users').collect();
    const matches = users
      .filter(
        (candidate) =>
          candidate._id !== userId &&
          !candidate.deletedAt &&
          normalizeSearch(candidate.name).includes(searchTerm),
      )
      .sort((left, right) => left.name.localeCompare(right.name, 'es'))
      .slice(0, 20);

    const results = await Promise.all(
      matches.map(async (candidate) => {
        const [friendship, profile] = await Promise.all([
          findRelationship(ctx, userId, candidate._id),
          ctx.db
            .query('profiles')
            .withIndex('by_userId', (builder) => builder.eq('userId', candidate._id))
            .unique(),
        ]);
        const relationship = relationshipForUser(friendship, userId);
        const visibility = profile?.profileVisibility ?? 'public';
        // 'private' never surfaces in search; 'friends' only surfaces once already connected.
        if (visibility === 'private') return null;
        if (visibility === 'friends' && relationship !== 'friend') return null;
        return {
          userId: candidate._id,
          name: candidate.name,
          image: candidate.image,
          relationship,
        };
      }),
    );

    return results.filter((result): result is NonNullable<typeof result> => result !== null);
  },
});

export const sendFriendRequest = mutation({
  args: { receiverUserId: v.id('users') },
  returns: v.object({ requestId: v.id('friendships'), status: v.literal('pending') }),
  handler: async (ctx, args) => {
    const { userId } = await requireCurrentUser(ctx);
    if (args.receiverUserId === userId) socialError('SELF_FRIEND_REQUEST');

    const receiver = await ctx.db.get(args.receiverUserId);
    if (!receiver || receiver.deletedAt) socialError('USER_NOT_FOUND');

    const receiverProfile = await ctx.db
      .query('profiles')
      .withIndex('by_userId', (builder) => builder.eq('userId', args.receiverUserId))
      .unique();
    // A private profile can't be reached even by a directly-known id, not just search.
    if (receiverProfile?.profileVisibility === 'private') socialError('USER_NOT_FOUND');

    const existing = await findRelationship(ctx, userId, args.receiverUserId);
    if (existing?.status === 'accepted') socialError('ALREADY_FRIENDS');
    if (existing?.status === 'pending') socialError('FRIEND_REQUEST_EXISTS');
    if (existing?.status === 'blocked') socialError('FRIEND_REQUEST_NOT_ALLOWED');

    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, {
        requesterUserId: userId,
        receiverUserId: args.receiverUserId,
        status: 'pending',
        updatedAt: now,
      });
      return { requestId: existing._id, status: 'pending' as const };
    }

    const requestId = await ctx.db.insert('friendships', {
      requesterUserId: userId,
      receiverUserId: args.receiverUserId,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    });
    return { requestId, status: 'pending' as const };
  },
});

export const acceptFriendRequest = mutation({
  args: { requestId: v.id('friendships') },
  returns: v.object({ status: v.literal('accepted') }),
  handler: async (ctx, args) => {
    const { userId } = await requireCurrentUser(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request || request.status !== 'pending') socialError('FRIEND_REQUEST_NOT_FOUND');
    if (request.receiverUserId !== userId) socialError('FRIEND_REQUEST_FORBIDDEN');

    await ctx.db.patch(request._id, { status: 'accepted', updatedAt: Date.now() });
    return { status: 'accepted' as const };
  },
});

export const rejectFriendRequest = mutation({
  args: { requestId: v.id('friendships') },
  returns: v.object({ status: v.literal('rejected') }),
  handler: async (ctx, args) => {
    const { userId } = await requireCurrentUser(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request || request.status !== 'pending') socialError('FRIEND_REQUEST_NOT_FOUND');
    if (request.receiverUserId !== userId) socialError('FRIEND_REQUEST_FORBIDDEN');

    await ctx.db.patch(request._id, { status: 'rejected', updatedAt: Date.now() });
    return { status: 'rejected' as const };
  },
});

export const removeFriend = mutation({
  args: { friendUserId: v.id('users') },
  returns: v.object({ removed: v.boolean() }),
  handler: async (ctx, args) => {
    const { userId } = await requireCurrentUser(ctx);
    if (args.friendUserId === userId) socialError('FRIENDSHIP_NOT_FOUND');

    const friendship = await findRelationship(ctx, userId, args.friendUserId);
    if (!friendship || friendship.status !== 'accepted') socialError('FRIENDSHIP_NOT_FOUND');

    await ctx.db.delete(friendship._id);
    return { removed: true };
  },
});

export const getFriends = query({
  args: {},
  returns: v.object({
    friends: v.array(friendValidator),
    incomingRequests: v.array(requestValidator),
  }),
  handler: async (ctx) => {
    const { userId } = await requireCurrentUser(ctx);
    const now = Date.now();
    const [requestedAccepted, receivedAccepted, incoming] = await Promise.all([
      ctx.db
        .query('friendships')
        .withIndex('by_requesterUserId_and_status', (builder) =>
          builder.eq('requesterUserId', userId).eq('status', 'accepted'),
        )
        .collect(),
      ctx.db
        .query('friendships')
        .withIndex('by_receiverUserId_and_status', (builder) =>
          builder.eq('receiverUserId', userId).eq('status', 'accepted'),
        )
        .collect(),
      ctx.db
        .query('friendships')
        .withIndex('by_receiverUserId_and_status', (builder) =>
          builder.eq('receiverUserId', userId).eq('status', 'pending'),
        )
        .collect(),
    ]);

    const friendIds = [
      ...requestedAccepted.map((friendship) => friendship.receiverUserId),
      ...receivedAccepted.map((friendship) => friendship.requesterUserId),
    ];
    const friends = (
      await Promise.all(
        friendIds.map(async (friendUserId) => {
          const [user, progress, timezone] = await Promise.all([
            ctx.db.get(friendUserId),
            ctx.db
              .query('userProgress')
              .withIndex('by_userId', (builder) => builder.eq('userId', friendUserId))
              .unique(),
            getUserTimezone(ctx, friendUserId),
          ]);
          if (!user || user.deletedAt) return null;
          return {
            userId: user._id,
            name: user.name,
            image: user.image,
            level: progress?.level ?? 1,
            currentStreak: progress ? getEffectiveStreak(progress, now, timezone).currentStreak : 0,
          };
        }),
      )
    )
      .filter((friend): friend is NonNullable<typeof friend> => friend !== null)
      .sort((left, right) => left.name.localeCompare(right.name, 'es'));

    const incomingRequests = (
      await Promise.all(
        incoming.map(async (request) => {
          const requester = await ctx.db.get(request.requesterUserId);
          if (!requester || requester.deletedAt) return null;
          return {
            requestId: request._id,
            userId: requester._id,
            name: requester.name,
            image: requester.image,
            createdAt: request.createdAt,
          };
        }),
      )
    )
      .filter((request): request is NonNullable<typeof request> => request !== null)
      .sort((left, right) => right.createdAt - left.createdAt);

    return { friends, incomingRequests };
  },
});
