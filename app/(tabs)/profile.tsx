import { useMemo, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { SignOutButton } from '@/components/auth';
import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import {
  AppButton,
  AppScreen,
  AppText,
  DisclosureCard,
  GlassCard,
  NavRow,
  OptionCard,
} from '@/components/ui';
import { api } from '@/convex/_generated/api';
import type { Plan } from '@/convex/lib/entitlements';
import { isBillingEnabled } from '@/lib/billing';
import { paywallHref, ROUTES } from '@/lib/constants/routes';
import { colors, fontFamily, radius, spacing } from '@/lib/theme';

type Weekday = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
type Intensity = 'soft' | 'balanced' | 'intense';

type ProfileData = {
  email: string;
  name: string;
  language: string;
  country: string;
  timezone: string;
  availableDays: Weekday[];
  morningReminderTime?: string;
  nightReminderTime?: string;
  intensityLevel: Intensity;
  plan: Plan;
};

const weekdays: { value: Weekday; label: string }[] = [
  { value: 'monday', label: 'L' },
  { value: 'tuesday', label: 'M' },
  { value: 'wednesday', label: 'X' },
  { value: 'thursday', label: 'J' },
  { value: 'friday', label: 'V' },
  { value: 'saturday', label: 'S' },
  { value: 'sunday', label: 'D' },
];

const intensityOptions: {
  value: Intensity;
  title: string;
  description: string;
  tone: 'mint' | 'sky' | 'lavender';
}[] = [
  { value: 'soft', title: 'Suave', description: 'Pasos pequeños', tone: 'mint' },
  { value: 'balanced', title: 'Balance', description: 'Ritmo sostenible', tone: 'sky' },
  { value: 'intense', title: 'Intenso', description: 'Más desafío', tone: 'lavender' },
];

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const DEFAULT_LANGUAGE = 'es';

/** Mirror the `updateProfile` validators in `convex/profiles.ts`. */
const NAME_MAX_LENGTH = 80;
const COUNTRY_MAX_LENGTH = 80;
const TIMEZONE_MAX_LENGTH = 100;
const TIME_MAX_LENGTH = 5;

function ProfileLoading() {
  return (
    <AppScreen tone="lavender">
      <View style={styles.centered}>
        <ActivityIndicator color={colors.navy} />
        <AppText tone="muted">Cargando tus preferencias…</AppText>
      </View>
    </AppScreen>
  );
}

function ProfileContent() {
  const profile = useQuery(api.profiles.getProfile);

  if (profile === undefined) {
    return <ProfileLoading />;
  }

  if (profile === null) {
    return (
      <AppScreen tone="lavender">
        <View style={styles.centered}>
          <GlassCard style={styles.section}>
            <AppText variant="h2">Tu perfil aún no está listo</AppText>
            <AppText tone="muted">Cierra y vuelve a abrir la app para sincronizarlo.</AppText>
          </GlassCard>
        </View>
      </AppScreen>
    );
  }

  return <ProfileForm key={profile.email} profile={profile} />;
}

export default function ProfileTabScreen() {
  return (
    <ScreenErrorBoundary
      message="No pudimos cargar tu perfil. Revisa tu conexión e inténtalo otra vez."
      reportOperation="profile_render"
      title="Evo perdió la señal"
      tone="lavender"
    >
      {(retryKey) => <ProfileContent key={retryKey} />}
    </ScreenErrorBoundary>
  );
}

const devPlanOptions: { value: Plan; label: string }[] = [
  { value: 'free', label: 'Free' },
  { value: 'pro', label: 'Pro' },
  { value: 'max', label: 'Max' },
];

function ProfileForm({ profile }: { profile: ProfileData }) {
  const billingEnabled = isBillingEnabled();
  const router = useRouter();
  const updateProfile = useMutation(api.profiles.updateProfile);
  const setDevPlan = useMutation(api.subscriptions.setDevPlan);
  const entitlements = useQuery(api.subscriptions.getEntitlements);
  const usageSummary = useQuery(api.usageLimits.getUsageSummary, {});
  const [devPlanError, setDevPlanError] = useState<string | null>(null);
  const [settingDevPlan, setSettingDevPlan] = useState<Plan | null>(null);
  const [name, setName] = useState(profile.name);
  const [country, setCountry] = useState(profile.country);
  const [timezone, setTimezone] = useState(profile.timezone);
  const [availableDays, setAvailableDays] = useState<Weekday[]>(profile.availableDays);
  const [morningTime, setMorningTime] = useState(profile.morningReminderTime ?? '08:00');
  const [nightTime, setNightTime] = useState(profile.nightReminderTime ?? '21:00');
  const [intensity, setIntensity] = useState<Intensity>(profile.intensityLevel);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [basicExpanded, setBasicExpanded] = useState(false);
  const [rhythmExpanded, setRhythmExpanded] = useState(false);

  const savedLabel = useMemo(() => {
    if (!savedAt) return null;
    return `Guardado a las ${new Date(savedAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  }, [savedAt]);

  const toggleDay = (day: Weekday) => {
    setSavedAt(null);
    setAvailableDays((current) =>
      current.includes(day) ? current.filter((item) => item !== day) : [...current, day],
    );
  };

  const save = async () => {
    setError(null);
    setSavedAt(null);

    if (name.trim().length < 2 || name.trim().length > 80) {
      setError('Escribe un nombre de 2 a 80 caracteres.');
      return;
    }
    if (country.trim().length < 2) {
      setError('Escribe tu país.');
      return;
    }
    if (timezone.trim().length < 3) {
      setError('Escribe una zona horaria válida.');
      return;
    }
    if (availableDays.length === 0) {
      setError('Selecciona al menos un día activo.');
      return;
    }
    if (!timePattern.test(morningTime) || !timePattern.test(nightTime)) {
      setError('Usa el formato HH:MM para los horarios.');
      return;
    }

    setSaving(true);
    try {
      const result = await updateProfile({
        name: name.trim(),
        language: DEFAULT_LANGUAGE,
        country: country.trim(),
        timezone: timezone.trim(),
        availableDays,
        morningReminderTime: morningTime,
        nightReminderTime: nightTime,
        intensityLevel: intensity,
      });
      setSavedAt(result.updatedAt);
    } catch {
      setError('No pudimos guardar los cambios. Revisa tus datos e inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const switchDevPlan = async (plan: Plan) => {
    setDevPlanError(null);
    setSettingDevPlan(plan);
    try {
      await setDevPlan({ plan });
    } catch {
      setDevPlanError('No se pudo cambiar el plan de prueba.');
    } finally {
      setSettingDevPlan(null);
    }
  };

  return (
    <AppScreen contentContainerStyle={styles.screen} keyboardAvoiding scroll tone="lavender">
      <View style={styles.header}>
        <View>
          <AppText tone="lavender" variant="overline">
            TU ESPACIO
          </AppText>
          <AppText variant="display">Perfil</AppText>
        </View>
        <View style={styles.petAvatar}>
          <View style={styles.petFace} />
        </View>
      </View>

      <GlassCard style={styles.accountCard} tone="navy">
        <View style={styles.accountCopy}>
          <AppText tone="inverse" variant="h3">
            {name || profile.name}
          </AppText>
          <AppText tone="subtle" variant="caption">
            {profile.email}
          </AppText>
        </View>
        {billingEnabled ? (
          <View style={styles.planBadge}>
            <AppText tone="mint" variant="caption">
              PLAN {profile.plan.toUpperCase()}
            </AppText>
          </View>
        ) : null}
      </GlassCard>

      <View style={styles.navList}>
        <NavRow
          description="Vestidor de tu avatar y tu pet"
          glyph="✦"
          onPress={() => router.push(ROUTES.tabs.customization)}
          title="Personalizar avatar y pet"
          tone="lavender"
        />
        {billingEnabled ? (
          <NavRow
            description="Compara Free, Pro y Max"
            glyph="◈"
            onPress={() => router.push(paywallHref())}
            title="Ver planes"
            tone="sky"
          />
        ) : null}
        <NavRow
          description="Horarios y tipos de aviso"
          glyph="☀"
          onPress={() => router.push(ROUTES.tabs.notificationSettings)}
          title="Recordatorios"
          tone="mint"
        />
        <NavRow
          description="Visibilidad, historial y tu cuenta"
          glyph="◎"
          onPress={() => router.push(ROUTES.tabs.privacySettings)}
          title="Privacidad y datos"
          tone="coral"
        />
        <NavRow
          description="Reporta un problema o escribe a soporte"
          glyph="?"
          onPress={() => router.push(ROUTES.tabs.helpFeedback)}
          title="Ayuda y comentarios"
          tone="sky"
        />
      </View>

      {entitlements ? (
        <GlassCard style={styles.entitlementCard} tone="sky">
          <View style={styles.entitlementHeading}>
            <View>
              <AppText variant="h3">Tu ritmo incluido</AppText>
              <AppText tone="muted" variant="caption">
                {billingEnabled
                  ? `Límites actuales de tu plan ${entitlements.plan.toUpperCase()}.`
                  : 'Lo que tienes disponible ahora.'}
              </AppText>
            </View>
            <AppText tone="sky">◎</AppText>
          </View>
          <View style={styles.entitlementRow}>
            <View style={styles.entitlementStat}>
              <AppText variant="numeric">{entitlements.limits.activeGoals.allowance}</AppText>
              <AppText tone="muted" variant="caption">
                metas activas
              </AppText>
            </View>
            <View style={styles.entitlementStat}>
              <AppText variant="numeric">
                {usageSummary?.credits.remaining ?? entitlements.limits.aiActions.allowance}
              </AppText>
              <AppText tone="muted" variant="caption">
                créditos IA restantes
              </AppText>
            </View>
            <View style={styles.entitlementStat}>
              <AppText variant="numeric">
                {usageSummary?.coins.remaining ?? entitlements.limits.coinEarnings.allowance}
              </AppText>
              <AppText tone="muted" variant="caption">
                coins restantes
              </AppText>
            </View>
          </View>
        </GlassCard>
      ) : null}

      {__DEV__ ? (
        <GlassCard style={styles.section} tone="lavender">
          <AppText variant="h3">Dev tools</AppText>
          <AppText tone="muted" variant="caption">
            Cambia tu plan sin RevenueCat. Solo funciona si el deployment de Convex habilita
            ALLOW_PLAN_OVERRIDE.
          </AppText>
          <View style={styles.devPlanRow}>
            {devPlanOptions.map((option) => (
              <AppButton
                disabled={settingDevPlan !== null}
                key={option.value}
                label={option.label}
                loading={settingDevPlan === option.value}
                onPress={() => void switchDevPlan(option.value)}
                size="compact"
                variant={entitlements?.plan === option.value ? 'navy' : 'secondary'}
              />
            ))}
          </View>
          {devPlanError ? (
            <AppText tone="coral" variant="caption">
              {devPlanError}
            </AppText>
          ) : null}
        </GlassCard>
      ) : null}

      <DisclosureCard
        expanded={basicExpanded}
        onToggle={() => setBasicExpanded((current) => !current)}
        subtitle="Nombre, país y zona horaria"
        title="Lo básico"
      >
        <View style={styles.sectionHeading}>
          <View style={styles.sectionIconMint}>
            <AppText>✦</AppText>
          </View>
          <View style={styles.sectionTitle}>
            <AppText variant="h3">Lo básico</AppText>
            <AppText tone="muted" variant="caption">
              Para hablarte de forma más cercana.
            </AppText>
          </View>
        </View>

        <View style={styles.field}>
          <AppText variant="caption">Nombre</AppText>
          <TextInput
            accessibilityLabel="Nombre"
            autoCapitalize="words"
            maxLength={NAME_MAX_LENGTH}
            onChangeText={(value) => {
              setName(value);
              setSavedAt(null);
            }}
            placeholder="Tu nombre"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
            value={name}
          />
        </View>

        {/* TODO(#58): Restore the language picker only after Profile and pet output support i18n. */}

        <View style={styles.field}>
          <AppText variant="caption">País</AppText>
          <TextInput
            accessibilityLabel="País"
            autoCapitalize="words"
            maxLength={COUNTRY_MAX_LENGTH}
            onChangeText={(value) => {
              setCountry(value);
              setSavedAt(null);
            }}
            placeholder="Honduras"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
            value={country}
          />
        </View>

        <View style={styles.field}>
          <AppText variant="caption">Zona horaria</AppText>
          <TextInput
            accessibilityLabel="Zona horaria"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={TIMEZONE_MAX_LENGTH}
            onChangeText={(value) => {
              setTimezone(value);
              setSavedAt(null);
            }}
            placeholder="America/Tegucigalpa"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
            value={timezone}
          />
          <AppText tone="subtle" variant="caption">
            Usamos formato IANA para ajustar recordatorios y misiones.
          </AppText>
        </View>
      </DisclosureCard>

      <DisclosureCard
        expanded={rhythmExpanded}
        onToggle={() => setRhythmExpanded((current) => !current)}
        subtitle="Días activos y horarios de recordatorio"
        title="Tu ritmo"
      >
        <View style={styles.sectionHeading}>
          <View style={styles.sectionIconSky}>
            <AppText>☀</AppText>
          </View>
          <View style={styles.sectionTitle}>
            <AppText variant="h3">Tu ritmo</AppText>
            <AppText tone="muted" variant="caption">
              Evo acomodará misiones y recordatorios aquí.
            </AppText>
          </View>
        </View>

        <View style={styles.field}>
          <AppText variant="caption">Días activos</AppText>
          <View style={styles.daysRow}>
            {weekdays.map((day) => {
              const selected = availableDays.includes(day.value);
              return (
                <Pressable
                  accessibilityLabel={day.value}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  key={day.value}
                  onPress={() => toggleDay(day.value)}
                  style={[styles.day, selected && styles.dayActive]}
                >
                  <AppText tone={selected ? 'inverse' : 'muted'} variant="caption">
                    {day.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.timeField}>
            <AppText variant="caption">Mañana</AppText>
            <TextInput
              accessibilityLabel="Horario de mañana"
              keyboardType="numbers-and-punctuation"
              maxLength={TIME_MAX_LENGTH}
              onChangeText={(value) => {
                setMorningTime(value);
                setSavedAt(null);
              }}
              placeholder="08:00"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
              value={morningTime}
            />
          </View>
          <View style={styles.timeField}>
            <AppText variant="caption">Noche</AppText>
            <TextInput
              accessibilityLabel="Horario de noche"
              keyboardType="numbers-and-punctuation"
              maxLength={TIME_MAX_LENGTH}
              onChangeText={(value) => {
                setNightTime(value);
                setSavedAt(null);
              }}
              placeholder="21:00"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
              value={nightTime}
            />
          </View>
        </View>
      </DisclosureCard>

      <View style={styles.sectionStandalone}>
        <View>
          <AppText variant="h3">Intensidad</AppText>
          <AppText tone="muted" variant="caption">
            Puedes cambiarla cuando tu semana cambie.
          </AppText>
        </View>
        <View style={styles.intensityList}>
          {intensityOptions.map((option) => (
            <OptionCard
              accessibilityLabel={option.title}
              description={option.description}
              key={option.value}
              onPress={() => {
                setIntensity(option.value);
                setSavedAt(null);
              }}
              selected={intensity === option.value}
              title={option.title}
            />
          ))}
        </View>
      </View>

      {error ? (
        <View accessibilityLiveRegion="polite" style={styles.errorBox}>
          <AppText tone="coral" variant="caption">
            {error}
          </AppText>
        </View>
      ) : null}
      {savedLabel ? (
        <View accessibilityLiveRegion="polite" style={styles.savedBox}>
          <AppText tone="mint" variant="caption">
            ✓ {savedLabel}
          </AppText>
        </View>
      ) : null}

      <AppButton
        fullWidth
        label="Guardar preferencias"
        loading={saving}
        onPress={save}
        variant="navy"
      />
      <SignOutButton fullWidth variant="ghost" />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: spacing.lg,
    paddingTop: spacing.sm,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  petAvatar: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 29,
    backgroundColor: colors.mintSoft,
    borderWidth: 2,
    borderColor: colors.mint,
  },
  petFace: {
    width: 34,
    height: 26,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 4,
    borderColor: colors.sky,
  },
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.navy,
  },
  accountCopy: { flex: 1 },
  planBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.round,
    backgroundColor: colors.navySoft,
  },
  entitlementCard: { gap: spacing.md },
  entitlementHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  entitlementRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  entitlementStat: {
    flex: 1,
    minHeight: 82,
    justifyContent: 'center',
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  navList: { gap: spacing.xs },
  section: { gap: spacing.lg },
  sectionStandalone: { gap: spacing.md },
  devPlanRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionTitle: { flex: 1 },
  sectionIconMint: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.mint,
  },
  sectionIconSky: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.skySoft,
  },
  field: { gap: spacing.xs },
  input: {
    minHeight: 50,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: fontFamily.body,
    fontSize: 16,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.xxs,
  },
  day: {
    width: 39,
    height: 39,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dayActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  timeField: { flex: 1, gap: spacing.xs },
  intensityList: { gap: spacing.xs },
  errorBox: {
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.coralSoft,
  },
  savedBox: {
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.mintSoft,
  },
});
