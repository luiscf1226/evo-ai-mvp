import { fireEvent, render, waitFor } from '@testing-library/react-native';

import ProfileTabScreen from '../../../app/(tabs)/profile';
import { isBillingEnabled } from '@/lib/billing';

const mockUseQuery = jest.fn();
const mockUpdateProfile = jest.fn();
const mockSetDevPlan = jest.fn();
const mockPush = jest.fn();

const profile = {
  email: 'ada@example.test',
  name: 'Ada',
  language: 'es',
  country: 'Honduras',
  timezone: 'America/Tegucigalpa',
  availableDays: ['monday'] as const,
  morningReminderTime: '08:00',
  nightReminderTime: '21:00',
  intensityLevel: 'balanced' as const,
  plan: 'free' as const,
};

const entitlements = {
  plan: 'free',
  limits: {
    activeGoals: { allowance: 2 },
    aiActions: { allowance: 20 },
    coinEarnings: { allowance: 150 },
  },
};

const usage = {
  credits: { remaining: 12 },
  coins: { remaining: 100 },
};

let mockProfile: typeof profile | null | undefined;
let mockProfileReturned = false;
let mockMutationCall = 0;

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('convex/react', () => ({
  useMutation: () => [mockUpdateProfile, mockSetDevPlan][mockMutationCall++ % 2],
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

jest.mock('@/components/auth', () => {
  // Jest factories are hoisted, so the native component must be loaded inside the factory.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return { SignOutButton: () => <Text>Cerrar sesión</Text> };
});

describe('ProfileTabScreen', () => {
  beforeEach(() => {
    mockProfile = profile;
    mockProfileReturned = false;
    mockMutationCall = 0;
    mockPush.mockReset();
    mockUpdateProfile
      .mockReset()
      .mockResolvedValue({ updatedAt: Date.parse('2026-08-01T12:00:00Z') });
    mockSetDevPlan.mockReset().mockResolvedValue({ plan: 'pro' });
    mockUseQuery.mockReset().mockImplementation((...args: unknown[]) => {
      if (args.length > 1) return usage;
      if (!mockProfileReturned) {
        mockProfileReturned = true;
        return mockProfile;
      }
      return entitlements;
    });
  });

  it('shows loading and missing-profile states', () => {
    mockProfile = undefined;
    let screen = render(<ProfileTabScreen />);
    expect(screen.getByText('Cargando tus preferencias…')).toBeTruthy();
    screen.unmount();

    mockProfile = null;
    mockProfileReturned = false;
    screen = render(<ProfileTabScreen />);
    expect(screen.getByText('Tu perfil aún no está listo')).toBeTruthy();
  });

  it('renders account, entitlement, and usage information', () => {
    const screen = render(<ProfileTabScreen />);
    expect(screen.getByText('ada@example.test')).toBeTruthy();
    expect(screen.getByText('PLAN FREE')).toBeTruthy();
    expect(screen.getByText('Tu ritmo incluido')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('100')).toBeTruthy();
    expect(screen.getByText('Cerrar sesión')).toBeTruthy();
    expect(screen.queryByText('Idioma')).toBeNull();
    expect(screen.queryByRole('radio', { name: 'English' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Español' })).toBeNull();
  });

  it('hides plan names when the build cannot sell plans', () => {
    jest.mocked(isBillingEnabled).mockReturnValue(false);
    const screen = render(<ProfileTabScreen />);
    expect(screen.getByText('Tu ritmo incluido')).toBeTruthy();
    expect(screen.queryByText('PLAN FREE')).toBeNull();
    expect(screen.queryByText(/de tu plan/)).toBeNull();
    expect(screen.queryByText('Ver planes')).toBeNull();
  });

  it('validates each required preference before saving', () => {
    const screen = render(<ProfileTabScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Lo básico' }));
    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Tu ritmo' }));
    const save = screen.getByRole('button', { name: 'Guardar preferencias' });

    fireEvent.changeText(screen.getByLabelText('Nombre'), 'x');
    fireEvent.press(save);
    expect(screen.getByText('Escribe un nombre de 2 a 80 caracteres.')).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('Nombre'), 'Ada');
    fireEvent.changeText(screen.getByLabelText('País'), '');
    fireEvent.press(save);
    expect(screen.getByText('Escribe tu país.')).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('País'), 'Honduras');
    fireEvent.changeText(screen.getByLabelText('Zona horaria'), 'x');
    fireEvent.press(save);
    expect(screen.getByText('Escribe una zona horaria válida.')).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('Zona horaria'), 'UTC');
    fireEvent.press(screen.getByLabelText('monday'));
    fireEvent.press(save);
    expect(screen.getByText('Selecciona al menos un día activo.')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('monday'));
    fireEvent.changeText(screen.getByLabelText('Horario de mañana'), '8am');
    fireEvent.press(save);
    expect(screen.getByText('Usa el formato HH:MM para los horarios.')).toBeTruthy();
    expect(mockUpdateProfile).not.toHaveBeenCalled();
  });

  it('normalizes values and persists the default language, days, and intensity', async () => {
    const screen = render(<ProfileTabScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Lo básico' }));
    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Tu ritmo' }));
    fireEvent.changeText(screen.getByLabelText('Nombre'), '  Ada Lovelace  ');
    fireEvent.changeText(screen.getByLabelText('País'), '  Honduras  ');
    fireEvent.changeText(screen.getByLabelText('Zona horaria'), '  America/Tegucigalpa  ');
    fireEvent.press(screen.getByLabelText('wednesday'));
    fireEvent.press(screen.getByRole('radio', { name: /Intenso/ }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar preferencias' }));

    await waitFor(() =>
      expect(mockUpdateProfile).toHaveBeenCalledWith({
        name: 'Ada Lovelace',
        language: 'es',
        country: 'Honduras',
        timezone: 'America/Tegucigalpa',
        availableDays: ['monday', 'wednesday'],
        morningReminderTime: '08:00',
        nightReminderTime: '21:00',
        intensityLevel: 'intense',
      }),
    );
    await waitFor(() => expect(screen.getByText(/Guardado a las/)).toBeTruthy());
  });

  it('keeps form state and shows a friendly persistence error', async () => {
    mockUpdateProfile.mockRejectedValueOnce(new Error('offline'));
    const screen = render(<ProfileTabScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Lo básico' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar preferencias' }));
    await waitFor(() => expect(screen.getByText(/No pudimos guardar los cambios/)).toBeTruthy());
    expect(screen.getByDisplayValue('Ada')).toBeTruthy();
  });

  it('navigates to the paywall from the persistent "Ver planes" CTA', () => {
    const screen = render(<ProfileTabScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Ver planes' }));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/paywall');
  });

  it('navigates to privacy settings from the "Privacidad y datos" CTA', () => {
    const screen = render(<ProfileTabScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Privacidad y datos' }));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/privacy-settings');
  });

  it('navigates to notification settings from the "Recordatorios" CTA', () => {
    const screen = render(<ProfileTabScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Recordatorios' }));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/notification-settings');
  });

  it('navigates to help and feedback from the profile CTA', () => {
    const screen = render(<ProfileTabScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Ayuda y comentarios' }));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/help-feedback');
  });

  it('switches the dev plan from the dev tools section', async () => {
    const screen = render(<ProfileTabScreen />);
    expect(screen.getByText('Dev tools')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Pro' }));

    await waitFor(() => expect(mockSetDevPlan).toHaveBeenCalledWith({ plan: 'pro' }));
    expect(mockUpdateProfile).not.toHaveBeenCalled();
  });

  it('shows a friendly error when the dev plan switch fails', async () => {
    mockSetDevPlan.mockRejectedValueOnce(new Error('boom'));
    const screen = render(<ProfileTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Max' }));

    await waitFor(() =>
      expect(screen.getByText('No se pudo cambiar el plan de prueba.')).toBeTruthy(),
    );
  });
});
