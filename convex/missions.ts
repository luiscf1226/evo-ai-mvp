import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import { internalQuery, mutation, query } from './_generated/server';
import {
  awardXpForUser,
  calculateMissionRewards,
  updateStreakForUser,
} from './services/gamificationService';
import {
  recalculateGoalProgressForUser,
  recalculateMilestoneProgressForUser,
} from './services/goalProgressService';
import { queueRewardUnlockedPush } from './notifications';
import { checkUnlocksForUser } from './services/rewardService';
import { awardCoinsForUser, getUserTimezone } from './services/usageLimitService';
import {
  getLocalClock,
  getLocalDayRange,
  getLocalTimestampForDay,
  getNextLocalDayStart,
  getUsagePeriodStart,
} from './lib/timeWindows';
import {
  missionDifficultyValidator,
  missionImportanceValidator,
  missionScheduleValidator,
  missionValidator,
  catalogItemDocumentValidator,
} from './validators';

type DatabaseContext = Pick<QueryCtx | MutationCtx, 'db'>;

const MAX_MISSION_RANGE_DAYS = 62;

const progressResultValidator = v.object({
  mission: missionValidator,
  goalProgressPercent: v.optional(v.number()),
  milestoneProgressPercent: v.optional(v.number()),
});

async function requireCurrentUserId(ctx: Parameters<typeof getAuthUserId>[0]) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
  return userId;
}

/** Only the owner may read or modify their own missions (system_design §13.1). */
async function requireOwnedMission(
  ctx: DatabaseContext,
  userId: Id<'users'>,
  missionId: Id<'missions'>,
): Promise<Doc<'missions'>> {
  const mission = await ctx.db.get(missionId);
  if (!mission || mission.userId !== userId) {
    throw new ConvexError({ code: 'MISSION_NOT_FOUND' });
  }
  return mission;
}

async function getTodayStart(ctx: DatabaseContext, userId: Id<'users'>, now: number) {
  const timezone = await getUserTimezone(ctx, userId);
  return { timezone, todayStart: getUsagePeriodStart(now, 'day', timezone) };
}

type MissionSchedule = {
  scheduledAt?: number;
  reminderOffsetMinutes?: 0 | 5 | 10 | 15 | 30 | 60;
};

/**
 * Mission scheduling contract:
 * - `date` is always the user's local-day midnight, stored as a UTC timestamp.
 * - `scheduledAt` is an exact UTC instant and must belong to `date` in the user's timezone.
 * - `reminderOffsetMinutes` is only valid with `scheduledAt` and uses the approved lead times.
 * - Omitting `schedule` means an untimed mission with no reminder.
 */
function validateMissionSchedule(
  targetDate: number | undefined,
  schedule: MissionSchedule | undefined,
  timezone: string,
  todayStart: number,
  now: number,
) {
  if (targetDate !== undefined && !Number.isFinite(targetDate)) {
    throw new ConvexError({ code: 'INVALID_TARGET_DATE' });
  }
  const date = getUsagePeriodStart(targetDate ?? now, 'day', timezone);
  if (!Number.isFinite(date) || date < todayStart) {
    throw new ConvexError({ code: 'INVALID_TARGET_DATE' });
  }

  const scheduledAt = schedule?.scheduledAt;
  const reminderOffsetMinutes = schedule?.reminderOffsetMinutes;
  if (scheduledAt === undefined) {
    if (reminderOffsetMinutes !== undefined) {
      throw new ConvexError({ code: 'REMINDER_REQUIRES_SCHEDULE' });
    }
    return { date, scheduledAt: undefined, reminderOffsetMinutes: undefined };
  }
  if (!Number.isFinite(scheduledAt) || scheduledAt < now) {
    throw new ConvexError({ code: 'INVALID_SCHEDULED_TIME' });
  }
  if (getUsagePeriodStart(scheduledAt, 'day', timezone) !== date) {
    throw new ConvexError({ code: 'SCHEDULED_TIME_DATE_MISMATCH' });
  }
  return { date, scheduledAt, reminderOffsetMinutes };
}

function sortMissions(left: Doc<'missions'>, right: Doc<'missions'>) {
  return (
    left.date - right.date ||
    (left.scheduledAt ?? Number.POSITIVE_INFINITY) -
      (right.scheduledAt ?? Number.POSITIVE_INFINITY) ||
    left.createdAt - right.createdAt ||
    left._id.localeCompare(right._id)
  );
}

async function recalculateMissionProgress(ctx: MutationCtx, mission: Doc<'missions'>) {
  const [goalProgressPercent, milestoneProgressPercent] = await Promise.all([
    mission.goalId ? recalculateGoalProgressForUser(ctx, mission.goalId) : Promise.resolve(null),
    mission.milestoneId
      ? recalculateMilestoneProgressForUser(ctx, mission.milestoneId)
      : Promise.resolve(null),
  ]);
  return {
    goalProgressPercent: goalProgressPercent ?? undefined,
    milestoneProgressPercent: milestoneProgressPercent ?? undefined,
  };
}

export const getTodayMissions = query({
  args: {},
  returns: v.array(missionValidator),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const now = Date.now();
    const timezone = await getUserTimezone(ctx, userId);
    const { start: todayStart, end: todayEnd } = getLocalDayRange(now, timezone);

    const missions = await ctx.db
      .query('missions')
      .withIndex('by_userId_and_date', (queryBuilder) =>
        queryBuilder.eq('userId', userId).gte('date', todayStart).lt('date', todayEnd),
      )
      .collect();

    return missions.filter((mission) => mission.status !== 'archived').sort(sortMissions);
  },
});

/**
 * Returns an owner-only, deterministic mission range for calendar surfaces.
 * `startDate` is inclusive and `endDate` is exclusive; both are interpreted in the user's timezone.
 * The range may span at most 62 local calendar days and excludes archived missions by default.
 */
export const getMissionsInRange = query({
  args: {
    startDate: v.number(),
    endDate: v.number(),
    includeArchived: v.optional(v.boolean()),
  },
  returns: v.array(missionValidator),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    if (!Number.isFinite(args.startDate) || !Number.isFinite(args.endDate)) {
      throw new ConvexError({ code: 'INVALID_MISSION_RANGE' });
    }
    const timezone = await getUserTimezone(ctx, userId);
    const start = getUsagePeriodStart(args.startDate, 'day', timezone);
    const end = getUsagePeriodStart(args.endDate, 'day', timezone);
    const maxEnd = getUsagePeriodStart(
      Date.UTC(
        getLocalClock(start, timezone).year,
        getLocalClock(start, timezone).month - 1,
        getLocalClock(start, timezone).day + MAX_MISSION_RANGE_DAYS,
      ),
      'day',
      timezone,
    );
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end > maxEnd) {
      throw new ConvexError({ code: 'INVALID_MISSION_RANGE' });
    }

    const missions = await ctx.db
      .query('missions')
      .withIndex('by_userId_and_date', (builder) =>
        builder.eq('userId', userId).gte('date', start).lt('date', end),
      )
      .collect();
    return missions
      .filter((mission) => args.includeArchived === true || mission.status !== 'archived')
      .sort(sortMissions);
  },
});

export const getMissionById = query({
  args: { missionId: v.id('missions') },
  returns: missionValidator,
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    return requireOwnedMission(ctx, userId, args.missionId);
  },
});

async function insertManualMission(
  ctx: MutationCtx,
  userId: Id<'users'>,
  args: {
    title: string;
    description: string;
    estimatedMinutes: number;
    difficulty: Doc<'missions'>['difficulty'];
    importance: Doc<'missions'>['importance'];
    goalId?: Id<'goals'>;
    milestoneId?: Id<'milestones'>;
    targetDate?: number;
    schedule?: MissionSchedule;
  },
) {
  const title = args.title.trim().replace(/\s+/g, ' ');
  const description = args.description.trim().replace(/\s+/g, ' ');
  if (title.length < 3 || title.length > 90) {
    throw new ConvexError({ code: 'INVALID_MISSION_TITLE' });
  }
  if (description.length < 3 || description.length > 240) {
    throw new ConvexError({ code: 'INVALID_MISSION_DESCRIPTION' });
  }
  if (
    !Number.isFinite(args.estimatedMinutes) ||
    args.estimatedMinutes < 5 ||
    args.estimatedMinutes > 180
  ) {
    throw new ConvexError({ code: 'INVALID_ESTIMATED_MINUTES' });
  }

  if (args.goalId) {
    const goal = await ctx.db.get(args.goalId);
    if (!goal || goal.userId !== userId) throw new ConvexError({ code: 'GOAL_NOT_FOUND' });
  }
  if (args.milestoneId) {
    const milestone = await ctx.db.get(args.milestoneId);
    if (!milestone || milestone.userId !== userId) {
      throw new ConvexError({ code: 'MILESTONE_NOT_FOUND' });
    }
    if (args.goalId && milestone.goalId !== args.goalId) {
      throw new ConvexError({ code: 'MILESTONE_GOAL_MISMATCH' });
    }
  }

  const now = Date.now();
  const { timezone, todayStart } = await getTodayStart(ctx, userId, now);
  const schedule = validateMissionSchedule(
    args.targetDate,
    args.schedule,
    timezone,
    todayStart,
    now,
  );

  const { xpReward, coinReward } = calculateMissionRewards(args.difficulty, args.importance);
  const missionId = await ctx.db.insert('missions', {
    userId,
    goalId: args.goalId,
    milestoneId: args.milestoneId,
    title,
    description,
    date: schedule.date,
    scheduledAt: schedule.scheduledAt,
    reminderOffsetMinutes: schedule.reminderOffsetMinutes,
    scheduleVersion: schedule.scheduledAt === undefined ? undefined : 1,
    estimatedMinutes: Math.round(args.estimatedMinutes),
    difficulty: args.difficulty,
    importance: args.importance,
    xpReward,
    coinReward,
    status: schedule.date === todayStart ? 'active_today' : 'pending',
    source: 'manual',
    createdAt: now,
    updatedAt: now,
  });

  if (args.goalId) await recalculateGoalProgressForUser(ctx, args.goalId);
  if (args.milestoneId) await recalculateMilestoneProgressForUser(ctx, args.milestoneId);

  const mission = await ctx.db.get(missionId);
  if (!mission) throw new ConvexError({ code: 'MISSION_CREATE_FAILED' });
  return mission;
}

export const createManualMission = mutation({
  args: {
    title: v.string(),
    description: v.string(),
    estimatedMinutes: v.number(),
    difficulty: missionDifficultyValidator,
    importance: missionImportanceValidator,
    goalId: v.optional(v.id('goals')),
    milestoneId: v.optional(v.id('milestones')),
    targetDate: v.optional(v.number()),
    schedule: v.optional(missionScheduleValidator),
  },
  returns: missionValidator,
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    return insertManualMission(ctx, userId, args);
  },
});

/**
 * Home quick-add: one title becomes today's mission/todo with safe defaults.
 * Keeps the pet-mission engine; people who need a checklist can add items fast.
 */
export const createQuickTodo = mutation({
  args: {
    title: v.string(),
    targetDate: v.optional(v.number()),
    schedule: v.optional(missionScheduleValidator),
  },
  returns: missionValidator,
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const title = args.title.trim().replace(/\s+/g, ' ');
    return insertManualMission(ctx, userId, {
      title,
      description: title,
      estimatedMinutes: 15,
      difficulty: 'easy',
      importance: 'medium',
      targetDate: args.targetDate,
      schedule: args.schedule,
    });
  },
});

const completeMissionResultValidator = v.object({
  mission: missionValidator,
  alreadyCompleted: v.boolean(),
  xpAwarded: v.number(),
  coinsAwarded: v.number(),
  coinCapped: v.boolean(),
  level: v.number(),
  leveledUp: v.boolean(),
  currentStreak: v.number(),
  longestStreak: v.number(),
  goalProgressPercent: v.optional(v.number()),
  milestoneProgressPercent: v.optional(v.number()),
  newlyUnlocked: v.array(catalogItemDocumentValidator),
});

/** Completing an already-completed mission is a no-op — no double rewards. */
export async function completeMissionForUser(
  ctx: MutationCtx,
  userId: Id<'users'>,
  missionId: Id<'missions'>,
) {
  const mission = await requireOwnedMission(ctx, userId, missionId);

  if (mission.status === 'completed') {
    const progress = await ctx.db
      .query('userProgress')
      .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
      .unique();
    const goal = mission.goalId ? await ctx.db.get(mission.goalId) : null;
    const milestone = mission.milestoneId ? await ctx.db.get(mission.milestoneId) : null;
    return {
      mission,
      alreadyCompleted: true,
      xpAwarded: 0,
      coinsAwarded: 0,
      coinCapped: false,
      level: progress?.level ?? 1,
      leveledUp: false,
      currentStreak: progress?.currentStreak ?? 0,
      longestStreak: progress?.longestStreak ?? 0,
      goalProgressPercent: goal?.progressPercent,
      milestoneProgressPercent: milestone?.progressPercent,
      newlyUnlocked: [],
    };
  }
  if (mission.status === 'archived') {
    throw new ConvexError({ code: 'MISSION_ARCHIVED' });
  }

  const now = Date.now();
  await ctx.db.patch(mission._id, { status: 'completed', completedAt: now, updatedAt: now });

  const xpResult = await awardXpForUser(ctx, {
    userId,
    sourceType: 'mission',
    sourceId: mission._id,
    amount: mission.xpReward,
    description: `Misión completada: ${mission.title}`,
    now,
  });

  let coinsAwarded = 0;
  let coinCapped = false;
  if (mission.coinReward > 0) {
    try {
      await awardCoinsForUser(ctx, {
        userId,
        requestId: `mission-complete:${mission._id}`,
        amount: mission.coinReward,
        sourceType: 'mission',
        sourceId: mission._id,
        description: `Misión completada: ${mission.title}`,
      });
      coinsAwarded = mission.coinReward;
    } catch (error) {
      const code =
        error instanceof ConvexError ? (error.data as { code?: string })?.code : undefined;
      if (code === 'WEEKLY_COIN_LIMIT_REACHED') {
        coinCapped = true;
      } else {
        throw error;
      }
    }
  }

  const streakResult = await updateStreakForUser(ctx, { userId, now });
  const { goalProgressPercent, milestoneProgressPercent } = await recalculateMissionProgress(
    ctx,
    mission,
  );
  const newlyUnlocked = await checkUnlocksForUser(ctx, userId, now);

  const updatedMission = await ctx.db.get(mission._id);
  if (!updatedMission) throw new ConvexError({ code: 'MISSION_NOT_FOUND' });

  return {
    mission: updatedMission,
    alreadyCompleted: false,
    xpAwarded: mission.xpReward,
    coinsAwarded,
    coinCapped,
    level: xpResult.level,
    leveledUp: xpResult.leveledUp,
    currentStreak: streakResult.currentStreak,
    longestStreak: streakResult.longestStreak,
    goalProgressPercent,
    milestoneProgressPercent,
    newlyUnlocked,
  };
}

export const completeMission = mutation({
  args: { missionId: v.id('missions') },
  returns: completeMissionResultValidator,
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const result = await completeMissionForUser(ctx, userId, args.missionId);
    await queueRewardUnlockedPush(ctx, userId, result.newlyUnlocked);
    return result;
  },
});

export const moveMission = mutation({
  args: { missionId: v.id('missions'), targetDate: v.number() },
  returns: progressResultValidator,
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const mission = await requireOwnedMission(ctx, userId, args.missionId);
    if (mission.status === 'completed' || mission.status === 'archived') {
      throw new ConvexError({ code: 'MISSION_NOT_MOVABLE' });
    }

    const now = Date.now();
    const { timezone, todayStart } = await getTodayStart(ctx, userId, now);
    const targetDayStart = getUsagePeriodStart(args.targetDate, 'day', timezone);
    if (targetDayStart < todayStart) {
      throw new ConvexError({ code: 'INVALID_TARGET_DATE' });
    }

    await ctx.db.patch(mission._id, {
      date: targetDayStart,
      scheduledAt:
        mission.scheduledAt === undefined
          ? undefined
          : getLocalTimestampForDay(targetDayStart, mission.scheduledAt, timezone),
      scheduleVersion:
        mission.scheduledAt === undefined ? undefined : (mission.scheduleVersion ?? 0) + 1,
      status: targetDayStart === todayStart ? 'active_today' : 'pending',
      updatedAt: now,
    });

    const progress = await recalculateMissionProgress(ctx, mission);
    const updatedMission = await ctx.db.get(mission._id);
    if (!updatedMission) throw new ConvexError({ code: 'MISSION_NOT_FOUND' });
    return { mission: updatedMission, ...progress };
  },
});

export const postponeMission = mutation({
  args: { missionId: v.id('missions') },
  returns: progressResultValidator,
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const mission = await requireOwnedMission(ctx, userId, args.missionId);
    if (mission.status === 'completed' || mission.status === 'archived') {
      throw new ConvexError({ code: 'MISSION_NOT_MOVABLE' });
    }

    const now = Date.now();
    const { timezone, todayStart } = await getTodayStart(ctx, userId, now);
    const targetDayStart = getNextLocalDayStart(todayStart, timezone);
    await ctx.db.patch(mission._id, {
      date: targetDayStart,
      scheduledAt:
        mission.scheduledAt === undefined
          ? undefined
          : getLocalTimestampForDay(targetDayStart, mission.scheduledAt, timezone),
      scheduleVersion:
        mission.scheduledAt === undefined ? undefined : (mission.scheduleVersion ?? 0) + 1,
      status: 'postponed',
      updatedAt: now,
    });

    const progress = await recalculateMissionProgress(ctx, mission);
    const updatedMission = await ctx.db.get(mission._id);
    if (!updatedMission) throw new ConvexError({ code: 'MISSION_NOT_FOUND' });
    return { mission: updatedMission, ...progress };
  },
});

/** Set, change, or clear the optional time/reminder while keeping the mission day authoritative. */
export const setMissionSchedule = mutation({
  args: {
    missionId: v.id('missions'),
    targetDate: v.number(),
    schedule: v.optional(missionScheduleValidator),
  },
  returns: missionValidator,
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const mission = await requireOwnedMission(ctx, userId, args.missionId);
    if (mission.status === 'completed' || mission.status === 'archived') {
      throw new ConvexError({ code: 'MISSION_NOT_SCHEDULABLE' });
    }

    const now = Date.now();
    const { timezone, todayStart } = await getTodayStart(ctx, userId, now);
    const schedule = validateMissionSchedule(
      args.targetDate,
      args.schedule,
      timezone,
      todayStart,
      now,
    );
    await ctx.db.patch(mission._id, {
      date: schedule.date,
      scheduledAt: schedule.scheduledAt,
      reminderOffsetMinutes: schedule.reminderOffsetMinutes,
      scheduleVersion:
        schedule.scheduledAt === undefined ? undefined : (mission.scheduleVersion ?? 0) + 1,
      status: schedule.date === todayStart ? 'active_today' : 'pending',
      updatedAt: now,
    });
    const updatedMission = await ctx.db.get(mission._id);
    if (!updatedMission) throw new ConvexError({ code: 'MISSION_NOT_FOUND' });
    return updatedMission;
  },
});

const deleteMissionResultValidator = v.object({
  missionId: v.id('missions'),
  archived: v.boolean(),
  goalProgressPercent: v.optional(v.number()),
  milestoneProgressPercent: v.optional(v.number()),
});

/** Deletes archive rather than hard-delete, preserving history (issue #14). */
export const deleteMission = mutation({
  args: { missionId: v.id('missions') },
  returns: deleteMissionResultValidator,
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const mission = await requireOwnedMission(ctx, userId, args.missionId);
    if (mission.status === 'archived') {
      return { missionId: mission._id, archived: true };
    }

    await ctx.db.patch(mission._id, { status: 'archived', updatedAt: Date.now() });
    const { goalProgressPercent, milestoneProgressPercent } = await recalculateMissionProgress(
      ctx,
      mission,
    );
    return {
      missionId: mission._id,
      archived: true,
      goalProgressPercent,
      milestoneProgressPercent,
    };
  },
});

export const verifyMissionEngineCases = internalQuery({
  args: {},
  returns: v.object({
    verified: v.boolean(),
    rewardCasesChecked: v.number(),
    dayWindowChecked: v.boolean(),
  }),
  handler: async () => {
    const expectedRewards: [
      Doc<'missions'>['difficulty'],
      Doc<'missions'>['importance'],
      number,
      number,
    ][] = [
      ['easy', 'low', 10, 2],
      ['easy', 'high', 20, 4],
      ['medium', 'medium', 30, 6],
      ['hard', 'low', 50, 10],
      ['hard', 'high', 60, 12],
    ];
    for (const [difficulty, importance, expectedXp, expectedCoins] of expectedRewards) {
      const { xpReward, coinReward } = calculateMissionRewards(difficulty, importance);
      if (xpReward !== expectedXp || coinReward !== expectedCoins) {
        throw new Error(`INVALID_MISSION_REWARD:${difficulty}:${importance}`);
      }
    }

    const timezone = 'America/Tegucigalpa';
    const now = Date.UTC(2026, 5, 15, 18);
    const todayStart = getUsagePeriodStart(now, 'day', timezone);
    const tomorrowStart = getNextLocalDayStart(todayStart, timezone);
    if (tomorrowStart <= todayStart || todayStart > now) {
      throw new Error('INVALID_DAY_WINDOW');
    }

    return {
      verified: true,
      rewardCasesChecked: expectedRewards.length,
      dayWindowChecked: true,
    };
  },
});
