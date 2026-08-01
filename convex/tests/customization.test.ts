import {
  api,
  internal,
  convexTest,
  schema,
  modules,
  bootstrapUser,
  setPlanForTest,
  unlockItemForTest,
} from '../../tests/convex/backendTestHarness';

describe('Convex backend: customization', () => {
  it('equips and unequips an owned avatar aura, reflecting the toggle in Home and Progress', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);
    const aura = await unlockItemForTest(t, userId, 'avatar-focus-glow-level-2');

    await expect(
      authenticated.mutation(api.customization.equipAvatarItem, { itemId: aura._id }),
    ).resolves.toMatchObject({ equipped: true, item: { slug: 'avatar-focus-glow-level-2' } });

    let homeState = await authenticated.query(api.home.getHomeState);
    expect(homeState.avatar.currentAura).toMatchObject({ slug: 'avatar-focus-glow-level-2' });
    let progress = await authenticated.query(api.progress.getProgressOverview);
    expect(progress.avatar.currentAura).toMatchObject({ slug: 'avatar-focus-glow-level-2' });

    await expect(
      authenticated.mutation(api.customization.equipAvatarItem, { itemId: aura._id }),
    ).resolves.toMatchObject({ equipped: false });

    homeState = await authenticated.query(api.home.getHomeState);
    expect(homeState.avatar.currentAura).toBeNull();
    progress = await authenticated.query(api.progress.getProgressOverview);
    expect(progress.avatar.currentAura).toBeNull();
  });

  it('equipping a second skin replaces the currently equipped skin for the same target', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);

    const now = Date.now();
    const secondSkinId = await t.run((ctx) =>
      ctx.db.insert('catalogItems', {
        slug: 'avatar-evo-test-skin',
        targetType: 'avatar',
        name: 'Evo Test Skin',
        description: 'Fixture skin for slot-replacement test.',
        itemType: 'skin',
        rarity: 'common',
        planRequired: 'free',
        coinPrice: 0,
        unlockRequirementType: 'none',
        assetUrl: 'asset://test/skin',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      }),
    );
    await t.run((ctx) =>
      ctx.db.insert('userInventory', {
        userId,
        itemId: secondSkinId,
        unlockedAt: now,
        unlockSource: 'admin',
        isEquipped: false,
      }),
    );

    const before = await authenticated.query(api.progress.getProgressOverview);
    expect(before.avatar.equippedItems).toEqual([
      expect.objectContaining({ slug: 'avatar-evo-mint-starter' }),
    ]);

    await expect(
      authenticated.mutation(api.customization.equipAvatarItem, { itemId: secondSkinId }),
    ).resolves.toMatchObject({ equipped: true });

    const after = await authenticated.query(api.progress.getProgressOverview);
    expect(after.avatar.equippedItems).toEqual([
      expect.objectContaining({ slug: 'avatar-evo-test-skin' }),
    ]);
  });

  it('blocks equipping a Pro item without an active Pro plan, and allows it once upgraded', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);
    const proItem = await unlockItemForTest(t, userId, 'avatar-evo-azure-pro');

    await expect(
      authenticated.mutation(api.customization.equipAvatarItem, { itemId: proItem._id }),
    ).rejects.toThrow('PLAN_REQUIRED');

    await setPlanForTest(t, userId, 'pro');

    await expect(
      authenticated.mutation(api.customization.equipAvatarItem, { itemId: proItem._id }),
    ).resolves.toMatchObject({ equipped: true });
  });

  it('rejects equipping an item that has not been unlocked, or through the wrong target mutation', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { authenticated } = await bootstrapUser(t);

    const lockedItem = await t.run((ctx) =>
      ctx.db
        .query('catalogItems')
        .withIndex('by_slug', (builder) => builder.eq('slug', 'avatar-evo-cosmic-max'))
        .unique(),
    );
    await expect(
      authenticated.mutation(api.customization.equipAvatarItem, { itemId: lockedItem!._id }),
    ).rejects.toThrow('ITEM_NOT_UNLOCKED');

    const avatarItem = await t.run((ctx) =>
      ctx.db
        .query('catalogItems')
        .withIndex('by_slug', (builder) => builder.eq('slug', 'avatar-evo-mint-starter'))
        .unique(),
    );
    await expect(
      authenticated.mutation(api.customization.equipPetItem, { itemId: avatarItem!._id }),
    ).rejects.toThrow('CATALOG_ITEM_WRONG_TARGET');
  });

  it('equips an owned pet item and exposes catalog/inventory reads scoped to the current user', async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.catalogItems);
    const { userId, authenticated } = await bootstrapUser(t);
    await setPlanForTest(t, userId, 'pro');
    const scarf = await unlockItemForTest(t, userId, 'pet-focus-scarf-pro');

    await expect(t.query(api.customization.getCatalog)).rejects.toThrow('AUTH_REQUIRED');
    const catalog = await authenticated.query(api.customization.getCatalog);
    expect(catalog).toHaveLength(10);

    const inventory = await authenticated.query(api.customization.getInventory);
    expect(inventory.currentPlan).toBe('pro');
    expect(
      inventory.items.find((entry) => entry.item.slug === 'pet-focus-scarf-pro'),
    ).toMatchObject({ unlocked: true, isEquipped: false });

    await expect(
      authenticated.mutation(api.customization.equipPetItem, { itemId: scarf._id }),
    ).resolves.toMatchObject({ equipped: true });

    const homeState = await authenticated.query(api.home.getHomeState);
    expect(homeState.pet.equippedItems).toEqual(
      expect.arrayContaining([expect.objectContaining({ slug: 'pet-focus-scarf-pro' })]),
    );
  });
});
