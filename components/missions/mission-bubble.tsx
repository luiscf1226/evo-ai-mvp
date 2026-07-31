import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, radius, shadows, spacing } from '@/lib/theme';

import { AppText } from '@/components/ui/app-text';

type MissionBubbleProps = Omit<PressableProps, 'children' | 'style'> & {
  completed?: boolean;
  duration: string;
  reward: string;
  style?: StyleProp<ViewStyle>;
  title: string;
  tone?: 'mint' | 'sky' | 'lavender' | 'coral';
};

const toneColors = {
  mint: colors.mintDeep,
  sky: colors.skyDeep,
  lavender: colors.lavenderDeep,
  coral: colors.coralDeep,
} as const;

export function MissionBubble({
  completed = false,
  duration,
  onPress,
  reward,
  style,
  title,
  tone = 'mint',
  ...pressableProps
}: MissionBubbleProps) {
  const accent = toneColors[tone];

  return (
    <Pressable
      {...pressableProps}
      accessibilityLabel={`${title}. ${duration}. ${reward}`}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ checked: completed }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        completed && styles.completed,
        pressed && onPress && styles.pressed,
        style,
      ]}
    >
      <View
        style={[styles.check, { borderColor: accent }, completed && { backgroundColor: accent }]}
      >
        {completed ? (
          <AppText variant="caption" tone="inverse" style={styles.checkmark}>
            ✓
          </AppText>
        ) : null}
      </View>
      <View style={styles.copy}>
        <AppText variant="bodyStrong" numberOfLines={2} style={styles.title}>
          {title}
        </AppText>
        <View style={styles.metaRow}>
          <AppText variant="caption" tone="muted" style={styles.meta}>
            {duration}
          </AppText>
          <View style={[styles.dot, { backgroundColor: accent }]} />
          <AppText variant="caption" style={[styles.reward, { color: accent }]}>
            {reward}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    minWidth: 154,
    maxWidth: 196,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  completed: {
    opacity: 0.76,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  check: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
    borderWidth: 2,
    backgroundColor: colors.surface,
  },
  checkmark: {
    fontWeight: '900',
    lineHeight: 14,
  },
  copy: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 13,
    lineHeight: 16,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  meta: {
    fontSize: 10,
    lineHeight: 13,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: radius.round,
  },
  reward: {
    fontSize: 10,
    fontWeight: '800',
    lineHeight: 13,
  },
});
