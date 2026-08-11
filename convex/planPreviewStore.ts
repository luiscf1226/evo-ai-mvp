import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import { internalMutation, internalQuery, mutation, query } from './_generated/server';
import {
  growthAreaTypeValidator,
  intensityLevelValidator,
  missionDifficultyValidator,
  missionImportanceValidator,
  weekdayValidator,
} from './validators';

const milestonePreviewValidator = v.object({ title: v.string(), description: v.string() });
const missionPreviewValidator = v.object({
  title: v.string(),
  description: v.string(),
  estimatedMinutes: v.number(),
  difficulty: missionDifficultyValidator,
  importance: missionImportanceValidator,
  xpReward: v.number(),
  coinReward: v.number(),
});
export const planPayloadValidator = v.object({
  goal: milestonePreviewValidator,
  monthlyMilestone: milestonePreviewValidator,
  weeklyMilestone: milestonePreviewValidator,
  missions: v.array(missionPreviewValidator),
});
export const planPreviewValidator = v.object({
  previewId: v.id('planPreviews'),
  draftGoalId: v.id('goals'),
  requestId: v.string(),
  generationNumber: v.number(),
  generationType: v.union(v.literal('initial'), v.literal('regeneration')),
  status: v.union(v.literal('ready'), v.literal('activated'), v.literal('superseded')),
  goal: milestonePreviewValidator,
  monthlyMilestone: milestonePreviewValidator,
  weeklyMilestone: milestonePreviewValidator,
  missions: v.array(missionPreviewValidator),
  createdAt: v.number(),
  updatedAt: v.number(),
});

function toPreviewResult(preview: Doc<'planPreviews'>) {
  return {
    previewId: preview._id,
    draftGoalId: preview.draftGoalId,
    requestId: preview.requestId,
    generationNumber: preview.generationNumber,
    generationType: preview.generationType,
    status: preview.status,
    goal: preview.goal,
    monthlyMilestone: preview.monthlyMilestone,
    weeklyMilestone: preview.weeklyMilestone,
    missions: preview.missions,
    createdAt: preview.createdAt,
    updatedAt: preview.updatedAt,
  };
}

export const getGenerationContext = internalQuery({
  args: { userId: v.id('users') },
  returns: v.object({
    userName: v.string(),
    timezone: v.string(),
    intensityLevel: intensityLevelValidator,
    availableDays: v.array(weekdayValidator),
    availableTimeWindows: v.array(
      v.object({ day: weekdayValidator, startTime: v.string(), endTime: v.string() }),
    ),
    selectedAreas: v.array(
      v.object({
        type: growthAreaTypeValidator,
        title: v.string(),
        description: v.string(),
      }),
    ),
    draftGoalId: v.id('goals'),
    goalText: v.string(),
  }),
  handler: async (ctx, args) => {
    const [user, profile, onboardingDraft] = await Promise.all([
      ctx.db.get(args.userId),
      ctx.db
        .query('profiles')
        .withIndex('by_userId', (builder) => builder.eq('userId', args.userId))
        .unique(),
      ctx.db
        .query('onboardingDrafts')
        .withIndex('by_userId', (builder) => builder.eq('userId', args.userId))
        .unique(),
    ]);
    if (!user || !profile) throw new ConvexError({ code: 'PROFILE_NOT_FOUND' });
    if (!onboardingDraft?.goalId) throw new ConvexError({ code: 'DRAFT_GOAL_REQUIRED' });

    const goal = await ctx.db.get(onboardingDraft.goalId);
    if (!goal || goal.userId !== args.userId || goal.status !== 'draft') {
      throw new ConvexError({ code: 'DRAFT_GOAL_NOT_FOUND' });
    }

    const areas = await ctx.db
      .query('growthAreas')
      .withIndex('by_userId_and_isActive', (builder) =>
        builder.eq('userId', args.userId).eq('isActive', true),
      )
      .collect();
    if (areas.length === 0) throw new ConvexError({ code: 'SELECTED_AREAS_REQUIRED' });

    return {
      userName: user.name,
      timezone: profile.timezone,
      intensityLevel: profile.intensityLevel,
      availableDays: profile.availableDays,
      availableTimeWindows: profile.availableTimeWindows,
      selectedAreas: areas.map((area) => ({
        type: area.type,
        title: area.title,
        description: area.description,
      })),
      draftGoalId: goal._id,
      goalText: goal.description,
    };
  },
});

export const findByRequest = internalQuery({
  args: { userId: v.id('users'), requestId: v.string() },
  returns: v.union(v.null(), planPreviewValidator),
  handler: async (ctx, args) => {
    const preview = await ctx.db
      .query('planPreviews')
      .withIndex('by_userId_and_requestId', (builder) =>
        builder.eq('userId', args.userId).eq('requestId', args.requestId),
      )
      .unique();
    return preview ? toPreviewResult(preview) : null;
  },
});

export const getReadyForGoal = internalQuery({
  args: { userId: v.id('users'), draftGoalId: v.id('goals') },
  returns: v.union(v.null(), planPreviewValidator),
  handler: async (ctx, args) => {
    const previews = await ctx.db
      .query('planPreviews')
      .withIndex('by_draftGoalId_and_status', (builder) =>
        builder.eq('draftGoalId', args.draftGoalId).eq('status', 'ready'),
      )
      .collect();
    const latest = previews
      .filter((preview) => preview.userId === args.userId)
      .sort((left, right) => right.generationNumber - left.generationNumber)[0];
    return latest ? toPreviewResult(latest) : null;
  },
});

export const getLatestForGoal = internalQuery({
  args: { userId: v.id('users'), draftGoalId: v.id('goals') },
  returns: v.union(v.null(), planPreviewValidator),
  handler: async (ctx, args) => {
    const previews = await ctx.db
      .query('planPreviews')
      .withIndex('by_draftGoalId', (builder) => builder.eq('draftGoalId', args.draftGoalId))
      .collect();
    const latest = previews
      .filter((preview) => preview.userId === args.userId)
      .sort((left, right) => right.generationNumber - left.generationNumber)[0];
    return latest ? toPreviewResult(latest) : null;
  },
});

export const savePreview = internalMutation({
  args: {
    userId: v.id('users'),
    draftGoalId: v.id('goals'),
    requestId: v.string(),
    generationType: v.union(v.literal('initial'), v.literal('regeneration')),
    plan: planPayloadValidator,
  },
  returns: planPreviewValidator,
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('planPreviews')
      .withIndex('by_userId_and_requestId', (builder) =>
        builder.eq('userId', args.userId).eq('requestId', args.requestId),
      )
      .unique();
    if (existing) return toPreviewResult(existing);

    const [goal, usage] = await Promise.all([
      ctx.db.get(args.draftGoalId),
      ctx.db
        .query('aiUsage')
        .withIndex('by_userId_and_requestId', (builder) =>
          builder.eq('userId', args.userId).eq('requestId', args.requestId),
        )
        .unique(),
    ]);
    if (!goal || goal.userId !== args.userId || goal.status !== 'draft') {
      throw new ConvexError({ code: 'DRAFT_GOAL_NOT_FOUND' });
    }
    const expectedAction =
      args.generationType === 'initial' ? 'plan_generation' : 'plan_regeneration';
    if (!usage || usage.status !== 'succeeded' || usage.actionType !== expectedAction) {
      throw new ConvexError({ code: 'SUCCESSFUL_AI_USAGE_REQUIRED' });
    }
    if (args.plan.missions.length !== 3) {
      throw new ConvexError({ code: 'PLAN_REQUIRES_THREE_MISSIONS' });
    }
    for (const mission of args.plan.missions) {
      if (
        mission.estimatedMinutes < 5 ||
        mission.estimatedMinutes > 60 ||
        mission.xpReward < 10 ||
        mission.xpReward > 40 ||
        mission.coinReward < 1 ||
        mission.coinReward > 8
      ) {
        throw new ConvexError({ code: 'PLAN_MISSION_REWARD_OUT_OF_RANGE' });
      }
    }

    const previewsForGoal = await ctx.db
      .query('planPreviews')
      .withIndex('by_draftGoalId', (builder) => builder.eq('draftGoalId', args.draftGoalId))
      .collect();
    const goalPreviews = previewsForGoal.filter((preview) => preview.userId === args.userId);
    const now = Date.now();
    for (const preview of goalPreviews.filter((candidate) => candidate.status === 'ready')) {
      await ctx.db.patch(preview._id, { status: 'superseded', updatedAt: now });
    }

    const previewId = await ctx.db.insert('planPreviews', {
      userId: args.userId,
      draftGoalId: args.draftGoalId,
      requestId: args.requestId,
      generationNumber: goalPreviews.length + 1,
      generationType: args.generationType,
      ...args.plan,
      status: 'ready',
      createdAt: now,
      updatedAt: now,
    });
    const preview = await ctx.db.get(previewId);
    if (!preview) throw new ConvexError({ code: 'PLAN_PREVIEW_NOT_FOUND' });
    return toPreviewResult(preview);
  },
});

export const getLatestPreview = query({
  args: {},
  returns: v.union(v.null(), planPreviewValidator),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
    const onboardingDraft = await ctx.db
      .query('onboardingDrafts')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique();
    if (!onboardingDraft?.goalId) return null;

    const previews = await ctx.db
      .query('planPreviews')
      .withIndex('by_draftGoalId_and_status', (builder) =>
        builder.eq('draftGoalId', onboardingDraft.goalId!).eq('status', 'ready'),
      )
      .collect();
    const latest = previews
      .filter((preview) => preview.userId === userId)
      .sort((left, right) => right.generationNumber - left.generationNumber)[0];
    return latest ? toPreviewResult(latest) : null;
  },
});

export const discardReadyPreview = mutation({
  args: { draftGoalId: v.id('goals') },
  returns: v.object({ discarded: v.number() }),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
    const [goal, onboardingDraft, previews] = await Promise.all([
      ctx.db.get(args.draftGoalId),
      ctx.db
        .query('onboardingDrafts')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
      ctx.db
        .query('planPreviews')
        .withIndex('by_draftGoalId_and_status', (builder) =>
          builder.eq('draftGoalId', args.draftGoalId).eq('status', 'ready'),
        )
        .collect(),
    ]);
    if (!goal || goal.userId !== userId || goal.status !== 'draft') {
      throw new ConvexError({ code: 'DRAFT_GOAL_NOT_FOUND' });
    }
    if (!onboardingDraft || onboardingDraft.goalId !== args.draftGoalId) {
      throw new ConvexError({ code: 'ONBOARDING_DRAFT_NOT_FOUND' });
    }

    const now = Date.now();
    const ownedReady = previews.filter((preview) => preview.userId === userId);
    for (const preview of ownedReady) {
      await ctx.db.patch(preview._id, { status: 'superseded', updatedAt: now });
    }
    await ctx.db.patch(onboardingDraft._id, { currentStep: 2, updatedAt: now });
    return { discarded: ownedReady.length };
  },
});
