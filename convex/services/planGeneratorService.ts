import { internal } from '../_generated/api';
import type { Id } from '../_generated/dataModel';
import type { ActionCtx } from '../_generated/server';
import { AIService, type AIJsonSchema, type AIJsonValue } from './aiService';

type Difficulty = 'easy' | 'medium' | 'hard';
type Importance = 'low' | 'medium' | 'high';

export type PlanPayload = {
  goal: { title: string; description: string };
  monthlyMilestone: { title: string; description: string };
  weeklyMilestone: { title: string; description: string };
  missions: {
    title: string;
    description: string;
    estimatedMinutes: number;
    difficulty: Difficulty;
    importance: Importance;
    xpReward: number;
    coinReward: number;
  }[];
};

export type PlanPreviewResult = PlanPayload & {
  previewId: Id<'planPreviews'>;
  draftGoalId: Id<'goals'>;
  requestId: string;
  generationNumber: number;
  generationType: 'initial' | 'regeneration';
  status: 'ready' | 'activated' | 'superseded';
  createdAt: number;
  updatedAt: number;
};

export type PlanGenerationResult =
  | {
      ok: true;
      preview: PlanPreviewResult;
      reused: boolean;
      provider?: 'mock' | 'anthropic' | 'http_json';
      model?: string;
      usage?: {
        inputTokens: number;
        outputTokens: number;
        costEstimate: number;
        creditCost: number;
      };
    }
  | {
      ok: false;
      error: { code: string; message: string; retryable: boolean };
      provider?: 'mock' | 'anthropic' | 'http_json';
      model?: string;
    };

type GenerationContext = {
  userName: string;
  timezone: string;
  intensityLevel: 'soft' | 'balanced' | 'intense';
  availableDays: string[];
  availableTimeWindows: { day: string; startTime: string; endTime: string }[];
  selectedAreas: { type: string; title: string; description: string }[];
  draftGoalId: Id<'goals'>;
  goalText: string;
};

type GeneratePlanInput = {
  userId: Id<'users'>;
  requestId: string;
  regenerate: boolean;
};

const planResponseSchema: AIJsonSchema = {
  type: 'object',
  required: ['goal', 'monthlyMilestone', 'weeklyMilestone', 'missions'],
  properties: {
    goal: {
      type: 'object',
      required: ['title', 'description'],
      properties: { title: { type: 'string' }, description: { type: 'string' } },
    },
    monthlyMilestone: {
      type: 'object',
      required: ['title', 'description'],
      properties: { title: { type: 'string' }, description: { type: 'string' } },
    },
    weeklyMilestone: {
      type: 'object',
      required: ['title', 'description'],
      properties: { title: { type: 'string' }, description: { type: 'string' } },
    },
    missions: {
      type: 'array',
      minItems: 3,
      maxItems: 3,
      items: {
        type: 'object',
        required: [
          'title',
          'description',
          'estimatedMinutes',
          'difficulty',
          'importance',
          'xpReward',
          'coinReward',
        ],
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          estimatedMinutes: { type: 'number' },
          difficulty: { type: 'string' },
          importance: { type: 'string' },
          xpReward: { type: 'number' },
          coinReward: { type: 'number' },
        },
      },
    },
  },
};

class PlanResponseError extends Error {
  readonly code = 'PLAN_RESPONSE_INVALID';
}

function asRecord(value: AIJsonValue, label: string): Record<string, AIJsonValue> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new PlanResponseError(`${label} must be an object`);
  }
  return value;
}

function textValue(value: AIJsonValue | undefined, label: string, maxLength: number) {
  if (typeof value !== 'string') throw new PlanResponseError(`${label} must be text`);
  const normalized = value.trim().replace(/\s+/g, ' ');
  if (normalized.length < 3) throw new PlanResponseError(`${label} is too short`);
  return normalized.slice(0, maxLength);
}

function numberValue(value: AIJsonValue | undefined, label: string) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new PlanResponseError(`${label} must be a number`);
  }
  return value;
}

function normalizedWord(value: AIJsonValue | undefined) {
  if (typeof value !== 'string') return '';
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizeDifficulty(value: AIJsonValue | undefined): Difficulty {
  const word = normalizedWord(value);
  if (['easy', 'facil', 'simple', 'low'].includes(word)) return 'easy';
  if (['hard', 'dificil', 'challenging', 'high'].includes(word)) return 'hard';
  return 'medium';
}

function normalizeImportance(value: AIJsonValue | undefined): Importance {
  const word = normalizedWord(value);
  if (['low', 'baja', 'optional'].includes(word)) return 'low';
  if (['high', 'alta', 'critical', 'critica'].includes(word)) return 'high';
  return 'medium';
}

function clampInteger(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function normalizePlanResponse(value: AIJsonValue): PlanPayload {
  const root = asRecord(value, 'plan');
  const goal = asRecord(root.goal!, 'goal');
  const monthly = asRecord(root.monthlyMilestone!, 'monthlyMilestone');
  const weekly = asRecord(root.weeklyMilestone!, 'weeklyMilestone');
  if (!Array.isArray(root.missions) || root.missions.length !== 3) {
    throw new PlanResponseError('missions must contain exactly three items');
  }

  return {
    goal: {
      title: textValue(goal.title, 'goal.title', 100),
      description: textValue(goal.description, 'goal.description', 400),
    },
    monthlyMilestone: {
      title: textValue(monthly.title, 'monthlyMilestone.title', 100),
      description: textValue(monthly.description, 'monthlyMilestone.description', 300),
    },
    weeklyMilestone: {
      title: textValue(weekly.title, 'weeklyMilestone.title', 100),
      description: textValue(weekly.description, 'weeklyMilestone.description', 300),
    },
    missions: root.missions.map((mission, index) => {
      const item = asRecord(mission, `missions.${index}`);
      return {
        title: textValue(item.title, `missions.${index}.title`, 90),
        description: textValue(item.description, `missions.${index}.description`, 240),
        estimatedMinutes: clampInteger(
          numberValue(item.estimatedMinutes, `missions.${index}.estimatedMinutes`),
          5,
          60,
        ),
        difficulty: normalizeDifficulty(item.difficulty),
        importance: normalizeImportance(item.importance),
        xpReward: clampInteger(numberValue(item.xpReward, `missions.${index}.xpReward`), 10, 40),
        coinReward: clampInteger(
          numberValue(item.coinReward, `missions.${index}.coinReward`),
          1,
          8,
        ),
      };
    }),
  };
}

function suggestedMinutes(context: GenerationContext) {
  if (context.availableTimeWindows.length > 0) {
    const window = context.availableTimeWindows[0]!;
    const [startHour = 0, startMinute = 0] = window.startTime.split(':').map(Number);
    const [endHour = 0, endMinute = 0] = window.endTime.split(':').map(Number);
    const minutes = endHour * 60 + endMinute - (startHour * 60 + startMinute);
    if (minutes > 0) return clampInteger(minutes, 10, 45);
  }
  return context.intensityLevel === 'soft' ? 10 : context.intensityLevel === 'intense' ? 30 : 20;
}

function buildMockPlan(context: GenerationContext, regenerate: boolean): AIJsonValue {
  const area = context.selectedAreas[0]?.title ?? 'crecimiento personal';
  const minutes = suggestedMinutes(context);
  const goalCore = context.goalText.replace(/[.!?]+$/, '');
  const alternate = regenerate ? ' con un ritmo renovado' : '';

  return {
    goal: {
      title: `${goalCore.slice(0, 72)}${alternate}`,
      description: `Convertir tu intención en una práctica sostenible dentro de ${area.toLowerCase()}.`,
    },
    monthlyMilestone: {
      title: 'Construir constancia durante cuatro semanas',
      description: `Repetir acciones pequeñas y revisar qué funciona para ${goalCore.toLowerCase()}.`,
    },
    weeklyMilestone: {
      title: regenerate
        ? 'Probar tres pasos más ligeros esta semana'
        : 'Completar tres pasos esta semana',
      description: 'Empezar con acciones claras que puedas ajustar hablando con Orbit.',
    },
    missions: regenerate
      ? [
          {
            title: 'Define tu versión más pequeña del objetivo',
            description:
              'Escribe una acción tan sencilla que puedas comenzarla incluso en un día difícil.',
            estimatedMinutes: 10,
            difficulty: 'easy',
            importance: 'high',
            xpReward: 15,
            coinReward: 3,
          },
          {
            title: `Reserva ${Math.max(10, minutes - 5)} minutos para avanzar`,
            description: 'Protege un bloque corto y úsalo solo para dar el siguiente paso visible.',
            estimatedMinutes: Math.max(10, minutes - 5),
            difficulty: 'easy',
            importance: 'medium',
            xpReward: 20,
            coinReward: 4,
          },
          {
            title: 'Cuéntale a Orbit qué fue fácil',
            description: 'Haz un check-in breve para ajustar el ritmo de las próximas misiones.',
            estimatedMinutes: 5,
            difficulty: 'easy',
            importance: 'medium',
            xpReward: 10,
            coinReward: 2,
          },
        ]
      : [
          {
            title: 'Aclara tu primer paso visible',
            description: `Escribe qué significaría avanzar hoy hacia: ${goalCore}.`,
            estimatedMinutes: 10,
            difficulty: 'easy',
            importance: 'high',
            xpReward: 15,
            coinReward: 3,
          },
          {
            title: `Practica durante ${minutes} minutos`,
            description: `Dedica un bloque sin distracciones a una acción concreta de ${area.toLowerCase()}.`,
            estimatedMinutes: minutes,
            difficulty: context.intensityLevel === 'intense' ? 'medium' : 'easy',
            importance: 'high',
            xpReward: context.intensityLevel === 'intense' ? 30 : 20,
            coinReward: context.intensityLevel === 'intense' ? 6 : 4,
          },
          {
            title: 'Cierra el día con una señal de progreso',
            description:
              'Anota qué hiciste, cómo te sentiste y cuál será el siguiente paso pequeño.',
            estimatedMinutes: 5,
            difficulty: 'easy',
            importance: 'medium',
            xpReward: 10,
            coinReward: 2,
          },
        ],
  };
}

function buildPrompt(context: GenerationContext, regenerate: boolean) {
  return [
    'Genera un plan de crecimiento personal accionable en JSON estricto.',
    'Devuelve exactamente un objetivo, una meta mensual, una meta semanal y tres misiones iniciales.',
    'Las misiones deben ser pequeñas, distintas, posibles hoy y sentirse coordinadas por un companion.',
    'No incluyas diagnóstico médico, promesas ni texto fuera del JSON.',
    regenerate ? 'Crea una alternativa claramente distinta y más fácil de empezar.' : '',
    `Usuario: ${context.userName}`,
    `Zona horaria: ${context.timezone}`,
    `Intensidad: ${context.intensityLevel}`,
    `Días disponibles: ${context.availableDays.join(', ')}`,
    `Áreas: ${context.selectedAreas.map((area) => area.title).join(', ')}`,
    `Objetivo expresado por el usuario: ${context.goalText}`,
  ]
    .filter(Boolean)
    .join('\n');
}

function generationFailure(code: string, message: string, retryable: boolean) {
  return { ok: false as const, error: { code, message, retryable } };
}

export async function generatePlanPreview(
  ctx: ActionCtx,
  input: GeneratePlanInput,
): Promise<PlanGenerationResult> {
  const existing: PlanPreviewResult | null = await ctx.runQuery(
    internal.planPreviewStore.findByRequest,
    {
      userId: input.userId,
      requestId: input.requestId,
    },
  );
  if (existing) return { ok: true as const, preview: existing, reused: true };

  let context: GenerationContext;
  try {
    context = await ctx.runQuery(internal.planPreviewStore.getGenerationContext, {
      userId: input.userId,
    });
  } catch {
    return generationFailure(
      'ONBOARDING_DRAFT_INCOMPLETE',
      'Completa tu objetivo antes de generar el plan.',
      false,
    );
  }

  if (!input.regenerate) {
    const readyPreview: PlanPreviewResult | null = await ctx.runQuery(
      internal.planPreviewStore.getReadyForGoal,
      {
        userId: input.userId,
        draftGoalId: context.draftGoalId,
      },
    );
    if (readyPreview) {
      return { ok: true as const, preview: readyPreview, reused: true };
    }
  }
  const previewHistory: PlanPreviewResult | null = await ctx.runQuery(
    internal.planPreviewStore.getLatestForGoal,
    {
      userId: input.userId,
      draftGoalId: context.draftGoalId,
    },
  );
  if (!previewHistory && input.regenerate) {
    return generationFailure(
      'PLAN_PREVIEW_REQUIRED_FOR_REGENERATION',
      'Genera tu primer plan antes de pedir otra opción.',
      false,
    );
  }

  const shouldRegenerate = input.regenerate || Boolean(previewHistory);
  const generationType = shouldRegenerate ? ('regeneration' as const) : ('initial' as const);
  const aiResult = await AIService.call(ctx, {
    userId: input.userId,
    actionType: shouldRegenerate ? 'plan_regeneration' : 'plan_generation',
    requestId: input.requestId,
    goalId: context.draftGoalId,
    systemPrompt:
      'Eres Orbit, un companion claro, cercano y práctico. Diseñas planes pequeños, seguros y sostenibles.',
    prompt: buildPrompt(context, shouldRegenerate),
    responseSchema: planResponseSchema,
    mockResponse: buildMockPlan(context, shouldRegenerate),
  });
  if (!aiResult.ok) return aiResult;

  let plan: PlanPayload;
  try {
    plan = normalizePlanResponse(aiResult.data);
  } catch {
    return generationFailure(
      'PLAN_RESPONSE_INVALID',
      'Evo no pudo organizar el plan. Inténtalo de nuevo.',
      true,
    );
  }

  try {
    const preview: PlanPreviewResult = await ctx.runMutation(
      internal.planPreviewStore.savePreview,
      {
        userId: input.userId,
        draftGoalId: context.draftGoalId,
        requestId: input.requestId,
        generationType,
        plan,
      },
    );
    return {
      ok: true as const,
      preview,
      reused: false,
      provider: aiResult.provider,
      model: aiResult.model,
      usage: aiResult.usage,
    };
  } catch {
    return generationFailure(
      'PLAN_PREVIEW_SAVE_FAILED',
      'El plan fue generado, pero no pudimos guardarlo. Inténtalo de nuevo.',
      true,
    );
  }
}

export const PlanGeneratorService = {
  generatePreview: generatePlanPreview,
};
