import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { getFunctionName } from 'convex/server';

import FriendsTabScreen from '../../../app/(tabs)/friends';

const mockUseQuery = jest.fn();
const mockMutation = jest.fn(() => Promise.resolve({}));
const mockPush = jest.fn();

jest.mock('convex/react', () => ({
  useMutation: () => mockMutation,
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

const social = {
  friends: [
    {
      userId: 'friend-1',
      name: 'Grace Hopper',
      image: undefined,
      level: 7,
      currentStreak: 12,
    },
  ],
  incomingRequests: [
    {
      requestId: 'request-1',
      userId: 'requester-1',
      name: 'Linus Torvalds',
      image: undefined,
      createdAt: 1,
    },
  ],
};

const searchResults = [
  {
    userId: 'search-1',
    name: 'Margaret Hamilton',
    image: undefined,
    relationship: 'none',
  },
];

const leaderboard = {
  weekStart: 1,
  weekEnd: 2,
  entries: [
    {
      rank: 1,
      userId: 'friend-1',
      name: 'Grace Hopper',
      image: undefined,
      weeklyXp: 120,
      isCurrentUser: false,
    },
    {
      rank: 2,
      userId: 'current-user',
      name: 'Ada',
      image: undefined,
      weeklyXp: 80,
      isCurrentUser: true,
    },
  ],
};

describe('FriendsTabScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockMutation.mockClear();
    mockUseQuery.mockReset().mockImplementation((reference, args) => {
      const functionName = getFunctionName(reference);
      if (functionName === 'friends:getFriends') return social;
      if (functionName === 'subscriptions:getEntitlements') {
        return { plan: 'pro', limits: {} };
      }
      if (functionName === 'challenges:getMyChallenges') return [];
      if (functionName === 'challenges:getFriendLeaderboard') return leaderboard;
      if (args === 'skip') return undefined;
      return searchResults;
    });
  });

  it('renders loading while the social list arrives', () => {
    mockUseQuery.mockReturnValue(undefined);
    const screen = render(<FriendsTabScreen />);

    expect(screen.getByText(/Buscando a tu círculo/)).toBeTruthy();
  });

  it('renders requests and privacy-safe friend snippets', () => {
    const screen = render(<FriendsTabScreen />);

    expect(screen.getByText('Crecer se siente mejor juntos')).toBeTruthy();
    expect(screen.getByText('Linus Torvalds')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Aceptar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ahora no' })).toBeTruthy();
    expect(screen.getAllByText('Grace Hopper').length).toBeGreaterThan(0);
    expect(screen.getByText('Nivel 7')).toBeTruthy();
    expect(screen.getByText('12d de racha')).toBeTruthy();
    expect(screen.getByText('Leaderboard del círculo')).toBeTruthy();
    expect(screen.getByText('120 XP')).toBeTruthy();
    expect(screen.getByText(/Solo compartimos nombre, nivel y racha/)).toBeTruthy();
  });

  it('searches by name and sends a friend request', async () => {
    const screen = render(<FriendsTabScreen />);

    fireEvent.changeText(screen.getByLabelText('Buscar personas por nombre'), 'Margaret');
    expect(screen.getByText('Margaret Hamilton')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Agregar' }));

    await waitFor(() => expect(mockMutation).toHaveBeenCalledWith({ receiverUserId: 'search-1' }));
  });

  it('accepts and rejects incoming requests', async () => {
    const screen = render(<FriendsTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Aceptar' }));
    await waitFor(() => expect(mockMutation).toHaveBeenCalledWith({ requestId: 'request-1' }));

    fireEvent.press(screen.getByRole('button', { name: 'Ahora no' }));
    await waitFor(() => expect(mockMutation).toHaveBeenCalledTimes(2));
  });

  it('creates a one-week challenge with an accepted friend', async () => {
    const screen = render(<FriendsTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Crear reto' }));
    fireEvent.changeText(screen.getByLabelText('Nombre del reto'), 'Leer juntos');
    fireEvent.changeText(
      screen.getByLabelText('Descripción del reto'),
      'Leer veinte minutos cada día.',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Retar a Grace Hopper' }));
    fireEvent.press(screen.getByRole('button', { name: 'Enviar invitación' }));

    await waitFor(() =>
      expect(mockMutation).toHaveBeenCalledWith({
        title: 'Leer juntos',
        description: 'Leer veinte minutos cada día.',
        friendUserId: 'friend-1',
        durationDays: 7,
      }),
    );
  });

  it('opens the friend-challenge paywall when a Free user tries to create', () => {
    mockUseQuery.mockImplementation((reference, args) => {
      const functionName = getFunctionName(reference);
      if (functionName === 'friends:getFriends') return social;
      if (functionName === 'subscriptions:getEntitlements') return { plan: 'free', limits: {} };
      if (functionName === 'challenges:getMyChallenges') return [];
      if (functionName === 'challenges:getFriendLeaderboard') return leaderboard;
      if (args === 'skip') return undefined;
      return searchResults;
    });
    const screen = render(<FriendsTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Crear reto' }));
    expect(screen.getByText('Los retos con amigos son Pro')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Ver planes' }));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/paywall?reason=friend-challenge');
  });
});
