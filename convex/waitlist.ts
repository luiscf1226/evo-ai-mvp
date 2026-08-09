import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction, internalMutation, mutation } from './_generated/server';
import type { MutationCtx } from './_generated/server';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WAITLIST_RATE_LIMIT_WINDOW_MS = 60_000;
const WAITLIST_RATE_LIMIT_MAX = 20;

async function assertWaitlistSignupRateLimit(ctx: MutationCtx, now: number) {
  const recent = await ctx.db
    .query('waitlistSignups')
    .withIndex('by_createdAt', (query) =>
      query.gte('createdAt', now - WAITLIST_RATE_LIMIT_WINDOW_MS),
    )
    .collect();
  if (recent.length >= WAITLIST_RATE_LIMIT_MAX) {
    throw new Error('WAITLIST_RATE_LIMITED');
  }
}

function emailFromAddress() {
  return process.env.AUTH_EMAIL_FROM?.trim() || 'Evo AI <onboarding@resend.dev>';
}

function brevoSender(from: string) {
  const match = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return match ? { name: match[1]!.trim(), email: match[2]!.trim() } : { email: from };
}

const INVITE_SPACING_MS = 650;
const INVITE_BATCH_SIZE = 50;

function publicSiteUrl() {
  return (process.env.PUBLIC_SITE_URL?.trim() || 'https://evo.lcfapps.com').replace(/\/$/, '');
}

function inviteEmailContent() {
  const siteUrl = publicSiteUrl();
  const heroUrl = `${siteUrl}/email/evo-growth-path.jpg`;
  const momentumUrl = `${siteUrl}/email/evo-momentum.jpg`;
  const subject = 'Tu invitación a dar el siguiente paso con Evo AI ✨';
  const text = [
    '¡Hola!',
    '',
    'Te apuntaste para conocer Evo AI y hoy queremos invitarte a seguir construyendo esa mejor versión de ti.',
    'Evo convierte tus metas en acciones pequeñas, claras y posibles para hoy.',
    '',
    'Tu camino no tiene que ser perfecto. Solo necesita un siguiente paso.',
    '',
    `Descubre Evo AI: ${siteUrl}`,
    '',
    'Recibes este correo porque te uniste voluntariamente a la lista de espera de Evo AI.',
    '— El equipo de Evo AI',
  ].join('\n');

  const html = `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:0;background:#eef2f8;color:#0d1a35;font-family:Arial,Helvetica,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">Tu meta ya tiene un siguiente paso. Estamos felices de tenerte con nosotros.</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#eef2f8;">
      <tr><td align="center" style="padding:28px 12px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:640px;background:#ffffff;border-radius:24px;overflow:hidden;box-shadow:0 18px 48px rgba(13,26,53,.12);">
          <tr><td style="padding:24px 28px;background:#0d1a35;color:#ffffff;font-size:25px;font-weight:800;letter-spacing:-.6px;">Evo <span style="color:#52ddc0;">AI</span></td></tr>
          <tr><td><img src="${heroUrl}" width="640" alt="Un camino de pequeños pasos hacia un nuevo amanecer" style="display:block;width:100%;height:auto;border:0;" /></td></tr>
          <tr><td style="padding:34px 34px 10px;">
            <p style="margin:0 0 10px;color:#8158e8;font-size:13px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;">Tu invitación está aquí</p>
            <h1 style="margin:0 0 18px;color:#0d1a35;font-size:34px;line-height:1.12;letter-spacing:-1.2px;">Tu meta ya tiene un siguiente paso.</h1>
            <p style="margin:0 0 18px;color:#52617a;font-size:17px;line-height:1.65;">Te apuntaste para conocer Evo AI y hoy queremos invitarte a seguir construyendo esa mejor versión de ti.</p>
            <p style="margin:0;color:#52617a;font-size:17px;line-height:1.65;">Evo transforma una meta grande en acciones pequeñas, claras y posibles para hoy.</p>
          </td></tr>
          <tr><td style="padding:22px 34px 8px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
              <tr>
                <td width="32%" valign="top" style="padding:18px;background:#e6f1ff;border-radius:16px;color:#17294c;font-size:14px;line-height:1.45;"><strong style="display:block;margin-bottom:6px;color:#3785ec;">01 · Elige</strong>Define en quién te quieres convertir.</td>
                <td width="2%"></td>
                <td width="32%" valign="top" style="padding:18px;background:#dff9f3;border-radius:16px;color:#17294c;font-size:14px;line-height:1.45;"><strong style="display:block;margin-bottom:6px;color:#17a98c;">02 · Actúa</strong>Recibe un paso que sí cabe en tu día.</td>
                <td width="2%"></td>
                <td width="32%" valign="top" style="padding:18px;background:#eee8ff;border-radius:16px;color:#17294c;font-size:14px;line-height:1.45;"><strong style="display:block;margin-bottom:6px;color:#8158e8;">03 · Avanza</strong>Haz visible todo lo que vas logrando.</td>
              </tr>
            </table>
          </td></tr>
          <tr><td style="padding:26px 34px 8px;"><img src="${momentumUrl}" width="572" alt="Pequeños logros conectándose para crear un gran avance" style="display:block;width:100%;height:auto;border:0;border-radius:18px;" /></td></tr>
          <tr><td align="center" style="padding:26px 34px 36px;">
            <p style="margin:0 0 22px;color:#17294c;font-size:20px;line-height:1.45;font-weight:700;">No tienes que hacerlo perfecto.<br />Solo tienes que dar el siguiente paso.</p>
            <a href="${siteUrl}" style="display:inline-block;padding:16px 28px;background:#8158e8;color:#ffffff;text-decoration:none;border-radius:999px;font-size:16px;font-weight:800;">Conocer Evo AI →</a>
          </td></tr>
          <tr><td style="padding:22px 34px;background:#f7f8fb;color:#72809a;font-size:12px;line-height:1.55;text-align:center;">Recibes este correo porque te uniste voluntariamente a la lista de espera de Evo AI.<br />© 2026 Evo AI · Tu crecimiento, convertido en acción.</td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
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
      const shouldQueueInvite = !existing.inviteEmailSentAt && !existing.inviteEmailQueuedAt;
      await ctx.db.patch(existing._id, {
        consentedAt: now,
        updatedAt: now,
        ...(shouldQueueInvite ? { inviteEmailQueuedAt: now } : {}),
      });

      // Signups created before welcome emails were introduced have no delivery
      // timestamp. Retrying here lets those people receive the new message,
      // while already-delivered addresses remain idempotent.
      if (shouldQueueInvite) {
        await ctx.scheduler.runAfter(0, internal.waitlist.sendWelcomeEmail, {
          email: normalizedEmail,
        });
      }
      return { accepted: true as const };
    }

    await assertWaitlistSignupRateLimit(ctx, now);

    await ctx.db.insert('waitlistSignups', {
      normalizedEmail,
      consentedAt: now,
      source: 'launch_landing',
      locale: 'es',
      inviteEmailQueuedAt: now,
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
    const { subject, text, html } = inviteEmailContent();

    const brevoApiKey = process.env.BREVO_API_KEY?.trim();
    const resendApiKey = process.env.AUTH_RESEND_KEY?.trim();
    if (!brevoApiKey && !resendApiKey) {
      // Local/test deployments may intentionally omit transactional email.
      // Do not log recipient addresses or message contents.
      await _ctx.runMutation(internal.waitlist.releaseInviteClaim, { email: args.email });
      return null;
    }

    const response = brevoApiKey
      ? await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': brevoApiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sender: brevoSender(emailFromAddress()),
            to: [{ email: args.email }],
            subject,
            textContent: text,
            htmlContent: html,
          }),
        })
      : await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: emailFromAddress(),
            to: [args.email],
            subject,
            text,
            html,
          }),
        });

    if (!response.ok) {
      console.error('waitlist_welcome_email_failed', response.status);
      await _ctx.runMutation(internal.waitlist.releaseInviteClaim, { email: args.email });
      throw new Error('WAITLIST_WELCOME_EMAIL_FAILED');
    }

    await _ctx.runMutation(internal.waitlist.markWelcomeEmailSent, {
      email: args.email,
      sentAt: Date.now(),
    });

    return null;
  },
});

export const markWelcomeEmailSent = internalMutation({
  args: {
    email: v.string(),
    sentAt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const signup = await ctx.db
      .query('waitlistSignups')
      .withIndex('by_normalizedEmail', (query) => query.eq('normalizedEmail', args.email))
      .unique();

    if (signup && !signup.inviteEmailSentAt) {
      await ctx.db.patch(signup._id, {
        welcomeEmailSentAt: args.sentAt,
        inviteEmailSentAt: args.sentAt,
        inviteEmailQueuedAt: undefined,
        updatedAt: args.sentAt,
      });
    }

    return null;
  },
});

export const releaseInviteClaim = internalMutation({
  args: { email: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const signup = await ctx.db
      .query('waitlistSignups')
      .withIndex('by_normalizedEmail', (query) => query.eq('normalizedEmail', args.email))
      .unique();

    if (signup && !signup.inviteEmailSentAt) {
      await ctx.db.patch(signup._id, { inviteEmailQueuedAt: undefined, updatedAt: Date.now() });
    }
    return null;
  },
});

export const claimPendingInviteBatch = internalMutation({
  args: { limit: v.number() },
  returns: v.array(v.string()),
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(Math.floor(args.limit), 1), INVITE_BATCH_SIZE);
    const signups = await ctx.db.query('waitlistSignups').collect();
    const pending = signups
      .filter((signup) => !signup.inviteEmailSentAt && !signup.inviteEmailQueuedAt)
      .slice(0, limit);
    const claimedAt = Date.now();

    for (const signup of pending) {
      await ctx.db.patch(signup._id, { inviteEmailQueuedAt: claimedAt, updatedAt: claimedAt });
    }

    return pending.map((signup) => signup.normalizedEmail);
  },
});

/** One-time, idempotent production backfill for people already on the waitlist. */
export const inviteExistingSignups = internalAction({
  args: {},
  returns: v.object({ scheduled: v.number() }),
  handler: async (ctx) => {
    let scheduled = 0;

    while (true) {
      const emails: string[] = await ctx.runMutation(internal.waitlist.claimPendingInviteBatch, {
        limit: INVITE_BATCH_SIZE,
      });
      if (emails.length === 0) break;

      for (const email of emails) {
        await ctx.scheduler.runAfter(
          scheduled * INVITE_SPACING_MS,
          internal.waitlist.sendWelcomeEmail,
          {
            email,
          },
        );
        scheduled += 1;
      }

      if (emails.length < INVITE_BATCH_SIZE) break;
    }

    return { scheduled };
  },
});
