import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';
import { internalMutation, mutation } from './_generated/server';
import { requireEntitlement } from './lib/entitlements';
import { getUsagePeriodStart } from './lib/timeWindows';

const activationResultValidator = v.object({
  goalId: v.id('goals'),
  milestoneIds: v.array(v.id('milestones')),
  missionIds: v.array(v.id('missions')),
  alreadyActivated: v.boolean(),
});

async function existingActivation(ctx: MutationCtx, goalId: Id<'goals'>) {
  const [milestones, missions] = await Promise.all([
    ctx.db
      .query('milestones')
      .withIndex('by_goalId_and_startDate', (builder) => builder.eq('goalId', goalId))
      .collect(),
    ctx.db
      .query('missions')
      .withIndex('by_goalId_and_date', (builder) => builder.eq('goalId', goalId))
      .collect(),
  ]);
  if (milestones.length !== 2 || missions.length !== 3) {
    throw new ConvexError({ code: 'PLAN_ACTIVATION_INCOMPLETE' });
  }
  return {
    goalId,
    milestoneIds: milestones.map((milestone) => milestone._id),
    missionIds: missions.map((mission) => mission._id),
    alreadyActivated: true,
  };
}

async function activatePlanForUser(
  ctx: MutationCtx,
  userId: Id<'users'>,
  previewId: Id<'planPreviews'>,
) {
  const preview = await ctx.db.get(previewId);
  if (!preview || preview.userId !== userId) {
    throw new ConvexError({ code: 'PLAN_PREVIEW_NOT_FOUND' });
  }
  if (preview.status === 'activated') {
    return existingActivation(ctx, preview.draftGoalId);
  }
  if (preview.status !== 'ready') {
    throw new ConvexError({ code: 'PLAN_PREVIEW_NOT_READY' });
  }

  const [goal, profile, onboardingDraft, petState, avatarState, activeGoals] = await Promise.all([
    ctx.db.get(preview.draftGoalId),
    ctx.db
      .query('profiles')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique(),
    ctx.db
      .query('onboardingDrafts')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique(),
    ctx.db
      .query('petStates')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique(),
    ctx.db
      .query('avatarStates')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique(),
    ctx.db
      .query('goals')
      .withIndex('by_userId_and_status', (builder) =>
        builder.eq('userId', userId).eq('status', 'active'),
      )
      .collect(),
  ]);
  if (!goal || goal.userId !== userId || goal.status !== 'draft') {
    throw new ConvexError({ code: 'DRAFT_GOAL_NOT_FOUND' });
  }
  if (!profile || !onboardingDraft || onboardingDraft.goalId !== goal._id) {
    throw new ConvexError({ code: 'ONBOARDING_DRAFT_NOT_FOUND' });
  }
  if (profile.onboardingCompleted) {
    throw new ConvexError({ code: 'ONBOARDING_ALREADY_COMPLETED' });
  }
  if (preview.missions.length !== 3) {
    throw new ConvexError({ code: 'PLAN_REQUIRES_THREE_MISSIONS' });
  }

  await requireEntitlement(ctx, userId, 'activeGoals', activeGoals.length, 1);

  const now = Date.now();
  const todayStart = getUsagePeriodStart(now, 'day', profile.timezone);
  const weekEnd = now + 7 * 24 * 60 * 60 * 1000;
  const monthEnd = now + 30 * 24 * 60 * 60 * 1000;
  await ctx.db.patch(goal._id, {
    title: preview.goal.title,
    description: preview.goal.description,
    targetDate: monthEnd,
    status: 'active',
    progressPercent: 0,
    createdByAI: true,
    updatedAt: now,
  });

  const monthlyMilestoneId = await ctx.db.insert('milestones', {
    userId,
    goalId: goal._id,
    type: 'monthly',
    title: preview.monthlyMilestone.title,
    description: preview.monthlyMilestone.description,
    startDate: now,
    endDate: monthEnd,
    progressPercent: 0,
    status: 'active',
  });
  const weeklyMilestoneId = await ctx.db.insert('milestones', {
    userId,
    goalId: goal._id,
    type: 'weekly',
    title: preview.weeklyMilestone.title,
    description: preview.weeklyMilestone.description,
    startDate: now,
    endDate: weekEnd,
    progressPercent: 0,
    status: 'active',
  });

  const missionIds: Id<'missions'>[] = [];
  for (const mission of preview.missions) {
    missionIds.push(
      await ctx.db.insert('missions', {
        userId,
        goalId: goal._id,
        milestoneId: weeklyMilestoneId,
        title: mission.title,
        description: mission.description,
        date: todayStart,
        estimatedMinutes: mission.estimatedMinutes,
        difficulty: mission.difficulty,
        importance: mission.importance,
        xpReward: mission.xpReward,
        coinReward: mission.coinReward,
        status: 'active_today',
        source: 'ai_plan',
        createdAt: now,
        updatedAt: now,
      }),
    );
  }

  const petMood =
    onboardingDraft.petStyle === 'focus'
      ? ('focused' as const)
      : onboardingDraft.petStyle === 'spark'
        ? ('happy' as const)
        : ('calm' as const);
  if (petState) await ctx.db.patch(petState._id, { mood: petMood, updatedAt: now });
  if (avatarState) {
    await ctx.db.patch(avatarState._id, {
      baseForm: `evo-${onboardingDraft.avatarStyle}`,
      colorTheme: onboardingDraft.avatarStyle,
      updatedAt: now,
    });
  }
  await ctx.db.patch(preview._id, { status: 'activated', activatedAt: now, updatedAt: now });
  await ctx.db.patch(onboardingDraft._id, { currentStep: 5, updatedAt: now });
  await ctx.db.patch(profile._id, { onboardingCompleted: true, updatedAt: now });

  return {
    goalId: goal._id,
    milestoneIds: [monthlyMilestoneId, weeklyMilestoneId],
    missionIds,
    alreadyActivated: false,
  };
}

export const activatePlan = mutation({
  args: { previewId: v.id('planPreviews') },
  returns: activationResultValidator,
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
    return activatePlanForUser(ctx, userId, args.previewId);
  },
});

export const activatePlanInternal = internalMutation({
  args: { userId: v.id('users'), previewId: v.id('planPreviews') },
  returns: activationResultValidator,
  handler: async (ctx, args) => activatePlanForUser(ctx, args.userId, args.previewId),
});
