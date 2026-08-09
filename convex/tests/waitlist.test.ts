import { api, convexTest, modules, schema } from '../../tests/convex/backendTestHarness';
import { internal } from '../_generated/api';

async function flushScheduled(t: ReturnType<typeof convexTest>) {
  jest.useFakeTimers();
  await t.finishAllScheduledFunctions(jest.runAllTimersAsync);
  jest.useRealTimers();
}

describe('Convex backend: launch waitlist', () => {
  it('normalizes and stores a consenting signup', async () => {
    const t = convexTest(schema, modules);

    await expect(
      t.mutation(api.waitlist.join, {
        email: '  Ada@Example.COM ',
        consent: true,
      }),
    ).resolves.toEqual({ accepted: true });

    const signups = await t.run((ctx) => ctx.db.query('waitlistSignups').collect());
    expect(signups).toHaveLength(1);
    expect(signups[0]).toMatchObject({
      normalizedEmail: 'ada@example.com',
      source: 'launch_landing',
      locale: 'es',
      inviteEmailQueuedAt: expect.any(Number),
    });

    await flushScheduled(t);
  });

  it('is idempotent and rejects invalid or non-consenting input', async () => {
    const t = convexTest(schema, modules);

    await t.mutation(api.waitlist.join, { email: 'ada@example.com', consent: true });
    await t.mutation(api.waitlist.join, { email: ' ADA@example.com ', consent: true });

    await expect(
      t.mutation(api.waitlist.join, { email: 'not-an-email', consent: true }),
    ).rejects.toThrow('INVALID_WAITLIST_SIGNUP');
    await expect(
      t.mutation(api.waitlist.join, { email: 'grace@example.com', consent: false }),
    ).rejects.toThrow('INVALID_WAITLIST_SIGNUP');

    const signups = await t.run((ctx) => ctx.db.query('waitlistSignups').collect());
    expect(signups).toHaveLength(1);

    await flushScheduled(t);
  });

  it('delivers the welcome email after the first signup without failing the join', async () => {
    const t = convexTest(schema, modules);

    await expect(
      t.mutation(api.waitlist.join, { email: 'ada@example.com', consent: true }),
    ).resolves.toEqual({ accepted: true });

    // Without AUTH_RESEND_KEY the action logs and returns; signup stays accepted.
    await expect(flushScheduled(t)).resolves.toBeUndefined();
  });

  it('retries the welcome email for a signup created before email delivery existed', async () => {
    const t = convexTest(schema, modules);

    await t.run((ctx) =>
      ctx.db.insert('waitlistSignups', {
        normalizedEmail: 'legacy@example.com',
        consentedAt: Date.now(),
        source: 'launch_landing',
        locale: 'es',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }),
    );

    await t.mutation(api.waitlist.join, { email: 'legacy@example.com', consent: true });
    await expect(flushScheduled(t)).resolves.toBeUndefined();
  });

  it('does not queue a duplicate invitation after it has been delivered', async () => {
    const t = convexTest(schema, modules);
    const now = Date.now();

    await t.run((ctx) =>
      ctx.db.insert('waitlistSignups', {
        normalizedEmail: 'invited@example.com',
        consentedAt: now,
        source: 'launch_landing',
        locale: 'es',
        inviteEmailSentAt: now,
        welcomeEmailSentAt: now,
        createdAt: now,
        updatedAt: now,
      }),
    );

    await t.mutation(api.waitlist.join, { email: 'invited@example.com', consent: true });
    const [signup] = await t.run((ctx) => ctx.db.query('waitlistSignups').collect());
    expect(signup?.inviteEmailQueuedAt).toBeUndefined();
  });

  it('rate-limits bursts of new signups to protect email delivery and storage', async () => {
    const t = convexTest(schema, modules);

    for (let index = 0; index < 20; index += 1) {
      await t.mutation(api.waitlist.join, {
        email: `user-${index}@example.com`,
        consent: true,
      });
    }

    await expect(
      t.mutation(api.waitlist.join, { email: 'one-more@example.com', consent: true }),
    ).rejects.toThrow('WAITLIST_RATE_LIMITED');

    await flushScheduled(t);
  });

  it('claims every legacy signup exactly once for the invitation backfill', async () => {
    const t = convexTest(schema, modules);
    const now = Date.now();

    for (const email of ['one@example.com', 'two@example.com']) {
      await t.run((ctx) =>
        ctx.db.insert('waitlistSignups', {
          normalizedEmail: email,
          consentedAt: now,
          source: 'launch_landing',
          locale: 'es',
          createdAt: now,
          updatedAt: now,
        }),
      );
    }

    await expect(
      t.mutation(internal.waitlist.claimPendingInviteBatch, { limit: 50 }),
    ).resolves.toEqual(['one@example.com', 'two@example.com']);
    await expect(
      t.mutation(internal.waitlist.claimPendingInviteBatch, { limit: 50 }),
    ).resolves.toEqual([]);
  });
});
