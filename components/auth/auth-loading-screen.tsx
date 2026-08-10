import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppButton, AppScreen, AppText } from '@/components/ui';
import { colors, spacing } from '@/lib/theme';

type AuthLoadingScreenProps = {
  message?: string;
  detail?: string;
  primaryAction?: { label: string; onPress: () => void };
  secondaryAction?: { label: string; onPress: () => void };
};

export function AuthLoadingScreen({
  message = 'Preparando tu espacio…',
  detail,
  primaryAction,
  secondaryAction,
}: AuthLoadingScreenProps) {
  return (
    <AppScreen tone="mint">
      <View style={styles.content}>
        <View style={styles.orbit}>
          <View style={styles.petFace} />
        </View>
        {!primaryAction ? <ActivityIndicator color={colors.navy} size="small" /> : null}
        <AppText align="center" tone="muted">
          {message}
        </AppText>
        {detail ? (
          <AppText align="center" tone="subtle" variant="caption">
            {detail}
          </AppText>
        ) : null}
        {primaryAction ? (
          <AppButton label={primaryAction.label} onPress={primaryAction.onPress} variant="navy" />
        ) : null}
        {secondaryAction ? (
          <AppButton
            label={secondaryAction.label}
            onPress={secondaryAction.onPress}
            variant="ghost"
          />
        ) : null}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  orbit: {
    width: 82,
    height: 82,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 41,
    backgroundColor: colors.skySoft,
    borderWidth: 2,
    borderColor: colors.lavender,
  },
  petFace: {
    width: 44,
    height: 36,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 6,
    borderColor: colors.mint,
  },
});
