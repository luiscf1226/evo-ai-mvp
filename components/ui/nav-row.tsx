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

type NavRowProps = Omit<PressableProps, 'children' | 'style'> & {
  /** Short glyph shown in the leading bubble. */
  glyph: string;
  /** Optional one-line explanation under the title. */
  description?: string;
  style?: StyleProp<ViewStyle>;
  title: string;
  tone?: 'mint' | 'sky' | 'lavender' | 'coral';
};

const toneBackgrounds = {
  mint: colors.mintSoft,
  sky: colors.skySoft,
  lavender: colors.lavenderSoft,
  coral: colors.coralSoft,
} as const;

/**
 * Navigation entry for settings-style lists. Replaces stacks of full-width
 * buttons, which read as several competing primary actions.
 */
export function NavRow({
  accessibilityLabel,
  description,
  glyph,
  style,
  title,
  tone = 'lavender',
  ...pressableProps
}: NavRowProps) {
  return (
    <Pressable
      {...pressableProps}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed, style]}
    >
      <View style={[styles.glyphBubble, { backgroundColor: toneBackgrounds[tone] }]}>
        <AppText tone={tone} variant="bodyStrong">
          {glyph}
        </AppText>
      </View>
      <View style={styles.copy}>
        <AppText variant="bodyStrong">{title}</AppText>
        {description ? (
          <AppText tone="muted" variant="caption">
            {description}
          </AppText>
        ) : null}
      </View>
      <AppText tone="subtle" variant="bodyStrong">
        ›
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.99 }],
  },
  glyphBubble: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  copy: {
    flex: 1,
    gap: spacing.xxs,
  },
});
