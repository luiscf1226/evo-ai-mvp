import {
  api,
  convexTest,
  schema,
  modules,
  bootstrapUser,
} from '../../tests/convex/backendTestHarness';
import { getUsagePeriodStart } from '../lib/timeWindows';

describe('Convex backend: mission todos', () => {
  it('creates a quick todo as today’s manual mission with safe defaults', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);

    const mission = await authenticated.mutation(api.missions.createQuickTodo, {
      title: '  Comprar agua  ',
    });

    expect(mission).toMatchObject({
      title: 'Comprar agua',
      description: 'Comprar agua',
      estimatedMinutes: 15,
      difficulty: 'easy',
      importance: 'medium',
      source: 'manual',
      status: 'active_today',
    });

    const home = await authenticated.query(api.home.getHomeState);
    expect(home.missions.map((item) => item.title)).toContain('Comprar agua');
  });

  it('rejects short quick-todo titles and returns Home missions beyond three', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);

    await expect(
      authenticated.mutation(api.missions.createQuickTodo, { title: 'ab' }),
    ).rejects.toThrow('INVALID_MISSION_TITLE');

    for (let index = 1; index <= 4; index += 1) {
      await authenticated.mutation(api.missions.createQuickTodo, {
        title: `Tarea número ${index}`,
      });
    }

    const home = await authenticated.query(api.home.getHomeState);
    expect(home.missions).toHaveLength(4);
  });

  it('creates a timed quick todo with a matching local day bucket', async () => {
    const t = convexTest(schema, modules);
    const { authenticated, userId } = await bootstrapUser(t);
    const now = Date.parse('2026-03-08T12:00:00.000Z');
    const scheduledAt = Date.parse('2026-03-09T15:00:00.000Z');
    const targetDate = Date.parse('2026-03-09T12:00:00.000Z');
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(now);

    try {
      await t.run(async (ctx) => {
        const profile = await ctx.db
          .query('profiles')
          .withIndex('by_userId', (builder) => builder.eq('userId', userId))
          .unique();
        if (!profile) throw new Error('Missing profile');
        await ctx.db.patch(profile._id, { timezone: 'America/New_York' });
      });
      const mission = await authenticated.mutation(api.missions.createQuickTodo, {
        title: 'Llamar a mamá',
        targetDate,
        schedule: { scheduledAt, reminderOffsetMinutes: 15 },
      });

      expect(mission).toMatchObject({
        date: getUsagePeriodStart(targetDate, 'day', 'America/New_York'),
        scheduledAt,
        reminderOffsetMinutes: 15,
        status: 'pending',
      });

      const range = await authenticated.query(api.missions.getMissionsInRange, {
        startDate: targetDate,
        endDate: Date.parse('2026-03-10T12:00:00.000Z'),
      });
      expect(range.map((item) => item._id)).toEqual([mission._id]);
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('enables only scheduled mission reminders for a first-time preference record', async () => {
    const t = convexTest(schema, modules);
    const { authenticated, userId } = await bootstrapUser(t);

    await authenticated.mutation(api.notifications.enableScheduledMissionReminders, {});

    const preferences = await t.run(async (ctx) =>
      ctx.db
        .query('notificationPreferences')
        .withIndex('by_userId', (builder) => builder.eq('userId', userId))
        .unique(),
    );
    expect(preferences).toMatchObject({
      enabled: true,
      scheduledMissions: true,
      morningCheckIn: false,
      nightReflection: false,
      pendingMissions: false,
    });
  });

  it('validates reminder and scheduled-time consistency', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);
    const now = Date.parse('2026-08-09T12:00:00.000Z');
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(now);

    try {
      await expect(
        authenticated.mutation(api.missions.createQuickTodo, {
          title: 'Recordatorio inválido',
          schedule: { reminderOffsetMinutes: 15 },
        }),
      ).rejects.toThrow('REMINDER_REQUIRES_SCHEDULE');
      await expect(
        authenticated.mutation(api.missions.createQuickTodo, {
          title: 'Hora pasada',
          schedule: { scheduledAt: now - 1 },
        }),
      ).rejects.toThrow('INVALID_SCHEDULED_TIME');
      await expect(
        authenticated.mutation(api.missions.createQuickTodo, {
          title: 'Día incorrecto',
          targetDate: Date.parse('2026-08-10T12:00:00.000Z'),
          schedule: { scheduledAt: Date.parse('2026-08-09T15:00:00.000Z') },
        }),
      ).rejects.toThrow('SCHEDULED_TIME_DATE_MISMATCH');
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('clears a time without changing the selected day', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);
    const now = Date.parse('2026-08-09T12:00:00.000Z');
    const targetDate = Date.parse('2026-08-10T12:00:00.000Z');
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(now);

    try {
      const mission = await authenticated.mutation(api.missions.createQuickTodo, {
        title: 'Editar agenda',
        targetDate,
        schedule: { scheduledAt: Date.parse('2026-08-10T15:00:00.000Z') },
      });
      const cleared = await authenticated.mutation(api.missions.setMissionSchedule, {
        missionId: mission._id,
        targetDate,
      });
      expect(cleared).toMatchObject({
        date: mission.date,
      });
      expect(cleared.scheduledAt).toBeUndefined();
      expect(cleared.reminderOffsetMinutes).toBeUndefined();
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('preserves the exact time when moving a mission to another day', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);
    const now = Date.parse('2026-08-09T12:00:00.000Z');
    const scheduledAt = Date.parse('2026-08-09T18:00:00.000Z');
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(now);

    try {
      const mission = await authenticated.mutation(api.missions.createQuickTodo, {
        title: 'Mover con hora',
        schedule: { scheduledAt },
      });
      const moved = await authenticated.mutation(api.missions.moveMission, {
        missionId: mission._id,
        targetDate: Date.parse('2026-08-10T12:00:00.000Z'),
      });

      expect(moved.mission.scheduledAt).toBe(Date.parse('2026-08-10T18:00:00.000Z'));
      expect(moved.mission.status).toBe('pending');
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('keeps a mission actionable when a pending mission reaches today', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);
    const mission = await authenticated.mutation(api.missions.createQuickTodo, {
      title: 'Rollover local',
    });
    await t.run(async (ctx) => {
      await ctx.db.patch(mission._id, {
        date: getUsagePeriodStart(Date.now(), 'day', 'America/Tegucigalpa'),
        status: 'pending',
      });
    });

    const home = await authenticated.query(api.home.getHomeState);
    expect(home.missions.map((item) => item.title)).toContain('Rollover local');
  });

  it('rejects unbounded mission ranges', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);

    await expect(
      authenticated.query(api.missions.getMissionsInRange, {
        startDate: Date.parse('2026-08-01T12:00:00.000Z'),
        endDate: Date.parse('2026-11-01T12:00:00.000Z'),
      }),
    ).rejects.toThrow('INVALID_MISSION_RANGE');
  });
});
