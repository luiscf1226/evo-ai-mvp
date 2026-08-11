import Apple, { type AppleProfile } from '@auth/core/providers/apple';
import { Password } from '@convex-dev/auth/providers/Password';
import { convexAuth, type ConvexAuthConfig } from '@convex-dev/auth/server';

import { ResendOTP, ResendOTPPasswordReset } from './authEmail';
import { resolveAuthRedirect } from './services/authRedirectService';
import { createOrUpdateAuthUser } from './services/authUserService';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const passwordProvider = Password({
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
});

function appleProvider() {
  const clientId = process.env.AUTH_APPLE_ID?.trim();
  const clientSecret = process.env.AUTH_APPLE_SECRET?.trim();
  if ((clientId && !clientSecret) || (!clientId && clientSecret)) {
    throw new Error('Apple authentication configuration is incomplete.');
  }
  if (!clientId || !clientSecret) return null;

  return Apple({
    clientId,
    clientSecret,
    allowDangerousEmailAccountLinking: false,
    profile(profile: AppleProfile) {
      const appleName = profile.user
        ? `${profile.user.name.firstName} ${profile.user.name.lastName}`.trim()
        : null;
      return {
        id: profile.sub,
        name: appleName,
        email: profile.email,
        image: null,
        emailVerified: profile.email_verified === true || profile.email_verified === 'true',
      };
    },
  });
}

const configuredAppleProvider = appleProvider();
const providers: ConvexAuthConfig['providers'] = [
  passwordProvider,
  ...(configuredAppleProvider ? [configuredAppleProvider] : []),
];

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers,
  callbacks: {
    createOrUpdateUser: createOrUpdateAuthUser,
    async redirect({ redirectTo }) {
      return resolveAuthRedirect(redirectTo, process.env.SITE_URL);
    },
  },
});
