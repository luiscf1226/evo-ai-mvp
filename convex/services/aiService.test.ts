import { ConvexError } from 'convex/values';

import { internal } from '../_generated/api';
import type { Id } from '../_generated/dataModel';
import { callAIService, type AIServiceInput } from './aiService';

const userId = 'user-1' as Id<'users'>;
const usageId = 'usage-1' as Id<'aiUsage'>;

function input(overrides: Partial<AIServiceInput> = {}): AIServiceInput {
  return {
    userId,
    actionType: 'coach_message',
    requestId: 'request-1',
    prompt: 'Ayúdame a definir el siguiente paso.',
    ...overrides,
  };
}

function actionContext(
  reservation: unknown = { usageId, creditCost: 1, reused: false, status: 'reserved' },
  providerResult: unknown = undefined,
) {
  return {
    runMutation: jest.fn().mockResolvedValueOnce(reservation).mockResolvedValue(undefined),
    runAction: jest.fn().mockResolvedValue(providerResult),
  };
}

const aiEnvironmentKeys = [
  'EVO_AI_PROVIDER',
  'EVO_AI_API_KEY',
  'EVO_AI_API_URL',
  'EVO_AI_MODEL',
] as const;

describe('callAIService', () => {
  const originalEnvironment = Object.fromEntries(
    aiEnvironmentKeys.map((key) => [key, process.env[key]]),
  );
  const originalFetch = global.fetch;

  beforeEach(() => {
    for (const key of aiEnvironmentKeys) delete process.env[key];
  });

  afterEach(() => {
    for (const key of aiEnvironmentKeys) {
      const value = originalEnvironment[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    global.fetch = originalFetch;
  });

  it('runs the deterministic mock provider and finalizes the reservation', async () => {
    const ctx = actionContext();
    const result = await callAIService(
      ctx as never,
      input({
        systemPrompt: 'Responde en JSON.',
        mockResponse: { message: 'Paso pequeño', score: 1 },
        responseSchema: {
          type: 'object',
          required: ['message'],
          properties: { message: { type: 'string' } },
        },
      }),
    );

    expect(result).toMatchObject({
      ok: true,
      data: { message: 'Paso pequeño', score: 1 },
      provider: 'mock',
      model: 'evo-mock-v1',
      usageId,
      usage: { costEstimate: 0, creditCost: 1 },
    });
    expect(ctx.runMutation).toHaveBeenCalledTimes(2);
    expect(ctx.runMutation.mock.calls[1]?.[1]).toMatchObject({ usageId, status: 'succeeded' });
  });

  it.each([
    [{ prompt: '   ' }, 'AI_PROMPT_INVALID'],
    [{ prompt: 'x'.repeat(24_001) }, 'AI_PROMPT_INVALID'],
    [{ systemPrompt: 'x'.repeat(12_001) }, 'AI_SYSTEM_PROMPT_INVALID'],
  ] as [Partial<AIServiceInput>, string][])(
    'rejects invalid prompts before reserving usage',
    async (overrides, code) => {
      const ctx = actionContext();

      await expect(callAIService(ctx as never, input(overrides))).resolves.toMatchObject({
        ok: false,
        error: { code, retryable: false },
        provider: 'mock',
        model: 'unconfigured',
      });
      expect(ctx.runMutation).not.toHaveBeenCalled();
    },
  );

  it('rejects unsupported and incomplete provider configuration before reserving usage', async () => {
    process.env.EVO_AI_API_KEY = 'secret';
    process.env.EVO_AI_PROVIDER = 'unknown';
    const first = actionContext();

    await expect(callAIService(first as never, input())).resolves.toMatchObject({
      ok: false,
      error: { code: 'AI_PROVIDER_UNSUPPORTED', retryable: false },
    });
    expect(first.runMutation).not.toHaveBeenCalled();

    process.env.EVO_AI_PROVIDER = 'http_json';
    const second = actionContext();
    await expect(callAIService(second as never, input())).resolves.toMatchObject({
      ok: false,
      error: { code: 'AI_PROVIDER_NOT_CONFIGURED', retryable: false },
    });
  });

  it('maps quota reservation errors without calling the provider', async () => {
    const ctx = {
      runMutation: jest
        .fn()
        .mockRejectedValue(new ConvexError({ code: 'AI_CREDIT_LIMIT_REACHED' })),
    };

    await expect(callAIService(ctx as never, input())).resolves.toMatchObject({
      ok: false,
      error: {
        code: 'AI_CREDIT_LIMIT_REACHED',
        message: 'Alcanzaste el límite de IA de tu plan por ahora.',
        retryable: false,
      },
    });
  });

  it('does not run an idempotent request that was already finalized', async () => {
    const ctx = actionContext({ usageId, creditCost: 1, reused: true, status: 'succeeded' });

    await expect(callAIService(ctx as never, input())).resolves.toMatchObject({
      ok: false,
      error: { code: 'AI_REQUEST_ALREADY_FINALIZED', retryable: false },
    });
    expect(ctx.runMutation).toHaveBeenCalledTimes(1);
  });

  it('records schema and mock-provider failures as failed usage', async () => {
    const ctx = actionContext();
    const result = await callAIService(
      ctx as never,
      input({
        mockResponse: { value: 42 },
        responseSchema: {
          type: 'object',
          required: ['value'],
          properties: { value: { type: 'string' } },
        },
      }),
    );

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'AI_RESPONSE_SCHEMA_MISMATCH', retryable: true },
    });
    expect(ctx.runMutation.mock.calls[1]?.[1]).toMatchObject({
      usageId,
      status: 'failed',
      errorCode: 'AI_RESPONSE_SCHEMA_MISMATCH',
    });
  });

  it('returns a distinct error if failed usage cannot be finalized', async () => {
    const ctx = {
      runMutation: jest
        .fn()
        .mockResolvedValueOnce({ usageId, creditCost: 1, reused: false, status: 'reserved' })
        .mockRejectedValueOnce(new Error('write failed')),
    };

    await expect(
      callAIService(ctx as never, input({ mockFailureCode: 'PROVIDER_TEST_FAILURE' })),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: 'AI_USAGE_FINALIZATION_FAILED', retryable: true },
    });
  });

  it('calls the HTTP JSON adapter with auth, schema, and provider usage', async () => {
    process.env.EVO_AI_PROVIDER = 'http_json';
    process.env.EVO_AI_API_KEY = 'server-secret';
    process.env.EVO_AI_API_URL = 'https://ai.example.test/generate';
    process.env.EVO_AI_MODEL = 'evo-test-model';
    global.fetch = jest.fn(async () => ({
      ok: true,
      text: async () =>
        JSON.stringify({
          output: JSON.stringify({ message: 'Listo' }),
          usage: { inputTokens: 12.9, outputTokens: 5.8, costEstimate: 0.004 },
        }),
    })) as jest.Mock;
    const ctx = actionContext({ usageId, creditCost: 3, reused: false, status: 'reserved' });

    const result = await callAIService(
      ctx as never,
      input({
        actionType: 'plan_regeneration',
        responseSchema: { type: 'object', required: ['message'] },
      }),
    );

    expect(result).toMatchObject({
      ok: true,
      provider: 'http_json',
      model: 'evo-test-model',
      data: { message: 'Listo' },
      usage: { inputTokens: 12, outputTokens: 5, costEstimate: 0.004, creditCost: 3 },
    });
    expect(global.fetch).toHaveBeenCalledWith(
      'https://ai.example.test/generate',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ authorization: 'Bearer server-secret' }),
        signal: expect.anything(),
      }),
    );
  });

  it('calls Anthropic Messages with structured output and records provider usage', async () => {
    process.env.EVO_AI_API_KEY = 'anthropic-server-secret';
    process.env.EVO_AI_MODEL = 'claude-test-model';
    const ctx = actionContext(
      { usageId, creditCost: 3, reused: false, status: 'reserved' },
      {
        ok: true,
        output: JSON.stringify({ message: 'Listo' }),
        inputTokens: 12,
        outputTokens: 5,
      },
    );
    const responseSchema = {
      type: 'object' as const,
      required: ['message'],
      properties: { message: { type: 'string' as const } },
    };

    const result = await callAIService(
      ctx as never,
      input({ systemPrompt: 'Responde en JSON.', responseSchema }),
    );

    expect(ctx.runAction).toHaveBeenCalledWith(internal.anthropic.callMessages, {
      model: 'claude-test-model',
      prompt: 'Ayúdame a definir el siguiente paso.',
      systemPrompt: 'Responde en JSON.',
      responseSchema: {
        ...responseSchema,
        additionalProperties: false,
        properties: { message: { type: 'string' } },
      },
    });
    expect(result).toMatchObject({
      ok: true,
      provider: 'anthropic',
      model: 'claude-test-model',
      data: { message: 'Listo' },
      usage: { inputTokens: 12, outputTokens: 5, costEstimate: 0, creditCost: 3 },
    });
    expect(ctx.runMutation.mock.calls[1]?.[1]).toMatchObject({
      usageId,
      status: 'succeeded',
      inputTokenEstimate: 12,
      outputTokenEstimate: 5,
    });
  });

  it('routes structured actions to Sonnet on Pro/Max and computes real cost from tokens', async () => {
    process.env.EVO_AI_API_KEY = 'anthropic-server-secret';
    const ctx = {
      ...actionContext(
        { usageId, creditCost: 8, reused: false, status: 'reserved' },
        {
          ok: true,
          output: JSON.stringify({ message: 'Listo' }),
          inputTokens: 1_000_000,
          outputTokens: 1_000_000,
        },
      ),
      runQuery: jest.fn().mockResolvedValue('pro'),
    };

    const result = await callAIService(ctx as never, input({ actionType: 'plan_generation' }));

    expect(ctx.runQuery).toHaveBeenCalledWith(internal.ai.getUserPlanForAI, { userId });
    expect(ctx.runAction).toHaveBeenCalledWith(
      internal.anthropic.callMessages,
      expect.objectContaining({ model: 'claude-sonnet-5' }),
    );
    expect(result).toMatchObject({
      ok: true,
      model: 'claude-sonnet-5',
      usage: { inputTokens: 1_000_000, outputTokens: 1_000_000, costEstimate: 18, creditCost: 8 },
    });
  });

  it('keeps pet chat on Haiku even for Pro/Max plans', async () => {
    process.env.EVO_AI_API_KEY = 'anthropic-server-secret';
    const ctx = {
      ...actionContext(
        { usageId, creditCost: 1, reused: false, status: 'reserved' },
        {
          ok: true,
          output: JSON.stringify({ message: 'Listo' }),
          inputTokens: 100,
          outputTokens: 50,
        },
      ),
      runQuery: jest.fn().mockResolvedValue('max'),
    };

    const result = await callAIService(ctx as never, input({ actionType: 'coach_message' }));

    expect(result).toMatchObject({ ok: true, model: 'claude-haiku-4-5' });
  });

  it('falls back to Haiku without failing the action when the plan lookup fails', async () => {
    process.env.EVO_AI_API_KEY = 'anthropic-server-secret';
    const ctx = {
      ...actionContext(
        { usageId, creditCost: 8, reused: false, status: 'reserved' },
        {
          ok: true,
          output: JSON.stringify({ message: 'Listo' }),
          inputTokens: 10,
          outputTokens: 5,
        },
      ),
      runQuery: jest.fn().mockRejectedValue(new Error('plan lookup failed')),
    };

    const result = await callAIService(ctx as never, input({ actionType: 'plan_generation' }));

    expect(result).toMatchObject({ ok: true, model: 'claude-haiku-4-5' });
  });

  it('strips minItems > 1 and maxItems from array schemas sent to Anthropic', async () => {
    // Anthropic's structured-output json_schema rejects `maxItems` outright and only
    // accepts `minItems` of 0 or 1 — regression test for a live-provider 400 found
    // during #75 validation. The real bounds stay enforced app-side via
    // assertResponseSchema against the actual response, unaffected by this change.
    process.env.EVO_AI_API_KEY = 'anthropic-server-secret';
    process.env.EVO_AI_MODEL = 'claude-test-model';
    const ctx = actionContext(
      { usageId, creditCost: 3, reused: false, status: 'reserved' },
      {
        ok: true,
        output: JSON.stringify({ missions: [{ title: 'A' }, { title: 'B' }, { title: 'C' }] }),
        inputTokens: 12,
        outputTokens: 5,
      },
    );
    const responseSchema = {
      type: 'object' as const,
      required: ['missions'],
      properties: {
        missions: {
          type: 'array' as const,
          minItems: 3,
          maxItems: 3,
          items: {
            type: 'object' as const,
            required: ['title'],
            properties: { title: { type: 'string' as const } },
          },
        },
      },
    };

    await callAIService(ctx as never, input({ systemPrompt: 'Responde en JSON.', responseSchema }));

    expect(ctx.runAction).toHaveBeenCalledWith(
      internal.anthropic.callMessages,
      expect.objectContaining({
        responseSchema: expect.objectContaining({
          properties: expect.objectContaining({
            missions: expect.not.objectContaining({ maxItems: expect.anything() }),
          }),
        }),
      }),
    );
    const [, sentArgs] = ctx.runAction.mock.calls[0] as [unknown, { responseSchema: never }];
    const missionsSchema = (sentArgs.responseSchema as { properties: { missions: unknown } })
      .properties.missions as { minItems?: number; maxItems?: number };
    expect(missionsSchema.minItems).toBeUndefined();
    expect(missionsSchema.maxItems).toBeUndefined();
  });

  it.each([
    ['AI_PROVIDER_RATE_LIMITED', true],
    ['AI_PROVIDER_ERROR', false],
    ['AI_PROVIDER_ERROR', true],
    ['AI_PROVIDER_TIMEOUT', true],
  ])('records controlled Anthropic failures', async (code, retryable) => {
    process.env.EVO_AI_PROVIDER = 'anthropic';
    process.env.EVO_AI_API_KEY = 'anthropic-server-secret';
    const ctx = actionContext(
      { usageId, creditCost: 1, reused: false, status: 'reserved' },
      {
        ok: false,
        error: {
          code,
          message: 'Evo está tardando más de lo normal. Inténtalo de nuevo.',
          retryable,
        },
      },
    );

    await expect(callAIService(ctx as never, input())).resolves.toMatchObject({
      ok: false,
      error: { code, retryable },
      provider: 'anthropic',
    });
    expect(ctx.runMutation).toHaveBeenCalledTimes(2);
  });

  it.each([
    [429, 'AI_PROVIDER_RATE_LIMITED', true],
    [400, 'AI_PROVIDER_ERROR', false],
    [503, 'AI_PROVIDER_ERROR', true],
  ])('maps HTTP %s responses to controlled failures', async (status, code, retryable) => {
    process.env.EVO_AI_PROVIDER = 'http_json';
    process.env.EVO_AI_API_KEY = 'server-secret';
    process.env.EVO_AI_API_URL = 'https://ai.example.test/generate';
    global.fetch = jest.fn(async () => ({ ok: false, status })) as jest.Mock;
    const ctx = actionContext();

    await expect(callAIService(ctx as never, input())).resolves.toMatchObject({
      ok: false,
      error: { code, retryable },
      provider: 'http_json',
    });
    expect(ctx.runMutation).toHaveBeenCalledTimes(2);
  });
});
