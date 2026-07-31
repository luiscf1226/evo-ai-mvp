import type { ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewProps,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, layout, spacing } from '@/lib/theme';

type AppScreenProps = ViewProps & {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  padded?: boolean;
  scroll?: boolean;
  scrollProps?: Omit<ScrollViewProps, 'contentContainerStyle'>;
  tone?: 'default' | 'mint' | 'sky' | 'lavender';
};

const toneColors = {
  default: colors.background,
  mint: colors.mintSoft,
  sky: colors.skySoft,
  lavender: colors.lavenderSoft,
} as const;

/**
 * Safe-area-aware screen shell shared by every application route.
 */
export function AppScreen({
  children,
  contentContainerStyle,
  padded = true,
  scroll = false,
  scrollProps,
  style,
  tone = 'default',
  ...viewProps
}: AppScreenProps) {
  const contentStyle = [
    styles.content,
    padded && styles.padded,
    scroll && styles.scrollContent,
    contentContainerStyle,
  ];

  return (
    <SafeAreaView
      {...viewProps}
      style={[styles.safeArea, { backgroundColor: toneColors[tone] }, style]}
    >
      {scroll ? (
        <ScrollView
          {...scrollProps}
          contentContainerStyle={contentStyle}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={contentStyle}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
    flexGrow: 1,
  },
  padded: {
    paddingHorizontal: layout.screenGutter,
  },
  scrollContent: {
    paddingTop: spacing.sm,
    paddingBottom: spacing['4xl'],
  },
});
