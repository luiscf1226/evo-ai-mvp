import { Tabs } from 'expo-router';

import { AuthRouteGate } from '@/components/auth';
import { TabBarIcon } from '@/components/navigation/tab-bar-icons';
import { colors, fontFamily, shadows, spacing } from '@/lib/theme';

/**
 * Main app tab group.
 *
 * Tab order keeps Home central while adding Calendar before the existing
 * progress/social destinations. The five-tab layout is intentionally compact
 * so dated missions stay one tap away on iOS and Android.
 */
export default function TabsLayout() {
  return (
    <AuthRouteGate mode="tabs">
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.navy,
          tabBarInactiveTintColor: colors.textSubtle,
          tabBarStyle: {
            height: 78,
            paddingTop: spacing.xs,
            paddingBottom: spacing.xs,
            backgroundColor: colors.glassStrong,
            borderTopColor: colors.border,
            ...shadows.soft,
          },
          tabBarLabelStyle: {
            fontFamily: fontFamily.body,
            fontSize: 11,
            fontWeight: '700',
          },
          sceneStyle: { backgroundColor: colors.background },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, focused }) => (
              <TabBarIcon color={color} focused={focused} name="home" />
            ),
          }}
        />
        <Tabs.Screen
          name="progress"
          options={{
            title: 'Progreso',
            tabBarIcon: ({ color, focused }) => (
              <TabBarIcon color={color} focused={focused} name="progress" />
            ),
          }}
        />
        <Tabs.Screen
          name="calendar"
          options={{
            title: 'Calendario',
            tabBarIcon: ({ color, focused }) => (
              <TabBarIcon color={color} focused={focused} name="calendar" />
            ),
          }}
        />
        <Tabs.Screen
          name="friends"
          options={{
            title: 'Amigos',
            tabBarIcon: ({ color, focused }) => (
              <TabBarIcon color={color} focused={focused} name="friends" />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Perfil',
            tabBarIcon: ({ color, focused }) => (
              <TabBarIcon color={color} focused={focused} name="profile" />
            ),
          }}
        />
        <Tabs.Screen
          name="coach"
          options={{ href: null, tabBarStyle: { display: 'none' }, title: 'Hablar con Evo' }}
        />
        <Tabs.Screen
          name="morning-checkin"
          options={{ href: null, tabBarStyle: { display: 'none' }, title: 'Check-in de mañana' }}
        />
        <Tabs.Screen
          name="customization"
          options={{ href: null, tabBarStyle: { display: 'none' }, title: 'Personalización' }}
        />
        <Tabs.Screen
          name="night-reflection"
          options={{ href: null, tabBarStyle: { display: 'none' }, title: 'Reflexión nocturna' }}
        />
        <Tabs.Screen
          name="notification-settings"
          options={{ href: null, tabBarStyle: { display: 'none' }, title: 'Recordatorios' }}
        />
        <Tabs.Screen
          name="privacy-settings"
          options={{ href: null, tabBarStyle: { display: 'none' }, title: 'Privacidad' }}
        />
        <Tabs.Screen
          name="paywall"
          options={{ href: null, tabBarStyle: { display: 'none' }, title: 'Planes' }}
        />
        <Tabs.Screen
          name="help-feedback"
          options={{ href: null, tabBarStyle: { display: 'none' }, title: 'Ayuda y comentarios' }}
        />
      </Tabs>
    </AuthRouteGate>
  );
}
