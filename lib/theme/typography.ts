import { Platform, type TextStyle } from 'react-native';

import { colors } from './colors';

export const fontFamily = {
  display: Platform.select({
    ios: 'Avenir Next',
    android: 'sans-serif',
    web: '"Avenir Next", "Trebuchet MS", sans-serif',
    default: 'System',
  }),
  body: Platform.select({
    ios: 'Avenir Next',
    android: 'sans-serif',
    web: '"Avenir Next", "Trebuchet MS", sans-serif',
    default: 'System',
  }),
  numeric: Platform.select({
    ios: 'Avenir Next',
    android: 'sans-serif-medium',
    web: '"Avenir Next", "Trebuchet MS", sans-serif',
    default: 'System',
  }),
} as const;

export const fontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 20,
  '2xl': 24,
  '3xl': 30,
  '4xl': 38,
} as const;

export const textStyles = {
  display: {
    color: colors.text,
    fontFamily: fontFamily.display,
    fontSize: fontSize['4xl'],
    fontWeight: '800',
    letterSpacing: -1.1,
    lineHeight: 44,
  },
  h1: {
    color: colors.text,
    fontFamily: fontFamily.display,
    fontSize: fontSize['3xl'],
    fontWeight: '800',
    letterSpacing: -0.7,
    lineHeight: 36,
  },
  h2: {
    color: colors.text,
    fontFamily: fontFamily.display,
    fontSize: fontSize['2xl'],
    fontWeight: '800',
    letterSpacing: -0.4,
    lineHeight: 30,
  },
  h3: {
    color: colors.text,
    fontFamily: fontFamily.display,
    fontSize: fontSize.xl,
    fontWeight: '700',
    letterSpacing: -0.2,
    lineHeight: 26,
  },
  body: {
    color: colors.text,
    fontFamily: fontFamily.body,
    fontSize: fontSize.md,
    fontWeight: '400',
    lineHeight: 22,
  },
  bodyStrong: {
    color: colors.text,
    fontFamily: fontFamily.body,
    fontSize: fontSize.md,
    fontWeight: '700',
    lineHeight: 22,
  },
  caption: {
    color: colors.textMuted,
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
    fontWeight: '500',
    lineHeight: 18,
  },
  overline: {
    color: colors.textMuted,
    fontFamily: fontFamily.body,
    fontSize: fontSize.xs,
    fontWeight: '800',
    letterSpacing: 1.5,
    lineHeight: 16,
    textTransform: 'uppercase',
  },
  button: {
    color: colors.text,
    fontFamily: fontFamily.body,
    fontSize: fontSize.md,
    fontWeight: '800',
    lineHeight: 20,
  },
  numeric: {
    color: colors.text,
    fontFamily: fontFamily.numeric,
    fontSize: fontSize.lg,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    lineHeight: 22,
  },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof textStyles;
