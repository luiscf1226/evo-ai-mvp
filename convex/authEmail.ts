import Resend from '@auth/core/providers/resend';
import { RandomReader, generateRandomString } from '@oslojs/crypto/random';
import { Resend as ResendAPI } from 'resend';

function generateNumericToken() {
  const random: RandomReader = {
    read(bytes) {
      // Narrow for TS lib.dom / ArrayBufferView variance across toolchains.
      crypto.getRandomValues(bytes as unknown as Uint8Array<ArrayBuffer>);
    },
  };
  return generateRandomString(random, '0123456789', 8);
}

function emailFromAddress() {
  return process.env.AUTH_EMAIL_FROM?.trim() || 'Evo AI <onboarding@resend.dev>';
}

function brevoSender(from: string) {
  const match = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return match ? { name: match[1]!.trim(), email: match[2]!.trim() } : { email: from };
}

async function sendAuthEmail(args: {
  email: string;
  apiKey: string | undefined;
  subject: string;
  text: string;
}) {
  const brevoApiKey = process.env.BREVO_API_KEY?.trim();
  if (!brevoApiKey && !args.apiKey) {
    // Local/dev without a transactional provider: keep the Auth flow usable.
    console.info(`[auth-email] ${args.subject} → ${args.email}`);
    console.info(`[auth-email] ${args.text}`);
    return;
  }

  if (brevoApiKey) {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoApiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: brevoSender(emailFromAddress()),
        to: [{ email: args.email }],
        subject: args.subject,
        textContent: args.text,
      }),
    });

    if (!response.ok) {
      throw new Error('Could not send authentication email.');
    }
    return;
  }

  const resend = new ResendAPI(args.apiKey!);
  const { error } = await resend.emails.send({
    from: emailFromAddress(),
    to: [args.email],
    subject: args.subject,
    text: args.text,
  });

  if (error) {
    throw new Error('Could not send authentication email.');
  }
}

/** Email OTP provider used for sign-up / sign-in verification. */
export const ResendOTP = Resend({
  id: 'resend-otp',
  apiKey: process.env.AUTH_RESEND_KEY,
  async generateVerificationToken() {
    return generateNumericToken();
  },
  async sendVerificationRequest({ identifier: email, provider, token }) {
    await sendAuthEmail({
      email,
      apiKey: provider.apiKey,
      subject: 'Verifica tu correo en Evo AI',
      text: `Tu código de verificación de Evo AI es ${token}. Caduca pronto y es de un solo uso.`,
    });
  },
});

/** Email OTP provider used for password-reset codes. */
export const ResendOTPPasswordReset = Resend({
  id: 'resend-otp-password-reset',
  apiKey: process.env.AUTH_RESEND_KEY,
  async generateVerificationToken() {
    return generateNumericToken();
  },
  async sendVerificationRequest({ identifier: email, provider, token }) {
    await sendAuthEmail({
      email,
      apiKey: provider.apiKey,
      subject: 'Restablece tu contraseña en Evo AI',
      text: `Tu código para restablecer la contraseña en Evo AI es ${token}. Caduca pronto y es de un solo uso.`,
    });
  },
});
