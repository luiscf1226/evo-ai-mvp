import { ConvexError } from 'convex/values';

export type MissionStatus =
  'pending' | 'active_today' | 'completed' | 'postponed' | 'skipped' | 'archived';

export type MissionDifficulty = 'easy' | 'medium' | 'hard';
export type MissionImportance = 'low' | 'medium' | 'high';

const DIFFICULTY_BASE_XP: Record<MissionDifficulty, number> = {
  easy: 10,
  medium: 20,
  hard: 30,
};

const IMPORTANCE_MULTIPLIER: Record<MissionImportance, number> = {
  low: 0.75,
  medium: 1,
  high: 1.25,
};

/** Deterministic reward for user-created missions; AI-authored missions carry their own rewards. */
export function computeManualMissionReward(
  difficulty: MissionDifficulty,
  importance: MissionImportance,
) {
  const xpReward = Math.round(DIFFICULTY_BASE_XP[difficulty] * IMPORTANCE_MULTIPLIER[importance]);
  const coinReward = Math.max(1, Math.round(xpReward / 5));
  return { xpReward, coinReward };
}

const LOCKED_STATUSES: MissionStatus[] = ['completed', 'archived'];

/** Completing is idempotent: a mission already completed is reported, not re-processed. */
export function assertCanComplete(status: MissionStatus): { alreadyCompleted: boolean } {
  if (status === 'completed') return { alreadyCompleted: true };
  if (LOCKED_STATUSES.includes(status) || status === 'skipped') {
    throw new ConvexError({ code: 'MISSION_INVALID_STATUS', from: status, to: 'completed' });
  }
  return { alreadyCompleted: false };
}

export function assertCanReschedule(status: MissionStatus): void {
  if (LOCKED_STATUSES.includes(status)) {
    throw new ConvexError({ code: 'MISSION_INVALID_STATUS', from: status, to: 'rescheduled' });
  }
}

/** Deleting archives instead of removing so mission history survives. */
export function assertCanDelete(status: MissionStatus): { alreadyArchived: boolean } {
  return { alreadyArchived: status === 'archived' };
}

export function statusForDayBoundary(
  targetDayStart: number,
  todayStart: number,
): 'active_today' | 'pending' {
  return targetDayStart <= todayStart ? 'active_today' : 'pending';
}
