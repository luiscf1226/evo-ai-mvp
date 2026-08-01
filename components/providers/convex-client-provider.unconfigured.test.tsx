import { render } from '@testing-library/react-native';
import { ConvexAuthProvider } from '@convex-dev/auth/react';
import { Text } from 'react-native';

import { ConvexClientProvider, convexClient, isConvexConfigured } from './convex-client-provider';

jest.mock('@/lib/env', () => ({ env: { convexUrl: '' } }));
jest.mock('convex/react', () => ({ ConvexReactClient: jest.fn() }));
jest.mock('@convex-dev/auth/react', () => ({ ConvexAuthProvider: jest.fn() }));

it('returns children directly when no Convex URL is configured', () => {
  const screen = render(
    <ConvexClientProvider>
      <Text>Offline application</Text>
    </ConvexClientProvider>,
  );

  expect(convexClient).toBeNull();
  expect(isConvexConfigured).toBe(false);
  expect(screen.getByText('Offline application')).toBeTruthy();
  expect(ConvexAuthProvider).not.toHaveBeenCalled();
});
