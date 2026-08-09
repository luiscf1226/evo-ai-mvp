import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction, mutation } from './_generated/server';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function emailFromAddress() {
  return process.env.AUTH_EMAIL_FROM?.trim() || 'Evo AI <onboarding@resend.dev>';
}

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

    // Fire-and-forget welcome note; signup must succeed even if email delivery fails later.
    await ctx.scheduler.runAfter(0, internal.waitlist.sendWelcomeEmail, {
      email: normalizedEmail,
    });

    return { accepted: true as const };
  },
});

/** Friendly Spanish confirmation: beta invite link comes in a later email. */
export const sendWelcomeEmail = internalAction({
  args: {
    email: v.string(),
  },
  returns: v.null(),
  handler: async (_ctx, args) => {
    const subject = 'Estás en la lista de espera de Evo AI';
    const text = [
      '¡Hola!',
      '',
      'Gracias por unirte a la lista de espera de Evo AI.',
      'Pronto te enviaremos un correo con el enlace para acceder a la beta.',
      '',
      'Mientras tanto, prepárate para dar el siguiente paso.',
      '',
      '— El equipo de Evo AI',
    ].join('\n');

    const apiKey = process.env.AUTH_RESEND_KEY?.trim();
    if (!apiKey) {
      console.info(`[waitlist-email] ${subject} → ${args.email}`);
      console.info(`[waitlist-email] ${text}`);
      return null;
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: emailFromAddress(),
        to: [args.email],
        subject,
        text,
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.error('waitlist_welcome_email_failed', response.status, detail);
      throw new Error('WAITLIST_WELCOME_EMAIL_FAILED');
    }

    return null;
  },
});
