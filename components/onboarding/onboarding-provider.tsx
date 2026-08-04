import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { api } from '@/convex/_generated/api';
import type { Id } from '@/convex/_generated/dataModel';
import { AppScreen, AppText } from '@/components/ui';
import { colors, spacing } from '@/lib/theme';
import { reportError } from '@/lib/observability';

export type GrowthArea =
  'health_wellness' | 'career_studies' | 'relationships_social' | 'personal_growth';
export type PetStyle = 'calm' | 'focus' | 'spark';
export type AvatarStyle = 'mint' | 'sky' | 'lavender';

export type OnboardingDraft = {
  selectedAreas: GrowthArea[];
  goalText: string;
  petStyle: PetStyle;
  avatarStyle: AvatarStyle;
};

type OnboardingContextValue = OnboardingDraft & {
  step: number;
  draftGoalId?: Id<'goals'>;
  activeGoals: number;
  activeGoalLimit: number;
  plan: 'free' | 'pro' | 'max';
  isSaving: boolean;
  saveError: string | null;
  setStep: (step: number) => void;
  toggleArea: (area: GrowthArea) => void;
  setGoalText: (text: string) => void;
  setPetStyle: (style: PetStyle) => void;
  setAvatarStyle: (style: AvatarStyle) => void;
  saveAreas: () => Promise<boolean>;
  saveGoal: () => Promise<boolean>;
  savePreferences: (currentStep: number) => Promise<boolean>;
  clearSaveError: () => void;
  /** True when the last `saveGoal()` failed because the plan's active-goal quota is full. */
  goalLimitReached: boolean;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

function friendlySaveError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('ENTITLEMENT_LIMIT_REACHED')) {
    return 'Ya alcanzaste el límite de objetivos activos de tu plan. Pausa uno para continuar.';
  }
  if (message.includes('ONBOARDING_ALREADY_COMPLETED')) {
    return 'Este onboarding ya fue completado.';
  }
  if (message.includes('SELECTED_AREAS_REQUIRED')) {
    return 'Selecciona al menos un área antes de guardar tu objetivo.';
  }
  return 'No pudimos guardar tu avance. Revisa tu conexión e inténtalo de nuevo.';
}

/** `createDraftGoal` is the only onboarding mutation that checks the `activeGoals` entitlement,
 * so this code always means the goal-count quota — never another entitlement. */
function isGoalLimitError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes('ENTITLEMENT_LIMIT_REACHED');
}

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const onboardingState = useQuery(api.onboarding.getOnboardingState);

  if (onboardingState === undefined) {
    return (
      <AppScreen tone="mint">
        <View style={styles.loading}>
          <ActivityIndicator color={colors.navy} />
          <AppText align="center" tone="muted">
            Recuperando tu avance…
          </AppText>
        </View>
      </AppScreen>
    );
  }

  return (
    <HydratedOnboardingProvider initialState={onboardingState}>
      {children}
    </HydratedOnboardingProvider>
  );
}

type PersistedOnboardingState = {
  selectedAreas: GrowthArea[];
  goalText: string;
  currentStep: number;
  petStyle: PetStyle;
  avatarStyle: AvatarStyle;
  activeGoals: number;
  activeGoalLimit: number;
  plan: 'free' | 'pro' | 'max';
  goalId?: Id<'goals'>;
};

function HydratedOnboardingProvider({
  children,
  initialState,
}: {
  children: ReactNode;
  initialState: PersistedOnboardingState;
}) {
  const saveSelectedAreas = useMutation(api.onboarding.saveSelectedAreas);
  const createDraftGoal = useMutation(api.onboarding.createDraftGoal);
  const saveOnboardingPreferences = useMutation(api.onboarding.saveOnboardingPreferences);
  const [step, setStep] = useState(Math.min(Math.max(initialState.currentStep, 0), 5));
  const [selectedAreas, setSelectedAreas] = useState<GrowthArea[]>(initialState.selectedAreas);
  const [goalText, updateGoalText] = useState(initialState.goalText);
  const [petStyle, updatePetStyle] = useState<PetStyle>(initialState.petStyle);
  const [avatarStyle, updateAvatarStyle] = useState<AvatarStyle>(initialState.avatarStyle);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [goalLimitReached, setGoalLimitReached] = useState(false);

  const runSave = useCallback(async (operation: () => Promise<unknown>) => {
    setIsSaving(true);
    setSaveError(null);
    setGoalLimitReached(false);
    try {
      await operation();
      return true;
    } catch (error) {
      reportError('onboarding_save');
      setSaveError(friendlySaveError(error));
      setGoalLimitReached(isGoalLimitError(error));
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const saveAreas = useCallback(
    () => runSave(() => saveSelectedAreas({ selectedAreas })),
    [runSave, saveSelectedAreas, selectedAreas],
  );

  const saveGoal = useCallback(
    () => runSave(() => createDraftGoal({ goalText })),
    [createDraftGoal, goalText, runSave],
  );

  const savePreferences = useCallback(
    (currentStep: number) =>
      runSave(() => saveOnboardingPreferences({ petStyle, avatarStyle, currentStep })),
    [avatarStyle, petStyle, runSave, saveOnboardingPreferences],
  );

  const value = useMemo<OnboardingContextValue>(
    () => ({
      step,
      setStep,
      draftGoalId: initialState.goalId,
      selectedAreas,
      toggleArea(area) {
        setSaveError(null);
        setSelectedAreas((current) =>
          current.includes(area) ? current.filter((item) => item !== area) : [...current, area],
        );
      },
      goalText,
      setGoalText(text) {
        setSaveError(null);
        setGoalLimitReached(false);
        updateGoalText(text);
      },
      petStyle,
      setPetStyle(style) {
        setSaveError(null);
        updatePetStyle(style);
      },
      avatarStyle,
      setAvatarStyle(style) {
        setSaveError(null);
        updateAvatarStyle(style);
      },
      activeGoals: initialState.activeGoals,
      activeGoalLimit: initialState.activeGoalLimit,
      plan: initialState.plan,
      isSaving,
      saveError,
      goalLimitReached,
      saveAreas,
      saveGoal,
      savePreferences,
      clearSaveError: () => {
        setSaveError(null);
        setGoalLimitReached(false);
      },
    }),
    [
      avatarStyle,
      goalLimitReached,
      goalText,
      isSaving,
      initialState.activeGoalLimit,
      initialState.activeGoals,
      initialState.goalId,
      initialState.plan,
      petStyle,
      saveAreas,
      saveError,
      saveGoal,
      savePreferences,
      selectedAreas,
      step,
    ],
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboardingDraft() {
  const context = useContext(OnboardingContext);
  if (!context) throw new Error('useOnboardingDraft must be used inside OnboardingProvider');
  return context;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
});
