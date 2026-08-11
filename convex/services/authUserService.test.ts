import { convexTest, modules, schema } from '../../tests/convex/backendTestHarness';
import { upsertAuthUser } from './authUserService';

describe('upsertAuthUser', () => {
  it('preserves the password user creation and verification flows', async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run((ctx) =>
      upsertAuthUser(ctx, {
        existingUserId: null,
        type: 'credentials',
        providerId: 'password',
        profile: { email: ' ADA@Example.Test ', name: 'Ada' },
      }),
    );
    await t.run((ctx) =>
      upsertAuthUser(ctx, {
        existingUserId: userId,
        type: 'verification',
        providerId: 'password',
        profile: { email: 'ADA@example.test', emailVerified: true },
      }),
    );

    await expect(t.run((ctx) => ctx.db.get(userId))).resolves.toMatchObject({
      email: 'ada@example.test',
      name: 'Ada',
      authProvider: 'email',
      emailVerificationTime: expect.any(Number),
    });
  });

  it('creates an Apple user with a private relay email and fallback name', async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run((ctx) =>
      upsertAuthUser(ctx, {
        existingUserId: null,
        type: 'oauth',
        providerId: 'apple',
        profile: {
          email: 'relay@privaterelay.appleid.com',
          emailVerified: true,
          name: null,
        },
      }),
    );

    await expect(t.run((ctx) => ctx.db.get(userId))).resolves.toMatchObject({
      email: 'relay@privaterelay.appleid.com',
      name: 'Explorador Evo',
      authProvider: 'apple',
      emailVerificationTime: expect.any(Number),
    });
  });

  it('links one verified password user without replacing identity or app data', async () => {
    const t = convexTest(schema, modules);
    const passwordUserId = await t.run((ctx) =>
      ctx.db.insert('users', {
        email: 'ada@example.test',
        name: 'Ada original',
        authProvider: 'email',
        externalAuthId: 'legacy-identity-marker',
        emailVerificationTime: 10,
        createdAt: 1,
        updatedAt: 1,
      }),
    );
    await t.run((ctx) =>
      ctx.db.insert('authAccounts', {
        userId: passwordUserId,
        provider: 'password',
        providerAccountId: 'ada@example.test',
        secret: 'test-only-password-hash',
      }),
    );

    const linkedId = await t.run((ctx) =>
      upsertAuthUser(ctx, {
        existingUserId: null,
        type: 'oauth',
        providerId: 'apple',
        profile: { email: 'ADA@example.test', emailVerified: true, name: 'Apple Name' },
      }),
    );

    expect(linkedId).toBe(passwordUserId);
    await t.run((ctx) =>
      ctx.db.insert('authAccounts', {
        userId: linkedId,
        provider: 'apple',
        providerAccountId: 'apple-subject-123',
      }),
    );
    await expect(t.run((ctx) => ctx.db.get(passwordUserId))).resolves.toMatchObject({
      name: 'Ada original',
      authProvider: 'email',
      externalAuthId: 'legacy-identity-marker',
      createdAt: 1,
    });
    await expect(
      t.run((ctx) =>
        ctx.db
          .query('authAccounts')
          .withIndex('userIdAndProvider', (query) => query.eq('userId', passwordUserId))
          .collect(),
      ),
    ).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ provider: 'password', userId: passwordUserId }),
        expect.objectContaining({ provider: 'apple', userId: passwordUserId }),
      ]),
    );
  });

  it('preserves the stored name when Apple omits it on returning sign-in', async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run((ctx) =>
      ctx.db.insert('users', {
        email: 'ada@example.test',
        name: 'Ada Lovelace',
        authProvider: 'apple',
        emailVerificationTime: 10,
        createdAt: 1,
        updatedAt: 1,
      }),
    );

    await t.run((ctx) =>
      upsertAuthUser(ctx, {
        existingUserId: userId,
        type: 'oauth',
        providerId: 'apple',
        profile: { email: 'ada@example.test', emailVerified: true, name: null },
      }),
    );
    expect((await t.run((ctx) => ctx.db.get(userId)))?.name).toBe('Ada Lovelace');
  });

  it('rejects unverified, ambiguous, and deleted-account linking', async () => {
    const unverified = convexTest(schema, modules);
    await expect(
      unverified.run((ctx) =>
        upsertAuthUser(ctx, {
          existingUserId: null,
          type: 'oauth',
          providerId: 'apple',
          profile: { email: 'ada@example.test', emailVerified: false },
        }),
      ),
    ).rejects.toThrow('Apple did not return a verified email.');

    const ambiguous = convexTest(schema, modules);
    await ambiguous.run(async (ctx) => {
      for (const name of ['Ada One', 'Ada Two']) {
        await ctx.db.insert('users', {
          email: 'ada@example.test',
          name,
          authProvider: 'email',
          emailVerificationTime: 10,
          createdAt: 1,
          updatedAt: 1,
        });
      }
    });
    await expect(
      ambiguous.run((ctx) =>
        upsertAuthUser(ctx, {
          existingUserId: null,
          type: 'oauth',
          providerId: 'apple',
          profile: { email: 'ada@example.test', emailVerified: true },
        }),
      ),
    ).rejects.toThrow('Account linking is ambiguous.');

    const deleted = convexTest(schema, modules);
    const deletedUserId = await deleted.run((ctx) =>
      ctx.db.insert('users', {
        email: 'deleted@example.test',
        name: 'Deleted',
        authProvider: 'apple',
        emailVerificationTime: 10,
        createdAt: 1,
        updatedAt: 1,
        deletedAt: 2,
      }),
    );
    await expect(
      deleted.run((ctx) =>
        upsertAuthUser(ctx, {
          existingUserId: deletedUserId,
          type: 'oauth',
          providerId: 'apple',
          profile: { email: 'deleted@example.test', emailVerified: true },
        }),
      ),
    ).rejects.toThrow('Account is unavailable.');
  });
});
