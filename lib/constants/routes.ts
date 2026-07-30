/**
 * Central route constants for Evo AI.
 *
 * Always navigate through these constants instead of hardcoding path strings,
 * so route groups can be renamed in a single place.
 */
export const ROUTES = {
  root: '/',

  auth: {
    signIn: '/(auth)/sign-in',
  },

  onboarding: {
    welcome: '/(onboarding)/welcome',
  },

  tabs: {
    home: '/(tabs)',
    progress: '/(tabs)/progress',
    profile: '/(tabs)/profile',
  },
} as const;

/** Route group segment names, used by layouts and redirects. */
export const ROUTE_GROUPS = {
  auth: '(auth)',
  onboarding: '(onboarding)',
  tabs: '(tabs)',
} as const;
