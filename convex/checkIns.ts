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
import { AIService, type AIJsonValue } from './services/aiService';
import { awardXpForUser, calculateMissionRewards } from './services/gamificationService';
import {
  recalculateGoalProgressForUser,
  recalculateMilestoneProgressForUser,
} from './services/goalProgressService';

const adjustmentActionValidator = v.union(
  v.literal('keep'),
  v.literal('reduce'),
  v.literal('reorder'),
  v.literal('move'),
  v.literal('add'),
);

const morningAdjustmentValidator = v.object({
  action: adjustmentActionValidator,
  missionId: v.string(),
  title: v.string(),
  reason: v.string(),
  description: v.string(),
  estimatedMinutes: v.number(),
  order: v.number(),
});

const morningSuggestionValidator = v.object({
  message: v.string(),
  summary: v.string(),
  adjustments: v.array(morningAdjustmentValidator),
});

type MorningAdjustment = {
  action: 'keep' | 'reduce' | 'reorder' | 'move' | 'add';
  missionId: string;
  title: string;
  reason: string;
  description: string;
  estimatedMinutes: number;
  order: number;
};

type MorningSuggestion = {
  message: string;
  summary: string;
  adjustments: MorningAdjustment[];
};

type MorningInput = {
  mood: number;
  energy: number;
  availableMinutes: number;
  priority: string;
  obstacle: string;
  requestId: string;
  mockFailureCode?: string;
};

type MorningResult =
  | { ok: true; checkInId: Id<'checkIns'>; suggestion: MorningSuggestion }
  | { ok: false; error: { code: string; message: string; retryable: boolean } };

type MorningContext = {
  userName: string;
  petName: string;
  timezone: string;
  intensityLevel: Doc<'profiles'>['intensityLevel'];
  missions: {
    _id: Id<'missions'>;
    title: string;
    description: string;
    estimatedMinutes: number;
    difficulty: Doc<'missions'>['difficulty'];
    importance: Doc<'missions'>['importance'];
  }[];
};

const morningResponseSchema = {
  type: 'object' as const,
  properties: {
    message: { type: 'string' as const },
    summary: { type: 'string' as const },
    adjustments: {
      type: 'array' as const,
      minItems: 0,
      maxItems: 5,
      items: {
        type: 'object' as const,
        properties: {
          action: {
            type: 'string' as const,
            enum: ['keep', 'reduce', 'reorder', 'move', 'add'],
          },
          missionId: { type: 'string' as const },
          title: { type: 'string' as const },
          reason: { type: 'string' as const },
          description: { type: 'string' as const },
          estimatedMinutes: { type: 'number' as const },
          order: { type: 'number' as const },
        },
        required: [
          'action',
          'missionId',
          'title',
          'reason',
          'description',
          'estimatedMinutes',
          'order',
        ],
      },
    },
  },
  required: ['message', 'summary', 'adjustments'],
};

function normalizeText(value: string, maxLength: number, code: string) {
  const normalized = value.trim().replace(/\s+/g, ' ');
  if (normalized.length < 1 || normalized.length > maxLength) {
    throw new ConvexError({ code });
  }
  return normalized;
}

function validateMorningInput(input: MorningInput) {
  if (!Number.isInteger(input.mood) || input.mood < 1 || input.mood > 5) {
    throw new ConvexError({ code: 'INVALID_MOOD' });
  }
  if (!Number.isInteger(input.energy) || input.energy < 1 || input.energy > 5) {
    throw new ConvexError({ code: 'INVALID_ENERGY' });
  }
  if (
    !Number.isInteger(input.availableMinutes) ||
    input.availableMinutes < 5 ||
    input.availableMinutes > 480
  ) {
    throw new ConvexError({ code: 'INVALID_AVAILABLE_MINUTES' });
  }
  return {
    ...input,
    priority: normalizeText(input.priority, 160, 'INVALID_PRIORITY'),
    obstacle: input.obstacle.trim().replace(/\s+/g, ' ').slice(0, 240),
  };
}

function buildMorningMock(input: ReturnType<typeof validateMorningInput>, context: MorningContext) {
  const adjustments: MorningAdjustment[] = [];
  const [first, second] = context.missions;
  const totalMinutes = context.missions.reduce(
    (total, mission) => total + mission.estimatedMinutes,
    0,
  );
  const priorityNormalized = input.priority.toLocaleLowerCase('es');

  if (first && (input.energy <= 2 || input.availableMinutes < first.estimatedMinutes)) {
    adjustments.push({
      action: 'reduce',
      missionId: first._id,
      title: `Versión corta: ${first.title}`,
      reason: `Tu energía ${input.energy}/5 pide un inicio más liviano.`,
      description: `Haz únicamente el primer paso de “${first.title}”.`,
      estimatedMinutes: Math.max(5, Math.min(10, input.availableMinutes)),
      order: 1,
    });
  }
  if (second && totalMinutes > input.availableMinutes) {
    adjustments.push({
      action: 'move',
      missionId: second._id,
      title: `Mover: ${second.title}`,
      reason: `Tus ${input.availableMinutes} minutos disponibles no cubren todo el plan.`,
      description: second.description,
      estimatedMinutes: second.estimatedMinutes,
      order: 3,
    });
  }
  if (first && !priorityNormalized.includes('mantener')) {
    adjustments.push({
      action: 'reorder',
      missionId: first._id,
      title: `Primero: ${first.title}`,
      reason: `Conecta directamente con tu prioridad: ${input.priority}.`,
      description: first.description,
      estimatedMinutes: first.estimatedMinutes,
      order: 1,
    });
  }
  if (input.obstacle) {
    adjustments.push({
      action: 'add',
      missionId: '',
      title: 'Preparar el primer minuto',
      reason: `Reduce la fricción de este obstáculo: ${input.obstacle}.`,
      description: 'Deja listo el espacio o material necesario antes de comenzar.',
      estimatedMinutes: 5,
      order: 1,
    });
  }

  if (adjustments.length === 0) {
    return {
      message: `Tu día ya se ve posible, ${context.userName}. ${context.petName} mantendría las misiones como están.`,
      summary: `Ánimo ${input.mood}/5, energía ${input.energy}/5 y ${input.availableMinutes} minutos disponibles; no hacen falta cambios.`,
      adjustments: [],
    } satisfies MorningSuggestion;
  }
  return {
    message: `Organicé ${adjustments.length} ajuste${adjustments.length === 1 ? '' : 's'} para cuidar tu energía y tu prioridad de hoy. Tú decides cuáles aplicar.`,
    summary: `Ánimo ${input.mood}/5, energía ${input.energy}/5, ${input.availableMinutes} minutos y prioridad “${input.priority}”.`,
    adjustments: adjustments.slice(0, 5),
  } satisfies MorningSuggestion;
}

function parseMorningSuggestion(data: AIJsonValue, context: MorningContext): MorningSuggestion {
  if (!data || Array.isArray(data) || typeof data !== 'object') {
    throw new ConvexError({ code: 'MORNING_RESPONSE_INVALID' });
  }
  const message = normalizeText(String(data.message ?? ''), 500, 'MORNING_RESPONSE_INVALID');
  const summary = normalizeText(String(data.summary ?? ''), 500, 'MORNING_RESPONSE_INVALID');
  if (!Array.isArray(data.adjustments) || data.adjustments.length > 5) {
    throw new ConvexError({ code: 'MORNING_RESPONSE_INVALID' });
  }
  const ownedMissionIds = new Set(context.missions.map((mission) => mission._id as string));
  const actions = new Set<MorningAdjustment['action']>([
    'keep',
    'reduce',
    'reorder',
    'move',
    'add',
  ]);
  const adjustments = data.adjustments.map((value) => {
    if (!value || Array.isArray(value) || typeof value !== 'object') {
      throw new ConvexError({ code: 'MORNING_RESPONSE_INVALID' });
    }
    const action = String(value.action) as MorningAdjustment['action'];
    const missionId = String(value.missionId ?? '');
    const estimatedMinutes = Number(value.estimatedMinutes);
    const order = Number(value.order);
    if (
      !actions.has(action) ||
      (action !== 'add' && !ownedMissionIds.has(missionId)) ||
      !Number.isInteger(estimatedMinutes) ||
      estimatedMinutes < 0 ||
      estimatedMinutes > 180 ||
      !Number.isInteger(order) ||
      order < 0 ||
      order > 3
    ) {
      throw new ConvexError({ code: 'MORNING_RESPONSE_INVALID' });
    }
    return {
      action,
      missionId,
      title: normalizeText(String(value.title ?? ''), 120, 'MORNING_RESPONSE_INVALID'),
      reason: normalizeText(String(value.reason ?? ''), 300, 'MORNING_RESPONSE_INVALID'),
      description: normalizeText(String(value.description ?? ''), 300, 'MORNING_RESPONSE_INVALID'),
      estimatedMinutes,
      order,
    };
  });
  return { message, summary, adjustments };
}

export const getMorningContext = internalQuery({
  args: { userId: v.id('users') },
  returns: v.object({
    userName: v.string(),
    petName: v.string(),
    timezone: v.string(),
    intensityLevel: v.union(v.literal('soft'), v.literal('balanced'), v.literal('intense')),
    missions: v.array(
      v.object({
        _id: v.id('missions'),
        title: v.string(),
        description: v.string(),
        estimatedMinutes: v.number(),
        difficulty: v.union(v.literal('easy'), v.literal('medium'), v.literal('hard')),
        importance: v.union(v.literal('low'), v.literal('medium'), v.literal('high')),
      }),
    ),
  }),
  handler: async (ctx, args): Promise<MorningContext> => {
    const [user, pet, profile, missions] = await Promise.all([
      ctx.db.get(args.userId),
      ctx.db
        .query('petStates')
        .withIndex('by_userId', (builder) => builder.eq('userId', args.userId))
        .unique(),
      ctx.db
        .query('profiles')
        .withIndex('by_userId', (builder) => builder.eq('userId', args.userId))
        .unique(),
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
      intensityLevel: profile.intensityLevel,
      missions: missions
        .filter((mission) => mission.status === 'active_today')
        .slice(0, 3)
        .map((mission) => ({
          _id: mission._id,
          title: mission.title,
          description: mission.description,
          estimatedMinutes: mission.estimatedMinutes,
          difficulty: mission.difficulty,
          importance: mission.importance,
        })),
    };
  },
});

export const saveMorningCheckIn = internalMutation({
  args: {
    userId: v.id('users'),
    date: v.number(),
    mood: v.number(),
    energy: v.number(),
    availableMinutes: v.number(),
    priority: v.string(),
    obstacle: v.string(),
    suggestion: morningSuggestionValidator,
  },
  returns: v.id('checkIns'),
  handler: async (ctx, args) => {
    return ctx.db.insert('checkIns', {
      userId: args.userId,
      type: 'morning',
      date: args.date,
      mood: args.mood,
      energy: args.energy,
      availableMinutes: args.availableMinutes,
      priorityText: args.priority,
      rawText: args.obstacle || undefined,
      aiSummary: JSON.stringify({ suggestion: args.suggestion, finalized: false }),
      createdAt: Date.now(),
    });
  },
});

async function runMorningCheckIn(
  ctx: ActionCtx,
  userId: Id<'users'>,
  rawInput: MorningInput,
): Promise<MorningResult> {
  const input = validateMorningInput(rawInput);
  const context: MorningContext = await ctx.runQuery(internal.checkIns.getMorningContext, {
    userId,
  });
  const missionContext = context.missions.map((mission) => ({
    id: mission._id,
    title: mission.title,
    description: mission.description,
    estimatedMinutes: mission.estimatedMinutes,
    difficulty: mission.difficulty,
    importance: mission.importance,
  }));
  const result = await AIService.call(ctx, {
    userId,
    actionType: 'morning_checkin',
    requestId: input.requestId,
    systemPrompt:
      'Eres Evo, un companion de crecimiento que ajusta el día sin imponer cambios. Analiza ánimo, energía, tiempo, prioridad y obstáculo. Sugiere como máximo cinco ajustes concretos. Nunca marques misiones como completadas y deja claro que el usuario confirma cada cambio. Responde en español y solo con JSON válido.',
    prompt: [
      `Usuario: ${context.userName}`,
      `EvoPet: ${context.petName}`,
      `Zona horaria: ${context.timezone}`,
      `Intensidad preferida: ${context.intensityLevel}`,
      `Ánimo (1-5): ${input.mood}`,
      `Energía (1-5): ${input.energy}`,
      `Minutos disponibles hoy: ${input.availableMinutes}`,
      `Prioridad declarada: ${input.priority}`,
      `Obstáculo declarado: ${input.obstacle || 'Ninguno'}`,
      `Misiones activas: ${JSON.stringify(missionContext)}`,
      'Para cada ajuste usa action keep, reduce, reorder, move o add. Usa IDs existentes salvo para add, que lleva missionId vacío.',
    ].join('\n'),
    responseSchema: morningResponseSchema,
    mockResponse: buildMorningMock(input, context),
    mockFailureCode: input.mockFailureCode,
  });
  if (!result.ok) return { ok: false, error: result.error };

  let suggestion: MorningSuggestion;
  try {
    suggestion = parseMorningSuggestion(result.data, context);
  } catch {
    return {
      ok: false,
      error: {
        code: 'MORNING_RESPONSE_INVALID',
        message: 'Evo no pudo organizar los ajustes. Inténtalo de nuevo.',
        retryable: true,
      },
    };
  }
  const checkInId = await ctx.runMutation(internal.checkIns.saveMorningCheckIn, {
    userId,
    date: getUsagePeriodStart(Date.now(), 'day', context.timezone),
    mood: input.mood,
    energy: input.energy,
    availableMinutes: input.availableMinutes,
    priority: input.priority,
    obstacle: input.obstacle,
    suggestion,
  });
  return { ok: true, checkInId, suggestion };
}

export const morningCheckIn = action({
  args: {
    mood: v.number(),
    energy: v.number(),
    availableMinutes: v.number(),
    priority: v.string(),
    obstacle: v.string(),
    requestId: v.string(),
  },
  handler: async (ctx, args): Promise<MorningResult> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
    return runMorningCheckIn(ctx, userId, args);
  },
});

export const morningCheckInInternal = internalAction({
  args: {
    userId: v.id('users'),
    mood: v.number(),
    energy: v.number(),
    availableMinutes: v.number(),
    priority: v.string(),
    obstacle: v.string(),
    requestId: v.string(),
    mockFailureCode: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<MorningResult> => {
    return runMorningCheckIn(ctx, args.userId, args);
  },
});

type StoredMorningSummary = {
  suggestion: MorningSuggestion;
  finalized: boolean;
  acceptedAdjustmentIndexes?: number[];
};

function parseStoredMorningSummary(checkIn: Doc<'checkIns'>): StoredMorningSummary {
  if (!checkIn.aiSummary) throw new ConvexError({ code: 'CHECKIN_SUGGESTIONS_NOT_FOUND' });
  try {
    return JSON.parse(checkIn.aiSummary) as StoredMorningSummary;
  } catch {
    throw new ConvexError({ code: 'CHECKIN_SUGGESTIONS_INVALID' });
  }
}

async function requireOwnedMorningCheckIn(
  ctx: MutationCtx,
  userId: Id<'users'>,
  checkInId: Id<'checkIns'>,
) {
  const checkIn = await ctx.db.get(checkInId);
  if (!checkIn || checkIn.userId !== userId || checkIn.type !== 'morning') {
    throw new ConvexError({ code: 'CHECKIN_NOT_FOUND' });
  }
  return checkIn;
}

export const applyMissionAdjustments = mutation({
  args: {
    checkInId: v.id('checkIns'),
    acceptedAdjustmentIndexes: v.array(v.number()),
  },
  returns: v.object({
    applied: v.number(),
    xpAwarded: v.number(),
    totalXp: v.number(),
    level: v.number(),
  }),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
    const checkIn = await requireOwnedMorningCheckIn(ctx, userId, args.checkInId);
    const stored = parseStoredMorningSummary(checkIn);
    if (stored.finalized) throw new ConvexError({ code: 'CHECKIN_ALREADY_FINALIZED' });

    const accepted = [...new Set(args.acceptedAdjustmentIndexes)];
    if (
      accepted.length !== args.acceptedAdjustmentIndexes.length ||
      accepted.some(
        (index) =>
          !Number.isInteger(index) || index < 0 || index >= stored.suggestion.adjustments.length,
      )
    ) {
      throw new ConvexError({ code: 'INVALID_ADJUSTMENT_SELECTION' });
    }

    const profile = await ctx.db
      .query('profiles')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique();
    const timezone = profile?.timezone ?? 'UTC';
    const tomorrow = getNextLocalDayStart(checkIn.date, timezone);
    const affectedGoalIds = new Set<Id<'goals'>>();
    const affectedMilestoneIds = new Set<Id<'milestones'>>();

    for (const index of accepted) {
      const adjustment = stored.suggestion.adjustments[index]!;
      if (adjustment.action === 'add') {
        const rewards = calculateMissionRewards('easy', 'low');
        await ctx.db.insert('missions', {
          userId,
          title: adjustment.title,
          description: adjustment.description,
          date: checkIn.date,
          estimatedMinutes: Math.max(5, adjustment.estimatedMinutes),
          difficulty: 'easy',
          importance: 'low',
          xpReward: rewards.xpReward,
          coinReward: rewards.coinReward,
          status: 'active_today',
          source: 'ai_adjustment',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
        continue;
      }
      if (adjustment.action === 'keep') continue;
      const mission = await ctx.db.get(adjustment.missionId as Id<'missions'>);
      if (!mission || mission.userId !== userId || mission.status !== 'active_today') {
        throw new ConvexError({ code: 'MISSION_NOT_ADJUSTABLE' });
      }
      if (mission.goalId) affectedGoalIds.add(mission.goalId);
      if (mission.milestoneId) affectedMilestoneIds.add(mission.milestoneId);
      if (adjustment.action === 'reduce') {
        await ctx.db.patch(mission._id, {
          estimatedMinutes: Math.max(5, adjustment.estimatedMinutes),
          updatedAt: Date.now(),
        });
      } else if (adjustment.action === 'reorder') {
        await ctx.db.patch(mission._id, {
          importance: adjustment.order <= 1 ? 'high' : adjustment.order === 2 ? 'medium' : 'low',
          updatedAt: Date.now(),
        });
      } else if (adjustment.action === 'move') {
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
    }

    await Promise.all([
      ...[...affectedGoalIds].map((goalId) => recalculateGoalProgressForUser(ctx, goalId)),
      ...[...affectedMilestoneIds].map((milestoneId) =>
        recalculateMilestoneProgressForUser(ctx, milestoneId),
      ),
    ]);
    const xp = await awardXpForUser(ctx, {
      userId,
      sourceType: 'checkin',
      sourceId: checkIn._id,
      amount: 5,
      description: 'Check-in de mañana completado',
    });
    await ctx.db.patch(checkIn._id, {
      aiSummary: JSON.stringify({
        ...stored,
        finalized: true,
        acceptedAdjustmentIndexes: accepted,
      }),
    });
    return {
      applied: accepted.length,
      xpAwarded: 5,
      totalXp: xp.totalXp,
      level: xp.level,
    };
  },
});
