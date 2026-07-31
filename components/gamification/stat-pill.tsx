import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, shadows, spacing } from '@/lib/theme';

import { AppText } from '@/components/ui/app-text';

type StatPillProps = {
  icon?: string;
  label: string;
  style?: StyleProp<ViewStyle>;
  tone?: 'mint' | 'sky' | 'lavender' | 'coral' | 'gold' | 'neutral';
  value: string | number;
};

const toneStyles = {
  mint: { accent: colors.mintDeep, background: colors.mintSoft },
  sky: { accent: colors.skyDeep, background: colors.skySoft },
  lavender: { accent: colors.lavenderDeep, background: colors.lavenderSoft },
  coral: { accent: colors.coralDeep, background: colors.coralSoft },
  gold: { accent: colors.warning, background: colors.goldSoft },
  neutral: { accent: colors.textMuted, background: colors.surface },
} as const;

export function StatPill({ icon, label, style, tone = 'neutral', value }: StatPillProps) {
  const configuration = toneStyles[tone];

  return (
    <View
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.container, { backgroundColor: configuration.background }, style]}
    >
      {icon ? (
        <View style={[styles.iconBubble, { backgroundColor: configuration.accent }]}>
          <AppText variant="caption" tone="inverse" style={styles.icon}>
            {icon}
          </AppText>
        </View>
      ) : null}
      <View style={styles.copy}>
        <AppText variant="numeric" style={styles.value}>
          {value}
        </AppText>
        <AppText variant="caption" tone="muted" style={styles.label}>
          {label}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },
  iconBubble: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  icon: {
    fontWeight: '900',
  },
  copy: {
    gap: 1,
  },
  value: {
    fontSize: 15,
    lineHeight: 17,
  },
  label: {
    fontSize: 10,
    lineHeight: 13,
  },
});
