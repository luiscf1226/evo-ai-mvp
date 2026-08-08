import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, radius, spacing } from '@/lib/theme';

import { AppText } from './app-text';

type OptionCardProps = Omit<PressableProps, 'children' | 'style'> & {
  description: string;
  /** `radio` for one-of-many, `checkbox` for multi-select. */
  role?: 'radio' | 'checkbox';
  selected: boolean;
  style?: StyleProp<ViewStyle>;
  title: string;
};

/**
 * Selectable option with a title, an explanation and a selection mark.
 *
 * Preferred over a full-width `AppButton` whenever the choice needs supporting
 * copy: a button centers a sentence and reads as an action, not a selection.
 */
export function OptionCard({
  description,
  role = 'radio',
  selected,
  style,
  title,
  ...pressableProps
}: OptionCardProps) {
  return (
    <Pressable
      {...pressableProps}
      accessibilityRole={role}
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [
        styles.card,
        selected && styles.selected,
        pressed && styles.pressed,
        style,
      ]}
    >
      <View style={styles.copy}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText tone="muted" variant="caption">
          {description}
        </AppText>
      </View>
      <View style={[styles.mark, selected && styles.markSelected]}>
        {selected ? (
          <AppText tone="inverse" variant="caption">
            ✓
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selected: {
    borderWidth: 2,
    borderColor: colors.navy,
    backgroundColor: colors.surfaceRaised,
  },
  pressed: {
    opacity: 0.78,
  },
  copy: {
    flex: 1,
    gap: spacing.xxs,
  },
  mark: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  markSelected: {
    borderColor: colors.navy,
    backgroundColor: colors.navy,
  },
});
