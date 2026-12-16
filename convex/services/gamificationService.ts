import { ConvexError } from 'convex/values';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { getUsagePeriodStart } from '../lib/timeWindows';
import { getUserTimezone } from './usageLimitService';

type ReadContext = Pick<QueryCtx | MutationCtx, 'db'>;
type WriteContext = Pick<MutationCtx, 'db'>;

export type MissionDifficulty = Doc<'missions'>['difficulty'];
export type MissionImportance = Doc<'missions'>['importance'];

/** XP formula per system_design_evo_ai.md §11.1: base by difficulty + bonus by importance. */
export const BASE_XP_BY_DIFFICULTY: Record<MissionDifficulty, number> = {
  easy: 10,
  medium: 25,
  hard: 50,
};

export const IMPORTANCE_XP_BONUS: Record<MissionImportance, number> = {
  low: 0,
  medium: 5,
  high: 10,
};

export function calculateMissionRewards(
  difficulty: MissionDifficulty,
  importance: MissionImportance,
) {
  const xpReward = BASE_XP_BY_DIFFICULTY[difficulty] + IMPORTANCE_XP_BONUS[importance];
  // Coins aren't given an explicit raw formula in the spec; this mirrors the
  // ~20% xp:coin ratio already used by the AI plan generator's mock output.
  const coinReward = Math.max(1, Math.round(xpReward / 5));
  return { xpReward, coinReward };
}

const LEVEL_BASE_XP = 100;
const LEVEL_STEP_XP = 50;

/**
 * Total XP required to reach `level`. threshold(1) = 0, and each level requires
 * 50 more XP than the last step (matches L1=0, L2=100, L3=250, L4=450, L5=700
 * from especificacion_tecnica_funcional_mvp_app_crecimiento_ia.md §11.3).
 */
function levelThreshold(level: number) {
  if (level <= 1) return 0;
  const stepsAboveOne = level - 1;
  return LEVEL_BASE_XP * stepsAboveOne + (LEVEL_STEP_XP * stepsAboveOne * (stepsAboveOne - 1)) / 2;
}

export function calculateLevel(totalXp: number) {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (levelThreshold(level + 1) <= safeXp) {
    level += 1;
  }
  return {
    level,
    xpIntoLevel: safeXp - levelThreshold(level),
    xpToNextLevel: levelThreshold(level + 1) - safeXp,
  };
}

export type XpSourceType = Doc<'xpEvents'>['sourceType'];
export type XpSourceId =
  Id<'missions'> | Id<'checkIns'> | Id<'conversations'> | Id<'challenges'> | Id<'goals'>;

export type AwardXpArgs = {
  userId: Id<'users'>;
  sourceType: XpSourceType;
  sourceId?: XpSourceId;
  amount: number;
  description: string;
  now?: number;
};

export type AwardXpResult = {
  xpEventId: Id<'xpEvents'>;
  totalXp: number;
  level: number;
  xpIntoLevel: number;
  xpToNextLevel: number;
  weeklyXp: number;
  monthlyXp: number;
  leveledUp: boolean;
};

/** Only the backend may call this — clients never assign XP directly (system_design §13.1). */
export async function awardXpForUser(ctx: WriteContext, args: AwardXpArgs): Promise<AwardXpResult> {
  if (!Number.isFinite(args.amount) || args.amount <= 0) {
    throw new ConvexError({ code: 'INVALID_XP_AMOUNT' });
  }
  const now = args.now ?? Date.now();
  const progress = await ctx.db
    .query('userProgress')
    .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', args.userId))
    .unique();
  if (!progress) throw new ConvexError({ code: 'PROGRESS_NOT_FOUND' });

  const xpEventId = await ctx.db.insert('xpEvents', {
    userId: args.userId,
    sourceType: args.sourceType,
    sourceId: args.sourceId,
    amount: args.amount,
    description: args.description.trim().slice(0, 200),
    createdAt: now,
  });

  const totalXp = progress.totalXp + args.amount;
  const previousLevel = calculateLevel(progress.totalXp).level;
  const { level, xpIntoLevel, xpToNextLevel } = calculateLevel(totalXp);

  const timezone = await getUserTimezone(ctx, args.userId);
  const weekStart = getUsagePeriodStart(now, 'week', timezone);
  const monthStart = getUsagePeriodStart(now, 'month', timezone);
  const [weeklyEvents, monthlyEvents] = await Promise.all([
    ctx.db
      .query('xpEvents')
      .withIndex('by_userId_and_createdAt', (queryBuilder) =>
        queryBuilder.eq('userId', args.userId).gte('createdAt', weekStart),
      )
      .collect(),
    ctx.db
      .query('xpEvents')
      .withIndex('by_userId_and_createdAt', (queryBuilder) =>
        queryBuilder.eq('userId', args.userId).gte('createdAt', monthStart),
      )
      .collect(),
  ]);
  const weeklyXp = weeklyEvents.reduce((total, event) => total + event.amount, 0);
  const monthlyXp = monthlyEvents.reduce((total, event) => total + event.amount, 0);

  await ctx.db.patch(progress._id, { totalXp, level, weeklyXp, monthlyXp, updatedAt: now });

  return {
    xpEventId,
    totalXp,
    level,
    xpIntoLevel,
    xpToNextLevel,
    weeklyXp,
    monthlyXp,
    leveledUp: level > previousLevel,
  };
}

export type UpdateStreakResult = {
  currentStreak: number;
  longestStreak: number;
  streakChanged: boolean;
};

/**
 * Start of the local day before the one that starts at `todayStart`. Computed from the
 * instant just before midnight instead of `todayStart - DAY_MS`, because local days are
 * 23h or 25h long on DST transitions and the fixed offset would miss "yesterday".
 */
export function getPreviousLocalDayStart(todayStart: number, timezone: string) {
  return getUsagePeriodStart(todayStart - 1, 'day', timezone);
}

/**
 * A stored streak stays alive only while the last valid activity was today or yesterday
 * (local time). `userProgress.currentStreak` is only rewritten on the next activity, so
 * every read must go through this to avoid showing a streak the user already lost.
 */
export function getEffectiveStreak(
  progress: Pick<Doc<'userProgress'>, 'currentStreak' | 'lastActivityDate'>,
  now: number,
  timezone: string,
) {
  if (progress.currentStreak <= 0 || progress.lastActivityDate === undefined) {
    return { currentStreak: 0, isAlive: false, activeToday: false };
  }
  const todayStart = getUsagePeriodStart(now, 'day', timezone);
  const lastActivityDayStart = getUsagePeriodStart(progress.lastActivityDate, 'day', timezone);
  const activeToday = lastActivityDayStart === todayStart;
  const isAlive =
    activeToday || lastActivityDayStart === getPreviousLocalDayStart(todayStart, timezone);
  return { currentStreak: isAlive ? progress.currentStreak : 0, isAlive, activeToday };
}

/**
 * A streak is kept alive by at least one valid activity per local day
 * (system_design_evo_ai.md §11.3). Same local day as last time: no change.
 * Exactly the next local day: streak increments. Any bigger gap: streak resets to 1.
 */
export async function updateStreakForUser(
  ctx: WriteContext,
  args: { userId: Id<'users'>; now?: number },
): Promise<UpdateStreakResult> {
  const now = args.now ?? Date.now();
  const progress = await ctx.db
    .query('userProgress')
    .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', args.userId))
    .unique();
  if (!progress) throw new ConvexError({ code: 'PROGRESS_NOT_FOUND' });

  const timezone = await getUserTimezone(ctx, args.userId);
  const todayStart = getUsagePeriodStart(now, 'day', timezone);
  const lastActivityDayStart =
    progress.lastActivityDate !== undefined
      ? getUsagePeriodStart(progress.lastActivityDate, 'day', timezone)
      : undefined;

  if (lastActivityDayStart === todayStart) {
    return {
      currentStreak: progress.currentStreak,
      longestStreak: progress.longestStreak,
      streakChanged: false,
    };
  }

  const isConsecutiveDay = lastActivityDayStart === getPreviousLocalDayStart(todayStart, timezone);
  const currentStreak = isConsecutiveDay ? progress.currentStreak + 1 : 1;
  const longestStreak = Math.max(progress.longestStreak, currentStreak);

  await ctx.db.patch(progress._id, {
    currentStreak,
    longestStreak,
    lastActivityDate: now,
    updatedAt: now,
  });

  return { currentStreak, longestStreak, streakChanged: true };
}

export type UserProgressSummary = {
  totalXp: number;
  level: number;
  xpIntoLevel: number;
  xpToNextLevel: number;
  currentStreak: number;
  longestStreak: number;
  weeklyXp: number;
  monthlyXp: number;
  coinBalance: number;
  lastActivityDate?: number;
};

/** Read model for progress. `currentStreak` is the effective streak (0 once a day was missed). */
export async function getUserProgressSummary(
  ctx: ReadContext,
  userId: Id<'users'>,
  now = Date.now(),
): Promise<UserProgressSummary> {
  const progress = await ctx.db
    .query('userProgress')
    .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
    .unique();
  if (!progress) throw new ConvexError({ code: 'PROGRESS_NOT_FOUND' });

  const timezone = await getUserTimezone(ctx, userId);
  const { level, xpIntoLevel, xpToNextLevel } = calculateLevel(progress.totalXp);
  return {
    totalXp: progress.totalXp,
    level,
    xpIntoLevel,
    xpToNextLevel,
    currentStreak: getEffectiveStreak(progress, now, timezone).currentStreak,
    longestStreak: progress.longestStreak,
    weeklyXp: progress.weeklyXp,
    monthlyXp: progress.monthlyXp,
    coinBalance: progress.coinBalance,
    lastActivityDate: progress.lastActivityDate,
  };
}
