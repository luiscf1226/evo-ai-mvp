import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, shadows, spacing } from '@/lib/theme';

import { AppText } from './app-text';

export type BottomTabItem = {
  icon: string;
  key: string;
  label: string;
};

type BottomTabBarProps = {
  activeKey: string;
  items: readonly BottomTabItem[];
  onChange?: (key: string) => void;
  style?: StyleProp<ViewStyle>;
};

export function BottomTabBar({ activeKey, items, onChange, style }: BottomTabBarProps) {
  return (
    <View accessibilityRole="tablist" style={[styles.container, style]}>
      {items.map((item) => {
        const active = item.key === activeKey;

        return (
          <Pressable
            accessibilityLabel={item.label}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            key={item.key}
            onPress={() => onChange?.(item.key)}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
          >
            <View style={[styles.iconBubble, active && styles.iconBubbleActive]}>
              <AppText variant="bodyStrong" tone={active ? 'inverse' : 'muted'}>
                {item.icon}
              </AppText>
            </View>
            <AppText
              variant="caption"
              tone={active ? 'default' : 'subtle'}
              style={active && styles.activeLabel}
            >
              {item.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.xs,
    borderRadius: radius.xl,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xxs,
    paddingVertical: spacing.xs,
  },
  pressed: {
    opacity: 0.68,
  },
  iconBubble: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
  },
  iconBubbleActive: {
    backgroundColor: colors.navy,
  },
  activeLabel: {
    fontWeight: '800',
  },
});
