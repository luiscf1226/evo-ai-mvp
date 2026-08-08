import type { ImageSource } from 'expo-image';

/** Visual Orbit states backed by transparent PNG cutouts in `assets/mvp/`. */
export type OrbitMood =
  'idle' | 'greeting' | 'thinking' | 'celebration' | 'encouragement' | 'sleepy';

/** Backend pet mood stored on `petStates.mood` — unchanged by this mapping layer. */
export type BackendPetMood = 'calm' | 'happy' | 'proud' | 'focused' | 'concerned' | 'sleepy';

export const ORBIT_MOOD_ASSETS: Record<OrbitMood, ImageSource> = {
  idle: require('@/assets/mvp/pet-idle.png'),
  greeting: require('@/assets/mvp/pet-greeting.png'),
  thinking: require('@/assets/mvp/pet-thinking.png'),
  celebration: require('@/assets/mvp/pet-celebration.png'),
  encouragement: require('@/assets/mvp/pet-encouragement.png'),
  sleepy: require('@/assets/mvp/pet-sleepy.png'),
};

const ORBIT_MOOD_LABELS: Record<OrbitMood, string> = {
  idle: 'Orbit en calma, listo para acompañarte',
  greeting: 'Orbit te saluda',
  thinking: 'Orbit está pensando',
  celebration: 'Orbit celebra contigo',
  encouragement: 'Orbit te anima con suavidad',
  sleepy: 'Orbit en modo reflexión nocturna',
};

const BACKEND_MOOD_TO_ORBIT: Record<BackendPetMood, OrbitMood> = {
  calm: 'idle',
  happy: 'idle',
  proud: 'celebration',
  focused: 'thinking',
  concerned: 'encouragement',
  sleepy: 'sleepy',
};

export function getOrbitMoodAsset(mood: OrbitMood): ImageSource {
  return ORBIT_MOOD_ASSETS[mood];
}

export function getOrbitMoodAccessibilityLabel(mood: OrbitMood): string {
  return ORBIT_MOOD_LABELS[mood];
}

export function mapBackendMoodToOrbitMood(backendMood: BackendPetMood): OrbitMood {
  return BACKEND_MOOD_TO_ORBIT[backendMood];
}

type ResolveHomeOrbitMoodInput = {
  backendMood: BackendPetMood;
  /** User just completed a mission and sees celebration feedback. */
  celebrating: boolean;
  hasMissions: boolean;
};

/** Home hero mood: celebration on success or when all missions are done; otherwise idle/backend fallback. */
export function resolveHomeOrbitMood({
  backendMood,
  celebrating,
  hasMissions,
}: ResolveHomeOrbitMoodInput): OrbitMood {
  if (celebrating || !hasMissions) return 'celebration';
  return mapBackendMoodToOrbitMood(backendMood);
}

type ResolveMorningCheckInOrbitMoodInput = {
  /** Self-reported mood scale (1–5). Values ≤2 map to encouragement. */
  reportedMood: number;
};

export function resolveMorningCheckInOrbitMood({
  reportedMood,
}: ResolveMorningCheckInOrbitMoodInput): OrbitMood {
  return reportedMood <= 2 ? 'encouragement' : 'greeting';
}

export function resolveCoachOrbitMood(thinking: boolean): OrbitMood {
  return thinking ? 'thinking' : 'idle';
}
