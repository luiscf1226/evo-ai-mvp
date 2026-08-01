import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import {
  type AvatarStyle,
  type GrowthArea,
  type PetStyle,
  useOnboardingDraft,
} from '@/components/onboarding';
import { AppButton, AppScreen, AppText, GlassCard } from '@/components/ui';
import { ROUTES } from '@/lib/constants/routes';
import { colors, radius, shadows, spacing } from '@/lib/theme';

const homeHero = require('@/assets/mvp/evo-ai-home-hero.png');

const areaLabels: Record<GrowthArea, string> = {
  health_wellness: 'Salud y bienestar',
  career_studies: 'Carrera y estudios',
  relationships_social: 'Relaciones y vida social',
  personal_growth: 'Crecimiento personal',
};

const petLabels: Record<PetStyle, string> = {
  calm: 'Orbit Calma',
  focus: 'Orbit Enfoque',
  spark: 'Orbit Impulso',
};

const avatarLabels: Record<AvatarStyle, string> = {
  mint: 'Evo Menta',
  sky: 'Evo Cielo',
  lavender: 'Evo Cosmos',
};

export default function PlanPreviewScreen() {
  const router = useRouter();
  const { avatarStyle, goalText, petStyle, selectedAreas, setStep } = useOnboardingDraft();

  const adjustGoal = () => {
    setStep(goalText ? 2 : 1);
    router.replace(ROUTES.onboarding.setup);
  };

  return (
    <AppScreen contentContainerStyle={styles.screen} scroll tone="lavender">
      <View style={styles.topBar}>
        <View style={styles.completeBadge}>
          <AppText tone="mint" variant="caption">
            ✓ HISTORIA CAPTURADA
          </AppText>
        </View>
        <View style={styles.brandMark}>
          <AppText variant="bodyStrong">e</AppText>
        </View>
      </View>

      <View style={styles.heading}>
        <AppText align="center" variant="display">
          Ya entiendo hacia dónde quieres ir
        </AppText>
        <AppText align="center" tone="muted">
          Tu borrador está guardado. En el siguiente paso, Evo lo convertirá en un plan real.
        </AppText>
      </View>

      <GlassCard padded={false} style={styles.orbitCard}>
        <Image
          accessibilityLabel="Orbit listo para preparar tu plan"
          contentFit="cover"
          contentPosition="center"
          source={homeHero}
          style={styles.orbitImage}
        />
        <View style={styles.orbitMessage}>
          <AppText variant="bodyStrong">“Tu intención ya tiene forma.”</AppText>
          <AppText tone="muted" variant="caption">
            Tu avance está seguro y aún no usé IA. Primero confirmemos que esto se siente como tú.
          </AppText>
        </View>
      </GlassCard>

      <View style={styles.summaryHeader}>
        <AppText variant="h2">Tu punto de partida</AppText>
        <AppText tone="lavender" variant="overline">
          BORRADOR
        </AppText>
      </View>

      <GlassCard style={styles.goalCard} tone="lavender">
        <AppText tone="lavender" variant="overline">
          LO QUE QUIERES LOGRAR
        </AppText>
        <AppText variant="h2">
          {goalText || 'Cuéntanos tu objetivo para completar este borrador.'}
        </AppText>
      </GlassCard>

      <View style={styles.detailGrid}>
        <GlassCard style={styles.detailCard} tone="mint">
          <AppText tone="mint" variant="overline">
            ÁREAS
          </AppText>
          {selectedAreas.length > 0 ? (
            selectedAreas.map((area) => (
              <AppText key={area} variant="bodyStrong">
                {areaLabels[area]}
              </AppText>
            ))
          ) : (
            <AppText tone="muted" variant="caption">
              Sin áreas elegidas
            </AppText>
          )}
        </GlassCard>

        <GlassCard style={styles.detailCard} tone="sky">
          <AppText tone="sky" variant="overline">
            COMPAÑÍA
          </AppText>
          <AppText variant="bodyStrong">{petLabels[petStyle]}</AppText>
          <AppText tone="muted" variant="caption">
            {avatarLabels[avatarStyle]}
          </AppText>
        </GlassCard>
      </View>

      <View style={styles.nextNote}>
        <View style={styles.nextIcon}>
          <AppText variant="h2">✦</AppText>
        </View>
        <View style={styles.nextCopy}>
          <AppText variant="bodyStrong">Lo siguiente será generar tu plan</AppText>
          <AppText tone="muted" variant="caption">
            En la próxima versión verás tres misiones concretas antes de activar nada.
          </AppText>
        </View>
      </View>

      <View style={styles.actions}>
        <AppButton fullWidth label="Ajustar mi historia" onPress={adjustGoal} variant="navy" />
        <AppButton
          disabled
          fullWidth
          label="Generación con IA · Próximamente"
          variant="secondary"
        />
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: spacing.xl,
    paddingTop: spacing.sm,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  completeBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.round,
    backgroundColor: colors.surface,
  },
  brandMark: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: colors.mint,
  },
  heading: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  orbitCard: {
    minHeight: 330,
    backgroundColor: colors.surface,
  },
  orbitImage: {
    width: '100%',
    height: 330,
  },
  orbitMessage: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    left: spacing.md,
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.glassStrong,
    ...shadows.card,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  goalCard: {
    gap: spacing.sm,
  },
  detailGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  detailCard: {
    flex: 1,
    gap: spacing.xs,
  },
  nextNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  nextIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: colors.mintSoft,
  },
  nextCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  actions: {
    gap: spacing.sm,
  },
});
