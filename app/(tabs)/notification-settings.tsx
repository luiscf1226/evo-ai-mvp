import { useEffect, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import * as Device from 'expo-device';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';

import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import { AppButton, AppScreen, AppText, GlassCard } from '@/components/ui';
import { OrbitPetImage } from '@/components/pet';
import { api } from '@/convex/_generated/api';
import {
  getNotificationPermissionState,
  requestNotificationSetup,
  syncDailyReminders,
  type NotificationPreferences,
  type PermissionState,
} from '@/lib/notifications/notifications';
import { colors, fontFamily, radius, spacing } from '@/lib/theme';

type PreferenceKey =
  | 'morningCheckIn'
  | 'pendingMissions'
  | 'nightReflection'
  | 'streakRisk'
  | 'rewardUnlocked'
  | 'weeklySummary';

const reminderOptions: {
  key: PreferenceKey;
  title: string;
  description: string;
  accent: string;
}[] = [
  {
    key: 'morningCheckIn',
    title: 'Check-in de mañana',
    description: 'Evo te ayuda a ajustar el día a tu energía.',
    accent: colors.mint,
  },
  {
    key: 'pendingMissions',
    title: 'Misiones pendientes',
    description: 'Un toque amable cuando algo importante siga esperando.',
    accent: colors.sky,
  },
  {
    key: 'nightReflection',
    title: 'Reflexión nocturna',
    description: 'Cierra el día, reconoce avances y suelta lo pendiente.',
    accent: colors.lavender,
  },
  {
    key: 'streakRisk',
    title: 'Racha en riesgo',
    description: 'Solo cuando un paso breve todavía pueda cuidar tu racha.',
    accent: colors.coral,
  },
  {
    key: 'rewardUnlocked',
    title: 'Recompensa desbloqueada',
    description: 'Celebra evoluciones, accesorios y logros nuevos.',
    accent: colors.gold,
  },
  {
    key: 'weeklySummary',
    title: 'Resumen semanal',
    description: 'Una mirada corta a tu progreso y al siguiente paso.',
    accent: colors.navy,
  },
];

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function permissionLabel(permission: PermissionState) {
  if (permission === 'granted') return 'Permitidas en este dispositivo';
  if (permission === 'denied') return 'Bloqueadas en los ajustes del dispositivo';
  if (permission === 'unavailable') return 'No disponibles en este entorno';
  return 'Aún no solicitadas';
}

function NotificationSettingsContent() {
  const preferences = useQuery(api.notifications.getPreferences);

  if (preferences === undefined) {
    return (
      <AppScreen tone="sky">
        <View style={styles.loading}>
          <ActivityIndicator color={colors.navy} />
          <AppText tone="muted">Preparando tus recordatorios…</AppText>
        </View>
      </AppScreen>
    );
  }

  if (preferences === null) {
    return (
      <AppScreen tone="sky">
        <View style={styles.loading}>
          <GlassCard style={styles.emptyCard}>
            <AppText variant="h2">Tu perfil aún no está listo</AppText>
            <AppText tone="muted">Vuelve a intentarlo cuando termine la sincronización.</AppText>
          </GlassCard>
        </View>
      </AppScreen>
    );
  }

  return <NotificationSettingsForm key={preferences.timezone} initial={preferences} />;
}

export default function NotificationSettingsScreen() {
  return (
    <ScreenErrorBoundary
      message="No pudimos cargar tus recordatorios. Revisa tu conexión e inténtalo otra vez."
      reportOperation="notification_settings_render"
      title="Evo perdió la señal"
      tone="sky"
    >
      {(retryKey) => <NotificationSettingsContent key={retryKey} />}
    </ScreenErrorBoundary>
  );
}

function NotificationSettingsForm({ initial }: { initial: NotificationPreferences }) {
  const router = useRouter();
  const updatePreferences = useMutation(api.notifications.updatePreferences);
  const registerPushToken = useMutation(api.notifications.registerPushToken);
  const [form, setForm] = useState(initial);
  const [permission, setPermission] = useState<PermissionState>('undetermined');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);

  useEffect(() => {
    void getNotificationPermissionState().then(setPermission);
  }, []);

  const toggle = (key: PreferenceKey) => {
    setMessage(null);
    setForm((current) => ({ ...current, [key]: !current[key] }));
  };

  const save = async () => {
    setMessage(null);
    if (!timePattern.test(form.morningReminderTime) || !timePattern.test(form.nightReminderTime)) {
      setMessage({ tone: 'error', text: 'Usa horarios de 24 horas en formato HH:MM.' });
      return;
    }

    setSaving(true);
    try {
      let effective = form;
      let setupMessage: string | null = null;
      if (form.enabled) {
        const setup = await requestNotificationSetup();
        setPermission(setup.permission);
        if (setup.permission !== 'granted') {
          effective = { ...form, enabled: false };
          setForm(effective);
          setupMessage =
            setup.permission === 'denied'
              ? 'Los recordatorios siguen apagados. Puedes habilitarlos desde los ajustes del dispositivo.'
              : 'Este entorno no puede programar notificaciones. Tus preferencias quedaron guardadas sin activarlas.';
        } else if (setup.pushToken && (Platform.OS === 'ios' || Platform.OS === 'android')) {
          await registerPushToken({
            token: setup.pushToken,
            platform: Platform.OS,
            deviceName: Device.modelName ?? undefined,
          });
        } else if (setup.pushUnavailableReason === 'expo-go') {
          setupMessage =
            'Los recordatorios locales están activos. Expo Go no registra push; usa un development build para probarlos.';
        } else if (setup.pushUnavailableReason) {
          setupMessage =
            'Los recordatorios locales están activos. El registro push se completará en un dispositivo configurado.';
        }
      }

      await updatePreferences({
        enabled: effective.enabled,
        morningCheckIn: effective.morningCheckIn,
        pendingMissions: effective.pendingMissions,
        nightReflection: effective.nightReflection,
        streakRisk: effective.streakRisk,
        rewardUnlocked: effective.rewardUnlocked,
        weeklySummary: effective.weeklySummary,
        morningReminderTime: effective.morningReminderTime,
        nightReminderTime: effective.nightReminderTime,
      });
      await syncDailyReminders(effective);
      setMessage({
        tone: 'info',
        text:
          setupMessage ??
          (effective.enabled
            ? 'Listo. Evo respetará estos horarios sin llenar tu día de avisos.'
            : 'Recordatorios apagados. Puedes volver cuando quieras.'),
      });
    } catch {
      setMessage({
        tone: 'error',
        text: 'No pudimos guardar los recordatorios. Inténtalo de nuevo.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen contentContainerStyle={styles.screen} keyboardAvoiding scroll tone="sky">
      <View style={styles.header}>
        <AppButton label="Volver" onPress={() => router.back()} size="compact" variant="ghost" />
        <View style={styles.headerCopy}>
          <AppText tone="sky" variant="overline">
            EVO TE ACOMPAÑA
          </AppText>
          <AppText variant="h1">Recordatorios</AppText>
          <AppText tone="muted">
            Elige cuándo quieres que Evo aparezca. Tú mantienes el control.
          </AppText>
        </View>
      </View>

      <GlassCard style={styles.masterCard} tone="mint">
        <View style={styles.petMark}>
          <OrbitPetImage mood="greeting" size={48} />
        </View>
        <View style={styles.masterCopy}>
          <AppText variant="h3">Recordatorios de Evo</AppText>
          <AppText tone="muted" variant="caption">
            {permissionLabel(permission)}
          </AppText>
        </View>
        <Switch
          accessibilityLabel="Activar recordatorios"
          onValueChange={(enabled) => {
            setMessage(null);
            setForm((current) => ({ ...current, enabled }));
          }}
          thumbColor={colors.white}
          trackColor={{ false: colors.borderStrong, true: colors.mintDeep }}
          value={form.enabled}
        />
      </GlassCard>

      <View style={styles.frequencyNote}>
        <View style={styles.frequencyDot} />
        <AppText tone="muted" variant="caption">
          Por defecto: máximo dos avisos diarios, mañana y noche.
        </AppText>
      </View>

      <View style={styles.sectionHeading}>
        <AppText variant="h2">Qué quieres recibir</AppText>
        <AppText tone="muted">Apaga cualquier tipo sin perder tus preferencias.</AppText>
      </View>

      <View style={styles.reminderList}>
        {reminderOptions.map((option) => (
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: form[option.key], disabled: !form.enabled }}
            disabled={!form.enabled}
            key={option.key}
            onPress={() => toggle(option.key)}
            style={({ pressed }) => [
              styles.reminderRow,
              !form.enabled && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.accent, { backgroundColor: option.accent }]} />
            <View style={styles.reminderCopy}>
              <AppText variant="bodyStrong">{option.title}</AppText>
              <AppText tone="muted" variant="caption">
                {option.description}
              </AppText>
            </View>
            <Switch
              accessibilityLabel={option.title}
              disabled={!form.enabled}
              onValueChange={() => toggle(option.key)}
              thumbColor={colors.white}
              trackColor={{ false: colors.borderStrong, true: option.accent }}
              value={form[option.key]}
            />
          </Pressable>
        ))}
      </View>

      <GlassCard style={styles.scheduleCard} tone="lavender">
        <View style={styles.sectionHeading}>
          <AppText variant="h2">Tus dos momentos</AppText>
          <AppText tone="muted" variant="caption">
            Zona horaria: {form.timezone}
          </AppText>
        </View>
        <View style={styles.timeGrid}>
          <View style={styles.timeField}>
            <AppText variant="bodyStrong">Mañana</AppText>
            <TextInput
              accessibilityLabel="Hora del check-in de mañana"
              editable={form.enabled && form.morningCheckIn}
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              onChangeText={(morningReminderTime) =>
                setForm((current) => ({ ...current, morningReminderTime }))
              }
              placeholder="08:00"
              placeholderTextColor={colors.textSubtle}
              style={styles.timeInput}
              value={form.morningReminderTime}
            />
          </View>
          <View style={styles.timeField}>
            <AppText variant="bodyStrong">Noche</AppText>
            <TextInput
              accessibilityLabel="Hora de la reflexión nocturna"
              editable={form.enabled && form.nightReflection}
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              onChangeText={(nightReminderTime) =>
                setForm((current) => ({ ...current, nightReminderTime }))
              }
              placeholder="21:00"
              placeholderTextColor={colors.textSubtle}
              style={styles.timeInput}
              value={form.nightReminderTime}
            />
          </View>
        </View>
      </GlassCard>

      {message ? (
        <View style={[styles.message, message.tone === 'error' && styles.errorMessage]}>
          <AppText tone={message.tone === 'error' ? 'coral' : 'muted'} variant="caption">
            {message.text}
          </AppText>
        </View>
      ) : null}

      {permission === 'denied' ? (
        <AppButton
          label="Abrir ajustes del dispositivo"
          onPress={() => Linking.openSettings()}
          variant="secondary"
        />
      ) : null}
      <AppButton
        fullWidth
        label="Guardar recordatorios"
        loading={saving}
        onPress={save}
        variant="navy"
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
  masterCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  petMark: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
    backgroundColor: colors.mintSoft,
  },
  masterCopy: { flex: 1, gap: 2 },
  frequencyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  frequencyDot: {
    width: 8,
    height: 8,
    borderRadius: radius.round,
    backgroundColor: colors.mintDeep,
  },
  sectionHeading: { gap: spacing.xs },
  reminderList: { gap: spacing.sm },
  reminderRow: {
    minHeight: 80,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  accent: { width: 5, alignSelf: 'stretch', borderRadius: radius.round },
  reminderCopy: { flex: 1, gap: 3 },
  disabled: { opacity: 0.48 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
  scheduleCard: { gap: spacing.lg },
  timeGrid: { flexDirection: 'row', gap: spacing.md },
  timeField: { flex: 1, gap: spacing.xs },
  timeInput: {
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.navy,
    fontFamily: fontFamily.numeric,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  message: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mint,
  },
  errorMessage: { backgroundColor: colors.coralSoft, borderColor: colors.coral },
});
