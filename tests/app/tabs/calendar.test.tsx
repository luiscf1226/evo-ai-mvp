import { fireEvent, render, waitFor } from '@testing-library/react-native';

import CalendarTabScreen from '../../../app/(tabs)/calendar';
import { formatLongDate, timestampForLocalDay } from '../../../lib/calendar/calendar-date';

jest.mock('@react-native-community/datetimepicker', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return function MockDateTimePicker() {
    return React.createElement(Text, null, 'mock calendar picker');
  };
});

jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({}) }));

jest.mock('../../../lib/calendar/device-calendar', () => ({
  getDeviceCalendarPermission: jest.fn(async () => 'undetermined'),
  getDeviceCalendarState: jest.fn(async () => ({
    enabled: false,
    includeUntimed: false,
    mappings: {},
  })),
  listWritableDeviceCalendars: jest.fn(async () => []),
  requestDeviceCalendarPermission: jest.fn(async () => 'undetermined'),
  connectDeviceCalendar: jest.fn(),
  disconnectDeviceCalendar: jest.fn(),
  setDeviceCalendarIncludeUntimed: jest.fn(),
  syncDeviceCalendar: jest.fn(),
}));

const mockUseQuery = jest.fn();
const mockCompleteMission = jest.fn();
const mockMoveMission = jest.fn();
const mockDeleteMission = jest.fn();
const mockSetMissionSchedule = jest.fn();
const mockCreateQuickTodo = jest.fn();
const mockUseMutation = jest.fn();

jest.mock('convex/react', () => ({
  useMutation: (...args: unknown[]) => mockUseMutation(...args),
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

const today = timestampForLocalDay(new Date());
const scheduledAt = new Date(today);
scheduledAt.setHours(15, 30, 0, 0);

const missions = [
  {
    _id: 'mission-calendar-1' as never,
    title: 'Caminar diez minutos',
    description: 'Sal y toma aire.',
    date: today,
    scheduledAt: scheduledAt.getTime(),
    reminderOffsetMinutes: 15 as const,
    estimatedMinutes: 10,
    xpReward: 20,
    coinReward: 4,
    status: 'pending' as const,
  },
  {
    _id: 'mission-calendar-2' as never,
    title: 'Preparar botella de agua',
    description: 'Déjala lista.',
    date: today,
    estimatedMinutes: 5,
    xpReward: 10,
    coinReward: 2,
    status: 'pending' as const,
  },
];

describe('CalendarTabScreen', () => {
  beforeEach(() => {
    mockUseQuery.mockReset().mockReturnValue(missions);
    mockCompleteMission.mockReset().mockResolvedValue({
      alreadyCompleted: false,
      xpAwarded: 20,
      coinsAwarded: 4,
    });
    mockMoveMission.mockReset().mockResolvedValue(undefined);
    mockDeleteMission.mockReset().mockResolvedValue(undefined);
    mockSetMissionSchedule.mockReset().mockResolvedValue(undefined);
    mockCreateQuickTodo.mockReset().mockResolvedValue(undefined);
    mockUseMutation.mockReset().mockReturnValue(mockSetMissionSchedule);
  });

  it('requests one bounded six-week visible range and renders the selected-day agenda', async () => {
    const screen = render(<CalendarTabScreen />);

    await waitFor(() => expect(screen.getByText('CALENDARIO DEL DISPOSITIVO')).toBeTruthy());
    expect(screen.getByText('Calendario')).toBeTruthy();
    expect(screen.getByText('AGENDA DEL DÍA')).toBeTruthy();
    expect(screen.getByText('Caminar diez minutos')).toBeTruthy();
    expect(screen.getByText('Preparar botella de agua')).toBeTruthy();
    expect(mockUseQuery).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ startDate: expect.any(Number), endDate: expect.any(Number) }),
    );
    const range = mockUseQuery.mock.calls[0]?.[1] as { startDate: number; endDate: number };
    expect(range.endDate).toBeGreaterThan(range.startDate);
    expect(range.endDate - range.startDate).toBeLessThanOrEqual(42 * 24 * 60 * 60 * 1000);
  });

  it('completes a mission from its agenda row', async () => {
    const screen = render(<CalendarTabScreen />);
    await waitFor(() => expect(screen.getByText('CALENDARIO DEL DISPOSITIVO')).toBeTruthy());

    mockUseMutation.mockReturnValue(mockCompleteMission);
    fireEvent.press(screen.getByRole('button', { name: /Caminar diez minutos\./ }));
    fireEvent.press(screen.getByRole('button', { name: 'Completar misión' }));

    await waitFor(() =>
      expect(mockCompleteMission).toHaveBeenCalledWith({ missionId: 'mission-calendar-1' }),
    );
    await waitFor(() =>
      expect(screen.getByText('¡Listo! Ganaste +20 XP y +4 coins.')).toBeTruthy(),
    );
  });

  it('opens a selected mission action panel and archives it', async () => {
    const screen = render(<CalendarTabScreen />);
    await waitFor(() => expect(screen.getByText('CALENDARIO DEL DISPOSITIVO')).toBeTruthy());

    mockUseMutation.mockReturnValue(mockDeleteMission);
    fireEvent.press(screen.getByRole('button', { name: /Caminar diez minutos\./ }));
    fireEvent.press(screen.getByRole('button', { name: 'Archivar' }));

    await waitFor(() =>
      expect(mockDeleteMission).toHaveBeenCalledWith({ missionId: 'mission-calendar-1' }),
    );
    await waitFor(() => expect(screen.getByText('Misión archivada.')).toBeTruthy());
  });

  it('selects a different date and announces an empty agenda', async () => {
    const screen = render(<CalendarTabScreen />);
    await waitFor(() => expect(screen.getByText('CALENDARIO DEL DISPOSITIVO')).toBeTruthy());
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    fireEvent.press(screen.getByRole('button', { name: formatLongDate(tomorrow) }));

    expect(screen.getByText('Día en blanco')).toBeTruthy();
    expect(screen.getByLabelText('Agenda vacía')).toBeTruthy();
  });

  it('adds a todo directly to the selected calendar day', async () => {
    mockUseMutation.mockReturnValue(mockCreateQuickTodo);
    const screen = render(<CalendarTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Añadir tarea' }));
    fireEvent.changeText(screen.getByLabelText('Título de la nueva tarea'), 'Preparar mochila');
    fireEvent.press(screen.getByRole('button', { name: 'Añadir tarea' }));

    await waitFor(() =>
      expect(mockCreateQuickTodo).toHaveBeenCalledWith({
        title: 'Preparar mochila',
        targetDate: today,
      }),
    );
  });
});
