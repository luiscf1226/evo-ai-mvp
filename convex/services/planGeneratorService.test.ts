import type { Id } from '../_generated/dataModel';
import type { AIJsonValue } from './aiService';
import { AIService } from './aiService';
import {
  generatePlanPreview,
  normalizePlanResponse,
  type PlanPreviewResult,
} from './planGeneratorService';

const userId = 'user-1' as Id<'users'>;
const goalId = 'goal-1' as Id<'goals'>;

function validPlan() {
  return {
    goal: { title: '  Leer   cada día ', description: ' Crear un hábito sostenible ' },
    monthlyMilestone: { title: 'Terminar un libro', description: 'Leer todos los días' },
    weeklyMilestone: { title: 'Leer tres capítulos', description: 'Empezar con poco' },
    missions: [
      {
        title: 'Primera misión',
        description: 'Leer con calma',
        estimatedMinutes: 2.4,
        difficulty: 'FÁCIL',
        importance: 'CRÍTICA',
        xpReward: 9,
        coinReward: 0,
      },
      {
        title: 'Segunda misión',
        description: 'Tomar algunas notas',
        estimatedMinutes: 20.6,
        difficulty: 'unexpected',
        importance: 'optional',
        xpReward: 25.4,
        coinReward: 4.6,
      },
      {
        title: 'Tercera misión',
        description: 'Compartir lo aprendido',
        estimatedMinutes: 100,
        difficulty: 'hard',
        importance: 'high',
        xpReward: 99,
        coinReward: 99,
      },
    ],
  };
}

const context = {
  userName: 'Ada',
  timezone: 'America/Tegucigalpa',
  intensityLevel: 'balanced' as const,
  availableDays: ['monday'],
  availableTimeWindows: [{ day: 'monday', startTime: '08:00', endTime: '08:20' }],
  selectedAreas: [{ type: 'learning', title: 'Aprendizaje', description: 'Crecer' }],
  draftGoalId: goalId,
  goalText: 'Leer más libros.',
};

const storedPreview = {
  ...normalizePlanResponse(validPlan()),
  previewId: 'preview-1' as Id<'planPreviews'>,
  draftGoalId: goalId,
  requestId: 'request-1',
  generationNumber: 1,
  generationType: 'initial' as const,
  status: 'ready' as const,
  createdAt: 1,
  updatedAt: 1,
} satisfies PlanPreviewResult;

describe('normalizePlanResponse', () => {
  it('normalizes text, translated labels, rounded numbers, and reward boundaries', () => {
    const plan = normalizePlanResponse(validPlan());

    expect(plan.goal.title).toBe('Leer cada día');
    expect(plan.missions).toEqual([
      expect.objectContaining({
        estimatedMinutes: 5,
        difficulty: 'easy',
        importance: 'high',
        xpReward: 10,
        coinReward: 1,
      }),
      expect.objectContaining({
        estimatedMinutes: 21,
        difficulty: 'medium',
        importance: 'low',
        xpReward: 25,
        coinReward: 5,
      }),
      expect.objectContaining({
        estimatedMinutes: 60,
        difficulty: 'hard',
        importance: 'high',
        xpReward: 40,
        coinReward: 8,
      }),
    ]);
  });

  it.each([
    [null, 'plan must be an object'],
    [{}, 'goal must be an object'],
    [{ ...validPlan(), missions: [] }, 'missions must contain exactly three items'],
    [
      { ...validPlan(), goal: { title: 'x', description: 'Valid description' } },
      'goal.title is too short',
    ],
    [
      {
        ...validPlan(),
        missions: [
          ...(validPlan() as { missions: AIJsonValue[] }).missions.slice(0, 2),
          {
            title: 'Third mission',
            description: 'Valid description',
            estimatedMinutes: 'ten',
            difficulty: 'easy',
            importance: 'high',
            xpReward: 10,
            coinReward: 2,
          },
        ],
      },
      'missions.2.estimatedMinutes must be a number',
    ],
  ] as [AIJsonValue, string][])('rejects malformed plan payloads', (payload, message) => {
    expect(() => normalizePlanResponse(payload)).toThrow(message);
  });
});

describe('generatePlanPreview', () => {
  afterEach(() => jest.restoreAllMocks());

  it('reuses an idempotent request without loading context or calling AI', async () => {
    const runQuery = jest.fn(async () => storedPreview);
    const aiSpy = jest.spyOn(AIService, 'call');

    await expect(
      generatePlanPreview({ runQuery } as never, {
        userId,
        requestId: 'request-1',
        regenerate: false,
      }),
    ).resolves.toEqual({ ok: true, preview: storedPreview, reused: true });
    expect(runQuery).toHaveBeenCalledTimes(1);
    expect(aiSpy).not.toHaveBeenCalled();
  });

  it('reports an incomplete onboarding draft when context lookup fails', async () => {
    const runQuery = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('missing'));

    await expect(
      generatePlanPreview({ runQuery } as never, {
        userId,
        requestId: 'request-2',
        regenerate: false,
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: 'ONBOARDING_DRAFT_INCOMPLETE', retryable: false },
    });
  });

  it('requires an initial preview before regeneration', async () => {
    const runQuery = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(context)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);

    await expect(
      generatePlanPreview({ runQuery } as never, {
        userId,
        requestId: 'request-3',
        regenerate: true,
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: 'PLAN_PREVIEW_REQUIRED_FOR_REGENERATION' },
    });
  });

  it('generates, normalizes, and stores a new preview', async () => {
    const runQuery = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(context)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    const runMutation = jest.fn(async () => storedPreview);
    jest.spyOn(AIService, 'call').mockResolvedValue({
      ok: true,
      data: validPlan(),
      provider: 'mock',
      model: 'evo-mock-v1',
      usageId: 'usage-1' as Id<'aiUsage'>,
      usage: { inputTokens: 10, outputTokens: 20, costEstimate: 0, creditCost: 8 },
    });

    const result = await generatePlanPreview({ runQuery, runMutation } as never, {
      userId,
      requestId: 'request-4',
      regenerate: false,
    });

    expect(result).toMatchObject({
      ok: true,
      reused: false,
      preview: storedPreview,
      provider: 'mock',
    });
    expect(runMutation).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        generationType: 'initial',
        plan: expect.objectContaining({
          goal: { title: 'Leer cada día', description: 'Crear un hábito sostenible' },
        }),
      }),
    );
  });

  it('turns invalid AI output and persistence failures into controlled results', async () => {
    const queries = () =>
      jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(context)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
    const aiSpy = jest.spyOn(AIService, 'call').mockResolvedValue({
      ok: true,
      data: { invalid: true },
      provider: 'mock',
      model: 'evo-mock-v1',
      usageId: 'usage-1' as Id<'aiUsage'>,
      usage: { inputTokens: 1, outputTokens: 1, costEstimate: 0, creditCost: 8 },
    });

    await expect(
      generatePlanPreview({ runQuery: queries() } as never, {
        userId,
        requestId: 'bad-output',
        regenerate: false,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: 'PLAN_RESPONSE_INVALID' } });

    aiSpy.mockResolvedValueOnce({
      ok: true,
      data: validPlan(),
      provider: 'mock',
      model: 'evo-mock-v1',
      usageId: 'usage-2' as Id<'aiUsage'>,
      usage: { inputTokens: 1, outputTokens: 1, costEstimate: 0, creditCost: 8 },
    });
    await expect(
      generatePlanPreview(
        { runQuery: queries(), runMutation: jest.fn().mockRejectedValue(new Error('db')) } as never,
        { userId, requestId: 'save-failure', regenerate: false },
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: 'PLAN_PREVIEW_SAVE_FAILED' } });
  });
});
