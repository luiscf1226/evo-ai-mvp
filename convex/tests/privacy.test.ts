import {
  api,
  bootstrapUser,
  convexTest,
  insertUser,
  modules,
  schema,
} from '../../tests/convex/backendTestHarness';

describe('Convex backend: privacy settings', () => {
  it('requires authentication and defaults to public/visible for existing profiles', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);

    await expect(
      t.mutation(api.profiles.updatePrivacySettings, {
        profileVisibility: 'private',
        leaderboardVisible: false,
      }),
    ).rejects.toThrow('AUTH_REQUIRED');

    const profile = await authenticated.query(api.profiles.getProfile);
    expect(profile).toMatchObject({ profileVisibility: 'public', leaderboardVisible: true });
  });

  it('persists an updated visibility and leaderboard preference', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);

    await expect(
      authenticated.mutation(api.profiles.updatePrivacySettings, {
        profileVisibility: 'friends',
        leaderboardVisible: false,
      }),
    ).resolves.toMatchObject({ updatedAt: expect.any(Number) });

    const profile = await authenticated.query(api.profiles.getProfile);
    expect(profile).toMatchObject({ profileVisibility: 'friends', leaderboardVisible: false });
  });

  it('excludes private and unconnected friends-only profiles from search, and includes them once friends', async () => {
    const t = convexTest(schema, modules);
    const { authenticated: ada } = await bootstrapUser(t);
    const graceUserId = await insertUser(t, 'Grace Private');
    const grace = t.withIdentity({ subject: graceUserId });
    await grace.mutation(api.users.ensureCurrentUser, { timezone: 'UTC' });
    await grace.mutation(api.profiles.updatePrivacySettings, {
      profileVisibility: 'private',
      leaderboardVisible: true,
    });

    const linusUserId = await insertUser(t, 'Linus Friendsonly');
    const linus = t.withIdentity({ subject: linusUserId });
    await linus.mutation(api.users.ensureCurrentUser, { timezone: 'UTC' });
    await linus.mutation(api.profiles.updatePrivacySettings, {
      profileVisibility: 'friends',
      leaderboardVisible: true,
    });

    await expect(ada.query(api.friends.searchUsers, { searchTerm: 'private' })).resolves.toEqual(
      [],
    );
    await expect(
      ada.query(api.friends.searchUsers, { searchTerm: 'friendsonly' }),
    ).resolves.toEqual([]);

    // A private profile can't be reached even by a directly-known id.
    await expect(
      ada.mutation(api.friends.sendFriendRequest, { receiverUserId: graceUserId }),
    ).rejects.toThrow('USER_NOT_FOUND');

    const request = await ada.mutation(api.friends.sendFriendRequest, {
      receiverUserId: linusUserId,
    });
    await linus.mutation(api.friends.acceptFriendRequest, { requestId: request.requestId });

    await expect(
      ada.query(api.friends.searchUsers, { searchTerm: 'friendsonly' }),
    ).resolves.toEqual([expect.objectContaining({ userId: linusUserId, relationship: 'friend' })]);
  });

  it('excludes a member who opted out of the leaderboard, but always includes the viewer', async () => {
    const t = convexTest(schema, modules);
    const { userId: adaUserId, authenticated: ada } = await bootstrapUser(t);
    const graceUserId = await insertUser(t, 'Grace');
    const grace = t.withIdentity({ subject: graceUserId });
    await grace.mutation(api.users.ensureCurrentUser, { timezone: 'UTC' });

    const request = await ada.mutation(api.friends.sendFriendRequest, {
      receiverUserId: graceUserId,
    });
    await grace.mutation(api.friends.acceptFriendRequest, { requestId: request.requestId });

    await ada.mutation(api.profiles.updatePrivacySettings, {
      profileVisibility: 'public',
      leaderboardVisible: false,
    });

    const adaLeaderboard = await ada.query(api.challenges.getFriendLeaderboard);
    expect(adaLeaderboard.entries.map((entry) => entry.userId)).toEqual(
      expect.arrayContaining([adaUserId]),
    );

    const graceLeaderboard = await grace.query(api.challenges.getFriendLeaderboard);
    expect(graceLeaderboard.entries.map((entry) => entry.userId)).not.toContain(adaUserId);
    expect(graceLeaderboard.entries.map((entry) => entry.userId)).toContain(graceUserId);
  });
});
