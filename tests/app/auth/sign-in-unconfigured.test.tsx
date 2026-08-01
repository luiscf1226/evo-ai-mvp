import { render } from '@testing-library/react-native';

import SignInScreen from '../../../app/(auth)/sign-in';

jest.mock('@/components/providers', () => ({ isConvexConfigured: false }));
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: jest.fn() }) }));
jest.mock('@convex-dev/auth/react', () => ({ useAuthActions: jest.fn() }));

it('shows backend setup guidance when Convex is not configured', () => {
  const screen = render(<SignInScreen />);
  expect(screen.getByText('Backend local pendiente')).toBeTruthy();
  expect(screen.getByText(/Ejecuta `npm run convex:dev`/)).toBeTruthy();
});
