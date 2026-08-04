import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Pressable, Text, View } from 'react-native';

import type { Id } from '@/convex/_generated/dataModel';

import { OnboardingProvider, useOnboardingDraft } from './onboarding-provider';

const mockUseQuery = jest.fn();
const mockUseMutation = jest.fn();

jest.mock('convex/react', () => ({
  useMutation: (...args: unknown[]) => mockUseMutation(...args),
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

const initialState = {
  selectedAreas: ['personal_growth'] as const,
  goalId: 'goal-1' as Id<'goals'>,
  goalText: 'Leer a diario',
  currentStep: 9,
  petStyle: 'calm' as const,
  avatarStyle: 'mint' as const,
  activeGoals: 1,
  activeGoalLimit: 2,
  plan: 'free' as const,
};

function DraftConsumer() {
  const draft = useOnboardingDraft();
  return (
    <View>
      <Text>
        {draft.step}|{draft.selectedAreas.join(',')}|{draft.goalText}|{draft.petStyle}|
        {draft.avatarStyle}|{String(draft.isSaving)}|{draft.saveError ?? 'no-error'}|
        {String(draft.goalLimitReached)}
      </Text>
      <Pressable accessibilityRole="button" onPress={() => draft.toggleArea('career_studies')}>
        <Text>toggle-career</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => draft.toggleArea('personal_growth')}>
        <Text>toggle-personal</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => draft.toggleArea('health_wellness')}>
        <Text>toggle-health</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => draft.setGoalText('Practicar TypeScript')}
      >
        <Text>goal-typescript</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => draft.setGoalText('Dormir ocho horas cada noche')}
      >
        <Text>goal-sleep</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => draft.setPetStyle('focus')}>
        <Text>pet-focus</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => draft.setPetStyle('spark')}>
        <Text>pet-spark</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => draft.setAvatarStyle('sky')}>
        <Text>avatar-sky</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => draft.setAvatarStyle('lavender')}>
        <Text>avatar-lavender</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => draft.setStep(3)}>
        <Text>step-three</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => void draft.saveAreas()}>
        <Text>save-areas</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => void draft.saveGoal()}>
        <Text>save-goal</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => void draft.savePreferences(4)}>
        <Text>save-preferences</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={draft.clearSaveError}>
        <Text>clear-error</Text>
      </Pressable>
    </View>
  );
}

describe('OnboardingProvider', () => {
  const saveAreas = jest.fn();
  const saveGoal = jest.fn();
  const savePreferences = jest.fn();
  let mutationCall = 0;

  beforeEach(() => {
    mockUseQuery.mockReset();
    mockUseMutation.mockReset();
    mutationCall = 0;
    saveAreas.mockReset().mockResolvedValue({ savedAreas: 1, currentStep: 2 });
    saveGoal.mockReset().mockResolvedValue({ goalId: 'goal-1', created: true });
    savePreferences.mockReset().mockResolvedValue({ currentStep: 4 });
    mockUseMutation.mockImplementation(
      () => [saveAreas, saveGoal, savePreferences][mutationCall++ % 3],
    );
  });

  it('shows a loading state while persisted onboarding data is unresolved', () => {
    mockUseQuery.mockReturnValue(undefined);
    const screen = render(
      <OnboardingProvider>
        <DraftConsumer />
      </OnboardingProvider>,
    );

    expect(screen.getByText('Recuperando tu avance…')).toBeTruthy();
    expect(screen.queryByText(/Leer a diario/)).toBeNull();
    expect(mockUseMutation).not.toHaveBeenCalled();
  });

  it('hydrates data, clamps the step, and updates local draft choices', () => {
    mockUseQuery.mockReturnValue(initialState);
    const screen = render(
      <OnboardingProvider>
        <DraftConsumer />
      </OnboardingProvider>,
    );

    expect(
      screen.getByText('5|personal_growth|Leer a diario|calm|mint|false|no-error|false'),
    ).toBeTruthy();

    fireEvent.press(screen.getByText('toggle-career'));
    fireEvent.press(screen.getByText('goal-typescript'));
    fireEvent.press(screen.getByText('pet-focus'));
    fireEvent.press(screen.getByText('avatar-sky'));
    fireEvent.press(screen.getByText('step-three'));

    expect(
      screen.getByText(
        '3|personal_growth,career_studies|Practicar TypeScript|focus|sky|false|no-error|false',
      ),
    ).toBeTruthy();

    fireEvent.press(screen.getByText('toggle-personal'));
    expect(screen.getByText(/3\|career_studies\|Practicar TypeScript/)).toBeTruthy();
  });

  it('persists the latest areas, goal, and preferences', async () => {
    mockUseQuery.mockReturnValue(initialState);
    const screen = render(
      <OnboardingProvider>
        <DraftConsumer />
      </OnboardingProvider>,
    );
    fireEvent.press(screen.getByText('toggle-health'));
    fireEvent.press(screen.getByText('goal-sleep'));
    fireEvent.press(screen.getByText('pet-spark'));
    fireEvent.press(screen.getByText('avatar-lavender'));

    fireEvent.press(screen.getByText('save-areas'));
    await waitFor(() => expect(saveAreas).toHaveBeenCalledTimes(1));
    fireEvent.press(screen.getByText('save-goal'));
    await waitFor(() => expect(saveGoal).toHaveBeenCalledTimes(1));
    fireEvent.press(screen.getByText('save-preferences'));
    await waitFor(() => expect(savePreferences).toHaveBeenCalledTimes(1));

    expect(saveAreas).toHaveBeenCalledWith({
      selectedAreas: ['personal_growth', 'health_wellness'],
    });
    expect(saveGoal).toHaveBeenCalledWith({ goalText: 'Dormir ocho horas cada noche' });
    expect(savePreferences).toHaveBeenCalledWith({
      petStyle: 'spark',
      avatarStyle: 'lavender',
      currentStep: 4,
    });
    await waitFor(() => expect(screen.getByText(/false\|no-error/)).toBeTruthy());
  });

  it.each([
    ['ENTITLEMENT_LIMIT_REACHED', 'Ya alcanzaste el límite de objetivos activos', true],
    ['ONBOARDING_ALREADY_COMPLETED', 'Este onboarding ya fue completado.', false],
    ['SELECTED_AREAS_REQUIRED', 'Selecciona al menos un área', false],
    ['NETWORK_ERROR', 'No pudimos guardar tu avance', false],
  ])('maps save failure %s to a friendly message', async (code, message, expectGoalLimit) => {
    mockUseQuery.mockReturnValue(initialState);
    saveAreas.mockRejectedValueOnce(new Error(code));
    const screen = render(
      <OnboardingProvider>
        <DraftConsumer />
      </OnboardingProvider>,
    );

    fireEvent.press(screen.getByText('save-areas'));
    await waitFor(() => expect(screen.getByText(new RegExp(message))).toBeTruthy());
    expect(screen.getByText(new RegExp(`\\|${expectGoalLimit}$`))).toBeTruthy();

    fireEvent.press(screen.getByText('clear-error'));
    expect(screen.getByText(/no-error\|false/)).toBeTruthy();
  });

  it('throws a clear error when the hook is used outside its provider', () => {
    expect(() => render(<DraftConsumer />)).toThrow(
      'useOnboardingDraft must be used inside OnboardingProvider',
    );
  });
});
