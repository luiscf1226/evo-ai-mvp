import { Tabs } from 'expo-router';
import { type ColorValue, StyleSheet, Text } from 'react-native';

import { colors, fontFamily, shadows, spacing } from '@/lib/theme';
import { AuthRouteGate } from '@/components/auth';

function TabIcon({ glyph, color }: { glyph: string; color: ColorValue }) {
  return <Text style={[styles.icon, { color }]}>{glyph}</Text>;
}

/**
 * Main app tab group.
 *
 * Tab order follows the validation prototype: Home, Progreso, Amigos, Perfil.
 * Home becomes the pet mission hub in Issue 19, progress in Issue 24, friends in
 * Issues 28-29 and profile in Issue 06.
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
            tabBarIcon: ({ color }) => <TabIcon glyph="◉" color={color} />,
          }}
        />
        <Tabs.Screen
          name="progress"
          options={{
            title: 'Progreso',
            tabBarIcon: ({ color }) => <TabIcon glyph="▲" color={color} />,
          }}
        />
        <Tabs.Screen
          name="friends"
          options={{
            title: 'Amigos',
            tabBarIcon: ({ color }) => <TabIcon glyph="◈" color={color} />,
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Perfil',
            tabBarIcon: ({ color }) => <TabIcon glyph="●" color={color} />,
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
      </Tabs>
    </AuthRouteGate>
  );
}

const styles = StyleSheet.create({
  icon: {
    fontSize: 18,
    lineHeight: 22,
  },
});
