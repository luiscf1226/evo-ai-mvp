import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import HomeTabScreen from '../../../app/(tabs)/index';

jest.mock('@react-native-community/datetimepicker', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');
  return function MockDateTimePicker({
    mode,
    onChange,
  }: {
    mode: string;
    onChange: (event: { type: string }, date: Date) => void;
  }) {
    return React.createElement(
      Pressable,
      {
        accessibilityLabel: `mock picker ${mode}`,
        onPress: () => onChange({ type: 'set' }, new Date('2099-01-02T15:30:00.000Z')),
      },
      React.createElement(Text, null, `mock picker ${mode}`),
    );
  };
});

const mockPush = jest.fn();
const mockUseQuery = jest.fn();
const mockCompleteMission = jest.fn();
const mockMoveMission = jest.fn();
const mockDeleteMission = jest.fn();
const mockCreateQuickTodo = jest.fn();
const mockSetMissionSchedule = jest.fn();
const mockEnableScheduledMissionReminders = jest.fn();
const mockUseMutation = jest.fn();
const mockRequestNotificationSetup = jest.fn();

jest.mock('convex/react', () => ({
  useMutation: (...args: unknown[]) => mockUseMutation(...args),
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('@/lib/notifications/notifications', () => ({
  requestNotificationSetup: (...args: unknown[]) => mockRequestNotificationSetup(...args),
}));

const homeState = {
  pet: {
    petType: 'evo',
    name: 'Orbit',
    mood: 'happy',
    evolutionStage: 1,
    equippedItems: [],
    lastReaction: null,
  },
  avatar: {
    baseForm: 'evo',
    colorTheme: 'mint',
    evolutionStage: 1,
    equippedItems: [],
    currentAura: null,
  },
  progress: {
    level: 3,
    totalXp: 300,
    xpIntoLevel: 50,
    xpToNextLevel: 150,
    coinBalance: 42,
    currentStreak: 6,
  },
  mainGoal: {
    _id: 'goal-1',
    title: 'Correr mi primera 5K',
    progressPercent: 36,
  },
  missions: [
    {
      _id: 'mission-1',
      title: 'Camina diez minutos',
      description: 'Sal y toma aire.',
      estimatedMinutes: 10,
      difficulty: 'easy',
      importance: 'high',
      xpReward: 20,
      coinReward: 4,
      source: 'ai_plan',
    },
    {
      _id: 'mission-2',
      title: 'Prepara tus tenis',
      description: 'Déjalos listos.',
      estimatedMinutes: 5,
      difficulty: 'easy',
      importance: 'medium',
      xpReward: 10,
      coinReward: 2,
      source: 'manual',
    },
  ],
  nextReward: {
    item: {
      _id: 'item-1',
      slug: 'mint-aura',
      name: 'Aura menta',
      itemType: 'aura',
      targetType: 'pet',
      rarity: 'rare',
      assetUrl: '/mint-aura.png',
    },
    requirementType: 'level',
    current: 3,
    required: 5,
    progressPercent: 60,
  },
  usage: { aiRemaining: 8 },
  dailyCheckIns: { morningPending: true, nightPending: true },
  petMessage: 'Hoy avanzamos con dos pequeños pasos.',
};

describe('HomeTabScreen', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockUseQuery.mockReset().mockReturnValue(homeState);
    mockCompleteMission.mockReset().mockResolvedValue({
      xpAwarded: 20,
      coinsAwarded: 4,
    });
    mockMoveMission.mockReset().mockResolvedValue(undefined);
    mockDeleteMission.mockReset().mockResolvedValue(undefined);
    mockCreateQuickTodo.mockReset().mockResolvedValue({
      _id: 'mission-new',
      title: 'Comprar agua',
    });
    mockSetMissionSchedule.mockReset().mockResolvedValue(undefined);
    mockEnableScheduledMissionReminders.mockReset().mockResolvedValue(undefined);
    mockRequestNotificationSetup.mockReset().mockResolvedValue({ permission: 'granted' });
    const mutationFns = [
      mockCompleteMission,
      mockMoveMission,
      mockDeleteMission,
      mockCreateQuickTodo,
      mockSetMissionSchedule,
      mockEnableScheduledMissionReminders,
    ];
    let mutationCall = 0;
    mockUseMutation
      .mockReset()
      .mockImplementation(() => mutationFns[mutationCall++ % mutationFns.length]);
  });

  it('renders loading before the Home state arrives', () => {
    mockUseQuery.mockReturnValue(undefined);
    const screen = render(<HomeTabScreen />);

    expect(screen.getByText('Evo prepara tu día')).toBeTruthy();
    expect(screen.getByText(/Reuniendo tus próximos/)).toBeTruthy();
  });

  it('recovers from a Home query error', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    let offline = true;
    mockUseQuery.mockImplementation(() => {
      if (offline) throw new Error('offline');
      return homeState;
    });
    const screen = render(<HomeTabScreen />);

    expect(screen.getByText('Evo perdió la señal')).toBeTruthy();
    offline = false;
    fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(screen.getByText('Hola, soy Orbit')).toBeTruthy();
    consoleError.mockRestore();
  });

  it('keeps the pet central and renders missions as a todo checklist', () => {
    const screen = render(<HomeTabScreen />);

    expect(screen.getByText('Hola, soy Orbit')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Añadir una tarea con Orbit' })).toBeTruthy();
    expect(screen.getByText('Lista de hoy')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Lista de hoy' }));
    expect(screen.getAllByText('Camina diez minutos')).toHaveLength(2);
    expect(screen.getAllByText('Prepara tus tenis').length).toBeGreaterThan(0);
    expect(screen.getByText('2 pendientes')).toBeTruthy();
    expect(screen.getByText('Correr mi primera 5K')).toBeTruthy();
    expect(screen.getByText('Aura menta')).toBeTruthy();
    expect(screen.getByText('8 mensajes disponibles')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hablar con Evo' }).props.accessibilityState).toEqual(
      { busy: false, disabled: false },
    );
  });

  it('uses progressive disclosure and opens the composer from Orbit', () => {
    const screen = render(<HomeTabScreen />);

    expect(screen.queryByRole('checkbox', { name: 'Completar Camina diez minutos' })).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Mostrar Lista de hoy' }).props.accessibilityState,
    ).toEqual({ expanded: false });
    expect(
      screen.getByRole('button', { name: 'Mostrar Reflexiones' }).props.accessibilityState,
    ).toEqual({ expanded: false });

    fireEvent.press(screen.getByRole('button', { name: 'Añadir una tarea con Orbit' }));
    expect(screen.getByLabelText('Nueva tarea')).toBeTruthy();
  });

  it('shows more than three missions on the Home checklist', () => {
    const extra = [3, 4].map((index) => ({
      ...homeState.missions[0],
      _id: `mission-${index}`,
      title: `Tarea ${index}`,
    }));
    mockUseQuery.mockReturnValue({
      ...homeState,
      missions: [...homeState.missions, ...extra],
    });
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Lista de hoy' }));
    expect(screen.getAllByText('Tarea 3').length).toBeGreaterThan(0);
    expect(screen.getByText('Tarea 4')).toBeTruthy();
    expect(screen.getByText('4 pendientes')).toBeTruthy();
  });

  it('shows a celebratory empty state when no missions remain', () => {
    mockUseQuery.mockReturnValue({ ...homeState, missions: [] });
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Lista de hoy' }));
    expect(screen.getAllByText('Todo listo por hoy').length).toBeGreaterThan(0);
    expect(screen.queryByText('Camina diez minutos')).toBeNull();
    expect(screen.getByText('Orbit está orgulloso de ti')).toBeTruthy();
    expect(screen.getAllByText('Todo listo por hoy').length).toBeGreaterThan(0);
  });

  it('completes from the checkbox and from the selected action card', async () => {
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Lista de hoy' }));
    fireEvent.press(screen.getByRole('checkbox', { name: 'Completar Camina diez minutos' }));

    await waitFor(() =>
      expect(mockCompleteMission).toHaveBeenCalledWith({ missionId: 'mission-1' }),
    );
    await waitFor(() => expect(screen.getByText('+20 XP · +4 coins')).toBeTruthy());
    expect(screen.getAllByText('Prepara tus tenis').length).toBeGreaterThanOrEqual(2);
    expect(screen.queryAllByText('Camina diez minutos')).toHaveLength(0);

    fireEvent.press(screen.getAllByRole('button', { name: /Prepara tus tenis/ })[0]!);
    fireEvent.press(screen.getByRole('button', { name: 'Completar' }));
    await waitFor(() =>
      expect(mockCompleteMission).toHaveBeenCalledWith({ missionId: 'mission-2' }),
    );
  });

  it('adds a quick todo from Home', async () => {
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Añadir tarea' }));
    fireEvent.changeText(screen.getByLabelText('Nueva tarea'), 'Comprar agua');
    fireEvent.press(screen.getByRole('button', { name: 'Añadir tarea' }));

    await waitFor(() =>
      expect(mockCreateQuickTodo).toHaveBeenCalledWith({ title: 'Comprar agua' }),
    );
    await waitFor(() =>
      expect(screen.getByText('Orbit añadió tu tarea a la lista de hoy.')).toBeTruthy(),
    );
  });

  it('creates a quick todo with an optional time and reminder', async () => {
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Añadir tarea' }));
    fireEvent.changeText(screen.getByLabelText('Nueva tarea'), 'Preparar reunión');
    fireEvent.press(screen.getByRole('button', { name: 'Programar fecha y hora' }));
    fireEvent.press(screen.getAllByRole('button', { name: 'Añadir hora' })[0]!);
    fireEvent.press(screen.getByLabelText('mock picker time'));
    fireEvent.press(screen.getAllByRole('radio', { name: '15 min antes' })[0]!);
    fireEvent.press(screen.getByRole('button', { name: 'Añadir tarea' }));

    await waitFor(() =>
      expect(mockCreateQuickTodo).toHaveBeenCalledWith({
        title: 'Preparar reunión',
        targetDate: expect.any(Number),
        schedule: {
          scheduledAt: expect.any(Number),
          reminderOffsetMinutes: 15,
        },
      }),
    );
    await waitFor(() => expect(mockRequestNotificationSetup).toHaveBeenCalledTimes(1));
    expect(mockEnableScheduledMissionReminders).toHaveBeenCalledWith({});
  });

  it('detects a typed a.m./p.m. suffix and creates an at-start reminder', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 7, 11, 10).getTime());
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Añadir tarea' }));
    fireEvent.changeText(screen.getByLabelText('Nueva tarea'), 'Llamar a mamá a las 5 p. m.');
    fireEvent(screen.getByLabelText('Nueva tarea'), 'endEditing', {
      nativeEvent: { text: 'Llamar a mamá a las 5 p. m.' },
    });

    expect(screen.getByDisplayValue('Llamar a mamá')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Añadir tarea' }));

    await waitFor(() =>
      expect(mockCreateQuickTodo).toHaveBeenCalledWith({
        title: 'Llamar a mamá',
        targetDate: expect.any(Number),
        schedule: {
          scheduledAt: expect.any(Number),
          reminderOffsetMinutes: 0,
        },
      }),
    );
    expect(mockRequestNotificationSetup).toHaveBeenCalledTimes(1);
    expect(mockEnableScheduledMissionReminders).toHaveBeenCalledWith({});
    now.mockRestore();
  });

  it('automatically creates a confident native voice todo and offers Undo or Edit', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const speech = require('expo-speech-recognition').ExpoSpeechRecognitionModule;
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Añadir tarea' }));
    fireEvent.press(screen.getByLabelText('Dictar nueva tarea'));
    await waitFor(() => expect(speech.start).toHaveBeenCalled());

    act(() => {
      speech.__emit('result', {
        isFinal: true,
        results: [{ transcript: 'Comprar pan', confidence: 0.95, segments: [] }],
      });
      speech.__emit('end');
    });

    await waitFor(() => expect(screen.getByDisplayValue('Comprar pan')).toBeTruthy());
    await waitFor(() => expect(mockCreateQuickTodo).toHaveBeenCalledWith({ title: 'Comprar pan' }));
    await waitFor(() =>
      expect(screen.getByText('Orbit guardó la tarea que dictaste.')).toBeTruthy(),
    );
    expect(screen.getByRole('button', { name: 'Deshacer' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeTruthy();
  });

  it('extracts a schedule from an automatically submitted voice todo', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const speech = require('expo-speech-recognition').ExpoSpeechRecognitionModule;
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Añadir tarea' }));
    fireEvent.press(screen.getByLabelText('Dictar nueva tarea'));
    await waitFor(() => expect(speech.start).toHaveBeenCalled());
    act(() => {
      speech.__emit('result', {
        isFinal: true,
        results: [{ transcript: 'Llamar al dentista a las 3 pm', confidence: 0.9, segments: [] }],
      });
      speech.__emit('end');
    });

    await waitFor(() =>
      expect(mockCreateQuickTodo).toHaveBeenCalledWith({
        title: 'Llamar al dentista',
        targetDate: expect.any(Number),
        schedule: {
          scheduledAt: expect.any(Number),
          reminderOffsetMinutes: 0,
        },
      }),
    );
  });

  it('saves a selected mission schedule through Convex', async () => {
    const scheduledAt = new Date('2099-01-02T15:30:00.000Z').getTime();
    mockUseQuery.mockReturnValue({
      ...homeState,
      missions: homeState.missions.map((mission) => ({
        ...mission,
        date: new Date('2099-01-02T12:00:00.000Z').getTime(),
        scheduledAt,
        reminderOffsetMinutes: 30,
      })),
    });
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: /Camina diez minutos/ }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar programación' }));

    await waitFor(() =>
      expect(mockSetMissionSchedule).toHaveBeenCalledWith({
        missionId: 'mission-1',
        targetDate: new Date('2099-01-02T12:00:00.000Z').getTime(),
        schedule: { scheduledAt, reminderOffsetMinutes: 30 },
      }),
    );
  });

  it('lets the user select and move a mission to tomorrow', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getAllByRole('button', { name: /Prepara tus tenis/ })[0]!);
    fireEvent.press(screen.getByRole('button', { name: 'Mover a mañana' }));

    await waitFor(() =>
      expect(mockMoveMission).toHaveBeenCalledWith({
        missionId: 'mission-2',
        targetDate: 86_401_000,
      }),
    );
    await waitFor(() =>
      expect(screen.getByText('Orbit guardó esta misión para mañana.')).toBeTruthy(),
    );
    now.mockRestore();
  });

  it('archives a mission and keeps it visible when an action fails', async () => {
    const screen = render(<HomeTabScreen />);
    fireEvent.press(screen.getByRole('button', { name: /Camina diez minutos/ }));
    fireEvent.press(screen.getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(mockDeleteMission).toHaveBeenCalledWith({ missionId: 'mission-1' }));
    await waitFor(() =>
      expect(screen.getByText('Orbit retiró esta misión de tu camino.')).toBeTruthy(),
    );

    mockCompleteMission.mockRejectedValueOnce(new Error('offline'));
    fireEvent.press(screen.getAllByRole('button', { name: /Prepara tus tenis/ })[0]!);
    fireEvent.press(screen.getByRole('button', { name: 'Completar' }));
    await waitFor(() => expect(screen.getByText(/No pudimos actualizar la misión/)).toBeTruthy());
    expect(screen.getAllByText('Prepara tus tenis').length).toBeGreaterThanOrEqual(2);
  });

  it('renders the no-goal state and keeps chat available to explain an empty allowance', () => {
    mockUseQuery.mockReturnValue({
      ...homeState,
      mainGoal: null,
      usage: { aiRemaining: 0 },
    });
    const screen = render(<HomeTabScreen />);

    expect(screen.getByText('Elige tu próxima meta')).toBeTruthy();
    expect(screen.getByText(/Cuando actives una meta/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hablar con Evo' })).toBeTruthy();
    expect(screen.getByText('0 mensajes disponibles')).toBeTruthy();
  });

  it('opens the pet conversation from Home', () => {
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Hablar con Evo' }));

    expect(mockPush).toHaveBeenCalledWith('/(tabs)/coach');
  });

  it('opens the morning check-in from Home', () => {
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Reflexiones' }));
    fireEvent.press(screen.getByRole('button', { name: 'Completar check-in de mañana' }));

    expect(mockPush).toHaveBeenCalledWith('/(tabs)/morning-checkin');
  });

  it('guides a first-time user to their first mission and completes it in one tap', async () => {
    mockUseQuery.mockReturnValue({
      ...homeState,
      progress: { ...homeState.progress, level: 1, totalXp: 0, xpIntoLevel: 0, currentStreak: 0 },
    });
    const screen = render(<HomeTabScreen />);

    expect(screen.getByText('TU PRIMER PASO')).toBeTruthy();
    expect(screen.getByText('+20 XP')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Marcar como hecha: Camina diez minutos' }));

    await waitFor(() =>
      expect(mockCompleteMission).toHaveBeenCalledWith({ missionId: 'mission-1' }),
    );
    await waitFor(() => expect(screen.getByText('+20 XP · +4 coins')).toBeTruthy());
  });

  it('hides the first-step guide once the user has earned XP or has no missions', () => {
    const returning = render(<HomeTabScreen />);
    expect(returning.queryByText('TU PRIMER PASO')).toBeNull();
    returning.unmount();

    mockUseQuery.mockReturnValue({
      ...homeState,
      progress: { ...homeState.progress, totalXp: 0 },
      missions: [],
    });
    const empty = render(<HomeTabScreen />);
    expect(empty.queryByText('TU PRIMER PASO')).toBeNull();
  });

  it('opens the night reflection from Home', () => {
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Reflexiones' }));
    fireEvent.press(screen.getByRole('button', { name: 'Completar reflexión nocturna' }));

    expect(mockPush).toHaveBeenCalledWith('/(tabs)/night-reflection');
  });

  it('opens the progress and profile quick actions', () => {
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Ver progreso' }));
    fireEvent.press(screen.getByRole('button', { name: 'Ajustar perfil' }));

    expect(mockPush).toHaveBeenNthCalledWith(1, '/(tabs)/progress');
    expect(mockPush).toHaveBeenNthCalledWith(2, '/(tabs)/profile');
  });
});
