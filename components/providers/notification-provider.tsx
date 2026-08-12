import { useEffect, useMemo, type ReactNode } from 'react';
import * as Notifications from 'expo-notifications';
import { type Href, useRouter } from 'expo-router';
import { Platform } from 'react-native';
import { useConvexAuth, useQuery } from 'convex/react';

import { api } from '@/convex/_generated/api';
import { isConvexConfigured } from '@/components/providers/convex-client-provider';
import {
  configureForegroundNotifications,
  notificationNavigationFromData,
  notificationRouteFromData,
  reconcileMissionReminders,
} from '@/lib/notifications/notifications';
import { addLocalDays, timestampForLocalDay } from '@/lib/calendar/calendar-date';

export function NotificationProvider({ children }: { children: ReactNode }) {
  if (!isConvexConfigured) return children;
  return <ConfiguredNotificationProvider>{children}</ConfiguredNotificationProvider>;
}

function ConfiguredNotificationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isAuthenticated } = useConvexAuth();
  const missionRange = useMemo(() => {
    const today = timestampForLocalDay(new Date());
    return {
      startDate: today,
      endDate: timestampForLocalDay(addLocalDays(today, 14)),
    };
  }, []);
  const preferences = useQuery(
    api.notifications.getPreferences,
    Platform.OS !== 'web' && isAuthenticated ? {} : 'skip',
  );
  const missions = useQuery(
    api.missions.getMissionsInRange,
    Platform.OS !== 'web' &&
      isAuthenticated &&
      preferences?.enabled &&
      preferences.scheduledMissions
      ? missionRange
      : 'skip',
  );

  useEffect(() => {
    if (Platform.OS === 'web' || !isAuthenticated || preferences === undefined) return;
    if (!preferences) return;
    if (!preferences.enabled || !preferences.scheduledMissions) {
      void reconcileMissionReminders([]);
      return;
    }
    if (missions === undefined) return;
    void reconcileMissionReminders(missions);
  }, [isAuthenticated, missions, preferences]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (!configureForegroundNotifications()) return;

    const openResponse = (response: Notifications.NotificationResponse | null) => {
      if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
        return;
      }
      const data = response.notification.request.content.data ?? {};
      const route = notificationRouteFromData(data);
      const navigation = notificationNavigationFromData(data);
      if (route && navigation) {
        router.push(navigation as Href);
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
