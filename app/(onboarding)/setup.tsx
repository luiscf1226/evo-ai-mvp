import { useEffect, useState, type ReactNode } from 'react';
import { Image, type ImageProps } from 'expo-image';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import {
  type AvatarStyle,
  type GrowthArea,
  type PetStyle,
  useOnboardingDraft,
} from '@/components/onboarding';
import { ScreenErrorBoundary } from '@/components/system/screen-error-boundary';
import { AppButton, AppScreen, AppText, GlassCard, ProgressBar, PromptChip } from '@/components/ui';
import { paywallHref, ROUTES } from '@/lib/constants/routes';
import { trackEvent } from '@/lib/observability';
import { colors, fontFamily, radius, shadows, spacing } from '@/lib/theme';

const homeHero = require('@/assets/mvp/evo-ai-home-hero.png');
const petOptionsImage = require('@/assets/mvp/evo-ai-pet-plan-tiers-sheet.png');
const avatarOptionsImage = require('@/assets/mvp/evo-ai-non-human-avatar-options.png');

const areaOptions: {
  value: GrowthArea;
  title: string;
  description: string;
  glyph: string;
  tone: 'mint' | 'sky' | 'lavender' | 'coral';
}[] = [
  {
    value: 'health_wellness',
    title: 'Salud y bienestar',
    description: 'Energía, movimiento y hábitos',
    glyph: '♡',
    tone: 'mint',
  },
  {
    value: 'career_studies',
    title: 'Carrera y estudios',
    description: 'Enfoque, aprendizaje y avance',
    glyph: '↗',
    tone: 'sky',
  },
  {
    value: 'relationships_social',
    title: 'Relaciones y vida social',
    description: 'Conexión, confianza y presencia',
    glyph: '◎',
    tone: 'coral',
  },
  {
    value: 'personal_growth',
    title: 'Crecimiento personal',
    description: 'Disciplina, calma y propósito',
    glyph: '✦',
    tone: 'lavender',
  },
];

const quickPrompts = [
  'Quiero tener más disciplina.',
  'Quiero mejorar mi físico.',
  'Quiero avanzar en mi carrera.',
  'Quiero tener más confianza.',
];

const petOptions: {
  value: PetStyle;
  title: string;
  description: string;
  position: ImageProps['contentPosition'];
}[] = [
  {
    value: 'calm',
    title: 'Orbit Calma',
    description: 'Cálido y paciente',
    position: { left: '8%' },
  },
  {
    value: 'focus',
    title: 'Orbit Enfoque',
    description: 'Claro y constante',
    position: { left: '50%' },
  },
  {
    value: 'spark',
    title: 'Orbit Impulso',
    description: 'Enérgico y celebrador',
    position: { left: '92%' },
  },
];

const avatarOptions: {
  value: AvatarStyle;
  title: string;
  description: string;
  position: ImageProps['contentPosition'];
}[] = [
  {
    value: 'mint',
    title: 'Evo Menta',
    description: 'Equilibrio',
    position: { left: '8%' },
  },
  {
    value: 'sky',
    title: 'Evo Cielo',
    description: 'Claridad',
    position: { left: '50%' },
  },
  {
    value: 'lavender',
    title: 'Evo Cosmos',
    description: 'Imaginación',
    position: { left: '92%' },
  },
];

type StepShellProps = {
  children: ReactNode;
  continueDisabled?: boolean;
  continueLabel: string;
  /** Steps that host a `TextInput` need the content lifted above the keyboard. */
  keyboardAvoiding?: boolean;
  onContinue: () => void | Promise<void>;
  step: number;
};

function StepShell({
  children,
  continueDisabled = false,
  continueLabel,
  keyboardAvoiding = false,
  onContinue,
  step,
}: StepShellProps) {
  const { clearSaveError, isSaving, saveError, setStep } = useOnboardingDraft();

  return (
    <AppScreen
      contentContainerStyle={styles.screen}
      keyboardAvoiding={keyboardAvoiding}
      scroll
      tone="mint"
    >
      <View style={styles.topBar}>
        {step > 0 ? (
          <Pressable
            accessibilityLabel="Volver al paso anterior"
            accessibilityRole="button"
            onPress={() => {
              clearSaveError();
              setStep(step - 1);
            }}
            style={styles.backButton}
          >
            <AppText variant="bodyStrong">←</AppText>
          </Pressable>
        ) : (
          <View style={styles.backButtonPlaceholder} />
        )}
        <View style={styles.progressCopy}>
          <AppText align="center" tone="muted" variant="overline">
            PASO {step + 1} DE 5
          </AppText>
          <ProgressBar
            accessibilityLabel={`Paso ${step + 1} de 5`}
            height={7}
            max={5}
            value={step + 1}
          />
        </View>
        <View style={styles.brandMark}>
          <AppText variant="bodyStrong">e</AppText>
        </View>
      </View>

      <View style={styles.stepContent}>{children}</View>

      <View style={styles.bottomAction}>
        {saveError ? (
          <View accessibilityLiveRegion="polite" style={styles.errorBox}>
            <AppText align="center" tone="coral" variant="caption">
              {saveError}
            </AppText>
          </View>
        ) : null}
        <AppButton
          disabled={continueDisabled || isSaving}
          fullWidth
          label={continueLabel}
          loading={isSaving}
          onPress={onContinue}
          variant="navy"
        />
        <AppText align="center" tone="subtle" variant="caption">
          Puedes ajustar todo más adelante.
        </AppText>
      </View>
    </AppScreen>
  );
}

function WelcomeStep() {
  const { setStep } = useOnboardingDraft();

  return (
    <StepShell continueLabel="Conocer a Evo" onContinue={() => setStep(1)} step={0}>
      <View style={styles.heading}>
        <View style={styles.eyebrow}>
          <View style={styles.onlineDot} />
          <AppText tone="mint" variant="caption">
            ORBIT ESTÁ LISTO
          </AppText>
        </View>
        <AppText align="center" variant="display">
          Vamos a construir algo que sí puedas empezar
        </AppText>
        <AppText align="center" tone="muted">
          Te haré unas preguntas cortas y convertiré tu intención en pasos pequeños.
        </AppText>
      </View>

      <GlassCard padded={false} style={styles.heroCard}>
        <Image
          accessibilityLabel="Orbit rodeado de tus futuras áreas de crecimiento"
          contentFit="cover"
          contentPosition="center"
          source={homeHero}
          style={styles.heroImage}
        />
        <View style={styles.heroMessage}>
          <AppText variant="bodyStrong">“No necesitas tener todo resuelto.”</AppText>
          <AppText tone="muted" variant="caption">
            Yo te ayudaré a encontrar el primer paso.
          </AppText>
        </View>
      </GlassCard>
    </StepShell>
  );
}

function AreasStep() {
  const { saveAreas, selectedAreas, setStep, toggleArea } = useOnboardingDraft();

  return (
    <StepShell
      continueDisabled={selectedAreas.length === 0}
      continueLabel="Continuar"
      onContinue={async () => {
        if (await saveAreas()) setStep(2);
      }}
      step={1}
    >
      <View style={styles.heading}>
        <AppText tone="mint" variant="overline">
          EMPECEMOS POR TI
        </AppText>
        <AppText align="center" variant="display">
          ¿Qué quieres mejorar primero?
        </AppText>
        <AppText align="center" tone="muted">
          Elige una o varias áreas. No tienes que resolverlas todas hoy.
        </AppText>
      </View>

      <View style={styles.areaGrid}>
        {areaOptions.map((area) => {
          const selected = selectedAreas.includes(area.value);
          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              key={area.value}
              onPress={() => {
                toggleArea(area.value);
                trackEvent('area_selected', { area: area.value, selected: !selected });
              }}
              style={({ pressed }) => [styles.areaPressable, pressed && styles.pressed]}
            >
              <GlassCard
                style={[styles.areaCard, selected && styles.selectedCard]}
                tone={area.tone === 'coral' ? 'default' : area.tone}
              >
                <View
                  style={[
                    styles.areaGlyph,
                    { backgroundColor: area.tone === 'coral' ? colors.coralSoft : colors.surface },
                  ]}
                >
                  <AppText tone={area.tone}>{area.glyph}</AppText>
                </View>
                <View style={styles.areaCopy}>
                  <AppText variant="bodyStrong">{area.title}</AppText>
                  <AppText tone="muted" variant="caption">
                    {area.description}
                  </AppText>
                </View>
                <View style={[styles.checkCircle, selected && styles.checkCircleSelected]}>
                  {selected ? (
                    <AppText tone="inverse" variant="caption">
                      ✓
                    </AppText>
                  ) : null}
                </View>
              </GlassCard>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.petNudge}>
        <View style={styles.petMiniFace} />
        <AppText tone="muted" variant="caption" style={styles.petNudgeText}>
          “Elegir más de una está bien. Encontraremos un punto de partida.”
        </AppText>
      </View>
    </StepShell>
  );
}

function GoalStep() {
  const router = useRouter();
  const { goalLimitReached, goalText, saveGoal, selectedAreas, setGoalText, setStep } =
    useOnboardingDraft();
  const [voiceInfo, setVoiceInfo] = useState(false);

  return (
    <StepShell
      continueDisabled={goalText.trim().length < 12}
      continueLabel="Esto es lo que quiero"
      keyboardAvoiding
      onContinue={async () => {
        if (await saveGoal()) {
          trackEvent('goal_submitted', { area_count: selectedAreas.length });
          setStep(3);
        }
      }}
      step={2}
    >
      <View style={styles.heading}>
        <AppText tone="sky" variant="overline">
          CUÉNTAME UN POCO MÁS
        </AppText>
        <AppText align="center" variant="display">
          ¿Qué quieres lograr y por qué importa?
        </AppText>
        <AppText align="center" tone="muted">
          Háblame como le hablarías a alguien que quiere ayudarte de verdad.
        </AppText>
      </View>

      {goalLimitReached ? (
        <GlassCard style={styles.limitCard} tone="lavender">
          <AppText variant="bodyStrong">Alcanzaste el límite de objetivos activos</AppText>
          <AppText tone="muted" variant="caption">
            Pausa un objetivo activo para seguir con este, o mejora tu plan para tener más espacio.
          </AppText>
          <AppButton
            label="Ver planes"
            onPress={() => router.push(paywallHref())}
            size="compact"
            variant="navy"
          />
        </GlassCard>
      ) : null}

      <GlassCard style={styles.goalCard}>
        <TextInput
          accessibilityLabel="Describe tu objetivo"
          maxLength={600}
          multiline
          onChangeText={setGoalText}
          placeholder="Quiero sentirme con más energía y construir una rutina que pueda mantener…"
          placeholderTextColor={colors.textSubtle}
          style={styles.goalInput}
          textAlignVertical="top"
          value={goalText}
        />
        <View style={styles.inputFooter}>
          <AppText tone="subtle" variant="caption">
            {goalText.length}/600
          </AppText>
          <Pressable
            accessibilityLabel="Usar voz, próximamente"
            accessibilityRole="button"
            onPress={() => setVoiceInfo(true)}
            style={styles.voiceButton}
          >
            <AppText tone="sky" variant="bodyStrong">
              ◉
            </AppText>
            <AppText tone="sky" variant="caption">
              Hablar
            </AppText>
          </Pressable>
        </View>
      </GlassCard>

      {voiceInfo ? (
        <View accessibilityLiveRegion="polite" style={styles.infoBox}>
          <AppText tone="muted" variant="caption">
            La voz se habilitará después. Por ahora puedes escribir con total tranquilidad.
          </AppText>
        </View>
      ) : null}

      <View style={styles.promptSection}>
        <AppText tone="muted" variant="caption">
          Si necesitas una idea para empezar:
        </AppText>
        <View style={styles.promptWrap}>
          {quickPrompts.map((prompt) => (
            <PromptChip
              key={prompt}
              label={prompt}
              onPress={() => setGoalText(prompt)}
              selected={goalText === prompt}
            />
          ))}
        </View>
      </View>
    </StepShell>
  );
}

function PetStep() {
  const { petStyle, savePreferences, setPetStyle, setStep } = useOnboardingDraft();

  return (
    <StepShell
      continueLabel="Elegir este compañero"
      onContinue={async () => {
        if (await savePreferences(4)) setStep(4);
      }}
      step={3}
    >
      <View style={styles.heading}>
        <AppText tone="lavender" variant="overline">
          TU COMPAÑERO
        </AppText>
        <AppText align="center" variant="display">
          ¿Cómo quieres que Orbit te acompañe?
        </AppText>
        <AppText align="center" tone="muted">
          Elige la energía que te hará sentir más apoyado.
        </AppText>
      </View>

      <View style={styles.visualOptions}>
        {petOptions.map((option) => {
          const selected = petStyle === option.value;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              key={option.value}
              onPress={() => setPetStyle(option.value)}
              style={[styles.visualOption, selected && styles.visualOptionSelected]}
            >
              <View style={styles.visualCrop}>
                <Image
                  contentFit="cover"
                  contentPosition={option.position}
                  source={petOptionsImage}
                  style={styles.visualImage}
                />
              </View>
              <View style={styles.visualCopy}>
                <AppText align="center" variant="bodyStrong">
                  {option.title}
                </AppText>
                <AppText align="center" tone="muted" variant="caption">
                  {option.description}
                </AppText>
              </View>
              {selected ? (
                <View style={styles.selectedBadge}>
                  <AppText tone="inverse" variant="caption">
                    ✓
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </StepShell>
  );
}

function AvatarStep() {
  const { avatarStyle, savePreferences, setAvatarStyle, setStep } = useOnboardingDraft();

  return (
    <StepShell
      continueLabel="Crear mi primer plan"
      onContinue={async () => {
        if (await savePreferences(5)) setStep(5);
      }}
      step={4}
    >
      <View style={styles.heading}>
        <AppText tone="mint" variant="overline">
          TU FORMA EVO
        </AppText>
        <AppText align="center" variant="display">
          Elige cómo comienza tu evolución
        </AppText>
        <AppText align="center" tone="muted">
          Esta forma crecerá contigo y desbloqueará detalles con tu progreso.
        </AppText>
      </View>

      <GlassCard padded={false} style={styles.avatarHero}>
        <Image
          accessibilityLabel="Tres formas no humanas de Evo"
          contentFit="cover"
          source={avatarOptionsImage}
          style={styles.avatarHeroImage}
        />
      </GlassCard>

      <View style={styles.avatarChoices}>
        {avatarOptions.map((option) => {
          const selected = avatarStyle === option.value;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              key={option.value}
              onPress={() => setAvatarStyle(option.value)}
              style={[styles.avatarChoice, selected && styles.visualOptionSelected]}
            >
              <View style={styles.avatarCrop}>
                <Image
                  contentFit="cover"
                  contentPosition={option.position}
                  source={avatarOptionsImage}
                  style={styles.visualImage}
                />
              </View>
              <AppText align="center" variant="bodyStrong">
                {option.title}
              </AppText>
              <AppText align="center" tone="muted" variant="caption">
                {option.description}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </StepShell>
  );
}

function LoadingStep() {
  const router = useRouter();

  useEffect(() => {
    const timer = setTimeout(() => router.replace(ROUTES.onboarding.planPreview), 1400);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <AppScreen tone="lavender">
      <View style={styles.loadingContent}>
        <View style={styles.loadingOrbit}>
          <Image contentFit="cover" source={homeHero} style={styles.loadingImage} />
          <View style={styles.pulseRing} />
        </View>
        <ActivityIndicator color={colors.navy} size="small" />
        <View style={styles.heading}>
          <AppText align="center" variant="h1">
            Preparando tu punto de partida
          </AppText>
          <AppText align="center" tone="muted">
            Estoy ordenando lo que me contaste en pasos que se sientan posibles.
          </AppText>
        </View>
        <View style={styles.loadingSteps}>
          <AppText tone="mint" variant="caption">
            ✓ Entendiendo tu intención
          </AppText>
          <AppText tone="sky" variant="caption">
            ✓ Ajustando el ritmo
          </AppText>
          <AppText tone="lavender" variant="caption">
            ◌ Preparando la vista previa
          </AppText>
        </View>
      </View>
    </AppScreen>
  );
}

function OnboardingSetupContent() {
  const { step } = useOnboardingDraft();

  useEffect(() => {
    trackEvent('onboarding_started', { resumed: step > 0 });
    // This is a screen-entry event; later step changes should not emit it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (step === 0) return <WelcomeStep />;
  if (step === 1) return <AreasStep />;
  if (step === 2) return <GoalStep />;
  if (step === 3) return <PetStep />;
  if (step === 4) return <AvatarStep />;
  return <LoadingStep />;
}

export default function OnboardingSetupScreen() {
  return (
    <ScreenErrorBoundary
      message="No pudimos cargar la configuración inicial. Revisa tu conexión e inténtalo otra vez."
      reportOperation="onboarding_save"
      title="La configuración se tomó una pausa"
      tone="mint"
    >
      {(retryKey) => <OnboardingSetupContent key={retryKey} />}
    </ScreenErrorBoundary>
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
    gap: spacing.sm,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  backButtonPlaceholder: { width: 40, height: 40 },
  progressCopy: { flex: 1, gap: spacing.xxs },
  brandMark: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: colors.mint,
  },
  stepContent: { gap: spacing.xl },
  heading: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  eyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.round,
    backgroundColor: colors.surface,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.mint,
  },
  heroCard: {
    minHeight: 430,
    backgroundColor: colors.surface,
  },
  heroImage: { width: '100%', height: 430 },
  heroMessage: {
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
  bottomAction: { gap: spacing.sm },
  errorBox: {
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.coralSoft,
  },
  areaGrid: { gap: spacing.sm },
  areaPressable: { width: '100%' },
  areaCard: {
    minHeight: 98,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  selectedCard: {
    borderWidth: 2,
    borderColor: colors.navy,
  },
  areaGlyph: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  areaCopy: { flex: 1, gap: spacing.xxs },
  checkCircle: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  checkCircleSelected: {
    borderColor: colors.navy,
    backgroundColor: colors.navy,
  },
  petNudge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  petMiniFace: {
    width: 42,
    height: 34,
    borderRadius: 18,
    backgroundColor: colors.navy,
    borderWidth: 5,
    borderColor: colors.white,
  },
  petNudgeText: { flex: 1 },
  limitCard: { gap: spacing.sm },
  goalCard: { gap: spacing.sm },
  goalInput: {
    minHeight: 180,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
    color: colors.text,
    fontFamily: fontFamily.body,
    fontSize: 17,
    lineHeight: 25,
  },
  inputFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  voiceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.round,
    backgroundColor: colors.skySoft,
  },
  infoBox: {
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.skySoft,
  },
  promptSection: { gap: spacing.sm },
  promptWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  visualOptions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  visualOption: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  visualOptionSelected: {
    borderWidth: 3,
    borderColor: colors.navy,
  },
  visualCrop: {
    height: 190,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  visualImage: { width: '100%', height: '100%' },
  visualCopy: {
    minHeight: 94,
    justifyContent: 'center',
    gap: spacing.xxs,
    padding: spacing.xs,
  },
  selectedBadge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: colors.navy,
  },
  avatarHero: { height: 280 },
  avatarHeroImage: { width: '100%', height: 280 },
  avatarChoices: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  avatarChoice: {
    flex: 1,
    gap: spacing.xs,
    paddingBottom: spacing.sm,
    overflow: 'hidden',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  avatarCrop: {
    height: 120,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  loadingContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  loadingOrbit: {
    width: 230,
    height: 230,
    overflow: 'hidden',
    borderRadius: 115,
    borderWidth: 4,
    borderColor: colors.mint,
    backgroundColor: colors.surface,
    ...shadows.floating,
  },
  loadingImage: { width: '100%', height: '100%' },
  pulseRing: {
    position: 'absolute',
    top: 14,
    right: 14,
    bottom: 14,
    left: 14,
    borderRadius: 101,
    borderWidth: 2,
    borderColor: colors.lavender,
  },
  loadingSteps: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.75 },
});
