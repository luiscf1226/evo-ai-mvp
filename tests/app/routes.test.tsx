import { render } from '@testing-library/react-native';

import NotFoundScreen from '../../app/+not-found';
import RootLayout from '../../app/_layout';
import AuthLayout from '../../app/(auth)/_layout';
import OnboardingLayout from '../../app/(onboarding)/_layout';
import TabsLayout from '../../app/(tabs)/_layout';
import IndexScreen from '../../app/index';

jest.mock('expo-router', () => {
  // Jest factories are hoisted, so native primitives must be loaded inside the factory.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text, View } = require('react-native');
  const Stack = ({ children }: { children?: React.ReactNode }) => (
    <View>
      <Text>stack</Text>
      {children}
    </View>
  );
  Stack.Screen = function MockStackScreen({ name }: { name: string }) {
    return <Text>{`stack-screen:${name}`}</Text>;
  };
  const Tabs = ({ children }: { children?: React.ReactNode }) => <View>{children}</View>;
  Tabs.Screen = function MockTabsScreen({
    name,
    options,
  }: {
    name: string;
    options: Record<string, unknown>;
  }) {
    const icon = options.tabBarIcon as Function | undefined;
    return (
      <View>
        <Text>{`tab:${name}:${String(options.title)}`}</Text>
        {icon ? icon({ color: '#000000', focused: false }) : null}
      </View>
    );
  };
  return {
    Link: ({ children, href }: { children: string; href: string }) => (
      <Text accessibilityLabel={`link:${href}`}>{children}</Text>
    ),
    Redirect: ({ href }: { href: string }) => <Text>{`redirect:${href}`}</Text>,
    Stack,
    Tabs,
  };
});

jest.mock('@/components/auth', () => ({
  AuthRouteGate: ({ children, mode }: { children: React.ReactNode; mode: string }) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Text, View } = require('react-native');
    return (
      <View>
        <Text>{`gate:${mode}`}</Text>
        {children}
      </View>
    );
  },
}));

jest.mock('@/components/onboarding', () => ({
  OnboardingProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('@/components/providers', () => ({
  ConvexClientProvider: ({ children }: { children: React.ReactNode }) => children,
  NotificationProvider: ({ children }: { children: React.ReactNode }) => children,
  ToastProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('react-native-safe-area-context', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => <View>{children}</View>,
    SafeAreaView: ({ children, ...props }: { children: React.ReactNode }) => (
      <View {...props}>{children}</View>
    ),
  };
});

jest.mock('react-native-gesture-handler', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');
  return {
    GestureHandlerRootView: ({ children, ...props }: { children: React.ReactNode }) => (
      <View {...props}>{children}</View>
    ),
  };
});

jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));

describe('route modules', () => {
  it('redirects the root route to welcome', () => {
    const screen = render(<IndexScreen />);
    expect(screen.getByText('redirect:/(auth)/welcome')).toBeTruthy();
  });

  it.each([[NotFoundScreen, 'Ruta no encontrada']] as const)(
    'renders static route content',
    (Screen, title) => {
      const screen = render(<Screen />);
      expect(screen.getByText(title)).toBeTruthy();
      expect(screen.getByLabelText('link:/')).toBeTruthy();
    },
  );

  it('declares the root stack routes', () => {
    const screen = render(<RootLayout />);
    expect(screen.getByText('stack-screen:index')).toBeTruthy();
    expect(screen.getByText('stack-screen:(auth)')).toBeTruthy();
    expect(screen.getByText('stack-screen:(onboarding)')).toBeTruthy();
    expect(screen.getByText('stack-screen:(tabs)')).toBeTruthy();
  });

  it('wraps auth and onboarding stacks in their route gates', () => {
    let screen = render(<AuthLayout />);
    expect(screen.getByText('gate:auth')).toBeTruthy();
    expect(screen.getByText('stack')).toBeTruthy();
    screen.unmount();

    screen = render(<OnboardingLayout />);
    expect(screen.getByText('gate:onboarding')).toBeTruthy();
    expect(screen.getByText('stack')).toBeTruthy();
  });

  it('declares all five main tabs and their icons', () => {
    const screen = render(<TabsLayout />);
    expect(screen.getByText('gate:tabs')).toBeTruthy();
    expect(screen.getByText('tab:index:Home')).toBeTruthy();
    expect(screen.getByText('tab:progress:Progreso')).toBeTruthy();
    expect(screen.getByText('tab:calendar:Calendario')).toBeTruthy();
    expect(screen.getByText('tab:friends:Amigos')).toBeTruthy();
    expect(screen.getByText('tab:profile:Perfil')).toBeTruthy();
    expect(screen.getByText('tab:notification-settings:Recordatorios')).toBeTruthy();
    expect(screen.getByText('tab:privacy-settings:Privacidad')).toBeTruthy();
    expect(screen.getByLabelText('Home')).toBeTruthy();
    expect(screen.getByLabelText('Progreso')).toBeTruthy();
    expect(screen.getByLabelText('Calendario')).toBeTruthy();
    expect(screen.getByLabelText('Amigos')).toBeTruthy();
    expect(screen.getByLabelText('Perfil')).toBeTruthy();
  });
});
