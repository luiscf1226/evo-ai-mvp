import {
  api,
  internal,
  convexTest,
  schema,
  modules,
  insertUser,
  bootstrapUser,
  setPlanForTest,
} from '../../tests/convex/backendTestHarness';
import { getUsagePeriodEnd } from '../lib/timeWindows';

describe('Convex backend: dashboard', () => {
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
        lastActivityDate: now,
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
      'Baja prioridad B',
    ]);
    expect(state.nextReward).toMatchObject({
      item: { slug: 'pet-steady-star-streak-3' },
      requirementType: 'streak',
      current: 2,
      required: 3,
      progressPercent: 67,
    });
    expect(state.usage).toEqual({
      aiRemaining: 3,
      period: 'week',
      resetsAt: getUsagePeriodEnd(now, 'week', 'America/Tegucigalpa'),
    });
    expect(state.petMessage).toContain('Llevas 2 días avanzando');
    expect(JSON.stringify(state)).not.toContain('Grace');
    expect(usageAfter).toEqual(usageBefore);
  });

  it('binds usage.period to the tighter of the two AI quotas per plan', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const now = Date.now();

    const { authenticated: freeUser } = await bootstrapUser(t);
    const freeState = await freeUser.query(api.home.getHomeState);
    expect(freeState.usage).toEqual({
      aiRemaining: 5,
      period: 'week',
      resetsAt: getUsagePeriodEnd(now, 'week', 'America/Tegucigalpa'),
    });

    const { userId: proUserId, authenticated: proUser } = await bootstrapUser(t);
    await setPlanForTest(t, proUserId, 'pro');
    const proState = await proUser.query(api.home.getHomeState);
    expect(proState.usage).toEqual({
      aiRemaining: 60,
      period: 'month',
      resetsAt: getUsagePeriodEnd(now, 'month', 'America/Tegucigalpa'),
    });

    const { userId: maxUserId, authenticated: maxUser } = await bootstrapUser(t);
    await setPlanForTest(t, maxUserId, 'max');
    const maxState = await maxUser.query(api.home.getHomeState);
    expect(maxState.usage).toEqual({
      aiRemaining: 200,
      period: 'month',
      resetsAt: getUsagePeriodEnd(now, 'month', 'America/Tegucigalpa'),
    });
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
        lastActivityDate: Date.now(),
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
});
