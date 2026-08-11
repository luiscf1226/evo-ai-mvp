import { fireEvent, render, waitFor } from '@testing-library/react-native';

import NightReflectionScreen from '../../../app/(tabs)/night-reflection';

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockNightReflection = jest.fn();
const mockApplySuggestions = jest.fn();
const mockUseQuery = jest.fn();

const mission = (missionId: string, title: string, estimatedMinutes: number) => ({
  missionId,
  title,
  reason: `Evidencia detectada para ${title}.`,
  estimatedMinutes,
});

const fullSuggestion = {
  message: 'Detecté tres señales en tu día.',
  daySummary: 'Reportaste avances y bloqueos concretos.',
  tomorrowRecommendation: 'Empieza por la versión más pequeña.',
  completedMissions: [mission('mission-1', 'Preparar presentación', 10)],
  missionsToMove: [mission('mission-2', 'Leer informe', 20)],
  missionsToSimplify: [mission('mission-3', 'Organizar notas', 5)],
};

let remaining = 3;

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
}));

jest.mock('convex/react', () => ({
  useAction: () => mockNightReflection,
  useMutation: () => mockApplySuggestions,
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

describe('NightReflectionScreen', () => {
  beforeEach(() => {
    remaining = 3;
    mockBack.mockReset();
    mockPush.mockReset();
    mockNightReflection.mockReset().mockResolvedValue({
      ok: true,
      checkInId: 'reflection-1',
      suggestion: fullSuggestion,
    });
    mockApplySuggestions.mockReset().mockResolvedValue({
      completed: 1,
      moved: 1,
      simplified: 1,
      xpAwarded: 20,
      coinsAwarded: 4,
      currentStreak: 2,
      totalXp: 20,
      coinBalance: 4,
      level: 1,
    });
    mockUseQuery.mockReset().mockImplementation(() => ({
      credits: { remaining },
      actions: { nightReflections: { remaining } },
    }));
  });

  it('submits private text and renders every branch of a full reflection mock', async () => {
    const screen = render(<NightReflectionScreen />);
    fireEvent.changeText(
      screen.getByLabelText('Reflexión del día'),
      'Completé la presentación, no pude leer y organizar notas fue difícil.',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Revisar mi día con Evo' }));

    await waitFor(() =>
      expect(mockNightReflection).toHaveBeenCalledWith({
        reflection: 'Completé la presentación, no pude leer y organizar notas fue difícil.',
        requestId: expect.stringMatching(/^reflection-/),
      }),
    );
    await waitFor(() => expect(screen.getByText('Preparar presentación')).toBeTruthy());
    expect(screen.getByText('Leer informe')).toBeTruthy();
    expect(screen.getByText('Organizar notas')).toBeTruthy();
    expect(screen.getByText('Reportaste avances y bloqueos concretos.')).toBeTruthy();
    expect(screen.getByText('Empieza por la versión más pequeña.')).toBeTruthy();
  });

  it('renders an empty-list mock without inventing mission progress', async () => {
    mockNightReflection.mockResolvedValue({
      ok: true,
      checkInId: 'reflection-empty',
      suggestion: {
        message: 'Evo te escuchó.',
        daySummary: 'Hiciste una pausa consciente.',
        tomorrowRecommendation: 'Empieza con dos minutos.',
        completedMissions: [],
        missionsToMove: [],
        missionsToSimplify: [],
      },
    });
    mockApplySuggestions.mockResolvedValue({
      completed: 0,
      moved: 0,
      simplified: 0,
      xpAwarded: 10,
      coinsAwarded: 2,
      currentStreak: 1,
    });
    const screen = render(<NightReflectionScreen />);
    fireEvent.changeText(
      screen.getByLabelText('Reflexión del día'),
      'Hoy hice una pausa sin cambios.',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Revisar mi día con Evo' }));

    await waitFor(() => expect(screen.getByText('Sin cambios detectados')).toBeTruthy());
    fireEvent.press(screen.getByRole('button', { name: 'Cerrar reflexión' }));
    await waitFor(() =>
      expect(mockApplySuggestions).toHaveBeenCalledWith({
        checkInId: 'reflection-empty',
        completedIndexes: [],
        moveIndexes: [],
        simplifyIndexes: [],
      }),
    );
    await waitFor(() => expect(screen.getByText('+10 XP · +2 coins')).toBeTruthy());
  });

  it('renders a partial mock and applies only confirmed detections', async () => {
    mockNightReflection.mockResolvedValue({
      ok: true,
      checkInId: 'reflection-partial',
      suggestion: {
        ...fullSuggestion,
        missionsToSimplify: [],
      },
    });
    mockApplySuggestions.mockResolvedValue({
      completed: 1,
      moved: 0,
      simplified: 0,
      xpAwarded: 20,
      coinsAwarded: 4,
      currentStreak: 1,
    });
    const screen = render(<NightReflectionScreen />);
    fireEvent.changeText(
      screen.getByLabelText('Reflexión del día'),
      'Completé una y quiero mover otra.',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Revisar mi día con Evo' }));
    await waitFor(() => expect(screen.getByText('Leer informe')).toBeTruthy());

    fireEvent.press(screen.getByRole('checkbox', { name: 'Mover a mañana: Leer informe' }));
    fireEvent.press(screen.getByRole('button', { name: 'Confirmar seleccionadas' }));

    await waitFor(() =>
      expect(mockApplySuggestions).toHaveBeenCalledWith({
        checkInId: 'reflection-partial',
        completedIndexes: [0],
        moveIndexes: [],
        simplifyIndexes: [],
      }),
    );
    await waitFor(() => expect(screen.getByText(/1 completada/)).toBeTruthy());
  });

  it('shows and retries a mockFailureCode product state without losing text', async () => {
    mockNightReflection
      .mockResolvedValueOnce({
        ok: false,
        error: {
          code: 'REFLECTION_MOCK_FAILURE',
          message: 'Evo necesita otro intento.',
          retryable: true,
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        checkInId: 'reflection-retry',
        suggestion: {
          message: 'Ahora sí.',
          daySummary: 'Día revisado.',
          tomorrowRecommendation: 'Descansa.',
          completedMissions: [],
          missionsToMove: [],
          missionsToSimplify: [],
        },
      });
    const screen = render(<NightReflectionScreen />);
    fireEvent.changeText(
      screen.getByLabelText('Reflexión del día'),
      'Este texto debe conservarse.',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Revisar mi día con Evo' }));

    await waitFor(() => expect(screen.getByText('Evo necesita otro intento.')).toBeTruthy());
    expect(screen.getByDisplayValue('Este texto debe conservarse.')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    await waitFor(() => expect(mockNightReflection).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByText('Ahora sí.')).toBeTruthy());
  });

  it('offers a private non-AI reflection prompt at the limit', () => {
    remaining = 0;
    const screen = render(<NightReflectionScreen />);

    expect(screen.getByText('La reflexión con IA está en pausa')).toBeTruthy();
    expect(screen.getByText('Pausa sin IA')).toBeTruthy();
    expect(screen.queryByLabelText('Reflexión del día')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Ver planes' }));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/paywall?reason=checkin-limit');

    fireEvent.press(screen.getByRole('button', { name: 'Volver a Home' }));
    expect(mockBack).toHaveBeenCalled();
    expect(mockNightReflection).not.toHaveBeenCalled();
  });
});
