/**
 * Four-point spacing scale used across layouts and components.
 */
export const spacing = {
  none: 0,
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
  '5xl': 64,
} as const;

export const layout = {
  screenGutter: spacing.lg,
  sectionGap: spacing['2xl'],
  cardPadding: spacing.md,
  contentMaxWidth: 720,
  controlHeight: 52,
  compactControlHeight: 44,
} as const;
