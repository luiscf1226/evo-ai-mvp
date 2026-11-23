import { fireEvent, render, waitFor } from '@testing-library/react-native';

import ForgotPasswordScreen from '../../../app/(auth)/forgot-password';
import { trackEvent } from '../../../lib/observability';

const mockSignIn = jest.fn();
const mockReplace = jest.fn();

jest.mock('@/components/providers', () => ({ isConvexConfigured: true }));

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

jest.mock('@convex-dev/auth/react', () => ({
  useAuthActions: () => ({ signIn: mockSignIn }),
}));

jest.mock('../../../lib/observability', () => ({
  trackEvent: jest.fn(),
  reportError: jest.fn(),
}));

describe('ForgotPasswordScreen', () => {
  beforeEach(() => {
    mockSignIn.mockReset().mockResolvedValue(undefined);
    mockReplace.mockReset();
    jest.mocked(trackEvent).mockReset();
  });

  it('acknowledges a reset request without revealing account existence', async () => {
    mockSignIn.mockRejectedValueOnce(new Error('InvalidAccountId'));
    const screen = render(<ForgotPasswordScreen />);
    fireEvent.changeText(screen.getByLabelText('Correo'), 'ada@example.test');
    fireEvent.press(screen.getByRole('button', { name: 'Enviar código' }));

    await waitFor(() =>
      expect(screen.getByText(/Si existe una cuenta con ese correo/)).toBeTruthy(),
    );
    expect(trackEvent).toHaveBeenCalledWith('password_reset_requested', {});
    expect(screen.getByLabelText('Código de restablecimiento')).toBeTruthy();
  });

  it('shows an email-delivery failure instead of claiming the code was sent', async () => {
    mockSignIn.mockRejectedValueOnce(new Error('Could not send authentication email.'));
    const screen = render(<ForgotPasswordScreen />);
    fireEvent.changeText(screen.getByLabelText('Correo'), 'ada@example.test');
    fireEvent.press(screen.getByRole('button', { name: 'Enviar código' }));

    await waitFor(() =>
      expect(
        screen.getByText('No pudimos enviar el correo. Inténtalo de nuevo en un minuto.'),
      ).toBeTruthy(),
    );
    expect(screen.queryByLabelText('Código de restablecimiento')).toBeNull();
  });

  it('validates and submits a new password with the OTP', async () => {
    const screen = render(<ForgotPasswordScreen />);
    fireEvent.changeText(screen.getByLabelText('Correo'), 'ada@example.test');
    fireEvent.press(screen.getByRole('button', { name: 'Enviar código' }));
    await waitFor(() => expect(screen.getByLabelText('Código de restablecimiento')).toBeTruthy());

    fireEvent.changeText(screen.getByLabelText('Código de restablecimiento'), '12345678');
    fireEvent.changeText(screen.getByLabelText('Nueva contraseña'), 'letters1234');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar nueva contraseña' }));

    await waitFor(() =>
      expect(mockSignIn).toHaveBeenCalledWith('password', {
        email: 'ada@example.test',
        code: '12345678',
        newPassword: 'letters1234',
        flow: 'reset-verification',
      }),
    );
    expect(mockReplace).toHaveBeenCalledWith('/(tabs)');
  });

  it('allows repeated password-reset OTP requests and clears the stale code', async () => {
    const screen = render(<ForgotPasswordScreen />);
    fireEvent.changeText(screen.getByLabelText('Correo'), 'ada@example.test');
    fireEvent.press(screen.getByRole('button', { name: 'Enviar código' }));
    await waitFor(() => expect(screen.getByLabelText('Código de restablecimiento')).toBeTruthy());

    fireEvent.changeText(screen.getByLabelText('Código de restablecimiento'), '87654321');
    fireEvent.press(screen.getByRole('button', { name: 'Reenviar código' }));

    await waitFor(() => expect(mockSignIn).toHaveBeenCalledTimes(2));
    expect(mockSignIn).toHaveBeenLastCalledWith('password', {
      email: 'ada@example.test',
      flow: 'reset',
    });
    expect(screen.getByLabelText('Código de restablecimiento').props.value).toBe('');
    expect(screen.getAllByText(/correo más reciente/i)).not.toHaveLength(0);
  });
});
