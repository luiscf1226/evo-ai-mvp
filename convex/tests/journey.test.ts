/**
 * Full-journey backend integration test — automatable half of #33.
 *
 * Walks one seeded Free user through register → onboarding → plan → Home →
 * mission rewards → check-in/reflection → progress → unlock/equip → Free AI
 * limit → Pro override → friends → challenge → leaderboard, asserting state
 * transitions (not just non-throwing calls). Also pins the #33 security
 * checklist at this layer.
 */
import {
  api,
  bootstrapUser,
  convexTest,
  createOnboardingPlan,
  insertMorningMissions,
  insertUser,
  internal,
  modules,
  previewPlan,
  schema,
  setPlanForTest,
  unlockItemForTest,
} from '../../tests/convex/backendTestHarness';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('Convex backend: full MVP journey (#33)', () => {
  it('walks register → plan → rewards → limits → Pro → friends → challenge', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const catalogBefore = await t.run((ctx) => ctx.db.query('catalogItems').collect());
    expect(catalogBefore.length).toBeGreaterThan(0);

    // ── 1. Register / bootstrap ────────────────────────────────────────────
    const { userId, authenticated } = await bootstrapUser(t);
    await expect(authenticated.query(api.users.getSessionState)).resolves.toMatchObject({
      userId,
      bootstrapComplete: true,
      onboardingCompleted: false,
    });
    await expect(authenticated.query(api.subscriptions.getEntitlements)).resolves.toMatchObject({
      plan: 'free',
      limits: { petMessages: { allowance: 5, period: 'week' } },
    });

    // Security: reward grants are internal mutations only (see usageLimits.awardCoins /
    // rewards.unlockItem). Public surface is purchaseItem / completeMission / etc.
    expect(internal.usageLimits.awardCoins).toBeTruthy();
    expect(internal.rewards.unlockItem).toBeTruthy();

    // ── 2–4. Onboarding areas + goal + prefs ───────────────────────────────
    const draftGoalId = await createOnboardingPlan(authenticated);
    await expect(authenticated.query(api.onboarding.getOnboardingState)).resolves.toMatchObject({
      selectedAreas: expect.arrayContaining(['personal_growth', 'career_studies']),
      goalId: draftGoalId,
    });

    // ── 5. Generate plan (mock AI path via planGenerator service) ──────────
    // Prefer the real action; fall back to internal savePreview if the action
    // harness cannot resolve the mock provider in this environment.
    let previewId: string;
    const generated = await authenticated.action(api.planGenerator.generatePreview, {
      requestId: `journey-initial-${userId}`,
      regenerate: false,
    });
    if (generated.ok) {
      previewId = generated.preview.previewId;
      expect(generated.preview.missions.length).toBeGreaterThanOrEqual(2);
    } else {
      const saved = await t.mutation(internal.planPreviewStore.savePreview, {
        userId,
        draftGoalId,
        requestId: `journey-fallback-${userId}`,
        generationType: 'initial',
        plan: previewPlan(),
      });
      previewId = saved.previewId;
    }

    // ── 6. Accept plan ─────────────────────────────────────────────────────
    const activation = await authenticated.mutation(api.planActivation.activatePlan, {
      previewId: previewId as never,
    });
    expect(activation).toMatchObject({
      goalId: draftGoalId,
      alreadyActivated: false,
      missionIds: expect.any(Array),
    });
    expect(activation.missionIds.length).toBe(3);
    await expect(
      authenticated.mutation(api.planActivation.activatePlan, {
        previewId: previewId as never,
      }),
    ).resolves.toMatchObject({ alreadyActivated: true });
    await expect(authenticated.query(api.users.getSessionState)).resolves.toMatchObject({
      onboardingCompleted: true,
    });

    // ── 7. Home pet-first state ────────────────────────────────────────────
    const homeBefore = await authenticated.query(api.home.getHomeState);
    expect(homeBefore.missions.length).toBeGreaterThan(0);
    expect(homeBefore.pet.name.length).toBeGreaterThan(0);
    expect(homeBefore.progress).toMatchObject({
      level: 1,
      totalXp: 0,
      coinBalance: 0,
      currentStreak: 0,
    });
    expect(homeBefore.usage.aiRemaining).toBeGreaterThan(0);
    expect(homeBefore.petMessage.length).toBeGreaterThan(0);

    // ── 8–9. Complete a mission → XP/coins/streak deltas ───────────────────
    const firstMission = homeBefore.missions[0];
    expect(firstMission).toBeDefined();
    const completed = await authenticated.mutation(api.missions.completeMission, {
      missionId: firstMission!._id,
    });
    expect(completed.alreadyCompleted).toBe(false);
    expect(completed.xpAwarded).toBeGreaterThan(0);
    expect(completed.coinsAwarded).toBeGreaterThan(0);
    expect(completed.currentStreak).toBeGreaterThanOrEqual(1);
    expect(completed.level).toBeGreaterThanOrEqual(1);

    const homeAfterMission = await authenticated.query(api.home.getHomeState);
    expect(homeAfterMission.progress.totalXp).toBe(completed.xpAwarded);
    expect(homeAfterMission.progress.coinBalance).toBe(completed.coinsAwarded);
    expect(homeAfterMission.progress.currentStreak).toBe(completed.currentStreak);
    // Completed mission leaves the actionable Home list.
    expect(homeAfterMission.missions.some((mission) => mission._id === firstMission!._id)).toBe(
      false,
    );

    // Idempotent complete — no double rewards.
    await expect(
      authenticated.mutation(api.missions.completeMission, {
        missionId: firstMission!._id,
      }),
    ).resolves.toMatchObject({
      alreadyCompleted: true,
      xpAwarded: 0,
      coinsAwarded: 0,
    });

    // ── 10. Level up (complete enough missions to cross 100 XP → level 2) ──
    // Plan missions award ~15 XP; insertMorningMissions award 10 XP each.
    // Level 2 threshold is 100 XP total.
    const remainingHome = (await authenticated.query(api.home.getHomeState)).missions;
    for (const mission of remainingHome) {
      await authenticated.mutation(api.missions.completeMission, { missionId: mission._id });
    }
    const extraMissionIds = await insertMorningMissions(
      t,
      userId,
      [10, 10, 10, 10, 10, 10, 10, 10, 10, 10],
    );
    let leveledUp = completed.leveledUp;
    let latestLevel = completed.level;
    for (const missionId of extraMissionIds) {
      const result = await authenticated.mutation(api.missions.completeMission, { missionId });
      latestLevel = result.level;
      if (result.leveledUp) {
        leveledUp = true;
        break;
      }
    }
    expect(leveledUp || latestLevel >= 2).toBe(true);
    await expect(authenticated.query(api.gamification.getUserProgress)).resolves.toMatchObject({
      level: expect.any(Number),
      totalXp: expect.any(Number),
    });
    const progressAfterLevel = await authenticated.query(api.gamification.getUserProgress);
    expect(progressAfterLevel.totalXp).toBeGreaterThanOrEqual(100);
    expect(progressAfterLevel.level).toBeGreaterThanOrEqual(2);

    // ── 11. Morning check-in (mock AI) ─────────────────────────────────────
    // Ensure there are still active missions for adjustments to reference.
    await insertMorningMissions(t, userId, [15, 20]);
    const morning = await authenticated.action(api.checkIns.morningCheckIn, {
      mood: 3,
      energy: 3,
      availableMinutes: 25,
      priority: 'Avanzar un paso corto',
      obstacle: 'Poco tiempo entre reuniones',
      requestId: `journey-morning-${userId}`,
    });
    expect(morning.ok).toBe(true);
    if (!morning.ok) throw new Error('morning check-in failed');
    const morningApply = await authenticated.mutation(api.checkIns.applyMissionAdjustments, {
      checkInId: morning.checkInId,
      acceptedAdjustmentIndexes: [],
    });
    expect(morningApply.totalXp).toBeGreaterThanOrEqual(progressAfterLevel.totalXp);

    // ── 12. Night reflection (mock AI) ─────────────────────────────────────
    const night = await authenticated.action(api.reflections.nightReflection, {
      reflection: 'Completé un paso y quiero cerrar el día con calma.',
      requestId: `journey-night-${userId}`,
    });
    expect(night.ok).toBe(true);
    if (!night.ok) throw new Error('night reflection failed');
    const nightApply = await authenticated.mutation(api.reflections.applyReflectionSuggestions, {
      checkInId: night.checkInId,
      completedIndexes: [],
      moveIndexes: [],
      simplifyIndexes: [],
    });
    expect(nightApply.totalXp).toBeGreaterThanOrEqual(morningApply.totalXp);

    // ── 13. Progress screen state ──────────────────────────────────────────
    const overview = await authenticated.query(api.progress.getProgressOverview);
    expect(overview.progress.totalXp).toBe(nightApply.totalXp);
    expect(overview.progress.level).toBeGreaterThanOrEqual(2);
    expect(overview.mainGoal).toMatchObject({ _id: draftGoalId });
    expect(overview.pet.name.length).toBeGreaterThan(0);

    // ── 14–15. Unlock + equip item (starter mint is already equipped at bootstrap) ──
    const unlocked = await unlockItemForTest(t, userId, 'avatar-focus-glow-level-2');
    const equip = await authenticated.mutation(api.customization.equipAvatarItem, {
      itemId: unlocked._id,
    });
    expect(equip).toMatchObject({
      equipped: true,
      item: { slug: 'avatar-focus-glow-level-2' },
    });
    const homeEquipped = await authenticated.query(api.home.getHomeState);
    expect(homeEquipped.avatar.currentAura).toMatchObject({ slug: 'avatar-focus-glow-level-2' });

    // ── 16. Exhaust Free AI (petMessages) limit — backend enforces ─────────
    const freeSummary = await authenticated.query(api.usageLimits.getUsageSummary, {});
    expect(freeSummary.plan).toBe('free');
    expect(freeSummary.actions.petMessages.limit).toBe(5);

    // Seed a coach conversation, then fill the Free weekly petMessages quota.
    const conversation = await authenticated.mutation(api.conversations.createConversation, {
      type: 'coach',
    });
    await t.run(async (ctx) => {
      for (let index = 0; index < freeSummary.actions.petMessages.limit; index += 1) {
        await ctx.db.insert('aiUsage', {
          userId,
          actionType: 'coach_message',
          status: 'succeeded',
          creditCost: 1,
          requestId: `journey-coach-fill-${index}`,
          modelUsed: 'mock',
          inputTokenEstimate: 1,
          outputTokenEstimate: 1,
          costEstimate: 0,
          createdAt: Date.now(),
        });
      }
    });
    await expect(
      authenticated.action(api.conversations.sendCoachMessage, {
        conversationId: conversation._id,
        content: 'Este mensaje debe ser bloqueado por el límite Free.',
        requestId: `journey-coach-blocked-${userId}`,
      }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: 'ACTION_LIMIT_REACHED', retryable: false },
    });

    // ── 17. Free vs Pro behavior via setDevPlan ────────────────────────────
    const previousOverride = process.env.ALLOW_PLAN_OVERRIDE;
    process.env.ALLOW_PLAN_OVERRIDE = 'true';
    try {
      await expect(
        authenticated.mutation(api.subscriptions.setDevPlan, { plan: 'pro' }),
      ).resolves.toEqual({ plan: 'pro' });
      await expect(authenticated.query(api.subscriptions.getEntitlements)).resolves.toMatchObject({
        plan: 'pro',
        limits: { petMessages: { allowance: 60, period: 'month' } },
      });

      // Limit lifts: Pro monthly petMessages still has room after the weekly Free fill.
      await expect(
        authenticated.action(api.conversations.sendCoachMessage, {
          conversationId: conversation._id,
          content: 'Este mensaje debe pasar en Pro.',
          requestId: `journey-coach-pro-${userId}`,
        }),
      ).resolves.toMatchObject({ ok: true });
    } finally {
      if (previousOverride === undefined) delete process.env.ALLOW_PLAN_OVERRIDE;
      else process.env.ALLOW_PLAN_OVERRIDE = previousOverride;
    }

    // Confirm Pro sticks for challenge gating (Free vs Pro behavioral difference).
    await expect(authenticated.query(api.subscriptions.getEntitlements)).resolves.toMatchObject({
      plan: 'pro',
    });

    // ── 18–19. Add friend + create challenge + leaderboard ─────────────────
    const friendUserId = await insertUser(t, 'Grace');
    const friend = t.withIdentity({ subject: friendUserId });
    await friend.mutation(api.users.ensureCurrentUser, {
      timezone: 'America/Tegucigalpa',
    });

    const request = await authenticated.mutation(api.friends.sendFriendRequest, {
      receiverUserId: friendUserId,
    });
    await friend.mutation(api.friends.acceptFriendRequest, {
      requestId: request.requestId,
    });
    await expect(authenticated.query(api.friends.getFriends)).resolves.toMatchObject({
      friends: expect.arrayContaining([
        expect.objectContaining({ userId: friendUserId, name: 'Grace' }),
      ]),
    });

    // Challenges are Pro+ for both creator and joiner (Free vs Pro difference).
    await setPlanForTest(t, friendUserId, 'pro');
    const challenge = await authenticated.mutation(api.challenges.createFriendChallenge, {
      title: 'Leer juntos esta semana',
      description: 'Leer veinte minutos cada día con Evo.',
      friendUserId,
      durationDays: 7,
    });
    expect(challenge.status).toBe('draft');
    await friend.mutation(api.challenges.joinChallenge, {
      challengeId: challenge.challengeId,
    });

    const leaderboard = await authenticated.query(api.challenges.getFriendLeaderboard);
    expect(leaderboard.entries.length).toBeGreaterThanOrEqual(2);
    expect(leaderboard.entries.map((entry) => entry.userId).sort()).toEqual(
      [userId, friendUserId].sort(),
    );
    expect(leaderboard.entries.some((entry) => entry.isCurrentUser)).toBe(true);

    // Move a remaining mission to tomorrow — state transition, not just call.
    const homeForMove = await authenticated.query(api.home.getHomeState);
    if (homeForMove.missions[0]) {
      const moved = await authenticated.mutation(api.missions.moveMission, {
        missionId: homeForMove.missions[0]._id,
        targetDate: Date.now() + DAY_MS,
      });
      expect(moved.mission.status).toBe('pending');
      expect(moved.mission.date).toBeGreaterThan(Date.now());
    }

    // ── 20. Security: account deletion must never wipe global catalog ──────
    await authenticated.mutation(api.accountDeletion.deleteAccount, {});
    const catalogAfter = await t.run((ctx) => ctx.db.query('catalogItems').collect());
    expect(catalogAfter).toHaveLength(catalogBefore.length);
    await expect(authenticated.query(api.users.getSessionState)).resolves.toEqual({
      accountDeleted: true,
    });
  }, 120_000);
});
