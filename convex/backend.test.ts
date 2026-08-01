import { convexTest, type TestConvex } from 'convex-test';

import { api, internal } from './_generated/api';
import * as generatedApiModule from './_generated/api.js';
import type { Id } from './_generated/dataModel';
import * as checkInsModule from './checkIns';
import * as conversationsModule from './conversations';
import * as customizationModule from './customization';
import * as healthModule from './health';
import * as homeModule from './home';
import * as onboardingModule from './onboarding';
import * as planActivationModule from './planActivation';
import * as planGeneratorModule from './planGenerator';
import * as planPreviewStoreModule from './planPreviewStore';
import * as profilesModule from './profiles';
import * as progressModule from './progress';
import * as reflectionsModule from './reflections';
import schema from './schema';
import * as seedModule from './seed';
import * as subscriptionsModule from './subscriptions';
import * as usageLimitsModule from './usageLimits';
import * as usersModule from './users';

const modules = {
  './_generated/api.js': async () => generatedApiModule,
  './checkIns.ts': async () => checkInsModule,
  './conversations.ts': async () => conversationsModule,
  './customization.ts': async () => customizationModule,
  './health.ts': async () => healthModule,
  './home.ts': async () => homeModule,
  './onboarding.ts': async () => onboardingModule,
  './planActivation.ts': async () => planActivationModule,
  './planGenerator.ts': async () => planGeneratorModule,
  './planPreviewStore.ts': async () => planPreviewStoreModule,
  './profiles.ts': async () => profilesModule,
  './progress.ts': async () => progressModule,
  './reflections.ts': async () => reflectionsModule,
  './seed.ts': async () => seedModule,
  './subscriptions.ts': async () => subscriptionsModule,
  './usageLimits.ts': async () => usageLimitsModule,
  './users.ts': async () => usersModule,
};

async function insertUser(t: ReturnType<typeof convexTest>, name = 'Ada') {
  return t.run((ctx) =>
    ctx.db.insert('users', {
      name,
      email: `${name.toLowerCase()}@example.test`,
      authProvider: 'email',
      createdAt: 1,
      updatedAt: 1,
    }),
  );
}

async function bootstrapUser(t: ReturnType<typeof convexTest>) {
  const userId = await insertUser(t);
  const authenticated = t.withIdentity({ subject: userId });
  await authenticated.mutation(api.users.ensureCurrentUser, {
    timezone: 'America/Tegucigalpa',
  });
  return { userId, authenticated };
}

/** Grants ownership of a seeded catalog item directly, bypassing unlock-eligibility checks. */
async function unlockItemForTest(t: TestConvex<typeof schema>, userId: Id<'users'>, slug: string) {
  return t.run(async (ctx) => {
    const item = await ctx.db
      .query('catalogItems')
      .withIndex('by_slug', (builder) => builder.eq('slug', slug))
      .unique();
    if (!item) throw new Error(`Missing catalog item fixture: ${slug}`);
    await ctx.db.insert('userInventory', {
      userId,
      itemId: item._id,
      unlockedAt: Date.now(),
      unlockSource: 'admin',
      isEquipped: false,
    });
    return item;
  });
}

async function setPlanForTest(
  t: TestConvex<typeof schema>,
  userId: Id<'users'>,
  plan: 'free' | 'pro' | 'max',
) {
  await t.run(async (ctx) => {
    const subscription = await ctx.db
      .query('subscriptions')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique();
    if (!subscription) throw new Error('Missing subscription fixture');
    await ctx.db.patch(subscription._id, { plan, updatedAt: Date.now() });
  });
}

async function createOnboardingPlan(
  authenticated: ReturnType<ReturnType<typeof convexTest>['withIdentity']>,
) {
  await authenticated.mutation(api.onboarding.saveSelectedAreas, {
    selectedAreas: ['personal_growth', 'career_studies'],
  });
  const goal = await authenticated.mutation(api.onboarding.createDraftGoal, {
    goalText: 'Leer veinte minutos todos los días para aprender más.',
  });
  await authenticated.mutation(api.onboarding.saveOnboardingPreferences, {
    petStyle: 'spark',
    avatarStyle: 'lavender',
    currentStep: 4,
  });
  return goal.goalId;
}

function previewPlan() {
  return {
    goal: { title: 'Leer a diario', description: 'Crear constancia con la lectura.' },
    monthlyMilestone: {
      title: 'Terminar un libro',
      description: 'Completar un libro durante el mes.',
    },
    weeklyMilestone: {
      title: 'Leer tres capítulos',
      description: 'Avanzar tres capítulos esta semana.',
    },
    missions: [1, 2, 3].map((number) => ({
      title: `Misión ${number}`,
      description: `Completar el paso ${number}.`,
      estimatedMinutes: 10,
      difficulty: 'easy' as const,
      importance: 'high' as const,
      xpReward: 15,
      coinReward: 3,
    })),
  };
}

async function insertMorningMissions(
  t: ReturnType<typeof convexTest>,
  userId: Id<'users'>,
  minutes: number[],
) {
  return t.run(async (ctx) => {
    const now = Date.now();
    const missionIds: Id<'missions'>[] = [];
    for (const [index, estimatedMinutes] of minutes.entries()) {
      missionIds.push(
        await ctx.db.insert('missions', {
          userId,
          title: `Misión matutina ${index + 1}`,
          description: `Paso matutino ${index + 1}.`,
          date: now,
          estimatedMinutes,
          difficulty: 'easy',
          importance: index === 0 ? 'high' : 'medium',
          xpReward: 10,
          coinReward: 2,
          status: 'active_today',
          source: 'manual',
          createdAt: now + index,
          updatedAt: now + index,
        }),
      );
    }
    return missionIds;
  });
}

describe('Convex backend functions', () => {
  it('returns a stable health payload without authentication', async () => {
    const t = convexTest(schema, modules);
    await expect(t.query(api.health.healthCheck)).resolves.toEqual({
      status: 'ok',
      service: 'evo-ai-backend',
      version: 1,
    });
  });

  it('seeds and reconciles the complete starter catalog idempotently', async () => {
    const t = convexTest(schema, modules);

    await expect(t.mutation(internal.seed.catalogItems)).resolves.toEqual({
      inserted: 10,
      updated: 0,
      unchanged: 0,
      total: 10,
    });
    await expect(t.mutation(internal.seed.catalogItems)).resolves.toEqual({
      inserted: 0,
      updated: 0,
      unchanged: 10,
      total: 10,
    });
    const starter = await t.run((ctx) =>
      ctx.db
        .query('catalogItems')
        .withIndex('by_slug', (query) => query.eq('slug', 'avatar-evo-mint-starter'))
        .unique(),
    );
    await t.run((ctx) => ctx.db.patch(starter!._id, { name: 'Outdated name' }));
    await expect(t.mutation(internal.seed.catalogItems)).resolves.toEqual({
      inserted: 0,
      updated: 1,
      unchanged: 9,
      total: 10,
    });
    await expect(t.query(api.seed.catalogSummary)).resolves.toEqual({
      total: 10,
      byPlan: { free: 5, pro: 3, max: 2 },
      byTarget: { avatar: 5, pet: 5 },
    });
  });

  it('bootstraps all user state exactly once and exposes session readiness', async () => {
    const t = convexTest(schema, modules);
    const userId = await insertUser(t);
    const authenticated = t.withIdentity({ subject: userId });

    await expect(
      authenticated.mutation(api.users.ensureCurrentUser, { timezone: ' America/Tegucigalpa ' }),
    ).resolves.toEqual({ createdRecords: 5, onboardingCompleted: false });
    await expect(
      authenticated.mutation(api.users.ensureCurrentUser, { timezone: 'UTC' }),
    ).resolves.toEqual({ createdRecords: 0, onboardingCompleted: false });
    await expect(authenticated.query(api.users.getSessionState)).resolves.toEqual({
      email: 'ada@example.test',
      name: 'Ada',
      onboardingCompleted: false,
      bootstrapComplete: true,
    });

    const state = await t.run(async (ctx) => ({
      profiles: await ctx.db.query('profiles').collect(),
      progress: await ctx.db.query('userProgress').collect(),
      subscriptions: await ctx.db.query('subscriptions').collect(),
      pets: await ctx.db.query('petStates').collect(),
      avatars: await ctx.db.query('avatarStates').collect(),
    }));
    expect(state.profiles).toHaveLength(1);
    expect(state.profiles[0]?.timezone).toBe('America/Tegucigalpa');
    expect(state.progress[0]).toMatchObject({ totalXp: 0, level: 1, coinBalance: 0 });
    expect(state.subscriptions[0]).toMatchObject({ plan: 'free', status: 'active' });
    expect(state.pets[0]).toMatchObject({ name: 'Orbit', mood: 'calm' });
    expect(state.avatars[0]).toMatchObject({ baseForm: 'evo-mint', evolutionStage: 1 });
  });

  it('returns a null session when unauthenticated or when the user is missing', async () => {
    const t = convexTest(schema, modules);
    await expect(t.query(api.users.getSessionState)).resolves.toBeNull();
    await expect(
      t.withIdentity({ subject: 'missing-user-id' }).query(api.users.getSessionState),
    ).resolves.toBeNull();
  });

  it('reads and updates a normalized profile', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);

    await expect(
      authenticated.mutation(api.profiles.updateProfile, {
        name: '  Ada Lovelace  ',
        language: ' EN ',
        country: '  Honduras ',
        timezone: ' America/Tegucigalpa ',
        availableDays: ['monday', 'wednesday'],
        morningReminderTime: '07:30',
        nightReminderTime: '21:15',
        intensityLevel: 'intense',
      }),
    ).resolves.toEqual({ updatedAt: expect.any(Number) });

    await expect(authenticated.query(api.profiles.getProfile)).resolves.toEqual({
      email: 'ada@example.test',
      name: 'Ada Lovelace',
      language: 'en',
      country: 'Honduras',
      timezone: 'America/Tegucigalpa',
      availableDays: ['monday', 'wednesday'],
      morningReminderTime: '07:30',
      nightReminderTime: '21:15',
      intensityLevel: 'intense',
      plan: 'free',
    });
  });

  it('creates private coach conversations and persists quota-checked exchanges', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);
    const otherUserId = await insertUser(t, 'Grace');
    const otherAuthenticated = t.withIdentity({ subject: otherUserId });

    const conversation = await authenticated.mutation(api.conversations.createConversation, {
      type: 'coach',
    });
    expect(conversation).toMatchObject({ userId, type: 'coach', title: 'Hablar con Evo' });

    await expect(
      authenticated.mutation(api.conversations.saveMessage, {
        conversationId: conversation._id,
        content: '  Necesito   empezar.  ',
      }),
    ).resolves.toMatchObject({ role: 'user', content: 'Necesito empezar.' });
    await expect(
      otherAuthenticated.query(api.conversations.getConversationMessages, {
        conversationId: conversation._id,
      }),
    ).rejects.toThrow('CONVERSATION_NOT_FOUND');

    await expect(
      authenticated.action(api.conversations.sendCoachMessage, {
        conversationId: conversation._id,
        content: 'Ayúdame a dar el siguiente paso.',
        requestId: 'coach-first-message',
      }),
    ).resolves.toEqual({
      ok: true,
      assistantMessage:
        'Te escucho. Para avanzar con “tu paso más corto de hoy”, elijamos juntos una acción concreta que puedas hacer ahora sin exigirte de más.',
    });
    await expect(
      authenticated.action(api.conversations.sendCoachMessage, {
        conversationId: conversation._id,
        content: 'Hazlo más pequeño, por favor.',
        requestId: 'coach-smaller-message',
      }),
    ).resolves.toEqual({
      ok: true,
      assistantMessage:
        'Hagamos “tu paso más corto de hoy” más liviana: dedica solo dos minutos a abrir el camino. Si al terminar quieres parar, ese inicio ya cuenta.',
    });

    const storedMessages = await authenticated.query(api.conversations.getConversationMessages, {
      conversationId: conversation._id,
    });
    expect(storedMessages.map((message) => [message.role, message.content])).toEqual([
      ['user', 'Necesito empezar.'],
      ['user', 'Ayúdame a dar el siguiente paso.'],
      [
        'assistant',
        'Te escucho. Para avanzar con “tu paso más corto de hoy”, elijamos juntos una acción concreta que puedas hacer ahora sin exigirte de más.',
      ],
      ['user', 'Hazlo más pequeño, por favor.'],
      [
        'assistant',
        'Hagamos “tu paso más corto de hoy” más liviana: dedica solo dos minutos a abrir el camino. Si al terminar quieres parar, ese inicio ya cuenta.',
      ],
    ]);
    await expect(authenticated.query(api.usageLimits.getUsageSummary, {})).resolves.toMatchObject({
      credits: { remaining: 18 },
      actions: { petMessages: { remaining: 3 } },
    });

    await t.run(async (ctx) => {
      for (let index = 0; index < 3; index += 1) {
        await ctx.db.insert('aiUsage', {
          userId,
          actionType: 'coach_message',
          status: 'succeeded',
          creditCost: 1,
          requestId: `coach-limit-${index}`,
          modelUsed: 'mock',
          inputTokenEstimate: 1,
          outputTokenEstimate: 1,
          costEstimate: 0,
          createdAt: Date.now(),
        });
      }
    });
    await expect(
      authenticated.action(api.conversations.sendCoachMessage, {
        conversationId: conversation._id,
        content: 'Este mensaje supera el límite.',
        requestId: 'coach-over-limit',
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: 'ACTION_LIMIT_REACHED', retryable: false },
    });
    await expect(
      authenticated.query(api.conversations.getConversationMessages, {
        conversationId: conversation._id,
      }),
    ).resolves.toHaveLength(5);
  });

  it('returns empty, partial, and full morning adjustment mocks and applies only confirmation', async () => {
    const t = convexTest(schema, modules);
    const emptyUser = await bootstrapUser(t);
    await insertMorningMissions(t, emptyUser.userId, [10, 10]);
    const empty = await emptyUser.authenticated.action(api.checkIns.morningCheckIn, {
      mood: 5,
      energy: 5,
      availableMinutes: 45,
      priority: 'Mantener el plan actual',
      obstacle: '',
      requestId: 'morning-empty-mock',
    });
    expect(empty).toMatchObject({ ok: true, suggestion: { adjustments: [] } });

    const partialUser = await bootstrapUser(t);
    await insertMorningMissions(t, partialUser.userId, [15, 15]);
    const partial = await partialUser.authenticated.action(api.checkIns.morningCheckIn, {
      mood: 3,
      energy: 3,
      availableMinutes: 20,
      priority: 'Mantener el plan actual',
      obstacle: '',
      requestId: 'morning-partial-mock',
    });
    expect(partial).toMatchObject({
      ok: true,
      suggestion: { adjustments: [{ action: 'move', title: 'Mover: Misión matutina 2' }] },
    });

    const fullUser = await bootstrapUser(t);
    const originalMissionIds = await insertMorningMissions(t, fullUser.userId, [30, 30, 30]);
    const full = await fullUser.authenticated.action(api.checkIns.morningCheckIn, {
      mood: 2,
      energy: 1,
      availableMinutes: 10,
      priority: 'Preparar la presentación',
      obstacle: 'Reuniones seguidas y poco espacio para concentrarme',
      requestId: 'morning-full-mock',
    });
    expect(full).toMatchObject({
      ok: true,
      suggestion: {
        adjustments: [
          { action: 'reduce', missionId: originalMissionIds[0] },
          { action: 'move', missionId: originalMissionIds[1] },
          { action: 'reorder', missionId: originalMissionIds[0] },
          { action: 'add', missionId: '' },
        ],
      },
    });
    if (!full.ok) throw new Error('Expected full morning mock');

    const beforeConfirmation = await t.run((ctx) =>
      Promise.all(originalMissionIds.map((missionId) => ctx.db.get(missionId))),
    );
    expect(beforeConfirmation[0]).toMatchObject({ estimatedMinutes: 30, importance: 'high' });
    expect(beforeConfirmation[1]).toMatchObject({ status: 'active_today' });

    await expect(
      fullUser.authenticated.mutation(api.checkIns.applyMissionAdjustments, {
        checkInId: full.checkInId,
        acceptedAdjustmentIndexes: [0, 1, 2, 3],
      }),
    ).resolves.toMatchObject({ applied: 4, xpAwarded: 5, totalXp: 5, level: 1 });

    const afterConfirmation = await t.run(async (ctx) => ({
      original: await Promise.all(originalMissionIds.map((missionId) => ctx.db.get(missionId))),
      missions: await ctx.db
        .query('missions')
        .withIndex('by_userId', (builder) => builder.eq('userId', fullUser.userId))
        .collect(),
      checkIns: await ctx.db
        .query('checkIns')
        .withIndex('by_userId', (builder) => builder.eq('userId', fullUser.userId))
        .collect(),
    }));
    expect(afterConfirmation.original[0]).toMatchObject({
      estimatedMinutes: 10,
      importance: 'high',
    });
    expect(afterConfirmation.original[1]).toMatchObject({ status: 'postponed' });
    expect(afterConfirmation.missions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: 'Preparar el primer minuto',
          source: 'ai_adjustment',
          status: 'active_today',
        }),
      ]),
    );
    expect(afterConfirmation.checkIns).toHaveLength(1);
    expect(afterConfirmation.checkIns[0]?.aiSummary).toContain('"finalized":true');
  });

  it('surfaces retryable morning mock failures and enforces the Free weekly limit', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);

    await expect(
      t.action(internal.checkIns.morningCheckInInternal, {
        userId,
        mood: 3,
        energy: 3,
        availableMinutes: 20,
        priority: 'Empezar con calma',
        obstacle: '',
        requestId: 'morning-provider-failure',
        mockFailureCode: 'MORNING_MOCK_FAILURE',
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: 'MORNING_MOCK_FAILURE', retryable: true },
    });
    await expect(
      t.run((ctx) =>
        ctx.db
          .query('checkIns')
          .withIndex('by_userId', (builder) => builder.eq('userId', userId))
          .collect(),
      ),
    ).resolves.toHaveLength(0);

    await t.run(async (ctx) => {
      for (let index = 0; index < 3; index += 1) {
        await ctx.db.insert('aiUsage', {
          userId,
          actionType: 'morning_checkin',
          status: 'succeeded',
          creditCost: 1,
          requestId: `morning-limit-${index}`,
          modelUsed: 'mock',
          inputTokenEstimate: 1,
          outputTokenEstimate: 1,
          costEstimate: 0,
          createdAt: Date.now(),
        });
      }
    });
    await expect(
      authenticated.action(api.checkIns.morningCheckIn, {
        mood: 3,
        energy: 3,
        availableMinutes: 20,
        priority: 'Empezar con calma',
        obstacle: '',
        requestId: 'morning-over-limit',
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: 'ACTION_LIMIT_REACHED', retryable: false },
    });
  });

  it('returns empty, partial, and full reflection mocks and waits for confirmation', async () => {
    const t = convexTest(schema, modules);
    const emptyUser = await bootstrapUser(t);
    await insertMorningMissions(t, emptyUser.userId, [10, 15, 20]);
    const empty = await emptyUser.authenticated.action(api.reflections.nightReflection, {
      reflection: 'Hoy hice una pausa sin cambios claros en mis misiones.',
      requestId: 'reflection-empty-mock',
    });
    expect(empty).toMatchObject({
      ok: true,
      suggestion: {
        completedMissions: [],
        missionsToMove: [],
        missionsToSimplify: [],
      },
    });

    const partialUser = await bootstrapUser(t);
    await insertMorningMissions(t, partialUser.userId, [10, 15, 20]);
    const partial = await partialUser.authenticated.action(api.reflections.nightReflection, {
      reflection: 'Completé la primera misión y me sentí satisfecho con ese avance.',
      requestId: 'reflection-partial-mock',
    });
    expect(partial).toMatchObject({
      ok: true,
      suggestion: {
        completedMissions: [{ title: 'Misión matutina 1' }],
        missionsToMove: [],
        missionsToSimplify: [],
      },
    });

    const fullUser = await bootstrapUser(t);
    const missionIds = await insertMorningMissions(t, fullUser.userId, [10, 15, 30]);
    const full = await fullUser.authenticated.action(api.reflections.nightReflection, {
      reflection:
        'Completé la primera misión. No pude terminar la segunda y la quiero mover. La tercera fue difícil y demasiado pesada.',
      requestId: 'reflection-full-mock',
    });
    expect(full).toMatchObject({
      ok: true,
      suggestion: {
        completedMissions: [{ missionId: missionIds[0] }],
        missionsToMove: [{ missionId: missionIds[1] }],
        missionsToSimplify: [{ missionId: missionIds[2], estimatedMinutes: 10 }],
        daySummary: expect.stringContaining('avances y bloqueos'),
        tomorrowRecommendation: expect.stringContaining('versión más pequeña'),
      },
    });
    if (!full.ok) throw new Error('Expected full reflection mock');

    const before = await t.run((ctx) =>
      Promise.all(missionIds.map((missionId) => ctx.db.get(missionId))),
    );
    expect(before[0]).toMatchObject({ status: 'active_today' });
    expect(before[1]).toMatchObject({ status: 'active_today' });
    expect(before[2]).toMatchObject({ estimatedMinutes: 30 });

    await expect(
      fullUser.authenticated.mutation(api.reflections.applyReflectionSuggestions, {
        checkInId: full.checkInId,
        completedIndexes: [0],
        moveIndexes: [0],
        simplifyIndexes: [0],
      }),
    ).resolves.toMatchObject({
      completed: 1,
      moved: 1,
      simplified: 1,
      xpAwarded: 20,
      coinsAwarded: 4,
      totalXp: 20,
      coinBalance: 4,
      currentStreak: 1,
      level: 1,
    });

    const after = await t.run(async (ctx) => ({
      missions: await Promise.all(missionIds.map((missionId) => ctx.db.get(missionId))),
      xpEvents: await ctx.db
        .query('xpEvents')
        .withIndex('by_userId', (builder) => builder.eq('userId', fullUser.userId))
        .collect(),
      coinEvents: await ctx.db
        .query('coinEvents')
        .withIndex('by_userId', (builder) => builder.eq('userId', fullUser.userId))
        .collect(),
    }));
    expect(after.missions[0]).toMatchObject({ status: 'completed' });
    expect(after.missions[1]).toMatchObject({ status: 'postponed' });
    expect(after.missions[2]).toMatchObject({ estimatedMinutes: 10 });
    expect(after.xpEvents.map((event) => event.sourceType)).toEqual(['mission', 'reflection']);
    expect(after.coinEvents.map((event) => event.sourceType)).toEqual(['mission', 'reflection']);
  });

  it('surfaces retryable reflection mock failures and enforces the Free weekly limit', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);

    await expect(
      t.action(internal.reflections.nightReflectionInternal, {
        userId,
        reflection: 'Quiero revisar con calma lo que ocurrió durante el día.',
        requestId: 'reflection-provider-failure',
        mockFailureCode: 'REFLECTION_MOCK_FAILURE',
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: 'REFLECTION_MOCK_FAILURE', retryable: true },
    });
    await expect(
      t.run((ctx) =>
        ctx.db
          .query('checkIns')
          .withIndex('by_userId', (builder) => builder.eq('userId', userId))
          .collect(),
      ),
    ).resolves.toHaveLength(0);

    await t.run(async (ctx) => {
      for (let index = 0; index < 3; index += 1) {
        await ctx.db.insert('aiUsage', {
          userId,
          actionType: 'night_reflection',
          status: 'succeeded',
          creditCost: 1,
          requestId: `reflection-limit-${index}`,
          modelUsed: 'mock',
          inputTokenEstimate: 1,
          outputTokenEstimate: 1,
          costEstimate: 0,
          createdAt: Date.now(),
        });
      }
    });
    await expect(
      authenticated.action(api.reflections.nightReflection, {
        reflection: 'Quiero revisar con calma lo que ocurrió durante el día.',
        requestId: 'reflection-over-limit',
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: 'ACTION_LIMIT_REACHED', retryable: false },
    });
  });

  it('returns subscription fallbacks, live entitlements, and verified quota matrices', async () => {
    const t = convexTest(schema, modules);
    const userId = await insertUser(t);
    const authenticated = t.withIdentity({ subject: userId });

    await expect(authenticated.query(api.subscriptions.getCurrentSubscription)).resolves.toEqual({
      plan: 'free',
      status: 'active',
      provider: 'manual',
      isFallback: true,
    });
    await authenticated.mutation(api.users.ensureCurrentUser, {});
    await expect(authenticated.query(api.subscriptions.getEntitlements)).resolves.toMatchObject({
      plan: 'free',
      limits: {
        activeGoals: { allowance: 2, period: 'concurrent' },
        aiActions: { allowance: 20, period: 'month' },
        coinEarnings: { allowance: 150, period: 'week' },
      },
    });
    await expect(t.query(internal.subscriptions.verifyPlanMatrix)).resolves.toEqual({
      verified: true,
      plans: ['free', 'pro', 'max'],
      quotasChecked: 21,
    });
    await expect(t.query(internal.usageLimits.verifyUsageLimitCases)).resolves.toEqual({
      verified: true,
      plans: ['free', 'pro', 'max'],
      actionWeightsChecked: 9,
      timezoneBoundariesChecked: 2,
    });
    await expect(t.query(internal.planGenerator.verifyPlanNormalization)).resolves.toEqual({
      verified: true,
      missions: 3,
    });
  });

  it('reserves and finalizes AI usage idempotently', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);
    const args = {
      userId,
      actionType: 'plan_generation' as const,
      requestId: 'request-ai-123',
      modelUsed: ' test-model ',
    };

    const reservation = await t.mutation(internal.usageLimits.reserveAIUsage, args);
    expect(reservation).toMatchObject({ creditCost: 8, reused: false, status: 'reserved' });
    await expect(t.mutation(internal.usageLimits.reserveAIUsage, args)).resolves.toEqual({
      ...reservation,
      reused: true,
    });
    await expect(
      t.mutation(internal.usageLimits.finalizeAIUsage, {
        userId,
        usageId: reservation.usageId,
        status: 'succeeded',
        modelUsed: ' finalized-model ',
        inputTokenEstimate: 12.9,
        outputTokenEstimate: 6.8,
        costEstimate: 0.004,
      }),
    ).resolves.toEqual({ status: 'succeeded' });
    await expect(
      t.mutation(internal.usageLimits.finalizeAIUsage, {
        userId,
        usageId: reservation.usageId,
        status: 'failed',
        modelUsed: 'ignored',
        inputTokenEstimate: 0,
        outputTokenEstimate: 0,
        costEstimate: 0,
      }),
    ).resolves.toEqual({ status: 'succeeded' });

    const usage = await t.run((ctx) => ctx.db.get(reservation.usageId));
    expect(usage).toMatchObject({
      status: 'succeeded',
      modelUsed: 'finalized-model',
      inputTokenEstimate: 12,
      outputTokenEstimate: 6,
      costEstimate: 0.004,
    });
    await expect(authenticated.query(api.usageLimits.getUsageSummary, {})).resolves.toMatchObject({
      plan: 'free',
      credits: { used: 8, limit: 20, remaining: 12 },
    });
  });

  it('awards coins once per request and updates progress', async () => {
    const t = convexTest(schema, modules);
    const { userId } = await bootstrapUser(t);
    const args = {
      userId,
      requestId: 'coin-request-123',
      amount: 25,
      sourceType: 'mission' as const,
      description: 'Misión completada',
    };

    const first = await t.mutation(internal.usageLimits.awardCoins, args);
    expect(first).toMatchObject({ coinBalance: 25, weeklyRemaining: 125, reused: false });
    await expect(t.mutation(internal.usageLimits.awardCoins, args)).resolves.toMatchObject({
      coinBalance: 25,
      coinEventId: first.coinEventId,
      reused: true,
    });
    const progress = await t.run((ctx) =>
      ctx.db
        .query('userProgress')
        .withIndex('by_userId', (query) => query.eq('userId', userId))
        .unique(),
    );
    expect(progress?.coinBalance).toBe(25);
  });

  it.each([
    [{ name: 'x' }, 'El nombre debe tener entre 2 y 80 caracteres.'],
    [{ language: 'fr' }, 'El idioma seleccionado no está disponible.'],
    [{ timezone: 'Mars/Olympus' }, 'Usa una zona horaria IANA válida'],
    [{ availableDays: ['monday', 'monday'] }, 'sin duplicados'],
    [{ morningReminderTime: '25:00' }, 'formato HH:MM'],
  ])('rejects invalid profile updates', async (override, errorMessage) => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);
    const valid = {
      name: 'Ada',
      language: 'es',
      country: 'Honduras',
      timezone: 'America/Tegucigalpa',
      availableDays: ['monday'] as const,
      morningReminderTime: '07:00',
      nightReminderTime: '21:00',
      intensityLevel: 'balanced' as const,
    };

    await expect(
      authenticated.mutation(api.profiles.updateProfile, { ...valid, ...override } as never),
    ).rejects.toThrow(errorMessage);
  });

  it('persists and resumes the complete onboarding draft', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);

    const goalId = await createOnboardingPlan(authenticated);
    await expect(authenticated.query(api.onboarding.getOnboardingState)).resolves.toEqual({
      selectedAreas: ['personal_growth', 'career_studies'],
      goalId,
      goalText: 'Leer veinte minutos todos los días para aprender más.',
      currentStep: 4,
      petStyle: 'spark',
      avatarStyle: 'lavender',
      activeGoals: 0,
      activeGoalLimit: 2,
      plan: 'free',
    });

    const areas = await t.run((ctx) => ctx.db.query('growthAreas').collect());
    expect(areas).toHaveLength(2);
    expect(areas).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'personal_growth', isActive: true }),
        expect.objectContaining({ type: 'career_studies', isActive: true }),
      ]),
    );
  });

  it('updates an existing goal draft and rejects invalid onboarding state', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);

    await expect(
      authenticated.mutation(api.onboarding.saveSelectedAreas, {
        selectedAreas: ['personal_growth', 'personal_growth'],
      }),
    ).rejects.toThrow('INVALID_SELECTED_AREAS');
    await authenticated.mutation(api.onboarding.saveSelectedAreas, {
      selectedAreas: ['personal_growth'],
    });
    await expect(
      authenticated.mutation(api.onboarding.createDraftGoal, { goalText: 'too short' }),
    ).rejects.toThrow('INVALID_GOAL_TEXT');

    const first = await authenticated.mutation(api.onboarding.createDraftGoal, {
      goalText: 'Crear una rutina sostenible para leer cada noche.',
    });
    const second = await authenticated.mutation(api.onboarding.createDraftGoal, {
      goalText:
        'Construir una rutina de lectura mucho más constante y agradable. Con pasos pequeños.',
    });
    expect(second).toMatchObject({ goalId: first.goalId, created: false });

    const goal = await t.run((ctx) => ctx.db.get(first.goalId));
    expect(goal).toMatchObject({
      title: 'Construir una rutina de lectura mucho más constante y agradable',
      description:
        'Construir una rutina de lectura mucho más constante y agradable. Con pasos pequeños.',
    });
  });

  it('stores, retrieves, and discards a generated plan preview', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);
    const draftGoalId = await createOnboardingPlan(authenticated);
    await t.run((ctx) =>
      ctx.db.insert('aiUsage', {
        userId,
        actionType: 'plan_generation',
        status: 'succeeded',
        creditCost: 8,
        requestId: 'preview-request-123',
        goalId: draftGoalId,
        modelUsed: 'mock',
        inputTokenEstimate: 10,
        outputTokenEstimate: 20,
        costEstimate: 0,
        createdAt: Date.now(),
      }),
    );

    const preview = await t.mutation(internal.planPreviewStore.savePreview, {
      userId,
      draftGoalId,
      requestId: 'preview-request-123',
      generationType: 'initial',
      plan: previewPlan(),
    });
    expect(preview).toMatchObject({
      draftGoalId,
      requestId: 'preview-request-123',
      generationNumber: 1,
      status: 'ready',
    });
    await expect(
      t.mutation(internal.planPreviewStore.savePreview, {
        userId,
        draftGoalId,
        requestId: 'preview-request-123',
        generationType: 'initial',
        plan: previewPlan(),
      }),
    ).resolves.toEqual(preview);
    await expect(authenticated.query(api.planPreviewStore.getLatestPreview)).resolves.toEqual(
      preview,
    );
    await expect(
      authenticated.mutation(api.planPreviewStore.discardReadyPreview, { draftGoalId }),
    ).resolves.toEqual({ discarded: 1 });
    await expect(authenticated.query(api.planPreviewStore.getLatestPreview)).resolves.toBeNull();
  });

  it('activates a ready plan atomically and is idempotent', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);
    const draftGoalId = await createOnboardingPlan(authenticated);
    const previewId = await t.run((ctx) =>
      ctx.db.insert('planPreviews', {
        userId,
        draftGoalId,
        requestId: 'preview-request',
        generationNumber: 1,
        generationType: 'initial',
        ...previewPlan(),
        status: 'ready',
        createdAt: 1,
        updatedAt: 1,
      }),
    );

    const first = await authenticated.mutation(api.planActivation.activatePlan, { previewId });
    expect(first).toMatchObject({
      goalId: draftGoalId,
      alreadyActivated: false,
      milestoneIds: [expect.any(String), expect.any(String)],
      missionIds: [expect.any(String), expect.any(String), expect.any(String)],
    });
    await expect(
      authenticated.mutation(api.planActivation.activatePlan, { previewId }),
    ).resolves.toMatchObject({ goalId: draftGoalId, alreadyActivated: true });

    const state = await t.run(async (ctx) => ({
      goal: await ctx.db.get(draftGoalId),
      profile: await ctx.db
        .query('profiles')
        .withIndex('by_userId', (query) => query.eq('userId', userId))
        .unique(),
      pet: await ctx.db
        .query('petStates')
        .withIndex('by_userId', (query) => query.eq('userId', userId))
        .unique(),
      avatar: await ctx.db
        .query('avatarStates')
        .withIndex('by_userId', (query) => query.eq('userId', userId))
        .unique(),
      milestones: await ctx.db.query('milestones').collect(),
      missions: await ctx.db.query('missions').collect(),
    }));
    expect(state.goal).toMatchObject({ status: 'active', createdByAI: true, progressPercent: 0 });
    expect(state.profile?.onboardingCompleted).toBe(true);
    expect(state.pet?.mood).toBe('happy');
    expect(state.avatar).toMatchObject({ baseForm: 'evo-lavender', colorTheme: 'lavender' });
    expect(state.milestones).toHaveLength(2);
    expect(state.missions).toHaveLength(3);
  });

  it('protects authenticated functions from another user’s preview', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);
    const draftGoalId = await createOnboardingPlan(authenticated);
    const previewId = await t.run((ctx) =>
      ctx.db.insert('planPreviews', {
        userId,
        draftGoalId,
        requestId: 'request',
        generationNumber: 1,
        generationType: 'initial',
        goal: { title: 'Goal', description: 'Description' },
        monthlyMilestone: { title: 'Month', description: 'Description' },
        weeklyMilestone: { title: 'Week', description: 'Description' },
        missions: [],
        status: 'ready',
        createdAt: 1,
        updatedAt: 1,
      }),
    );
    const otherUser = await insertUser(t, 'Grace');

    await expect(
      t
        .withIdentity({ subject: otherUser })
        .mutation(api.planActivation.activatePlan, { previewId }),
    ).rejects.toThrow('PLAN_PREVIEW_NOT_FOUND');
    await expect(
      authenticated.mutation(api.onboarding.saveSelectedAreas, { selectedAreas: [] }),
    ).rejects.toThrow('INVALID_SELECTED_AREAS');
  });

  it('aggregates an isolated, presentation-ready Home state without consuming AI', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);
    const otherUserId = await insertUser(t, 'Grace');
    const now = Date.now();

    await t.run(async (ctx) => {
      const progress = await ctx.db
        .query('userProgress')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique();
      if (!progress) throw new Error('Missing progress fixture');
      await ctx.db.patch(progress._id, {
        totalXp: 40,
        level: 1,
        currentStreak: 2,
        longestStreak: 2,
        weeklyXp: 40,
        monthlyXp: 40,
        coinBalance: 12,
      });

      const areaId = await ctx.db.insert('growthAreas', {
        userId,
        type: 'personal_growth',
        title: 'Crecimiento personal',
        description: 'Crear hábitos sostenibles.',
        isActive: true,
        createdAt: 1,
      });
      await ctx.db.insert('goals', {
        userId,
        areaId,
        title: 'Meta secundaria',
        description: 'Menor prioridad.',
        obstacles: [],
        status: 'active',
        progressPercent: 70,
        priority: 1,
        createdByAI: false,
        createdAt: 1,
        updatedAt: 1,
      });
      await ctx.db.insert('goals', {
        userId,
        areaId,
        title: 'Leer todos los días',
        description: 'Meta principal.',
        obstacles: [],
        status: 'active',
        progressPercent: 35,
        priority: 10,
        createdByAI: true,
        createdAt: 2,
        updatedAt: 2,
      });

      const otherAreaId = await ctx.db.insert('growthAreas', {
        userId: otherUserId,
        type: 'career_studies',
        title: 'Trabajo',
        description: 'Datos de otra persona.',
        isActive: true,
        createdAt: 1,
      });
      await ctx.db.insert('goals', {
        userId: otherUserId,
        areaId: otherAreaId,
        title: 'Meta privada de Grace',
        description: 'Nunca debe filtrarse.',
        obstacles: [],
        status: 'active',
        progressPercent: 99,
        priority: 999,
        createdByAI: false,
        createdAt: 1,
        updatedAt: 1,
      });

      const insertMission = (args: {
        ownerId: typeof userId;
        title: string;
        importance: 'low' | 'medium' | 'high';
        status: 'active_today' | 'completed';
        createdAt: number;
      }) =>
        ctx.db.insert('missions', {
          userId: args.ownerId,
          title: args.title,
          description: `Descripción de ${args.title}`,
          date: now,
          estimatedMinutes: 10,
          difficulty: 'easy',
          importance: args.importance,
          xpReward: 10,
          coinReward: 2,
          status: args.status,
          source: 'manual',
          completedAt: args.status === 'completed' ? now : undefined,
          createdAt: args.createdAt,
          updatedAt: args.createdAt,
        });
      await insertMission({
        ownerId: userId,
        title: 'Alta prioridad',
        importance: 'high',
        status: 'active_today',
        createdAt: 2,
      });
      await insertMission({
        ownerId: userId,
        title: 'Prioridad media',
        importance: 'medium',
        status: 'active_today',
        createdAt: 3,
      });
      await insertMission({
        ownerId: userId,
        title: 'Baja prioridad A',
        importance: 'low',
        status: 'active_today',
        createdAt: 4,
      });
      await insertMission({
        ownerId: userId,
        title: 'Baja prioridad B',
        importance: 'low',
        status: 'active_today',
        createdAt: 5,
      });
      await insertMission({
        ownerId: userId,
        title: 'Ya completada',
        importance: 'high',
        status: 'completed',
        createdAt: 1,
      });
      await insertMission({
        ownerId: otherUserId,
        title: 'Misión privada de Grace',
        importance: 'high',
        status: 'active_today',
        createdAt: 0,
      });

      for (let index = 0; index < 2; index += 1) {
        await ctx.db.insert('aiUsage', {
          userId,
          actionType: 'coach_message',
          status: 'succeeded',
          creditCost: 1,
          requestId: `coach-request-${index}`,
          modelUsed: 'mock',
          inputTokenEstimate: 1,
          outputTokenEstimate: 1,
          costEstimate: 0,
          createdAt: now,
        });
      }
    });

    const usageBefore = await t.run((ctx) => ctx.db.query('aiUsage').collect());
    const state = await authenticated.query(api.home.getHomeState);
    const usageAfter = await t.run((ctx) => ctx.db.query('aiUsage').collect());

    expect(state.pet).toMatchObject({
      petType: 'orbit',
      name: 'Orbit',
      equippedItems: [expect.objectContaining({ slug: 'pet-orbit-starter' })],
    });
    expect(state.avatar).toMatchObject({
      baseForm: 'evo-mint',
      equippedItems: [expect.objectContaining({ slug: 'avatar-evo-mint-starter' })],
    });
    expect(state.progress).toEqual({
      level: 1,
      totalXp: 40,
      xpIntoLevel: 40,
      xpToNextLevel: 60,
      coinBalance: 12,
      currentStreak: 2,
    });
    expect(state.mainGoal).toMatchObject({ title: 'Leer todos los días', progressPercent: 35 });
    expect(state.missions.map((mission) => mission.title)).toEqual([
      'Alta prioridad',
      'Prioridad media',
      'Baja prioridad A',
    ]);
    expect(state.nextReward).toMatchObject({
      item: { slug: 'pet-steady-star-streak-3' },
      requirementType: 'streak',
      current: 2,
      required: 3,
      progressPercent: 67,
    });
    expect(state.usage).toEqual({ aiRemaining: 3 });
    expect(state.petMessage).toContain('Llevas 2 días avanzando');
    expect(JSON.stringify(state)).not.toContain('Grace');
    expect(usageAfter).toEqual(usageBefore);
  });

  it('returns a friendly Home empty state and requires authentication', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);

    await expect(t.query(api.home.getHomeState)).rejects.toThrow('AUTH_REQUIRED');
    await expect(authenticated.query(api.home.getHomeState)).resolves.toMatchObject({
      mainGoal: null,
      missions: [],
      petMessage:
        'No tienes misiones para hoy. Podemos preparar el próximo pequeño paso cuando quieras.',
    });

    const now = Date.now();
    await t.run((ctx) =>
      ctx.db.insert('missions', {
        userId,
        title: 'Misión terminada',
        description: 'Una misión completada hoy.',
        date: now,
        estimatedMinutes: 10,
        difficulty: 'easy',
        importance: 'medium',
        xpReward: 10,
        coinReward: 2,
        status: 'completed',
        source: 'manual',
        completedAt: now,
        createdAt: now,
        updatedAt: now,
      }),
    );
    await expect(authenticated.query(api.home.getHomeState)).resolves.toMatchObject({
      missions: [],
      petMessage: '¡Completaste tus misiones de hoy! Tómate un momento para celebrar.',
    });
  });

  it('aggregates an isolated Progress overview with main goal, evolution state, and rewards', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);
    const otherUserId = await insertUser(t, 'Grace');

    await t.run(async (ctx) => {
      const progress = await ctx.db
        .query('userProgress')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique();
      if (!progress) throw new Error('Missing progress fixture');
      await ctx.db.patch(progress._id, {
        totalXp: 40,
        level: 1,
        currentStreak: 2,
        longestStreak: 2,
        weeklyXp: 40,
        monthlyXp: 40,
        coinBalance: 12,
      });

      const areaId = await ctx.db.insert('growthAreas', {
        userId,
        type: 'personal_growth',
        title: 'Crecimiento personal',
        description: 'Crear hábitos sostenibles.',
        isActive: true,
        createdAt: 1,
      });
      await ctx.db.insert('goals', {
        userId,
        areaId,
        title: 'Leer todos los días',
        description: 'Meta principal.',
        obstacles: [],
        status: 'active',
        progressPercent: 35,
        priority: 10,
        createdByAI: true,
        createdAt: 2,
        updatedAt: 2,
      });

      const otherAreaId = await ctx.db.insert('growthAreas', {
        userId: otherUserId,
        type: 'career_studies',
        title: 'Trabajo',
        description: 'Datos de otra persona.',
        isActive: true,
        createdAt: 1,
      });
      await ctx.db.insert('goals', {
        userId: otherUserId,
        areaId: otherAreaId,
        title: 'Meta privada de Grace',
        description: 'Nunca debe filtrarse.',
        obstacles: [],
        status: 'active',
        progressPercent: 99,
        priority: 999,
        createdByAI: false,
        createdAt: 1,
        updatedAt: 1,
      });
    });

    await expect(t.query(api.progress.getProgressOverview)).rejects.toThrow('AUTH_REQUIRED');
    const overview = await authenticated.query(api.progress.getProgressOverview);

    expect(overview.progress).toEqual({
      level: 1,
      totalXp: 40,
      xpIntoLevel: 40,
      xpToNextLevel: 60,
      coinBalance: 12,
      currentStreak: 2,
      longestStreak: 2,
      weeklyXp: 40,
    });
    expect(overview.mainGoal).toMatchObject({ title: 'Leer todos los días', progressPercent: 35 });
    expect(overview.avatar).toMatchObject({
      baseForm: 'evo-mint',
      equippedItems: [expect.objectContaining({ slug: 'avatar-evo-mint-starter' })],
    });
    expect(overview.pet).toMatchObject({
      petType: 'orbit',
      name: 'Orbit',
      equippedItems: [expect.objectContaining({ slug: 'pet-orbit-starter' })],
    });
    expect(overview.nextReward).toMatchObject({
      item: { slug: 'pet-steady-star-streak-3' },
      requirementType: 'streak',
      current: 2,
      required: 3,
      progressPercent: 67,
    });

    expect(overview.rewards).toHaveLength(10);
    expect(overview.rewards.slice(0, 2)).toMatchObject([
      { unlocked: true, item: { slug: 'avatar-evo-mint-starter' } },
      { unlocked: true, item: { slug: 'pet-orbit-starter' } },
    ]);
    expect(overview.rewards.slice(2).every((entry) => !entry.unlocked)).toBe(true);
    expect(
      overview.rewards.find((entry) => entry.item.slug === 'avatar-evo-azure-pro'),
    ).toMatchObject({ unlocked: false, isUsableWithCurrentPlan: false, lockedReason: 'plan' });
    expect(
      overview.rewards.find((entry) => entry.item.slug === 'pet-steady-star-streak-3'),
    ).toMatchObject({
      unlocked: false,
      isUsableWithCurrentPlan: true,
      lockedReason: 'requirement',
      requirement: { type: 'streak', current: 2, required: 3, met: false },
    });
    expect(JSON.stringify(overview)).not.toContain('Grace');
  });

  it('returns a friendly Progress empty state with no goal, catalog, or rewards', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);

    const overview = await authenticated.query(api.progress.getProgressOverview);

    expect(overview.mainGoal).toBeNull();
    expect(overview.nextReward).toBeNull();
    expect(overview.rewards).toEqual([]);
  });

  it('equips and unequips an owned avatar aura, reflecting the toggle in Home and Progress', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);
    const aura = await unlockItemForTest(t, userId, 'avatar-focus-glow-level-2');

    await expect(
      authenticated.mutation(api.customization.equipAvatarItem, { itemId: aura._id }),
    ).resolves.toMatchObject({ equipped: true, item: { slug: 'avatar-focus-glow-level-2' } });

    let homeState = await authenticated.query(api.home.getHomeState);
    expect(homeState.avatar.currentAura).toMatchObject({ slug: 'avatar-focus-glow-level-2' });
    let progress = await authenticated.query(api.progress.getProgressOverview);
    expect(progress.avatar.currentAura).toMatchObject({ slug: 'avatar-focus-glow-level-2' });

    await expect(
      authenticated.mutation(api.customization.equipAvatarItem, { itemId: aura._id }),
    ).resolves.toMatchObject({ equipped: false });

    homeState = await authenticated.query(api.home.getHomeState);
    expect(homeState.avatar.currentAura).toBeNull();
    progress = await authenticated.query(api.progress.getProgressOverview);
    expect(progress.avatar.currentAura).toBeNull();
  });

  it('equipping a second skin replaces the currently equipped skin for the same target', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);

    const now = Date.now();
    const secondSkinId = await t.run((ctx) =>
      ctx.db.insert('catalogItems', {
        slug: 'avatar-evo-test-skin',
        targetType: 'avatar',
        name: 'Evo Test Skin',
        description: 'Fixture skin for slot-replacement test.',
        itemType: 'skin',
        rarity: 'common',
        planRequired: 'free',
        coinPrice: 0,
        unlockRequirementType: 'none',
        assetUrl: 'asset://test/skin',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      }),
    );
    await t.run((ctx) =>
      ctx.db.insert('userInventory', {
        userId,
        itemId: secondSkinId,
        unlockedAt: now,
        unlockSource: 'admin',
        isEquipped: false,
      }),
    );

    const before = await authenticated.query(api.progress.getProgressOverview);
    expect(before.avatar.equippedItems).toEqual([
      expect.objectContaining({ slug: 'avatar-evo-mint-starter' }),
    ]);

    await expect(
      authenticated.mutation(api.customization.equipAvatarItem, { itemId: secondSkinId }),
    ).resolves.toMatchObject({ equipped: true });

    const after = await authenticated.query(api.progress.getProgressOverview);
    expect(after.avatar.equippedItems).toEqual([
      expect.objectContaining({ slug: 'avatar-evo-test-skin' }),
    ]);
  });

  it('blocks equipping a Pro item without an active Pro plan, and allows it once upgraded', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);
    const proItem = await unlockItemForTest(t, userId, 'avatar-evo-azure-pro');

    await expect(
      authenticated.mutation(api.customization.equipAvatarItem, { itemId: proItem._id }),
    ).rejects.toThrow('PLAN_REQUIRED');

    await setPlanForTest(t, userId, 'pro');

    await expect(
      authenticated.mutation(api.customization.equipAvatarItem, { itemId: proItem._id }),
    ).resolves.toMatchObject({ equipped: true });
  });

  it('rejects equipping an item that has not been unlocked, or through the wrong target mutation', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { authenticated } = await bootstrapUser(t);

    const lockedItem = await t.run((ctx) =>
      ctx.db
        .query('catalogItems')
        .withIndex('by_slug', (builder) => builder.eq('slug', 'avatar-evo-cosmic-max'))
        .unique(),
    );
    await expect(
      authenticated.mutation(api.customization.equipAvatarItem, { itemId: lockedItem!._id }),
    ).rejects.toThrow('ITEM_NOT_UNLOCKED');

    const avatarItem = await t.run((ctx) =>
      ctx.db
        .query('catalogItems')
        .withIndex('by_slug', (builder) => builder.eq('slug', 'avatar-evo-mint-starter'))
        .unique(),
    );
    await expect(
      authenticated.mutation(api.customization.equipPetItem, { itemId: avatarItem!._id }),
    ).rejects.toThrow('CATALOG_ITEM_WRONG_TARGET');
  });

  it('equips an owned pet item and exposes catalog/inventory reads scoped to the current user', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);
    await setPlanForTest(t, userId, 'pro');
    const scarf = await unlockItemForTest(t, userId, 'pet-focus-scarf-pro');

    await expect(t.query(api.customization.getCatalog)).rejects.toThrow('AUTH_REQUIRED');
    const catalog = await authenticated.query(api.customization.getCatalog);
    expect(catalog).toHaveLength(10);

    const inventory = await authenticated.query(api.customization.getInventory);
    expect(inventory.currentPlan).toBe('pro');
    expect(
      inventory.items.find((entry) => entry.item.slug === 'pet-focus-scarf-pro'),
    ).toMatchObject({ unlocked: true, isEquipped: false });

    await expect(
      authenticated.mutation(api.customization.equipPetItem, { itemId: scarf._id }),
    ).resolves.toMatchObject({ equipped: true });

    const homeState = await authenticated.query(api.home.getHomeState);
    expect(homeState.pet.equippedItems).toEqual(
      expect.arrayContaining([expect.objectContaining({ slug: 'pet-focus-scarf-pro' })]),
    );
  });
});
