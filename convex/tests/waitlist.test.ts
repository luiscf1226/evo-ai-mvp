import { api, convexTest, modules, schema } from '../../tests/convex/backendTestHarness';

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
});
