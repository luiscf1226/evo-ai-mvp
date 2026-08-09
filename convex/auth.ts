import { Password } from '@convex-dev/auth/providers/Password';
import { convexAuth } from '@convex-dev/auth/server';

import { ResendOTP, ResendOTPPasswordReset } from './authEmail';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      profile(params) {
        const email = String(params.email ?? '')
          .trim()
          .toLowerCase();

        if (email.length > 254 || !emailPattern.test(email)) {
          throw new Error('Ingresa un correo electrónico válido.');
        }

        const isSignUp = params.flow === 'signUp';
        const name = String(params.name ?? '').trim();

        if (isSignUp && (name.length < 2 || name.length > 80)) {
          throw new Error('Tu nombre debe tener entre 2 y 80 caracteres.');
        }

        const now = Date.now();

        return {
          email,
          name: name || 'Explorador Evo',
          authProvider: 'email' as const,
          createdAt: now,
          updatedAt: now,
        };
      },
      validatePasswordRequirements(password) {
        if (password.length < 10 || password.length > 128) {
          throw new Error('La contraseña debe tener entre 10 y 128 caracteres.');
        }

        if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
          throw new Error('La contraseña debe incluir letras y al menos un número.');
        }
      },
      verify: ResendOTP,
      reset: ResendOTPPasswordReset,
    }),
  ],
});
