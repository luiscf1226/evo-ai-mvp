import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppScreen, AppText, GlassCard } from '@/components/ui';
import { ROUTES } from '@/lib/constants/routes';
import { colors, radius, spacing } from '@/lib/theme';

const petImage = require('@/assets/mvp/evo-ai-pet-final-reference.png');

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <AppScreen contentContainerStyle={styles.screen} scroll tone="mint">
      <View style={styles.brandRow}>
        <View style={styles.mark}>
          <AppText variant="bodyStrong">e</AppText>
        </View>
        <AppText variant="bodyStrong">Evo AI</AppText>
        <View style={styles.betaBadge}>
          <AppText tone="lavender" variant="caption">
            BETA
          </AppText>
        </View>
      </View>

      <View style={styles.copy}>
        <AppText align="center" variant="display">
          Convierte tus metas en una aventura
        </AppText>
        <AppText align="center" tone="muted">
          Tu compañero Evo transforma cada pequeño paso en progreso visible.
        </AppText>
      </View>

      <GlassCard padded={false} style={styles.hero}>
        <View style={styles.auraMint} />
        <View style={styles.auraLavender} />
        <Image
          accessibilityLabel="Orbit, tu compañero de crecimiento"
          contentFit="contain"
          source={petImage}
          style={styles.pet}
        />
        <View style={styles.message}>
          <AppText align="center" variant="bodyStrong">
            “Hoy empezamos juntos.”
          </AppText>
        </View>
      </GlassCard>

      <View style={styles.actions}>
        <AppButton
          fullWidth
          label="Comenzar mi evolución"
          onPress={() => router.push(ROUTES.auth.signIn)}
          variant="navy"
        />
        <AppText align="center" tone="subtle" variant="caption">
          Sin tarjeta · Tu progreso empieza en Free
        </AppText>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: spacing.xl,
    paddingTop: spacing.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  mark: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: colors.mint,
  },
  betaBadge: {
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.lavenderSoft,
  },
  copy: {
    gap: spacing.sm,
    alignItems: 'center',
  },
  hero: {
    minHeight: 360,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  pet: {
    width: '92%',
    height: 285,
  },
  auraMint: {
    position: 'absolute',
    top: -50,
    left: -70,
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: colors.mintSoft,
  },
  auraLavender: {
    position: 'absolute',
    right: -55,
    bottom: -65,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: colors.lavenderSoft,
  },
  message: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    left: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.glassStrong,
  },
  actions: {
    gap: spacing.sm,
  },
});
