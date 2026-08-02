import Anthropic from '@anthropic-ai/sdk';

import { callAnthropicMessages } from './anthropic';

jest.mock('@anthropic-ai/sdk', () => ({
  __esModule: true,
  default: jest.fn(),
}));

describe('callAnthropicMessages', () => {
  const originalApiKey = process.env.EVO_AI_API_KEY;

  afterEach(() => {
    if (originalApiKey === undefined) delete process.env.EVO_AI_API_KEY;
    else process.env.EVO_AI_API_KEY = originalApiKey;
  });

  it('rejects an unconfigured Node provider without constructing a client', async () => {
    delete process.env.EVO_AI_API_KEY;

    await expect(
      callAnthropicMessages({ model: 'claude-test', prompt: 'Ayúdame.' }),
    ).resolves.toEqual({
      ok: false,
      error: {
        code: 'AI_PROVIDER_NOT_CONFIGURED',
        message: 'El proveedor de IA todavía no está configurado.',
        retryable: false,
      },
    });
    expect(Anthropic).not.toHaveBeenCalled();
  });

  it('calls Messages with the server-side key, timeout, and structured output', async () => {
    process.env.EVO_AI_API_KEY = 'anthropic-server-secret';
    const messagesCreate = jest.fn().mockResolvedValue({
      content: [{ type: 'text', text: '{"message":"Listo"}' }],
      usage: { input_tokens: 12.9, output_tokens: 5.8 },
    });
    (Anthropic as unknown as jest.Mock).mockImplementationOnce(() => ({
      messages: { create: messagesCreate },
    }));
    const schema = {
      type: 'object',
      required: ['message'],
      properties: { message: { type: 'string' } },
      additionalProperties: false,
    };

    await expect(
      callAnthropicMessages({
        model: 'claude-test-model',
        prompt: 'Ayúdame.',
        systemPrompt: 'Responde en JSON.',
        responseSchema: schema,
      }),
    ).resolves.toEqual({
      ok: true,
      output: '{"message":"Listo"}',
      inputTokens: 12,
      outputTokens: 5,
    });
    expect(Anthropic).toHaveBeenCalledWith({
      apiKey: 'anthropic-server-secret',
      maxRetries: 0,
      timeout: 30_000,
    });
    expect(messagesCreate).toHaveBeenCalledWith({
      model: 'claude-test-model',
      max_tokens: 4_096,
      system: 'Responde en JSON.',
      messages: [{ role: 'user', content: 'Ayúdame.' }],
      output_config: { format: { type: 'json_schema', schema } },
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
    [new Error('offline'), 'AI_PROVIDER_UNAVAILABLE', true],
  ])(
    'maps SDK failures without exposing provider details',
    async (providerError, code, retryable) => {
      process.env.EVO_AI_API_KEY = 'anthropic-server-secret';
      const messagesCreate = jest.fn().mockRejectedValue(providerError);
      (Anthropic as unknown as jest.Mock).mockImplementationOnce(() => ({
        messages: { create: messagesCreate },
      }));

      await expect(
        callAnthropicMessages({ model: 'claude-test', prompt: 'Ayúdame.' }),
      ).resolves.toMatchObject({
        ok: false,
        error: { code, retryable },
      });
    },
  );
});
