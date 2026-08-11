import { NATIVE_AUTH_CALLBACK_URL } from '../../lib/auth/oauth-contract';

function parseSiteUrl(siteUrl: string | undefined) {
  if (!siteUrl) throw new Error('SITE_URL is required for OAuth redirects.');

  const parsed = new URL(siteUrl);
  const isLocalHttp =
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
  if (parsed.protocol !== 'https:' && !isLocalHttp) {
    throw new Error('SITE_URL must use HTTPS outside local development.');
  }
  return parsed;
}

/** Allows only Evo's exact native callback or destinations on the configured site origin. */
export function resolveAuthRedirect(redirectTo: string, siteUrl: string | undefined) {
  if (redirectTo === NATIVE_AUTH_CALLBACK_URL) return NATIVE_AUTH_CALLBACK_URL;

  const site = parseSiteUrl(siteUrl);
  const destination = new URL(redirectTo, site);
  if (destination.origin !== site.origin || destination.username || destination.password) {
    throw new Error('OAuth redirect is not allowed.');
  }
  return destination.toString();
}
