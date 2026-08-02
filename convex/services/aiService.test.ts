import Anthropic from '@anthropic-ai/sdk';
import { ConvexError } from 'convex/values';

import type { Id } from '../_generated/dataModel';
import { callAIService, type AIServiceInput } from './aiService';

jest.mock('@anthropic-ai/sdk', () => ({
  __esModule: true,
  default: jest.fn(),
}));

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
) {
  return {
    runMutation: jest.fn().mockResolvedValueOnce(reservation).mockResolvedValue(undefined),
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
    (Anthropic as unknown as jest.Mock).mockImplementation(() => ({
      messages: { create: jest.fn() },
    }));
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
    const messagesCreate = jest.fn().mockResolvedValue({
      content: [{ type: 'text', text: JSON.stringify({ message: 'Listo' }) }],
      usage: { input_tokens: 12.9, output_tokens: 5.8 },
    });
    (Anthropic as unknown as jest.Mock).mockImplementationOnce(() => ({
      messages: { create: messagesCreate },
    }));
    const ctx = actionContext({ usageId, creditCost: 3, reused: false, status: 'reserved' });
    const responseSchema = {
      type: 'object' as const,
      required: ['message'],
      properties: { message: { type: 'string' as const } },
    };

    const result = await callAIService(
      ctx as never,
      input({ systemPrompt: 'Responde en JSON.', responseSchema }),
    );

    expect(Anthropic).toHaveBeenCalledWith({
      apiKey: 'anthropic-server-secret',
      maxRetries: 0,
      timeout: 30_000,
    });
    expect(messagesCreate).toHaveBeenCalledWith({
      model: 'claude-test-model',
      max_tokens: 4_096,
      system: 'Responde en JSON.',
      messages: [{ role: 'user', content: 'Ayúdame a definir el siguiente paso.' }],
      output_config: {
        format: {
          type: 'json_schema',
          schema: {
            ...responseSchema,
            additionalProperties: false,
            properties: { message: { type: 'string' } },
          },
        },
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

  it.each([
    [{ status: 429 }, 'AI_PROVIDER_RATE_LIMITED', true],
    [{ status: 400 }, 'AI_PROVIDER_ERROR', false],
    [{ status: 529 }, 'AI_PROVIDER_ERROR', true],
    [
      Object.assign(new Error('timed out'), { name: 'APIConnectionTimeoutError' }),
      'AI_PROVIDER_TIMEOUT',
      true,
    ],
  ])('maps Anthropic failures to controlled errors', async (providerError, code, retryable) => {
    process.env.EVO_AI_PROVIDER = 'anthropic';
    process.env.EVO_AI_API_KEY = 'anthropic-server-secret';
    const messagesCreate = jest.fn().mockRejectedValue(providerError);
    (Anthropic as unknown as jest.Mock).mockImplementationOnce(() => ({
      messages: { create: messagesCreate },
    }));
    const ctx = actionContext();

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
