import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { colors, radius, spacing } from '@/lib/theme';

import { AppText } from './app-text';

type PromptChipProps = Omit<PressableProps, 'children'> & {
  label: string;
  selected?: boolean;
};

export function PromptChip({ label, selected = false, style, ...pressableProps }: PromptChipProps) {
  return (
    <Pressable
      {...pressableProps}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={(state) => [
        styles.chip,
        selected && styles.selected,
        state.pressed && styles.pressed,
        typeof style === 'function' ? style(state) : style,
      ]}
    >
      <AppText variant="caption" tone={selected ? 'inverse' : 'muted'} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.round,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selected: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  pressed: {
    opacity: 0.75,
  },
  label: {
    fontWeight: '700',
  },
});
