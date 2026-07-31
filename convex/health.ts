import { v } from 'convex/values';

import { query } from './_generated/server';

/**
 * Lightweight public query used by local setup, CI smoke checks, and the
 * temporary foundation screen to prove the client can reach this deployment.
 */
export const healthCheck = query({
  args: {},
  returns: v.object({
    service: v.literal('evo-ai-backend'),
    status: v.literal('ok'),
    version: v.number(),
  }),
  handler: () => ({
    service: 'evo-ai-backend' as const,
    status: 'ok' as const,
    version: 1,
  }),
});
