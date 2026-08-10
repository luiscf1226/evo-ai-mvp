import { fireEvent, render, waitFor } from '@testing-library/react-native';

import NotificationSettingsScreen from '../../../app/(tabs)/notification-settings';
import { showToast } from '../../../components/providers';
import {
  requestNotificationSetup,
  syncDailyReminders,
} from '../../../lib/notifications/notifications';

const mockUpdatePreferences = jest.fn();
const mockRegisterPushToken = jest.fn();
let mockMutationIndex = 0;

const mockPreferences = {
  enabled: true,
  morningCheckIn: true,
  pendingMissions: false,
  nightReflection: true,
  streakRisk: false,
  rewardUnlocked: false,
  weeklySummary: false,
  scheduledMissions: false,
  timezone: 'America/Tegucigalpa',
  morningReminderTime: '08:00',
  nightReminderTime: '21:00',
};

jest.mock('convex/react', () => ({
  useQuery: () => mockPreferences,
  useMutation: () => (mockMutationIndex++ === 0 ? mockUpdatePreferences : mockRegisterPushToken),
}));

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('expo-device', () => ({ modelName: 'Test phone' }));
jest.mock('../../../components/providers', () => ({
  showToast: jest.fn(),
}));
jest.mock('../../../lib/notifications/notifications', () => ({
  getNotificationPermissionState: jest.fn(async () => 'granted'),
  requestNotificationSetup: jest.fn(),
  syncDailyReminders: jest.fn(),
}));

describe('NotificationSettingsScreen', () => {
  beforeEach(() => {
    mockMutationIndex = 0;
    mockUpdatePreferences.mockReset().mockResolvedValue({ updatedAt: 1 });
    mockRegisterPushToken.mockReset().mockResolvedValue({ registered: true });
    jest.mocked(showToast).mockReset();
    jest.mocked(syncDailyReminders).mockReset().mockResolvedValue([]);
    jest.mocked(requestNotificationSetup).mockReset().mockResolvedValue({
      permission: 'granted',
      pushUnavailableReason: 'expo-go',
    });
  });

  it('shows only deliverable reminder types and the saved user timezone', async () => {
    const screen = render(<NotificationSettingsScreen />);
    await waitFor(() => expect(screen.getByText('Permitidas en este dispositivo')).toBeTruthy());
    expect(screen.getByText('Check-in de mañana')).toBeTruthy();
    expect(screen.getByText('Reflexión nocturna')).toBeTruthy();
    expect(screen.getByText('Misiones programadas')).toBeTruthy();
    expect(screen.queryByText('Misiones pendientes')).toBeNull();
    expect(screen.queryByText('Racha en riesgo')).toBeNull();
    expect(screen.queryByText('Recompensa desbloqueada')).toBeNull();
    expect(screen.queryByText('Resumen semanal')).toBeNull();
    expect(screen.getByText('Zona horaria: America/Tegucigalpa')).toBeTruthy();
  });

  it('keeps reminders disabled when system permission is denied', async () => {
    jest.mocked(requestNotificationSetup).mockResolvedValueOnce({ permission: 'denied' });
    const screen = render(<NotificationSettingsScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Guardar recordatorios' }));

    await waitFor(() =>
      expect(mockUpdatePreferences).toHaveBeenCalledWith(
        expect.objectContaining({ enabled: false, morningReminderTime: '08:00' }),
      ),
    );
    expect(syncDailyReminders).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({
        tone: 'warning',
        body: expect.stringMatching(/puedes habilitarlos desde los ajustes/i),
      }),
    );
  });

  it('validates reminder times before requesting permission', async () => {
    const screen = render(<NotificationSettingsScreen />);
    await waitFor(() => expect(screen.getByText('Permitidas en este dispositivo')).toBeTruthy());
    fireEvent.changeText(screen.getByLabelText('Hora del check-in de mañana'), '8am');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar recordatorios' }));
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({
        tone: 'error',
        body: 'Usa horarios de 24 horas en formato HH:MM.',
      }),
    );
    expect(requestNotificationSetup).not.toHaveBeenCalled();
    expect(mockUpdatePreferences).not.toHaveBeenCalled();
  });
});
