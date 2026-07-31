import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppScreen, AppText } from '@/components/ui';
import { colors, spacing } from '@/lib/theme';

export function AuthLoadingScreen({ message = 'Preparando tu espacio…' }: { message?: string }) {
  return (
    <AppScreen tone="mint">
      <View style={styles.content}>
        <View style={styles.orbit}>
          <View style={styles.petFace} />
        </View>
        <ActivityIndicator color={colors.navy} size="small" />
        <AppText align="center" tone="muted">
          {message}
        </AppText>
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
