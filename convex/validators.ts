import { v } from 'convex/values';

export const planValidator = v.union(v.literal('free'), v.literal('pro'), v.literal('max'));

export const growthAreaTypeValidator = v.union(
  v.literal('health_wellness'),
  v.literal('career_studies'),
  v.literal('relationships_social'),
  v.literal('personal_growth'),
);

export const onboardingPetStyleValidator = v.union(
  v.literal('calm'),
  v.literal('focus'),
  v.literal('spark'),
);

export const onboardingAvatarStyleValidator = v.union(
  v.literal('mint'),
  v.literal('sky'),
  v.literal('lavender'),
);

export const missionDifficultyValidator = v.union(
  v.literal('easy'),
  v.literal('medium'),
  v.literal('hard'),
);

export const missionImportanceValidator = v.union(
  v.literal('low'),
  v.literal('medium'),
  v.literal('high'),
);

export const missionStatusValidator = v.union(
  v.literal('pending'),
  v.literal('active_today'),
  v.literal('completed'),
  v.literal('postponed'),
  v.literal('skipped'),
  v.literal('archived'),
);

export const missionSourceValidator = v.union(
  v.literal('ai_plan'),
  v.literal('ai_adjustment'),
  v.literal('manual'),
  v.literal('challenge'),
);

export const missionReminderOffsetValidator = v.union(
  v.literal(0),
  v.literal(5),
  v.literal(10),
  v.literal(15),
  v.literal(30),
  v.literal(60),
);

export const missionScheduleValidator = v.object({
  scheduledAt: v.optional(v.number()),
  reminderOffsetMinutes: v.optional(missionReminderOffsetValidator),
});

export const missionValidator = v.object({
  _id: v.id('missions'),
  _creationTime: v.number(),
  userId: v.id('users'),
  goalId: v.optional(v.id('goals')),
  milestoneId: v.optional(v.id('milestones')),
  challengeId: v.optional(v.id('challenges')),
  title: v.string(),
  description: v.string(),
  date: v.number(),
  scheduledAt: v.optional(v.number()),
  reminderOffsetMinutes: v.optional(missionReminderOffsetValidator),
  scheduleVersion: v.optional(v.number()),
  estimatedMinutes: v.number(),
  difficulty: missionDifficultyValidator,
  importance: missionImportanceValidator,
  xpReward: v.number(),
  coinReward: v.number(),
  status: missionStatusValidator,
  source: missionSourceValidator,
  completedAt: v.optional(v.number()),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const weekdayValidator = v.union(
  v.literal('monday'),
  v.literal('tuesday'),
  v.literal('wednesday'),
  v.literal('thursday'),
  v.literal('friday'),
  v.literal('saturday'),
  v.literal('sunday'),
);

export const intensityLevelValidator = v.union(
  v.literal('soft'),
  v.literal('balanced'),
  v.literal('intense'),
);

export const profileVisibilityValidator = v.union(
  v.literal('public'),
  v.literal('friends'),
  v.literal('private'),
);

export const catalogTargetValidator = v.union(v.literal('avatar'), v.literal('pet'));

export const catalogItemTypeValidator = v.union(
  v.literal('skin'),
  v.literal('accessory'),
  v.literal('aura'),
  v.literal('background'),
  v.literal('badge'),
  v.literal('effect'),
  v.literal('animation'),
);

export const catalogRarityValidator = v.union(
  v.literal('common'),
  v.literal('rare'),
  v.literal('epic'),
  v.literal('legendary'),
);

export const catalogUnlockRequirementValidator = v.union(
  v.literal('none'),
  v.literal('level'),
  v.literal('streak'),
  v.literal('goal'),
  v.literal('challenge'),
  v.literal('plan'),
  v.literal('coins'),
);

export const catalogItemValidator = v.object({
  slug: v.string(),
  targetType: catalogTargetValidator,
  name: v.string(),
  description: v.string(),
  itemType: catalogItemTypeValidator,
  rarity: catalogRarityValidator,
  planRequired: planValidator,
  coinPrice: v.number(),
  unlockRequirementType: catalogUnlockRequirementValidator,
  unlockRequirementValue: v.optional(v.number()),
  assetUrl: v.string(),
  isActive: v.boolean(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const catalogItemDocumentValidator = v.object({
  _id: v.id('catalogItems'),
  _creationTime: v.number(),
  slug: v.string(),
  targetType: catalogTargetValidator,
  name: v.string(),
  description: v.string(),
  itemType: catalogItemTypeValidator,
  rarity: catalogRarityValidator,
  planRequired: planValidator,
  coinPrice: v.number(),
  unlockRequirementType: catalogUnlockRequirementValidator,
  unlockRequirementValue: v.optional(v.number()),
  assetUrl: v.string(),
  isActive: v.boolean(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const petMoodValidator = v.union(
  v.literal('calm'),
  v.literal('happy'),
  v.literal('proud'),
  v.literal('focused'),
  v.literal('concerned'),
  v.literal('sleepy'),
);

/** Display-ready catalog item: same shape as home.getHomeState / progress.getProgressOverview equipped items. */
export const appearanceItemValidator = v.object({
  _id: v.id('catalogItems'),
  slug: v.string(),
  name: v.string(),
  itemType: catalogItemTypeValidator,
  targetType: catalogTargetValidator,
  rarity: catalogRarityValidator,
  assetUrl: v.string(),
});

export const requirementProgressValidator = v.object({
  type: catalogUnlockRequirementValidator,
  current: v.number(),
  required: v.number(),
  met: v.boolean(),
});

export const unlockSourceValidator = v.union(
  v.literal('starter'),
  v.literal('plan'),
  v.literal('purchase'),
  v.literal('level'),
  v.literal('streak'),
  v.literal('challenge'),
  v.literal('goal'),
  v.literal('admin'),
);

/** Shared by rewards.getInventory and progress.getProgressOverview (see services/rewardService.getInventoryForUser). */
export const inventoryItemValidator = v.object({
  item: catalogItemDocumentValidator,
  unlocked: v.boolean(),
  unlockedAt: v.optional(v.number()),
  unlockSource: v.optional(unlockSourceValidator),
  isEquipped: v.boolean(),
  isUsableWithCurrentPlan: v.boolean(),
  lockedReason: v.optional(v.union(v.literal('plan'), v.literal('requirement'))),
  requirement: requirementProgressValidator,
  progressPercent: v.number(),
});

export const aiActionTypeValidator = v.union(
  v.literal('plan_generation'),
  v.literal('plan_regeneration'),
  v.literal('morning_checkin'),
  v.literal('night_reflection'),
  v.literal('coach_message'),
  v.literal('weekly_summary'),
  v.literal('monthly_analysis'),
  v.literal('challenge_generation'),
  v.literal('speech_to_text'),
);
