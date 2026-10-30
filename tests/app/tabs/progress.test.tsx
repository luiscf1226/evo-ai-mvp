import { fireEvent, render } from '@testing-library/react-native';

import ProgressTabScreen from '../../../app/(tabs)/progress';
import { isBillingEnabled } from '@/lib/billing';

const mockUseQuery = jest.fn();

jest.mock('convex/react', () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

const overview = {
  progress: {
    level: 3,
    totalXp: 300,
    xpIntoLevel: 50,
    xpToNextLevel: 150,
    coinBalance: 42,
    currentStreak: 6,
    longestStreak: 9,
    weeklyXp: 80,
  },
  mainGoal: {
    _id: 'goal-1',
    title: 'Correr mi primera 5K',
    progressPercent: 36,
  },
  avatar: {
    baseForm: 'evo-mint',
    colorTheme: 'mint',
    evolutionStage: 2,
    equippedItems: [
      {
        _id: 'item-avatar-1',
        slug: 'avatar-skin',
        name: 'Piel menta',
        itemType: 'skin',
        targetType: 'avatar',
        rarity: 'common',
        assetUrl: '/avatar-skin.png',
      },
    ],
    currentAura: null,
  },
  pet: {
    petType: 'orbit',
    name: 'Orbit',
    mood: 'happy',
    evolutionStage: 2,
    equippedItems: [
      {
        _id: 'item-pet-1',
        slug: 'pet-scarf',
        name: 'Bufanda Enfoque',
        itemType: 'accessory',
        targetType: 'pet',
        rarity: 'rare',
        assetUrl: '/pet-scarf.png',
      },
    ],
  },
  nextReward: {
    item: {
      _id: 'item-next',
      slug: 'mint-aura',
      name: 'Aura menta',
      itemType: 'aura',
      targetType: 'pet',
      rarity: 'rare',
      assetUrl: '/mint-aura.png',
    },
    requirementType: 'level',
    current: 3,
    required: 5,
    progressPercent: 60,
  },
  rewards: [
    {
      item: {
        _id: 'reward-starter',
        slug: 'avatar-evo-mint-starter',
        name: 'Evo Menta',
        description: 'Forma Evo inicial en menta suave.',
        itemType: 'skin',
        planRequired: 'free',
      },
      unlocked: true,
      isEquipped: true,
      isUsableWithCurrentPlan: true,
      requirement: { type: 'none', current: 1, required: 1, met: true },
    },
    {
      item: {
        _id: 'reward-plan-locked',
        slug: 'avatar-evo-azure-pro',
        name: 'Evo Azure',
        description: 'Forma Evo azul con halo orbital para miembros Pro.',
        itemType: 'aura',
        planRequired: 'pro',
      },
      unlocked: false,
      isEquipped: false,
      isUsableWithCurrentPlan: false,
      lockedReason: 'plan',
      requirement: { type: 'plan', current: 1, required: 1, met: true },
    },
    {
      item: {
        _id: 'reward-progress-locked',
        slug: 'pet-steady-star-streak-3',
        name: 'Estrella Constante',
        description: 'Insignia para Orbit por mantener una racha de tres días.',
        itemType: 'badge',
        planRequired: 'free',
      },
      unlocked: false,
      isEquipped: false,
      isUsableWithCurrentPlan: true,
      lockedReason: 'requirement',
      requirement: { type: 'streak', current: 2, required: 3, met: false },
    },
  ],
};

describe('ProgressTabScreen', () => {
  beforeEach(() => {
    mockUseQuery.mockReset().mockReturnValue(overview);
  });

  it('renders loading before the Progress overview arrives', () => {
    mockUseQuery.mockReturnValue(undefined);
    const screen = render(<ProgressTabScreen />);

    expect(screen.getByText(/Reuniendo tu evolución/)).toBeTruthy();
  });

  it('recovers from a Progress query error', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    let offline = true;
    mockUseQuery.mockImplementation(() => {
      if (offline) throw new Error('offline');
      return overview;
    });
    const screen = render(<ProgressTabScreen />);

    expect(screen.getByText('Evo perdió la señal')).toBeTruthy();
    offline = false;
    fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(screen.getByText('Nivel 3')).toBeTruthy();
    consoleError.mockRestore();
  });

  it('renders level, stats, evolution state, main goal, and next reward', () => {
    const screen = render(<ProgressTabScreen />);

    expect(screen.getByText('Nivel 3')).toBeTruthy();
    expect(screen.getByText(/Te faltan 150 XP para subir de nivel/)).toBeTruthy();
    expect(screen.getByText(/desbloquear Aura menta/)).toBeTruthy();
    expect(screen.getByText('42')).toBeTruthy();
    expect(screen.getByText('6d')).toBeTruthy();
    expect(screen.getByText('80')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Tu evolución' }));
    expect(screen.getByText('evo-mint')).toBeTruthy();
    expect(screen.getByText('Piel menta')).toBeTruthy();
    expect(screen.getByText('Orbit')).toBeTruthy();
    expect(screen.getByText('Bufanda Enfoque')).toBeTruthy();
    expect(screen.getByText('Correr mi primera 5K')).toBeTruthy();
    expect(screen.getByText('Aura menta')).toBeTruthy();
    expect(screen.getByText('Nivel 3/5')).toBeTruthy();
  });

  it('shows unlocked and locked rewards with their unlock requirement', () => {
    const screen = render(<ProgressTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Recompensas' }));
    expect(screen.getByText('Evo Menta')).toBeTruthy();
    expect(screen.getByText('Evo Azure')).toBeTruthy();
    expect(screen.getByText('Plan PRO')).toBeTruthy();
    expect(screen.getByText('Estrella Constante')).toBeTruthy();
    expect(screen.getByText('Racha 2/3')).toBeTruthy();
  });

  it('hides plan-locked rewards when the build cannot sell plans', () => {
    jest.mocked(isBillingEnabled).mockReturnValue(false);
    const screen = render(<ProgressTabScreen />);

    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Recompensas' }));
    expect(screen.getByText('Evo Menta')).toBeTruthy();
    expect(screen.getByText('Estrella Constante')).toBeTruthy();
    expect(screen.queryByText('Evo Azure')).toBeNull();
    expect(screen.queryByText('Plan PRO')).toBeNull();
  });

  it('renders empty states when there is no main goal or next reward', () => {
    mockUseQuery.mockReturnValue({ ...overview, mainGoal: null, nextReward: null });
    const screen = render(<ProgressTabScreen />);

    expect(screen.getByText('Elige tu próxima meta')).toBeTruthy();
    expect(screen.getByText(/Cuando actives una meta/)).toBeTruthy();
    expect(screen.getByText(/Tienes todo lo disponible por ahora/)).toBeTruthy();
  });
});
