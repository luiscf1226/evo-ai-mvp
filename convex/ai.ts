import { v } from 'convex/values';

import { internalAction, internalQuery } from './_generated/server';
import { getCurrentPlan } from './lib/entitlements';
import { callAIService } from './services/aiService';
import { aiActionTypeValidator } from './validators';

export const callAI = internalAction({
  args: {
    userId: v.id('users'),
    actionType: aiActionTypeValidator,
    requestId: v.string(),
    prompt: v.string(),
    systemPrompt: v.optional(v.string()),
    responseSchema: v.optional(v.any()),
    goalId: v.optional(v.id('goals')),
    durationSeconds: v.optional(v.number()),
    mockResponse: v.optional(v.any()),
    mockFailureCode: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return callAIService(ctx, args);
  },
});

/** Looked up from within `aiService`'s action context to pick a model per (plan, actionType). */
export const getUserPlanForAI = internalQuery({
  args: { userId: v.id('users') },
  handler: async (ctx, args) => {
    return getCurrentPlan(ctx, args.userId);
  },
});
