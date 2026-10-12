import { v } from 'convex/values';

import { components, internal } from './_generated/api';
import type { Doc } from './_generated/dataModel';
import { httpAction, internalMutation, internalQuery, type MutationCtx } from './_generated/server';
import {
  CONTRACT_VERSION,
  STANDARD_METRICS,
  type AdminUser,
  type Manifest,
  type MetricDescriptor,
  type MetricRow,
  type UsersPage,
} from './adminKit/contract';
import { handleAdminRequest } from './adminKit/httpHandler';

/**
 * Evo AI en el dashboard de admin multi-app (luiscf1226/lcf-admin). El kit
 * (convex/adminKit, copiado de Bible AI) guarda la foto diaria y expone
 * `/admin/*`; acá se calcula lo de Evo AI.
 *
 * - El uso de IA sale de `aiUsage`, que ya registra cada llamada con modelo,
 *   tokens, costo estimado y estado. No hace falta medir de nuevo.
 * - Activos = personas con alguna llamada a la IA, check-in o misión completada
 *   en la ventana (Evo AI no tiene telemetría de aperturas).
 * - Solo agregados y datos de la cuenta: nunca mensajes, check-ins ni metas.
 *
 * Foto: cron cada hora (hoy y ayer). Reconstruir:
 * `npx convex run adminAdapter:backfill '{"days":30}'`. HTTP con `ADMIN_API_TOKEN`.
 */

// Mismo calendario que el resto de Evo AI (America/Tegucigalpa, UTC-6 sin horario de verano).
const UTC_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_BACKFILL_DAYS = 90;
const USERS_SEARCH_SCAN = 5000;

const APP_METRICS: Record<string, MetricDescriptor> = {
  'users.total': { label: 'Usuarios', format: 'number', chart: 'kpi' },
  'users.new': { label: 'Usuarios nuevos', format: 'number', chart: 'series' },
  'users.onboarded': { label: 'Terminaron el onboarding', format: 'number', chart: 'kpi' },
  'users.by_provider': {
    label: 'Cómo se registraron',
    format: 'number',
    chart: 'bars',
    dimLabel: 'Método',
    aggregate: 'last',
  },
  'subs.paid': {
    label: 'Suscripciones pagas',
    format: 'number',
    chart: 'bars',
    dimLabel: 'Plan',
    aggregate: 'last',
  },
  'subs.conversion': {
    label: 'Conversión a pago',
    format: 'percent',
    chart: 'kpi',
    aggregate: 'last',
  },
  'ai.credits': {
    label: 'Créditos de IA usados',
    format: 'number',
    chart: 'series',
    dimLabel: 'Función',
  },
  'missions.completed': { label: 'Misiones completadas', format: 'number', chart: 'series' },
  'checkins.done': { label: 'Check-ins', format: 'number', chart: 'series', dimLabel: 'Tipo' },
  'goals.new': { label: 'Metas nuevas', format: 'number', chart: 'series' },
  'goals.active': { label: 'Metas activas', format: 'number', chart: 'kpi' },
  'progress.streaks': {
    label: 'Rachas',
    format: 'number',
    chart: 'bars',
    dimLabel: 'Días seguidos',
    aggregate: 'last',
  },
};

// Las estándar que acá se calculan con datos de Evo AI en vez de con el kit.
const REPLACED_STANDARD = new Set([
  'std.active_1d',
  'std.active_7d',
  'std.active_30d',
  'std.ai_calls',
  'std.ai_tokens',
  'std.ai_cost_usd',
  'std.ai_errors',
  'std.ai_latency_p50_ms',
  'std.ai_latency_p95_ms',
]);

export const MANIFEST: Manifest = {
  contractVersion: CONTRACT_VERSION,
  app: { id: 'evo-ai', name: 'Evo AI' },
  sections: [
    {
      title: 'Usuarios',
      tab: 'users',
      metrics: [
        'users.total',
        'users.new',
        'std.active_1d',
        'std.active_7d',
        'std.active_30d',
        'users.onboarded',
        'users.by_provider',
      ],
    },
    { title: 'Suscripciones', tab: 'users', metrics: ['subs.paid', 'subs.conversion'] },
    {
      title: 'Costo y uso',
      tab: 'ai',
      metrics: ['std.ai_cost_usd', 'std.ai_calls', 'ai.credits', 'std.ai_tokens', 'std.ai_errors'],
    },
    {
      title: 'Progreso',
      metrics: [
        'missions.completed',
        'checkins.done',
        'goals.new',
        'goals.active',
        'progress.streaks',
      ],
    },
    { title: 'Salud', metrics: ['std.errors', 'std.errors_fatal'] },
  ],
  metrics: { ...STANDARD_METRICS, ...APP_METRICS },
  highlights: [
    'users.total',
    'users.new',
    'std.active_7d',
    'subs.paid',
    'std.ai_cost_usd',
    'std.ai_calls',
    'missions.completed',
  ],
  capabilities: ['users'],
  labels: {
    plan_generation: 'Generar plan',
    plan_regeneration: 'Regenerar plan',
    morning_checkin: 'Check-in de la mañana',
    night_reflection: 'Reflexión de la noche',
    coach_message: 'Coach',
    weekly_summary: 'Resumen semanal',
    monthly_analysis: 'Análisis mensual',
    challenge_generation: 'Generar reto',
    speech_to_text: 'Voz a texto',
    email: 'Correo',
    google: 'Google',
    apple: 'Apple',
    pro: 'Pro',
    max: 'Max',
    morning: 'Mañana',
    night: 'Noche',
    ios: 'iOS',
    android: 'Android',
    web: 'Web',
  },
};

export function dayWindow(day: string): { startMs: number; endMs: number } {
  const startMs = Date.parse(`${day}T00:00:00Z`) + UTC_OFFSET_MS;
  return { startMs, endMs: startMs + DAY_MS };
}

export function dayKey(ms: number): string {
  return new Date(ms - UTC_OFFSET_MS).toISOString().slice(0, 10);
}

function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

type Row = Omit<MetricRow, 'day'>;

function withTotal(key: string, values: Map<string, number>): Row[] {
  let total = 0;
  const rows: Row[] = [];
  for (const [dim, value] of values) {
    total += value;
    rows.push({ key, dim, value });
  }
  return [{ key, value: total }, ...rows];
}

function add(map: Map<string, number>, dim: string, value: number) {
  map.set(dim, (map.get(dim) ?? 0) + value);
}

export function streakBucket(streak: number): string {
  if (streak <= 0) return '0';
  if (streak < 7) return '1-6';
  if (streak < 30) return '7-29';
  return '30+';
}

const PAID_STATUSES = new Set(['active', 'trialing']);

export function isPaid(
  subscription: Pick<Doc<'subscriptions'>, 'plan' | 'status' | 'currentPeriodEnd'>,
  at: number,
): boolean {
  return (
    subscription.plan !== 'free' &&
    PAID_STATUSES.has(subscription.status) &&
    (subscription.currentPeriodEnd === undefined || subscription.currentPeriodEnd > at)
  );
}

function isCountedUser(user: Doc<'users'>, at: number): boolean {
  return (
    user.createdAt < at &&
    !user.isAnonymous &&
    (user.deletedAt === undefined || user.deletedAt >= at)
  );
}

/**
 * Métricas de Evo AI para un día. Las tablas se leen completas: alcanza para el
 * volumen del MVP. Si crece, `aiUsage`, `checkIns` y `missions` necesitan un
 * índice por fecha.
 */
async function appRows(
  ctx: MutationCtx,
  window: { startMs: number; endMs: number },
): Promise<Row[]> {
  const { startMs, endMs } = window;
  const inWindow = (at: number | undefined) => at !== undefined && at >= startMs && at < endMs;

  const users = (await ctx.db.query('users').collect()).filter((user) =>
    isCountedUser(user, endMs),
  );
  const userIds = new Set(users.map((user) => user._id));
  const profiles = await ctx.db.query('profiles').collect();
  const onboarded = profiles.filter(
    (profile) => profile.onboardingCompleted && userIds.has(profile.userId),
  ).length;

  const subscriptions = await ctx.db.query('subscriptions').collect();
  const paid = subscriptions.filter(
    (subscription) => userIds.has(subscription.userId) && isPaid(subscription, endMs),
  );
  const paidByPlan = new Map<string, number>();
  for (const subscription of paid) add(paidByPlan, subscription.plan, 1);

  const aiUsage = await ctx.db.query('aiUsage').collect();
  const checkIns = await ctx.db.query('checkIns').collect();
  const missions = await ctx.db.query('missions').collect();

  const activeSince = (days: number) => {
    const since = endMs - days * DAY_MS;
    const active = new Set<string>();
    const touch = (userId: string, at: number | undefined) => {
      if (at !== undefined && at >= since && at < endMs) active.add(userId);
    };
    for (const row of aiUsage) touch(row.userId, row.createdAt);
    for (const row of checkIns) touch(row.userId, row.createdAt);
    for (const row of missions) touch(row.userId, row.completedAt);
    return active.size;
  };

  const calls = new Map<string, number>();
  const tokens = new Map<string, number>();
  const cost = new Map<string, number>();
  const errors = new Map<string, number>();
  const credits = new Map<string, number>();
  for (const row of aiUsage) {
    if (!inWindow(row.createdAt)) continue;
    add(calls, row.actionType, 1);
    add(tokens, row.actionType, row.inputTokenEstimate + row.outputTokenEstimate);
    add(cost, row.actionType, row.costEstimate);
    add(errors, row.actionType, row.status === 'failed' ? 1 : 0);
    if (row.status === 'succeeded') add(credits, row.actionType, row.creditCost);
  }

  const checkInsByType = new Map<string, number>();
  for (const row of checkIns) if (inWindow(row.createdAt)) add(checkInsByType, row.type, 1);

  const goals = await ctx.db.query('goals').collect();
  const progress = (await ctx.db.query('userProgress').collect()).filter((row) =>
    userIds.has(row.userId),
  );
  const streaks = new Map<string, number>();
  for (const row of progress) add(streaks, streakBucket(row.currentStreak), 1);

  return [
    { key: 'users.total', value: users.length },
    { key: 'users.new', value: users.filter((user) => inWindow(user.createdAt)).length },
    { key: 'users.onboarded', value: onboarded },
    ...withTotal(
      'users.by_provider',
      users.reduce((map, user) => (add(map, user.authProvider, 1), map), new Map<string, number>()),
    ),
    { key: 'std.active_1d', value: activeSince(1) },
    { key: 'std.active_7d', value: activeSince(7) },
    { key: 'std.active_30d', value: activeSince(30) },
    ...withTotal('subs.paid', paidByPlan),
    { key: 'subs.conversion', value: users.length === 0 ? 0 : (paid.length / users.length) * 100 },
    ...withTotal('std.ai_calls', calls),
    ...withTotal('std.ai_tokens', tokens),
    ...withTotal('std.ai_cost_usd', cost),
    ...withTotal('std.ai_errors', errors),
    ...withTotal('ai.credits', credits),
    {
      key: 'missions.completed',
      value: missions.filter((row) => inWindow(row.completedAt)).length,
    },
    ...withTotal('checkins.done', checkInsByType),
    { key: 'goals.new', value: goals.filter((row) => inWindow(row.createdAt)).length },
    {
      key: 'goals.active',
      value: goals.filter((row) => row.status === 'active' && row.createdAt < endMs).length,
    },
    ...withTotal('progress.streaks', streaks),
  ];
}

/** Recalcula la foto de un día (estándar del kit + Evo AI) y la reemplaza. */
export const rollupDay = internalMutation({
  args: { day: v.string() },
  handler: async (ctx, args) => {
    const window = dayWindow(args.day);
    const standard: Row[] = await ctx.runQuery(components.adminKit.rollup.standard, {
      day: args.day,
      ...window,
    });
    const rows = [
      ...standard.filter((row) => !REPLACED_STANDARD.has(row.key)),
      ...(await appRows(ctx, window)),
    ];
    await ctx.runMutation(components.adminKit.metrics.store, { day: args.day, rows });
    return { day: args.day, rows: rows.length };
  },
});

/** Hoy (parcial) y ayer (cerrado). Lo corre el cron cada hora. */
export const rollupRecent = internalMutation({
  args: {},
  handler: async (ctx) => {
    const today = dayKey(Date.now());
    await ctx.scheduler.runAfter(0, internal.adminAdapter.rollupDay, { day: addDays(today, -1) });
    await ctx.scheduler.runAfter(0, internal.adminAdapter.rollupDay, { day: today });
  },
});

/** Reconstruye los últimos `days` días (hasta 90). */
export const backfill = internalMutation({
  args: { days: v.number() },
  handler: async (ctx, args) => {
    const days = Math.min(Math.max(1, Math.floor(args.days)), MAX_BACKFILL_DAYS);
    const today = dayKey(Date.now());
    for (let offset = 0; offset < days; offset++) {
      await ctx.scheduler.runAfter(0, internal.adminAdapter.rollupDay, {
        day: addDays(today, -offset),
      });
    }
    return { scheduled: days };
  },
});

/** Cuentas de la más nueva a la más vieja; con `q` busca en correo y nombre. */
export const listUsers = internalQuery({
  args: { q: v.string(), cursor: v.optional(v.string()), limit: v.number() },
  handler: async (ctx, args): Promise<UsersPage> => {
    const limit = Math.min(Math.max(1, Math.floor(args.limit)), 100);
    const visible = (user: Doc<'users'>) => !user.isAnonymous && user.deletedAt === undefined;
    let rows: Doc<'users'>[];
    let nextCursor: string | undefined;
    const needle = args.q.trim().toLowerCase();
    if (needle) {
      const scanned = await ctx.db.query('users').order('desc').take(USERS_SEARCH_SCAN);
      rows = scanned
        .filter(
          (user) =>
            visible(user) &&
            (user.email.toLowerCase().includes(needle) || user.name.toLowerCase().includes(needle)),
        )
        .slice(0, limit);
    } else {
      const page = await ctx.db
        .query('users')
        .order('desc')
        .paginate({ cursor: args.cursor ?? null, numItems: limit });
      rows = page.page.filter(visible);
      nextCursor = page.isDone ? undefined : page.continueCursor;
    }

    const now = Date.now();
    const users: AdminUser[] = await Promise.all(
      rows.map(async (user) => {
        const subscriptions = await ctx.db
          .query('subscriptions')
          .withIndex('by_userId', (q) => q.eq('userId', user._id))
          .collect();
        const usage = await ctx.db
          .query('aiUsage')
          .withIndex('by_userId', (q) => q.eq('userId', user._id))
          .collect();
        const aiUsage: Record<string, number> = {};
        let last = 0;
        for (const row of usage) {
          if (row.status !== 'succeeded') continue;
          aiUsage[row.actionType] = (aiUsage[row.actionType] ?? 0) + 1;
          last = Math.max(last, row.createdAt);
        }
        return {
          id: user._id,
          email: user.email,
          name: user.name,
          createdAt: user.createdAt,
          isPro: subscriptions.some((subscription) => isPaid(subscription, now)),
          ...(last ? { lastAiDay: dayKey(last) } : {}),
          aiUsage,
        };
      }),
    );
    return { users, ...(nextCursor ? { nextCursor } : {}) };
  },
});

/** Purga del kit: eventos, errores, contadores y llamadas de más de 90 días. */
export const purgeOld = internalMutation({
  args: {},
  handler: async (ctx) => {
    await ctx.runMutation(components.adminKit.events.purgeOld, { retentionDays: 90 });
    await ctx.runMutation(components.adminKit.aiCalls.purgeOld, { retentionDays: 90 });
  },
});

export const adminHttp = httpAction(async (ctx, request) =>
  handleAdminRequest(request, {
    token: process.env.ADMIN_API_TOKEN,
    manifest: MANIFEST,
    readMetrics: (query) => ctx.runQuery(components.adminKit.metrics.read, query),
    readErrors: (limit) => ctx.runQuery(components.adminKit.events.recentErrors, { limit }),
    readUsers: (query) => ctx.runQuery(internal.adminAdapter.listUsers, query),
  }),
);
