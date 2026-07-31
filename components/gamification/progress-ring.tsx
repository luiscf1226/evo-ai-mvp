import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from '@/lib/theme';

import { AppText } from '@/components/ui/app-text';

const SEGMENT_COUNT = 16;

type ProgressRingProps = {
  color?: string;
  inverse?: boolean;
  label?: string;
  max?: number;
  size?: number;
  style?: StyleProp<ViewStyle>;
  trackColor?: string;
  value: number;
};

export function ProgressRing({
  color = colors.mint,
  inverse = false,
  label = 'XP',
  max = 100,
  size = 116,
  style,
  trackColor = colors.borderStrong,
  value,
}: ProgressRingProps) {
  const safeMax = Math.max(max, 1);
  const safeValue = Math.min(Math.max(value, 0), safeMax);
  const percentage = Math.round((safeValue / safeMax) * 100);
  const activeSegments = Math.round((percentage / 100) * SEGMENT_COUNT);
  const segmentWidth = Math.max(5, Math.round(size * 0.055));
  const segmentHeight = Math.max(13, Math.round(size * 0.15));
  const distance = size / 2 - segmentHeight / 2;

  return (
    <View
      accessibilityLabel={`${label}: ${percentage}%`}
      accessibilityRole="progressbar"
      accessibilityValue={{ max: safeMax, min: 0, now: safeValue }}
      style={[styles.container, { height: size, width: size }, style]}
    >
      {Array.from({ length: SEGMENT_COUNT }, (_, index) => {
        const angle = (index / SEGMENT_COUNT) * Math.PI * 2 - Math.PI / 2;

        return (
          <View
            key={index}
            style={[
              styles.segment,
              {
                backgroundColor: index < activeSegments ? color : trackColor,
                height: segmentHeight,
                left: size / 2 - segmentWidth / 2 + Math.cos(angle) * distance,
                top: size / 2 - segmentHeight / 2 + Math.sin(angle) * distance,
                transform: [{ rotate: `${angle + Math.PI / 2}rad` }],
                width: segmentWidth,
              },
            ]}
          />
        );
      })}
      <View style={styles.center}>
        <AppText variant="h2" tone={inverse ? 'inverse' : 'default'}>
          {percentage}%
        </AppText>
        <AppText variant="overline" tone={inverse ? 'inverse' : 'muted'}>
          {label}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segment: {
    position: 'absolute',
    borderRadius: 999,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
