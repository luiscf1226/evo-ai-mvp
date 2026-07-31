import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { colors, radius, shadows, spacing } from '@/lib/theme';

type GlassCardProps = ViewProps & {
  children: ReactNode;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  tone?: 'default' | 'mint' | 'sky' | 'lavender' | 'navy';
};

const toneColors = {
  default: colors.glassStrong,
  mint: colors.mintSoft,
  sky: colors.skySoft,
  lavender: colors.lavenderSoft,
  navy: colors.navySoft,
} as const;

export function GlassCard({
  children,
  padded = true,
  style,
  tone = 'default',
  ...viewProps
}: GlassCardProps) {
  return (
    <View
      {...viewProps}
      style={[styles.card, { backgroundColor: toneColors[tone] }, padded && styles.padded, style]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },
  padded: {
    padding: spacing.md,
  },
});
