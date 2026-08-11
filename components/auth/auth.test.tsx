import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { AuthLoadingScreen } from './auth-loading-screen';
import { AuthRouteGate } from './auth-route-gate';
import { SignOutButton } from './sign-out-button';

const mockUseConvexAuth = jest.fn();
const mockUseMutation = jest.fn();
const mockUseQuery = jest.fn();
const mockSignOut = jest.fn();

jest.mock('convex/react', () => ({
  useConvexAuth: (...args: unknown[]) => mockUseConvexAuth(...args),
  useMutation: (...args: unknown[]) => mockUseMutation(...args),
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

jest.mock('@convex-dev/auth/react', () => ({
  useAuthActions: () => ({ signOut: mockSignOut }),
}));

jest.mock('@/components/providers', () => ({ isConvexConfigured: true }));

jest.mock('expo-router', () => {
  // Jest factories are hoisted, so the native component must be loaded inside the factory.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text: NativeText } = require('react-native');
  return {
    Redirect: ({ href }: { href: string }) => <NativeText>{`redirect:${href}`}</NativeText>,
  };
});

describe('authentication components', () => {
  beforeEach(() => {
    mockUseConvexAuth.mockReset().mockReturnValue({ isAuthenticated: false, isLoading: false });
    mockUseQuery.mockReset().mockReturnValue(undefined);
    mockUseMutation.mockReset().mockReturnValue(jest.fn().mockResolvedValue(undefined));
    mockSignOut.mockReset().mockResolvedValue(undefined);
  });

  it('renders the reusable loading state with a custom message', () => {
    const screen = render(<AuthLoadingScreen message="Cargando perfil…" />);
    expect(screen.getByText('Cargando perfil…')).toBeTruthy();
  });

  it('shows a session check while Convex authentication is loading', () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: false, isLoading: true });
    const screen = render(
      <AuthRouteGate mode="tabs">
        <Text>Contenido privado</Text>
      </AuthRouteGate>,
    );
    expect(screen.getByText('Comprobando tu sesión…')).toBeTruthy();
  });

  it('allows signed-out users into auth routes and redirects protected routes', () => {
    const auth = render(
      <AuthRouteGate mode="auth">
        <Text>Iniciar sesión</Text>
      </AuthRouteGate>,
    );
    expect(auth.getByText('Iniciar sesión')).toBeTruthy();
    auth.unmount();

    const tabs = render(
      <AuthRouteGate mode="tabs">
        <Text>Inicio</Text>
      </AuthRouteGate>,
    );
    expect(tabs.getByText('redirect:/(auth)/sign-in')).toBeTruthy();
  });

  it.each([
    ['auth', false, 'redirect:/(onboarding)/setup'],
    ['auth', true, 'redirect:/(tabs)'],
    ['onboarding', true, 'redirect:/(tabs)'],
    ['tabs', false, 'redirect:/(onboarding)/setup'],
  ] as const)('routes authenticated %s mode with onboarding=%s', (mode, completed, target) => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    mockUseQuery.mockReturnValue({ bootstrapComplete: true, onboardingCompleted: completed });
    const screen = render(
      <AuthRouteGate mode={mode}>
        <Text>Protected child</Text>
      </AuthRouteGate>,
    );
    expect(screen.getByText(target)).toBeTruthy();
  });

  it('renders children when the authenticated session is valid for the gate', () => {
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    mockUseQuery.mockReturnValue({ bootstrapComplete: true, onboardingCompleted: false });
    const screen = render(
      <AuthRouteGate mode="onboarding">
        <Text>Configurar Evo</Text>
      </AuthRouteGate>,
    );
    expect(screen.getByText('Configurar Evo')).toBeTruthy();
  });

  it('bootstraps missing user state once using the device timezone', async () => {
    const ensureUser = jest.fn().mockResolvedValue(undefined);
    mockUseMutation.mockReturnValue(ensureUser);
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    mockUseQuery.mockReturnValue(null);
    const screen = render(
      <AuthRouteGate mode="tabs">
        <Text>Inicio</Text>
      </AuthRouteGate>,
    );

    expect(screen.getByText('Preparando tu espacio…')).toBeTruthy();
    expect(screen.getByText('Esto solo debería tomar unos segundos.')).toBeTruthy();
    await waitFor(() => expect(ensureUser).toHaveBeenCalledTimes(1));
    expect(ensureUser).toHaveBeenCalledWith({ timezone: expect.any(String) });
  });

  it('offers a retry after bootstrap fails', async () => {
    const ensureUser = jest
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(undefined);
    mockUseMutation.mockReturnValue(ensureUser);
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
    mockUseQuery.mockReturnValue(null);
    const screen = render(
      <AuthRouteGate mode="tabs">
        <Text>Inicio</Text>
      </AuthRouteGate>,
    );

    await waitFor(() => expect(screen.getByText('No pudimos preparar tu perfil')).toBeTruthy());
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(ensureUser).toHaveBeenCalledTimes(2));
  });

  it('surfaces a connection error when the auth check never finishes', async () => {
    jest.useFakeTimers();
    mockUseConvexAuth.mockReturnValue({ isAuthenticated: false, isLoading: true });
    const screen = render(
      <AuthRouteGate mode="auth">
        <Text>Pantalla de bienvenida</Text>
      </AuthRouteGate>,
    );

    expect(screen.getByText('Comprobando tu sesión…')).toBeTruthy();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(12_000);
    });
    expect(screen.getByText('Sin conexión')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Continuar de todos modos' }));
    expect(screen.getByText('Pantalla de bienvenida')).toBeTruthy();
    jest.useRealTimers();
  });

  it('keeps the sign-out button busy until the request settles', async () => {
    let resolveSignOut: (() => void) | undefined;
    mockSignOut.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveSignOut = resolve;
      }),
    );
    const screen = render(<SignOutButton />);
    const button = screen.getByRole('button', { name: 'Cerrar sesión' });

    fireEvent.press(button);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Cerrar sesión' }).props.accessibilityState).toEqual({
      busy: true,
      disabled: true,
    });

    // Resolve inside `act` so React flushes the continuation before we assert.
    await act(async () => {
      resolveSignOut?.();
    });
    expect(screen.getByRole('button', { name: 'Cerrar sesión' }).props.accessibilityState).toEqual({
      busy: false,
      disabled: false,
    });
  });
});
