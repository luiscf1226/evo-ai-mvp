import {
  api,
  internal,
  convexTest,
  schema,
  modules,
  insertUser,
  bootstrapUser,
  insertMorningMissions,
} from '../../tests/convex/backendTestHarness';

describe('Convex backend: AI', () => {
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
});
