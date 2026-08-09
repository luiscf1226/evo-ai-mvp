import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';

import type { ToastItem, ToastTone } from '@/lib/toast/toast';
import { colors, radius, shadows, spacing } from '@/lib/theme';

import { AppText } from './app-text';

const toneStyles: Record<
  ToastTone,
  { accent: string; background: string; border: string; label: string }
> = {
  success: {
    accent: colors.success,
    background: colors.mintSoft,
    border: colors.mint,
    label: 'Éxito',
  },
  info: {
    accent: colors.skyDeep,
    background: colors.skySoft,
    border: colors.sky,
    label: 'Info',
  },
  warning: {
    accent: colors.warning,
    background: colors.goldSoft,
    border: colors.gold,
    label: 'Aviso',
  },
  error: {
    accent: colors.danger,
    background: colors.coralSoft,
    border: colors.coral,
    label: 'Error',
  },
};

type ToastProps = {
  toast: ToastItem;
  onDismiss: (id: string) => void;
};

export function Toast({ toast, onDismiss }: ToastProps) {
  const palette = toneStyles[toast.tone];

  return (
    <Animated.View
      accessibilityLiveRegion={toast.tone === 'error' ? 'assertive' : 'polite'}
      accessibilityRole="alert"
      entering={FadeInUp.duration(220).springify()}
      exiting={FadeOutUp.duration(160)}
      style={[
        styles.toast,
        shadows.floating,
        {
          backgroundColor: palette.background,
          borderColor: palette.border,
        },
      ]}
    >
      <View style={[styles.accent, { backgroundColor: palette.accent }]} />
      <View style={styles.copy}>
        <AppText variant="overline">{palette.label}</AppText>
        <AppText variant="bodyStrong">{toast.title}</AppText>
        {toast.body ? (
          <AppText tone="muted" variant="caption">
            {toast.body}
          </AppText>
        ) : null}
        {toast.action ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => {
              toast.action?.onPress();
              onDismiss(toast.id);
            }}
            style={styles.action}
          >
            <AppText tone="sky" variant="bodyStrong">
              {toast.action.label}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      <Pressable
        accessibilityLabel="Cerrar aviso"
        accessibilityRole="button"
        hitSlop={10}
        onPress={() => onDismiss(toast.id)}
        style={styles.dismiss}
      >
        <AppText tone="subtle" variant="caption">
          Cerrar
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    backgroundColor: colors.glassStrong,
    overflow: 'hidden',
  },
  accent: {
    width: 4,
    alignSelf: 'stretch',
    borderRadius: radius.round,
  },
  copy: {
    flex: 1,
    gap: spacing.xxs,
  },
  action: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
  },
  dismiss: {
    paddingTop: spacing.xxs,
  },
});
