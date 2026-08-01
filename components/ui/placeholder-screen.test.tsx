import { render } from '@testing-library/react-native';

import { PlaceholderScreen } from './placeholder-screen';

jest.mock('expo-router', () => {
  // Jest factories are hoisted, so the native component must be loaded inside the factory.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    Link: ({ children, href }: { children: string; href: string }) => (
      <Text accessibilityLabel={`link:${href}`}>{children}</Text>
    ),
  };
});

describe('PlaceholderScreen', () => {
  it('renders issue ownership and navigation links', () => {
    const screen = render(
      <PlaceholderScreen
        builtBy="Issue 24"
        description="Tus avances aparecerán aquí."
        group="(tabs)"
        links={[{ label: 'Volver', href: '/(tabs)' }]}
        title="Progreso"
      />,
    );

    expect(screen.getByText('(tabs)')).toBeTruthy();
    expect(screen.getByText('Progreso')).toBeTruthy();
    expect(screen.getByText('Tus avances aparecerán aquí.')).toBeTruthy();
    expect(screen.getByText('Se construye en Issue 24')).toBeTruthy();
    expect(screen.getByLabelText('link:/(tabs)')).toHaveTextContent('Volver');
  });

  it('omits the navigation area when no links are supplied', () => {
    const screen = render(
      <PlaceholderScreen
        builtBy="Issue 28"
        description="Próximamente"
        group="(tabs)"
        title="Amigos"
      />,
    );
    expect(screen.queryByLabelText(/^link:/)).toBeNull();
  });
});
