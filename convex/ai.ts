import { v } from 'convex/values';

import { internalAction } from './_generated/server';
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
