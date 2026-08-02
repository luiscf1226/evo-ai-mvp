import {
  api,
  bootstrapUser,
  convexTest,
  insertUser,
  internal,
  modules,
  schema,
  setPlanForTest,
} from '../../tests/convex/backendTestHarness';

async function createFriendPair(t: ReturnType<typeof convexTest>) {
  const { userId: adaUserId, authenticated: ada } = await bootstrapUser(t);
  const graceUserId = await insertUser(t, 'Grace');
  const grace = t.withIdentity({ subject: graceUserId });
  await grace.mutation(api.users.ensureCurrentUser, { timezone: 'America/Tegucigalpa' });
  const request = await ada.mutation(api.friends.sendFriendRequest, {
    receiverUserId: graceUserId,
  });
  await grace.mutation(api.friends.acceptFriendRequest, { requestId: request.requestId });
  return { ada, adaUserId, grace, graceUserId };
}

describe('Convex backend: friend challenges', () => {
  it('requires authentication and gates creation to Pro or Max', async () => {
    const t = convexTest(schema, modules);
    await expect(t.query(api.challenges.getMyChallenges)).rejects.toThrow('AUTH_REQUIRED');
    await expect(t.query(api.challenges.getFriendLeaderboard)).rejects.toThrow('AUTH_REQUIRED');

    const { ada, graceUserId } = await createFriendPair(t);
    await expect(
      ada.mutation(api.challenges.createFriendChallenge, {
        title: 'Leer juntos',
        description: 'Leer veinte minutos cada día.',
        friendUserId: graceUserId,
      }),
    ).rejects.toThrow('FRIEND_CHALLENGES_REQUIRE_PRO');
  });

  it('supports invite, accept, progress, completion, rewards, and first-challenge unlock', async () => {
    const t = convexTest(schema, modules);
    const { ada, adaUserId, grace, graceUserId } = await createFriendPair(t);
    await t.mutation(internal.seed.catalogItems);
    await setPlanForTest(t, adaUserId, 'pro');
    await setPlanForTest(t, graceUserId, 'pro');

    const created = await ada.mutation(api.challenges.createFriendChallenge, {
      title: '  Leer   juntos ',
      description: 'Leer veinte minutos cada día.',
      friendUserId: graceUserId,
      durationDays: 7,
    });
    expect(created.status).toBe('draft');
    await expect(grace.query(api.challenges.getMyChallenges)).resolves.toEqual([
      expect.objectContaining({
        challengeId: created.challengeId,
        currentUserStatus: 'invited',
        title: 'Leer juntos',
      }),
    ]);

    await expect(
      grace.mutation(api.challenges.joinChallenge, { challengeId: created.challengeId }),
    ).resolves.toEqual({ status: 'active', joinedAt: expect.any(Number) });
    await expect(
      grace.mutation(api.challenges.updateProgress, {
        challengeId: created.challengeId,
        progress: 50,
      }),
    ).resolves.toEqual({ progress: 50, status: 'active' });
    await expect(
      grace.mutation(api.challenges.updateProgress, {
        challengeId: created.challengeId,
        progress: 25,
      }),
    ).rejects.toThrow('CHALLENGE_PROGRESS_CANNOT_DECREASE');

    const completion = await grace.mutation(api.challenges.completeChallenge, {
      challengeId: created.challengeId,
    });
    expect(completion).toEqual(
      expect.objectContaining({
        alreadyCompleted: false,
        xpAwarded: 60,
        coinsAwarded: 12,
        challengeCompleted: false,
      }),
    );
    expect(completion.newlyUnlocked.map((item) => item.slug)).toContain(
      'pet-champion-burst-first-challenge',
    );
    await expect(
      grace.mutation(api.challenges.completeChallenge, { challengeId: created.challengeId }),
    ).resolves.toEqual(
      expect.objectContaining({ alreadyCompleted: true, xpAwarded: 0, coinsAwarded: 0 }),
    );

    await expect(
      ada.mutation(api.challenges.completeChallenge, { challengeId: created.challengeId }),
    ).resolves.toEqual(expect.objectContaining({ challengeCompleted: true }));
    const progress = await ada.query(api.challenges.getChallengeProgress, {
      challengeId: created.challengeId,
    });
    expect(progress.status).toBe('completed');
    expect(progress.winnerUserId).toBe(graceUserId);
    expect(progress.participants).toHaveLength(2);

    const inventory = await t.run((ctx) =>
      ctx.db
        .query('userInventory')
        .withIndex('by_userId', (builder) => builder.eq('userId', graceUserId))
        .collect(),
    );
    expect(inventory.filter((entry) => entry.unlockSource === 'challenge')).toHaveLength(1);
  });

  it('allows only accepted friends to be invited and exposed on the weekly leaderboard', async () => {
    const t = convexTest(schema, modules);
    const { ada, adaUserId, graceUserId } = await createFriendPair(t);
    const linusUserId = await insertUser(t, 'Linus');
    await setPlanForTest(t, adaUserId, 'pro');

    await expect(
      ada.mutation(api.challenges.createFriendChallenge, {
        title: 'Entrenar juntos',
        description: 'Moverse todos los días.',
        friendUserId: linusUserId,
      }),
    ).rejects.toThrow('CHALLENGE_INVITE_REQUIRES_FRIENDSHIP');

    await t.run(async (ctx) => {
      await ctx.db.insert('xpEvents', {
        userId: graceUserId,
        sourceType: 'streak',
        amount: 40,
        description: 'Racha semanal',
        createdAt: Date.now(),
      });
      await ctx.db.insert('xpEvents', {
        userId: linusUserId,
        sourceType: 'streak',
        amount: 999,
        description: 'No debe ser visible',
        createdAt: Date.now(),
      });
    });

    const leaderboard = await ada.query(api.challenges.getFriendLeaderboard);
    expect(leaderboard.entries.map((entry) => entry.userId)).toEqual([graceUserId, adaUserId]);
    expect(JSON.stringify(leaderboard)).not.toContain(linusUserId);
  });
});
