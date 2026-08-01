import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { internalQuery, query } from './_generated/server';
import { getUsagePeriodStart } from './lib/timeWindows';
import { calculateLevel, getUserProgressSummary } from './services/gamificationService';

const userProgressValidator = v.object({
  totalXp: v.number(),
  level: v.number(),
  xpIntoLevel: v.number(),
  xpToNextLevel: v.number(),
  currentStreak: v.number(),
  longestStreak: v.number(),
  weeklyXp: v.number(),
  monthlyXp: v.number(),
  coinBalance: v.number(),
  lastActivityDate: v.optional(v.number()),
});

export const getUserProgress = query({
  args: {},
  returns: userProgressValidator,
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
    return getUserProgressSummary(ctx, userId);
  },
});

const LEVEL_THRESHOLD_CASES: [number, number][] = [
  [1, 0],
  [2, 100],
  [3, 250],
  [4, 450],
  [5, 700],
];

export const verifyGamificationCases = internalQuery({
  args: {},
  returns: v.object({
    verified: v.boolean(),
    levelCasesChecked: v.number(),
    streakBoundariesChecked: v.number(),
  }),
  handler: async () => {
    for (const [level, thresholdXp] of LEVEL_THRESHOLD_CASES) {
      const atThreshold = calculateLevel(thresholdXp);
      if (atThreshold.level !== level) {
        throw new Error(`INVALID_LEVEL_THRESHOLD:${level}`);
      }
      if (thresholdXp > 0) {
        const justBelow = calculateLevel(thresholdXp - 1);
        if (justBelow.level !== level - 1) {
          throw new Error(`INVALID_LEVEL_BOUNDARY:${level}`);
        }
      }
    }

    // Same DST-boundary check used by usageLimits.verifyUsageLimitCases — streak
    // day-math relies on the same getUsagePeriodStart('day', ...) helper.
    const summer = getUsagePeriodStart(Date.UTC(2026, 6, 31, 12), 'day', 'America/New_York');
    const winter = getUsagePeriodStart(Date.UTC(2026, 0, 31, 12), 'day', 'America/New_York');
    if (summer !== Date.UTC(2026, 6, 31, 4) || winter !== Date.UTC(2026, 0, 31, 5)) {
      throw new Error('INVALID_STREAK_TIMEZONE_BOUNDARY');
    }

    return {
      verified: true,
      levelCasesChecked: LEVEL_THRESHOLD_CASES.length,
      streakBoundariesChecked: 2,
    };
  },
});
