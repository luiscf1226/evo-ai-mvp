import { fireEvent, render, waitFor } from '@testing-library/react-native';

import MorningCheckInScreen from '../../../app/(tabs)/morning-checkin';

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockMorningCheckIn = jest.fn();
const mockApplyAdjustments = jest.fn();
const mockUseQuery = jest.fn();

const fullSuggestion = {
  message: 'Organicé cuatro ajustes para cuidar tu energía.',
  summary: 'Energía baja, diez minutos y una prioridad clara.',
  adjustments: [
    {
      action: 'reduce' as const,
      missionId: 'mission-1',
      title: 'Versión corta: Preparar presentación',
      reason: 'Tu energía pide un inicio liviano.',
      description: 'Abre las diapositivas.',
      estimatedMinutes: 10,
      order: 1,
    },
    {
      action: 'move' as const,
      missionId: 'mission-2',
      title: 'Mover: Leer informe',
      reason: 'El tiempo disponible no cubre todo.',
      description: 'Leer el informe completo.',
      estimatedMinutes: 30,
      order: 3,
    },
    {
      action: 'reorder' as const,
      missionId: 'mission-1',
      title: 'Primero: Preparar presentación',
      reason: 'Conecta con tu prioridad.',
      description: 'Preparar la presentación.',
      estimatedMinutes: 30,
      order: 1,
    },
    {
      action: 'add' as const,
      missionId: '',
      title: 'Preparar el primer minuto',
      reason: 'Reduce la fricción del obstáculo.',
      description: 'Deja listo el material.',
      estimatedMinutes: 5,
      order: 1,
    },
  ],
};

let remaining = 3;

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
}));

jest.mock('convex/react', () => ({
  useAction: () => mockMorningCheckIn,
  useMutation: () => mockApplyAdjustments,
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

function fillRequiredInput(screen: ReturnType<typeof render>) {
  fireEvent.changeText(screen.getByLabelText('Prioridad de hoy'), 'Preparar la presentación');
  fireEvent.changeText(screen.getByLabelText('Obstáculo de hoy'), 'Reuniones seguidas');
}

describe('MorningCheckInScreen', () => {
  beforeEach(() => {
    remaining = 3;
    mockBack.mockReset();
    mockPush.mockReset();
    mockMorningCheckIn.mockReset().mockResolvedValue({
      ok: true,
      checkInId: 'checkin-1',
      suggestion: fullSuggestion,
    });
    mockApplyAdjustments
      .mockReset()
      .mockResolvedValue({ applied: 4, xpAwarded: 5, totalXp: 5, level: 1 });
    mockUseQuery.mockReset().mockImplementation(() => ({
      credits: { remaining },
      actions: { morningCheckIns: { remaining } },
    }));
  });

  it('submits all five morning signals and renders a full adjustment payload', async () => {
    const screen = render(<MorningCheckInScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Bajo' }));
    fireEvent.press(screen.getByRole('button', { name: 'Muy baja' }));
    fireEvent.press(screen.getByRole('button', { name: '10 min' }));
    fillRequiredInput(screen);
    fireEvent.press(screen.getByRole('button', { name: 'Organizar mi día con Evo' }));

    await waitFor(() =>
      expect(mockMorningCheckIn).toHaveBeenCalledWith({
        mood: 2,
        energy: 1,
        availableMinutes: 10,
        priority: 'Preparar la presentación',
        obstacle: 'Reuniones seguidas',
        requestId: expect.stringMatching(/^morning-/),
      }),
    );
    // The mutation resolving is a step ahead of the render it triggers, so wait
    // on the first adjustment before asserting the rest of the payload.
    await waitFor(() =>
      expect(screen.getByText('Versión corta: Preparar presentación')).toBeTruthy(),
    );
    expect(screen.getByText('Mover: Leer informe')).toBeTruthy();
    expect(screen.getByText('Primero: Preparar presentación')).toBeTruthy();
    expect(screen.getByText('Preparar el primer minuto')).toBeTruthy();
  });

  it('renders an empty adjustment mock and finalizes the check-in for XP', async () => {
    mockMorningCheckIn.mockResolvedValue({
      ok: true,
      checkInId: 'checkin-empty',
      suggestion: {
        message: 'Tu día ya se ve posible.',
        summary: 'No hacen falta cambios.',
        adjustments: [],
      },
    });
    mockApplyAdjustments.mockResolvedValue({ applied: 0, xpAwarded: 5, totalXp: 5, level: 1 });
    const screen = render(<MorningCheckInScreen />);
    fillRequiredInput(screen);
    fireEvent.press(screen.getByRole('button', { name: 'Organizar mi día con Evo' }));

    await waitFor(() => expect(screen.getByText('Tu plan ya se ve posible')).toBeTruthy());
    fireEvent.press(screen.getByRole('button', { name: 'Cerrar check-in' }));
    await waitFor(() =>
      expect(mockApplyAdjustments).toHaveBeenCalledWith({
        checkInId: 'checkin-empty',
        acceptedAdjustmentIndexes: [],
      }),
    );
    await waitFor(() => expect(screen.getByText('+5 XP')).toBeTruthy());
  });

  it('renders a partial mock and applies only the confirmed suggestions', async () => {
    mockMorningCheckIn.mockResolvedValue({
      ok: true,
      checkInId: 'checkin-partial',
      suggestion: {
        message: 'Propongo dos cambios.',
        summary: 'El tiempo es corto.',
        adjustments: fullSuggestion.adjustments.slice(0, 2),
      },
    });
    mockApplyAdjustments.mockResolvedValue({ applied: 1, xpAwarded: 5, totalXp: 5, level: 1 });
    const screen = render(<MorningCheckInScreen />);
    fillRequiredInput(screen);
    fireEvent.press(screen.getByRole('button', { name: 'Organizar mi día con Evo' }));
    await waitFor(() => expect(screen.getByText('Mover: Leer informe')).toBeTruthy());

    fireEvent.press(screen.getByRole('checkbox', { name: /Mover a mañana: Mover/ }));
    fireEvent.press(screen.getByRole('button', { name: 'Aplicar ajustes seleccionados' }));

    await waitFor(() =>
      expect(mockApplyAdjustments).toHaveBeenCalledWith({
        checkInId: 'checkin-partial',
        acceptedAdjustmentIndexes: [0],
      }),
    );
    await waitFor(() => expect(screen.getByText(/1 ajuste aplicado/)).toBeTruthy());
  });

  it('shows a retryable mock failure and retries with the preserved answers', async () => {
    mockMorningCheckIn
      .mockResolvedValueOnce({
        ok: false,
        error: {
          code: 'MORNING_MOCK_FAILURE',
          message: 'Evo necesita otro intento.',
          retryable: true,
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        checkInId: 'checkin-retry',
        suggestion: { message: 'Ahora sí.', summary: 'Listo.', adjustments: [] },
      });
    const screen = render(<MorningCheckInScreen />);
    fillRequiredInput(screen);
    fireEvent.press(screen.getByRole('button', { name: 'Organizar mi día con Evo' }));

    await waitFor(() => expect(screen.getByText('Evo necesita otro intento.')).toBeTruthy());
    fireEvent.press(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    await waitFor(() => expect(mockMorningCheckIn).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByText('Ahora sí.')).toBeTruthy());
  });

  it('offers a non-AI action when the allowance is exhausted', () => {
    remaining = 0;
    const screen = render(<MorningCheckInScreen />);

    expect(screen.getByText('Tu check-in con IA está en pausa')).toBeTruthy();
    expect(screen.queryByLabelText('Prioridad de hoy')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Ver planes' }));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/paywall?reason=checkin-limit');

    fireEvent.press(screen.getByRole('button', { name: 'Conservar misiones de hoy' }));
    expect(mockBack).toHaveBeenCalled();
    expect(mockMorningCheckIn).not.toHaveBeenCalled();
  });
});
