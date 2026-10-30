import { fireEvent, render, waitFor } from '@testing-library/react-native';

import PlanPreviewScreen from '../../../app/(onboarding)/plan-preview';

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockGenerate = jest.fn();
const mockActivate = jest.fn();
const mockDiscard = jest.fn();
const mockSetStep = jest.fn();
const mockUseQuery = jest.fn();
const mockUseMutation = jest.fn();

const readyPreview = {
  previewId: 'preview-1',
  draftGoalId: 'goal-1',
  requestId: 'request-1',
  generationNumber: 2,
  generationType: 'regeneration' as const,
  status: 'ready' as const,
  goal: { title: 'Leer a diario', description: 'Crear una práctica de lectura sostenible.' },
  monthlyMilestone: { title: 'Terminar un libro', description: 'Completarlo este mes.' },
  weeklyMilestone: { title: 'Leer tres capítulos', description: 'Avanzar esta semana.' },
  missions: [
    {
      title: 'Leer diez minutos',
      description: 'Abre el libro y comienza.',
      estimatedMinutes: 10,
      difficulty: 'easy' as const,
      importance: 'high' as const,
      xpReward: 15,
      coinReward: 3,
    },
    {
      title: 'Tomar notas',
      description: 'Anota una idea útil.',
      estimatedMinutes: 15,
      difficulty: 'medium' as const,
      importance: 'medium' as const,
      xpReward: 20,
      coinReward: 4,
    },
    {
      title: 'Compartir una idea',
      description: 'Cuéntale a Orbit lo aprendido.',
      estimatedMinutes: 5,
      difficulty: 'hard' as const,
      importance: 'low' as const,
      xpReward: 25,
      coinReward: 5,
    },
  ],
  createdAt: 1,
  updatedAt: 1,
};

const usageSummary = {
  actions: { planRegenerations: { remaining: 1 } },
};

let mockPreview: typeof readyPreview | null | undefined;
let mockUsage: typeof usageSummary | undefined;
let mockMutationCall = 0;

jest.mock('@/components/onboarding', () => ({
  useOnboardingDraft: () => ({ draftGoalId: 'goal-1', setStep: mockSetStep }),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
}));

jest.mock('convex/react', () => ({
  useAction: () => mockGenerate,
  useMutation: (...args: unknown[]) => mockUseMutation(...args),
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

describe('PlanPreviewScreen', () => {
  beforeEach(() => {
    mockPreview = readyPreview;
    mockUsage = usageSummary;
    mockMutationCall = 0;
    mockReplace.mockReset();
    mockPush.mockReset();
    mockSetStep.mockReset();
    mockGenerate.mockReset().mockResolvedValue({ ok: true });
    mockActivate.mockReset().mockResolvedValue(undefined);
    mockDiscard.mockReset().mockResolvedValue(undefined);
    mockUseQuery
      .mockReset()
      .mockImplementation((...args: unknown[]) => (args.length === 1 ? mockPreview : mockUsage));
    mockUseMutation
      .mockReset()
      .mockImplementation(() => [mockActivate, mockDiscard][mockMutationCall++ % 2]);
  });

  it('shows generation progress while the preview query loads', () => {
    mockPreview = undefined;
    const screen = render(<PlanPreviewScreen />);
    expect(screen.getByText('Orbit está preparando tres pasos para ti')).toBeTruthy();
    expect(mockGenerate).not.toHaveBeenCalled();
  });

  it('starts initial generation once and displays a retryable service error', async () => {
    mockPreview = null;
    mockGenerate.mockResolvedValue({
      ok: false,
      error: { message: 'El proveedor está ocupado.', retryable: true },
    });
    const screen = render(<PlanPreviewScreen />);

    await waitFor(() =>
      expect(mockGenerate).toHaveBeenCalledWith({
        requestId: 'initial-goal-1',
        regenerate: false,
      }),
    );
    await waitFor(() => expect(screen.getByText('El proveedor está ocupado.')).toBeTruthy());
    fireEvent.press(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    await waitFor(() => expect(mockGenerate).toHaveBeenCalledTimes(2));
    expect(mockGenerate.mock.calls[1]?.[0]).toMatchObject({ regenerate: false });
  });

  it('renders normalized plan totals and activates the preview', async () => {
    const screen = render(<PlanPreviewScreen />);
    expect(screen.getByText('PLAN 2 · LISTO')).toBeTruthy();
    expect(screen.getByText('Leer a diario')).toBeTruthy();
    expect(screen.getByText('Fácil')).toBeTruthy();
    expect(screen.getByText('Media')).toBeTruthy();
    expect(screen.getByText('Retadora')).toBeTruthy();
    expect(screen.getByText('Completa las tres: +60 XP · +12 coins')).toBeTruthy();
    expect(screen.getByText('Te queda 1 regeneración para este objetivo.')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Activar mi plan' }));
    await waitFor(() => expect(mockActivate).toHaveBeenCalledWith({ previewId: 'preview-1' }));
    expect(mockReplace).toHaveBeenCalledWith('/(tabs)');
  });

  it('regenerates or returns to goal editing when quota remains', async () => {
    const screen = render(<PlanPreviewScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Generar otra opción' }));
    await waitFor(() => expect(mockGenerate).toHaveBeenCalledTimes(1));
    expect(mockGenerate.mock.calls[0]?.[0]).toMatchObject({ regenerate: true });

    fireEvent.press(screen.getByRole('button', { name: 'Ajustar mi objetivo' }));
    await waitFor(() => expect(mockDiscard).toHaveBeenCalledWith({ draftGoalId: 'goal-1' }));
    expect(mockSetStep).toHaveBeenCalledWith(2);
    expect(mockReplace).toHaveBeenCalledWith('/(onboarding)/setup');
  });

  it('shows the limit-reached modal instead of a dead end after the regeneration quota is exhausted', () => {
    mockUsage = { actions: { planRegenerations: { remaining: 0 } } };
    const screen = render(<PlanPreviewScreen />);
    expect(
      screen.getByRole('button', { name: 'Generar otra opción' }).props.accessibilityState.disabled,
    ).toBeFalsy();
    expect(screen.getByText(/Ya usaste las regeneraciones disponibles/)).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Generar otra opción' }));
    expect(mockGenerate).not.toHaveBeenCalled();
    expect(screen.getByText('Ya usaste tus regeneraciones disponibles')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Ver planes' }));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/paywall?reason=ai-limit');
  });

  it('keeps the preview visible when activation fails', async () => {
    mockActivate.mockRejectedValueOnce(new Error('offline'));
    const screen = render(<PlanPreviewScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Activar mi plan' }));
    await waitFor(() => expect(screen.getByText(/No pudimos activar el plan/)).toBeTruthy());
    expect(mockReplace).not.toHaveBeenCalledWith('/(tabs)');
  });
});
