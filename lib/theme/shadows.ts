import { Platform, type ViewStyle } from 'react-native';

import { colors } from './colors';

type ShadowSet = Record<'soft' | 'card' | 'floating', ViewStyle>;

export const shadows: ShadowSet = {
  soft: Platform.select({
    web: {
      boxShadow: '0 8px 24px rgba(44, 65, 96, 0.08)',
    },
    default: {
      shadowColor: colors.navy,
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: 0.07,
      shadowRadius: 12,
      elevation: 3,
    },
  }),
  card: Platform.select({
    web: {
      boxShadow: '0 12px 32px rgba(44, 65, 96, 0.12)',
    },
    default: {
      shadowColor: colors.navy,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.11,
      shadowRadius: 16,
      elevation: 5,
    },
  }),
  floating: Platform.select({
    web: {
      boxShadow: '0 18px 44px rgba(44, 65, 96, 0.17)',
    },
    default: {
      shadowColor: colors.navy,
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.16,
      shadowRadius: 22,
      elevation: 8,
    },
  }),
};
