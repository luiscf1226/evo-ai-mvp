'use node';

import Anthropic from '@anthropic-ai/sdk';
import { v } from 'convex/values';

import { internalAction } from './_generated/server';

const ANTHROPIC_TIMEOUT_MS = 30_000;
const ANTHROPIC_MAX_OUTPUT_TOKENS = 4_096;
const PROVIDER_DELAY_MESSAGE = 'Evo está tardando más de lo normal. Inténtalo de nuevo.';
const PROVIDER_UNAVAILABLE_MESSAGE = 'Evo no está disponible por un momento. Inténtalo de nuevo.';

type AnthropicMessagesInput = {
  model: string;
  prompt: string;
  systemPrompt?: string;
  responseSchema?: Record<string, unknown>;
};

type AnthropicMessagesResult =
  | {
      ok: true;
      output: string;
      inputTokens: number;
      outputTokens: number;
    }
  | {
      ok: false;
      error: { code: string; message: string; retryable: boolean };
    };

function providerStatus(error: unknown) {
  if (!error || typeof error !== 'object' || !('status' in error)) return undefined;
  const status = (error as { status?: unknown }).status;
  return typeof status === 'number' ? status : undefined;
}

export async function callAnthropicMessages(
  input: AnthropicMessagesInput,
): Promise<AnthropicMessagesResult> {
  const apiKey = process.env.EVO_AI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      error: {
        code: 'AI_PROVIDER_NOT_CONFIGURED',
        message: 'El proveedor de IA todavía no está configurado.',
        retryable: false,
      },
    };
  }

  const client = new Anthropic({
    apiKey,
    maxRetries: 0,
    timeout: ANTHROPIC_TIMEOUT_MS,
  });

  try {
    const message = await client.messages.create({
      model: input.model,
      max_tokens: ANTHROPIC_MAX_OUTPUT_TOKENS,
      ...(input.systemPrompt ? { system: input.systemPrompt } : {}),
      messages: [{ role: 'user', content: input.prompt }],
      ...(input.responseSchema
        ? {
            output_config: {
              format: {
                type: 'json_schema' as const,
                schema: input.responseSchema,
              },
            },
          }
        : {}),
    });
    const output = message.content
      .filter(
        (block): block is Extract<(typeof message.content)[number], { type: 'text' }> =>
          block.type === 'text',
      )
      .map((block) => block.text)
      .join('');

    if (output.length > 1_000_000) {
      return {
        ok: false,
        error: {
          code: 'AI_RESPONSE_TOO_LARGE',
          message: 'Evo recibió una respuesta demasiado grande. Inténtalo de nuevo.',
          retryable: true,
        },
      };
    }

    return {
      ok: true,
      output,
      inputTokens: Math.max(0, Math.floor(message.usage.input_tokens ?? 0)),
      outputTokens: Math.max(0, Math.floor(message.usage.output_tokens)),
    };
  } catch (error) {
    const status = providerStatus(error);
    if (status !== undefined) {
      return {
        ok: false,
        error: {
          code: status === 429 ? 'AI_PROVIDER_RATE_LIMITED' : 'AI_PROVIDER_ERROR',
          message: PROVIDER_DELAY_MESSAGE,
          retryable: status === 408 || status === 429 || status >= 500,
        },
      };
    }
    if (
      error instanceof Error &&
      ['AbortError', 'APIConnectionTimeoutError'].includes(error.name)
    ) {
      return {
        ok: false,
        error: {
          code: 'AI_PROVIDER_TIMEOUT',
          message: PROVIDER_DELAY_MESSAGE,
          retryable: true,
        },
      };
    }
    return {
      ok: false,
      error: {
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: PROVIDER_UNAVAILABLE_MESSAGE,
        retryable: true,
      },
    };
  }
}

export const callMessages = internalAction({
  args: {
    model: v.string(),
    prompt: v.string(),
    systemPrompt: v.optional(v.string()),
    responseSchema: v.optional(v.any()),
  },
  handler: async (_ctx, args): Promise<AnthropicMessagesResult> => callAnthropicMessages(args),
});
