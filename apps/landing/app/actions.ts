'use server';

import { ConvexHttpClient } from 'convex/browser';

import type { WaitlistState } from '@/lib/waitlist';
import { api } from '../../../convex/_generated/api';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function joinWaitlist(
  _previousState: WaitlistState,
  formData: FormData,
): Promise<WaitlistState> {
  const emailValue = formData.get('email');
  const consent = formData.get('consent') === 'on';
  const honeypot = formData.get('website');

  if (typeof honeypot === 'string' && honeypot.length > 0) {
    return {
      status: 'success',
      message: '¡Listo! Te enviaremos un correo con el enlace para la beta.',
    };
  }

  if (typeof emailValue !== 'string' || emailValue.length > 254 || !consent) {
    return { status: 'error', message: 'Revisa tu correo y acepta recibir novedades.' };
  }

  const email = emailValue.trim().toLowerCase();
  if (!emailPattern.test(email)) {
    return { status: 'error', message: 'Escribe un correo válido para continuar.' };
  }

  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL || process.env.EXPO_PUBLIC_CONVEX_URL;
  if (!convexUrl) {
    console.error('waitlist_signup_failed: missing Convex URL');
    return { status: 'error', message: 'No pudimos registrarte ahora. Inténtalo de nuevo.' };
  }

  try {
    const convex = new ConvexHttpClient(convexUrl);
    await convex.mutation(api.waitlist.join, { email, consent: true });
    return {
      status: 'success',
      message: '¡Estás dentro! Te enviaremos un correo con el enlace para la beta.',
    };
  } catch {
    console.error('waitlist_signup_failed');
    return { status: 'error', message: 'No pudimos registrarte ahora. Inténtalo de nuevo.' };
  }
}
