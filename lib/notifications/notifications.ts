import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { ROUTES } from '@/lib/constants/routes';

export const REMINDER_CHANNEL_ID = 'evo-reminders';
export const MISSION_REMINDER_PREFIX = 'evo-mission-reminder';
export const MAX_MISSION_REMINDERS = 20;
export const MISSION_REMINDER_WINDOW_DAYS = 14;

export type NotificationPreferences = {
  enabled: boolean;
  morningCheckIn: boolean;
  pendingMissions: boolean;
  nightReflection: boolean;
  streakRisk: boolean;
  rewardUnlocked: boolean;
  weeklySummary: boolean;
  scheduledMissions: boolean;
  timezone: string;
  morningReminderTime: string;
  nightReminderTime: string;
};

export type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export type NotificationSetupResult = {
  permission: PermissionState;
  pushToken?: string;
  pushUnavailableReason?: 'expo-go' | 'simulator' | 'missing-project-id' | 'registration-error';
};

const reminderIdentifiers = {
  morning: 'evo-morning-checkin',
  night: 'evo-night-reflection',
} as const;

const knownRoutes = new Set<string>([
  ROUTES.tabs.home,
  ROUTES.tabs.progress,
  ROUTES.tabs.calendar,
  ROUTES.tabs.morningCheckIn,
  ROUTES.tabs.nightReflection,
]);

export type ScheduledMissionReminder = {
  _id: string;
  date: number;
  scheduledAt?: number;
  reminderOffsetMinutes?: 0 | 5 | 10 | 15 | 30 | 60;
  scheduleVersion?: number;
  status: 'active_today' | 'pending' | 'postponed' | 'completed' | 'skipped' | 'archived';
};

function isMissionReminderNotification(notification: Notifications.NotificationRequest) {
  const data = notification.content.data;
  return (
    typeof data === 'object' &&
    data !== null &&
    (data as { kind?: unknown }).kind === 'mission_reminder' &&
    typeof (data as { missionId?: unknown }).missionId === 'string'
  );
}

export function missionReminderIdentifier(missionId: string, scheduleVersion: string | number) {
  return `${MISSION_REMINDER_PREFIX}:${missionId}:v${scheduleVersion}`;
}

function missionScheduleVersion(mission: ScheduledMissionReminder) {
  return mission.scheduleVersion ?? `${mission.scheduledAt}:${mission.reminderOffsetMinutes}`;
}

function parseTime(value: string) {
  const parts = value.split(':');
  const hour = Number(parts[0]);
  const minute = Number(parts[1]);
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    throw new Error('INVALID_REMINDER_TIME');
  }
  return { hour, minute };
}

function hasNotificationPermission(status: Notifications.NotificationPermissionsStatus) {
  return status.granted || status.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

export async function getNotificationPermissionState(): Promise<PermissionState> {
  if (Platform.OS === 'web') return 'unavailable';
  try {
    const status = await Notifications.getPermissionsAsync();
    if (hasNotificationPermission(status)) return 'granted';
    return status.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'unavailable';
  }
}

async function prepareAndroidChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: 'Recordatorios de Evo',
    description: 'Check-ins y reflexiones que elegiste recibir.',
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: 'default',
    vibrationPattern: [0, 180, 120, 180],
    lightColor: '#4FD6B5',
  });
}

export async function requestNotificationSetup(): Promise<NotificationSetupResult> {
  if (Platform.OS === 'web') return { permission: 'unavailable' };

  try {
    await prepareAndroidChannel();
    let status = await Notifications.getPermissionsAsync();
    if (!hasNotificationPermission(status) && status.canAskAgain) {
      status = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: true, allowSound: true },
      });
    }
    if (!hasNotificationPermission(status)) {
      return { permission: status.canAskAgain ? 'undetermined' : 'denied' };
    }

    if (isRunningInExpoGo()) {
      return { permission: 'granted', pushUnavailableReason: 'expo-go' };
    }
    if (!Device.isDevice) {
      return { permission: 'granted', pushUnavailableReason: 'simulator' };
    }

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (typeof projectId !== 'string' || !projectId) {
      return { permission: 'granted', pushUnavailableReason: 'missing-project-id' };
    }

    try {
      const token = await Notifications.getExpoPushTokenAsync({ projectId });
      return { permission: 'granted', pushToken: token.data };
    } catch {
      return { permission: 'granted', pushUnavailableReason: 'registration-error' };
    }
  } catch {
    return { permission: 'unavailable' };
  }
}

export async function syncDailyReminders(preferences: NotificationPreferences) {
  if (Platform.OS === 'web') return [];

  await Promise.all(
    Object.values(reminderIdentifiers).map((identifier) =>
      Notifications.cancelScheduledNotificationAsync(identifier),
    ),
  );
  if (!preferences.enabled) return [];

  await prepareAndroidChannel();
  const scheduled: string[] = [];
  if (preferences.morningCheckIn) {
    const { hour, minute } = parseTime(preferences.morningReminderTime);
    scheduled.push(
      await Notifications.scheduleNotificationAsync({
        identifier: reminderIdentifiers.morning,
        content: {
          title: 'Evo está listo para tu día',
          body: 'Un check-in corto y acomodamos tus misiones a cómo te sientes hoy.',
          sound: 'default',
          data: { type: 'morning_checkin', route: ROUTES.tabs.morningCheckIn },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          channelId: REMINDER_CHANNEL_ID,
          hour,
          minute,
        },
      }),
    );
  }
  if (preferences.nightReflection) {
    const { hour, minute } = parseTime(preferences.nightReminderTime);
    scheduled.push(
      await Notifications.scheduleNotificationAsync({
        identifier: reminderIdentifiers.night,
        content: {
          title: 'Cierra el día con Evo',
          body: 'Dos minutos para reconocer lo que avanzaste y soltar lo pendiente.',
          sound: 'default',
          data: { type: 'night_reflection', route: ROUTES.tabs.nightReflection },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          channelId: REMINDER_CHANNEL_ID,
          hour,
          minute,
        },
      }),
    );
  }
  return scheduled;
}

/**
 * Reconciles the bounded native queue for scheduled mission reminders.
 *
 * The app is the source of truth: stale versions are cancelled, one reminder
 * is kept per mission schedule, and no more than the first 20 reminders in the
 * next 14 local days are scheduled. Lock-screen copy is intentionally generic.
 */
export async function reconcileMissionReminders(
  missions: ScheduledMissionReminder[],
  now = Date.now(),
) {
  if (Platform.OS === 'web') return [];

  const existing = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  const existingMissionReminders = existing.filter(isMissionReminderNotification);
  const windowEnd = now + MISSION_REMINDER_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const desired = missions
    .filter(
      (mission) =>
        mission.scheduledAt !== undefined &&
        mission.reminderOffsetMinutes !== undefined &&
        mission.status !== 'completed' &&
        mission.status !== 'archived',
    )
    .map((mission) => ({
      mission,
      dueAt: mission.scheduledAt! - mission.reminderOffsetMinutes! * 60 * 1000,
      identifier: missionReminderIdentifier(mission._id, missionScheduleVersion(mission)),
    }))
    .filter(({ dueAt }) => dueAt > now && dueAt <= windowEnd)
    .sort((left, right) => left.dueAt - right.dueAt)
    .slice(0, MAX_MISSION_REMINDERS);
  const desiredIdentifiers = new Set(desired.map(({ identifier }) => identifier));

  await Promise.all(
    existingMissionReminders
      .filter((notification) => !desiredIdentifiers.has(notification.identifier))
      .map((notification) =>
        Notifications.cancelScheduledNotificationAsync(notification.identifier),
      ),
  );

  if ((await getNotificationPermissionState()) !== 'granted') return [];

  await prepareAndroidChannel();
  const existingIdentifiers = new Set(existingMissionReminders.map(({ identifier }) => identifier));
  const scheduled: string[] = [];
  for (const { mission, dueAt, identifier } of desired) {
    if (existingIdentifiers.has(identifier)) {
      scheduled.push(identifier);
      continue;
    }
    try {
      await Notifications.scheduleNotificationAsync({
        identifier,
        content: {
          title: 'Un paso programado te espera',
          body: 'Evo tiene un recordatorio breve para tu agenda.',
          sound: 'default',
          data: {
            kind: 'mission_reminder',
            missionId: mission._id,
            date: mission.date,
            route: ROUTES.tabs.calendar,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          channelId: REMINDER_CHANNEL_ID,
          date: new Date(dueAt),
        },
      });
      scheduled.push(identifier);
    } catch {
      // A single invalid OS schedule must not prevent other missions from syncing.
    }
  }
  return scheduled;
}

export function notificationNavigationFromData(data: Record<string, unknown>) {
  const route = notificationRouteFromData(data);
  if (!route) return null;
  if (route !== ROUTES.tabs.calendar || typeof data.missionId !== 'string') return route;
  return {
    pathname: ROUTES.tabs.calendar,
    params: {
      missionId: data.missionId,
      ...(typeof data.date === 'number' ? { date: String(data.date) } : {}),
    },
  } as const;
}

export function notificationRouteFromData(data: Record<string, unknown>) {
  return typeof data.route === 'string' && knownRoutes.has(data.route) ? data.route : null;
}

export function configureForegroundNotifications() {
  if (Platform.OS === 'web') return false;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    return true;
  } catch {
    return false;
  }
}
