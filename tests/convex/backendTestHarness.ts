import { convexTest, type TestConvex } from 'convex-test';

import { api, internal } from '../../convex/_generated/api';
import * as generatedApiModule from '../../convex/_generated/api.js';
import type { Id } from '../../convex/_generated/dataModel';
import * as accountDeletionModule from '../../convex/accountDeletion';
import * as adminAdapterModule from '../../convex/adminAdapter';
import * as adminKitAiCalls from '../../convex/adminKit/aiCalls';
import * as adminKitApi from '../../convex/adminKit/_generated/api';
import * as adminKitCounters from '../../convex/adminKit/counters';
import * as adminKitEvents from '../../convex/adminKit/events';
import * as adminKitMetrics from '../../convex/adminKit/metrics';
import * as adminKitRollup from '../../convex/adminKit/rollup';
import adminKitSchema from '../../convex/adminKit/schema';
import * as anthropicValidationModule from '../../convex/anthropicValidation';
import * as checkInsModule from '../../convex/checkIns';
import * as challengesModule from '../../convex/challenges';
import * as conversationsModule from '../../convex/conversations';
import * as customizationModule from '../../convex/customization';
import * as feedbackModule from '../../convex/feedback';
import * as friendsModule from '../../convex/friends';
import * as gamificationModule from '../../convex/gamification';
import * as goalsModule from '../../convex/goals';
import * as healthModule from '../../convex/health';
import * as homeModule from '../../convex/home';
import * as missionsModule from '../../convex/missions';
import * as onboardingModule from '../../convex/onboarding';
import * as notificationsModule from '../../convex/notifications';
import * as planActivationModule from '../../convex/planActivation';
import * as planGeneratorModule from '../../convex/planGenerator';
import * as planPreviewStoreModule from '../../convex/planPreviewStore';
import * as profilesModule from '../../convex/profiles';
import * as progressModule from '../../convex/progress';
import * as reflectionsModule from '../../convex/reflections';
import * as rewardsModule from '../../convex/rewards';
import schema from '../../convex/schema';
import * as seedModule from '../../convex/seed';
import * as subscriptionsModule from '../../convex/subscriptions';
import * as usageLimitsModule from '../../convex/usageLimits';
import * as usersModule from '../../convex/users';
import * as waitlistModule from '../../convex/waitlist';

export const modules = {
  './_generated/api.js': async () => generatedApiModule,
  './accountDeletion.ts': async () => accountDeletionModule,
  './adminAdapter.ts': async () => adminAdapterModule,
  './anthropicValidation.ts': async () => anthropicValidationModule,
  './checkIns.ts': async () => checkInsModule,
  './challenges.ts': async () => challengesModule,
  './conversations.ts': async () => conversationsModule,
  './customization.ts': async () => customizationModule,
  './feedback.ts': async () => feedbackModule,
  './friends.ts': async () => friendsModule,
  './gamification.ts': async () => gamificationModule,
  './goals.ts': async () => goalsModule,
  './health.ts': async () => healthModule,
  './home.ts': async () => homeModule,
  // Lazy `require` (not static-imported like the rest, and not `import()` — Jest's CJS
  // transform needs --experimental-vm-modules for real dynamic import) — http.ts pulls in
  // auth.ts's full provider chain (lucia et al.), which is expensive to load. A static
  // import here would pay that cost in every test file that imports this harness, not just
  // the ones calling `t.fetch`.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  './http.ts': async () => require('../../convex/http'),
  './missions.ts': async () => missionsModule,
  './onboarding.ts': async () => onboardingModule,
  './notifications.ts': async () => notificationsModule,
  './planActivation.ts': async () => planActivationModule,
  './planGenerator.ts': async () => planGeneratorModule,
  './planPreviewStore.ts': async () => planPreviewStoreModule,
  './profiles.ts': async () => profilesModule,
  './progress.ts': async () => progressModule,
  './reflections.ts': async () => reflectionsModule,
  './rewards.ts': async () => rewardsModule,
  './seed.ts': async () => seedModule,
  // Node action (`'use node'`) — load via require so Jest stays on the CJS transform path.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  './speech.ts': async () => require('../../convex/speech'),
  './subscriptions.ts': async () => subscriptionsModule,
  './usageLimits.ts': async () => usageLimitsModule,
  './users.ts': async () => usersModule,
  './waitlist.ts': async () => waitlistModule,
};

/** Kit de admin (componente local): registrarlo en los tests que lo usan. */
export function registerAdminKit(t: ReturnType<typeof convexTest>) {
  t.registerComponent('adminKit', adminKitSchema, {
    './_generated/api.ts': async () => adminKitApi,
    './aiCalls.ts': async () => adminKitAiCalls,
    './counters.ts': async () => adminKitCounters,
    './events.ts': async () => adminKitEvents,
    './metrics.ts': async () => adminKitMetrics,
    './rollup.ts': async () => adminKitRollup,
  });
  return t;
}

export async function insertUser(t: ReturnType<typeof convexTest>, name = 'Ada') {
  return t.run((ctx) =>
    ctx.db.insert('users', {
      name,
      email: `${name.toLowerCase()}@example.test`,
      authProvider: 'email',
      createdAt: 1,
      updatedAt: 1,
    }),
  );
}

export async function bootstrapUser(t: ReturnType<typeof convexTest>) {
  const userId = await insertUser(t);
  const authenticated = t.withIdentity({ subject: userId });
  await authenticated.mutation(api.users.ensureCurrentUser, {
    timezone: 'America/Tegucigalpa',
  });
  return { userId, authenticated };
}

/** Grants ownership of a seeded catalog item directly, bypassing unlock-eligibility checks. */
export async function unlockItemForTest(
  t: TestConvex<typeof schema>,
  userId: Id<'users'>,
  slug: string,
) {
  return t.run(async (ctx) => {
    const item = await ctx.db
      .query('catalogItems')
      .withIndex('by_slug', (builder) => builder.eq('slug', slug))
      .unique();
    if (!item) throw new Error(`Missing catalog item fixture: ${slug}`);
    await ctx.db.insert('userInventory', {
      userId,
      itemId: item._id,
      unlockedAt: Date.now(),
      unlockSource: 'admin',
      isEquipped: false,
    });
    return item;
  });
}

export async function setPlanForTest(
  t: TestConvex<typeof schema>,
  userId: Id<'users'>,
  plan: 'free' | 'pro' | 'max',
) {
  await t.run(async (ctx) => {
    const subscription = await ctx.db
      .query('subscriptions')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .unique();
    if (!subscription) throw new Error('Missing subscription fixture');
    await ctx.db.patch(subscription._id, { plan, updatedAt: Date.now() });
  });
}

export async function createOnboardingPlan(
  authenticated: ReturnType<ReturnType<typeof convexTest>['withIdentity']>,
) {
  await authenticated.mutation(api.onboarding.saveSelectedAreas, {
    selectedAreas: ['personal_growth', 'career_studies'],
  });
  const goal = await authenticated.mutation(api.onboarding.createDraftGoal, {
    goalText: 'Leer veinte minutos todos los días para aprender más.',
  });
  await authenticated.mutation(api.onboarding.saveOnboardingPreferences, {
    petStyle: 'spark',
    avatarStyle: 'lavender',
    currentStep: 4,
  });
  return goal.goalId;
}

export function previewPlan() {
  return {
    goal: { title: 'Leer a diario', description: 'Crear constancia con la lectura.' },
    monthlyMilestone: {
      title: 'Terminar un libro',
      description: 'Completar un libro durante el mes.',
    },
    weeklyMilestone: {
      title: 'Leer tres capítulos',
      description: 'Avanzar tres capítulos esta semana.',
    },
    missions: [1, 2, 3].map((number) => ({
      title: `Misión ${number}`,
      description: `Completar el paso ${number}.`,
      estimatedMinutes: 10,
      difficulty: 'easy' as const,
      importance: 'high' as const,
      xpReward: 15,
      coinReward: 3,
    })),
  };
}

export async function insertMorningMissions(
  t: ReturnType<typeof convexTest>,
  userId: Id<'users'>,
  minutes: number[],
) {
  return t.run(async (ctx) => {
    const now = Date.now();
    const missionIds: Id<'missions'>[] = [];
    for (const [index, estimatedMinutes] of minutes.entries()) {
      missionIds.push(
        await ctx.db.insert('missions', {
          userId,
          title: `Misión matutina ${index + 1}`,
          description: `Paso matutino ${index + 1}.`,
          date: now,
          estimatedMinutes,
          difficulty: 'easy',
          importance: index === 0 ? 'high' : 'medium',
          xpReward: 10,
          coinReward: 2,
          status: 'active_today',
          source: 'manual',
          createdAt: now + index,
          updatedAt: now + index,
        }),
      );
    }
    return missionIds;
  });
}

export { api, convexTest, internal, schema };
export type { Id };
