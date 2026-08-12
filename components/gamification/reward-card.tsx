import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/lib/theme';

import { AppText } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/app-icon';
import { ProgressBar } from '@/components/ui/progress-bar';

type RewardCardProps = {
  icon: ReactNode;
  locked?: boolean;
  meta?: string;
  progress?: number;
  style?: StyleProp<ViewStyle>;
  subtitle: string;
  title: string;
};

export function RewardCard({
  icon,
  locked = false,
  meta,
  progress,
  style,
  subtitle,
  title,
}: RewardCardProps) {
  return (
    <View
      accessibilityLabel={`${title}. ${subtitle}${locked ? '. Bloqueado' : ''}`}
      style={[styles.container, locked && styles.locked, style]}
    >
      <View style={[styles.iconBubble, locked && styles.iconBubbleLocked]}>
        {locked ? <AppIcon color={colors.textMuted} name="gift" size={24} /> : icon}
      </View>
      <View style={styles.copy}>
        <View style={styles.titleRow}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.title}>
            {title}
          </AppText>
          {meta ? (
            <AppText variant="caption" tone={locked ? 'muted' : 'lavender'}>
              {meta}
            </AppText>
          ) : null}
        </View>
        <AppText variant="caption" tone="muted" numberOfLines={2}>
          {subtitle}
        </AppText>
        {typeof progress === 'number' ? (
          <ProgressBar
            accessibilityLabel={`Progreso de ${title}`}
            color={locked ? colors.borderStrong : colors.lavender}
            height={6}
            value={progress}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minWidth: 228,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  locked: {
    backgroundColor: colors.surfaceMuted,
  },
  iconBubble: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.lavenderSoft,
  },
  iconBubbleLocked: {
    backgroundColor: colors.border,
  },
  copy: {
    flex: 1,
    gap: spacing.xxs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  title: {
    flex: 1,
  },
});
