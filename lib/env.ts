/**
 * Typed access to public environment variables.
 *
 * Expo inlines any variable prefixed with `EXPO_PUBLIC_` into the client bundle
 * at build time, so only non-secret values belong here. Server-side secrets
 * (AI provider keys, webhook secrets) live in the Convex deployment environment
 * and are never read from the app.
 *
 * Values come from `.env` (see `.env.example`). Because Expo inlines them, they
 * must be referenced as static `process.env.EXPO_PUBLIC_*` member expressions.
 */

const APP_ENVS = ['development', 'preview', 'production'] as const;

export type AppEnv = (typeof APP_ENVS)[number];

function readAppEnv(): AppEnv {
  const raw = process.env.EXPO_PUBLIC_APP_ENV;
  if (raw && (APP_ENVS as readonly string[]).includes(raw)) {
    return raw as AppEnv;
  }
  return 'development';
}

function readBooleanFlag(value: string | undefined) {
  return value?.trim().toLowerCase() === 'true';
}

export const env = {
  /** Which environment this bundle targets. Defaults to `development`. */
  appEnv: readAppEnv(),
  /** Public Convex deployment URL written by `npx convex dev`. */
  convexUrl: process.env.EXPO_PUBLIC_CONVEX_URL ?? '',
  /** Enables the iOS Apple OAuth button after the matching backend credentials are deployed. */
  appleAuthEnabled: readBooleanFlag(process.env.EXPO_PUBLIC_APPLE_AUTH_ENABLED),
  /** Public PostHog project token. Analytics is a no-op when omitted. */
  posthogApiKey: process.env.EXPO_PUBLIC_POSTHOG_API_KEY ?? '',
  /** PostHog ingestion host selected for the project's data region. */
  posthogHost: process.env.EXPO_PUBLIC_POSTHOG_HOST ?? '',
  /**
   * RevenueCat public Apple API key. Billing stays unavailable when blank —
   * never put a RevenueCat secret key in an EXPO_PUBLIC_* variable.
   */
  revenueCatIosApiKey: process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY ?? '',
  /** RevenueCat public Google API key. Billing stays unavailable when blank. */
  revenueCatAndroidApiKey: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY ?? '',
} as const;

export const isDevEnv = env.appEnv === 'development';

/**
 * Reads a required public variable, throwing a clear error when it is missing.
 * Use at the point of consumption so a missing value fails loudly instead of
 * silently sending requests to an empty URL.
 */
export function requireEnv<K extends keyof typeof env>(key: K): NonNullable<(typeof env)[K]> {
  const value = env[key];
  if (value === '' || value === undefined || value === null) {
    throw new Error(
      `Missing environment variable for "${String(key)}". Copy .env.example to .env and fill it in.`,
    );
  }
  return value as NonNullable<(typeof env)[K]>;
}
