import { resolveAuthRedirect } from './authRedirectService';

describe('resolveAuthRedirect', () => {
  it('allows only the exact native callback', () => {
    expect(resolveAuthRedirect('evoai://auth/callback', undefined)).toBe('evoai://auth/callback');
    expect(() => resolveAuthRedirect('evoai://attacker/callback', 'https://evo-ai.app')).toThrow(
      'OAuth redirect is not allowed.',
    );
  });

  it('allows relative and same-origin site destinations', () => {
    expect(resolveAuthRedirect('/dashboard', 'https://evo-ai.app')).toBe(
      'https://evo-ai.app/dashboard',
    );
    expect(resolveAuthRedirect('https://evo-ai.app/profile', 'https://evo-ai.app')).toBe(
      'https://evo-ai.app/profile',
    );
  });

  it('rejects external and lookalike destinations', () => {
    expect(() =>
      resolveAuthRedirect('https://attacker.test/callback', 'https://evo-ai.app'),
    ).toThrow('OAuth redirect is not allowed.');
    expect(() =>
      resolveAuthRedirect('https://evo-ai.app.attacker.test', 'https://evo-ai.app'),
    ).toThrow('OAuth redirect is not allowed.');
    expect(() =>
      resolveAuthRedirect('https://user:password@evo-ai.app/profile', 'https://evo-ai.app'),
    ).toThrow('OAuth redirect is not allowed.');
  });

  it('requires HTTPS outside local development', () => {
    expect(resolveAuthRedirect('/callback', 'http://localhost:3000')).toBe(
      'http://localhost:3000/callback',
    );
    expect(() => resolveAuthRedirect('/callback', 'http://evo-ai.app')).toThrow(
      'SITE_URL must use HTTPS outside local development.',
    );
  });
});
