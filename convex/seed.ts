import type { Infer } from 'convex/values';
import { v } from 'convex/values';

import { internalMutation, query } from './_generated/server';
import { catalogItemValidator } from './validators';

type CatalogItemSeed = Infer<typeof catalogItemValidator>;

const seedTimestamp = Date.UTC(2026, 0, 1);

const catalogSeeds: CatalogItemSeed[] = [
  {
    slug: 'avatar-evo-mint-starter',
    targetType: 'avatar',
    name: 'Evo Menta',
    description: 'Forma Evo inicial en menta suave, inspirada en el prototipo.',
    itemType: 'skin',
    rarity: 'common',
    planRequired: 'free',
    coinPrice: 0,
    unlockRequirementType: 'none',
    assetUrl: 'asset://mvp/evo-ai-non-human-avatar-options#mint',
    isActive: true,
    createdAt: seedTimestamp,
    updatedAt: seedTimestamp,
  },
  {
    slug: 'pet-orbit-starter',
    targetType: 'pet',
    name: 'Orbit Base',
    description: 'Companion blanco con pulso de progreso cian y lila.',
    itemType: 'skin',
    rarity: 'common',
    planRequired: 'free',
    coinPrice: 0,
    unlockRequirementType: 'none',
    assetUrl: 'asset://mvp/evo-ai-pet-plan-tiers-sheet#free',
    isActive: true,
    createdAt: seedTimestamp,
    updatedAt: seedTimestamp,
  },
  {
    slug: 'avatar-evo-azure-pro',
    targetType: 'avatar',
    name: 'Evo Azure',
    description: 'Forma Evo azul con halo orbital para miembros Pro.',
    itemType: 'aura',
    rarity: 'rare',
    planRequired: 'pro',
    coinPrice: 450,
    unlockRequirementType: 'plan',
    assetUrl: 'asset://mvp/evo-ai-non-human-avatar-options#azure',
    isActive: true,
    createdAt: seedTimestamp,
    updatedAt: seedTimestamp,
  },
  {
    slug: 'pet-focus-scarf-pro',
    targetType: 'pet',
    name: 'Bufanda Enfoque',
    description: 'Bufanda lavanda con insignia de corazon para Orbit.',
    itemType: 'accessory',
    rarity: 'rare',
    planRequired: 'pro',
    coinPrice: 500,
    unlockRequirementType: 'plan',
    assetUrl: 'asset://mvp/evo-ai-pet-plan-tiers-sheet#pro',
    isActive: true,
    createdAt: seedTimestamp,
    updatedAt: seedTimestamp,
  },
  {
    slug: 'avatar-evo-cosmic-max',
    targetType: 'avatar',
    name: 'Evo Cosmico',
    description: 'Aura violeta con pequenos cuerpos orbitales, exclusiva Max.',
    itemType: 'effect',
    rarity: 'legendary',
    planRequired: 'max',
    coinPrice: 1200,
    unlockRequirementType: 'plan',
    assetUrl: 'asset://mvp/evo-ai-non-human-avatar-options#cosmic',
    isActive: true,
    createdAt: seedTimestamp,
    updatedAt: seedTimestamp,
  },
  {
    slug: 'pet-cosmic-royalty-max',
    targetType: 'pet',
    name: 'Orbit Cosmico',
    description: 'Capa, corona y estela orbital del companion Max.',
    itemType: 'animation',
    rarity: 'legendary',
    planRequired: 'max',
    coinPrice: 1500,
    unlockRequirementType: 'plan',
    assetUrl: 'asset://mvp/evo-ai-pet-plan-tiers-sheet#max',
    isActive: true,
    createdAt: seedTimestamp,
    updatedAt: seedTimestamp,
  },
  {
    slug: 'avatar-focus-glow-level-2',
    targetType: 'avatar',
    name: 'Brillo de Enfoque',
    description: 'Aura cian que celebra el primer salto de nivel.',
    itemType: 'aura',
    rarity: 'common',
    planRequired: 'free',
    coinPrice: 0,
    unlockRequirementType: 'level',
    unlockRequirementValue: 2,
    assetUrl: 'asset://mvp/evo-ai-reward-icons-sheet#focus-glow',
    isActive: true,
    createdAt: seedTimestamp,
    updatedAt: seedTimestamp,
  },
  {
    slug: 'pet-steady-star-streak-3',
    targetType: 'pet',
    name: 'Estrella Constante',
    description: 'Insignia para Orbit por mantener una racha de tres dias.',
    itemType: 'badge',
    rarity: 'common',
    planRequired: 'free',
    coinPrice: 0,
    unlockRequirementType: 'streak',
    unlockRequirementValue: 3,
    assetUrl: 'asset://mvp/evo-ai-reward-icons-sheet#steady-star',
    isActive: true,
    createdAt: seedTimestamp,
    updatedAt: seedTimestamp,
  },
  {
    slug: 'avatar-goal-trail-first-goal',
    targetType: 'avatar',
    name: 'Estela de Meta',
    description: 'Efecto conmemorativo por completar la primera meta.',
    itemType: 'effect',
    rarity: 'rare',
    planRequired: 'free',
    coinPrice: 0,
    unlockRequirementType: 'goal',
    unlockRequirementValue: 1,
    assetUrl: 'asset://mvp/evo-ai-reward-icons-sheet#goal-trail',
    isActive: true,
    createdAt: seedTimestamp,
    updatedAt: seedTimestamp,
  },
  {
    slug: 'pet-champion-burst-first-challenge',
    targetType: 'pet',
    name: 'Pulso de Campeon',
    description: 'Animacion obtenida al completar el primer reto.',
    itemType: 'animation',
    rarity: 'epic',
    planRequired: 'pro',
    coinPrice: 0,
    unlockRequirementType: 'challenge',
    unlockRequirementValue: 1,
    assetUrl: 'asset://mvp/evo-ai-reward-icons-sheet#champion-burst',
    isActive: true,
    createdAt: seedTimestamp,
    updatedAt: seedTimestamp,
  },
];

const itemMatchesSeed = (existing: CatalogItemSeed, seed: CatalogItemSeed) => {
  return (
    existing.slug === seed.slug &&
    existing.targetType === seed.targetType &&
    existing.name === seed.name &&
    existing.description === seed.description &&
    existing.itemType === seed.itemType &&
    existing.rarity === seed.rarity &&
    existing.planRequired === seed.planRequired &&
    existing.coinPrice === seed.coinPrice &&
    existing.unlockRequirementType === seed.unlockRequirementType &&
    existing.unlockRequirementValue === seed.unlockRequirementValue &&
    existing.assetUrl === seed.assetUrl &&
    existing.isActive === seed.isActive &&
    existing.createdAt === seed.createdAt &&
    existing.updatedAt === seed.updatedAt
  );
};

/**
 * Idempotent catalog bootstrap. It is internal so mobile clients cannot alter
 * catalog data; run it from the trusted Convex CLI with `npm run convex:seed`.
 */
export const catalogItems = internalMutation({
  args: {},
  returns: v.object({
    inserted: v.number(),
    updated: v.number(),
    unchanged: v.number(),
    total: v.number(),
  }),
  handler: async (ctx) => {
    let inserted = 0;
    let updated = 0;
    let unchanged = 0;

    for (const seed of catalogSeeds) {
      const existing = await ctx.db
        .query('catalogItems')
        .withIndex('by_slug', (queryBuilder) => queryBuilder.eq('slug', seed.slug))
        .unique();

      if (!existing) {
        await ctx.db.insert('catalogItems', seed);
        inserted += 1;
        continue;
      }

      if (itemMatchesSeed(existing, seed)) {
        unchanged += 1;
        continue;
      }

      await ctx.db.replace(existing._id, seed);
      updated += 1;
    }

    return {
      inserted,
      updated,
      unchanged,
      total: catalogSeeds.length,
    };
  },
});

/**
 * Small public read used by local smoke tests and the future catalog surface.
 */
export const catalogSummary = query({
  args: {},
  returns: v.object({
    total: v.number(),
    byPlan: v.object({
      free: v.number(),
      pro: v.number(),
      max: v.number(),
    }),
    byTarget: v.object({
      avatar: v.number(),
      pet: v.number(),
    }),
  }),
  handler: async (ctx) => {
    const items = await ctx.db.query('catalogItems').collect();

    return {
      total: items.length,
      byPlan: {
        free: items.filter((item) => item.planRequired === 'free').length,
        pro: items.filter((item) => item.planRequired === 'pro').length,
        max: items.filter((item) => item.planRequired === 'max').length,
      },
      byTarget: {
        avatar: items.filter((item) => item.targetType === 'avatar').length,
        pet: items.filter((item) => item.targetType === 'pet').length,
      },
    };
  },
});
