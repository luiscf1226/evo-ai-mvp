import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, layout, radius, spacing } from '@/lib/theme';

import { AppText } from './app-text';

export type AppButtonVariant = 'primary' | 'secondary' | 'navy' | 'ghost';

export type AppButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  fullWidth?: boolean;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
  label: string;
  loading?: boolean;
  size?: 'compact' | 'default';
  style?: StyleProp<ViewStyle>;
  variant?: AppButtonVariant;
};

const variantStyles = {
  primary: {
    button: { backgroundColor: colors.mint },
    labelTone: 'default',
    spinner: colors.navy,
  },
  secondary: {
    button: {
      backgroundColor: colors.surface,
      borderColor: colors.borderStrong,
      borderWidth: 1,
    },
    labelTone: 'default',
    spinner: colors.navy,
  },
  navy: {
    button: { backgroundColor: colors.navy },
    labelTone: 'inverse',
    spinner: colors.white,
  },
  ghost: {
    button: { backgroundColor: colors.surfaceMuted },
    labelTone: 'muted',
    spinner: colors.textMuted,
  },
} as const;

export function AppButton({
  accessibilityLabel,
  disabled = false,
  fullWidth = false,
  iconLeft,
  iconRight,
  label,
  loading = false,
  size = 'default',
  style,
  variant = 'primary',
  ...pressableProps
}: AppButtonProps) {
  const configuration = variantStyles[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      {...pressableProps}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: isDisabled }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        configuration.button,
        size === 'compact' && styles.compact,
        fullWidth && styles.fullWidth,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={configuration.spinner} />
      ) : (
        <>
          {iconLeft ? <View style={styles.icon}>{iconLeft}</View> : null}
          <AppText variant="button" tone={configuration.labelTone}>
            {label}
          </AppText>
          {iconRight ? <View style={styles.icon}>{iconRight}</View> : null}
        </>
      )}
    </Pressable>
  );
}

export function PrimaryButton(props: Omit<AppButtonProps, 'variant'>) {
  return <AppButton {...props} variant="primary" />;
}

export function SecondaryButton(props: Omit<AppButtonProps, 'variant'>) {
  return <AppButton {...props} variant="secondary" />;
}

type IconButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  icon: ReactNode;
  label: string;
  size?: 'compact' | 'default';
  style?: StyleProp<ViewStyle>;
  variant?: 'surface' | 'navy' | 'tinted';
};

const iconButtonColors = {
  surface: colors.surface,
  navy: colors.navy,
  tinted: colors.mintSoft,
} as const;

export function IconButton({
  disabled,
  icon,
  label,
  size = 'default',
  style,
  variant = 'surface',
  ...pressableProps
}: IconButtonProps) {
  return (
    <Pressable
      {...pressableProps}
      accessibilityLabel={label}
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: iconButtonColors[variant] },
        size === 'compact' && styles.iconButtonCompact,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: layout.controlHeight,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
  },
  compact: {
    minHeight: layout.compactControlHeight,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
  fullWidth: {
    width: '100%',
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.48,
  },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButton: {
    width: layout.controlHeight,
    height: layout.controlHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconButtonCompact: {
    width: layout.compactControlHeight,
    height: layout.compactControlHeight,
    borderRadius: radius.sm,
  },
});
