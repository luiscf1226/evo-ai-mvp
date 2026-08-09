import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import { mutation, query } from './_generated/server';
import { getCurrentPlan } from './lib/entitlements';
import { getUsagePeriodStart } from './lib/timeWindows';
import { awardXpForUser, updateStreakForUser } from './services/gamificationService';
import { queueRewardUnlockedPush } from './notifications';
import { checkUnlocksForUser } from './services/rewardService';
import { awardCoinsForUser, getUserTimezone } from './services/usageLimitService';
import { catalogItemDocumentValidator } from './validators';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_DURATION_DAYS = 7;
const CHALLENGE_XP_REWARD = 60;
const CHALLENGE_COIN_REWARD = 12;

const participantStatusValidator = v.union(
  v.literal('invited'),
  v.literal('active'),
  v.literal('completed'),
  v.literal('left'),
);

const challengeStatusValidator = v.union(
  v.literal('draft'),
  v.literal('active'),
  v.literal('completed'),
  v.literal('cancelled'),
  v.literal('archived'),
);

const participantViewValidator = v.object({
  userId: v.id('users'),
  name: v.string(),
  image: v.optional(v.string()),
  status: participantStatusValidator,
  progress: v.number(),
  joinedAt: v.optional(v.number()),
  completedAt: v.optional(v.number()),
});

const challengeViewValidator = v.object({
  challengeId: v.id('challenges'),
  title: v.string(),
  description: v.string(),
  startDate: v.number(),
  endDate: v.number(),
  xpReward: v.number(),
  coinReward: v.number(),
  status: challengeStatusValidator,
  isCreator: v.boolean(),
  currentUserStatus: participantStatusValidator,
  currentUserProgress: v.number(),
  participants: v.array(participantViewValidator),
  winnerUserId: v.optional(v.id('users')),
});

type ReadContext = Pick<QueryCtx | MutationCtx, 'db'>;

function challengeError(code: string, details?: Record<string, unknown>): never {
  throw new ConvexError({ code, ...details });
}

async function requireCurrentUserId(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) challengeError('AUTH_REQUIRED');
  const user = await ctx.db.get(userId);
  if (!user || user.deletedAt) challengeError('USER_NOT_FOUND');
  return userId;
}

async function requireFriendChallengePlan(ctx: ReadContext, userId: Id<'users'>) {
  const plan = await getCurrentPlan(ctx, userId);
  if (plan === 'free') {
    challengeError('FRIEND_CHALLENGES_REQUIRE_PRO', { plan, requiredPlan: 'pro' });
  }
  return plan;
}

async function areFriends(ctx: ReadContext, firstUserId: Id<'users'>, secondUserId: Id<'users'>) {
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
  return forward?.status === 'accepted' || reverse?.status === 'accepted';
}

function normalizeText(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

async function requireFriendChallenge(
  ctx: ReadContext,
  challengeId: Id<'challenges'>,
): Promise<Doc<'challenges'>> {
  const challenge = await ctx.db.get(challengeId);
  if (!challenge || challenge.type !== 'friend') challengeError('CHALLENGE_NOT_FOUND');
  return challenge;
}

async function requireParticipant(
  ctx: ReadContext,
  challengeId: Id<'challenges'>,
  userId: Id<'users'>,
) {
  const participant = await ctx.db
    .query('challengeParticipants')
    .withIndex('by_challengeId_and_userId', (builder) =>
      builder.eq('challengeId', challengeId).eq('userId', userId),
    )
    .unique();
  if (!participant || participant.status === 'left') challengeError('CHALLENGE_NOT_FOUND');
  return participant;
}

async function inviteFriendToChallenge(
  ctx: MutationCtx,
  challenge: Doc<'challenges'>,
  creatorUserId: Id<'users'>,
  friendUserId: Id<'users'>,
) {
  if (friendUserId === creatorUserId) challengeError('SELF_CHALLENGE_INVITE');
  const friend = await ctx.db.get(friendUserId);
  if (!friend || friend.deletedAt) challengeError('USER_NOT_FOUND');
  if (!(await areFriends(ctx, creatorUserId, friendUserId))) {
    challengeError('CHALLENGE_INVITE_REQUIRES_FRIENDSHIP');
  }
  if (challenge.creatorUserId !== creatorUserId) challengeError('CHALLENGE_FORBIDDEN');
  if (challenge.status !== 'draft') challengeError('CHALLENGE_ALREADY_STARTED');

  const participants = await ctx.db
    .query('challengeParticipants')
    .withIndex('by_challengeId', (builder) => builder.eq('challengeId', challenge._id))
    .collect();
  const opponent = participants.find((entry) => entry.userId !== creatorUserId);
  if (opponent) challengeError('CHALLENGE_FULL');

  return ctx.db.insert('challengeParticipants', {
    challengeId: challenge._id,
    userId: friendUserId,
    status: 'invited',
    progress: 0,
  });
}

async function challengeView(
  ctx: ReadContext,
  challenge: Doc<'challenges'>,
  currentUserId: Id<'users'>,
) {
  const participantDocs = await ctx.db
    .query('challengeParticipants')
    .withIndex('by_challengeId', (builder) => builder.eq('challengeId', challenge._id))
    .collect();
  const current = participantDocs.find((entry) => entry.userId === currentUserId);
  if (!current || current.status === 'left') challengeError('CHALLENGE_NOT_FOUND');

  const participants = (
    await Promise.all(
      participantDocs
        .filter((entry) => entry.status !== 'left')
        .map(async (entry) => {
          const user = await ctx.db.get(entry.userId);
          if (!user || user.deletedAt) return null;
          return {
            userId: user._id,
            name: user.name,
            image: user.image,
            status: entry.status,
            progress: entry.progress,
            joinedAt: entry.joinedAt,
            completedAt: entry.completedAt,
          };
        }),
    )
  ).filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  const winner = [...participants]
    .filter((entry) => entry.completedAt !== undefined)
    .sort((left, right) => left.completedAt! - right.completedAt!)[0];

  return {
    challengeId: challenge._id,
    title: challenge.title,
    description: challenge.description,
    startDate: challenge.startDate,
    endDate: challenge.endDate,
    xpReward: challenge.xpReward,
    coinReward: challenge.coinReward,
    status: challenge.status,
    isCreator: challenge.creatorUserId === currentUserId,
    currentUserStatus: current.status,
    currentUserProgress: current.progress,
    participants,
    winnerUserId: winner?.userId,
  };
}

export const createFriendChallenge = mutation({
  args: {
    title: v.string(),
    description: v.string(),
    friendUserId: v.optional(v.id('users')),
    durationDays: v.optional(v.number()),
  },
  returns: v.object({
    challengeId: v.id('challenges'),
    invitedParticipantId: v.optional(v.id('challengeParticipants')),
    status: v.literal('draft'),
  }),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await requireFriendChallengePlan(ctx, userId);

    const title = normalizeText(args.title);
    const description = normalizeText(args.description);
    if (title.length < 3 || title.length > 80) challengeError('INVALID_CHALLENGE_TITLE');
    if (description.length < 3 || description.length > 240) {
      challengeError('INVALID_CHALLENGE_DESCRIPTION');
    }
    const durationDays = args.durationDays ?? DEFAULT_DURATION_DAYS;
    if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 30) {
      challengeError('INVALID_CHALLENGE_DURATION');
    }

    const now = Date.now();
    const challengeId = await ctx.db.insert('challenges', {
      title,
      description,
      type: 'friend',
      creatorUserId: userId,
      startDate: now,
      endDate: now + durationDays * DAY_MS,
      xpReward: CHALLENGE_XP_REWARD,
      coinReward: CHALLENGE_COIN_REWARD,
      status: 'draft',
      createdByAI: false,
    });
    await ctx.db.insert('challengeParticipants', {
      challengeId,
      userId,
      status: 'active',
      progress: 0,
      joinedAt: now,
    });

    let invitedParticipantId: Id<'challengeParticipants'> | undefined;
    if (args.friendUserId) {
      const challenge = await ctx.db.get(challengeId);
      if (!challenge) challengeError('CHALLENGE_CREATE_FAILED');
      invitedParticipantId = await inviteFriendToChallenge(
        ctx,
        challenge,
        userId,
        args.friendUserId,
      );
    }

    return { challengeId, invitedParticipantId, status: 'draft' as const };
  },
});

export const inviteFriend = mutation({
  args: { challengeId: v.id('challenges'), friendUserId: v.id('users') },
  returns: v.object({ participantId: v.id('challengeParticipants'), status: v.literal('invited') }),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await requireFriendChallengePlan(ctx, userId);
    const challenge = await requireFriendChallenge(ctx, args.challengeId);
    const participantId = await inviteFriendToChallenge(ctx, challenge, userId, args.friendUserId);
    return { participantId, status: 'invited' as const };
  },
});

export const joinChallenge = mutation({
  args: { challengeId: v.id('challenges') },
  returns: v.object({ status: v.literal('active'), joinedAt: v.number() }),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await requireFriendChallengePlan(ctx, userId);
    const challenge = await requireFriendChallenge(ctx, args.challengeId);
    if (challenge.status !== 'draft') challengeError('CHALLENGE_ALREADY_STARTED');
    const participant = await requireParticipant(ctx, challenge._id, userId);
    if (participant.status !== 'invited') challengeError('CHALLENGE_INVITE_NOT_FOUND');

    const joinedAt = Date.now();
    if (joinedAt > challenge.endDate) challengeError('CHALLENGE_ENDED');
    await ctx.db.patch(participant._id, { status: 'active', joinedAt });
    await ctx.db.patch(challenge._id, { status: 'active' });
    return { status: 'active' as const, joinedAt };
  },
});

export const updateProgress = mutation({
  args: { challengeId: v.id('challenges'), progress: v.number() },
  returns: v.object({ progress: v.number(), status: v.literal('active') }),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const challenge = await requireFriendChallenge(ctx, args.challengeId);
    const participant = await requireParticipant(ctx, challenge._id, userId);
    if (challenge.status !== 'active' || participant.status !== 'active') {
      challengeError('CHALLENGE_NOT_ACTIVE');
    }
    if (Date.now() > challenge.endDate) challengeError('CHALLENGE_ENDED');
    if (!Number.isInteger(args.progress) || args.progress < 0 || args.progress >= 100) {
      challengeError('INVALID_CHALLENGE_PROGRESS');
    }
    if (args.progress < participant.progress) challengeError('CHALLENGE_PROGRESS_CANNOT_DECREASE');

    await ctx.db.patch(participant._id, { progress: args.progress });
    return { progress: args.progress, status: 'active' as const };
  },
});

export const completeChallenge = mutation({
  args: { challengeId: v.id('challenges') },
  returns: v.object({
    alreadyCompleted: v.boolean(),
    xpAwarded: v.number(),
    coinsAwarded: v.number(),
    coinCapped: v.boolean(),
    challengeCompleted: v.boolean(),
    newlyUnlocked: v.array(catalogItemDocumentValidator),
  }),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const challenge = await requireFriendChallenge(ctx, args.challengeId);
    const participant = await requireParticipant(ctx, challenge._id, userId);
    if (participant.status === 'completed') {
      return {
        alreadyCompleted: true,
        xpAwarded: 0,
        coinsAwarded: 0,
        coinCapped: false,
        challengeCompleted: challenge.status === 'completed',
        newlyUnlocked: [],
      };
    }
    if (challenge.status !== 'active' || participant.status !== 'active') {
      challengeError('CHALLENGE_NOT_ACTIVE');
    }
    const now = Date.now();
    if (now > challenge.endDate) challengeError('CHALLENGE_ENDED');

    await ctx.db.patch(participant._id, { status: 'completed', progress: 100, completedAt: now });
    await awardXpForUser(ctx, {
      userId,
      sourceType: 'challenge',
      sourceId: challenge._id,
      amount: challenge.xpReward,
      description: `Reto completado: ${challenge.title}`,
      now,
    });
    await updateStreakForUser(ctx, { userId, now });

    let coinsAwarded = 0;
    let coinCapped = false;
    if (challenge.coinReward > 0) {
      try {
        await awardCoinsForUser(ctx, {
          userId,
          requestId: `challenge-complete:${challenge._id}:${userId}`,
          amount: challenge.coinReward,
          sourceType: 'challenge',
          sourceId: challenge._id,
          description: `Reto completado: ${challenge.title}`,
        });
        coinsAwarded = challenge.coinReward;
      } catch (error) {
        const code =
          error instanceof ConvexError &&
          typeof error.data === 'object' &&
          error.data !== null &&
          'code' in error.data
            ? error.data.code
            : undefined;
        if (code !== 'WEEKLY_COIN_LIMIT_REACHED') throw error;
        coinCapped = true;
      }
    }

    const participants = await ctx.db
      .query('challengeParticipants')
      .withIndex('by_challengeId', (builder) => builder.eq('challengeId', challenge._id))
      .collect();
    const joinedParticipants = participants.filter((entry) =>
      ['active', 'completed'].includes(entry.status),
    );
    const challengeCompleted =
      joinedParticipants.length === 2 &&
      joinedParticipants.every((entry) => entry.status === 'completed');
    if (challengeCompleted) await ctx.db.patch(challenge._id, { status: 'completed' });

    // The participant row is completed before discovery so challenge-based catalog
    // requirements (including the first-challenge pet animation) observe the new state.
    const newlyUnlocked = await checkUnlocksForUser(ctx, userId, now);
    await queueRewardUnlockedPush(ctx, userId, newlyUnlocked, now);
    return {
      alreadyCompleted: false,
      xpAwarded: challenge.xpReward,
      coinsAwarded,
      coinCapped,
      challengeCompleted,
      newlyUnlocked,
    };
  },
});

export const getChallengeProgress = query({
  args: { challengeId: v.id('challenges') },
  returns: challengeViewValidator,
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const challenge = await requireFriendChallenge(ctx, args.challengeId);
    return challengeView(ctx, challenge, userId);
  },
});

export const getMyChallenges = query({
  args: {},
  returns: v.array(challengeViewValidator),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const participantRows = await ctx.db
      .query('challengeParticipants')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .collect();
    const challenges = (
      await Promise.all(
        participantRows
          .filter((entry) => entry.status !== 'left')
          .map(async (entry) => {
            const challenge = await ctx.db.get(entry.challengeId);
            if (!challenge || challenge.type !== 'friend') return null;
            return challengeView(ctx, challenge, userId);
          }),
      )
    ).filter((entry): entry is NonNullable<typeof entry> => entry !== null);
    return challenges.sort((left, right) => right.startDate - left.startDate);
  },
});

export const getFriendLeaderboard = query({
  args: {},
  returns: v.object({
    weekStart: v.number(),
    weekEnd: v.number(),
    entries: v.array(
      v.object({
        rank: v.number(),
        userId: v.id('users'),
        name: v.string(),
        image: v.optional(v.string()),
        weeklyXp: v.number(),
        isCurrentUser: v.boolean(),
      }),
    ),
  }),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const [sent, received, timezone] = await Promise.all([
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
      getUserTimezone(ctx, userId),
    ]);
    const weekStart = getUsagePeriodStart(Date.now(), 'week', timezone);
    const memberIds = [
      userId,
      ...sent.map((friendship) => friendship.receiverUserId),
      ...received.map((friendship) => friendship.requesterUserId),
    ];

    const rows = (
      await Promise.all(
        [...new Set(memberIds)].map(async (memberId) => {
          const [user, events, profile] = await Promise.all([
            ctx.db.get(memberId),
            ctx.db
              .query('xpEvents')
              .withIndex('by_userId_and_createdAt', (builder) =>
                builder.eq('userId', memberId).gte('createdAt', weekStart),
              )
              .collect(),
            ctx.db
              .query('profiles')
              .withIndex('by_userId', (builder) => builder.eq('userId', memberId))
              .unique(),
          ]);
          if (!user || user.deletedAt) return null;
          const isCurrentUser = user._id === userId;
          // Members can hide themselves from friends' leaderboards while still seeing their own.
          if (!isCurrentUser && profile?.leaderboardVisible === false) return null;
          return {
            userId: user._id,
            name: user.name,
            image: user.image,
            weeklyXp: events.reduce((sum, event) => sum + event.amount, 0),
            isCurrentUser,
          };
        }),
      )
    )
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .sort(
        (left, right) =>
          right.weeklyXp - left.weeklyXp || left.name.localeCompare(right.name, 'es'),
      );

    return {
      weekStart,
      weekEnd: weekStart + 7 * DAY_MS,
      entries: rows.map((entry, index) => ({ ...entry, rank: index + 1 })),
    };
  },
});
