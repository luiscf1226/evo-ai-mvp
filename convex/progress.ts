import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { query } from './_generated/server';
import { getUserProgressSummary } from './services/gamificationService';
import { clampPercent, getPrimaryActiveGoal } from './services/goalProgressService';
import {
  getInventoryForUser,
  pickNextReward,
  resolveAppearanceItems,
  toAppearanceItem,
} from './services/rewardService';
import {
  appearanceItemValidator,
  catalogUnlockRequirementValidator,
  inventoryItemValidator,
  petMoodValidator,
} from './validators';

const progressOverviewValidator = v.object({
  progress: v.object({
    level: v.number(),
    totalXp: v.number(),
    xpIntoLevel: v.number(),
    xpToNextLevel: v.number(),
    coinBalance: v.number(),
    currentStreak: v.number(),
    longestStreak: v.number(),
    weeklyXp: v.number(),
  }),
  mainGoal: v.union(
    v.null(),
    v.object({
      _id: v.id('goals'),
      title: v.string(),
      progressPercent: v.number(),
    }),
  ),
  avatar: v.object({
    baseForm: v.string(),
    colorTheme: v.string(),
    evolutionStage: v.number(),
    equippedItems: v.array(appearanceItemValidator),
    currentAura: v.union(v.null(), appearanceItemValidator),
  }),
  pet: v.object({
    petType: v.string(),
    name: v.string(),
    mood: petMoodValidator,
    evolutionStage: v.number(),
    equippedItems: v.array(appearanceItemValidator),
  }),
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
  rewards: v.array(inventoryItemValidator),
});

/** One authenticated, read-only payload with everything needed to render the Progress tab (issue #24). */
export const getProgressOverview = query({
  args: {},
  returns: progressOverviewValidator,
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });

    const [petState, avatarState, progress, mainGoal, inventory] = await Promise.all([
      ctx.db
        .query('petStates')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
      ctx.db
        .query('avatarStates')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
      getUserProgressSummary(ctx, userId),
      getPrimaryActiveGoal(ctx, userId),
      getInventoryForUser(ctx, userId),
    ]);
    if (!petState || !avatarState) {
      throw new ConvexError({ code: 'PROGRESS_STATE_INCOMPLETE' });
    }

    // getInventoryForUser already scoped this to active catalog items, so it's a safe
    // lookup source for equipped items too (avoids a second catalogItems.collect()).
    const catalogById = new Map(inventory.items.map((entry) => [entry.item._id, entry.item]));
    const currentAura = avatarState.currentAura ? catalogById.get(avatarState.currentAura) : null;

    // Unlocked first, then locked items closest to unlocking first.
    const rewards = [...inventory.items].sort((left, right) => {
      if (left.unlocked !== right.unlocked) return left.unlocked ? -1 : 1;
      if (!left.unlocked) {
        const percentDelta = right.progressPercent - left.progressPercent;
        if (percentDelta !== 0) return percentDelta;
      }
      return (
        left.item.createdAt - right.item.createdAt || left.item.slug.localeCompare(right.item.slug)
      );
    });

    return {
      progress: {
        level: progress.level,
        totalXp: progress.totalXp,
        xpIntoLevel: progress.xpIntoLevel,
        xpToNextLevel: progress.xpToNextLevel,
        coinBalance: progress.coinBalance,
        currentStreak: progress.currentStreak,
        longestStreak: progress.longestStreak,
        weeklyXp: progress.weeklyXp,
      },
      mainGoal: mainGoal
        ? {
            _id: mainGoal._id,
            title: mainGoal.title,
            progressPercent: clampPercent(mainGoal.progressPercent),
          }
        : null,
      avatar: {
        baseForm: avatarState.baseForm,
        colorTheme: avatarState.colorTheme,
        evolutionStage: avatarState.evolutionStage,
        equippedItems: resolveAppearanceItems(avatarState.equippedItems, catalogById),
        currentAura: currentAura ? toAppearanceItem(currentAura) : null,
      },
      pet: {
        petType: petState.petType,
        name: petState.name,
        mood: petState.mood,
        evolutionStage: petState.evolutionStage,
        equippedItems: resolveAppearanceItems(petState.equippedItems, catalogById),
      },
      nextReward: pickNextReward(inventory.items),
      rewards,
    };
  },
});
