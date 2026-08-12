type GrowthArea = 'health_wellness' | 'career_studies' | 'relationships_social' | 'personal_growth';

type RewardSource = 'mission' | 'morning_checkin' | 'night_reflection' | 'challenge';

export type AnalyticsEventMap = {
  signup_completed: { method: 'password' };
  social_auth: {
    provider: 'apple';
    outcome: 'started' | 'succeeded' | 'cancelled' | 'failed';
  };
  onboarding_started: { resumed: boolean };
  area_selected: { area: GrowthArea; selected: boolean };
  goal_submitted: { area_count: number };
  plan_generated: { generation_kind: 'initial' | 'regeneration'; mission_count: number };
  plan_accepted: { mission_count: number };
  home_viewed: { mission_count: number };
  pet_tapped: Record<string, never>;
  mission_completed: { difficulty: 'easy' | 'medium' | 'hard' };
  mission_created: { source: 'quick_todo' | 'quick_todo_voice' };
  mission_moved: { destination: 'tomorrow' };
  xp_earned: { amount: number; source: RewardSource };
  coins_earned: { amount: number; source: RewardSource };
  level_up: { level: number };
  item_unlocked: { target: 'avatar' | 'pet' };
  morning_checkin_completed: {
    accepted_adjustment_count: number;
    available_minutes: number;
    energy: number;
    mood: number;
  };
  night_reflection_completed: {
    completed_count: number;
    moved_count: number;
    simplified_count: number;
  };
  paywall_viewed: {
    source: 'profile' | 'plan_item' | 'ai_limit' | 'checkin_limit' | 'friend_challenge';
  };
  subscription_started: { plan: 'pro' | 'max' };
  friend_added: { source: 'request_accepted' };
  challenge_started: { source: 'created' | 'joined' };
  feedback_submitted: { category: 'bug' | 'idea' | 'confusing' | 'other' };
  password_reset_requested: Record<string, never>;
  reminder_permission_result: {
    permission: 'granted' | 'denied' | 'undetermined' | 'unavailable';
    scheduled_count: number;
  };
  voice_permission_result: { permission: 'granted' | 'denied' | 'unavailable' };
  voice_recording_started: { flow: 'todo' | 'response' };
  voice_auto_submitted: { flow: 'todo' | 'response' };
  voice_submission_undone: { flow: 'todo' };
  voice_submission_edited: { flow: 'todo' };
  voice_failed: { flow: 'todo' | 'response'; reason: 'empty' | 'low_confidence' | 'recognition' };
};

export type AnalyticsEventName = keyof AnalyticsEventMap;
export type ObservabilityOperation =
  | 'authentication'
  | 'onboarding_save'
  | 'plan_generation'
  | 'plan_activation'
  | 'home_render'
  | 'calendar_render'
  | 'mission_update'
  | 'mission_create'
  | 'mission_reminder_setup'
  | 'morning_checkin'
  | 'night_reflection'
  | 'friend_update'
  | 'challenge_update'
  | 'coach_render'
  | 'progress_render'
  | 'profile_render'
  | 'customization_render'
  | 'notification_settings_render'
  | 'privacy_settings_render'
  | 'help_feedback_render'
  | 'paywall_render';

export type AnalyticsTransport = {
  capture: (event: string, properties: Record<string, string | number | boolean>) => void;
  captureException: (error: Error, properties: Record<string, string | number | boolean>) => void;
};

type Validator = (value: unknown) => value is string | number | boolean;
type EventSchema = Record<string, Validator>;

const stringEnum =
  <T extends string>(values: readonly T[]): Validator =>
  (value): value is T =>
    typeof value === 'string' && values.includes(value as T);
const booleanValue: Validator = (value): value is boolean => typeof value === 'boolean';
const boundedInteger =
  (minimum: number, maximum: number): Validator =>
  (value): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= minimum && value <= maximum;

const rewardSources = ['mission', 'morning_checkin', 'night_reflection', 'challenge'] as const;

const eventSchemas: { [K in AnalyticsEventName]: EventSchema } = {
  signup_completed: { method: stringEnum(['password']) },
  social_auth: {
    provider: stringEnum(['apple']),
    outcome: stringEnum(['started', 'succeeded', 'cancelled', 'failed']),
  },
  onboarding_started: { resumed: booleanValue },
  area_selected: {
    area: stringEnum([
      'health_wellness',
      'career_studies',
      'relationships_social',
      'personal_growth',
    ]),
    selected: booleanValue,
  },
  goal_submitted: { area_count: boundedInteger(1, 4) },
  plan_generated: {
    generation_kind: stringEnum(['initial', 'regeneration']),
    mission_count: boundedInteger(0, 20),
  },
  plan_accepted: { mission_count: boundedInteger(0, 20) },
  home_viewed: { mission_count: boundedInteger(0, 20) },
  pet_tapped: {},
  mission_completed: { difficulty: stringEnum(['easy', 'medium', 'hard']) },
  mission_created: { source: stringEnum(['quick_todo', 'quick_todo_voice']) },
  mission_moved: { destination: stringEnum(['tomorrow']) },
  xp_earned: { amount: boundedInteger(0, 100_000), source: stringEnum(rewardSources) },
  coins_earned: { amount: boundedInteger(0, 100_000), source: stringEnum(rewardSources) },
  level_up: { level: boundedInteger(1, 10_000) },
  item_unlocked: { target: stringEnum(['avatar', 'pet']) },
  morning_checkin_completed: {
    accepted_adjustment_count: boundedInteger(0, 20),
    available_minutes: boundedInteger(0, 1_440),
    energy: boundedInteger(1, 5),
    mood: boundedInteger(1, 5),
  },
  night_reflection_completed: {
    completed_count: boundedInteger(0, 20),
    moved_count: boundedInteger(0, 20),
    simplified_count: boundedInteger(0, 20),
  },
  paywall_viewed: {
    source: stringEnum(['profile', 'plan_item', 'ai_limit', 'checkin_limit', 'friend_challenge']),
  },
  subscription_started: { plan: stringEnum(['pro', 'max']) },
  friend_added: { source: stringEnum(['request_accepted']) },
  challenge_started: { source: stringEnum(['created', 'joined']) },
  feedback_submitted: {
    category: stringEnum(['bug', 'idea', 'confusing', 'other']),
  },
  password_reset_requested: {},
  reminder_permission_result: {
    permission: stringEnum(['granted', 'denied', 'undetermined', 'unavailable']),
    scheduled_count: boundedInteger(0, 10),
  },
  voice_permission_result: { permission: stringEnum(['granted', 'denied', 'unavailable']) },
  voice_recording_started: { flow: stringEnum(['todo', 'response']) },
  voice_auto_submitted: { flow: stringEnum(['todo', 'response']) },
  voice_submission_undone: { flow: stringEnum(['todo']) },
  voice_submission_edited: { flow: stringEnum(['todo']) },
  voice_failed: {
    flow: stringEnum(['todo', 'response']),
    reason: stringEnum(['empty', 'low_confidence', 'recognition']),
  },
};

let transport: AnalyticsTransport | null = null;

export function setObservabilityTransport(nextTransport: AnalyticsTransport | null) {
  transport = nextTransport;
}

export function sanitizeEventProperties(
  event: AnalyticsEventName,
  properties: unknown,
): Record<string, string | number | boolean> | null {
  if (!properties || typeof properties !== 'object' || Array.isArray(properties)) return null;

  const input = properties as Record<string, unknown>;
  const sanitized: Record<string, string | number | boolean> = {};

  for (const [key, validator] of Object.entries(eventSchemas[event])) {
    const value = input[key];
    if (!validator(value)) return null;
    sanitized[key] = value;
  }

  return sanitized;
}

export function trackEvent<K extends AnalyticsEventName>(
  event: K,
  properties: AnalyticsEventMap[K],
) {
  const sanitized = sanitizeEventProperties(event, properties);
  if (!sanitized) return;
  transport?.capture(event, sanitized);
}

/** Error constructor/class names never carry user text, so this is the one detail from a caught error safe to keep. */
const errorNamePattern = /^[A-Za-z0-9 _.-]{1,60}$/;

/**
 * Reports that `operation` failed without the caught error's message or
 * stack, which may echo back private user text (a goal, a reflection, a
 * coach message). `errorName` is the one exception: an error's constructor
 * name (`RangeError`, `TypeError`, a custom class) is never user-authored,
 * and knowing it is often enough to tell "bad input data" apart from
 * "network dropped" apart from "native module missing" without ever seeing
 * the message itself.
 */
export function reportError(operation: ObservabilityOperation, errorName?: string) {
  const safeError = new Error(`Observed operation failed: ${operation}`);
  safeError.name = 'ObservedApplicationError';
  const properties: Record<string, string> = { operation };
  if (errorName && errorNamePattern.test(errorName)) {
    properties.error_name = errorName;
  }
  transport?.captureException(safeError, properties);
}
