'use client';

import { useActionState } from 'react';

import { joinWaitlist } from '@/app/actions';
import { initialWaitlistState } from '@/lib/waitlist';

export function WaitlistForm({ compact = false }: { compact?: boolean }) {
  const [state, formAction, pending] = useActionState(joinWaitlist, initialWaitlistState);

  return (
    <form action={formAction} className={compact ? 'waitlist waitlist--compact' : 'waitlist'}>
      <div className="waitlist__controls">
        <label className="sr-only" htmlFor={compact ? 'email-footer' : 'email-hero'}>
          Tu correo electrónico
        </label>
        <input
          autoComplete="email"
          id={compact ? 'email-footer' : 'email-hero'}
          inputMode="email"
          maxLength={254}
          name="email"
          placeholder="tu@email.com"
          required
          type="email"
        />
        <button disabled={pending} type="submit">
          <span>{pending ? 'Guardando…' : 'Quiero superar mis límites'}</span>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M5 12h13M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>

      <div className="honeypot" aria-hidden="true">
        <label htmlFor={compact ? 'website-footer' : 'website-hero'}>Sitio web</label>
        <input
          autoComplete="off"
          id={compact ? 'website-footer' : 'website-hero'}
          name="website"
          tabIndex={-1}
        />
      </div>

      <label className="consent">
        <input name="consent" required type="checkbox" />
        <span>
          Acepto recibir novedades de Evo AI. Puedo retirarme cuando quiera.{' '}
          <a href="/privacidad">Privacidad</a>
        </span>
      </label>

      <p aria-live="polite" className={`form-message form-message--${state.status}`} role="status">
        {state.message}
      </p>
    </form>
  );
}
