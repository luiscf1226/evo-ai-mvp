import type { TestConvex } from 'convex-test';

import type { Id } from '../_generated/dataModel';
import {
  getEffectiveStreak,
  getPreviousLocalDayStart,
  updateStreakForUser,
} from '../services/gamificationService';
import {
  api,
  internal,
  convexTest,
  schema,
  modules,
  insertUser,
  bootstrapUser,
} from '../../tests/convex/backendTestHarness';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

async function setStreakFixture(
  t: TestConvex<typeof schema>,
  userId: Id<'users'>,
  fixture: { currentStreak: number; lastActivityDate?: number },
) {
  await t.run(async (ctx) => {
    const progress = await ctx.db
      .query('userProgress')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique();
    if (!progress) throw new Error('Missing progress fixture');
    await ctx.db.patch(progress._id, {
      currentStreak: fixture.currentStreak,
      longestStreak: Math.max(progress.longestStreak, fixture.currentStreak),
      lastActivityDate: fixture.lastActivityDate,
    });
  });
}

async function setTimezone(t: TestConvex<typeof schema>, userId: Id<'users'>, timezone: string) {
  await t.run(async (ctx) => {
    const profile = await ctx.db
      .query('profiles')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique();
    if (!profile) throw new Error('Missing profile fixture');
    await ctx.db.patch(profile._id, { timezone });
  });
}

describe('streak expiry: getEffectiveStreak (pure)', () => {
  const timezone = 'America/Tegucigalpa'; // UTC-6, no DST
  const now = Date.parse('2026-12-13T18:00:00.000Z'); // 12:00 local, Dec 13

  it('keeps the streak when the last activity was today', () => {
    expect(
      getEffectiveStreak(
        { currentStreak: 5, lastActivityDate: Date.parse('2026-12-13T07:00:00.000Z') },
        now,
        timezone,
      ),
    ).toEqual({ currentStreak: 5, isAlive: true, activeToday: true });
  });

  it('keeps the streak (still recoverable today) when the last activity was yesterday', () => {
    expect(
      getEffectiveStreak(
        // 23:30 local on Dec 12
        { currentStreak: 5, lastActivityDate: Date.parse('2026-12-13T05:30:00.000Z') },
        now,
        timezone,
      ),
    ).toEqual({ currentStreak: 5, isAlive: true, activeToday: false });
  });

  it('expires the streak once a full local day was missed', () => {
    expect(
      getEffectiveStreak(
        // 23:30 local on Dec 11 → Dec 12 was missed entirely
        { currentStreak: 5, lastActivityDate: Date.parse('2026-12-12T05:30:00.000Z') },
        now,
        timezone,
      ),
    ).toEqual({ currentStreak: 0, isAlive: false, activeToday: false });
  });

  it('returns 0 when there is no recorded activity', () => {
    expect(
      getEffectiveStreak({ currentStreak: 3, lastActivityDate: undefined }, now, timezone),
    ).toMatchObject({ currentStreak: 0, isAlive: false });
  });

  it('treats the day before a DST change as "yesterday" (23h and 25h local days)', () => {
    const ny = 'America/New_York';
    // Spring forward: Mar 8 2026 is 23h long. Activity on Mar 8, read on Mar 9.
    const springNow = Date.parse('2026-03-09T16:00:00.000Z');
    const springLast = Date.parse('2026-03-08T16:00:00.000Z');
    expect(
      getEffectiveStreak({ currentStreak: 4, lastActivityDate: springLast }, springNow, ny),
    ).toMatchObject({ currentStreak: 4, isAlive: true });
    // Fall back: Nov 1 2026 is 25h long. Activity on Nov 1, read on Nov 2.
    const fallNow = Date.parse('2026-11-02T17:00:00.000Z');
    const fallLast = Date.parse('2026-11-01T16:00:00.000Z');
    expect(
      getEffectiveStreak({ currentStreak: 4, lastActivityDate: fallLast }, fallNow, ny),
    ).toMatchObject({ currentStreak: 4, isAlive: true });
  });

  it('computes the previous local day start without a fixed 24h offset', () => {
    // Mar 9 00:00 EDT = 04:00Z; Mar 8 00:00 EST = 05:00Z (only 23h earlier).
    expect(
      getPreviousLocalDayStart(Date.parse('2026-03-09T04:00:00.000Z'), 'America/New_York'),
    ).toBe(Date.parse('2026-03-08T05:00:00.000Z'));
  });
});

describe('streak expiry: backend read models', () => {
  it('shows a stale streak as 0 on Home, Progress and getUserProgress, but keeps longestStreak', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);
    await setStreakFixture(t, userId, {
      currentStreak: 6,
      lastActivityDate: Date.now() - 3 * DAY_MS,
    });

    const home = await authenticated.query(api.home.getHomeState);
    expect(home.progress.currentStreak).toBe(0);
    expect(home.petMessage).not.toContain('6 días');

    const overview = await authenticated.query(api.progress.getProgressOverview);
    expect(overview.progress.currentStreak).toBe(0);
    expect(overview.progress.longestStreak).toBe(6);

    await expect(authenticated.query(api.gamification.getUserProgress)).resolves.toMatchObject({
      currentStreak: 0,
      longestStreak: 6,
    });
  });

  it('keeps showing a streak whose last activity was yesterday', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);
    // 24h ago is always "yesterday" in America/Tegucigalpa (no DST).
    await setStreakFixture(t, userId, { currentStreak: 6, lastActivityDate: Date.now() - DAY_MS });

    const home = await authenticated.query(api.home.getHomeState);
    expect(home.progress.currentStreak).toBe(6);
    await expect(authenticated.query(api.gamification.getUserProgress)).resolves.toMatchObject({
      currentStreak: 6,
    });
  });

  it('does not count a stale streak toward streak-reward unlock progress', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);
    await setStreakFixture(t, userId, {
      currentStreak: 2,
      lastActivityDate: Date.now() - 5 * DAY_MS,
    });

    const inventory = await authenticated.query(api.rewards.getInventory);
    const streakItem = inventory.items.find(
      (entry) => entry.item.slug === 'pet-steady-star-streak-3',
    );
    expect(streakItem?.requirement).toMatchObject({ type: 'streak', current: 0, required: 3 });
  });

  it('shows a friend stale streak as 0 in the friends list', async () => {
    const t = convexTest(schema, modules);
    const { authenticated: ada } = await bootstrapUser(t);
    const graceUserId = await insertUser(t, 'Grace');
    const grace = t.withIdentity({ subject: graceUserId });
    await grace.mutation(api.users.ensureCurrentUser, { timezone: 'UTC' });
    await setStreakFixture(t, graceUserId, {
      currentStreak: 12,
      lastActivityDate: Date.now() - 4 * DAY_MS,
    });
    const request = await ada.mutation(api.friends.sendFriendRequest, {
      receiverUserId: graceUserId,
    });
    await grace.mutation(api.friends.acceptFriendRequest, { requestId: request.requestId });

    const { friends } = await ada.query(api.friends.getFriends);
    expect(friends).toEqual([expect.objectContaining({ userId: graceUserId, currentStreak: 0 })]);
  });

  it('restarts at 1 (not stored+1) when the user comes back after missing days', async () => {
    const t = convexTest(schema, modules);
    const { userId } = await bootstrapUser(t);
    const now = Date.parse('2026-12-13T18:00:00.000Z');
    await setStreakFixture(t, userId, { currentStreak: 9, lastActivityDate: now - 3 * DAY_MS });

    const result = await t.run((ctx) => updateStreakForUser(ctx, { userId, now }));
    expect(result).toEqual({ currentStreak: 1, longestStreak: 9, streakChanged: true });
  });

  it('increments the streak across a DST transition instead of resetting it', async () => {
    const t = convexTest(schema, modules);
    const { userId } = await bootstrapUser(t);
    await setTimezone(t, userId, 'America/New_York');
    // Activity late on Mar 8 (23h day), next activity early on Mar 9.
    await setStreakFixture(t, userId, {
      currentStreak: 4,
      lastActivityDate: Date.parse('2026-03-08T13:00:00.000Z'),
    });

    const result = await t.run((ctx) =>
      updateStreakForUser(ctx, { userId, now: Date.parse('2026-03-09T13:00:00.000Z') }),
    );
    expect(result).toMatchObject({ currentStreak: 5, streakChanged: true });
  });
});

describe('streak expiry: streak-risk reminders', () => {
  // 19:30 America/Tegucigalpa (UTC-6) on Aug 9 2026 → inside the 18–21h streak-risk window.
  const evening = Date.parse('2026-08-10T01:30:00.000Z');
  const todayStart = Date.parse('2026-08-09T06:00:00.000Z');

  async function setupStreakRiskUser() {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);
    await authenticated.mutation(api.notifications.updatePreferences, {
      enabled: true,
      morningCheckIn: false,
      pendingMissions: false,
      nightReflection: false,
      streakRisk: true,
      rewardUnlocked: false,
      weeklySummary: false,
      morningReminderTime: '08:00',
      nightReminderTime: '21:00',
    });
    await t.run(async (ctx) => {
      await ctx.db.insert('missions', {
        userId,
        title: 'Respira dos minutos',
        description: 'Una pausa breve.',
        date: todayStart,
        estimatedMinutes: 2,
        difficulty: 'easy',
        importance: 'medium',
        xpReward: 15,
        coinReward: 3,
        status: 'active_today',
        source: 'manual',
        createdAt: todayStart,
        updatedAt: todayStart,
      });
    });
    return { t, userId };
  }

  it('warns when the streak is alive (last activity yesterday) and not secured today', async () => {
    const { t, userId } = await setupStreakRiskUser();
    await setStreakFixture(t, userId, { currentStreak: 3, lastActivityDate: todayStart - HOUR_MS });

    await expect(
      t.query(internal.notifications.listReminderCandidates, { now: evening }),
    ).resolves.toEqual([expect.objectContaining({ userId, type: 'streak_risk' })]);
  });

  it('does not send "streak at risk" for a streak that already expired', async () => {
    const { t, userId } = await setupStreakRiskUser();
    await setStreakFixture(t, userId, {
      currentStreak: 3,
      lastActivityDate: todayStart - 2 * DAY_MS,
    });

    await expect(
      t.query(internal.notifications.listReminderCandidates, { now: evening }),
    ).resolves.toEqual([]);
  });

  it('does not send "streak at risk" when the streak was already secured today', async () => {
    const { t, userId } = await setupStreakRiskUser();
    await setStreakFixture(t, userId, { currentStreak: 3, lastActivityDate: todayStart + HOUR_MS });

    await expect(
      t.query(internal.notifications.listReminderCandidates, { now: evening }),
    ).resolves.toEqual([]);
  });
});
