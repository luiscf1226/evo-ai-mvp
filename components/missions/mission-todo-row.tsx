import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { colors, radius, shadows, spacing } from '@/lib/theme';

type MissionTodoRowProps = Omit<PressableProps, 'children' | 'style'> & {
  duration: string;
  onToggleComplete?: () => void;
  pending?: boolean;
  reward: string;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
  title: string;
};

/**
 * Checklist row for Home: missions presented as todos people can check off.
 */
export function MissionTodoRow({
  duration,
  onPress,
  onToggleComplete,
  pending = false,
  reward,
  selected = false,
  style,
  title,
  ...pressableProps
}: MissionTodoRowProps) {
  return (
    <Pressable
      {...pressableProps}
      accessibilityLabel={`${title}. ${duration}. ${reward}`}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: pending }}
      disabled={pending}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        selected && styles.selected,
        pressed && styles.pressed,
        style,
      ]}
    >
      <Pressable
        accessibilityLabel={`Completar ${title}`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: false, disabled: pending }}
        disabled={pending || !onToggleComplete}
        hitSlop={8}
        onPress={onToggleComplete}
        style={styles.check}
      />
      <View style={styles.copy}>
        <AppText numberOfLines={2} variant="bodyStrong">
          {title}
        </AppText>
        <AppText tone="muted" variant="caption">
          {duration} · {reward}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },
  selected: {
    borderColor: colors.mint,
    backgroundColor: colors.mintSoft,
  },
  pressed: {
    opacity: 0.9,
  },
  check: {
    width: 26,
    height: 26,
    borderRadius: radius.round,
    borderWidth: 2,
    borderColor: colors.mintDeep,
    backgroundColor: colors.white,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
});
