import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { action, internalAction, internalQuery } from './_generated/server';
import {
  PlanGeneratorService,
  normalizePlanResponse,
  type PlanGenerationResult,
} from './services/planGeneratorService';

export const generatePreview = action({
  args: {
    requestId: v.string(),
    regenerate: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<PlanGenerationResult> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });

    return PlanGeneratorService.generatePreview(ctx, {
      userId,
      requestId: args.requestId,
      regenerate: args.regenerate ?? false,
    });
  },
});

export const generatePreviewInternal = internalAction({
  args: {
    userId: v.id('users'),
    requestId: v.string(),
    regenerate: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<PlanGenerationResult> => {
    return PlanGeneratorService.generatePreview(ctx, {
      userId: args.userId,
      requestId: args.requestId,
      regenerate: args.regenerate ?? false,
    });
  },
});

export const verifyPlanNormalization = internalQuery({
  args: {},
  returns: v.object({ verified: v.boolean(), missions: v.number() }),
  handler: async () => {
    const plan = normalizePlanResponse({
      goal: { title: 'Objetivo verificable', description: 'Descripción verificable del objetivo.' },
      monthlyMilestone: {
        title: 'Meta mensual verificable',
        description: 'Descripción verificable de la meta mensual.',
      },
      weeklyMilestone: {
        title: 'Meta semanal verificable',
        description: 'Descripción verificable de la meta semanal.',
      },
      missions: [
        {
          title: 'Misión uno',
          description: 'Descripción de la primera misión.',
          estimatedMinutes: 100,
          difficulty: 'fácil',
          importance: 'critical',
          xpReward: 100,
          coinReward: 20,
        },
        {
          title: 'Misión dos',
          description: 'Descripción de la segunda misión.',
          estimatedMinutes: 1,
          difficulty: 'normal',
          importance: 'baja',
          xpReward: 1,
          coinReward: 0,
        },
        {
          title: 'Misión tres',
          description: 'Descripción de la tercera misión.',
          estimatedMinutes: 20,
          difficulty: 'dificil',
          importance: 'medium',
          xpReward: 20,
          coinReward: 4,
        },
      ],
    });

    const first = plan.missions[0];
    const second = plan.missions[1];
    const third = plan.missions[2];
    if (
      !first ||
      !second ||
      !third ||
      first.estimatedMinutes !== 60 ||
      first.difficulty !== 'easy' ||
      first.importance !== 'high' ||
      first.xpReward !== 40 ||
      first.coinReward !== 8 ||
      second.estimatedMinutes !== 5 ||
      second.difficulty !== 'medium' ||
      second.importance !== 'low' ||
      second.xpReward !== 10 ||
      second.coinReward !== 1 ||
      third.difficulty !== 'hard'
    ) {
      throw new Error('PLAN_NORMALIZATION_MISMATCH');
    }

    return { verified: true, missions: plan.missions.length };
  },
});
