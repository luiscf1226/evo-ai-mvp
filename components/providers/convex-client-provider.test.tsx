import { render } from '@testing-library/react-native';
import { ConvexAuthProvider } from '@convex-dev/auth/react';
import { Text } from 'react-native';

import { ConvexClientProvider, convexClient, isConvexConfigured } from './convex-client-provider';

jest.mock('@/lib/env', () => ({
  env: { convexUrl: 'https://example.convex.cloud' },
}));

jest.mock('convex/react', () => ({
  ConvexReactClient: jest.fn(),
}));

jest.mock('@convex-dev/auth/react', () => ({
  ConvexAuthProvider: jest.fn(({ children }) => children),
}));

describe('ConvexClientProvider', () => {
  it('creates a client when a deployment URL is configured', () => {
    expect(isConvexConfigured).toBe(true);
    expect(convexClient).not.toBeNull();
  });

  it('wraps children in the authentication provider', () => {
    const screen = render(
      <ConvexClientProvider>
        <Text>Application</Text>
      </ConvexClientProvider>,
    );

    expect(screen.getByText('Application')).toBeTruthy();
    expect(ConvexAuthProvider).toHaveBeenCalledWith(
      expect.objectContaining({ client: convexClient, shouldHandleCode: false }),
      undefined,
    );
  });
});
