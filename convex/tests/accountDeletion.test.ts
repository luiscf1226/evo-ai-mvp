import {
  api,
  bootstrapUser,
  convexTest,
  insertUser,
  internal,
  modules,
  schema,
  setPlanForTest,
  unlockItemForTest,
} from '../../tests/convex/backendTestHarness';

describe('Convex backend: account deletion', () => {
  it('requires authentication', async () => {
    const t = convexTest(schema, modules);
    await expect(t.mutation(api.accountDeletion.deleteAccount, {})).rejects.toThrow(
      'AUTH_REQUIRED',
    );
  });

  it('rejects deleting an already-deleted account', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);
    await authenticated.mutation(api.accountDeletion.deleteAccount, {});
    await expect(authenticated.mutation(api.accountDeletion.deleteAccount, {})).rejects.toThrow(
      'USER_NOT_FOUND',
    );
  });

  it('prevents a still-authenticated session from resurrecting a deleted account', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);
    await authenticated.mutation(api.accountDeletion.deleteAccount, {});

    await expect(
      authenticated.mutation(api.users.ensureCurrentUser, { timezone: 'UTC' }),
    ).rejects.toThrow('ACCOUNT_DELETED');

    const profile = await t.run((ctx) =>
      ctx.db
        .query('profiles')
        .withIndex('by_userId', (b) => b.eq('userId', userId))
        .unique(),
    );
    expect(profile).toBeNull();
  });

  it('deletes auth credentials and sessions so the account cannot keep signing in', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);

    const { accountId, sessionId } = await t.run(async (ctx) => {
      const accountId = await ctx.db.insert('authAccounts', {
        userId,
        provider: 'password',
        providerAccountId: 'ada@example.test',
        secret: 'hashed-secret',
      });
      await ctx.db.insert('authVerificationCodes', {
        accountId,
        provider: 'password',
        code: '123456',
        expirationTime: Date.now() + 60_000,
      });
      const sessionId = await ctx.db.insert('authSessions', {
        userId,
        expirationTime: Date.now() + 60_000,
      });
      await ctx.db.insert('authRefreshTokens', {
        sessionId,
        expirationTime: Date.now() + 60_000,
      });
      return { accountId, sessionId };
    });

    await authenticated.mutation(api.accountDeletion.deleteAccount, {});

    const remaining = await t.run(async (ctx) => ({
      accounts: await ctx.db
        .query('authAccounts')
        .withIndex('userIdAndProvider', (b) => b.eq('userId', userId))
        .collect(),
      codes: await ctx.db
        .query('authVerificationCodes')
        .withIndex('accountId', (b) => b.eq('accountId', accountId))
        .collect(),
      sessions: await ctx.db
        .query('authSessions')
        .withIndex('userId', (b) => b.eq('userId', userId))
        .collect(),
      refreshTokens: await ctx.db
        .query('authRefreshTokens')
        .withIndex('sessionId', (b) => b.eq('sessionId', sessionId))
        .collect(),
    }));

    expect(remaining.accounts).toEqual([]);
    expect(remaining.codes).toEqual([]);
    expect(remaining.sessions).toEqual([]);
    expect(remaining.refreshTokens).toEqual([]);
  });

  it('cascades a hard delete across every owned table, preserves the global catalog, and leaves other users untouched', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);
    await unlockItemForTest(t, userId, 'avatar-focus-glow-level-2');

    const conversation = await authenticated.mutation(api.conversations.createConversation, {
      type: 'coach',
    });
    await authenticated.mutation(api.conversations.saveMessage, {
      conversationId: conversation._id,
      content: 'Hola Evo',
    });
    await authenticated.mutation(api.feedback.submitFeedback, {
      category: 'bug',
      message: 'Delete me with the account',
      appVersion: '0.1.0',
      platform: 'ios',
      appEnv: 'development',
      clientRequestId: 'fb-delete-cascade-01',
    });

    // A second user with its own data proves the deletion cascade is scoped.
    const { userId: otherUserId } = await bootstrapUser(t);

    const catalogCountBefore = await t.run((ctx) => ctx.db.query('catalogItems').collect());

    await expect(
      authenticated.mutation(api.accountDeletion.deleteAccount, {}),
    ).resolves.toMatchObject({ deletedAt: expect.any(Number) });

    const remaining = await t.run(async (ctx) => ({
      profile: await ctx.db
        .query('profiles')
        .withIndex('by_userId', (b) => b.eq('userId', userId))
        .unique(),
      messages: await ctx.db
        .query('messages')
        .withIndex('by_userId', (b) => b.eq('userId', userId))
        .collect(),
      feedbackReports: await ctx.db
        .query('feedbackReports')
        .withIndex('by_userId', (b) => b.eq('userId', userId))
        .collect(),
      conversations: await ctx.db
        .query('conversations')
        .withIndex('by_userId', (b) => b.eq('userId', userId))
        .collect(),
      inventory: await ctx.db
        .query('userInventory')
        .withIndex('by_userId', (b) => b.eq('userId', userId))
        .collect(),
      progress: await ctx.db
        .query('userProgress')
        .withIndex('by_userId', (b) => b.eq('userId', userId))
        .unique(),
      subscription: await ctx.db
        .query('subscriptions')
        .withIndex('by_userId', (b) => b.eq('userId', userId))
        .unique(),
      avatarState: await ctx.db
        .query('avatarStates')
        .withIndex('by_userId', (b) => b.eq('userId', userId))
        .unique(),
      petState: await ctx.db
        .query('petStates')
        .withIndex('by_userId', (b) => b.eq('userId', userId))
        .unique(),
      user: await ctx.db.get(userId),
      catalogItems: await ctx.db.query('catalogItems').collect(),
      otherProfile: await ctx.db
        .query('profiles')
        .withIndex('by_userId', (b) => b.eq('userId', otherUserId))
        .unique(),
    }));

    expect(remaining.profile).toBeNull();
    expect(remaining.messages).toEqual([]);
    expect(remaining.feedbackReports).toEqual([]);
    expect(remaining.conversations).toEqual([]);
    expect(remaining.inventory).toEqual([]);
    expect(remaining.progress).toBeNull();
    expect(remaining.subscription).toBeNull();
    expect(remaining.avatarState).toBeNull();
    expect(remaining.petState).toBeNull();
    expect(remaining.user).toMatchObject({
      deletedAt: expect.any(Number),
      name: 'Deleted User',
      email: `deleted+${userId}@deleted.invalid`,
    });
    expect(remaining.user?.image).toBeUndefined();
    expect(remaining.user?.phone).toBeUndefined();
    expect(remaining.user?.externalAuthId).toBeUndefined();
    expect(remaining.user?.email).not.toMatch(/@example\.test$/i);
    expect(remaining.catalogItems).toHaveLength(catalogCountBefore.length);
    expect(remaining.otherProfile).not.toBeNull();
  });

  it('anonymizes PII on the users tombstone so the original email is not retained', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);
    const before = await t.run((ctx) => ctx.db.get(userId));
    expect(before?.email).toMatch(/@/);

    await authenticated.mutation(api.accountDeletion.deleteAccount, {});

    const after = await t.run((ctx) => ctx.db.get(userId));
    expect(after?.deletedAt).toEqual(expect.any(Number));
    expect(after?.name).toBe('Deleted User');
    expect(after?.email).toBe(`deleted+${userId}@deleted.invalid`);
    expect(after?.email).not.toBe(before?.email);
    expect(after?.image).toBeUndefined();
    expect(after?.phone).toBeUndefined();
  });

  it('signs the caller out of session state instead of resurrecting the account', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);
    await authenticated.mutation(api.accountDeletion.deleteAccount, {});

    await expect(authenticated.query(api.users.getSessionState)).resolves.toEqual({
      accountDeleted: true,
    });
  });

  it('removes friendships in both directions', async () => {
    const t = convexTest(schema, modules);
    const { authenticated: ada } = await bootstrapUser(t);
    const graceUserId = await insertUser(t, 'Grace');
    const grace = t.withIdentity({ subject: graceUserId });
    await grace.mutation(api.users.ensureCurrentUser, { timezone: 'UTC' });

    const request = await ada.mutation(api.friends.sendFriendRequest, {
      receiverUserId: graceUserId,
    });
    await grace.mutation(api.friends.acceptFriendRequest, { requestId: request.requestId });

    await ada.mutation(api.accountDeletion.deleteAccount, {});

    await expect(grace.query(api.friends.getFriends)).resolves.toEqual({
      friends: [],
      incomingRequests: [],
    });
    const remainingFriendships = await t.run((ctx) => ctx.db.query('friendships').collect());
    expect(remainingFriendships).toEqual([]);
  });

  it('anonymizes a created challenge that still has another participant, and deletes one that does not', async () => {
    const t = convexTest(schema, modules);
    const { userId: adaUserId, authenticated: ada } = await bootstrapUser(t);
    await setPlanForTest(t, adaUserId, 'pro');
    const graceUserId = await insertUser(t, 'Grace');
    const grace = t.withIdentity({ subject: graceUserId });
    await grace.mutation(api.users.ensureCurrentUser, { timezone: 'UTC' });

    const request = await ada.mutation(api.friends.sendFriendRequest, {
      receiverUserId: graceUserId,
    });
    await grace.mutation(api.friends.acceptFriendRequest, { requestId: request.requestId });

    const sharedChallenge = await ada.mutation(api.challenges.createFriendChallenge, {
      title: 'Reto compartido',
      description: 'Un reto con dos participantes.',
      friendUserId: graceUserId,
    });
    const soloChallenge = await ada.mutation(api.challenges.createFriendChallenge, {
      title: 'Reto solitario',
      description: 'Un reto sin invitados.',
    });

    await ada.mutation(api.accountDeletion.deleteAccount, {});

    const sharedAfter = await t.run((ctx) => ctx.db.get(sharedChallenge.challengeId));
    expect(sharedAfter).not.toBeNull();
    expect(sharedAfter?.creatorUserId).toBeUndefined();

    const soloAfter = await t.run((ctx) => ctx.db.get(soloChallenge.challengeId));
    expect(soloAfter).toBeNull();
  });
});
