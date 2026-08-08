import { api, convexTest, modules, schema } from '../../tests/convex/backendTestHarness';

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
  });
});
