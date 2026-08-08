import { v } from 'convex/values';

import { mutation } from './_generated/server';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Public, idempotent signup boundary used by the launch landing. The server
 * action performs the first validation pass; this mutation deliberately
 * repeats it because public Convex functions must never trust their caller.
 */
export const join = mutation({
  args: {
    email: v.string(),
    consent: v.boolean(),
  },
  returns: v.object({ accepted: v.literal(true) }),
  handler: async (ctx, args) => {
    const normalizedEmail = args.email.trim().toLowerCase();

    if (!args.consent || normalizedEmail.length > 254 || !emailPattern.test(normalizedEmail)) {
      throw new Error('INVALID_WAITLIST_SIGNUP');
    }

    const now = Date.now();
    const existing = await ctx.db
      .query('waitlistSignups')
      .withIndex('by_normalizedEmail', (query) => query.eq('normalizedEmail', normalizedEmail))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, { consentedAt: now, updatedAt: now });
      return { accepted: true as const };
    }

    await ctx.db.insert('waitlistSignups', {
      normalizedEmail,
      consentedAt: now,
      source: 'launch_landing',
      locale: 'es',
      createdAt: now,
      updatedAt: now,
    });

    return { accepted: true as const };
  },
});
