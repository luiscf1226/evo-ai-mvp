import { useEffect, type ReactNode } from 'react';
import * as Notifications from 'expo-notifications';
import { type Href, useRouter } from 'expo-router';
import { Platform } from 'react-native';

import {
  configureForegroundNotifications,
  notificationRouteFromData,
} from '@/lib/notifications/notifications';

export function NotificationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (!configureForegroundNotifications()) return;

    const openResponse = (response: Notifications.NotificationResponse | null) => {
      if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
        return;
      }
      const route = notificationRouteFromData(response.notification.request.content.data ?? {});
      if (route) {
        router.push(route as Href);
        try {
          Notifications.clearLastNotificationResponse();
        } catch {
          // A development shell may expose listeners without response clearing.
        }
      }
    };

    try {
      openResponse(Notifications.getLastNotificationResponse());
      const subscription = Notifications.addNotificationResponseReceivedListener(openResponse);
      return () => subscription.remove();
    } catch {
      return;
    }
  }, [router]);

  return children;
}
