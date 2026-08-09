import { fireEvent, render, waitFor } from '@testing-library/react-native';

import OnboardingSetupScreen from '../../../app/(onboarding)/setup';

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockDraft = {
  step: 0,
  clearSaveError: jest.fn(),
  isSaving: false,
  saveError: null as string | null,
  goalLimitReached: false,
  setStep: jest.fn(),
  selectedAreas: [] as string[],
  saveAreas: jest.fn(async () => true),
  toggleArea: jest.fn(),
  goalText: '',
  saveGoal: jest.fn(async () => true),
  setGoalText: jest.fn(),
  petStyle: 'calm',
  savePreferences: jest.fn(async () => true),
  setPetStyle: jest.fn(),
  avatarStyle: 'mint',
  setAvatarStyle: jest.fn(),
};

jest.mock('@/components/onboarding', () => ({
  useOnboardingDraft: () => mockDraft,
}));

jest.mock('@/components/voice', () => ({
  VoiceInputButton: ({ accessibilityLabel = 'Usar voz' }: { accessibilityLabel?: string }) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Text } = require('react-native');
    return <Text accessibilityLabel={accessibilityLabel}>Hablar</Text>;
  },
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
}));

describe('OnboardingSetupScreen', () => {
  beforeEach(() => {
    mockReplace.mockReset();
    mockPush.mockReset();
    mockDraft.step = 0;
    mockDraft.clearSaveError.mockReset();
    mockDraft.isSaving = false;
    mockDraft.saveError = null;
    mockDraft.goalLimitReached = false;
    mockDraft.setStep.mockReset();
    mockDraft.selectedAreas = [];
    mockDraft.saveAreas.mockReset().mockResolvedValue(true);
    mockDraft.toggleArea.mockReset();
    mockDraft.goalText = '';
    mockDraft.saveGoal.mockReset().mockResolvedValue(true);
    mockDraft.setGoalText.mockReset();
    mockDraft.petStyle = 'calm';
    mockDraft.savePreferences.mockReset().mockResolvedValue(true);
    mockDraft.setPetStyle.mockReset();
    mockDraft.avatarStyle = 'mint';
    mockDraft.setAvatarStyle.mockReset();
  });

  it('starts with Orbit’s welcome and advances to area selection', () => {
    const screen = render(<OnboardingSetupScreen />);
    expect(screen.getByText('PASO 1 DE 5')).toBeTruthy();
    expect(screen.getByText('Vamos a construir algo que sí puedas empezar')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Conocer a Evo' }));
    expect(mockDraft.setStep).toHaveBeenCalledWith(1);
  });

  it('requires at least one area, saves it, and supports back navigation', async () => {
    mockDraft.step = 1;
    const screen = render(<OnboardingSetupScreen />);
    expect(
      screen.getByRole('button', { name: 'Continuar' }).props.accessibilityState.disabled,
    ).toBe(true);
    fireEvent.press(screen.getByText('Salud y bienestar'));
    expect(mockDraft.toggleArea).toHaveBeenCalledWith('health_wellness');
    fireEvent.press(screen.getByLabelText('Volver al paso anterior'));
    expect(mockDraft.clearSaveError).toHaveBeenCalled();
    expect(mockDraft.setStep).toHaveBeenCalledWith(0);

    mockDraft.selectedAreas = ['health_wellness'];
    screen.rerender(<OnboardingSetupScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
    await waitFor(() => expect(mockDraft.saveAreas).toHaveBeenCalled());
    expect(mockDraft.setStep).toHaveBeenCalledWith(2);
  });

  it('captures goal prompts and exposes the live voice control before saving', async () => {
    mockDraft.step = 2;
    mockDraft.goalText = 'Quiero tener más disciplina.';
    const screen = render(<OnboardingSetupScreen />);
    fireEvent.press(screen.getByText('Quiero mejorar mi físico.'));
    expect(mockDraft.setGoalText).toHaveBeenCalledWith('Quiero mejorar mi físico.');
    expect(screen.getByLabelText('Usar voz')).toBeTruthy();
    expect(screen.queryByText(/La voz se habilitará después/)).toBeNull();
    fireEvent.changeText(screen.getByLabelText('Describe tu objetivo'), 'Un objetivo actualizado');
    expect(mockDraft.setGoalText).toHaveBeenCalledWith('Un objetivo actualizado');

    fireEvent.press(screen.getByRole('button', { name: 'Esto es lo que quiero' }));
    await waitFor(() => expect(mockDraft.saveGoal).toHaveBeenCalled());
    expect(mockDraft.setStep).toHaveBeenCalledWith(3);
  });

  it('surfaces an upsell to the paywall when the active-goal quota is full', () => {
    mockDraft.step = 2;
    mockDraft.goalText = 'Quiero tener más disciplina.';
    mockDraft.goalLimitReached = true;
    const screen = render(<OnboardingSetupScreen />);

    expect(screen.getByText('Alcanzaste el límite de objetivos activos')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Ver planes' }));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/paywall');
  });

  it('selects and saves the companion style', async () => {
    mockDraft.step = 3;
    const screen = render(<OnboardingSetupScreen />);
    fireEvent.press(screen.getByText('Orbit Impulso'));
    expect(mockDraft.setPetStyle).toHaveBeenCalledWith('spark');
    fireEvent.press(screen.getByRole('button', { name: 'Elegir este compañero' }));
    await waitFor(() => expect(mockDraft.savePreferences).toHaveBeenCalledWith(4));
    expect(mockDraft.setStep).toHaveBeenCalledWith(4);
  });

  it('selects and saves the initial avatar style', async () => {
    mockDraft.step = 4;
    const screen = render(<OnboardingSetupScreen />);
    fireEvent.press(screen.getByText('Evo Cosmos'));
    expect(mockDraft.setAvatarStyle).toHaveBeenCalledWith('lavender');
    fireEvent.press(screen.getByRole('button', { name: 'Crear mi primer plan' }));
    await waitFor(() => expect(mockDraft.savePreferences).toHaveBeenCalledWith(5));
    expect(mockDraft.setStep).toHaveBeenCalledWith(5);
  });

  it('shows provider save errors and does not advance after failed persistence', async () => {
    mockDraft.step = 1;
    mockDraft.selectedAreas = ['career_studies'];
    mockDraft.saveError = 'No pudimos guardar tu avance.';
    mockDraft.saveAreas.mockResolvedValueOnce(false);
    const screen = render(<OnboardingSetupScreen />);
    expect(screen.getByText('No pudimos guardar tu avance.')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
    await waitFor(() => expect(mockDraft.saveAreas).toHaveBeenCalled());
    expect(mockDraft.setStep).not.toHaveBeenCalledWith(2);
  });

  it('redirects to plan preview after the loading step', () => {
    jest.useFakeTimers();
    mockDraft.step = 5;
    const screen = render(<OnboardingSetupScreen />);
    expect(screen.getByText('Preparando tu punto de partida')).toBeTruthy();
    jest.advanceTimersByTime(1400);
    expect(mockReplace).toHaveBeenCalledWith('/(onboarding)/plan-preview');
    screen.unmount();
    jest.useRealTimers();
  });
});
