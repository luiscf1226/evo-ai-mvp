import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import type { ActionCtx, MutationCtx } from './_generated/server';
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
} from './_generated/server';
import {
  getLocalTimestampForDay,
  getNextLocalDayStart,
  getUsagePeriodStart,
} from './lib/timeWindows';
import { completeMissionForUser } from './missions';
import { AIService, type AIJsonValue } from './services/aiService';
import {
  awardXpForUser,
  getUserProgressSummary,
  updateStreakForUser,
} from './services/gamificationService';
import { getPrimaryActiveGoal } from './services/goalProgressService';
import { queueRewardUnlockedPush } from './notifications';
import { checkUnlocksForUser } from './services/rewardService';
import { awardCoinsForUser } from './services/usageLimitService';

const reflectionMissionValidator = v.object({
  missionId: v.string(),
  title: v.string(),
  reason: v.string(),
  estimatedMinutes: v.number(),
});

const reflectionSuggestionValidator = v.object({
  message: v.string(),
  daySummary: v.string(),
  tomorrowRecommendation: v.string(),
  completedMissions: v.array(reflectionMissionValidator),
  missionsToMove: v.array(reflectionMissionValidator),
  missionsToSimplify: v.array(reflectionMissionValidator),
});

type ReflectionMission = {
  missionId: string;
  title: string;
  reason: string;
  estimatedMinutes: number;
};

type ReflectionSuggestion = {
  message: string;
  daySummary: string;
  tomorrowRecommendation: string;
  completedMissions: ReflectionMission[];
  missionsToMove: ReflectionMission[];
  missionsToSimplify: ReflectionMission[];
};

type ReflectionInput = {
  reflection: string;
  requestId: string;
  mockFailureCode?: string;
};

type ReflectionResult =
  | { ok: true; checkInId: Id<'checkIns'>; suggestion: ReflectionSuggestion }
  | { ok: false; error: { code: string; message: string; retryable: boolean } };

type ReflectionContext = {
  userName: string;
  petName: string;
  timezone: string;
  goalTitle: string;
  currentStreak: number;
  missions: {
    _id: Id<'missions'>;
    title: string;
    description: string;
    estimatedMinutes: number;
    importance: Doc<'missions'>['importance'];
  }[];
};

const reflectionResponseSchema = {
  type: 'object' as const,
  properties: {
    message: { type: 'string' as const },
    daySummary: { type: 'string' as const },
    tomorrowRecommendation: { type: 'string' as const },
    completedMissions: {
      type: 'array' as const,
      minItems: 0,
      maxItems: 3,
      items: {
        type: 'object' as const,
        properties: {
          missionId: { type: 'string' as const },
          title: { type: 'string' as const },
          reason: { type: 'string' as const },
          estimatedMinutes: { type: 'number' as const },
        },
        required: ['missionId', 'title', 'reason', 'estimatedMinutes'],
      },
    },
    missionsToMove: {
      type: 'array' as const,
      minItems: 0,
      maxItems: 3,
      items: {
        type: 'object' as const,
        properties: {
          missionId: { type: 'string' as const },
          title: { type: 'string' as const },
          reason: { type: 'string' as const },
          estimatedMinutes: { type: 'number' as const },
        },
        required: ['missionId', 'title', 'reason', 'estimatedMinutes'],
      },
    },
    missionsToSimplify: {
      type: 'array' as const,
      minItems: 0,
      maxItems: 3,
      items: {
        type: 'object' as const,
        properties: {
          missionId: { type: 'string' as const },
          title: { type: 'string' as const },
          reason: { type: 'string' as const },
          estimatedMinutes: { type: 'number' as const },
        },
        required: ['missionId', 'title', 'reason', 'estimatedMinutes'],
      },
    },
  },
  required: [
    'message',
    'daySummary',
    'tomorrowRecommendation',
    'completedMissions',
    'missionsToMove',
    'missionsToSimplify',
  ],
};

function normalizeText(value: string, maxLength: number, code: string) {
  const normalized = value.trim().replace(/\s+/g, ' ');
  if (normalized.length < 1 || normalized.length > maxLength) {
    throw new ConvexError({ code });
  }
  return normalized;
}

function validateReflectionInput(input: ReflectionInput) {
  return {
    ...input,
    reflection: normalizeText(input.reflection, 2_000, 'INVALID_REFLECTION'),
  };
}

function reflectionItem(mission: ReflectionContext['missions'][number], reason: string) {
  return {
    missionId: mission._id,
    title: mission.title,
    reason,
    estimatedMinutes: mission.estimatedMinutes,
  } satisfies ReflectionMission;
}

function buildReflectionMock(
  input: ReturnType<typeof validateReflectionInput>,
  context: ReflectionContext,
): ReflectionSuggestion {
  const normalized = input.reflection.toLocaleLowerCase('es');
  const [first, second, third] = context.missions;
  const completedMissions: ReflectionMission[] = [];
  const missionsToMove: ReflectionMission[] = [];
  const missionsToSimplify: ReflectionMission[] = [];

  if (!normalized.includes('sin cambios') && first && normalized.includes('complet')) {
    completedMissions.push(
      reflectionItem(first, 'La reflexión describe esta misión como terminada.'),
    );
  }
  if (
    !normalized.includes('sin cambios') &&
    second &&
    (normalized.includes('mover') || normalized.includes('no pude'))
  ) {
    missionsToMove.push(reflectionItem(second, 'Quedó pendiente y conviene darle espacio mañana.'));
  }
  if (
    !normalized.includes('sin cambios') &&
    third &&
    (normalized.includes('difícil') || normalized.includes('pesad'))
  ) {
    missionsToSimplify.push({
      ...reflectionItem(third, 'Se sintió demasiado grande para el tiempo y energía disponibles.'),
      estimatedMinutes: Math.max(5, Math.min(10, third.estimatedMinutes)),
    });
  }

  const detectedCount =
    completedMissions.length + missionsToMove.length + missionsToSimplify.length;
  return {
    message:
      detectedCount === 0
        ? `${context.petName} te escuchó. No detecté cambios seguros para aplicar y está bien cerrar el día así.`
        : `Detecté ${detectedCount} señal${detectedCount === 1 ? '' : 'es'} en tu día. Revísalas antes de cambiar tus misiones.`,
    daySummary:
      detectedCount === 0
        ? `${context.userName} hizo una pausa consciente para observar el día, sin afirmar progreso que no reportó.`
        : `${context.userName} reportó avances y bloqueos concretos relacionados con ${context.goalTitle}.`,
    tomorrowRecommendation:
      missionsToSimplify.length > 0
        ? 'Empieza mañana por la versión más pequeña y protege un bloque corto sin interrupciones.'
        : completedMissions.length > 0
          ? 'Reconoce el avance de hoy y elige una sola prioridad clara para mañana.'
          : 'Mañana elige la misión más corta y comienza con dos minutos.',
    completedMissions,
    missionsToMove,
    missionsToSimplify,
  };
}

function parseReflectionSuggestion(
  data: AIJsonValue,
  context: ReflectionContext,
): ReflectionSuggestion {
  if (!data || Array.isArray(data) || typeof data !== 'object') {
    throw new ConvexError({ code: 'REFLECTION_RESPONSE_INVALID' });
  }
  const owned = new Set(context.missions.map((mission) => mission._id as string));
  const seen = new Set<string>();
  const parseList = (value: AIJsonValue | undefined) => {
    if (!Array.isArray(value) || value.length > 3) {
      throw new ConvexError({ code: 'REFLECTION_RESPONSE_INVALID' });
    }
    return value.map((item) => {
      if (!item || Array.isArray(item) || typeof item !== 'object') {
        throw new ConvexError({ code: 'REFLECTION_RESPONSE_INVALID' });
      }
      const missionId = String(item.missionId ?? '');
      const estimatedMinutes = Number(item.estimatedMinutes);
      if (
        !owned.has(missionId) ||
        seen.has(missionId) ||
        !Number.isInteger(estimatedMinutes) ||
        estimatedMinutes < 5 ||
        estimatedMinutes > 180
      ) {
        throw new ConvexError({ code: 'REFLECTION_RESPONSE_INVALID' });
      }
      seen.add(missionId);
      return {
        missionId,
        title: normalizeText(String(item.title ?? ''), 120, 'REFLECTION_RESPONSE_INVALID'),
        reason: normalizeText(String(item.reason ?? ''), 300, 'REFLECTION_RESPONSE_INVALID'),
        estimatedMinutes,
      };
    });
  };
  return {
    message: normalizeText(String(data.message ?? ''), 500, 'REFLECTION_RESPONSE_INVALID'),
    daySummary: normalizeText(String(data.daySummary ?? ''), 700, 'REFLECTION_RESPONSE_INVALID'),
    tomorrowRecommendation: normalizeText(
      String(data.tomorrowRecommendation ?? ''),
      500,
      'REFLECTION_RESPONSE_INVALID',
    ),
    completedMissions: parseList(data.completedMissions),
    missionsToMove: parseList(data.missionsToMove),
    missionsToSimplify: parseList(data.missionsToSimplify),
  };
}

export const getReflectionContext = internalQuery({
  args: { userId: v.id('users') },
  returns: v.object({
    userName: v.string(),
    petName: v.string(),
    timezone: v.string(),
    goalTitle: v.string(),
    currentStreak: v.number(),
    missions: v.array(
      v.object({
        _id: v.id('missions'),
        title: v.string(),
        description: v.string(),
        estimatedMinutes: v.number(),
        importance: v.union(v.literal('low'), v.literal('medium'), v.literal('high')),
      }),
    ),
  }),
  handler: async (ctx, args): Promise<ReflectionContext> => {
    const [user, pet, profile, progress, goal, missions] = await Promise.all([
      ctx.db.get(args.userId),
      ctx.db
        .query('petStates')
        .withIndex('by_userId', (builder) => builder.eq('userId', args.userId))
        .unique(),
      ctx.db
        .query('profiles')
        .withIndex('by_userId', (builder) => builder.eq('userId', args.userId))
        .unique(),
      getUserProgressSummary(ctx, args.userId),
      getPrimaryActiveGoal(ctx, args.userId),
      ctx.db
        .query('missions')
        .withIndex('by_userId', (builder) => builder.eq('userId', args.userId))
        .collect(),
    ]);
    if (!user || !pet || !profile) throw new ConvexError({ code: 'PROFILE_NOT_FOUND' });
    return {
      userName: user.name,
      petName: pet.name,
      timezone: profile.timezone,
      goalTitle: goal?.title ?? 'tu objetivo principal',
      currentStreak: progress.currentStreak,
      missions: missions
        .filter((mission) => mission.status === 'active_today')
        .slice(0, 3)
        .map((mission) => ({
          _id: mission._id,
          title: mission.title,
          description: mission.description,
          estimatedMinutes: mission.estimatedMinutes,
          importance: mission.importance,
        })),
    };
  },
});

export const saveNightReflection = internalMutation({
  args: {
    userId: v.id('users'),
    date: v.number(),
    reflection: v.string(),
    suggestion: reflectionSuggestionValidator,
  },
  returns: v.id('checkIns'),
  handler: async (ctx, args) => {
    return ctx.db.insert('checkIns', {
      userId: args.userId,
      type: 'night',
      date: args.date,
      rawText: args.reflection,
      aiSummary: JSON.stringify({ suggestion: args.suggestion, finalized: false }),
      createdAt: Date.now(),
    });
  },
});

async function runNightReflection(
  ctx: ActionCtx,
  userId: Id<'users'>,
  rawInput: ReflectionInput,
): Promise<ReflectionResult> {
  const input = validateReflectionInput(rawInput);
  const context: ReflectionContext = await ctx.runQuery(internal.reflections.getReflectionContext, {
    userId,
  });
  const result = await AIService.call(ctx, {
    userId,
    actionType: 'night_reflection',
    requestId: input.requestId,
    systemPrompt:
      'Eres Evo, un companion que analiza una reflexión nocturna sin inventar logros. Detecta únicamente evidencia explícita de misiones completadas, pendientes para mover o demasiado grandes para simplificar. Nunca apliques cambios ni marques una misión como completada: el usuario debe confirmar. Resume el día con calidez, protege la privacidad y responde en español usando solo JSON válido.',
    prompt: [
      `Usuario: ${context.userName}`,
      `EvoPet: ${context.petName}`,
      `Zona horaria: ${context.timezone}`,
      `Objetivo principal: ${context.goalTitle}`,
      `Racha actual: ${context.currentStreak}`,
      `Misiones activas: ${JSON.stringify(context.missions)}`,
      `Reflexión privada del usuario: ${input.reflection}`,
      'Devuelve listas separadas para completedMissions, missionsToMove y missionsToSimplify. Usa solo IDs de las misiones dadas y listas vacías cuando no haya evidencia.',
    ].join('\n'),
    responseSchema: reflectionResponseSchema,
    mockResponse: buildReflectionMock(input, context),
    mockFailureCode: input.mockFailureCode,
  });
  if (!result.ok) return { ok: false, error: result.error };

  let suggestion: ReflectionSuggestion;
  try {
    suggestion = parseReflectionSuggestion(result.data, context);
  } catch {
    return {
      ok: false,
      error: {
        code: 'REFLECTION_RESPONSE_INVALID',
        message: 'Evo no pudo organizar la reflexión. Inténtalo de nuevo.',
        retryable: true,
      },
    };
  }
  const checkInId = await ctx.runMutation(internal.reflections.saveNightReflection, {
    userId,
    date: getUsagePeriodStart(Date.now(), 'day', context.timezone),
    reflection: input.reflection,
    suggestion,
  });
  return { ok: true, checkInId, suggestion };
}

export const nightReflection = action({
  args: { reflection: v.string(), requestId: v.string() },
  handler: async (ctx, args): Promise<ReflectionResult> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
    return runNightReflection(ctx, userId, args);
  },
});

export const nightReflectionInternal = internalAction({
  args: {
    userId: v.id('users'),
    reflection: v.string(),
    requestId: v.string(),
    mockFailureCode: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<ReflectionResult> => {
    return runNightReflection(ctx, args.userId, args);
  },
});

type StoredReflection = {
  suggestion: ReflectionSuggestion;
  finalized: boolean;
  accepted?: {
    completed: number[];
    move: number[];
    simplify: number[];
  };
};

function parseStoredReflection(checkIn: Doc<'checkIns'>): StoredReflection {
  if (!checkIn.aiSummary) throw new ConvexError({ code: 'REFLECTION_SUGGESTIONS_NOT_FOUND' });
  try {
    return JSON.parse(checkIn.aiSummary) as StoredReflection;
  } catch {
    throw new ConvexError({ code: 'REFLECTION_SUGGESTIONS_INVALID' });
  }
}

function validateIndexes(indexes: number[], length: number) {
  const unique = [...new Set(indexes)];
  if (
    unique.length !== indexes.length ||
    unique.some((index) => !Number.isInteger(index) || index < 0 || index >= length)
  ) {
    throw new ConvexError({ code: 'INVALID_REFLECTION_SELECTION' });
  }
  return unique;
}

async function requireOwnedNightReflection(
  ctx: MutationCtx,
  userId: Id<'users'>,
  checkInId: Id<'checkIns'>,
) {
  const checkIn = await ctx.db.get(checkInId);
  if (!checkIn || checkIn.userId !== userId || checkIn.type !== 'night') {
    throw new ConvexError({ code: 'REFLECTION_NOT_FOUND' });
  }
  return checkIn;
}

export const applyReflectionSuggestions = mutation({
  args: {
    checkInId: v.id('checkIns'),
    completedIndexes: v.array(v.number()),
    moveIndexes: v.array(v.number()),
    simplifyIndexes: v.array(v.number()),
  },
  returns: v.object({
    completed: v.number(),
    moved: v.number(),
    simplified: v.number(),
    xpAwarded: v.number(),
    coinsAwarded: v.number(),
    coinCapped: v.boolean(),
    totalXp: v.number(),
    coinBalance: v.number(),
    currentStreak: v.number(),
    level: v.number(),
  }),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
    const checkIn = await requireOwnedNightReflection(ctx, userId, args.checkInId);
    const stored = parseStoredReflection(checkIn);
    if (stored.finalized) throw new ConvexError({ code: 'REFLECTION_ALREADY_FINALIZED' });
    const completedIndexes = validateIndexes(
      args.completedIndexes,
      stored.suggestion.completedMissions.length,
    );
    const moveIndexes = validateIndexes(args.moveIndexes, stored.suggestion.missionsToMove.length);
    const simplifyIndexes = validateIndexes(
      args.simplifyIndexes,
      stored.suggestion.missionsToSimplify.length,
    );

    let missionXp = 0;
    let missionCoins = 0;
    let coinCapped = false;
    for (const index of completedIndexes) {
      const item = stored.suggestion.completedMissions[index]!;
      const completion = await completeMissionForUser(
        ctx,
        userId,
        item.missionId as Id<'missions'>,
      );
      missionXp += completion.xpAwarded;
      missionCoins += completion.coinsAwarded;
      coinCapped ||= completion.coinCapped;
    }

    const profile = await ctx.db
      .query('profiles')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique();
    const timezone = profile?.timezone ?? 'UTC';
    const tomorrow = getNextLocalDayStart(checkIn.date, timezone);
    for (const index of moveIndexes) {
      const item = stored.suggestion.missionsToMove[index]!;
      const mission = await ctx.db.get(item.missionId as Id<'missions'>);
      if (!mission || mission.userId !== userId || mission.status !== 'active_today') {
        throw new ConvexError({ code: 'MISSION_NOT_ADJUSTABLE' });
      }
      await ctx.db.patch(mission._id, {
        date: tomorrow,
        scheduledAt:
          mission.scheduledAt === undefined
            ? undefined
            : getLocalTimestampForDay(tomorrow, mission.scheduledAt, timezone),
        status: 'postponed',
        updatedAt: Date.now(),
      });
    }
    for (const index of simplifyIndexes) {
      const item = stored.suggestion.missionsToSimplify[index]!;
      const mission = await ctx.db.get(item.missionId as Id<'missions'>);
      if (!mission || mission.userId !== userId || mission.status !== 'active_today') {
        throw new ConvexError({ code: 'MISSION_NOT_ADJUSTABLE' });
      }
      await ctx.db.patch(mission._id, {
        estimatedMinutes: item.estimatedMinutes,
        updatedAt: Date.now(),
      });
    }

    const now = Date.now();
    const reflectionXp = await awardXpForUser(ctx, {
      userId,
      sourceType: 'reflection',
      sourceId: checkIn._id,
      amount: 10,
      description: 'Reflexión nocturna completada',
      now,
    });
    let reflectionCoins = 0;
    try {
      await awardCoinsForUser(ctx, {
        userId,
        requestId: `night-reflection:${checkIn._id}`,
        amount: 2,
        sourceType: 'reflection',
        sourceId: checkIn._id,
        description: 'Reflexión nocturna completada',
      });
      reflectionCoins = 2;
    } catch (error) {
      const code =
        error instanceof ConvexError ? (error.data as { code?: string })?.code : undefined;
      if (code === 'WEEKLY_COIN_LIMIT_REACHED') coinCapped = true;
      else throw error;
    }
    const streak = await updateStreakForUser(ctx, { userId, now });
    const newlyUnlocked = await checkUnlocksForUser(ctx, userId, now);
    await queueRewardUnlockedPush(ctx, userId, newlyUnlocked, now);
    const progress = await getUserProgressSummary(ctx, userId);

    await ctx.db.patch(checkIn._id, {
      aiSummary: JSON.stringify({
        ...stored,
        finalized: true,
        accepted: {
          completed: completedIndexes,
          move: moveIndexes,
          simplify: simplifyIndexes,
        },
      }),
    });
    return {
      completed: completedIndexes.length,
      moved: moveIndexes.length,
      simplified: simplifyIndexes.length,
      xpAwarded: missionXp + 10,
      coinsAwarded: missionCoins + reflectionCoins,
      coinCapped,
      totalXp: reflectionXp.totalXp,
      coinBalance: progress.coinBalance,
      currentStreak: streak.currentStreak,
      level: progress.level,
    };
  },
});
