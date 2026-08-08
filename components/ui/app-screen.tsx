import type { ReactNode, Ref } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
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
  /**
   * Lifts the content above the on-screen keyboard. Turn this on for any screen
   * that hosts a `TextInput`, otherwise the keyboard covers the field and the
   * submit button below it.
   */
  keyboardAvoiding?: boolean;
  padded?: boolean;
  scroll?: boolean;
  scrollProps?: Omit<ScrollViewProps, 'contentContainerStyle'>;
  /** Escape hatch for screens that need to drive the scroll position (e.g. chat). */
  scrollRef?: Ref<ScrollView>;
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
  keyboardAvoiding = false,
  padded = true,
  scroll = false,
  scrollProps,
  scrollRef,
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

  const body = scroll ? (
    <ScrollView
      keyboardDismissMode="on-drag"
      {...scrollProps}
      contentContainerStyle={contentStyle}
      keyboardShouldPersistTaps="handled"
      ref={scrollRef}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={contentStyle}>{children}</View>
  );

  return (
    <SafeAreaView
      {...viewProps}
      style={[styles.safeArea, { backgroundColor: toneColors[tone] }, style]}
    >
      {keyboardAvoiding ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardView: {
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
