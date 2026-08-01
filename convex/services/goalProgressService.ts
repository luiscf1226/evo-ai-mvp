import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';

type ReadContext = Pick<QueryCtx | MutationCtx, 'db'>;
type WriteContext = Pick<MutationCtx, 'db'>;
export type MissionImportance = Doc<'missions'>['importance'];
export type MissionProgressInput = { importance: MissionImportance; status: string };

/** Important missions weigh more toward goal/milestone progress (issue #16). */
export const IMPORTANCE_WEIGHT: Record<MissionImportance, number> = {
  low: 1,
  medium: 2,
  high: 3,
};

export function clampPercent(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** Archived (deleted) missions no longer count toward the plan and are excluded. */
export function calculateWeightedProgressPercent(missions: MissionProgressInput[]) {
  const scoped = missions.filter((mission) => mission.status !== 'archived');
  const totalWeight = scoped.reduce(
    (sum, mission) => sum + IMPORTANCE_WEIGHT[mission.importance],
    0,
  );
  if (totalWeight === 0) return 0;

  const completedWeight = scoped
    .filter((mission) => mission.status === 'completed')
    .reduce((sum, mission) => sum + IMPORTANCE_WEIGHT[mission.importance], 0);

  return clampPercent((completedWeight / totalWeight) * 100);
}

/** Highest-priority active goal for a user, used as the "main goal" on Home and Progress. */
export async function getPrimaryActiveGoal(ctx: ReadContext, userId: Id<'users'>) {
  const activeGoals = await ctx.db
    .query('goals')
    .withIndex('by_userId_and_status', (builder) =>
      builder.eq('userId', userId).eq('status', 'active'),
    )
    .collect();

  return activeGoals.sort(
    (left, right) =>
      right.priority - left.priority ||
      left.createdAt - right.createdAt ||
      left._id.localeCompare(right._id),
  )[0];
}

export async function recalculateGoalProgressForUser(ctx: WriteContext, goalId: Id<'goals'>) {
  const goal = await ctx.db.get(goalId);
  if (!goal) return null;

  const missions = await ctx.db
    .query('missions')
    .withIndex('by_goalId_and_date', (queryBuilder) => queryBuilder.eq('goalId', goalId))
    .collect();
  const progressPercent = calculateWeightedProgressPercent(missions);

  if (progressPercent !== goal.progressPercent) {
    await ctx.db.patch(goalId, { progressPercent, updatedAt: Date.now() });
  }
  return progressPercent;
}

export async function recalculateMilestoneProgressForUser(
  ctx: WriteContext,
  milestoneId: Id<'milestones'>,
) {
  const milestone = await ctx.db.get(milestoneId);
  if (!milestone) return null;

  const missions = await ctx.db
    .query('missions')
    .withIndex('by_milestoneId', (queryBuilder) => queryBuilder.eq('milestoneId', milestoneId))
    .collect();
  const progressPercent = calculateWeightedProgressPercent(missions);

  if (progressPercent !== milestone.progressPercent) {
    await ctx.db.patch(milestoneId, { progressPercent });
  }
  return progressPercent;
}
