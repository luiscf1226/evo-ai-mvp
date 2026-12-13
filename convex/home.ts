import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';
import { query } from './_generated/server';
import { getLocalDayRange } from './lib/timeWindows';
import { getUserProgressSummary } from './services/gamificationService';
import { clampPercent, getPrimaryActiveGoal } from './services/goalProgressService';
import {
  getUnlockSnapshot,
  itemEligibility,
  requirementProgress,
  resolveAppearanceItems,
  toAppearanceItem,
} from './services/rewardService';
import {
  buildAiUsageWindow,
  getUsageSummaryForUser,
  getUserTimezone,
} from './services/usageLimitService';
import {
  appearanceItemValidator,
  catalogUnlockRequirementValidator,
  missionDifficultyValidator,
  missionImportanceValidator,
  missionReminderOffsetValidator,
  missionSourceValidator,
  petMoodValidator,
} from './validators';

/** Home shows a practical daily checklist; AI plans still aim for ~3 focus missions. */
const MAX_HOME_MISSIONS = 12;

const homeMissionValidator = v.object({
  _id: v.id('missions'),
  goalId: v.optional(v.id('goals')),
  milestoneId: v.optional(v.id('milestones')),
  challengeId: v.optional(v.id('challenges')),
  title: v.string(),
  description: v.string(),
  date: v.number(),
  scheduledAt: v.optional(v.number()),
  reminderOffsetMinutes: v.optional(missionReminderOffsetValidator),
  estimatedMinutes: v.number(),
  difficulty: missionDifficultyValidator,
  importance: missionImportanceValidator,
  xpReward: v.number(),
  coinReward: v.number(),
  source: missionSourceValidator,
});

const homeStateValidator = v.object({
  pet: v.object({
    petType: v.string(),
    name: v.string(),
    mood: petMoodValidator,
    evolutionStage: v.number(),
    equippedItems: v.array(appearanceItemValidator),
    lastReaction: v.union(v.null(), v.string()),
  }),
  avatar: v.object({
    baseForm: v.string(),
    colorTheme: v.string(),
    evolutionStage: v.number(),
    equippedItems: v.array(appearanceItemValidator),
    currentAura: v.union(v.null(), appearanceItemValidator),
  }),
  progress: v.object({
    level: v.number(),
    totalXp: v.number(),
    xpIntoLevel: v.number(),
    xpToNextLevel: v.number(),
    coinBalance: v.number(),
    currentStreak: v.number(),
  }),
  mainGoal: v.union(
    v.null(),
    v.object({
      _id: v.id('goals'),
      title: v.string(),
      progressPercent: v.number(),
    }),
  ),
  missions: v.array(homeMissionValidator),
  nextReward: v.union(
    v.null(),
    v.object({
      item: appearanceItemValidator,
      requirementType: catalogUnlockRequirementValidator,
      current: v.number(),
      required: v.number(),
      progressPercent: v.number(),
    }),
  ),
  usage: v.object({
    aiRemaining: v.number(),
    period: v.union(v.literal('week'), v.literal('month')),
    resetsAt: v.number(),
  }),
  dailyCheckIns: v.object({
    morningPending: v.boolean(),
    nightPending: v.boolean(),
  }),
  petMessage: v.string(),
});

const IMPORTANCE_ORDER: Record<Doc<'missions'>['importance'], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function buildPetMessage(completedToday: number, actionableToday: number, currentStreak: number) {
  if (actionableToday > 0) {
    const missionLabel =
      actionableToday === 1 ? 'un pequeño paso' : `${actionableToday} pequeños pasos`;
    return currentStreak > 1
      ? `Llevas ${currentStreak} días avanzando. Hoy seguimos con ${missionLabel}.`
      : `Hoy avanzamos con ${missionLabel}.`;
  }
  if (completedToday > 0) {
    return '¡Completaste tus misiones de hoy! Tómate un momento para celebrar.';
  }
  return 'No tienes misiones para hoy. Podemos preparar el próximo pequeño paso cuando quieras.';
}

async function getTodayMissionState(ctx: QueryCtx, userId: Id<'users'>, now: number) {
  const timezone = await getUserTimezone(ctx, userId);
  const { start: todayStart, end: todayEnd } = getLocalDayRange(now, timezone);
  const todayMissions = await ctx.db
    .query('missions')
    .withIndex('by_userId_and_date', (builder) =>
      builder.eq('userId', userId).gte('date', todayStart).lt('date', todayEnd),
    )
    .collect();
  const actionable = todayMissions
    .filter(
      (mission) =>
        mission.status === 'active_today' ||
        mission.status === 'pending' ||
        mission.status === 'postponed',
    )
    .sort(
      (left, right) =>
        IMPORTANCE_ORDER[left.importance] - IMPORTANCE_ORDER[right.importance] ||
        (left.scheduledAt ?? Number.POSITIVE_INFINITY) -
          (right.scheduledAt ?? Number.POSITIVE_INFINITY) ||
        left.createdAt - right.createdAt ||
        left._id.localeCompare(right._id),
    );

  return {
    completedToday: todayMissions.filter((mission) => mission.status === 'completed').length,
    actionable,
  };
}

async function getTodayCheckInState(ctx: QueryCtx, userId: Id<'users'>, now: number) {
  const timezone = await getUserTimezone(ctx, userId);
  const { start, end } = getLocalDayRange(now, timezone);
  const checkIns = await ctx.db
    .query('checkIns')
    .withIndex('by_userId_and_date', (builder) =>
      builder.eq('userId', userId).gte('date', start).lt('date', end),
    )
    .collect();
  const completed = new Set(checkIns.map((checkIn) => checkIn.type));
  return {
    morningPending: !completed.has('morning'),
    nightPending: !completed.has('night'),
  };
}

async function getNextReward(ctx: QueryCtx, userId: Id<'users'>, catalog: Doc<'catalogItems'>[]) {
  const [inventory, snapshot] = await Promise.all([
    ctx.db
      .query('userInventory')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .collect(),
    getUnlockSnapshot(ctx, userId),
  ]);
  const ownedIds = new Set(inventory.map((entry) => entry.itemId));
  const candidates = catalog
    .filter((item) => {
      if (!item.isActive || ownedIds.has(item._id)) return false;
      if (!['level', 'streak', 'goal', 'challenge'].includes(item.unlockRequirementType)) {
        return false;
      }
      return itemEligibility(item, snapshot).planEligible;
    })
    .map((item) => {
      const requirement = requirementProgress(item, snapshot);
      const progressPercent =
        requirement.required <= 0
          ? 100
          : Math.min(100, Math.round((requirement.current / requirement.required) * 100));
      return { item, requirement, progressPercent };
    })
    .sort(
      (left, right) =>
        right.progressPercent - left.progressPercent ||
        Math.max(left.requirement.required - left.requirement.current, 0) -
          Math.max(right.requirement.required - right.requirement.current, 0) ||
        left.item.createdAt - right.item.createdAt ||
        left.item.slug.localeCompare(right.item.slug),
    );
  const next = candidates[0];

  return next
    ? {
        item: toAppearanceItem(next.item),
        requirementType: next.item.unlockRequirementType,
        current: next.requirement.current,
        required: next.requirement.required,
        progressPercent: next.progressPercent,
      }
    : null;
}

/** One authenticated, read-only payload with everything needed to render Home. */
export const getHomeState = query({
  args: {},
  returns: homeStateValidator,
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });

    const now = Date.now();
    const [petState, avatarState, progress, mainGoal, missionState, usage, catalog, dailyCheckIns] =
      await Promise.all([
        ctx.db
          .query('petStates')
          .withIndex('by_userId', (builder) => builder.eq('userId', userId))
          .unique(),
        ctx.db
          .query('avatarStates')
          .withIndex('by_userId', (builder) => builder.eq('userId', userId))
          .unique(),
        getUserProgressSummary(ctx, userId, now),
        getPrimaryActiveGoal(ctx, userId),
        getTodayMissionState(ctx, userId, now),
        getUsageSummaryForUser(ctx, userId, undefined, now),
        ctx.db.query('catalogItems').collect(),
        getTodayCheckInState(ctx, userId, now),
      ]);
    if (!petState || !avatarState) {
      throw new ConvexError({ code: 'HOME_STATE_INCOMPLETE' });
    }

    const catalogById = new Map(catalog.map((item) => [item._id, item]));
    const currentAura = avatarState.currentAura
      ? catalogById.get(avatarState.currentAura)
      : undefined;
    const missions = missionState.actionable.slice(0, MAX_HOME_MISSIONS).map((mission) => ({
      _id: mission._id,
      goalId: mission.goalId,
      milestoneId: mission.milestoneId,
      challengeId: mission.challengeId,
      title: mission.title,
      description: mission.description,
      date: mission.date,
      scheduledAt: mission.scheduledAt,
      reminderOffsetMinutes: mission.reminderOffsetMinutes,
      estimatedMinutes: mission.estimatedMinutes,
      difficulty: mission.difficulty,
      importance: mission.importance,
      xpReward: mission.xpReward,
      coinReward: mission.coinReward,
      source: mission.source,
    }));

    return {
      pet: {
        petType: petState.petType,
        name: petState.name,
        mood: petState.mood,
        evolutionStage: petState.evolutionStage,
        equippedItems: resolveAppearanceItems(petState.equippedItems, catalogById),
        lastReaction: petState.lastReaction ?? null,
      },
      avatar: {
        baseForm: avatarState.baseForm,
        colorTheme: avatarState.colorTheme,
        evolutionStage: avatarState.evolutionStage,
        equippedItems: resolveAppearanceItems(avatarState.equippedItems, catalogById),
        currentAura: currentAura?.isActive ? toAppearanceItem(currentAura) : null,
      },
      progress: {
        level: progress.level,
        totalXp: progress.totalXp,
        xpIntoLevel: progress.xpIntoLevel,
        xpToNextLevel: progress.xpToNextLevel,
        coinBalance: progress.coinBalance,
        currentStreak: progress.currentStreak,
      },
      mainGoal: mainGoal
        ? {
            _id: mainGoal._id,
            title: mainGoal.title,
            progressPercent: clampPercent(mainGoal.progressPercent),
          }
        : null,
      missions,
      nextReward: await getNextReward(ctx, userId, catalog),
      usage: buildAiUsageWindow(usage, now),
      dailyCheckIns,
      petMessage: buildPetMessage(
        missionState.completedToday,
        missions.length,
        progress.currentStreak,
      ),
    };
  },
});
