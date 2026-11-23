import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import * as AppleAuthentication from 'expo-apple-authentication';

import SignInScreen from '../../../app/(auth)/sign-in';
import WelcomeScreen from '../../../app/(auth)/welcome';
import { isBillingEnabled } from '@/lib/billing';
import { startOAuthSignIn } from '../../../lib/auth/oauth';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockSignIn = jest.fn();

jest.mock('@/components/providers', () => ({ isConvexConfigured: true }));
jest.mock('@/lib/env', () => ({ env: { appleAuthEnabled: true } }));

jest.mock('expo-apple-authentication', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');
  return {
    AppleAuthenticationButton: ({
      accessibilityLabel,
      onPress,
      pointerEvents,
    }: {
      accessibilityLabel?: string;
      onPress: () => void;
      pointerEvents?: string;
    }) =>
      React.createElement(
        Pressable,
        { accessibilityLabel, accessibilityRole: 'button', onPress, pointerEvents },
        React.createElement(Text, null, accessibilityLabel),
      ),
    AppleAuthenticationButtonStyle: { BLACK: 0 },
    AppleAuthenticationButtonType: { CONTINUE: 1 },
    isAvailableAsync: jest.fn(() => new Promise<boolean>(() => undefined)),
  };
});

jest.mock('../../../lib/auth/oauth', () => ({
  startOAuthSignIn: jest.fn(),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

jest.mock('@convex-dev/auth/react', () => ({
  useAuthActions: () => ({ signIn: mockSignIn }),
}));

describe('authentication screens', () => {
  async function renderAppleSignIn() {
    let resolveAvailability: ((available: boolean) => void) | undefined;
    jest.mocked(AppleAuthentication.isAvailableAsync).mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        resolveAvailability = resolve;
      }),
    );
    const screen = render(<SignInScreen />);
    await act(async () => resolveAvailability?.(true));
    return screen;
  }

  beforeEach(() => {
    mockPush.mockReset();
    mockReplace.mockReset();
    mockSignIn.mockReset().mockResolvedValue({ signingIn: true });
    jest.mocked(startOAuthSignIn).mockReset().mockResolvedValue('signedIn');
    jest
      .mocked(AppleAuthentication.isAvailableAsync)
      .mockImplementation(() => new Promise<boolean>(() => undefined));
  });

  it('presents the app as free when the build cannot sell plans', () => {
    jest.mocked(isBillingEnabled).mockReturnValue(false);
    const screen = render(<WelcomeScreen />);
    expect(screen.getByText('Gratis · Sin compras dentro de la app')).toBeTruthy();
    expect(screen.queryByText(/Free/)).toBeNull();
  });

  it('navigates from the welcome hero to sign in', () => {
    const screen = render(<WelcomeScreen />);
    expect(screen.getByText('Convierte tus metas en una aventura')).toBeTruthy();
    expect(screen.getByLabelText('Orbit, tu compañero de crecimiento')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Comenzar mi evolución' }));
    expect(mockPush).toHaveBeenCalledWith('/(auth)/sign-in');
  });

  it('navigates back and opens the password recovery screen', () => {
    const screen = render(<SignInScreen />);
    fireEvent.press(screen.getByText('← Volver'));
    expect(mockReplace).toHaveBeenCalledWith('/(auth)/welcome');

    fireEvent.press(screen.getByText('¿Olvidaste tu contraseña?'));
    expect(mockPush).toHaveBeenCalledWith('/(auth)/forgot-password');
  });

  it('links Privacy Policy and Terms of Use from the auth form', () => {
    const screen = render(<SignInScreen />);
    expect(
      screen.getByText(/Al continuar aceptas la Política de privacidad y los Términos de uso/),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Política de privacidad' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Términos de uso' })).toBeTruthy();
  });

  it('offers retryable Apple sign-in and blocks duplicate taps', async () => {
    let completeApple: ((value: 'signedIn') => void) | undefined;
    jest.mocked(startOAuthSignIn).mockReturnValueOnce(
      new Promise<'signedIn'>((resolve) => {
        completeApple = resolve;
      }),
    );
    const screen = await renderAppleSignIn();
    const appleButton = await screen.findByRole('button', { name: 'Continuar con Apple' });

    fireEvent.press(appleButton);
    fireEvent.press(appleButton);
    expect(startOAuthSignIn).toHaveBeenCalledTimes(1);
    expect(startOAuthSignIn).toHaveBeenCalledWith('apple', mockSignIn);
    await act(async () => completeApple?.('signedIn'));
  });

  it('recovers cleanly from Apple cancellation and provider failure', async () => {
    jest.mocked(startOAuthSignIn).mockResolvedValueOnce('cancelled');
    const cancelled = await renderAppleSignIn();
    fireEvent.press(await cancelled.findByRole('button', { name: 'Continuar con Apple' }));
    await cancelled.findByText(/Cancelaste el acceso con Apple/);
    cancelled.unmount();

    jest.mocked(startOAuthSignIn).mockRejectedValueOnce(new Error('private provider details'));
    const failed = await renderAppleSignIn();
    fireEvent.press(await failed.findByRole('button', { name: 'Continuar con Apple' }));
    await failed.findByText('No pudimos completar el acceso con Apple. Inténtalo de nuevo.');
  });

  it('validates sign-in email and password before calling the backend', () => {
    const screen = render(<SignInScreen />);
    fireEvent.changeText(screen.getByLabelText('Correo'), 'not-an-email');
    fireEvent.changeText(screen.getByLabelText('Contraseña'), 'short');
    fireEvent.press(screen.getByRole('button', { name: 'Entrar a mi espacio' }));
    expect(screen.getByText('Ingresa un correo electrónico válido.')).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByLabelText('Correo'), 'ada@example.test');
    fireEvent.press(screen.getByRole('button', { name: 'Entrar a mi espacio' }));
    expect(screen.getByText('La contraseña debe tener entre 10 y 128 caracteres.')).toBeTruthy();
  });

  it('toggles password visibility and submits normalized sign-in credentials', async () => {
    const screen = render(<SignInScreen />);
    const password = screen.getByLabelText('Contraseña');
    expect(password.props.secureTextEntry).toBe(true);
    fireEvent.press(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(false);

    fireEvent.changeText(screen.getByLabelText('Correo'), '  ADA@Example.Test ');
    fireEvent.changeText(screen.getByLabelText('Contraseña'), 'long-password');
    fireEvent.press(screen.getByRole('button', { name: 'Entrar a mi espacio' }));
    await waitFor(() =>
      expect(mockSignIn).toHaveBeenCalledWith('password', {
        email: 'ada@example.test',
        password: 'long-password',
        flow: 'signIn',
      }),
    );
  });

  it('validates and submits account creation fields', async () => {
    mockSignIn.mockResolvedValueOnce({ signingIn: false });
    const screen = render(<SignInScreen />);
    fireEvent.press(screen.getByRole('tab', { name: 'Crear cuenta' }));
    expect(screen.getByLabelText('Tu nombre')).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('Tu nombre'), 'x');
    fireEvent.press(screen.getByRole('button', { name: 'Crear mi cuenta gratis' }));
    expect(screen.getByText('Escribe un nombre de 2 a 80 caracteres.')).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('Tu nombre'), '  Ada  ');
    fireEvent.changeText(screen.getByLabelText('Correo'), 'ADA@example.test');
    fireEvent.changeText(screen.getByLabelText('Contraseña'), 'onlyletters');
    fireEvent.press(screen.getByRole('button', { name: 'Crear mi cuenta gratis' }));
    expect(screen.getByText('Combina letras y al menos un número en tu contraseña.')).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('Contraseña'), 'letters1234');
    fireEvent.press(screen.getByRole('button', { name: 'Crear mi cuenta gratis' }));
    await waitFor(() =>
      expect(mockSignIn).toHaveBeenCalledWith('password', {
        email: 'ada@example.test',
        password: 'letters1234',
        flow: 'signUp',
        name: 'Ada',
      }),
    );
    await waitFor(() => expect(screen.getByText('Revisa tu correo')).toBeTruthy());
    expect(screen.getByText(/ada@example.test/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reenviar código' })).toBeTruthy();
  });

  it('resends the verification code from the OTP step', async () => {
    mockSignIn
      .mockResolvedValueOnce({ signingIn: false })
      .mockResolvedValueOnce({ signingIn: false });
    const screen = render(<SignInScreen />);
    fireEvent.press(screen.getByRole('tab', { name: 'Crear cuenta' }));
    fireEvent.changeText(screen.getByLabelText('Tu nombre'), 'Ada');
    fireEvent.changeText(screen.getByLabelText('Correo'), 'ada@example.test');
    fireEvent.changeText(screen.getByLabelText('Contraseña'), 'letters1234');
    fireEvent.press(screen.getByRole('button', { name: 'Crear mi cuenta gratis' }));
    await waitFor(() => expect(screen.getByText('Revisa tu correo')).toBeTruthy());

    fireEvent.press(screen.getByRole('button', { name: 'Reenviar código' }));
    await waitFor(() =>
      expect(mockSignIn).toHaveBeenLastCalledWith('password', {
        email: 'ada@example.test',
        password: 'letters1234',
        flow: 'signIn',
      }),
    );
    expect(screen.getByText(/enviamos un código nuevo/i)).toBeTruthy();
  });

  it('keeps an uncertain sign-up email failure in a retryable OTP flow', async () => {
    mockSignIn
      .mockRejectedValueOnce(new Error('Could not send authentication email.'))
      .mockResolvedValueOnce({ signingIn: false });
    const screen = render(<SignInScreen />);
    fireEvent.press(screen.getByRole('tab', { name: 'Crear cuenta' }));
    fireEvent.changeText(screen.getByLabelText('Tu nombre'), 'Ada');
    fireEvent.changeText(screen.getByLabelText('Correo'), 'ada@example.test');
    fireEvent.changeText(screen.getByLabelText('Contraseña'), 'letters1234');
    fireEvent.press(screen.getByRole('button', { name: 'Crear mi cuenta gratis' }));

    await waitFor(() => expect(screen.getByText('Revisa tu correo')).toBeTruthy());
    expect(screen.getByText(/cuantas veces necesites/i)).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Reenviar código' }));
    await waitFor(() =>
      expect(mockSignIn).toHaveBeenLastCalledWith('password', {
        email: 'ada@example.test',
        password: 'letters1234',
        flow: 'signIn',
      }),
    );
  });

  it.each([
    ['Invalid credentials', 'El correo o la contraseña no coinciden.'],
    ['account already exists', 'Ya existe una cuenta con ese correo. Prueba iniciar sesión.'],
    [
      'unexpected',
      'No pudimos completar la solicitud. Revisa tu conexión y tus datos e inténtalo de nuevo.',
    ],
    [
      'Network request failed',
      'Sin conexión o el servidor no responde. Revisa Wi‑Fi/datos e inténtalo de nuevo.',
    ],
  ])('maps backend error %s to a friendly message', async (backendError, friendlyMessage) => {
    mockSignIn.mockRejectedValueOnce(new Error(backendError));
    const screen = render(<SignInScreen />);
    fireEvent.changeText(screen.getByLabelText('Correo'), 'ada@example.test');
    fireEvent.changeText(screen.getByLabelText('Contraseña'), 'long-password');
    fireEvent.press(screen.getByRole('button', { name: 'Entrar a mi espacio' }));

    await waitFor(() => expect(screen.getByText(friendlyMessage)).toBeTruthy());
  });
});
