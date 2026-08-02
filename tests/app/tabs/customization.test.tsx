import { fireEvent, render, waitFor } from '@testing-library/react-native';

import CustomizationScreen from '../../../app/(tabs)/customization';

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockEquipAvatarItem = jest.fn();
const mockEquipPetItem = jest.fn();
const mockUseQuery = jest.fn();
const mockUseMutation = jest.fn();
let mockMutationCall = 0;

function catalogItem(overrides: Record<string, unknown>) {
  return {
    _id: overrides.slug,
    _creationTime: 1,
    slug: overrides.slug,
    targetType: overrides.targetType,
    name: overrides.name,
    description: overrides.description ?? 'Un artículo de la colección Evo.',
    itemType: overrides.itemType,
    rarity: 'common',
    planRequired: overrides.planRequired ?? 'free',
    coinPrice: 0,
    unlockRequirementType: overrides.unlockRequirementType ?? 'none',
    unlockRequirementValue: overrides.unlockRequirementValue,
    assetUrl: 'asset://test',
    isActive: true,
    createdAt: 1,
    updatedAt: 1,
  };
}

const inventory = {
  currentPlan: 'free' as const,
  items: [
    {
      item: catalogItem({
        slug: 'avatar-equipped',
        targetType: 'avatar',
        itemType: 'skin',
        name: 'Evo Menta',
      }),
      unlocked: true,
      isEquipped: true,
      isUsableWithCurrentPlan: true,
      requirement: { type: 'none', current: 1, required: 1, met: true },
      progressPercent: 100,
    },
    {
      item: catalogItem({
        slug: 'avatar-equippable',
        targetType: 'avatar',
        itemType: 'aura',
        name: 'Aura de Enfoque',
      }),
      unlocked: true,
      isEquipped: false,
      isUsableWithCurrentPlan: true,
      requirement: { type: 'none', current: 1, required: 1, met: true },
      progressPercent: 100,
    },
    {
      item: catalogItem({
        slug: 'avatar-plan-locked',
        targetType: 'avatar',
        itemType: 'effect',
        name: 'Estela Cósmica',
        planRequired: 'pro',
        unlockRequirementType: 'plan',
      }),
      unlocked: false,
      isEquipped: false,
      isUsableWithCurrentPlan: false,
      lockedReason: 'plan',
      requirement: { type: 'plan', current: 1, required: 1, met: true },
      progressPercent: 100,
    },
    {
      item: catalogItem({
        slug: 'avatar-equipped-downgraded',
        targetType: 'avatar',
        itemType: 'aura',
        name: 'Aura Pro Perdida',
        planRequired: 'pro',
        unlockRequirementType: 'plan',
      }),
      unlocked: true,
      isEquipped: true,
      isUsableWithCurrentPlan: false,
      lockedReason: 'plan',
      requirement: { type: 'plan', current: 1, required: 1, met: true },
      progressPercent: 100,
    },
    {
      item: catalogItem({
        slug: 'avatar-requirement-locked',
        targetType: 'avatar',
        itemType: 'badge',
        name: 'Insignia de Racha',
        unlockRequirementType: 'streak',
        unlockRequirementValue: 3,
      }),
      unlocked: false,
      isEquipped: false,
      isUsableWithCurrentPlan: true,
      lockedReason: 'requirement',
      requirement: { type: 'streak', current: 2, required: 3, met: false },
      progressPercent: 67,
    },
    {
      item: catalogItem({
        slug: 'avatar-plan-and-requirement-locked',
        targetType: 'avatar',
        itemType: 'effect',
        name: 'Pulso de Campeon',
        planRequired: 'pro',
        unlockRequirementType: 'challenge',
        unlockRequirementValue: 1,
      }),
      unlocked: false,
      isEquipped: false,
      isUsableWithCurrentPlan: false,
      lockedReason: 'plan',
      requirement: { type: 'challenge', current: 0, required: 1, met: false },
      progressPercent: 0,
    },
    {
      item: catalogItem({
        slug: 'pet-equipped',
        targetType: 'pet',
        itemType: 'skin',
        name: 'Orbit Base',
      }),
      unlocked: true,
      isEquipped: true,
      isUsableWithCurrentPlan: true,
      requirement: { type: 'none', current: 1, required: 1, met: true },
      progressPercent: 100,
    },
  ],
};

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
}));

jest.mock('convex/react', () => ({
  useMutation: (...args: unknown[]) => mockUseMutation(...args),
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

describe('CustomizationScreen', () => {
  beforeEach(() => {
    mockMutationCall = 0;
    mockBack.mockReset();
    mockPush.mockReset();
    mockEquipAvatarItem.mockReset().mockResolvedValue({ equipped: true });
    mockEquipPetItem.mockReset().mockResolvedValue({ equipped: true });
    mockUseQuery.mockReset().mockReturnValue(inventory);
    mockUseMutation
      .mockReset()
      .mockImplementation(() => [mockEquipAvatarItem, mockEquipPetItem][mockMutationCall++ % 2]);
  });

  it('shows avatar items by default with equipped, equippable, and locked states', () => {
    const screen = render(<CustomizationScreen />);

    expect(screen.getByText('Evo Menta')).toBeTruthy();
    expect(screen.getAllByText('✓ Equipado')).toHaveLength(2);
    expect(screen.getByText('Aura de Enfoque')).toBeTruthy();
    expect(screen.getByText('Toca para equipar')).toBeTruthy();
    expect(screen.getByText('Estela Cósmica')).toBeTruthy();
    expect(screen.getByText('Pulso de Campeon')).toBeTruthy();
    expect(screen.getAllByText('Requiere plan PRO')).toHaveLength(2);
    expect(screen.getByText('Insignia de Racha')).toBeTruthy();
    expect(screen.getByText('Racha 2/3')).toBeTruthy();
    expect(screen.queryByText('Orbit Base')).toBeNull();
  });

  it('equips an available avatar item on tap', async () => {
    const screen = render(<CustomizationScreen />);

    fireEvent.press(screen.getByRole('button', { name: /Aura de Enfoque/ }));

    await waitFor(() =>
      expect(mockEquipAvatarItem).toHaveBeenCalledWith({ itemId: 'avatar-equippable' }),
    );
    expect(mockEquipPetItem).not.toHaveBeenCalled();
  });

  it('opens the upgrade modal for a plan-locked item instead of equipping it', () => {
    const screen = render(<CustomizationScreen />);

    fireEvent.press(screen.getByRole('button', { name: /Estela Cósmica/ }));
    expect(mockEquipAvatarItem).not.toHaveBeenCalled();
    expect(screen.getByText('Estela Cósmica es exclusivo de un plan superior')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Ver planes' }));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/paywall?reason=plan-item');
  });

  it('leaves a plan-blocked item that is still equipped (post-downgrade) inert', () => {
    const screen = render(<CustomizationScreen />);

    expect(screen.getAllByText('✓ Equipado')).toHaveLength(2);
    fireEvent.press(screen.getByRole('button', { name: /Aura Pro Perdida/ }));

    expect(mockEquipAvatarItem).not.toHaveBeenCalled();
    expect(screen.queryByText(/es exclusivo de un plan superior/)).toBeNull();
  });

  it('leaves a plan-blocked item that also has an unmet requirement inert, instead of promising an upgrade would unlock it', () => {
    const screen = render(<CustomizationScreen />);

    fireEvent.press(screen.getByRole('button', { name: /Pulso de Campeon/ }));

    expect(mockEquipAvatarItem).not.toHaveBeenCalled();
    expect(screen.queryByText('Pulso de Campeon es exclusivo de un plan superior')).toBeNull();
  });

  it('closes the upgrade modal without navigating on "Ahora no"', () => {
    const screen = render(<CustomizationScreen />);

    fireEvent.press(screen.getByRole('button', { name: /Estela Cósmica/ }));
    fireEvent.press(screen.getByRole('button', { name: 'Ahora no' }));

    expect(screen.queryByText('Estela Cósmica es exclusivo de un plan superior')).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('switches to the Pet tab and equips a pet item through equipPetItem', async () => {
    const screen = render(<CustomizationScreen />);

    fireEvent.press(screen.getByRole('tab', { name: 'Ver Pet' }));
    expect(screen.getByText('Orbit Base')).toBeTruthy();
    expect(screen.queryByText('Evo Menta')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: /Orbit Base/ }));

    await waitFor(() => expect(mockEquipPetItem).toHaveBeenCalledWith({ itemId: 'pet-equipped' }));
    expect(mockEquipAvatarItem).not.toHaveBeenCalled();
  });

  it('shows an error banner when the equip mutation fails', async () => {
    mockEquipAvatarItem.mockRejectedValue(new Error('boom'));
    const screen = render(<CustomizationScreen />);

    fireEvent.press(screen.getByRole('button', { name: /Aura de Enfoque/ }));

    await waitFor(() =>
      expect(screen.getByText('No pudimos actualizar tu equipo. Inténtalo de nuevo.')).toBeTruthy(),
    );
  });

  it('navigates back when Volver is pressed', () => {
    const screen = render(<CustomizationScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(mockBack).toHaveBeenCalled();
  });
});
