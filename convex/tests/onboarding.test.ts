import {
  api,
  internal,
  convexTest,
  schema,
  modules,
  insertUser,
  bootstrapUser,
  createOnboardingPlan,
  previewPlan,
} from '../../tests/convex/backendTestHarness';

describe('Convex backend: onboarding', () => {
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
});
