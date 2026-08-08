/**
 * Release security regression suite for #92. Complements the webhook-focused tests in
 * revenuecatWebhook.test.ts and the privacy/account-deletion coverage from #32.
 */
import {
  api,
  bootstrapUser,
  convexTest,
  insertMorningMissions,
  insertUser,
  internal,
  modules,
  schema,
} from '../../tests/convex/backendTestHarness';

describe('Security audit regressions (#92)', () => {
  const originalSecret = process.env.REVENUECAT_WEBHOOK_AUTH;

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.REVENUECAT_WEBHOOK_AUTH;
    else process.env.REVENUECAT_WEBHOOK_AUTH = originalSecret;
  });

  it('rejects cross-user reads and mutations on goals, missions, and conversations', async () => {
    const t = convexTest(schema, modules);
    const owner = await bootstrapUser(t);
    const intruderUserId = await insertUser(t, 'Intruder');
    const intruder = t.withIdentity({ subject: intruderUserId });
    await intruder.mutation(api.users.ensureCurrentUser, { timezone: 'UTC' });

    await owner.authenticated.mutation(api.onboarding.saveSelectedAreas, {
      selectedAreas: ['personal_growth', 'career_studies'],
    });
    const goal = await owner.authenticated.mutation(api.onboarding.createDraftGoal, {
      goalText: 'Terminar el proyecto antes del viernes con calma.',
    });
    const missionIds = await insertMorningMissions(t, owner.userId, [15]);
    const missionId = missionIds[0]!;
    const conversation = await owner.authenticated.mutation(api.conversations.createConversation, {
      type: 'coach',
    });

    await expect(intruder.mutation(api.missions.completeMission, { missionId })).rejects.toThrow(
      'MISSION_NOT_FOUND',
    );
    await expect(
      intruder.mutation(api.conversations.saveMessage, {
        conversationId: conversation._id,
        content: 'Mensaje ajeno',
      }),
    ).rejects.toThrow('CONVERSATION_NOT_FOUND');
    await expect(
      intruder.query(api.conversations.getConversationMessages, {
        conversationId: conversation._id,
      }),
    ).rejects.toThrow('CONVERSATION_NOT_FOUND');
    await expect(
      intruder.query(api.goals.getGoalProgress, { goalId: goal.goalId }),
    ).rejects.toThrow('GOAL_NOT_FOUND');
  });

  it('blocks a forged client RevenueCat sync from elevating plan tier', async () => {
    const t = convexTest(schema, modules);
    const { authenticated, userId } = await bootstrapUser(t);

    await expect(
      authenticated.mutation(api.subscriptions.syncFromRevenueCat, {
        entitlementIds: ['max'],
        productId: 'evo_max_monthly',
      }),
    ).resolves.toEqual({ plan: 'free', status: 'active' });

    await expect(authenticated.query(api.subscriptions.getEntitlements)).resolves.toMatchObject({
      plan: 'free',
    });

    await expect(
      t.mutation(internal.subscriptions.applyRevenueCatWebhook, {
        payload: {
          event: {
            id: 'evt_max',
            type: 'INITIAL_PURCHASE',
            app_user_id: userId,
            entitlement_ids: ['max'],
            event_timestamp_ms: 1_000,
          },
        },
      }),
    ).resolves.toMatchObject({ applied: true, plan: 'max', status: 'active' });
  });

  it('does not count failed AI usage against monthly credits', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);

    const reservation = await t.mutation(internal.usageLimits.reserveAIUsage, {
      userId,
      actionType: 'coach_message',
      requestId: 'failed-coach-request',
      modelUsed: 'mock',
    });
    await t.mutation(internal.usageLimits.finalizeAIUsage, {
      userId,
      usageId: reservation.usageId,
      status: 'failed',
      modelUsed: 'mock',
      inputTokenEstimate: 0,
      outputTokenEstimate: 0,
      costEstimate: 0,
      errorCode: 'AI_PROVIDER_ERROR',
    });

    await expect(authenticated.query(api.usageLimits.getUsageSummary, {})).resolves.toMatchObject({
      credits: { used: 0, remaining: 20 },
    });
  });

  it('enforces per-user AI burst rate limits before monthly quotas bind', async () => {
    const t = convexTest(schema, modules);
    const { userId } = await bootstrapUser(t);
    const now = Date.now();

    await t.run(async (ctx) => {
      await ctx.db.patch(userId, { createdAt: now - 60_000 });
      for (let index = 0; index < 5; index += 1) {
        await ctx.db.insert('aiUsage', {
          userId,
          actionType: 'weekly_summary',
          status: 'succeeded',
          creditCost: 3,
          requestId: `burst-${index}`,
          modelUsed: 'mock',
          inputTokenEstimate: 1,
          outputTokenEstimate: 1,
          costEstimate: 0,
          createdAt: now - index * 100,
        });
      }
    });

    await expect(
      t.mutation(internal.usageLimits.reserveAIUsage, {
        userId,
        actionType: 'weekly_summary',
        requestId: 'burst-over-limit',
        modelUsed: 'mock',
      }),
    ).rejects.toThrow('AI_RATE_LIMIT_EXCEEDED');
  });

  it('rejects a forged RevenueCat webhook authorization header', async () => {
    process.env.REVENUECAT_WEBHOOK_AUTH = 'correct-secret';
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);

    const response = await t.fetch('/revenuecat/webhook', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        Authorization: 'forged-secret',
      },
      body: JSON.stringify({
        event: {
          id: 'evt_forged',
          type: 'INITIAL_PURCHASE',
          app_user_id: userId,
          entitlement_ids: ['max'],
          event_timestamp_ms: 1_000,
        },
      }),
    });
    expect(response.status).toBe(401);

    await expect(authenticated.query(api.subscriptions.getEntitlements)).resolves.toMatchObject({
      plan: 'free',
    });
  });
});
