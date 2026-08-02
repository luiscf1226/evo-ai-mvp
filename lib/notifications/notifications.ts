import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { ROUTES } from '@/lib/constants/routes';

export const REMINDER_CHANNEL_ID = 'evo-reminders';

export type NotificationPreferences = {
  enabled: boolean;
  morningCheckIn: boolean;
  pendingMissions: boolean;
  nightReflection: boolean;
  streakRisk: boolean;
  rewardUnlocked: boolean;
  weeklySummary: boolean;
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
  ROUTES.tabs.morningCheckIn,
  ROUTES.tabs.nightReflection,
]);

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
