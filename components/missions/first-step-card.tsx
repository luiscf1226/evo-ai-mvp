import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppButton } from '@/components/ui/buttons';
import { AppText } from '@/components/ui/app-text';
import { GlassCard } from '@/components/ui/glass-card';
import { colors, radius, spacing } from '@/lib/theme';

type FirstStepCardProps = {
  duration: string;
  onComplete: () => void;
  pending?: boolean;
  petName: string;
  reward: string;
  style?: StyleProp<ViewStyle>;
  title: string;
};

/**
 * First-use guide on Home. Shown only until the person earns their first XP,
 * so the very first screen after activating a plan answers "what do I do now?"
 * with one mission and one button instead of a collapsed list.
 */
export function FirstStepCard({
  duration,
  onComplete,
  pending = false,
  petName,
  reward,
  style,
  title,
}: FirstStepCardProps) {
  return (
    <GlassCard accessibilityLabel="Tu primer paso" style={[styles.card, style]} tone="mint">
      <AppText tone="mint" variant="overline">
        TU PRIMER PASO
      </AppText>
      <AppText variant="h3">{title}</AppText>
      <View style={styles.metaRow}>
        <View style={styles.chip}>
          <AppText variant="caption">◷ {duration}</AppText>
        </View>
        <View style={styles.chip}>
          <AppText tone="lavender" variant="caption">
            +{reward}
          </AppText>
        </View>
      </View>
      <AppText tone="muted" variant="caption">
        Hazla ahora y márcala aquí cuando termines. {petName} ganará experiencia contigo.
      </AppText>
      <AppButton
        accessibilityLabel={`Marcar como hecha: ${title}`}
        fullWidth
        label="Ya la hice"
        loading={pending}
        onPress={onComplete}
        variant="navy"
      />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.surface,
  },
});
