import { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Switch,
  View,
} from 'react-native';

import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import {
  AppButton,
  AppScreen,
  AppText,
  DeleteAccountModal,
  GlassCard,
  OptionCard,
} from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { isBillingEnabled } from '@/lib/billing';
import { PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from '@/lib/constants/legal';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/lib/constants/support';
import { colors, radius, spacing } from '@/lib/theme';

type ProfileVisibility = 'public' | 'friends' | 'private';

const visibilityOptions: { value: ProfileVisibility; title: string; description: string }[] = [
  {
    value: 'public',
    title: 'Público',
    description: 'Cualquiera puede encontrarte y ver tu perfil.',
  },
  {
    value: 'friends',
    title: 'Solo amigos',
    description: 'Solo tus amigos pueden verte; no apareces en búsquedas nuevas.',
  },
  { value: 'private', title: 'Privado', description: 'Nadie puede encontrarte ni ver tu perfil.' },
];

function PrivacySettingsContent() {
  const profile = useQuery(api.profiles.getProfile);

  if (profile === undefined) {
    return (
      <AppScreen tone="lavender">
        <View style={styles.loading}>
          <ActivityIndicator color={colors.navy} />
          <AppText tone="muted">Cargando tu privacidad…</AppText>
        </View>
      </AppScreen>
    );
  }

  if (profile === null) {
    return (
      <AppScreen tone="lavender">
        <View style={styles.loading}>
          <GlassCard style={styles.emptyCard}>
            <AppText variant="h2">Tu perfil aún no está listo</AppText>
            <AppText tone="muted">Vuelve a intentarlo cuando termine la sincronización.</AppText>
          </GlassCard>
        </View>
      </AppScreen>
    );
  }

  return (
    <PrivacySettingsForm
      key={profile.email}
      initialLeaderboardVisible={profile.leaderboardVisible}
      initialVisibility={profile.profileVisibility}
    />
  );
}

export default function PrivacySettingsScreen() {
  return (
    <ScreenErrorBoundary
      message="No pudimos cargar tu privacidad. Revisa tu conexión e inténtalo otra vez."
      reportOperation="privacy_settings_render"
      title="Evo perdió la señal"
      tone="lavender"
    >
      {(retryKey) => <PrivacySettingsContent key={retryKey} />}
    </ScreenErrorBoundary>
  );
}

function PrivacySettingsForm({
  initialVisibility,
  initialLeaderboardVisible,
}: {
  initialVisibility: ProfileVisibility;
  initialLeaderboardVisible: boolean;
}) {
  const router = useRouter();
  const updatePrivacySettings = useMutation(api.profiles.updatePrivacySettings);
  const deleteConversationHistory = useMutation(api.conversations.deleteConversationHistory);
  const deleteAccount = useMutation(api.accountDeletion.deleteAccount);

  const [visibility, setVisibility] = useState<ProfileVisibility>(initialVisibility);
  const [leaderboardVisible, setLeaderboardVisible] = useState(initialLeaderboardVisible);
  const [saving, setSaving] = useState(false);
  const [deletingHistory, setDeletingHistory] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);

  const saveVisibility = async (nextVisibility: ProfileVisibility, nextLeaderboard: boolean) => {
    setMessage(null);
    setSaving(true);
    try {
      await updatePrivacySettings({
        profileVisibility: nextVisibility,
        leaderboardVisible: nextLeaderboard,
      });
    } catch {
      setMessage({ tone: 'error', text: 'No pudimos guardar tu privacidad. Inténtalo de nuevo.' });
      setVisibility(initialVisibility);
      setLeaderboardVisible(initialLeaderboardVisible);
    } finally {
      setSaving(false);
    }
  };

  const selectVisibility = (value: ProfileVisibility) => {
    setVisibility(value);
    void saveVisibility(value, leaderboardVisible);
  };

  const toggleLeaderboard = (value: boolean) => {
    setLeaderboardVisible(value);
    void saveVisibility(visibility, value);
  };

  const confirmDeleteHistory = () => {
    Alert.alert(
      'Eliminar historial',
      'Se borrarán todas tus conversaciones con Evo. Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setMessage(null);
              setDeletingHistory(true);
              try {
                await deleteConversationHistory({});
                setMessage({ tone: 'info', text: 'Tu historial de conversaciones fue eliminado.' });
              } catch {
                setMessage({
                  tone: 'error',
                  text: 'No pudimos eliminar tu historial. Inténtalo de nuevo.',
                });
              } finally {
                setDeletingHistory(false);
              }
            })();
          },
        },
      ],
    );
  };

  const confirmDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await deleteAccount({});
      setDeleteModalVisible(false);
      // The auth gate signs the user out once it observes the deleted session.
    } catch {
      setMessage({ tone: 'error', text: 'No pudimos eliminar tu cuenta. Inténtalo de nuevo.' });
      setDeleteModalVisible(false);
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <AppScreen contentContainerStyle={styles.screen} scroll tone="lavender">
      <View style={styles.header}>
        <AppButton label="Volver" onPress={() => router.back()} size="compact" variant="ghost" />
        <View style={styles.headerCopy}>
          <AppText tone="lavender" variant="overline">
            TU CONTROL
          </AppText>
          <AppText variant="h1">Privacidad y datos</AppText>
          <AppText tone="muted">Decide quién te ve y qué guarda Evo sobre ti.</AppText>
        </View>
      </View>

      <GlassCard style={styles.section}>
        <AppText variant="h3">Visibilidad de tu perfil</AppText>
        <View style={styles.visibilityList}>
          {visibilityOptions.map((option) => (
            <OptionCard
              accessibilityLabel={option.title}
              description={option.description}
              disabled={saving}
              key={option.value}
              onPress={() => selectVisibility(option.value)}
              selected={visibility === option.value}
              title={option.title}
            />
          ))}
        </View>
      </GlassCard>

      <GlassCard style={styles.section} tone="mint">
        <View style={styles.leaderboardRow}>
          <View style={styles.leaderboardCopy}>
            <AppText variant="h3">Aparecer en el leaderboard</AppText>
            <AppText tone="muted" variant="caption">
              Tus amigos verán tu XP semanal en su leaderboard.
            </AppText>
          </View>
          <Switch
            accessibilityLabel="Aparecer en el leaderboard"
            disabled={saving}
            onValueChange={toggleLeaderboard}
            thumbColor={colors.white}
            trackColor={{ false: colors.borderStrong, true: colors.mintDeep }}
            value={leaderboardVisible}
          />
        </View>
      </GlassCard>

      <GlassCard style={styles.section} tone="sky">
        <AppText variant="h3">Historial de conversaciones</AppText>
        <AppText tone="muted" variant="caption">
          Borra todo lo que has hablado con Evo en check-ins, reflexiones y coach.
        </AppText>
        <AppButton
          label="Eliminar historial de conversaciones"
          loading={deletingHistory}
          onPress={confirmDeleteHistory}
          variant="secondary"
        />
      </GlassCard>

      {message ? (
        <View
          accessibilityLiveRegion="polite"
          style={[styles.message, message.tone === 'error' && styles.errorMessage]}
        >
          <AppText tone={message.tone === 'error' ? 'coral' : 'muted'} variant="caption">
            {message.text}
          </AppText>
        </View>
      ) : null}

      <GlassCard style={styles.section} tone="sky">
        <AppText variant="h3">Documentos legales</AppText>
        <AppText tone="muted" variant="caption">
          Revisa cómo tratamos tus datos y las condiciones de uso de Evo AI.
        </AppText>
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
        >
          <AppText tone="sky" variant="bodyStrong">
            Política de privacidad
          </AppText>
        </Pressable>
        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(TERMS_OF_USE_URL)}>
          <AppText tone="sky" variant="bodyStrong">
            Términos de uso
          </AppText>
        </Pressable>
      </GlassCard>

      <GlassCard style={styles.section} tone="sky">
        <AppText variant="h3">Soporte de privacidad</AppText>
        <AppText tone="muted" variant="caption">
          Para solicitudes urgentes de privacidad o cuenta, escribe a {SUPPORT_EMAIL}.
        </AppText>
        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(SUPPORT_MAILTO)}>
          <AppText tone="sky" variant="bodyStrong">
            Abrir correo de soporte
          </AppText>
        </Pressable>
      </GlassCard>

      <GlassCard style={styles.dangerSection} tone="lavender">
        <AppText variant="h3">Eliminar cuenta</AppText>
        <AppText tone="muted" variant="caption">
          Borra tu perfil, progreso, misiones, conversaciones y amigos de forma permanente.
          {isBillingEnabled()
            ? ' Una suscripción de App Store o Google Play se gestiona aparte y no se cancela al eliminar la cuenta.'
            : ''}
        </AppText>
        <AppButton
          label="Eliminar mi cuenta"
          onPress={() => setDeleteModalVisible(true)}
          variant="secondary"
        />
      </GlassCard>

      <DeleteAccountModal
        deleting={deletingAccount}
        onClose={() => setDeleteModalVisible(false)}
        onConfirm={() => void confirmDeleteAccount()}
        visible={deleteModalVisible}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  emptyCard: { gap: spacing.sm, maxWidth: 420 },
  header: { gap: spacing.lg },
  headerCopy: { gap: spacing.xs },
  section: { gap: spacing.md },
  visibilityList: { gap: spacing.sm },
  leaderboardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  leaderboardCopy: { flex: 1, gap: 2 },
  dangerSection: { gap: spacing.md, borderWidth: 1, borderColor: colors.coral },
  message: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mint,
  },
  errorMessage: { backgroundColor: colors.coralSoft, borderColor: colors.coral },
});
