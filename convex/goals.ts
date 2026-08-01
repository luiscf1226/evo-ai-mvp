import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { internalQuery, query } from './_generated/server';
import {
  calculateWeightedProgressPercent,
  type MissionProgressInput,
} from './services/goalProgressService';

const goalStatusValidator = v.union(
  v.literal('draft'),
  v.literal('active'),
  v.literal('paused'),
  v.literal('completed'),
  v.literal('archived'),
);

const milestoneStatusValidator = v.union(
  v.literal('pending'),
  v.literal('active'),
  v.literal('completed'),
  v.literal('archived'),
);

export const getGoalProgress = query({
  args: { goalId: v.id('goals') },
  returns: v.object({
    goalId: v.id('goals'),
    progressPercent: v.number(),
    status: goalStatusValidator,
  }),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });

    const goal = await ctx.db.get(args.goalId);
    if (!goal || goal.userId !== userId) throw new ConvexError({ code: 'GOAL_NOT_FOUND' });

    return { goalId: goal._id, progressPercent: goal.progressPercent, status: goal.status };
  },
});

export const getMilestoneProgress = query({
  args: { milestoneId: v.id('milestones') },
  returns: v.object({
    milestoneId: v.id('milestones'),
    progressPercent: v.number(),
    status: milestoneStatusValidator,
  }),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });

    const milestone = await ctx.db.get(args.milestoneId);
    if (!milestone || milestone.userId !== userId) {
      throw new ConvexError({ code: 'MILESTONE_NOT_FOUND' });
    }

    return {
      milestoneId: milestone._id,
      progressPercent: milestone.progressPercent,
      status: milestone.status,
    };
  },
});

export const verifyGoalProgressCases = internalQuery({
  args: {},
  returns: v.object({ verified: v.boolean(), progressCasesChecked: v.number() }),
  handler: async () => {
    const cases: { missions: MissionProgressInput[]; expected: number }[] = [
      // One high-importance completed out of low+medium+high (weights 1+2+3=6, completed=3).
      {
        missions: [
          { importance: 'low', status: 'pending' },
          { importance: 'medium', status: 'pending' },
          { importance: 'high', status: 'completed' },
        ],
        expected: 50,
      },
      // Archived missions are excluded from both numerator and denominator.
      {
        missions: [
          { importance: 'high', status: 'completed' },
          { importance: 'high', status: 'archived' },
        ],
        expected: 100,
      },
      // No scoped missions at all → 0%, never divides by zero.
      { missions: [{ importance: 'low', status: 'archived' }], expected: 0 },
      // Nothing completed yet.
      { missions: [{ importance: 'medium', status: 'pending' }], expected: 0 },
    ];

    for (const testCase of cases) {
      const actual = calculateWeightedProgressPercent(testCase.missions);
      if (actual !== testCase.expected) {
        throw new Error(`INVALID_WEIGHTED_PROGRESS:expected=${testCase.expected}:actual=${actual}`);
      }
    }

    return { verified: true, progressCasesChecked: cases.length };
  },
});
