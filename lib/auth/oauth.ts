import * as WebBrowser from 'expo-web-browser';

import { NATIVE_AUTH_CALLBACK_URL, type SocialAuthProvider } from './oauth-contract';
import { withTimeout } from '../network/with-timeout';

const OAUTH_SERVER_TIMEOUT_MS = 25_000;
const OAUTH_CODE_PATTERN = /^\d{8}$/;

export type OAuthSignIn = (
  provider: string,
  params: { redirectTo: string } | { code: string },
) => Promise<{ signingIn: boolean; redirect?: URL }>;

type OAuthDependencies = {
  openAuthSession: typeof WebBrowser.openAuthSessionAsync;
};

const defaultDependencies: OAuthDependencies = {
  openAuthSession: WebBrowser.openAuthSessionAsync,
};

export class OAuthFlowError extends Error {
  constructor() {
    super('OAuth flow could not be completed.');
    this.name = 'OAuthFlowError';
  }
}

export function callbackCode(callbackUrl: string) {
  let callback: URL;
  try {
    callback = new URL(callbackUrl);
  } catch {
    return null;
  }

  if (
    callback.protocol !== 'evoai:' ||
    callback.hostname !== 'auth' ||
    callback.pathname !== '/callback' ||
    callback.username ||
    callback.password ||
    callback.port
  ) {
    return null;
  }

  const codes = callback.searchParams.getAll('code');
  return codes.length === 1 && OAUTH_CODE_PATTERN.test(codes[0]!) ? codes[0]! : null;
}

/** Runs the provider OAuth flow without exposing provider tokens to the app. */
export async function startOAuthSignIn(
  provider: SocialAuthProvider,
  signIn: OAuthSignIn,
  dependencies: OAuthDependencies = defaultDependencies,
) {
  const started = await withTimeout(
    signIn(provider, { redirectTo: NATIVE_AUTH_CALLBACK_URL }),
    OAUTH_SERVER_TIMEOUT_MS,
  );
  if (
    !started.redirect ||
    started.redirect.protocol !== 'https:' ||
    started.redirect.username ||
    started.redirect.password
  ) {
    throw new OAuthFlowError();
  }

  const browserResult = await dependencies.openAuthSession(
    started.redirect.toString(),
    NATIVE_AUTH_CALLBACK_URL,
    { preferEphemeralSession: false },
  );
  if (browserResult.type === 'cancel' || browserResult.type === 'dismiss') return 'cancelled';
  if (browserResult.type !== 'success') throw new OAuthFlowError();

  const code = callbackCode(browserResult.url);
  if (!code) throw new OAuthFlowError();

  const completed = await withTimeout(signIn(provider, { code }), OAUTH_SERVER_TIMEOUT_MS);
  if (!completed.signingIn) throw new OAuthFlowError();
  return 'signedIn';
}
