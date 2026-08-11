import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';
import { authTables } from '@convex-dev/auth/server';

import {
  aiActionTypeValidator,
  catalogItemValidator,
  growthAreaTypeValidator,
  intensityLevelValidator,
  missionDifficultyValidator,
  missionImportanceValidator,
  missionReminderOffsetValidator,
  missionSourceValidator,
  missionStatusValidator,
  onboardingAvatarStyleValidator,
  onboardingPetStyleValidator,
  planValidator,
  profileVisibilityValidator,
  weekdayValidator,
} from './validators';

const goalStatusValidator = v.union(
  v.literal('draft'),
  v.literal('active'),
  v.literal('paused'),
  v.literal('completed'),
  v.literal('archived'),
);

const challengeStatusValidator = v.union(
  v.literal('draft'),
  v.literal('active'),
  v.literal('completed'),
  v.literal('cancelled'),
  v.literal('archived'),
);

export default defineSchema({
  ...authTables,

  users: defineTable({
    name: v.string(),
    image: v.optional(v.string()),
    email: v.string(),
    emailVerificationTime: v.optional(v.number()),
    phone: v.optional(v.string()),
    phoneVerificationTime: v.optional(v.number()),
    isAnonymous: v.optional(v.boolean()),
    authProvider: v.union(v.literal('email'), v.literal('google'), v.literal('apple')),
    externalAuthId: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    deletedAt: v.optional(v.number()),
  })
    .index('email', ['email'])
    .index('phone', ['phone'])
    .index('by_externalAuthId', ['externalAuthId']),

  waitlistSignups: defineTable({
    normalizedEmail: v.string(),
    consentedAt: v.number(),
    source: v.literal('launch_landing'),
    locale: v.literal('es'),
    welcomeEmailSentAt: v.optional(v.number()),
    inviteEmailQueuedAt: v.optional(v.number()),
    inviteEmailSentAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_normalizedEmail', ['normalizedEmail'])
    .index('by_createdAt', ['createdAt']),

  /**
   * In-app feedback reports. Never store coach messages, reflections, goals,
   * or other private journal content here — only the optional user-typed note.
   */
  feedbackReports: defineTable({
    userId: v.id('users'),
    category: v.union(
      v.literal('bug'),
      v.literal('idea'),
      v.literal('confusing'),
      v.literal('other'),
    ),
    message: v.optional(v.string()),
    appVersion: v.string(),
    platform: v.union(
      v.literal('ios'),
      v.literal('android'),
      v.literal('web'),
      v.literal('unknown'),
    ),
    appEnv: v.union(v.literal('development'), v.literal('preview'), v.literal('production')),
    clientRequestId: v.string(),
    createdAt: v.number(),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_and_createdAt', ['userId', 'createdAt'])
    .index('by_userId_and_clientRequestId', ['userId', 'clientRequestId'])
    .index('by_createdAt', ['createdAt']),

  profiles: defineTable({
    userId: v.id('users'),
    country: v.string(),
    timezone: v.string(),
    language: v.string(),
    availableDays: v.array(weekdayValidator),
    availableTimeWindows: v.array(
      v.object({
        day: weekdayValidator,
        startTime: v.string(),
        endTime: v.string(),
      }),
    ),
    intensityLevel: intensityLevelValidator,
    onboardingCompleted: v.boolean(),
    morningReminderTime: v.optional(v.string()),
    nightReminderTime: v.optional(v.string()),
    profileVisibility: v.optional(profileVisibilityValidator),
    leaderboardVisible: v.optional(v.boolean()),
    updatedAt: v.number(),
  }).index('by_userId', ['userId']),

  notificationPreferences: defineTable({
    userId: v.id('users'),
    enabled: v.boolean(),
    morningCheckIn: v.boolean(),
    pendingMissions: v.boolean(),
    nightReflection: v.boolean(),
    streakRisk: v.boolean(),
    rewardUnlocked: v.boolean(),
    weeklySummary: v.boolean(),
    /** Native mission reminders remain opt-in even when the master switch is on. */
    scheduledMissions: v.optional(v.boolean()),
    updatedAt: v.number(),
  }).index('by_userId', ['userId']),

  pushTokens: defineTable({
    userId: v.id('users'),
    token: v.string(),
    platform: v.union(v.literal('ios'), v.literal('android')),
    deviceName: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index('by_userId', ['userId'])
    .index('by_token', ['token']),

  /** Dedupe + daily spam caps for push reminder delivery (userId + type + local day). */
  notificationDeliveries: defineTable({
    userId: v.id('users'),
    type: v.union(
      v.literal('morning_checkin'),
      v.literal('pending_missions'),
      v.literal('night_reflection'),
      v.literal('streak_risk'),
      v.literal('reward_unlocked'),
      v.literal('weekly_summary'),
    ),
    dayKey: v.string(),
    createdAt: v.number(),
  })
    .index('by_userId_and_dayKey', ['userId', 'dayKey'])
    .index('by_userId_and_type_and_dayKey', ['userId', 'type', 'dayKey']),

  growthAreas: defineTable({
    userId: v.id('users'),
    type: growthAreaTypeValidator,
    title: v.string(),
    description: v.string(),
    isActive: v.boolean(),
    createdAt: v.number(),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_and_isActive', ['userId', 'isActive']),

  onboardingDrafts: defineTable({
    userId: v.id('users'),
    selectedAreaTypes: v.array(growthAreaTypeValidator),
    goalId: v.optional(v.id('goals')),
    currentStep: v.number(),
    petStyle: onboardingPetStyleValidator,
    avatarStyle: onboardingAvatarStyleValidator,
    updatedAt: v.number(),
  }).index('by_userId', ['userId']),

  planPreviews: defineTable({
    userId: v.id('users'),
    draftGoalId: v.id('goals'),
    requestId: v.string(),
    generationNumber: v.number(),
    generationType: v.union(v.literal('initial'), v.literal('regeneration')),
    goal: v.object({ title: v.string(), description: v.string() }),
    monthlyMilestone: v.object({ title: v.string(), description: v.string() }),
    weeklyMilestone: v.object({ title: v.string(), description: v.string() }),
    missions: v.array(
      v.object({
        title: v.string(),
        description: v.string(),
        estimatedMinutes: v.number(),
        difficulty: missionDifficultyValidator,
        importance: missionImportanceValidator,
        xpReward: v.number(),
        coinReward: v.number(),
      }),
    ),
    status: v.union(v.literal('ready'), v.literal('activated'), v.literal('superseded')),
    activatedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_and_requestId', ['userId', 'requestId'])
    .index('by_draftGoalId_and_status', ['draftGoalId', 'status'])
    .index('by_draftGoalId', ['draftGoalId']),

  goals: defineTable({
    userId: v.id('users'),
    areaId: v.id('growthAreas'),
    title: v.string(),
    description: v.string(),
    motivation: v.optional(v.string()),
    currentSituation: v.optional(v.string()),
    obstacles: v.array(v.string()),
    targetDate: v.optional(v.number()),
    status: goalStatusValidator,
    progressPercent: v.number(),
    priority: v.number(),
    createdByAI: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_and_status', ['userId', 'status'])
    .index('by_areaId_and_status', ['areaId', 'status']),

  milestones: defineTable({
    userId: v.id('users'),
    goalId: v.id('goals'),
    type: v.union(v.literal('monthly'), v.literal('weekly')),
    title: v.string(),
    description: v.string(),
    startDate: v.number(),
    endDate: v.number(),
    progressPercent: v.number(),
    status: v.union(
      v.literal('pending'),
      v.literal('active'),
      v.literal('completed'),
      v.literal('archived'),
    ),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_and_status', ['userId', 'status'])
    .index('by_goalId_and_startDate', ['goalId', 'startDate']),

  missions: defineTable({
    userId: v.id('users'),
    goalId: v.optional(v.id('goals')),
    milestoneId: v.optional(v.id('milestones')),
    challengeId: v.optional(v.id('challenges')),
    title: v.string(),
    description: v.string(),
    date: v.number(),
    scheduledAt: v.optional(v.number()),
    reminderOffsetMinutes: v.optional(missionReminderOffsetValidator),
    /** Increments whenever a timed mission reminder schedule changes. */
    scheduleVersion: v.optional(v.number()),
    estimatedMinutes: v.number(),
    difficulty: missionDifficultyValidator,
    importance: missionImportanceValidator,
    xpReward: v.number(),
    coinReward: v.number(),
    status: missionStatusValidator,
    source: missionSourceValidator,
    completedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_and_date', ['userId', 'date'])
    .index('by_userId_and_status_and_date', ['userId', 'status', 'date'])
    .index('by_status_and_date', ['status', 'date'])
    .index('by_goalId_and_date', ['goalId', 'date'])
    .index('by_milestoneId', ['milestoneId'])
    .index('by_challengeId_and_status', ['challengeId', 'status']),

  conversations: defineTable({
    userId: v.id('users'),
    type: v.union(
      v.literal('onboarding'),
      v.literal('morning_checkin'),
      v.literal('night_reflection'),
      v.literal('coach'),
      v.literal('weekly_review'),
    ),
    title: v.string(),
    summary: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_and_type', ['userId', 'type']),

  messages: defineTable({
    conversationId: v.id('conversations'),
    userId: v.id('users'),
    role: v.union(v.literal('user'), v.literal('assistant'), v.literal('system')),
    content: v.string(),
    createdAt: v.number(),
    tokenEstimate: v.optional(v.number()),
  })
    .index('by_userId', ['userId'])
    .index('by_conversationId', ['conversationId'])
    .index('by_conversationId_and_createdAt', ['conversationId', 'createdAt']),

  checkIns: defineTable({
    userId: v.id('users'),
    type: v.union(v.literal('morning'), v.literal('night')),
    date: v.number(),
    mood: v.optional(v.number()),
    energy: v.optional(v.number()),
    availableMinutes: v.optional(v.number()),
    priorityText: v.optional(v.string()),
    rawText: v.optional(v.string()),
    aiSummary: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_and_date', ['userId', 'date'])
    .index('by_userId_and_type_and_date', ['userId', 'type', 'date']),

  userProgress: defineTable({
    userId: v.id('users'),
    totalXp: v.number(),
    level: v.number(),
    currentStreak: v.number(),
    longestStreak: v.number(),
    weeklyXp: v.number(),
    monthlyXp: v.number(),
    coinBalance: v.number(),
    lastActivityDate: v.optional(v.number()),
    updatedAt: v.number(),
  }).index('by_userId', ['userId']),

  xpEvents: defineTable({
    userId: v.id('users'),
    sourceType: v.union(
      v.literal('mission'),
      v.literal('checkin'),
      v.literal('reflection'),
      v.literal('challenge'),
      v.literal('streak'),
      v.literal('goal'),
      v.literal('admin_adjustment'),
    ),
    sourceId: v.optional(
      v.union(
        v.id('missions'),
        v.id('checkIns'),
        v.id('conversations'),
        v.id('challenges'),
        v.id('goals'),
      ),
    ),
    amount: v.number(),
    description: v.string(),
    createdAt: v.number(),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_and_createdAt', ['userId', 'createdAt'])
    .index('by_userId_and_sourceType_and_createdAt', ['userId', 'sourceType', 'createdAt']),

  coinEvents: defineTable({
    userId: v.id('users'),
    requestId: v.optional(v.string()),
    sourceType: v.union(
      v.literal('mission'),
      v.literal('reflection'),
      v.literal('challenge'),
      v.literal('streak'),
      v.literal('catalog_purchase'),
      v.literal('refund'),
      v.literal('admin_adjustment'),
    ),
    sourceId: v.optional(
      v.union(v.id('missions'), v.id('checkIns'), v.id('challenges'), v.id('catalogItems')),
    ),
    amount: v.number(),
    direction: v.union(
      v.literal('earn'),
      v.literal('spend'),
      v.literal('refund'),
      v.literal('adjustment'),
    ),
    description: v.string(),
    createdAt: v.number(),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_and_createdAt', ['userId', 'createdAt'])
    .index('by_userId_and_requestId', ['userId', 'requestId'])
    .index('by_userId_and_direction_and_createdAt', ['userId', 'direction', 'createdAt']),

  avatarStates: defineTable({
    userId: v.id('users'),
    baseForm: v.string(),
    colorTheme: v.string(),
    equippedItems: v.array(v.id('catalogItems')),
    evolutionStage: v.number(),
    currentAura: v.optional(v.id('catalogItems')),
    updatedAt: v.number(),
  }).index('by_userId', ['userId']),

  petStates: defineTable({
    userId: v.id('users'),
    petType: v.string(),
    name: v.string(),
    mood: v.union(
      v.literal('calm'),
      v.literal('happy'),
      v.literal('proud'),
      v.literal('focused'),
      v.literal('concerned'),
      v.literal('sleepy'),
    ),
    evolutionStage: v.number(),
    equippedItems: v.array(v.id('catalogItems')),
    lastReaction: v.optional(v.string()),
    updatedAt: v.number(),
  }).index('by_userId', ['userId']),

  catalogItems: defineTable(catalogItemValidator)
    .index('by_slug', ['slug'])
    .index('by_targetType_and_isActive', ['targetType', 'isActive'])
    .index('by_planRequired_and_isActive', ['planRequired', 'isActive']),

  userInventory: defineTable({
    userId: v.id('users'),
    itemId: v.id('catalogItems'),
    unlockedAt: v.number(),
    unlockSource: v.union(
      v.literal('starter'),
      v.literal('plan'),
      v.literal('purchase'),
      v.literal('level'),
      v.literal('streak'),
      v.literal('challenge'),
      v.literal('goal'),
      v.literal('admin'),
    ),
    isEquipped: v.boolean(),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_and_itemId', ['userId', 'itemId'])
    .index('by_userId_and_isEquipped', ['userId', 'isEquipped']),

  subscriptions: defineTable({
    userId: v.id('users'),
    plan: planValidator,
    status: v.union(
      v.literal('active'),
      v.literal('trialing'),
      v.literal('past_due'),
      v.literal('cancelled'),
      v.literal('expired'),
    ),
    provider: v.union(
      v.literal('revenuecat'),
      v.literal('app_store'),
      v.literal('play_store'),
      v.literal('manual'),
    ),
    providerCustomerId: v.optional(v.string()),
    providerSubscriptionId: v.optional(v.string()),
    currentPeriodStart: v.optional(v.number()),
    currentPeriodEnd: v.optional(v.number()),
    updatedAt: v.number(),
    /** RevenueCat event id/timestamp last applied — guards webhook idempotency and ordering. */
    lastRevenueCatEventId: v.optional(v.string()),
    lastRevenueCatEventTimestampMs: v.optional(v.number()),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_and_status', ['userId', 'status'])
    .index('by_providerSubscriptionId', ['providerSubscriptionId']),

  aiUsage: defineTable({
    userId: v.id('users'),
    actionType: aiActionTypeValidator,
    status: v.union(v.literal('reserved'), v.literal('succeeded'), v.literal('failed')),
    creditCost: v.number(),
    requestId: v.optional(v.string()),
    goalId: v.optional(v.id('goals')),
    durationSeconds: v.optional(v.number()),
    modelUsed: v.string(),
    inputTokenEstimate: v.number(),
    outputTokenEstimate: v.number(),
    costEstimate: v.number(),
    errorCode: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_and_createdAt', ['userId', 'createdAt'])
    .index('by_userId_and_requestId', ['userId', 'requestId'])
    .index('by_userId_and_actionType_and_createdAt', ['userId', 'actionType', 'createdAt']),

  friendships: defineTable({
    requesterUserId: v.id('users'),
    receiverUserId: v.id('users'),
    status: v.union(
      v.literal('pending'),
      v.literal('accepted'),
      v.literal('rejected'),
      v.literal('blocked'),
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_requesterUserId', ['requesterUserId'])
    .index('by_requesterUserId_and_status', ['requesterUserId', 'status'])
    .index('by_receiverUserId', ['receiverUserId'])
    .index('by_receiverUserId_and_status', ['receiverUserId', 'status'])
    .index('by_requesterUserId_and_receiverUserId', ['requesterUserId', 'receiverUserId']),

  challenges: defineTable({
    title: v.string(),
    description: v.string(),
    type: v.union(
      v.literal('personal'),
      v.literal('friend'),
      v.literal('weekly'),
      v.literal('premium'),
    ),
    areaType: v.optional(growthAreaTypeValidator),
    creatorUserId: v.optional(v.id('users')),
    startDate: v.number(),
    endDate: v.number(),
    xpReward: v.number(),
    coinReward: v.number(),
    status: challengeStatusValidator,
    createdByAI: v.boolean(),
  })
    .index('by_creatorUserId', ['creatorUserId'])
    .index('by_creatorUserId_and_status', ['creatorUserId', 'status'])
    .index('by_status_and_endDate', ['status', 'endDate']),

  challengeParticipants: defineTable({
    challengeId: v.id('challenges'),
    userId: v.id('users'),
    status: v.union(
      v.literal('invited'),
      v.literal('active'),
      v.literal('completed'),
      v.literal('left'),
    ),
    progress: v.number(),
    joinedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_and_status', ['userId', 'status'])
    .index('by_challengeId', ['challengeId'])
    .index('by_challengeId_and_status', ['challengeId', 'status'])
    .index('by_challengeId_and_userId', ['challengeId', 'userId']),
});
