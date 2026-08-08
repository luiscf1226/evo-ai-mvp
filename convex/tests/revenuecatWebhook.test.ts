/**
 * HTTP-level hardening for the RevenueCat webhook (#92): a forged Authorization header must
 * be rejected, and a replayed or out-of-order event must never re-apply or downgrade state.
 */
import { bootstrapUser, convexTest, modules, schema } from '../../tests/convex/backendTestHarness';

function webhookRequestInit(body: unknown, authorization?: string): RequestInit {
  return {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(authorization !== undefined ? { Authorization: authorization } : {}),
    },
    body: JSON.stringify(body),
  };
}

describe('RevenueCat webhook endpoint', () => {
  const originalSecret = process.env.REVENUECAT_WEBHOOK_AUTH;

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.REVENUECAT_WEBHOOK_AUTH;
    else process.env.REVENUECAT_WEBHOOK_AUTH = originalSecret;
  });

  it('returns 503 when the webhook secret is not configured', async () => {
    delete process.env.REVENUECAT_WEBHOOK_AUTH;
    const t = convexTest(schema, modules);
    const response = await t.fetch('/revenuecat/webhook', webhookRequestInit({}, 'anything'));
    expect(response.status).toBe(503);
  });

  it('rejects a forged authorization header', async () => {
    process.env.REVENUECAT_WEBHOOK_AUTH = 'correct-secret';
    const t = convexTest(schema, modules);
    const response = await t.fetch(
      '/revenuecat/webhook',
      webhookRequestInit({ event: { type: 'INITIAL_PURCHASE' } }, 'wrong-secret'),
    );
    expect(response.status).toBe(401);
  });

  it('applies the first delivery and no-ops an exact replay of the same event id', async () => {
    process.env.REVENUECAT_WEBHOOK_AUTH = 'correct-secret';
    const t = convexTest(schema, modules);
    const { userId } = await bootstrapUser(t);

    const payload = {
      event: {
        id: 'evt_123',
        type: 'INITIAL_PURCHASE',
        app_user_id: userId,
        entitlement_ids: ['pro'],
        product_id: 'evo_pro_monthly',
        event_timestamp_ms: 1_000,
      },
    };

    const first = await t.fetch(
      '/revenuecat/webhook',
      webhookRequestInit(payload, 'correct-secret'),
    );
    expect(first.status).toBe(200);

    const subscriptionAfterFirst = await t.run((ctx) =>
      ctx.db
        .query('subscriptions')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
    );
    expect(subscriptionAfterFirst).toMatchObject({
      plan: 'pro',
      lastRevenueCatEventId: 'evt_123',
    });

    // A retried delivery of the exact same event must not crash and must not re-apply.
    const replay = await t.fetch(
      '/revenuecat/webhook',
      webhookRequestInit(payload, 'correct-secret'),
    );
    expect(replay.status).toBe(200);

    const subscriptionAfterReplay = await t.run((ctx) =>
      ctx.db
        .query('subscriptions')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
    );
    expect(subscriptionAfterReplay?.updatedAt).toBe(subscriptionAfterFirst?.updatedAt);
  });

  it('ignores a stale event delivered out of order and does not downgrade the plan', async () => {
    process.env.REVENUECAT_WEBHOOK_AUTH = 'correct-secret';
    const t = convexTest(schema, modules);
    const { userId } = await bootstrapUser(t);

    await t.fetch(
      '/revenuecat/webhook',
      webhookRequestInit(
        {
          event: {
            id: 'evt_new',
            type: 'INITIAL_PURCHASE',
            app_user_id: userId,
            entitlement_ids: ['max'],
            event_timestamp_ms: 2_000,
          },
        },
        'correct-secret',
      ),
    );

    // Arrives late, timestamped before the event already applied — must be ignored even
    // though its type would otherwise revoke the subscription.
    await t.fetch(
      '/revenuecat/webhook',
      webhookRequestInit(
        {
          event: {
            id: 'evt_old',
            type: 'CANCELLATION',
            app_user_id: userId,
            entitlement_ids: ['max'],
            event_timestamp_ms: 1_000,
          },
        },
        'correct-secret',
      ),
    );

    const subscription = await t.run((ctx) =>
      ctx.db
        .query('subscriptions')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
    );
    expect(subscription).toMatchObject({ plan: 'max', status: 'active' });
  });

  it('no-ops an unrecognized entitlement id without crashing or downgrading', async () => {
    process.env.REVENUECAT_WEBHOOK_AUTH = 'correct-secret';
    const t = convexTest(schema, modules);
    const { userId } = await bootstrapUser(t);

    await t.fetch(
      '/revenuecat/webhook',
      webhookRequestInit(
        {
          event: {
            id: 'evt_pro',
            type: 'INITIAL_PURCHASE',
            app_user_id: userId,
            entitlement_ids: ['pro'],
            event_timestamp_ms: 1_000,
          },
        },
        'correct-secret',
      ),
    );

    const response = await t.fetch(
      '/revenuecat/webhook',
      webhookRequestInit(
        {
          event: {
            id: 'evt_unknown',
            type: 'PRODUCT_CHANGE',
            app_user_id: userId,
            entitlement_ids: ['some_future_entitlement'],
            event_timestamp_ms: 2_000,
          },
        },
        'correct-secret',
      ),
    );
    expect(response.status).toBe(200);

    const subscription = await t.run((ctx) =>
      ctx.db
        .query('subscriptions')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
    );
    expect(subscription).toMatchObject({ plan: 'pro', lastRevenueCatEventId: 'evt_pro' });
  });
});
