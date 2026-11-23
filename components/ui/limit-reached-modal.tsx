import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { isBillingEnabled } from '@/lib/billing';
import { spacing } from '@/lib/theme';

import { AppText } from './app-text';
import { AppButton } from './buttons';
import { GlassCard } from './glass-card';

export type LimitReachedModalProps = {
  /** The concrete thing the user is missing out on (an item, a feature, a benefit). */
  benefit: string;
  onClose: () => void;
  onUpgrade: () => void;
  title: string;
  visible: boolean;
};

export function LimitReachedModal({
  benefit,
  onClose,
  onUpgrade,
  title,
  visible,
}: LimitReachedModalProps) {
  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible={visible}>
      <Pressable accessibilityLabel="Cerrar" onPress={onClose} style={styles.backdrop}>
        <Pressable onPress={(event) => event.stopPropagation()} style={styles.cardWrapper}>
          <GlassCard style={styles.card} tone="lavender">
            <AppText variant="h3">{title}</AppText>
            <AppText tone="muted">{benefit}</AppText>
            <View style={styles.actions}>
              {isBillingEnabled() ? (
                <>
                  <AppButton label="Ahora no" onPress={onClose} size="compact" variant="ghost" />
                  <AppButton label="Ver planes" onPress={onUpgrade} size="compact" variant="navy" />
                </>
              ) : (
                <AppButton label="Entendido" onPress={onClose} size="compact" variant="navy" />
              )}
            </View>
          </GlassCard>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(14, 27, 51, 0.55)',
    padding: spacing.lg,
  },
  cardWrapper: {
    width: '100%',
    maxWidth: 360,
  },
  card: {
    gap: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.xs,
  },
});
