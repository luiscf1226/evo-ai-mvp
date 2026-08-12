import { render } from '@testing-library/react-native';
import { Text } from 'react-native';

import { NotificationProvider } from './notification-provider';

jest.mock('./convex-client-provider', () => ({ isConvexConfigured: false }));

describe('NotificationProvider without Convex configuration', () => {
  it('keeps static and local screens renderable', () => {
    const screen = render(
      <NotificationProvider>
        <Text>Contenido local</Text>
      </NotificationProvider>,
    );

    expect(screen.getByText('Contenido local')).toBeTruthy();
  });
});
