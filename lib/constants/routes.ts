/**
 * Central route constants for Evo AI.
 *
 * The route graph mirrors the 6-screen validation prototype
 * (`prototipo_6_pantallas_evo_ai.md`): Bienvenida, Setup, Plan IA, Home pet,
 * Progreso and Amigos/Perfil.
 *
 * Always navigate through these constants instead of hardcoding path strings,
 * so route groups can be renamed in a single place.
 */
export const ROUTES = {
  root: '/',

  auth: {
    /** Pantalla 1 - Bienvenida. */
    welcome: '/(auth)/welcome',
    signIn: '/(auth)/sign-in',
    /** Password-reset request + OTP verification. */
    forgotPassword: '/(auth)/forgot-password',
  },

  onboarding: {
    /** Pantalla 2 - Setup inicial: areas y objetivo. */
    setup: '/(onboarding)/setup',
    /** Pantalla 3 - Plan generado por IA. */
    planPreview: '/(onboarding)/plan-preview',
  },

  tabs: {
    /** Pantalla 4 - Home: Pet Mission Hub. */
    home: '/(tabs)',
    /** Pantalla 5 - Progreso, XP, coins y personalizacion. */
    progress: '/(tabs)/progress',
    /** Calendario nativo con agenda de misiones fechadas. */
    calendar: '/(tabs)/calendar',
    /** Vestidor de avatar y pet (desde Perfil / Progreso). */
    customization: '/(tabs)/customization',
    /** Pantalla 6a - Amigos y retos. */
    friends: '/(tabs)/friends',
    /** Pantalla 6b - Perfil. */
    profile: '/(tabs)/profile',
    /** Conversación breve con Evo desde Home. */
    coach: '/(tabs)/coach',
    /** Check-in guiado para ajustar el día. */
    morningCheckIn: '/(tabs)/morning-checkin',
    /** Reflexión privada para cerrar el día. */
    nightReflection: '/(tabs)/night-reflection',
    /** Preferencias y horarios de recordatorios. */
    notificationSettings: '/(tabs)/notification-settings',
    /** Visibilidad de perfil, leaderboard y eliminación de cuenta/datos. */
    privacySettings: '/(tabs)/privacy-settings',
    /** Help, feedback reports, and support contact. */
    helpFeedback: '/(tabs)/help-feedback',
    /** Comparación de planes Free/Pro/Max. */
    paywall: '/(tabs)/paywall',
  },
} as const;

/** Contextual reasons the paywall accepts, driving which upsell copy it shows. */
export type PaywallReason = 'ai-limit' | 'checkin-limit' | 'plan-item' | 'friend-challenge';

/** Builds the paywall path, optionally carrying a reason for contextual copy. */
export function paywallHref(reason?: PaywallReason) {
  return reason ? `${ROUTES.tabs.paywall}?reason=${reason}` : ROUTES.tabs.paywall;
}
