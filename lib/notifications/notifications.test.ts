import * as Notifications from 'expo-notifications';

import {
  missionReminderIdentifier,
  notificationNavigationFromData,
  notificationRouteFromData,
  reconcileMissionReminders,
  syncDailyReminders,
  type NotificationPreferences,
} from './notifications';

jest.mock('expo', () => ({ isRunningInExpoGo: jest.fn(() => false) }));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: null, easConfig: null },
}));
jest.mock('expo-device', () => ({ isDevice: true, modelName: 'Test device' }));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  SchedulableTriggerInputTypes: { DAILY: 'daily', DATE: 'date' },
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  getPermissionsAsync: jest.fn(async () => ({
    granted: true,
    canAskAgain: true,
    ios: { status: 3 },
  })),
  scheduleNotificationAsync: jest.fn(async ({ identifier }) => identifier),
  setNotificationChannelAsync: jest.fn(async () => null),
}));

const preferences: NotificationPreferences = {
  enabled: true,
  morningCheckIn: true,
  pendingMissions: false,
  nightReflection: true,
  streakRisk: false,
  rewardUnlocked: false,
  weeklySummary: false,
  scheduledMissions: false,
  timezone: 'America/Tegucigalpa',
  morningReminderTime: '07:30',
  nightReminderTime: '21:15',
};

describe('notification scheduling', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(Notifications.getAllScheduledNotificationsAsync).mockResolvedValue([]);
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({
      granted: true,
      canAskAgain: true,
      ios: { status: Notifications.IosAuthorizationStatus.PROVISIONAL },
    } as never);
  });

  it('schedules the morning and night loops with their existing routes', async () => {
    await expect(syncDailyReminders(preferences)).resolves.toEqual([
      'evo-morning-checkin',
      'evo-night-reflection',
    ]);
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(2);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        identifier: 'evo-morning-checkin',
        content: expect.objectContaining({
          data: expect.objectContaining({ route: '/(tabs)/morning-checkin' }),
        }),
        trigger: expect.objectContaining({ hour: 7, minute: 30, type: 'daily' }),
      }),
    );
    expect(Notifications.scheduleNotificationAsync).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        identifier: 'evo-night-reflection',
        content: expect.objectContaining({
          data: expect.objectContaining({ route: '/(tabs)/night-reflection' }),
        }),
        trigger: expect.objectContaining({ hour: 21, minute: 15, type: 'daily' }),
      }),
    );
  });

  it('cancels owned schedules without recreating them when reminders are disabled', async () => {
    jest.clearAllMocks();
    await expect(syncDailyReminders({ ...preferences, enabled: false })).resolves.toEqual([]);
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(2);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('only accepts app-owned deep-link routes', () => {
    expect(notificationRouteFromData({ route: '/(tabs)/progress' })).toBe('/(tabs)/progress');
    expect(notificationRouteFromData({ route: 'https://malicious.example' })).toBeNull();
    expect(notificationRouteFromData({ route: '/(tabs)/profile' })).toBeNull();
  });

  it('creates generic, bounded mission reminders with stable schedule identities', async () => {
    const now = Date.parse('2026-08-10T12:00:00.000Z');
    const scheduledAt = now + 60 * 60 * 1000;
    const mission = {
      _id: 'mission-1',
      date: now,
      scheduledAt,
      reminderOffsetMinutes: 15 as const,
      scheduleVersion: 2,
      status: 'pending' as const,
    };

    await expect(reconcileMissionReminders([mission], now)).resolves.toEqual([
      missionReminderIdentifier('mission-1', 2),
    ]);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        identifier: 'evo-mission-reminder:mission-1:v2',
        content: expect.objectContaining({
          title: 'Un paso programado te espera',
          body: expect.not.stringContaining('mission-1'),
          data: expect.objectContaining({ route: '/(tabs)/calendar', missionId: 'mission-1' }),
        }),
        trigger: expect.objectContaining({
          type: 'date',
          date: new Date(scheduledAt - 15 * 60 * 1000),
        }),
      }),
    );
  });

  it('deduplicates existing schedules, cancels stale versions, and caps the queue', async () => {
    const now = Date.parse('2026-08-10T12:00:00.000Z');
    const existingIdentifier = missionReminderIdentifier('mission-stale', 1);
    jest.mocked(Notifications.getAllScheduledNotificationsAsync).mockResolvedValue([
      {
        identifier: existingIdentifier,
        content: { data: { kind: 'mission_reminder', missionId: 'mission-stale' } },
      },
    ] as never);
    const missions = Array.from({ length: 25 }, (_, index) => ({
      _id: `mission-${index}`,
      date: now,
      scheduledAt: now + (index + 1) * 60 * 60 * 1000,
      reminderOffsetMinutes: 0 as const,
      scheduleVersion: index === 0 ? 2 : 1,
      status: 'pending' as const,
    }));

    await reconcileMissionReminders(missions, now);

    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(existingIdentifier);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(20);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalledWith(
      expect.objectContaining({ identifier: existingIdentifier }),
    );
  });

  it('cancels without scheduling when native permission is denied', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({
      granted: false,
      canAskAgain: false,
      ios: { status: 0 },
    } as never);
    const existingIdentifier = missionReminderIdentifier('mission-old', 1);
    jest.mocked(Notifications.getAllScheduledNotificationsAsync).mockResolvedValue([
      {
        identifier: existingIdentifier,
        content: { data: { kind: 'mission_reminder', missionId: 'mission-old' } },
      },
    ] as never);

    await expect(
      reconcileMissionReminders(
        [
          {
            _id: 'mission-new',
            date: Date.now(),
            scheduledAt: Date.now() + 60 * 60 * 1000,
            reminderOffsetMinutes: 0,
            scheduleVersion: 1,
            status: 'pending',
          },
        ],
        Date.now(),
      ),
    ).resolves.toEqual([]);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(existingIdentifier);
  });

  it('routes mission taps to Calendar with mission context', () => {
    expect(
      notificationNavigationFromData({
        route: '/(tabs)/calendar',
        missionId: 'mission-1',
        date: 123,
      }),
    ).toEqual({
      pathname: '/(tabs)/calendar',
      params: { missionId: 'mission-1', date: '123' },
    });
  });
});
