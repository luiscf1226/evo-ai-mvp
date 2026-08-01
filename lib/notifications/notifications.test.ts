import * as Notifications from 'expo-notifications';

import {
  notificationRouteFromData,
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
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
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
  timezone: 'America/Tegucigalpa',
  morningReminderTime: '07:30',
  nightReminderTime: '21:15',
};

describe('notification scheduling', () => {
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
});
