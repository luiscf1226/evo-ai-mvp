import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import { mutation, query } from './_generated/server';
import { getCurrentPlan, getPlanLimits, requireEntitlement } from './lib/entitlements';
import {
  growthAreaTypeValidator,
  onboardingAvatarStyleValidator,
  onboardingPetStyleValidator,
  planValidator,
} from './validators';

const AREA_COPY = {
  health_wellness: {
    title: 'Salud y bienestar',
    description: 'Energía, movimiento y hábitos',
  },
  career_studies: {
    title: 'Carrera y estudios',
    description: 'Enfoque, aprendizaje y avance',
  },
  relationships_social: {
    title: 'Relaciones y vida social',
    description: 'Conexión, confianza y presencia',
  },
  personal_growth: {
    title: 'Crecimiento personal',
    description: 'Disciplina, calma y propósito',
  },
} as const;

type GrowthAreaType = keyof typeof AREA_COPY;
type DatabaseContext = Pick<QueryCtx | MutationCtx, 'db'>;

async function requireOnboardingUser(ctx: MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });

  const profile = await ctx.db
    .query('profiles')
    .withIndex('by_userId', (builder) => builder.eq('userId', userId))
    .unique();
  if (!profile) throw new ConvexError({ code: 'PROFILE_NOT_FOUND' });
  if (profile.onboardingCompleted) {
    throw new ConvexError({ code: 'ONBOARDING_ALREADY_COMPLETED' });
  }

  return userId;
}

async function getDraftGoal(ctx: DatabaseContext, userId: Id<'users'>) {
  const drafts = await ctx.db
    .query('goals')
    .withIndex('by_userId_and_status', (builder) =>
      builder.eq('userId', userId).eq('status', 'draft'),
    )
    .collect();
  return drafts.sort((left, right) => right.updatedAt - left.updatedAt)[0] ?? null;
}

function goalTitle(goalText: string) {
  const firstThought = goalText.split(/[.!?\n]/)[0]?.trim() || goalText;
  return firstThought.length <= 80 ? firstThought : `${firstThought.slice(0, 77).trimEnd()}…`;
}

export const saveSelectedAreas = mutation({
  args: { selectedAreas: v.array(growthAreaTypeValidator) },
  returns: v.object({ savedAreas: v.number(), currentStep: v.number() }),
  handler: async (ctx, args) => {
    const userId = await requireOnboardingUser(ctx);
    const selectedAreas = [...new Set(args.selectedAreas)] as GrowthAreaType[];

    if (selectedAreas.length === 0 || selectedAreas.length !== args.selectedAreas.length) {
      throw new ConvexError({ code: 'INVALID_SELECTED_AREAS' });
    }

    const now = Date.now();
    const existingAreas = await ctx.db
      .query('growthAreas')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .collect();
    const existingByType = new Map(existingAreas.map((area) => [area.type, area]));

    for (const [type, copy] of Object.entries(AREA_COPY) as [
      GrowthAreaType,
      (typeof AREA_COPY)[GrowthAreaType],
    ][]) {
      const existing = existingByType.get(type);
      const isActive = selectedAreas.includes(type);

      if (existing) {
        await ctx.db.patch(existing._id, { ...copy, isActive });
      } else if (isActive) {
        await ctx.db.insert('growthAreas', {
          userId,
          type,
          ...copy,
          isActive: true,
          createdAt: now,
        });
      }
    }

    const draft = await ctx.db
      .query('onboardingDrafts')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique();
    const currentStep = Math.max(draft?.currentStep ?? 0, 2);

    if (draft) {
      await ctx.db.patch(draft._id, {
        selectedAreaTypes: selectedAreas,
        currentStep,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert('onboardingDrafts', {
        userId,
        selectedAreaTypes: selectedAreas,
        currentStep,
        petStyle: 'calm',
        avatarStyle: 'mint',
        updatedAt: now,
      });
    }

    return { savedAreas: selectedAreas.length, currentStep };
  },
});

export const createDraftGoal = mutation({
  args: { goalText: v.string() },
  returns: v.object({
    goalId: v.id('goals'),
    created: v.boolean(),
    activeGoals: v.number(),
    activeGoalLimit: v.number(),
  }),
  handler: async (ctx, args) => {
    const userId = await requireOnboardingUser(ctx);
    const goalText = args.goalText.trim().replace(/\s+/g, ' ');
    if (goalText.length < 12 || goalText.length > 600) {
      throw new ConvexError({ code: 'INVALID_GOAL_TEXT', minLength: 12, maxLength: 600 });
    }

    const onboardingDraft = await ctx.db
      .query('onboardingDrafts')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique();
    const primaryAreaType = onboardingDraft?.selectedAreaTypes[0];
    if (!primaryAreaType) throw new ConvexError({ code: 'SELECTED_AREAS_REQUIRED' });

    const primaryArea = await ctx.db
      .query('growthAreas')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .filter((builder) => builder.eq(builder.field('type'), primaryAreaType))
      .unique();
    if (!primaryArea?.isActive) throw new ConvexError({ code: 'SELECTED_AREA_NOT_FOUND' });

    const activeGoals = await ctx.db
      .query('goals')
      .withIndex('by_userId_and_status', (builder) =>
        builder.eq('userId', userId).eq('status', 'active'),
      )
      .collect();
    const entitlement = await requireEntitlement(ctx, userId, 'activeGoals', activeGoals.length, 1);

    const now = Date.now();
    const existingDraft = await getDraftGoal(ctx, userId);
    let goalId: Id<'goals'>;
    let created = false;

    if (existingDraft) {
      goalId = existingDraft._id;
      await ctx.db.patch(goalId, {
        areaId: primaryArea._id,
        title: goalTitle(goalText),
        description: goalText,
        updatedAt: now,
      });
    } else {
      created = true;
      goalId = await ctx.db.insert('goals', {
        userId,
        areaId: primaryArea._id,
        title: goalTitle(goalText),
        description: goalText,
        obstacles: [],
        status: 'draft',
        progressPercent: 0,
        priority: 1,
        createdByAI: false,
        createdAt: now,
        updatedAt: now,
      });
    }

    await ctx.db.patch(onboardingDraft._id, {
      goalId,
      currentStep: Math.max(onboardingDraft.currentStep, 3),
      updatedAt: now,
    });

    return {
      goalId,
      created,
      activeGoals: activeGoals.length,
      activeGoalLimit: entitlement.quota.allowance,
    };
  },
});

export const saveOnboardingPreferences = mutation({
  args: {
    petStyle: onboardingPetStyleValidator,
    avatarStyle: onboardingAvatarStyleValidator,
    currentStep: v.number(),
  },
  returns: v.object({ currentStep: v.number() }),
  handler: async (ctx, args) => {
    const userId = await requireOnboardingUser(ctx);
    if (!Number.isInteger(args.currentStep) || args.currentStep < 3 || args.currentStep > 5) {
      throw new ConvexError({ code: 'INVALID_ONBOARDING_STEP' });
    }

    const draft = await ctx.db
      .query('onboardingDrafts')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique();
    if (!draft?.goalId) throw new ConvexError({ code: 'DRAFT_GOAL_REQUIRED' });

    const currentStep = Math.max(draft.currentStep, args.currentStep);
    await ctx.db.patch(draft._id, {
      petStyle: args.petStyle,
      avatarStyle: args.avatarStyle,
      currentStep,
      updatedAt: Date.now(),
    });
    return { currentStep };
  },
});

export const getOnboardingState = query({
  args: {},
  returns: v.object({
    selectedAreas: v.array(growthAreaTypeValidator),
    goalId: v.optional(v.id('goals')),
    goalText: v.string(),
    currentStep: v.number(),
    petStyle: onboardingPetStyleValidator,
    avatarStyle: onboardingAvatarStyleValidator,
    activeGoals: v.number(),
    activeGoalLimit: v.number(),
    plan: planValidator,
  }),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });

    const [draft, draftGoal, activeGoals, plan] = await Promise.all([
      ctx.db
        .query('onboardingDrafts')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
      getDraftGoal(ctx, userId),
      ctx.db
        .query('goals')
        .withIndex('by_userId_and_status', (builder) =>
          builder.eq('userId', userId).eq('status', 'active'),
        )
        .collect(),
      getCurrentPlan(ctx, userId),
    ]);

    return {
      selectedAreas: draft?.selectedAreaTypes ?? [],
      goalId: draftGoal?._id,
      goalText: draftGoal?.description ?? '',
      currentStep: draft?.currentStep ?? 0,
      petStyle: draft?.petStyle ?? 'calm',
      avatarStyle: draft?.avatarStyle ?? 'mint',
      activeGoals: activeGoals.length,
      activeGoalLimit: getPlanLimits(plan).activeGoals.allowance,
      plan,
    };
  },
});
