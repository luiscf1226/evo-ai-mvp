import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import PrivacySettingsScreen from '../../../app/(tabs)/privacy-settings';
import { isBillingEnabled } from '@/lib/billing';

const mockUpdatePrivacySettings = jest.fn();
const mockDeleteConversationHistory = jest.fn();
const mockDeleteAccount = jest.fn();
const mockBack = jest.fn();
let mockMutationCall = 0;

const profile = {
  email: 'ada@example.test',
  profileVisibility: 'public' as const,
  leaderboardVisible: true,
};

let mockProfile: typeof profile | null | undefined;

jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));

jest.mock('convex/react', () => ({
  useQuery: () => mockProfile,
  useMutation: () =>
    [mockUpdatePrivacySettings, mockDeleteConversationHistory, mockDeleteAccount][
      mockMutationCall++ % 3
    ],
}));

describe('PrivacySettingsScreen', () => {
  beforeEach(() => {
    mockProfile = profile;
    mockMutationCall = 0;
    mockBack.mockReset();
    mockUpdatePrivacySettings.mockReset().mockResolvedValue({ updatedAt: 1 });
    mockDeleteConversationHistory
      .mockReset()
      .mockResolvedValue({ deletedConversations: 1, deletedMessages: 2 });
    mockDeleteAccount.mockReset().mockResolvedValue({ deletedAt: 1 });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows loading and missing-profile states', () => {
    mockProfile = undefined;
    let screen = render(<PrivacySettingsScreen />);
    expect(screen.getByText('Cargando tu privacidad…')).toBeTruthy();
    screen.unmount();

    mockProfile = null;
    screen = render(<PrivacySettingsScreen />);
    expect(screen.getByText('Tu perfil aún no está listo')).toBeTruthy();
  });

  it('saves visibility and leaderboard changes immediately', async () => {
    const screen = render(<PrivacySettingsScreen />);

    fireEvent.press(screen.getByRole('radio', { name: 'Solo amigos' }));
    await waitFor(() =>
      expect(mockUpdatePrivacySettings).toHaveBeenCalledWith({
        profileVisibility: 'friends',
        leaderboardVisible: true,
      }),
    );

    fireEvent(screen.getByLabelText('Aparecer en el leaderboard'), 'valueChange', false);
    await waitFor(() =>
      expect(mockUpdatePrivacySettings).toHaveBeenCalledWith({
        profileVisibility: 'friends',
        leaderboardVisible: false,
      }),
    );
  });

  it('reverts and shows an error when saving privacy settings fails', async () => {
    mockUpdatePrivacySettings.mockRejectedValueOnce(new Error('offline'));
    const screen = render(<PrivacySettingsScreen />);

    fireEvent.press(screen.getByRole('radio', { name: 'Privado' }));
    await waitFor(() => expect(screen.getByText(/No pudimos guardar tu privacidad/)).toBeTruthy());
  });

  it('confirms and deletes conversation history', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      const confirm = buttons?.find((button) => button.text === 'Eliminar');
      confirm?.onPress?.();
    });
    const screen = render(<PrivacySettingsScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Eliminar historial de conversaciones' }));

    await waitFor(() => expect(mockDeleteConversationHistory).toHaveBeenCalledWith({}));
    await waitFor(() =>
      expect(screen.getByText('Tu historial de conversaciones fue eliminado.')).toBeTruthy(),
    );
  });

  it('opens the delete-account modal and calls deleteAccount on confirm', async () => {
    const screen = render(<PrivacySettingsScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Eliminar mi cuenta' }));
    expect(screen.getByText('¿Eliminar tu cuenta?')).toBeTruthy();
    expect(
      screen.getByText(/Eliminar tu cuenta no cancela una suscripción de App Store/),
    ).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Eliminar cuenta' }));
    await waitFor(() => expect(mockDeleteAccount).toHaveBeenCalledWith({}));
  });

  it('does not mention subscriptions when the build cannot sell plans', () => {
    jest.mocked(isBillingEnabled).mockReturnValue(false);
    const screen = render(<PrivacySettingsScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Eliminar mi cuenta' }));
    expect(screen.getByText('¿Eliminar tu cuenta?')).toBeTruthy();
    expect(screen.queryByText(/suscripción/)).toBeNull();
  });

  it('exposes privacy policy and terms of use links', () => {
    const screen = render(<PrivacySettingsScreen />);
    expect(screen.getByRole('link', { name: 'Política de privacidad' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Términos de uso' })).toBeTruthy();
  });

  it('navigates back from the header button', () => {
    const screen = render(<PrivacySettingsScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});
