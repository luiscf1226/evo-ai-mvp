import { render } from '@testing-library/react-native';

import { ConvexHealthCard } from './convex-health-card';

const mockUseQuery = jest.fn();

jest.mock('convex/react', () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

jest.mock('@/components/providers', () => ({ isConvexConfigured: false }));

it('explains how to configure Convex without issuing a query', () => {
  const screen = render(<ConvexHealthCard />);
  expect(screen.getByText('Configuración pendiente')).toBeTruthy();
  expect(screen.getByText(/Ejecuta npm run convex:dev/)).toBeTruthy();
  expect(mockUseQuery).not.toHaveBeenCalled();
});
