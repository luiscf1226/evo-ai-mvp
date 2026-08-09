import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import { action, internalQuery, mutation } from './_generated/server';
import { timingSafeEqual } from './lib/timingSafeEqual';

const feedbackCategoryValidator = v.union(
  v.literal('bug'),
  v.literal('idea'),
  v.literal('confusing'),
  v.literal('other'),
);

const platformValidator = v.union(
  v.literal('ios'),
  v.literal('android'),
  v.literal('web'),
  v.literal('unknown'),
);

const appEnvValidator = v.union(
  v.literal('development'),
  v.literal('preview'),
  v.literal('production'),
);

const MESSAGE_MAX_LENGTH = 500;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
const DUPLICATE_WINDOW_MS = 30_000;

function normalizeMessage(message: string | undefined) {
  if (message === undefined) return undefined;
  const normalized = message.trim().replace(/\s+/g, ' ');
  if (normalized.length === 0) return undefined;
  if (normalized.length > MESSAGE_MAX_LENGTH) {
    throw new ConvexError({ code: 'FEEDBACK_MESSAGE_TOO_LONG' });
  }
  return normalized;
}

/**
 * Authenticated feedback submission. Stores only category, optional bounded
 * message, and safe device metadata — never journal/coach content.
 */
export const submitFeedback = mutation({
  args: {
    category: feedbackCategoryValidator,
    message: v.optional(v.string()),
    appVersion: v.string(),
    platform: platformValidator,
    appEnv: appEnvValidator,
    clientRequestId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });

    const clientRequestId = args.clientRequestId.trim();
    if (clientRequestId.length < 8 || clientRequestId.length > 80) {
      throw new ConvexError({ code: 'INVALID_CLIENT_REQUEST_ID' });
    }

    const appVersion = args.appVersion.trim().slice(0, 40);
    if (appVersion.length < 1) {
      throw new ConvexError({ code: 'INVALID_APP_VERSION' });
    }

    const message = normalizeMessage(args.message);
    const now = Date.now();

    const existing = await ctx.db
      .query('feedbackReports')
      .withIndex('by_userId_and_clientRequestId', (q) =>
        q.eq('userId', userId).eq('clientRequestId', clientRequestId),
      )
      .unique();
    if (existing) {
      return { reportId: existing._id, createdAt: existing.createdAt, duplicate: true as const };
    }

    const recent = await ctx.db
      .query('feedbackReports')
      .withIndex('by_userId_and_createdAt', (q) =>
        q.eq('userId', userId).gte('createdAt', now - RATE_LIMIT_WINDOW_MS),
      )
      .collect();

    if (recent.length >= RATE_LIMIT_MAX) {
      throw new ConvexError({ code: 'FEEDBACK_RATE_LIMITED' });
    }

    const last = recent.sort((a, b) => b.createdAt - a.createdAt)[0];
    if (
      last &&
      now - last.createdAt < DUPLICATE_WINDOW_MS &&
      last.category === args.category &&
      (last.message ?? '') === (message ?? '')
    ) {
      return { reportId: last._id, createdAt: last.createdAt, duplicate: true as const };
    }

    const reportId = await ctx.db.insert('feedbackReports', {
      userId,
      category: args.category,
      message,
      appVersion,
      platform: args.platform,
      appEnv: args.appEnv,
      clientRequestId,
      createdAt: now,
    });

    return { reportId, createdAt: now, duplicate: false as const };
  },
});

export const listRecentForAdmin = internalQuery({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(args.limit ?? 100, 1), 500);
    const rows = await ctx.db
      .query('feedbackReports')
      .withIndex('by_createdAt')
      .order('desc')
      .take(limit);
    return rows.map((row) => ({
      _id: row._id,
      userId: row.userId,
      category: row.category,
      message: row.message,
      appVersion: row.appVersion,
      platform: row.platform,
      appEnv: row.appEnv,
      createdAt: row.createdAt,
    }));
  },
});

type FeedbackExportRow = {
  _id: string;
  userId: string;
  category: 'bug' | 'idea' | 'confusing' | 'other';
  message?: string;
  appVersion: string;
  platform: 'ios' | 'android' | 'web' | 'unknown';
  appEnv: 'development' | 'preview' | 'production';
  createdAt: number;
};

/**
 * Private admin export. Requires FEEDBACK_ADMIN_SECRET in the Convex environment.
 * There is no public query surface for feedback rows.
 */
export const exportFeedbackReports = action({
  args: {
    adminSecret: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<FeedbackExportRow[]> => {
    const expected = process.env.FEEDBACK_ADMIN_SECRET ?? '';
    if (!expected || !timingSafeEqual(args.adminSecret, expected)) {
      throw new ConvexError({ code: 'FEEDBACK_ADMIN_UNAUTHORIZED' });
    }
    return await ctx.runQuery(internal.feedback.listRecentForAdmin, {
      limit: args.limit,
    });
  },
});
