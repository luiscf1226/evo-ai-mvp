import { render } from '@testing-library/react-native';

import { ConvexHealthCard } from './convex-health-card';

const mockUseQuery = jest.fn();

jest.mock('convex/react', () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

jest.mock('@/components/providers', () => ({ isConvexConfigured: true }));

describe('ConvexHealthCard with a configured backend', () => {
  beforeEach(() => mockUseQuery.mockReset());

  it('shows connection progress before the health query resolves', () => {
    mockUseQuery.mockReturnValue(undefined);
    const screen = render(<ConvexHealthCard />);
    expect(screen.getByText('Conectando con Convex')).toBeTruthy();
    expect(screen.getByText('Query en curso')).toBeTruthy();
  });

  it('shows the live service and API version', () => {
    mockUseQuery.mockReturnValue({ service: 'evo-ai-backend', status: 'ok', version: 3 });
    const screen = render(<ConvexHealthCard />);
    expect(screen.getByText('Backend online')).toBeTruthy();
    expect(screen.getByText('evo-ai-backend · schema activo · API v3')).toBeTruthy();
    expect(
      screen.getByLabelText('Backend online. evo-ai-backend · schema activo · API v3'),
    ).toBeTruthy();
  });
});
