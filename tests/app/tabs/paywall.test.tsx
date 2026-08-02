import { fireEvent, render } from '@testing-library/react-native';

import PaywallScreen from '../../../app/(tabs)/paywall';

const mockBack = jest.fn();
const mockUseQuery = jest.fn();

let mockSearchParams: { reason?: string } = {};
let mockQueryCall = 0;

function quota(allowance: number, period: 'concurrent' | 'day' | 'week' | 'month' | 'goal') {
  return { allowance, period, advanced: false };
}

const planLimits = {
  activeGoals: quota(2, 'concurrent'),
  aiActions: quota(20, 'month'),
  petMessages: quota(5, 'week'),
  morningCheckIns: quota(3, 'week'),
  nightReflections: quota(3, 'week'),
  planRegenerations: quota(1, 'goal'),
  coinEarnings: quota(150, 'week'),
};

const catalog = {
  free: planLimits,
  pro: {
    ...planLimits,
    aiActions: quota(120, 'month'),
    planRegenerations: quota(10, 'month'),
    coinEarnings: quota(500, 'week'),
  },
  max: {
    ...planLimits,
    aiActions: quota(400, 'month'),
    planRegenerations: quota(30, 'month'),
    coinEarnings: quota(1200, 'week'),
  },
};

const entitlements = { plan: 'pro' as const, limits: catalog.pro };

const home = {
  usage: { aiRemaining: 5, period: 'month' as const, resetsAt: Date.parse('2026-09-01T00:00:00Z') },
};

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
  useLocalSearchParams: () => mockSearchParams,
}));

jest.mock('convex/react', () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

describe('PaywallScreen', () => {
  beforeEach(() => {
    mockSearchParams = {};
    mockQueryCall = 0;
    mockBack.mockReset();
    mockUseQuery.mockReset().mockImplementation(() => {
      const values = [catalog, entitlements, home];
      return values[mockQueryCall++ % values.length];
    });
  });

  it('shows a loading state while the catalog loads', () => {
    mockUseQuery.mockReset().mockReturnValue(undefined);
    const screen = render(<PaywallScreen />);
    expect(screen.getByText('Cargando los planes…')).toBeTruthy();
  });

  it('renders all three plans with quotas sourced from the catalog and highlights the current plan', () => {
    const screen = render(<PaywallScreen />);

    expect(screen.getByText('Free')).toBeTruthy();
    expect(screen.getByText('Pro')).toBeTruthy();
    expect(screen.getByText('Max')).toBeTruthy();
    expect(screen.getByText('$7.99/mes')).toBeTruthy();
    expect(screen.getByText('$14.99/mes')).toBeTruthy();
    expect(screen.getByText('TU PLAN')).toBeTruthy();
    expect(screen.getByText('20/mes')).toBeTruthy();
    expect(screen.getByText('120/mes')).toBeTruthy();
    expect(screen.getByText('400/mes')).toBeTruthy();
  });

  it('does not show an upgrade button on the current plan or the free plan', () => {
    const screen = render(<PaywallScreen />);
    expect(screen.queryByRole('button', { name: 'Actualizar a Pro' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Actualizar a Free' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Actualizar a Max' })).toBeTruthy();
  });

  it('shows a mock notice explaining payments are not live when upgrading', () => {
    const screen = render(<PaywallScreen />);
    expect(screen.queryByText(/Los pagos aún no están disponibles/)).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Actualizar a Max' }));
    expect(screen.getByText(/Los pagos aún no están disponibles/)).toBeTruthy();
  });

  it('shows contextual copy with the reset date when arriving from the AI limit, and subscribes to getHomeState', () => {
    mockSearchParams = { reason: 'ai-limit' };
    const screen = render(<PaywallScreen />);

    expect(screen.getByText('Alcanzaste tu límite de mensajes con Evo.')).toBeTruthy();
    expect(screen.getByText(/Tu límite actual se renueva el/)).toBeTruthy();
    expect(mockUseQuery).toHaveBeenNthCalledWith(3, expect.anything(), {});
  });

  it('shows contextual copy when arriving from a plan-locked item, without a reset date, and skips getHomeState', () => {
    mockSearchParams = { reason: 'plan-item' };
    // getHomeState is skipped for this reason, so it never resolves - proves the screen
    // doesn't wait on it before rendering.
    mockUseQuery.mockReset().mockImplementation(() => {
      const values = [catalog, entitlements, undefined];
      return values[mockQueryCall++ % values.length];
    });
    const screen = render(<PaywallScreen />);

    expect(screen.getByText('Ese artículo pertenece a un plan superior.')).toBeTruthy();
    expect(screen.queryByText(/Tu límite actual se renueva el/)).toBeNull();
    expect(mockUseQuery).toHaveBeenNthCalledWith(3, expect.anything(), 'skip');
  });

  it('shows contextual copy for the check-in limit, without a reset date, and skips getHomeState', () => {
    mockSearchParams = { reason: 'checkin-limit' };
    mockUseQuery.mockReset().mockImplementation(() => {
      const values = [catalog, entitlements, undefined];
      return values[mockQueryCall++ % values.length];
    });
    const screen = render(<PaywallScreen />);

    expect(screen.getByText('Alcanzaste tu límite de check-ins con Evo.')).toBeTruthy();
    expect(screen.queryByText(/Tu límite actual se renueva el/)).toBeNull();
    expect(mockUseQuery).toHaveBeenNthCalledWith(3, expect.anything(), 'skip');
  });

  it('ignores a reason param that collides with Object.prototype instead of crashing', () => {
    mockSearchParams = { reason: '__proto__' };
    const screen = render(<PaywallScreen />);
    expect(screen.queryByText('Alcanzaste tu límite de mensajes con Evo.')).toBeNull();
    expect(screen.queryByText('Ese artículo pertenece a un plan superior.')).toBeNull();
  });

  it('shows no reason banner without a reason param', () => {
    const screen = render(<PaywallScreen />);
    expect(screen.queryByText('Alcanzaste tu límite de mensajes con Evo.')).toBeNull();
    expect(screen.queryByText('Ese artículo pertenece a un plan superior.')).toBeNull();
  });

  it('navigates back when Volver is pressed', () => {
    const screen = render(<PaywallScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(mockBack).toHaveBeenCalled();
  });
});
