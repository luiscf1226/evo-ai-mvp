/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accountDeletion from "../accountDeletion.js";
import type * as adminAdapter from "../adminAdapter.js";
import type * as ai from "../ai.js";
import type * as anthropic from "../anthropic.js";
import type * as anthropicValidation from "../anthropicValidation.js";
import type * as auth from "../auth.js";
import type * as authEmail from "../authEmail.js";
import type * as challenges from "../challenges.js";
import type * as checkIns from "../checkIns.js";
import type * as conversations from "../conversations.js";
import type * as crons from "../crons.js";
import type * as customization from "../customization.js";
import type * as feedback from "../feedback.js";
import type * as friends from "../friends.js";
import type * as gamification from "../gamification.js";
import type * as goals from "../goals.js";
import type * as health from "../health.js";
import type * as home from "../home.js";
import type * as http from "../http.js";
import type * as lib_crisisGuard from "../lib/crisisGuard.js";
import type * as lib_entitlements from "../lib/entitlements.js";
import type * as lib_speechInput from "../lib/speechInput.js";
import type * as lib_timeWindows from "../lib/timeWindows.js";
import type * as lib_timingSafeEqual from "../lib/timingSafeEqual.js";
import type * as missions from "../missions.js";
import type * as notifications from "../notifications.js";
import type * as onboarding from "../onboarding.js";
import type * as planActivation from "../planActivation.js";
import type * as planGenerator from "../planGenerator.js";
import type * as planPreviewStore from "../planPreviewStore.js";
import type * as profiles from "../profiles.js";
import type * as progress from "../progress.js";
import type * as reflections from "../reflections.js";
import type * as rewards from "../rewards.js";
import type * as seed from "../seed.js";
import type * as services_accountDeletionService from "../services/accountDeletionService.js";
import type * as services_aiService from "../services/aiService.js";
import type * as services_authEmailService from "../services/authEmailService.js";
import type * as services_authRedirectService from "../services/authRedirectService.js";
import type * as services_authUserService from "../services/authUserService.js";
import type * as services_customizationService from "../services/customizationService.js";
import type * as services_gamificationService from "../services/gamificationService.js";
import type * as services_goalProgressService from "../services/goalProgressService.js";
import type * as services_planGeneratorService from "../services/planGeneratorService.js";
import type * as services_rewardService from "../services/rewardService.js";
import type * as services_subscriptionSyncService from "../services/subscriptionSyncService.js";
import type * as services_usageLimitService from "../services/usageLimitService.js";
import type * as speech from "../speech.js";
import type * as subscriptions from "../subscriptions.js";
import type * as usageLimits from "../usageLimits.js";
import type * as users from "../users.js";
import type * as validators from "../validators.js";
import type * as waitlist from "../waitlist.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accountDeletion: typeof accountDeletion;
  adminAdapter: typeof adminAdapter;
  ai: typeof ai;
  anthropic: typeof anthropic;
  anthropicValidation: typeof anthropicValidation;
  auth: typeof auth;
  authEmail: typeof authEmail;
  challenges: typeof challenges;
  checkIns: typeof checkIns;
  conversations: typeof conversations;
  crons: typeof crons;
  customization: typeof customization;
  feedback: typeof feedback;
  friends: typeof friends;
  gamification: typeof gamification;
  goals: typeof goals;
  health: typeof health;
  home: typeof home;
  http: typeof http;
  "lib/crisisGuard": typeof lib_crisisGuard;
  "lib/entitlements": typeof lib_entitlements;
  "lib/speechInput": typeof lib_speechInput;
  "lib/timeWindows": typeof lib_timeWindows;
  "lib/timingSafeEqual": typeof lib_timingSafeEqual;
  missions: typeof missions;
  notifications: typeof notifications;
  onboarding: typeof onboarding;
  planActivation: typeof planActivation;
  planGenerator: typeof planGenerator;
  planPreviewStore: typeof planPreviewStore;
  profiles: typeof profiles;
  progress: typeof progress;
  reflections: typeof reflections;
  rewards: typeof rewards;
  seed: typeof seed;
  "services/accountDeletionService": typeof services_accountDeletionService;
  "services/aiService": typeof services_aiService;
  "services/authEmailService": typeof services_authEmailService;
  "services/authRedirectService": typeof services_authRedirectService;
  "services/authUserService": typeof services_authUserService;
  "services/customizationService": typeof services_customizationService;
  "services/gamificationService": typeof services_gamificationService;
  "services/goalProgressService": typeof services_goalProgressService;
  "services/planGeneratorService": typeof services_planGeneratorService;
  "services/rewardService": typeof services_rewardService;
  "services/subscriptionSyncService": typeof services_subscriptionSyncService;
  "services/usageLimitService": typeof services_usageLimitService;
  speech: typeof speech;
  subscriptions: typeof subscriptions;
  usageLimits: typeof usageLimits;
  users: typeof users;
  validators: typeof validators;
  waitlist: typeof waitlist;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  adminKit: import("../adminKit/_generated/component.js").ComponentApi<"adminKit">;
};
