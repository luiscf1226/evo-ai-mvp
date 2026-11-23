/**
 * Evo AI en el dashboard de admin: foto diaria con datos de Evo AI y lista de
 * usuarios por `/admin/*`, con token.
 */
import { internal } from '../_generated/api';
import { dayKey, dayWindow, MANIFEST, streakBucket } from '../adminAdapter';
import {
  convexTest,
  modules,
  registerAdminKit,
  schema,
} from '../../tests/convex/backendTestHarness';

const TOKEN = 'token-de-prueba-largo';
const DAY = '2026-10-01';
const NOON = Date.parse('2026-10-01T18:00:00Z');
const HOUR = 3_600_000;

type Rows = { rows: { key: string; dim?: string; value: number }[] };
type Users = {
  users: { email: string; isPro: boolean; lastAiDay?: string; aiUsage: Record<string, number> }[];
  nextCursor?: string;
};

function setup() {
  process.env.ADMIN_API_TOKEN = TOKEN;
  return registerAdminKit(convexTest(schema, modules));
}

async function getJson<T>(t: ReturnType<typeof setup>, path: string): Promise<T> {
  const response = await t.fetch(path, { headers: { authorization: `Bearer ${TOKEN}` } });
  return (await response.json()) as T;
}

async function seed(t: ReturnType<typeof setup>) {
  return t.run(async (ctx) => {
    const base = { authProvider: 'email' as const, updatedAt: 1 };
    const ana = await ctx.db.insert('users', {
      ...base,
      name: 'Ana',
      email: 'ana@evo.test',
      createdAt: NOON - 48 * HOUR,
    });
    const beto = await ctx.db.insert('users', {
      ...base,
      name: 'Beto',
      email: 'beto@evo.test',
      authProvider: 'google',
      createdAt: NOON,
    });
    await ctx.db.insert('users', {
      ...base,
      name: 'Anon',
      email: 'anon@evo.test',
      isAnonymous: true,
      createdAt: NOON,
    });
    await ctx.db.insert('subscriptions', {
      userId: ana,
      plan: 'pro',
      status: 'active',
      provider: 'revenuecat',
      updatedAt: 1,
    });
    await ctx.db.insert('subscriptions', {
      userId: beto,
      plan: 'free',
      status: 'active',
      provider: 'manual',
      updatedAt: 1,
    });
    const usage = {
      modelUsed: 'claude',
      inputTokenEstimate: 100,
      outputTokenEstimate: 50,
      costEstimate: 0.01,
      creditCost: 2,
    };
    await ctx.db.insert('aiUsage', {
      ...usage,
      userId: ana,
      actionType: 'coach_message',
      status: 'succeeded',
      createdAt: NOON,
    });
    await ctx.db.insert('aiUsage', {
      ...usage,
      userId: ana,
      actionType: 'coach_message',
      status: 'failed',
      createdAt: NOON + HOUR,
    });
    await ctx.db.insert('aiUsage', {
      ...usage,
      userId: beto,
      actionType: 'plan_generation',
      status: 'succeeded',
      createdAt: NOON - 72 * HOUR,
    });
    return { ana, beto };
  });
}

describe('Evo AI en el dashboard de admin', () => {
  afterEach(() => {
    delete process.env.ADMIN_API_TOKEN;
  });

  it('día de Honduras y rachas', () => {
    expect(dayWindow(DAY)).toEqual({
      startMs: Date.parse('2026-10-01T06:00:00Z'),
      endMs: Date.parse('2026-10-02T06:00:00Z'),
    });
    expect(dayKey(Date.parse('2026-10-02T05:59:00Z'))).toBe(DAY);
    expect([0, 3, 10, 40].map(streakBucket)).toEqual(['0', '1-6', '7-29', '30+']);
  });

  it('cada métrica del manifiesto está descrita', () => {
    const listed = [
      ...MANIFEST.sections.flatMap((section) => section.metrics),
      ...(MANIFEST.highlights ?? []),
    ];
    expect(listed.filter((key) => !(key in MANIFEST.metrics))).toEqual([]);
  });

  it('la foto del día usa aiUsage y la actividad de Evo AI', async () => {
    const t = setup();
    await seed(t);
    await t.mutation(internal.adminAdapter.rollupDay, { day: DAY });
    await t.mutation(internal.adminAdapter.rollupDay, { day: DAY });

    const { rows } = await getJson<Rows>(t, `/admin/metrics?from=${DAY}&to=${DAY}`);
    const value = (key: string, dim?: string) => {
      const matches = rows.filter((row) => row.key === key && row.dim === dim);
      expect(matches.length).toBeLessThanOrEqual(1);
      return matches[0]?.value;
    };
    expect(value('users.total')).toBe(2);
    expect(value('users.new')).toBe(1);
    expect(value('users.by_provider', 'google')).toBe(1);
    expect(value('subs.paid', 'pro')).toBe(1);
    expect(value('subs.conversion')).toBe(50);
    expect(value('std.ai_calls')).toBe(2);
    expect(value('std.ai_errors', 'coach_message')).toBe(1);
    expect(value('std.ai_cost_usd')).toBeCloseTo(0.02);
    expect(value('ai.credits')).toBe(2);
    expect(value('std.active_1d')).toBe(1);
    expect(value('std.active_7d')).toBe(2);
    expect(
      [...new Set(rows.map((row) => row.key))].filter((key) => !(key in MANIFEST.metrics)),
    ).toEqual([]);
  });

  it('/admin/users lista cuentas reales con plan y uso de IA, y pide token', async () => {
    const t = setup();
    await seed(t);
    const { users } = await getJson<Users>(t, '/admin/users');
    expect(users.map((user) => user.email)).toEqual(['beto@evo.test', 'ana@evo.test']);
    expect(users[1]).toMatchObject({ isPro: true, lastAiDay: DAY, aiUsage: { coach_message: 1 } });
    expect(users[0]).toMatchObject({ isPro: false });
    expect((await getJson<Users>(t, '/admin/users?q=ANA')).users.map((user) => user.email)).toEqual(
      ['ana@evo.test'],
    );
    expect((await t.fetch('/admin/manifest')).status).toBe(401);
  });
});
