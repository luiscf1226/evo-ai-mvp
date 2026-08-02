import { getAuthUserId } from '@convex-dev/auth/server';
import { v } from 'convex/values';

import { mutation, query } from './_generated/server';
import {
  intensityLevelValidator,
  planValidator,
  profileVisibilityValidator,
  weekdayValidator,
} from './validators';

const profileValidator = v.object({
  email: v.string(),
  name: v.string(),
  language: v.string(),
  country: v.string(),
  timezone: v.string(),
  availableDays: v.array(weekdayValidator),
  morningReminderTime: v.optional(v.string()),
  nightReminderTime: v.optional(v.string()),
  intensityLevel: intensityLevelValidator,
  plan: planValidator,
  profileVisibility: profileVisibilityValidator,
  leaderboardVisible: v.boolean(),
});

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function assertTime(value: string, label: string) {
  if (!timePattern.test(value)) {
    throw new Error(`${label} debe usar formato HH:MM de 24 horas.`);
  }
}

function assertTimezone(value: string) {
  if (value.length < 3 || value.length > 100) {
    throw new Error('La zona horaria no es válida.');
  }

  try {
    new Intl.DateTimeFormat('es', { timeZone: value }).format();
  } catch {
    throw new Error('Usa una zona horaria IANA válida, por ejemplo America/Tegucigalpa.');
  }
}

export const getProfile = query({
  args: {},
  returns: v.union(v.null(), profileValidator),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      throw new Error('AUTH_REQUIRED');
    }

    const [user, profile, subscription] = await Promise.all([
      ctx.db.get(userId),
      ctx.db
        .query('profiles')
        .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
        .unique(),
      ctx.db
        .query('subscriptions')
        .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
        .unique(),
    ]);

    if (!user || !profile) {
      return null;
    }

    return {
      email: user.email,
      name: user.name,
      language: profile.language,
      country: profile.country,
      timezone: profile.timezone,
      availableDays: profile.availableDays,
      morningReminderTime: profile.morningReminderTime,
      nightReminderTime: profile.nightReminderTime,
      intensityLevel: profile.intensityLevel,
      plan: subscription?.plan ?? 'free',
      profileVisibility: profile.profileVisibility ?? 'public',
      leaderboardVisible: profile.leaderboardVisible ?? true,
    };
  },
});

export const updatePrivacySettings = mutation({
  args: {
    profileVisibility: profileVisibilityValidator,
    leaderboardVisible: v.boolean(),
  },
  returns: v.object({ updatedAt: v.number() }),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      throw new Error('AUTH_REQUIRED');
    }

    const profile = await ctx.db
      .query('profiles')
      .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
      .unique();

    if (!profile) {
      throw new Error('PROFILE_NOT_FOUND');
    }

    const updatedAt = Date.now();
    await ctx.db.patch(profile._id, {
      profileVisibility: args.profileVisibility,
      leaderboardVisible: args.leaderboardVisible,
      updatedAt,
    });

    return { updatedAt };
  },
});

export const updateProfile = mutation({
  args: {
    name: v.string(),
    language: v.string(),
    country: v.string(),
    timezone: v.string(),
    availableDays: v.array(weekdayValidator),
    morningReminderTime: v.string(),
    nightReminderTime: v.string(),
    intensityLevel: intensityLevelValidator,
  },
  returns: v.object({ updatedAt: v.number() }),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);

    if (!userId) {
      throw new Error('AUTH_REQUIRED');
    }

    const [user, profile] = await Promise.all([
      ctx.db.get(userId),
      ctx.db
        .query('profiles')
        .withIndex('by_userId', (queryBuilder) => queryBuilder.eq('userId', userId))
        .unique(),
    ]);

    if (!user || !profile) {
      throw new Error('PROFILE_NOT_FOUND');
    }

    const name = args.name.trim();
    const language = args.language.trim().toLowerCase();
    const country = args.country.trim();
    const timezone = args.timezone.trim();
    const uniqueDays = new Set(args.availableDays);

    if (name.length < 2 || name.length > 80) {
      throw new Error('El nombre debe tener entre 2 y 80 caracteres.');
    }
    if (!['es', 'en'].includes(language)) {
      throw new Error('El idioma seleccionado no está disponible.');
    }
    if (country.length < 2 || country.length > 80) {
      throw new Error('El país debe tener entre 2 y 80 caracteres.');
    }
    assertTimezone(timezone);
    if (args.availableDays.length === 0 || uniqueDays.size !== args.availableDays.length) {
      throw new Error('Selecciona al menos un día activo sin duplicados.');
    }
    assertTime(args.morningReminderTime, 'El horario de mañana');
    assertTime(args.nightReminderTime, 'El horario de noche');

    const updatedAt = Date.now();

    await ctx.db.patch(userId, { name, updatedAt });
    await ctx.db.patch(profile._id, {
      language,
      country,
      timezone,
      availableDays: args.availableDays,
      morningReminderTime: args.morningReminderTime,
      nightReminderTime: args.nightReminderTime,
      intensityLevel: args.intensityLevel,
      updatedAt,
    });

    return { updatedAt };
  },
});
