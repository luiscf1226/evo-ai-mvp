import { getAuthUserId } from '@convex-dev/auth/server';
import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction, internalQuery, mutation, query } from './_generated/server';

const notificationTypeValidator = v.union(
  v.literal('morning_checkin'),
  v.literal('pending_missions'),
  v.literal('night_reflection'),
  v.literal('streak_risk'),
  v.literal('reward_unlocked'),
  v.literal('weekly_summary'),
);

const preferenceFieldsValidator = {
  enabled: v.boolean(),
  morningCheckIn: v.boolean(),
  pendingMissions: v.boolean(),
  nightReflection: v.boolean(),
  streakRisk: v.boolean(),
  rewardUnlocked: v.boolean(),
  weeklySummary: v.boolean(),
};

const preferenceValidator = v.object({
  ...preferenceFieldsValidator,
  timezone: v.string(),
  morningReminderTime: v.string(),
  nightReminderTime: v.string(),
});

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const expoPushTokenPattern = /^(?:Exponent|Expo)PushToken\[[A-Za-z0-9_-]+\]$/;

const defaultPreferences = {
  enabled: false,
  morningCheckIn: true,
  pendingMissions: false,
  nightReflection: true,
  streakRisk: false,
  rewardUnlocked: false,
  weeklySummary: false,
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

/** Internal delivery primitive for future schedulers and event-triggered reminders. */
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
