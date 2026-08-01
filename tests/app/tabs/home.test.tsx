import { fireEvent, render } from '@testing-library/react-native';

import HomeTabScreen from '../../../app/(tabs)/index';

const mockPush = jest.fn();
const mockUseQuery = jest.fn();

jest.mock('convex/react', () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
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
      source: 'ai',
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
      source: 'system',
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
  petMessage: 'Hoy avanzamos con dos pequeños pasos.',
};

describe('HomeTabScreen', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockUseQuery.mockReset().mockReturnValue(homeState);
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

  it('keeps the pet central and renders only the actionable mission bubbles', () => {
    const screen = render(<HomeTabScreen />);

    expect(screen.getByText('Hola, soy Orbit')).toBeTruthy();
    expect(screen.getByLabelText('EvoPet')).toBeTruthy();
    expect(screen.getByText('Camina diez minutos')).toBeTruthy();
    expect(screen.getByText('Prepara tus tenis')).toBeTruthy();
    expect(screen.getByText('Correr mi primera 5K')).toBeTruthy();
    expect(screen.getByText('Aura menta')).toBeTruthy();
    expect(screen.getByText('8 mensajes disponibles')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Hablar con Evo · Próximamente' }).props
        .accessibilityState,
    ).toEqual({ busy: false, disabled: true });
  });

  it('caps mission bubbles at three even if the backend returns more', () => {
    const thirdMission = { ...homeState.missions[0], _id: 'mission-3', title: 'Tercera misión' };
    const fourthMission = { ...homeState.missions[0], _id: 'mission-4', title: 'Cuarta misión' };
    mockUseQuery.mockReturnValue({
      ...homeState,
      missions: [...homeState.missions, thirdMission, fourthMission],
    });
    const screen = render(<HomeTabScreen />);

    expect(screen.getByText('Tercera misión')).toBeTruthy();
    expect(screen.queryByText('Cuarta misión')).toBeNull();
  });

  it('shows a celebratory empty state when no missions remain', () => {
    mockUseQuery.mockReturnValue({ ...homeState, missions: [] });
    const screen = render(<HomeTabScreen />);

    expect(screen.getByText('Todo listo por hoy')).toBeTruthy();
    expect(screen.queryByText('Camina diez minutos')).toBeNull();
    expect(screen.getByText('Orbit está orgulloso de ti')).toBeTruthy();
  });

  it('renders the no-goal state and disables chat when the allowance is empty', () => {
    mockUseQuery.mockReturnValue({
      ...homeState,
      mainGoal: null,
      usage: { aiRemaining: 0 },
    });
    const screen = render(<HomeTabScreen />);

    expect(screen.getByText('Elige tu próxima meta')).toBeTruthy();
    expect(screen.getByText(/Cuando actives una meta/)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Mensajes agotados' }).props.accessibilityState,
    ).toEqual({ busy: false, disabled: true });
    expect(screen.getByText('0 mensajes disponibles')).toBeTruthy();
  });

  it('opens the progress and profile quick actions', () => {
    const screen = render(<HomeTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Ver progreso' }));
    fireEvent.press(screen.getByRole('button', { name: 'Ajustar perfil' }));

    expect(mockPush).toHaveBeenNthCalledWith(1, '/progress');
    expect(mockPush).toHaveBeenNthCalledWith(2, '/profile');
  });
});
