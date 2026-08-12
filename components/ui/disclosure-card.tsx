import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/lib/theme';

import { AppIcon } from './app-icon';
import { AppText } from './app-text';

type DisclosureCardProps = {
  badge?: string;
  children: ReactNode;
  expanded: boolean;
  onToggle: () => void;
  style?: StyleProp<ViewStyle>;
  subtitle?: string;
  title: string;
};

/** Accessible progressive-disclosure surface shared by compact mobile screens. */
export function DisclosureCard({
  badge,
  children,
  expanded,
  onToggle,
  style,
  subtitle,
  title,
}: DisclosureCardProps) {
  return (
    <View style={[styles.container, style]}>
      <Pressable
        accessibilityLabel={`${expanded ? 'Ocultar' : 'Mostrar'} ${title}`}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={({ pressed }) => [styles.header, pressed && styles.pressed]}
      >
        <View style={styles.copy}>
          <View style={styles.titleRow}>
            <AppText variant="h3">{title}</AppText>
            {badge ? (
              <View style={styles.badge}>
                <AppText tone="coral" variant="caption">
                  {badge}
                </AppText>
              </View>
            ) : null}
          </View>
          {subtitle ? (
            <AppText tone="muted" variant="caption">
              {subtitle}
            </AppText>
          ) : null}
        </View>
        <View style={[styles.chevron, expanded && styles.chevronExpanded]}>
          <AppIcon color={colors.textMuted} name="chevron-down" size={18} />
        </View>
      </Pressable>
      {expanded ? <View style={styles.content}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  header: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
  },
  pressed: { opacity: 0.72 },
  copy: { flex: 1, gap: spacing.xxs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  badge: {
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.coralSoft,
  },
  chevron: { transform: [{ rotate: '0deg' }] },
  chevronExpanded: { transform: [{ rotate: '180deg' }] },
  content: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
});
