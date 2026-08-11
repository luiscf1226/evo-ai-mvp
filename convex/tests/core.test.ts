import {
  api,
  internal,
  convexTest,
  schema,
  modules,
  insertUser,
  bootstrapUser,
} from '../../tests/convex/backendTestHarness';

describe('Convex backend: core', () => {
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
    await expect(authenticated.query(api.users.getSessionState)).resolves.toMatchObject({
      userId: expect.any(String),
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

  it('falls back to UTC instead of persisting a device timezone Intl cannot resolve', async () => {
    // A stored timezone that isn't valid IANA data would crash calendar, home,
    // and check-in queries on every load for this user, forever — every
    // date-scoped query throws rather than silently bucketing missions into
    // the wrong day. `ensureCurrentUser` only writes the profile once, so it
    // must reject the bad value up front instead of leaving it to be caught later.
    const t = convexTest(schema, modules);
    const userId = await insertUser(t);
    const authenticated = t.withIdentity({ subject: userId });

    await authenticated.mutation(api.users.ensureCurrentUser, { timezone: 'GMT+0530' });

    const profile = await t.run((ctx) =>
      ctx.db
        .query('profiles')
        .withIndex('by_userId', (query) => query.eq('userId', userId))
        .unique(),
    );
    expect(profile?.timezone).toBe('UTC');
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
      profileVisibility: 'public',
      leaderboardVisible: true,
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

  it('syncs RevenueCat metadata from the client but only webhooks may elevate plan tier', async () => {
    const t = convexTest(schema, modules);
    const { authenticated, userId } = await bootstrapUser(t);

    await expect(
      authenticated.mutation(api.subscriptions.syncFromRevenueCat, {
        entitlementIds: ['pro'],
        productId: 'evo_pro_monthly',
        store: 'APP_STORE',
        purchasedAtMs: 1_000,
        expirationAtMs: 2_000,
      }),
    ).resolves.toEqual({ plan: 'free', status: 'active' });

    await expect(authenticated.query(api.subscriptions.getEntitlements)).resolves.toMatchObject({
      plan: 'free',
    });

    await expect(
      t.mutation(internal.subscriptions.applyRevenueCatWebhook, {
        payload: {
          event: {
            id: 'evt_pro',
            type: 'INITIAL_PURCHASE',
            app_user_id: userId,
            entitlement_ids: ['pro'],
            product_id: 'evo_pro_monthly',
            event_timestamp_ms: 1_500,
          },
        },
      }),
    ).resolves.toMatchObject({ applied: true, plan: 'pro', status: 'active' });

    await expect(authenticated.query(api.subscriptions.getEntitlements)).resolves.toMatchObject({
      plan: 'pro',
    });

    await expect(
      t.mutation(internal.subscriptions.applyRevenueCatWebhook, {
        payload: {
          event: {
            id: 'evt_expire',
            type: 'EXPIRATION',
            app_user_id: userId,
            entitlement_ids: ['pro'],
            product_id: 'evo_pro_monthly',
            event_timestamp_ms: 2_500,
          },
        },
      }),
    ).resolves.toMatchObject({ applied: true, plan: 'free', status: 'expired' });

    await expect(authenticated.query(api.subscriptions.getEntitlements)).resolves.toMatchObject({
      plan: 'free',
    });
  });

  it('returns the plan catalog and gates setDevPlan behind ALLOW_PLAN_OVERRIDE', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);

    await expect(authenticated.query(api.subscriptions.getPlanCatalog)).resolves.toMatchObject({
      free: { aiActions: { allowance: 20, period: 'month' }, petMessages: { period: 'week' } },
      pro: { aiActions: { allowance: 120, period: 'month' }, petMessages: { period: 'month' } },
      max: { aiActions: { allowance: 400, period: 'month' }, petMessages: { period: 'month' } },
    });

    await expect(
      authenticated.mutation(api.subscriptions.setDevPlan, { plan: 'pro' }),
    ).rejects.toThrow('DEV_PLAN_OVERRIDE_DISABLED');

    const original = process.env.ALLOW_PLAN_OVERRIDE;
    process.env.ALLOW_PLAN_OVERRIDE = 'true';
    try {
      await expect(
        authenticated.mutation(api.subscriptions.setDevPlan, { plan: 'pro' }),
      ).resolves.toEqual({ plan: 'pro' });
      await expect(authenticated.query(api.subscriptions.getEntitlements)).resolves.toMatchObject({
        plan: 'pro',
      });
    } finally {
      process.env.ALLOW_PLAN_OVERRIDE = original;
    }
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
      resetsAt: expect.any(Number),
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

  it('persists notification preferences and reminder times with safe defaults', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);

    await expect(t.query(api.notifications.getPreferences)).rejects.toThrow('AUTH_REQUIRED');
    await expect(authenticated.query(api.notifications.getPreferences)).resolves.toEqual({
      enabled: false,
      morningCheckIn: true,
      pendingMissions: false,
      nightReflection: true,
      streakRisk: false,
      rewardUnlocked: false,
      weeklySummary: false,
      scheduledMissions: false,
      timezone: 'America/Tegucigalpa',
      morningReminderTime: '08:00',
      nightReminderTime: '21:00',
    });

    await expect(
      authenticated.mutation(api.notifications.updatePreferences, {
        enabled: true,
        morningCheckIn: true,
        pendingMissions: true,
        nightReflection: false,
        streakRisk: true,
        rewardUnlocked: true,
        weeklySummary: false,
        morningReminderTime: '07:15',
        nightReminderTime: '22:05',
      }),
    ).resolves.toEqual({ updatedAt: expect.any(Number) });

    await expect(authenticated.query(api.notifications.getPreferences)).resolves.toMatchObject({
      enabled: true,
      pendingMissions: true,
      nightReflection: false,
      timezone: 'America/Tegucigalpa',
      morningReminderTime: '07:15',
      nightReminderTime: '22:05',
    });
    const records = await t.run(async (ctx) => ({
      preferences: await ctx.db
        .query('notificationPreferences')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
      profile: await ctx.db
        .query('profiles')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
    }));
    expect(records.preferences).toMatchObject({ userId, enabled: true, streakRisk: true });
    expect(records.profile).toMatchObject({
      morningReminderTime: '07:15',
      nightReminderTime: '22:05',
    });
  });

  it('registers only valid Expo push tokens and filters internal delivery by preference', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);
    const token = 'ExponentPushToken[test_device_123]';

    await expect(
      authenticated.mutation(api.notifications.registerPushToken, {
        token: 'not-a-token',
        platform: 'ios',
      }),
    ).rejects.toThrow('INVALID_PUSH_TOKEN');
    await expect(
      authenticated.mutation(api.notifications.registerPushToken, {
        token,
        platform: 'ios',
        deviceName: ' Test phone ',
      }),
    ).resolves.toEqual({ registered: true });
    await expect(
      authenticated.mutation(api.notifications.registerPushToken, {
        token,
        platform: 'android',
      }),
    ).resolves.toEqual({ registered: false });

    await expect(
      t.query(internal.notifications.getDeliveryTargets, {
        userId,
        type: 'morning_checkin',
      }),
    ).resolves.toEqual([]);
    await authenticated.mutation(api.notifications.updatePreferences, {
      enabled: true,
      morningCheckIn: true,
      pendingMissions: false,
      nightReflection: true,
      streakRisk: false,
      rewardUnlocked: false,
      weeklySummary: false,
      morningReminderTime: '08:00',
      nightReminderTime: '21:00',
    });
    await expect(
      t.query(internal.notifications.getDeliveryTargets, {
        userId,
        type: 'morning_checkin',
      }),
    ).resolves.toEqual([token]);
    await expect(
      t.query(internal.notifications.getDeliveryTargets, {
        userId,
        type: 'pending_missions',
      }),
    ).resolves.toEqual([]);

    await expect(
      authenticated.mutation(api.notifications.removePushToken, { token }),
    ).resolves.toEqual({ removed: true });
    await expect(
      authenticated.mutation(api.notifications.removePushToken, { token }),
    ).resolves.toEqual({ removed: false });
  });

  it('claims delivery slots once per type/day and respects the reminder cap', async () => {
    const t = convexTest(schema, modules);
    const { userId } = await bootstrapUser(t);

    await expect(
      t.mutation(internal.notifications.claimDeliverySlot, {
        userId,
        type: 'pending_missions',
        dayKey: '2026-08-09',
        enforceDailyCap: true,
      }),
    ).resolves.toEqual({ claimed: true });
    await expect(
      t.mutation(internal.notifications.claimDeliverySlot, {
        userId,
        type: 'pending_missions',
        dayKey: '2026-08-09',
        enforceDailyCap: true,
      }),
    ).resolves.toEqual({ claimed: false });

    await expect(
      t.mutation(internal.notifications.claimDeliverySlot, {
        userId,
        type: 'streak_risk',
        dayKey: '2026-08-09',
        enforceDailyCap: true,
      }),
    ).resolves.toEqual({ claimed: true });
    await expect(
      t.mutation(internal.notifications.claimDeliverySlot, {
        userId,
        type: 'weekly_summary',
        dayKey: '2026-08-09',
        enforceDailyCap: true,
      }),
    ).resolves.toEqual({ claimed: true });
    await expect(
      t.mutation(internal.notifications.claimDeliverySlot, {
        userId,
        type: 'morning_checkin',
        dayKey: '2026-08-09',
        enforceDailyCap: true,
      }),
    ).resolves.toEqual({ claimed: false });

    await expect(
      t.mutation(internal.notifications.claimDeliverySlot, {
        userId,
        type: 'reward_unlocked',
        dayKey: '2026-08-09',
        enforceDailyCap: false,
      }),
    ).resolves.toEqual({ claimed: true });
  });

  it('lists afternoon pending-mission candidates only when preference and work remain', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);
    const afternoon = Date.parse('2026-08-09T20:30:00.000Z'); // 14:30 America/Tegucigalpa (UTC-6)

    await authenticated.mutation(api.notifications.updatePreferences, {
      enabled: true,
      morningCheckIn: true,
      pendingMissions: true,
      nightReflection: true,
      streakRisk: false,
      rewardUnlocked: false,
      weeklySummary: false,
      morningReminderTime: '08:00',
      nightReminderTime: '21:00',
    });

    await expect(
      t.query(internal.notifications.listReminderCandidates, { now: afternoon }),
    ).resolves.toEqual([]);

    await t.run(async (ctx) => {
      await ctx.db.insert('missions', {
        userId,
        title: 'Camina diez minutos',
        description: 'Sal y toma aire.',
        date: Date.parse('2026-08-09T06:00:00.000Z'),
        estimatedMinutes: 10,
        difficulty: 'easy',
        importance: 'high',
        xpReward: 20,
        coinReward: 4,
        status: 'active_today',
        source: 'manual',
        createdAt: afternoon,
        updatedAt: afternoon,
      });
    });

    await expect(
      t.query(internal.notifications.listReminderCandidates, { now: afternoon }),
    ).resolves.toEqual([
      expect.objectContaining({
        userId,
        type: 'pending_missions',
        dayKey: '2026-08-09',
      }),
    ]);
  });

  it('rejects invalid notification times without partially updating preferences', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);

    await expect(
      authenticated.mutation(api.notifications.updatePreferences, {
        enabled: true,
        morningCheckIn: true,
        pendingMissions: false,
        nightReflection: true,
        streakRisk: false,
        rewardUnlocked: false,
        weeklySummary: false,
        morningReminderTime: '7:00',
        nightReminderTime: '25:00',
      }),
    ).rejects.toThrow('INVALID_REMINDER_TIME');
    await expect(authenticated.query(api.notifications.getPreferences)).resolves.toMatchObject({
      enabled: false,
      morningReminderTime: '08:00',
      nightReminderTime: '21:00',
    });
  });
});
