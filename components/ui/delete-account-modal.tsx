import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { isBillingEnabled } from '@/lib/billing';
import { spacing } from '@/lib/theme';

import { AppText } from './app-text';
import { AppButton } from './buttons';
import { GlassCard } from './glass-card';

export type DeleteAccountModalProps = {
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
  visible: boolean;
};

export function DeleteAccountModal({
  deleting,
  onClose,
  onConfirm,
  visible,
}: DeleteAccountModalProps) {
  const requestClose = () => {
    if (!deleting) onClose();
  };

  return (
    <Modal animationType="fade" onRequestClose={requestClose} transparent visible={visible}>
      <Pressable accessibilityLabel="Cerrar" onPress={requestClose} style={styles.backdrop}>
        <Pressable onPress={(event) => event.stopPropagation()} style={styles.cardWrapper}>
          <GlassCard style={styles.card} tone="lavender">
            <AppText variant="h3">¿Eliminar tu cuenta?</AppText>
            <AppText tone="muted">
              Se borrará tu perfil, progreso, misiones, conversaciones y amistades de forma
              permanente. No podrás deshacer esta acción.
            </AppText>
            {isBillingEnabled() ? (
              <AppText tone="muted" variant="caption">
                Eliminar tu cuenta no cancela una suscripción de App Store o Google Play. Para
                gestionar o cancelar cobros, usa Ajustes → [tu nombre] → Suscripciones (iOS) o
                Google Play → Pagos y suscripciones (Android).
              </AppText>
            ) : null}
            <View style={styles.actions}>
              <AppButton
                disabled={deleting}
                label="Cancelar"
                onPress={onClose}
                size="compact"
                variant="ghost"
              />
              <AppButton
                label="Eliminar cuenta"
                loading={deleting}
                onPress={onConfirm}
                size="compact"
                variant="navy"
              />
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
