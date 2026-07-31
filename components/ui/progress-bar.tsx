import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/lib/theme';

import { AppText } from './app-text';

type ProgressBarProps = {
  accessibilityLabel?: string;
  color?: string;
  height?: number;
  label?: string;
  max?: number;
  showValue?: boolean;
  style?: StyleProp<ViewStyle>;
  trackColor?: string;
  value: number;
};

export function ProgressBar({
  accessibilityLabel,
  color = colors.mint,
  height = 10,
  label,
  max = 100,
  showValue = false,
  style,
  trackColor = colors.surfaceMuted,
  value,
}: ProgressBarProps) {
  const safeMax = Math.max(max, 1);
  const safeValue = Math.min(Math.max(value, 0), safeMax);
  const percentage = Math.round((safeValue / safeMax) * 100);

  return (
    <View style={[styles.container, style]}>
      {label || showValue ? (
        <View style={styles.labelRow}>
          {label ? <AppText variant="caption">{label}</AppText> : <View />}
          {showValue ? (
            <AppText variant="caption" tone="default" style={styles.value}>
              {percentage}%
            </AppText>
          ) : null}
        </View>
      ) : null}
      <View
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityRole="progressbar"
        accessibilityValue={{ max: safeMax, min: 0, now: safeValue }}
        style={[styles.track, { backgroundColor: trackColor, height }]}
      >
        <View
          style={[
            styles.fill,
            {
              backgroundColor: color,
              width: `${percentage}%`,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: spacing.xs,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  value: {
    fontWeight: '800',
  },
  track: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: radius.round,
  },
  fill: {
    height: '100%',
    borderRadius: radius.round,
  },
});
