import {
  api,
  bootstrapUser,
  convexTest,
  insertUser,
  modules,
  schema,
} from '../../tests/convex/backendTestHarness';

describe('Convex backend: friends', () => {
  it('requires authentication for every friends operation', async () => {
    const t = convexTest(schema, modules);
    const receiverUserId = await insertUser(t, 'Grace');

    await expect(t.query(api.friends.searchUsers, { searchTerm: 'Grace' })).rejects.toThrow(
      'AUTH_REQUIRED',
    );
    await expect(t.query(api.friends.getFriends)).rejects.toThrow('AUTH_REQUIRED');
    await expect(t.mutation(api.friends.sendFriendRequest, { receiverUserId })).rejects.toThrow(
      'AUTH_REQUIRED',
    );
  });

  it('searches normalized names and exposes only privacy-safe fields', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);
    const graceUserId = await insertUser(t, 'Gráce Hopper');
    await t.run((ctx) =>
      ctx.db.patch(graceUserId, {
        email: 'private@example.test',
        phone: '+50499999999',
        image: 'https://example.test/grace.png',
      }),
    );

    await expect(
      authenticated.query(api.friends.searchUsers, { searchTerm: '  grace  ' }),
    ).resolves.toEqual([
      {
        userId: graceUserId,
        name: 'Gráce Hopper',
        image: 'https://example.test/grace.png',
        relationship: 'none',
      },
    ]);
    await expect(
      authenticated.query(api.friends.searchUsers, { searchTerm: 'ada' }),
    ).resolves.toEqual([]);
    await expect(authenticated.query(api.friends.searchUsers, { searchTerm: 'a' })).rejects.toThrow(
      'INVALID_SEARCH_TERM',
    );

    const serialized = JSON.stringify(
      await authenticated.query(api.friends.searchUsers, { searchTerm: 'grace' }),
    );
    expect(serialized).not.toContain('private@example.test');
    expect(serialized).not.toContain('+50499999999');
    expect(serialized).not.toContain(userId);
  });

  it('supports the complete request, accept, list, and removal lifecycle', async () => {
    const t = convexTest(schema, modules);
    const { userId: adaUserId, authenticated: ada } = await bootstrapUser(t);
    const graceUserId = await insertUser(t, 'Grace');
    const grace = t.withIdentity({ subject: graceUserId });
    await grace.mutation(api.users.ensureCurrentUser, { timezone: 'UTC' });
    await t.run(async (ctx) => {
      const progress = await ctx.db
        .query('userProgress')
        .withIndex('by_userId', (builder) => builder.eq('userId', graceUserId))
        .unique();
      await ctx.db.patch(progress!._id, {
        level: 7,
        currentStreak: 12,
        lastActivityDate: Date.now(),
      });
    });

    const request = await ada.mutation(api.friends.sendFriendRequest, {
      receiverUserId: graceUserId,
    });
    await expect(
      ada.mutation(api.friends.sendFriendRequest, { receiverUserId: graceUserId }),
    ).rejects.toThrow('FRIEND_REQUEST_EXISTS');
    await expect(
      grace.mutation(api.friends.sendFriendRequest, { receiverUserId: adaUserId }),
    ).rejects.toThrow('FRIEND_REQUEST_EXISTS');
    await expect(ada.query(api.friends.searchUsers, { searchTerm: 'grace' })).resolves.toEqual([
      expect.objectContaining({ relationship: 'pending_sent' }),
    ]);
    await expect(grace.query(api.friends.getFriends)).resolves.toEqual({
      friends: [],
      incomingRequests: [
        expect.objectContaining({ requestId: request.requestId, userId: adaUserId, name: 'Ada' }),
      ],
    });

    await expect(
      grace.mutation(api.friends.acceptFriendRequest, { requestId: request.requestId }),
    ).resolves.toEqual({
      status: 'accepted',
    });
    await expect(ada.query(api.friends.getFriends)).resolves.toEqual({
      friends: [
        {
          userId: graceUserId,
          name: 'Grace',
          image: undefined,
          level: 7,
          currentStreak: 12,
        },
      ],
      incomingRequests: [],
    });
    await expect(grace.query(api.friends.searchUsers, { searchTerm: 'ada' })).resolves.toEqual([
      expect.objectContaining({ relationship: 'friend' }),
    ]);

    await expect(
      ada.mutation(api.friends.removeFriend, { friendUserId: graceUserId }),
    ).resolves.toEqual({
      removed: true,
    });
    await expect(grace.query(api.friends.getFriends)).resolves.toEqual({
      friends: [],
      incomingRequests: [],
    });
  });

  it('enforces receiver authorization and permits a rejected request to be sent again', async () => {
    const t = convexTest(schema, modules);
    const { userId: adaUserId, authenticated: ada } = await bootstrapUser(t);
    const graceUserId = await insertUser(t, 'Grace');
    const grace = t.withIdentity({ subject: graceUserId });
    const linusUserId = await insertUser(t, 'Linus');
    const linus = t.withIdentity({ subject: linusUserId });

    await expect(
      ada.mutation(api.friends.sendFriendRequest, { receiverUserId: adaUserId }),
    ).rejects.toThrow('SELF_FRIEND_REQUEST');
    const request = await ada.mutation(api.friends.sendFriendRequest, {
      receiverUserId: graceUserId,
    });
    await expect(
      linus.mutation(api.friends.acceptFriendRequest, { requestId: request.requestId }),
    ).rejects.toThrow('FRIEND_REQUEST_FORBIDDEN');
    await expect(
      ada.mutation(api.friends.rejectFriendRequest, { requestId: request.requestId }),
    ).rejects.toThrow('FRIEND_REQUEST_FORBIDDEN');
    await expect(
      grace.mutation(api.friends.rejectFriendRequest, { requestId: request.requestId }),
    ).resolves.toEqual({
      status: 'rejected',
    });

    const resent = await grace.mutation(api.friends.sendFriendRequest, {
      receiverUserId: adaUserId,
    });
    expect(resent.requestId).toBe(request.requestId);
    await expect(ada.query(api.friends.getFriends)).resolves.toEqual({
      friends: [],
      incomingRequests: [expect.objectContaining({ name: 'Grace', userId: graceUserId })],
    });
  });
});
