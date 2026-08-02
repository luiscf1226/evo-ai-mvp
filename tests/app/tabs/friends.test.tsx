import { fireEvent, render, waitFor } from '@testing-library/react-native';

import FriendsTabScreen from '../../../app/(tabs)/friends';

const mockUseQuery = jest.fn();
const mockMutation = jest.fn(() => Promise.resolve({}));

jest.mock('convex/react', () => ({
  useMutation: () => mockMutation,
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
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

describe('FriendsTabScreen', () => {
  beforeEach(() => {
    mockMutation.mockClear();
    mockUseQuery.mockReset().mockImplementation((_reference, args) => {
      if (args === undefined) return social;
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
    expect(screen.getByText('Grace Hopper')).toBeTruthy();
    expect(screen.getByText('Nivel 7')).toBeTruthy();
    expect(screen.getByText('12d de racha')).toBeTruthy();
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
});
