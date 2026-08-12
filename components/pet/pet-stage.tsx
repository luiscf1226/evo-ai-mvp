import type { ReactNode } from 'react';
import { Image, type ImageProps } from 'expo-image';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, shadows, spacing } from '@/lib/theme';

import { AppText } from '@/components/ui/app-text';
import { ProgressBar } from '@/components/ui/progress-bar';

type PetStageProps = {
  children?: ReactNode;
  imageSource: ImageProps['source'];
  level?: number;
  message?: string;
  onPetPress?: () => void;
  petAccessibilityHint?: string;
  petAccessibilityLabel?: string;
  progress?: number;
  style?: StyleProp<ViewStyle>;
  title?: string;
  /** Real XP left in the current level. Falls back to percent copy when omitted. */
  xpToNextLevel?: number;
};

/**
 * Pet-first hero surface. Missions are supplied as children so screens can
 * arrange two or three bubbles around Evo without turning the view into a list.
 */
export function PetStage({
  children,
  imageSource,
  level = 1,
  message,
  onPetPress,
  petAccessibilityHint,
  petAccessibilityLabel = 'Orbit',
  progress = 0,
  style,
  title = 'Evo está contigo',
  xpToNextLevel,
}: PetStageProps) {
  // `progress` is a percentage, so it can only describe how far the bar has
  // filled — never an XP amount. Screens that know the real remainder pass it in.
  const progressCopy =
    xpToNextLevel === undefined
      ? `${Math.max(100 - progress, 0)}% para avanzar`
      : `${xpToNextLevel} XP para avanzar`;

  return (
    <View style={[styles.container, style]}>
      <View style={styles.header}>
        <View style={styles.levelBadge}>
          <AppText variant="bodyStrong" tone="inverse">
            {level}
          </AppText>
        </View>
        <View style={styles.headerCopy}>
          <AppText variant="bodyStrong">{title}</AppText>
          <AppText variant="caption" tone="muted">
            Nivel {level} · {progressCopy}
          </AppText>
        </View>
      </View>

      <View style={styles.imageStage}>
        <View style={styles.auraSky} />
        <View style={styles.auraLavender} />
        <Pressable
          accessibilityHint={petAccessibilityHint}
          accessibilityLabel={petAccessibilityLabel}
          accessibilityRole="button"
          disabled={!onPetPress}
          onPress={onPetPress}
          style={styles.image}
        >
          <Image
            contentFit="contain"
            contentPosition="center"
            source={imageSource}
            style={styles.petArtwork}
          />
        </Pressable>
        <View pointerEvents="box-none" style={styles.bubbles}>
          {children}
        </View>
      </View>

      <View style={styles.footer}>
        {message ? (
          <View style={styles.messageBubble}>
            <View style={styles.messageDot} />
            <AppText variant="caption" tone="muted" style={styles.message}>
              {message}
            </AppText>
          </View>
        ) : null}
        <ProgressBar
          accessibilityLabel={`Progreso al nivel ${level + 1}`}
          color={colors.mint}
          height={8}
          max={100}
          value={progress}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    borderRadius: radius['2xl'],
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.floating,
  },
  header: {
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.glassStrong,
  },
  levelBadge: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.navy,
  },
  headerCopy: {
    flex: 1,
  },
  imageStage: {
    height: 390,
    overflow: 'hidden',
    backgroundColor: colors.skySoft,
  },
  image: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  petArtwork: {
    position: 'absolute',
    top: 100,
    right: 88,
    bottom: 100,
    left: 88,
  },
  auraSky: {
    position: 'absolute',
    top: 22,
    left: -60,
    width: 210,
    height: 210,
    borderRadius: radius.round,
    backgroundColor: colors.skySoft,
  },
  auraLavender: {
    position: 'absolute',
    right: -72,
    bottom: 26,
    width: 230,
    height: 230,
    borderRadius: radius.round,
    backgroundColor: colors.lavenderSoft,
  },
  bubbles: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  footer: {
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.surface,
  },
  messageBubble: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  messageDot: {
    width: 8,
    height: 8,
    marginTop: 5,
    borderRadius: radius.round,
    backgroundColor: colors.mint,
  },
  message: {
    flex: 1,
  },
});
