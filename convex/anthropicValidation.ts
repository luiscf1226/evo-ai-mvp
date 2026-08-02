import { ConvexError, v } from 'convex/values';

import { internalAction, internalMutation, internalQuery } from './_generated/server';
import { deleteAccountForUser } from './services/accountDeletionService';

const FIXTURE_MARKER = 'anthropic-smoke';
const EXPECTED_CREDIT_TOTAL = 11;

const requestIdsValidator = v.object({
  coach: v.string(),
  morning: v.string(),
  night: v.string(),
  plan: v.string(),
});

function assertRunId(runId: string) {
  if (!/^[a-z0-9-]{8,64}$/.test(runId)) {
    throw new ConvexError({ code: 'INVALID_VALIDATION_RUN_ID' });
  }
}

/** Reports configuration presence without returning the provider credential. */
export const readiness = internalAction({
  args: {},
  returns: v.object({
    apiKeyConfigured: v.boolean(),
    model: v.string(),
    provider: v.string(),
    ready: v.boolean(),
  }),
  handler: async () => {
    const apiKeyConfigured = Boolean(process.env.EVO_AI_API_KEY?.trim());
    const provider = process.env.EVO_AI_PROVIDER?.trim().toLowerCase() || 'anthropic';
    return {
      apiKeyConfigured,
      model: process.env.EVO_AI_MODEL?.trim() || 'claude-haiku-4-5',
      provider,
      ready: apiKeyConfigured && provider === 'anthropic',
    };
  },
});

/** Creates synthetic records needed by all four user-facing AI flows. */
export const prepare = internalMutation({
  args: { runId: v.string() },
  returns: v.object({ conversationId: v.id('conversations'), userId: v.id('users') }),
  handler: async (ctx, args) => {
    assertRunId(args.runId);
    const now = Date.now();
    const userId = await ctx.db.insert('users', {
      name: 'Anthropic Smoke User',
      email: `${FIXTURE_MARKER}-${args.runId}@example.test`,
      authProvider: 'email',
      externalAuthId: `${FIXTURE_MARKER}:${args.runId}`,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert('profiles', {
      userId,
      country: 'HN',
      timezone: 'America/Tegucigalpa',
      language: 'es',
      availableDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      availableTimeWindows: [{ day: 'monday', startTime: '08:00', endTime: '09:00' }],
      intensityLevel: 'balanced',
      onboardingCompleted: false,
      updatedAt: now,
    });
    await ctx.db.insert('subscriptions', {
      userId,
      plan: 'max',
      status: 'active',
      provider: 'manual',
      updatedAt: now,
    });
    await ctx.db.insert('userProgress', {
      userId,
      totalXp: 0,
      level: 1,
      currentStreak: 0,
      longestStreak: 0,
      weeklyXp: 0,
      monthlyXp: 0,
      coinBalance: 0,
      updatedAt: now,
    });
    await ctx.db.insert('petStates', {
      userId,
      petType: 'orbit',
      name: 'Orbit',
      mood: 'calm',
      evolutionStage: 1,
      equippedItems: [],
      updatedAt: now,
    });
    await ctx.db.insert('avatarStates', {
      userId,
      baseForm: 'evo-mint',
      colorTheme: 'mint',
      evolutionStage: 1,
      equippedItems: [],
      updatedAt: now,
    });
    const areaId = await ctx.db.insert('growthAreas', {
      userId,
      type: 'personal_growth',
      title: 'Crecimiento personal',
      description: 'Disciplina, calma y propósito',
      isActive: true,
      createdAt: now,
    });
    const goalId = await ctx.db.insert('goals', {
      userId,
      areaId,
      title: 'Construir una rutina de lectura',
      description: 'Leer veinte minutos cada día para construir una rutina sostenible.',
      obstacles: [],
      status: 'draft',
      progressPercent: 0,
      priority: 1,
      createdByAI: false,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert('onboardingDrafts', {
      userId,
      selectedAreaTypes: ['personal_growth'],
      goalId,
      currentStep: 5,
      petStyle: 'calm',
      avatarStyle: 'mint',
      updatedAt: now,
    });
    for (const [index, title] of [
      'Preparar el libro',
      'Leer durante diez minutos',
      'Anotar una idea útil',
    ].entries()) {
      await ctx.db.insert('missions', {
        userId,
        title,
        description: `Paso sintético ${index + 1} para validar la integración.`,
        date: now,
        estimatedMinutes: 10 + index * 5,
        difficulty: 'easy',
        importance: index === 0 ? 'high' : 'medium',
        xpReward: 10,
        coinReward: 2,
        status: 'active_today',
        source: 'manual',
        createdAt: now + index,
        updatedAt: now + index,
      });
    }
    const conversationId = await ctx.db.insert('conversations', {
      userId,
      type: 'coach',
      title: 'Anthropic smoke test',
      createdAt: now,
      updatedAt: now,
    });
    return { conversationId, userId };
  },
});

/** Returns only accounting metadata; prompts and generated text never leave this query. */
export const summarize = internalQuery({
  args: { requestIds: requestIdsValidator, userId: v.id('users') },
  handler: async (ctx, args) => {
    const expected = [
      ['plan_generation', args.requestIds.plan, 8],
      ['coach_message', args.requestIds.coach, 1],
      ['morning_checkin', args.requestIds.morning, 1],
      ['night_reflection', args.requestIds.night, 1],
    ] as const;
    const rows = await Promise.all(
      expected.map(async ([actionType, requestId, expectedCredits]) => {
        const usage = await ctx.db
          .query('aiUsage')
          .withIndex('by_userId_and_requestId', (builder) =>
            builder.eq('userId', args.userId).eq('requestId', requestId),
          )
          .unique();
        return {
          actionType,
          creditCost: usage?.creditCost ?? 0,
          creditsValid: usage?.creditCost === expectedCredits,
          errorCode: usage?.errorCode,
          inputTokens: usage?.inputTokenEstimate ?? 0,
          model: usage?.modelUsed ?? '',
          outputTokens: usage?.outputTokenEstimate ?? 0,
          status: usage?.status ?? 'missing',
        };
      }),
    );
    const totalCredits = rows.reduce((total, row) => total + row.creditCost, 0);
    return {
      allSucceeded: rows.every((row) => row.status === 'succeeded'),
      expectedCreditTotal: EXPECTED_CREDIT_TOTAL,
      rows,
      tokenAccountingValid: rows.every(
        (row) => row.inputTokens > 0 && row.outputTokens > 0 && row.creditsValid,
      ),
      totalCredits,
    };
  },
});

/** Removes the synthetic user and every user-owned row, even after a failed run. */
export const cleanup = internalMutation({
  args: { userId: v.id('users') },
  returns: v.object({ deleted: v.boolean() }),
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (!user) return { deleted: false };
    if (!user.externalAuthId?.startsWith(`${FIXTURE_MARKER}:`)) {
      throw new ConvexError({ code: 'VALIDATION_FIXTURE_REQUIRED' });
    }
    await deleteAccountForUser(ctx, args.userId);
    await ctx.db.delete(args.userId);
    return { deleted: true };
  },
});
