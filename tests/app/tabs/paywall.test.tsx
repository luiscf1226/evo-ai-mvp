import { fireEvent, render, waitFor } from '@testing-library/react-native';

import PaywallScreen from '../../../app/(tabs)/paywall';
import { trackEvent as mockTrackEvent } from '@/lib/observability/analytics';

const mockBack = jest.fn();
const mockUseQuery = jest.fn();
const mockSyncFromRevenueCat = jest.fn(async () => ({ plan: 'pro', status: 'active' }));
const mockPurchasePlan = jest.fn(async (_plan?: 'free' | 'pro' | 'max', _appUserId?: string) => ({
  ok: false as const,
  code: 'unavailable' as const,
  message: 'unavailable',
}));
const mockRestorePurchases = jest.fn(async (_appUserId?: string) => ({
  ok: false as const,
  code: 'unavailable' as const,
  message: 'unavailable',
}));
const mockGetBillingOfferings = jest.fn(async (_appUserId?: string) => ({
  available: false,
  plans: {},
}));
const mockGetBillingAvailability = jest.fn(() => ({
  status: 'unavailable' as const,
  reason: 'missing_api_key' as const,
}));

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
const session = {
  userId: 'users_test',
  email: 'ada@example.test',
  name: 'Ada',
  onboardingCompleted: true,
  bootstrapComplete: true,
};
const usageSummary = {
  resetsAt: Date.parse('2026-09-01T00:00:00Z'),
};

const mockIsBillingEnabled = jest.fn(() => true);

jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: string }) => {
    const { Text } = jest.requireActual('react-native');
    return <Text>{`redirect:${href}`}</Text>;
  },
  useRouter: () => ({ back: mockBack }),
  useLocalSearchParams: () => mockSearchParams,
}));

jest.mock('convex/react', () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
  useMutation: () => mockSyncFromRevenueCat,
}));

jest.mock('@/lib/billing', () => ({
  displayPriceForPlan: (plan: 'free' | 'pro' | 'max', storePrice?: string) => {
    if (plan === 'free') return 'Gratis';
    if (storePrice && storePrice.trim()) return storePrice;
    return ({ pro: '$7.99/mes (estimado)', max: '$14.99/mes (estimado)' } as const)[plan];
  },
  getBillingAvailability: () => mockGetBillingAvailability(),
  getBillingOfferings: (appUserId?: string) => mockGetBillingOfferings(appUserId),
  isBillingEnabled: () => mockIsBillingEnabled(),
  purchasePlan: (plan: 'free' | 'pro' | 'max', appUserId?: string) =>
    mockPurchasePlan(plan, appUserId),
  restorePurchases: (appUserId?: string) => mockRestorePurchases(appUserId),
}));

jest.mock('@/lib/env', () => ({
  env: { appEnv: 'development' },
}));

jest.mock('@/lib/observability/analytics', () => ({
  trackEvent: jest.fn(),
}));

async function flushOfferings() {
  await waitFor(() => expect(mockGetBillingOfferings).toHaveBeenCalled());
}

describe('PaywallScreen', () => {
  beforeEach(() => {
    mockSearchParams = {};
    mockQueryCall = 0;
    mockBack.mockReset();
    mockSyncFromRevenueCat.mockClear();
    mockPurchasePlan.mockClear();
    mockRestorePurchases.mockClear();
    mockGetBillingOfferings.mockClear().mockResolvedValue({ available: false, plans: {} });
    mockGetBillingAvailability.mockClear().mockReturnValue({
      status: 'unavailable',
      reason: 'missing_api_key',
    });
    mockUseQuery.mockReset().mockImplementation(() => {
      const values = [catalog, entitlements, session, usageSummary];
      return values[mockQueryCall++ % values.length];
    });
  });

  it('redirects home instead of showing plans when the build cannot sell them', () => {
    mockIsBillingEnabled.mockReturnValueOnce(false);
    const screen = render(<PaywallScreen />);
    expect(screen.getByText('redirect:/(tabs)')).toBeTruthy();
    expect(screen.queryByText('Elige tu plan')).toBeNull();
  });

  it('shows a loading state while the catalog loads', () => {
    mockUseQuery.mockReset().mockReturnValue(undefined);
    const screen = render(<PaywallScreen />);
    expect(screen.getByText('Cargando los planes…')).toBeTruthy();
  });

  it('renders all three plans with quotas sourced from the catalog and highlights the current plan', async () => {
    const screen = render(<PaywallScreen />);
    await flushOfferings();

    expect(screen.getByText('Free')).toBeTruthy();
    expect(screen.getByText('Pro')).toBeTruthy();
    expect(screen.getByText('Max')).toBeTruthy();
    expect(screen.getByText('$7.99/mes (estimado)')).toBeTruthy();
    expect(screen.getByText('$14.99/mes (estimado)')).toBeTruthy();
    expect(screen.getByText('TU PLAN')).toBeTruthy();
    expect(screen.getByText('20/mes')).toBeTruthy();
    expect(screen.getByText('120/mes')).toBeTruthy();
    expect(screen.getByText('400/mes')).toBeTruthy();
  });

  it('does not show an upgrade button on the current plan or the free plan', async () => {
    const screen = render(<PaywallScreen />);
    await flushOfferings();
    expect(screen.queryByRole('button', { name: 'Actualizar a Pro' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Actualizar a Free' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Actualizar a Max' })).toBeTruthy();
  });

  it('shows subscription disclosures, legal links, and disables purchase when billing is not ready', async () => {
    const screen = render(<PaywallScreen />);
    await flushOfferings();
    expect(screen.getByText(/se renuevan automáticamente cada mes/)).toBeTruthy();
    expect(screen.getByText(/Ajustes → \[tu nombre\] → Suscripciones/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Política de privacidad' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Términos de uso' })).toBeTruthy();
    expect(screen.getByText(/Modo scaffold/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Actualizar a Max' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Restaurar compras' })).toBeDisabled();
    expect(mockPurchasePlan).not.toHaveBeenCalled();
  });

  it('shows contextual copy with the reset date when arriving from the AI limit, and subscribes to getUsageSummary', async () => {
    mockSearchParams = { reason: 'ai-limit' };
    const screen = render(<PaywallScreen />);
    await flushOfferings();

    expect(screen.getByText('Alcanzaste tu límite de mensajes con Evo.')).toBeTruthy();
    expect(screen.getByText(/Tu límite actual se renueva el/)).toBeTruthy();
    expect(mockUseQuery).toHaveBeenNthCalledWith(4, expect.anything(), {});
  });

  it('shows contextual copy when arriving from a plan-locked item, without a reset date, and skips getUsageSummary', async () => {
    mockSearchParams = { reason: 'plan-item' };
    mockUseQuery.mockReset().mockImplementation(() => {
      const values = [catalog, entitlements, session, undefined];
      return values[mockQueryCall++ % values.length];
    });
    const screen = render(<PaywallScreen />);
    await flushOfferings();

    expect(screen.getByText('Ese artículo pertenece a un plan superior.')).toBeTruthy();
    expect(screen.queryByText(/Tu límite actual se renueva el/)).toBeNull();
    expect(mockUseQuery).toHaveBeenNthCalledWith(4, expect.anything(), 'skip');
  });

  it('shows contextual copy for the check-in limit, without a reset date, and skips getUsageSummary', async () => {
    mockSearchParams = { reason: 'checkin-limit' };
    mockUseQuery.mockReset().mockImplementation(() => {
      const values = [catalog, entitlements, session, undefined];
      return values[mockQueryCall++ % values.length];
    });
    const screen = render(<PaywallScreen />);
    await flushOfferings();

    expect(screen.getByText('Alcanzaste tu límite de check-ins con Evo.')).toBeTruthy();
    expect(screen.queryByText(/Tu límite actual se renueva el/)).toBeNull();
    expect(mockUseQuery).toHaveBeenNthCalledWith(4, expect.anything(), 'skip');
  });

  it('ignores a reason param that collides with Object.prototype instead of crashing', async () => {
    mockSearchParams = { reason: '__proto__' };
    const screen = render(<PaywallScreen />);
    await flushOfferings();
    expect(screen.queryByText('Alcanzaste tu límite de mensajes con Evo.')).toBeNull();
    expect(screen.queryByText('Ese artículo pertenece a un plan superior.')).toBeNull();
  });

  it('shows no reason banner without a reason param', async () => {
    const screen = render(<PaywallScreen />);
    await flushOfferings();
    expect(screen.queryByText('Alcanzaste tu límite de mensajes con Evo.')).toBeNull();
    expect(screen.queryByText('Ese artículo pertenece a un plan superior.')).toBeNull();
  });

  it('fires paywall_viewed with source "profile" when there is no reason param', async () => {
    render(<PaywallScreen />);
    await flushOfferings();
    expect(mockTrackEvent).toHaveBeenCalledWith('paywall_viewed', { source: 'profile' });
  });

  it.each([
    ['ai-limit', 'ai_limit'],
    ['checkin-limit', 'checkin_limit'],
    ['plan-item', 'plan_item'],
    ['friend-challenge', 'friend_challenge'],
  ] as const)('fires paywall_viewed with source "%s" -> "%s"', async (reason, source) => {
    mockSearchParams = { reason };
    mockUseQuery.mockReset().mockImplementation(() => {
      const values = [catalog, entitlements, session, undefined];
      return values[mockQueryCall++ % values.length];
    });
    render(<PaywallScreen />);
    await flushOfferings();
    expect(mockTrackEvent).toHaveBeenCalledWith('paywall_viewed', { source });
  });

  it('navigates back when Volver is pressed', async () => {
    const screen = render(<PaywallScreen />);
    await flushOfferings();
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(mockBack).toHaveBeenCalled();
  });

  it('exposes a restore purchases action', async () => {
    const screen = render(<PaywallScreen />);
    await flushOfferings();
    expect(screen.getByRole('button', { name: 'Restaurar compras' })).toBeTruthy();
  });
});
