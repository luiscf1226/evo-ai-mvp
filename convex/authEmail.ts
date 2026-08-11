import Resend from '@auth/core/providers/resend';
import { RandomReader, generateRandomString } from '@oslojs/crypto/random';

import { sendAuthenticationEmail } from './services/authEmailService';

const OTP_MAX_AGE_SECONDS = 30 * 60;

function generateNumericToken() {
  const random: RandomReader = {
    read(bytes) {
      // Narrow for TS lib.dom / ArrayBufferView variance across toolchains.
      crypto.getRandomValues(bytes as unknown as Uint8Array<ArrayBuffer>);
    },
  };
  return generateRandomString(random, '0123456789', 8);
}

/** Email OTP provider used for sign-up / sign-in verification. */
export const ResendOTP = Resend({
  id: 'resend-otp',
  apiKey: process.env.AUTH_RESEND_KEY,
  maxAge: OTP_MAX_AGE_SECONDS,
  async generateVerificationToken() {
    return generateNumericToken();
  },
  async sendVerificationRequest({ identifier: email, provider, token }) {
    await sendAuthenticationEmail({
      email,
      resendApiKey: provider.apiKey,
      subject: 'Verifica tu correo en Evo AI',
      text: `Tu código de verificación de Evo AI es ${token}. Caduca en 30 minutos y es de un solo uso. Si solicitaste más de uno, utiliza el código del correo más reciente.`,
    });
  },
});

/** Email OTP provider used for password-reset codes. */
export const ResendOTPPasswordReset = Resend({
  id: 'resend-otp-password-reset',
  apiKey: process.env.AUTH_RESEND_KEY,
  maxAge: OTP_MAX_AGE_SECONDS,
  async generateVerificationToken() {
    return generateNumericToken();
  },
  async sendVerificationRequest({ identifier: email, provider, token }) {
    await sendAuthenticationEmail({
      email,
      resendApiKey: provider.apiKey,
      subject: 'Restablece tu contraseña en Evo AI',
      text: `Tu código para restablecer la contraseña en Evo AI es ${token}. Caduca en 30 minutos y es de un solo uso. Si solicitaste más de uno, utiliza el código del correo más reciente.`,
    });
  },
});
