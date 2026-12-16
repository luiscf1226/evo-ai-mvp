import { getAuthUserId } from '@convex-dev/auth/server';
import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import {
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from './_generated/server';
import { getLocalClock, getLocalDayRange, getUsagePeriodStart } from './lib/timeWindows';
import { getEffectiveStreak } from './services/gamificationService';

type DbReader = Pick<QueryCtx, 'db'>;

const notificationTypeValidator = v.union(
  v.literal('morning_checkin'),
  v.literal('pending_missions'),
  v.literal('night_reflection'),
  v.literal('streak_risk'),
  v.literal('reward_unlocked'),
  v.literal('weekly_summary'),
);

type NotificationType =
  | 'morning_checkin'
  | 'pending_missions'
  | 'night_reflection'
  | 'streak_risk'
  | 'reward_unlocked'
  | 'weekly_summary';

const preferenceFieldsValidator = {
  enabled: v.boolean(),
  morningCheckIn: v.boolean(),
  pendingMissions: v.boolean(),
  nightReflection: v.boolean(),
  streakRisk: v.boolean(),
  rewardUnlocked: v.boolean(),
  weeklySummary: v.boolean(),
  scheduledMissions: v.optional(v.boolean()),
};

const preferenceValidator = v.object({
  ...preferenceFieldsValidator,
  timezone: v.string(),
  morningReminderTime: v.string(),
  nightReminderTime: v.string(),
});

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const expoPushTokenPattern = /^(?:Exponent|Expo)PushToken\[[A-Za-z0-9_-]+\]$/;
/** Soft daily cap for cron-style push reminders (excludes reward celebrations). */
const DAILY_REMINDER_CAP = 3;

const defaultPreferences = {
  enabled: false,
  morningCheckIn: true,
  pendingMissions: false,
  nightReflection: true,
  streakRisk: false,
  rewardUnlocked: false,
  weeklySummary: false,
  scheduledMissions: false,
} as const;

const preferenceKeyByType = {
  morning_checkin: 'morningCheckIn',
  pending_missions: 'pendingMissions',
  night_reflection: 'nightReflection',
  streak_risk: 'streakRisk',
  reward_unlocked: 'rewardUnlocked',
  weekly_summary: 'weeklySummary',
} as const;

const routeByType = {
  morning_checkin: '/(tabs)/morning-checkin',
  pending_missions: '/(tabs)',
  night_reflection: '/(tabs)/night-reflection',
  streak_risk: '/(tabs)/progress',
  reward_unlocked: '/(tabs)/progress',
  weekly_summary: '/(tabs)/progress',
} as const;

const reminderCopy: Record<
  Exclude<NotificationType, 'morning_checkin' | 'night_reflection'>,
  { title: string; body: string }
> = {
  pending_missions: {
    title: 'Aún tienes un paso pendiente',
    body: 'Un toque breve ahora mantiene el día en movimiento.',
  },
  streak_risk: {
    title: 'Tu racha te espera',
    body: 'Todavía hay un paso fácil para cuidarla hoy.',
  },
  reward_unlocked: {
    title: 'Recompensa desbloqueada',
    body: 'Hay algo nuevo esperándote en tu progreso.',
  },
  weekly_summary: {
    title: 'Tu resumen semanal',
    body: 'Mira tu progreso y el siguiente paso con Evo.',
  },
};

async function requireUserId(ctx: Parameters<typeof getAuthUserId>[0]) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new Error('AUTH_REQUIRED');
  return userId;
}

export const getPreferences = query({
  args: {},
  returns: v.union(v.null(), preferenceValidator),
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const [profile, preferences] = await Promise.all([
      ctx.db
        .query('profiles')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
      ctx.db
        .query('notificationPreferences')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
    ]);

    if (!profile) return null;

    const effective = preferences ?? defaultPreferences;
    return {
      enabled: effective.enabled,
      morningCheckIn: effective.morningCheckIn,
      pendingMissions: effective.pendingMissions,
      nightReflection: effective.nightReflection,
      streakRisk: effective.streakRisk,
      rewardUnlocked: effective.rewardUnlocked,
      weeklySummary: effective.weeklySummary,
      scheduledMissions: effective.scheduledMissions ?? false,
      timezone: profile.timezone,
      morningReminderTime: profile.morningReminderTime ?? '08:00',
      nightReminderTime: profile.nightReminderTime ?? '21:00',
    };
  },
});

export const updatePreferences = mutation({
  args: {
    ...preferenceFieldsValidator,
    morningReminderTime: v.string(),
    nightReminderTime: v.string(),
  },
  returns: v.object({ updatedAt: v.number() }),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (!timePattern.test(args.morningReminderTime) || !timePattern.test(args.nightReminderTime)) {
      throw new Error('INVALID_REMINDER_TIME');
    }

    const [profile, current] = await Promise.all([
      ctx.db
        .query('profiles')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
      ctx.db
        .query('notificationPreferences')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
    ]);
    if (!profile) throw new Error('PROFILE_NOT_FOUND');

    const updatedAt = Date.now();
    const preferences = {
      enabled: args.enabled,
      morningCheckIn: args.morningCheckIn,
      pendingMissions: args.pendingMissions,
      nightReflection: args.nightReflection,
      streakRisk: args.streakRisk,
      rewardUnlocked: args.rewardUnlocked,
      weeklySummary: args.weeklySummary,
      scheduledMissions: args.scheduledMissions ?? false,
      updatedAt,
    };

    if (current) await ctx.db.patch(current._id, preferences);
    else await ctx.db.insert('notificationPreferences', { userId, ...preferences });

    await ctx.db.patch(profile._id, {
      morningReminderTime: args.morningReminderTime,
      nightReminderTime: args.nightReminderTime,
      updatedAt,
    });

    return { updatedAt };
  },
});

/** Enables explicit per-mission reminders without rewriting the user's other choices. */
export const enableScheduledMissionReminders = mutation({
  args: {},
  returns: v.object({ updatedAt: v.number() }),
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const current = await ctx.db
      .query('notificationPreferences')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique();
    const updatedAt = Date.now();

    if (current) {
      await ctx.db.patch(current._id, { enabled: true, scheduledMissions: true, updatedAt });
    } else {
      await ctx.db.insert('notificationPreferences', {
        userId,
        enabled: true,
        morningCheckIn: false,
        pendingMissions: false,
        nightReflection: false,
        streakRisk: false,
        rewardUnlocked: false,
        weeklySummary: false,
        scheduledMissions: true,
        updatedAt,
      });
    }

    return { updatedAt };
  },
});

export const registerPushToken = mutation({
  args: {
    token: v.string(),
    platform: v.union(v.literal('ios'), v.literal('android')),
    deviceName: v.optional(v.string()),
  },
  returns: v.object({ registered: v.boolean() }),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const token = args.token.trim();
    const deviceName = args.deviceName?.trim().slice(0, 100) || undefined;
    if (!expoPushTokenPattern.test(token) || token.length > 200) {
      throw new Error('INVALID_PUSH_TOKEN');
    }

    const current = await ctx.db
      .query('pushTokens')
      .withIndex('by_token', (builder) => builder.eq('token', token))
      .unique();
    const updatedAt = Date.now();
    if (current) {
      await ctx.db.patch(current._id, { userId, platform: args.platform, deviceName, updatedAt });
      return { registered: false };
    }

    await ctx.db.insert('pushTokens', {
      userId,
      token,
      platform: args.platform,
      deviceName,
      updatedAt,
    });
    return { registered: true };
  },
});

export const removePushToken = mutation({
  args: { token: v.string() },
  returns: v.object({ removed: v.boolean() }),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const current = await ctx.db
      .query('pushTokens')
      .withIndex('by_token', (builder) => builder.eq('token', args.token.trim()))
      .unique();
    if (!current || current.userId !== userId) return { removed: false };
    await ctx.db.delete(current._id);
    return { removed: true };
  },
});

export const getDeliveryTargets = internalQuery({
  args: { userId: v.id('users'), type: notificationTypeValidator },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const preferences = await ctx.db
      .query('notificationPreferences')
      .withIndex('by_userId', (builder) => builder.eq('userId', args.userId))
      .unique();
    const effective = preferences ?? defaultPreferences;
    if (!effective.enabled || !effective[preferenceKeyByType[args.type]]) return [];

    const tokens = await ctx.db
      .query('pushTokens')
      .withIndex('by_userId', (builder) => builder.eq('userId', args.userId))
      .take(100);
    return tokens.map(({ token }) => token);
  },
});

export const claimDeliverySlot = internalMutation({
  args: {
    userId: v.id('users'),
    type: notificationTypeValidator,
    dayKey: v.string(),
    enforceDailyCap: v.boolean(),
  },
  returns: v.object({ claimed: v.boolean() }),
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('notificationDeliveries')
      .withIndex('by_userId_and_type_and_dayKey', (builder) =>
        builder.eq('userId', args.userId).eq('type', args.type).eq('dayKey', args.dayKey),
      )
      .unique();
    if (existing) return { claimed: false };

    if (args.enforceDailyCap) {
      const dayDeliveries = await ctx.db
        .query('notificationDeliveries')
        .withIndex('by_userId_and_dayKey', (builder) =>
          builder.eq('userId', args.userId).eq('dayKey', args.dayKey),
        )
        .take(20);
      const reminderCount = dayDeliveries.filter((row) => row.type !== 'reward_unlocked').length;
      if (reminderCount >= DAILY_REMINDER_CAP) return { claimed: false };
    }

    await ctx.db.insert('notificationDeliveries', {
      userId: args.userId,
      type: args.type,
      dayKey: args.dayKey,
      createdAt: Date.now(),
    });
    return { claimed: true };
  },
});

/** Internal delivery primitive used by schedulers and event-triggered reminders. */
export const sendPush = internalAction({
  args: {
    userId: v.id('users'),
    type: notificationTypeValidator,
    title: v.string(),
    body: v.string(),
  },
  returns: v.object({ sent: v.number() }),
  handler: async (ctx, args): Promise<{ sent: number }> => {
    const tokens: string[] = await ctx.runQuery(internal.notifications.getDeliveryTargets, {
      userId: args.userId,
      type: args.type,
    });
    if (tokens.length === 0) return { sent: 0 };

    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        tokens.map((to) => ({
          to,
          sound: 'default',
          title: args.title.slice(0, 100),
          body: args.body.slice(0, 240),
          data: { type: args.type, route: routeByType[args.type] },
        })),
      ),
    });
    if (!response.ok) throw new Error('PUSH_DELIVERY_FAILED');
    return { sent: tokens.length };
  },
});

/**
 * Preference-gated, deduped delivery. Caps cron reminders at DAILY_REMINDER_CAP/day.
 * Reward unlocks skip the shared reminder cap but still dedupe per type+day.
 */
export const deliverNotification = internalAction({
  args: {
    userId: v.id('users'),
    type: notificationTypeValidator,
    title: v.string(),
    body: v.string(),
    dayKey: v.string(),
  },
  returns: v.object({ sent: v.number(), skipped: v.boolean() }),
  handler: async (ctx, args): Promise<{ sent: number; skipped: boolean }> => {
    const enforceDailyCap = args.type !== 'reward_unlocked';
    const { claimed } = await ctx.runMutation(internal.notifications.claimDeliverySlot, {
      userId: args.userId,
      type: args.type,
      dayKey: args.dayKey,
      enforceDailyCap,
    });
    if (!claimed) return { sent: 0, skipped: true };

    const result = await ctx.runAction(internal.notifications.sendPush, {
      userId: args.userId,
      type: args.type,
      title: args.title,
      body: args.body,
    });
    return { sent: result.sent, skipped: false };
  },
});

export async function queueRewardUnlockedPush(
  ctx: Pick<MutationCtx, 'scheduler' | 'db'>,
  userId: Id<'users'>,
  newlyUnlocked: Pick<Doc<'catalogItems'>, 'name'>[],
  now = Date.now(),
) {
  if (newlyUnlocked.length === 0) return;

  const profile = await ctx.db
    .query('profiles')
    .withIndex('by_userId', (builder) => builder.eq('userId', userId))
    .unique();
  const timezone = profile?.timezone ?? 'UTC';
  const { dayKey } = getLocalClock(now, timezone);
  const primary = newlyUnlocked[0]?.name ?? 'Nuevo desbloqueo';
  const body =
    newlyUnlocked.length === 1
      ? primary
      : `${primary} y ${newlyUnlocked.length - 1} más te esperan.`;

  await ctx.scheduler.runAfter(0, internal.notifications.deliverNotification, {
    userId,
    type: 'reward_unlocked',
    title: reminderCopy.reward_unlocked.title,
    body,
    dayKey,
  });
}

async function hasIncompleteMissionToday(
  ctx: DbReader,
  userId: Id<'users'>,
  todayStart: number,
  timezone: string,
) {
  const { end: todayEnd } = getLocalDayRange(todayStart, timezone);
  const missions = await ctx.db
    .query('missions')
    .withIndex('by_userId_and_date', (builder) =>
      builder.eq('userId', userId).gte('date', todayStart).lt('date', todayEnd),
    )
    .take(20);
  return missions.some(
    (mission) =>
      mission.status === 'active_today' ||
      mission.status === 'pending' ||
      mission.status === 'postponed',
  );
}

async function hasEasyActionRemaining(
  ctx: DbReader,
  userId: Id<'users'>,
  todayStart: number,
  timezone: string,
) {
  const { end: todayEnd } = getLocalDayRange(todayStart, timezone);
  const missions = await ctx.db
    .query('missions')
    .withIndex('by_userId_and_date', (builder) =>
      builder.eq('userId', userId).gte('date', todayStart).lt('date', todayEnd),
    )
    .take(20);
  return missions.some(
    (mission) =>
      (mission.status === 'active_today' ||
        mission.status === 'pending' ||
        mission.status === 'postponed') &&
      mission.difficulty === 'easy',
  );
}

export const listReminderCandidates = internalQuery({
  args: { now: v.number() },
  returns: v.array(
    v.object({
      userId: v.id('users'),
      type: notificationTypeValidator,
      title: v.string(),
      body: v.string(),
      dayKey: v.string(),
    }),
  ),
  handler: async (ctx, args) => {
    const preferences = await ctx.db.query('notificationPreferences').take(500);
    const candidates: {
      userId: Id<'users'>;
      type: NotificationType;
      title: string;
      body: string;
      dayKey: string;
    }[] = [];

    for (const pref of preferences) {
      if (!pref.enabled) continue;
      const profile = await ctx.db
        .query('profiles')
        .withIndex('by_userId', (builder) => builder.eq('userId', pref.userId))
        .unique();
      if (!profile) continue;

      const clock = getLocalClock(args.now, profile.timezone);
      const todayStart = getUsagePeriodStart(args.now, 'day', profile.timezone);

      if (pref.pendingMissions && clock.hour >= 14 && clock.hour < 18) {
        if (await hasIncompleteMissionToday(ctx, pref.userId, todayStart, profile.timezone)) {
          candidates.push({
            userId: pref.userId,
            type: 'pending_missions',
            title: reminderCopy.pending_missions.title,
            body: reminderCopy.pending_missions.body,
            dayKey: clock.dayKey,
          });
        }
      }

      if (pref.streakRisk && clock.hour >= 18 && clock.hour < 21) {
        const progress = await ctx.db
          .query('userProgress')
          .withIndex('by_userId', (builder) => builder.eq('userId', pref.userId))
          .unique();
        // Only a streak that is still alive and not yet secured today is "at risk".
        const streak = progress
          ? getEffectiveStreak(progress, args.now, profile.timezone)
          : { currentStreak: 0, activeToday: false };
        if (
          streak.currentStreak > 0 &&
          !streak.activeToday &&
          (await hasEasyActionRemaining(ctx, pref.userId, todayStart, profile.timezone))
        ) {
          candidates.push({
            userId: pref.userId,
            type: 'streak_risk',
            title: reminderCopy.streak_risk.title,
            body: reminderCopy.streak_risk.body,
            dayKey: clock.dayKey,
          });
        }
      }

      if (pref.weeklySummary && clock.weekday === 0 && clock.hour >= 10 && clock.hour < 12) {
        candidates.push({
          userId: pref.userId,
          type: 'weekly_summary',
          title: reminderCopy.weekly_summary.title,
          body: reminderCopy.weekly_summary.body,
          dayKey: clock.dayKey,
        });
      }
    }

    return candidates;
  },
});

export const runReminderSweep = internalAction({
  args: {},
  returns: v.object({ considered: v.number(), sent: v.number() }),
  handler: async (ctx): Promise<{ considered: number; sent: number }> => {
    const now = Date.now();
    const candidates = await ctx.runQuery(internal.notifications.listReminderCandidates, { now });
    let sent = 0;
    for (const candidate of candidates) {
      const result = await ctx.runAction(internal.notifications.deliverNotification, candidate);
      sent += result.sent;
    }
    return { considered: candidates.length, sent };
  },
});
