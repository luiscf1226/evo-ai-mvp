import { getAuthUserId } from '@convex-dev/auth/server';
import { v } from 'convex/values';

import type { MutationCtx } from './_generated/server';
import { mutation, query } from './_generated/server';
import { isValidTimezone } from './lib/timeWindows';
import { checkUnlocksForUser } from './services/rewardService';

const sessionStateValidator = v.union(
  v.null(),
  v.object({ accountDeleted: v.literal(true) }),
  v.object({
    userId: v.id('users'),
    email: v.string(),
    name: v.string(),
    onboardingCompleted: v.boolean(),
    bootstrapComplete: v.boolean(),
  }),
);

async function requireCurrentUserId(ctx: MutationCtx) {
  const userId = await getAuthUserId(ctx);

  if (!userId) {
    throw new Error('AUTH_REQUIRED');
  }

  const user = await ctx.db.get(userId);
  if (!user || user.deletedAt) {
    throw new Error('ACCOUNT_DELETED');
  }

  return userId;
}

/**
 * Creates every per-user record exactly once after the first successful login.
 * The mutation is deliberately idempotent so reconnects and parallel clients
 * cannot reset progress or duplicate subscription state. Also refuses a
 * deleted account, so a still-valid session token can never resurrect the
 * rows deleteAccount just cascaded away.
 */
export const ensureCurrentUser = mutation({
  args: {
    timezone: v.optional(v.string()),
  },
  returns: v.object({
    createdRecords: v.number(),
    onboardingCompleted: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const now = Date.now();
    let createdRecords = 0;

    const profile = await ctx.db
      .query('profiles')
      .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
      .unique();

    if (!profile) {
      // Every timezone-scoped query throws on an invalid IANA zone rather than
      // silently bucketing missions into the wrong day (see `timeWindows.ts`),
      // so a bad device-reported value must never reach storage: it would
      // permanently crash the calendar, home, and check-in screens for this
      // user on every load. `updateProfile` already guards this on edit;
      // this is the only other place a timezone gets written.
      const reportedTimezone = args.timezone?.trim().slice(0, 100) || 'UTC';
      const timezone = isValidTimezone(reportedTimezone) ? reportedTimezone : 'UTC';
      await ctx.db.insert('profiles', {
        userId,
        country: '',
        timezone,
        language: 'es',
        availableDays: [
          'monday',
          'tuesday',
          'wednesday',
          'thursday',
          'friday',
          'saturday',
          'sunday',
        ],
        availableTimeWindows: [],
        intensityLevel: 'balanced',
        onboardingCompleted: false,
        updatedAt: now,
      });
      createdRecords += 1;
    }

    const progress = await ctx.db
      .query('userProgress')
      .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
      .unique();

    if (!progress) {
      await ctx.db.insert('userProgress', {
        userId,
        totalXp: 0,
        level: 1,
        currentStreak: 0,
        longestStreak: 0,
        weeklyXp: 0,
        monthlyXp: 0,
        coinBalance: 0,
        updatedAt: now,
      });
      createdRecords += 1;
    }

    const subscription = await ctx.db
      .query('subscriptions')
      .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
      .unique();

    if (!subscription) {
      await ctx.db.insert('subscriptions', {
        userId,
        plan: 'free',
        status: 'active',
        provider: 'manual',
        updatedAt: now,
      });
      createdRecords += 1;
    }

    const starterAvatar = await ctx.db
      .query('catalogItems')
      .withIndex('by_slug', (queryBuilder) => queryBuilder.eq('slug', 'avatar-evo-mint-starter'))
      .unique();
    const avatarState = await ctx.db
      .query('avatarStates')
      .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
      .unique();

    if (!avatarState) {
      await ctx.db.insert('avatarStates', {
        userId,
        baseForm: 'evo-mint',
        colorTheme: 'mint',
        equippedItems: starterAvatar ? [starterAvatar._id] : [],
        evolutionStage: 1,
        updatedAt: now,
      });
      createdRecords += 1;
    }

    const starterPet = await ctx.db
      .query('catalogItems')
      .withIndex('by_slug', (queryBuilder) => queryBuilder.eq('slug', 'pet-orbit-starter'))
      .unique();
    const petState = await ctx.db
      .query('petStates')
      .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
      .unique();

    if (!petState) {
      await ctx.db.insert('petStates', {
        userId,
        petType: 'orbit',
        name: 'Orbit',
        mood: 'calm',
        evolutionStage: 1,
        equippedItems: starterPet ? [starterPet._id] : [],
        updatedAt: now,
      });
      createdRecords += 1;
    }

    createdRecords += (await checkUnlocksForUser(ctx, userId, now)).length;

    return {
      createdRecords,
      onboardingCompleted: profile?.onboardingCompleted ?? false,
    };
  },
});

export const getSessionState = query({
  args: {},
  returns: sessionStateValidator,
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      return null;
    }

    const [user, profile, progress, subscription, petState, avatarState] = await Promise.all([
      ctx.db.get(userId),
      ctx.db
        .query('profiles')
        .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
        .unique(),
      ctx.db
        .query('userProgress')
        .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
        .unique(),
      ctx.db
        .query('subscriptions')
        .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
        .unique(),
      ctx.db
        .query('petStates')
        .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
        .unique(),
      ctx.db
        .query('avatarStates')
        .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
        .unique(),
    ]);

    if (!user) {
      return null;
    }

    // Distinct from `null` (no user row at all) so the client signs the caller
    // out instead of re-running ensureCurrentUser and resurrecting the account.
    if (user.deletedAt) {
      return { accountDeleted: true as const };
    }

    return {
      userId,
      email: user.email,
      name: user.name,
      onboardingCompleted: profile?.onboardingCompleted ?? false,
      bootstrapComplete: Boolean(profile && progress && subscription && petState && avatarState),
    };
  },
});
