import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import { internalQuery, mutation, query } from './_generated/server';
import {
  assertCanComplete,
  assertCanDelete,
  assertCanReschedule,
  computeManualMissionReward,
  statusForDayBoundary,
  type MissionDifficulty,
  type MissionImportance,
  type MissionStatus,
} from './lib/missionRules';
import { getUsagePeriodStart } from './lib/timeWindows';
import {
  missionDifficultyValidator,
  missionImportanceValidator,
  missionValidator,
} from './validators';

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_TITLE_LENGTH = 3;
const MAX_TITLE_LENGTH = 90;
const MIN_DESCRIPTION_LENGTH = 3;
const MAX_DESCRIPTION_LENGTH = 240;
const MIN_ESTIMATED_MINUTES = 5;
const MAX_ESTIMATED_MINUTES = 180;

async function requireUserId(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
  return userId;
}

async function requireOwnedMission(
  ctx: QueryCtx | MutationCtx,
  userId: Id<'users'>,
  missionId: Id<'missions'>,
) {
  const mission = await ctx.db.get(missionId);
  if (!mission) throw new ConvexError({ code: 'MISSION_NOT_FOUND' });
  if (mission.userId !== userId) throw new ConvexError({ code: 'MISSION_FORBIDDEN' });
  return mission;
}

async function getUserTimezone(ctx: QueryCtx | MutationCtx, userId: Id<'users'>) {
  const profile = await ctx.db
    .query('profiles')
    .withIndex('by_userId', (builder) => builder.eq('userId', userId))
    .unique();
  return profile?.timezone ?? 'UTC';
}

export const getTodayMissions = query({
  args: {},
  returns: v.array(missionValidator),
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const timezone = await getUserTimezone(ctx, userId);
    const todayStart = getUsagePeriodStart(Date.now(), 'day', timezone);
    const tomorrowStart = todayStart + DAY_MS;

    const missions = await ctx.db
      .query('missions')
      .withIndex('by_userId_and_date', (builder) =>
        builder.eq('userId', userId).gte('date', todayStart).lt('date', tomorrowStart),
      )
      .collect();

    return missions
      .filter((mission) => mission.status !== 'archived')
      .sort((left, right) => left.createdAt - right.createdAt);
  },
});

export const getMissionById = query({
  args: { missionId: v.id('missions') },
  returns: missionValidator,
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    return requireOwnedMission(ctx, userId, args.missionId);
  },
});

export const createManualMission = mutation({
  args: {
    title: v.string(),
    description: v.string(),
    estimatedMinutes: v.number(),
    difficulty: missionDifficultyValidator,
    importance: missionImportanceValidator,
    goalId: v.optional(v.id('goals')),
    date: v.optional(v.number()),
  },
  returns: missionValidator,
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);

    const title = args.title.trim().replace(/\s+/g, ' ');
    const description = args.description.trim().replace(/\s+/g, ' ');
    if (title.length < MIN_TITLE_LENGTH || title.length > MAX_TITLE_LENGTH) {
      throw new ConvexError({
        code: 'INVALID_MISSION_TITLE',
        minLength: MIN_TITLE_LENGTH,
        maxLength: MAX_TITLE_LENGTH,
      });
    }
    if (
      description.length < MIN_DESCRIPTION_LENGTH ||
      description.length > MAX_DESCRIPTION_LENGTH
    ) {
      throw new ConvexError({
        code: 'INVALID_MISSION_DESCRIPTION',
        minLength: MIN_DESCRIPTION_LENGTH,
        maxLength: MAX_DESCRIPTION_LENGTH,
      });
    }
    if (
      !Number.isFinite(args.estimatedMinutes) ||
      args.estimatedMinutes < MIN_ESTIMATED_MINUTES ||
      args.estimatedMinutes > MAX_ESTIMATED_MINUTES
    ) {
      throw new ConvexError({
        code: 'INVALID_MISSION_DURATION',
        minMinutes: MIN_ESTIMATED_MINUTES,
        maxMinutes: MAX_ESTIMATED_MINUTES,
      });
    }

    let goalId: Id<'goals'> | undefined;
    if (args.goalId) {
      const goal = await ctx.db.get(args.goalId);
      if (!goal || goal.userId !== userId) throw new ConvexError({ code: 'GOAL_NOT_FOUND' });
      goalId = goal._id;
    }

    const timezone = await getUserTimezone(ctx, userId);
    const now = Date.now();
    const todayStart = getUsagePeriodStart(now, 'day', timezone);
    const targetDayStart = args.date ? getUsagePeriodStart(args.date, 'day', timezone) : todayStart;
    if (targetDayStart < todayStart) {
      throw new ConvexError({ code: 'MISSION_DATE_IN_PAST' });
    }

    const { xpReward, coinReward } = computeManualMissionReward(args.difficulty, args.importance);
    const status = statusForDayBoundary(targetDayStart, todayStart);

    const missionId = await ctx.db.insert('missions', {
      userId,
      goalId,
      title,
      description,
      date: targetDayStart,
      estimatedMinutes: Math.round(args.estimatedMinutes),
      difficulty: args.difficulty,
      importance: args.importance,
      xpReward,
      coinReward,
      status,
      source: 'manual',
      createdAt: now,
      updatedAt: now,
    });

    const mission = await ctx.db.get(missionId);
    if (!mission) throw new ConvexError({ code: 'MISSION_CREATE_FAILED' });
    return mission;
  },
});

export const completeMission = mutation({
  args: { missionId: v.id('missions') },
  returns: v.object({ mission: missionValidator, alreadyCompleted: v.boolean() }),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const mission = await requireOwnedMission(ctx, userId, args.missionId);
    const { alreadyCompleted } = assertCanComplete(mission.status);
    if (alreadyCompleted) {
      return { mission, alreadyCompleted: true };
    }

    const now = Date.now();
    await ctx.db.patch(mission._id, { status: 'completed', completedAt: now, updatedAt: now });
    const updated = await ctx.db.get(mission._id);
    if (!updated) throw new ConvexError({ code: 'MISSION_NOT_FOUND' });
    return { mission: updated, alreadyCompleted: false };
  },
});

export const moveMission = mutation({
  args: { missionId: v.id('missions'), targetDate: v.number() },
  returns: missionValidator,
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (!Number.isFinite(args.targetDate)) {
      throw new ConvexError({ code: 'INVALID_TARGET_DATE' });
    }

    const mission = await requireOwnedMission(ctx, userId, args.missionId);
    assertCanReschedule(mission.status);

    const timezone = await getUserTimezone(ctx, userId);
    const now = Date.now();
    const todayStart = getUsagePeriodStart(now, 'day', timezone);
    const targetDayStart = getUsagePeriodStart(args.targetDate, 'day', timezone);
    if (targetDayStart < todayStart) {
      throw new ConvexError({ code: 'MISSION_TARGET_DATE_IN_PAST' });
    }

    const status = statusForDayBoundary(targetDayStart, todayStart);
    await ctx.db.patch(mission._id, { date: targetDayStart, status, updatedAt: now });
    const updated = await ctx.db.get(mission._id);
    if (!updated) throw new ConvexError({ code: 'MISSION_NOT_FOUND' });
    return updated;
  },
});

export const postponeMission = mutation({
  args: { missionId: v.id('missions') },
  returns: missionValidator,
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const mission = await requireOwnedMission(ctx, userId, args.missionId);
    assertCanReschedule(mission.status);

    const timezone = await getUserTimezone(ctx, userId);
    const now = Date.now();
    const todayStart = getUsagePeriodStart(now, 'day', timezone);
    const tomorrowStart = todayStart + DAY_MS;

    await ctx.db.patch(mission._id, { date: tomorrowStart, status: 'postponed', updatedAt: now });
    const updated = await ctx.db.get(mission._id);
    if (!updated) throw new ConvexError({ code: 'MISSION_NOT_FOUND' });
    return updated;
  },
});

export const deleteMission = mutation({
  args: { missionId: v.id('missions') },
  returns: v.object({
    missionId: v.id('missions'),
    archived: v.boolean(),
    alreadyArchived: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const mission = await requireOwnedMission(ctx, userId, args.missionId);
    const { alreadyArchived } = assertCanDelete(mission.status);
    if (alreadyArchived) {
      return { missionId: mission._id, archived: true, alreadyArchived: true };
    }

    await ctx.db.patch(mission._id, { status: 'archived', updatedAt: Date.now() });
    return { missionId: mission._id, archived: true, alreadyArchived: false };
  },
});

const REWARD_DIFFICULTIES: MissionDifficulty[] = ['easy', 'medium', 'hard'];
const REWARD_IMPORTANCES: MissionImportance[] = ['low', 'medium', 'high'];

export const verifyMissionRules = internalQuery({
  args: {},
  returns: v.object({
    verified: v.boolean(),
    rewardCombinationsChecked: v.number(),
    transitionCasesChecked: v.number(),
  }),
  handler: async () => {
    let rewardCombinationsChecked = 0;
    for (const difficulty of REWARD_DIFFICULTIES) {
      for (const importance of REWARD_IMPORTANCES) {
        const reward = computeManualMissionReward(difficulty, importance);
        if (reward.xpReward <= 0 || reward.coinReward <= 0) {
          throw new Error(`INVALID_MANUAL_REWARD:${difficulty}:${importance}`);
        }
        rewardCombinationsChecked += 1;
      }
    }
    const easyLow = computeManualMissionReward('easy', 'low');
    const hardHigh = computeManualMissionReward('hard', 'high');
    if (!(hardHigh.xpReward > easyLow.xpReward)) {
      throw new Error('REWARD_SCALE_NOT_MONOTONIC');
    }

    let transitionCasesChecked = 0;
    for (const status of ['pending', 'active_today', 'postponed'] as MissionStatus[]) {
      if (assertCanComplete(status).alreadyCompleted) {
        throw new Error(`UNEXPECTED_ALREADY_COMPLETED:${status}`);
      }
      transitionCasesChecked += 1;
    }
    if (!assertCanComplete('completed').alreadyCompleted) {
      throw new Error('COMPLETE_NOT_IDEMPOTENT');
    }
    transitionCasesChecked += 1;

    for (const status of ['archived', 'skipped'] as MissionStatus[]) {
      let rejected = false;
      try {
        assertCanComplete(status);
      } catch {
        rejected = true;
      }
      if (!rejected) throw new Error(`COMPLETE_SHOULD_REJECT:${status}`);
      transitionCasesChecked += 1;
    }

    for (const status of ['completed', 'archived'] as MissionStatus[]) {
      let rejected = false;
      try {
        assertCanReschedule(status);
      } catch {
        rejected = true;
      }
      if (!rejected) throw new Error(`RESCHEDULE_SHOULD_REJECT:${status}`);
      transitionCasesChecked += 1;
    }
    for (const status of ['pending', 'active_today', 'postponed', 'skipped'] as MissionStatus[]) {
      assertCanReschedule(status);
      transitionCasesChecked += 1;
    }

    if (!assertCanDelete('archived').alreadyArchived) {
      throw new Error('DELETE_IDEMPOTENCY_BROKEN:archived');
    }
    if (assertCanDelete('pending').alreadyArchived) {
      throw new Error('DELETE_IDEMPOTENCY_BROKEN:pending');
    }
    transitionCasesChecked += 2;

    if (statusForDayBoundary(1000, 1000) !== 'active_today') {
      throw new Error('DAY_BOUNDARY_TODAY_MISMATCH');
    }
    if (statusForDayBoundary(2000, 1000) !== 'pending') {
      throw new Error('DAY_BOUNDARY_FUTURE_MISMATCH');
    }
    transitionCasesChecked += 2;

    return { verified: true, rewardCombinationsChecked, transitionCasesChecked };
  },
});
