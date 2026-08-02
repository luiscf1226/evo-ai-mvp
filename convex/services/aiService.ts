import Anthropic from '@anthropic-ai/sdk';
import { ConvexError } from 'convex/values';

import { internal } from '../_generated/api';
import type { Id } from '../_generated/dataModel';
import type { ActionCtx } from '../_generated/server';
import type { AIActionType } from './usageLimitService';

export type AIJsonPrimitive = string | number | boolean | null;
export type AIJsonValue = AIJsonPrimitive | AIJsonValue[] | { [key: string]: AIJsonValue };

export type AIJsonSchema = {
  type?: 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';
  properties?: Record<string, AIJsonSchema>;
  required?: string[];
  items?: AIJsonSchema;
  enum?: AIJsonPrimitive[];
  minItems?: number;
  maxItems?: number;
};

export type AIServiceInput = {
  userId: Id<'users'>;
  actionType: AIActionType;
  requestId: string;
  prompt: string;
  systemPrompt?: string;
  responseSchema?: AIJsonSchema;
  goalId?: Id<'goals'>;
  durationSeconds?: number;
  mockResponse?: AIJsonValue;
  mockFailureCode?: string;
};

export type AIServiceSuccess = {
  ok: true;
  data: AIJsonValue;
  provider: 'mock' | 'anthropic' | 'http_json';
  model: string;
  usageId: Id<'aiUsage'>;
  usage: {
    inputTokens: number;
    outputTokens: number;
    costEstimate: number;
    creditCost: number;
  };
};

export type AIServiceFailure = {
  ok: false;
  error: {
    code: string;
    message: string;
    retryable: boolean;
  };
  provider: 'mock' | 'anthropic' | 'http_json';
  model: string;
};

export type AIServiceResult = AIServiceSuccess | AIServiceFailure;

type ProviderConfig = {
  provider: 'mock' | 'anthropic' | 'http_json';
  model: string;
  apiKey?: string;
  endpoint?: string;
};

type ProviderResult = {
  data: AIJsonValue;
  inputTokens: number;
  outputTokens: number;
  costEstimate: number;
};

class ControlledAIError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
  }
}

const DEFAULT_MOCK_RESPONSE: AIJsonValue = {
  mocked: true,
  message: 'Respuesta estructurada de desarrollo.',
};

const ANTHROPIC_TIMEOUT_MS = 30_000;
const ANTHROPIC_MAX_OUTPUT_TOKENS = 4_096;

function getProviderConfig(): ProviderConfig {
  const env = (
    globalThis as typeof globalThis & {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process?.env;
  const apiKey = env?.EVO_AI_API_KEY?.trim();
  const configuredProvider = env?.EVO_AI_PROVIDER?.trim().toLowerCase();
  const endpoint = env?.EVO_AI_API_URL?.trim();
  const configuredModel = env?.EVO_AI_MODEL?.trim();

  if (!apiKey || configuredProvider === 'mock') {
    return {
      provider: 'mock',
      model: configuredModel || 'evo-mock-v1',
    };
  }

  const provider = configuredProvider || 'anthropic';
  if (provider !== 'anthropic' && provider !== 'http_json') {
    throw new ControlledAIError(
      'AI_PROVIDER_UNSUPPORTED',
      'El proveedor de IA configurado no está disponible.',
      false,
    );
  }
  if (provider === 'http_json' && !endpoint) {
    throw new ControlledAIError(
      'AI_PROVIDER_NOT_CONFIGURED',
      'El proveedor de IA todavía no está configurado.',
      false,
    );
  }

  return {
    provider,
    model: configuredModel || (provider === 'anthropic' ? 'claude-haiku-4-5' : 'evo-default'),
    apiKey,
    endpoint,
  };
}

function estimateTokens(value: string) {
  return Math.max(1, Math.ceil(value.length / 4));
}

function assertPrompt(input: AIServiceInput) {
  if (input.prompt.trim().length === 0 || input.prompt.length > 24_000) {
    throw new ControlledAIError('AI_PROMPT_INVALID', 'No pudimos preparar esta solicitud.', false);
  }
  if (input.systemPrompt && input.systemPrompt.length > 12_000) {
    throw new ControlledAIError(
      'AI_SYSTEM_PROMPT_INVALID',
      'No pudimos preparar esta solicitud.',
      false,
    );
  }
}

function isJsonValue(value: unknown, depth = 0): value is AIJsonValue {
  if (depth > 20) return false;
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every((item) => isJsonValue(item, depth + 1));
  if (typeof value !== 'object') return false;
  return Object.entries(value).every(
    ([key, item]) => key.length <= 200 && isJsonValue(item, depth + 1),
  );
}

function parseStructuredOutput(value: unknown): AIJsonValue {
  let parsed = value;
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch {
      throw new ControlledAIError(
        'AI_INVALID_JSON_RESPONSE',
        'Evo recibió una respuesta incompleta. Inténtalo de nuevo.',
        true,
      );
    }
  }
  if (!isJsonValue(parsed)) {
    throw new ControlledAIError(
      'AI_INVALID_JSON_RESPONSE',
      'Evo recibió una respuesta incompleta. Inténtalo de nuevo.',
      true,
    );
  }
  return parsed;
}

function matchesSchema(value: AIJsonValue, schema: AIJsonSchema): boolean {
  if (schema.enum && !schema.enum.some((candidate) => Object.is(candidate, value))) return false;

  if (schema.type === 'null') return value === null;
  if (schema.type === 'string') return typeof value === 'string';
  if (schema.type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (schema.type === 'boolean') return typeof value === 'boolean';
  if (schema.type === 'array') {
    if (!Array.isArray(value)) return false;
    if (schema.minItems !== undefined && value.length < schema.minItems) return false;
    if (schema.maxItems !== undefined && value.length > schema.maxItems) return false;
    return !schema.items || value.every((item) => matchesSchema(item, schema.items!));
  }
  if (schema.type === 'object') {
    if (value === null || Array.isArray(value) || typeof value !== 'object') return false;
    if (schema.required?.some((key) => !(key in value))) return false;
    return Object.entries(schema.properties ?? {}).every(
      ([key, childSchema]) => !(key in value) || matchesSchema(value[key]!, childSchema),
    );
  }
  return true;
}

function assertResponseSchema(value: AIJsonValue, schema?: AIJsonSchema) {
  if (schema && !matchesSchema(value, schema)) {
    throw new ControlledAIError(
      'AI_RESPONSE_SCHEMA_MISMATCH',
      'Evo no pudo organizar la respuesta. Inténtalo de nuevo.',
      true,
    );
  }
}

async function callMockProvider(
  input: AIServiceInput,
  config: ProviderConfig,
): Promise<ProviderResult> {
  if (input.mockFailureCode) {
    throw new ControlledAIError(
      input.mockFailureCode.slice(0, 80),
      'Evo no pudo completar esta solicitud. Inténtalo de nuevo.',
      true,
    );
  }

  const data = parseStructuredOutput(input.mockResponse ?? DEFAULT_MOCK_RESPONSE);
  assertResponseSchema(data, input.responseSchema);
  const inputText = `${input.systemPrompt ?? ''}\n${input.prompt}`;
  const outputText = JSON.stringify(data);
  return {
    data,
    inputTokens: estimateTokens(inputText),
    outputTokens: estimateTokens(outputText),
    costEstimate: 0,
  };
}

async function callHttpJsonProvider(
  input: AIServiceInput,
  config: ProviderConfig,
): Promise<ProviderResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    const response = await fetch(config.endpoint!, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: config.model,
        system: input.systemPrompt,
        prompt: input.prompt,
        responseFormat: 'json',
        responseSchema: input.responseSchema,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ControlledAIError(
        response.status === 429 ? 'AI_PROVIDER_RATE_LIMITED' : 'AI_PROVIDER_ERROR',
        'Evo está tardando más de lo normal. Inténtalo de nuevo.',
        response.status === 408 || response.status === 429 || response.status >= 500,
      );
    }

    const responseText = await response.text();
    if (responseText.length > 1_000_000) {
      throw new ControlledAIError(
        'AI_RESPONSE_TOO_LARGE',
        'Evo recibió una respuesta demasiado grande. Inténtalo de nuevo.',
        true,
      );
    }
    let envelope: {
      output?: unknown;
      usage?: { inputTokens?: number; outputTokens?: number; costEstimate?: number };
    };
    try {
      envelope = JSON.parse(responseText) as typeof envelope;
    } catch {
      throw new ControlledAIError(
        'AI_INVALID_JSON_RESPONSE',
        'Evo recibió una respuesta incompleta. Inténtalo de nuevo.',
        true,
      );
    }
    const data = parseStructuredOutput(envelope.output ?? envelope);
    assertResponseSchema(data, input.responseSchema);
    const inputText = `${input.systemPrompt ?? ''}\n${input.prompt}`;
    return {
      data,
      inputTokens: Math.max(
        0,
        Math.floor(envelope.usage?.inputTokens ?? estimateTokens(inputText)),
      ),
      outputTokens: Math.max(
        0,
        Math.floor(envelope.usage?.outputTokens ?? estimateTokens(JSON.stringify(data))),
      ),
      costEstimate: Math.max(0, envelope.usage?.costEstimate ?? 0),
    };
  } catch (error) {
    if (error instanceof ControlledAIError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ControlledAIError(
        'AI_PROVIDER_TIMEOUT',
        'Evo está tardando más de lo normal. Inténtalo de nuevo.',
        true,
      );
    }
    throw new ControlledAIError(
      'AI_PROVIDER_UNAVAILABLE',
      'Evo no está disponible por un momento. Inténtalo de nuevo.',
      true,
    );
  } finally {
    clearTimeout(timeout);
  }
}

function toAnthropicSchema(schema: AIJsonSchema): Record<string, unknown> {
  const normalized: Record<string, unknown> = { ...schema };
  if (schema.type === 'object') {
    normalized.additionalProperties = false;
    normalized.properties = Object.fromEntries(
      Object.entries(schema.properties ?? {}).map(([key, childSchema]) => [
        key,
        toAnthropicSchema(childSchema),
      ]),
    );
  }
  if (schema.items) normalized.items = toAnthropicSchema(schema.items);
  return normalized;
}

function providerStatus(error: unknown) {
  if (!error || typeof error !== 'object' || !('status' in error)) return undefined;
  const status = (error as { status?: unknown }).status;
  return typeof status === 'number' ? status : undefined;
}

async function callAnthropicProvider(
  input: AIServiceInput,
  config: ProviderConfig,
): Promise<ProviderResult> {
  const client = new Anthropic({
    apiKey: config.apiKey,
    maxRetries: 0,
    timeout: ANTHROPIC_TIMEOUT_MS,
  });

  try {
    const message = await client.messages.create({
      model: config.model,
      max_tokens: ANTHROPIC_MAX_OUTPUT_TOKENS,
      ...(input.systemPrompt ? { system: input.systemPrompt } : {}),
      messages: [{ role: 'user', content: input.prompt }],
      ...(input.responseSchema
        ? {
            output_config: {
              format: {
                type: 'json_schema' as const,
                schema: toAnthropicSchema(input.responseSchema),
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
      throw new ControlledAIError(
        'AI_RESPONSE_TOO_LARGE',
        'Evo recibió una respuesta demasiado grande. Inténtalo de nuevo.',
        true,
      );
    }

    const data = parseStructuredOutput(output);
    assertResponseSchema(data, input.responseSchema);
    return {
      data,
      inputTokens: Math.max(0, Math.floor(message.usage.input_tokens ?? 0)),
      outputTokens: Math.max(0, Math.floor(message.usage.output_tokens)),
      // Anthropic reports tokens but not request cost. Keep the existing cost field stable.
      costEstimate: 0,
    };
  } catch (error) {
    if (error instanceof ControlledAIError) throw error;

    const status = providerStatus(error);
    if (status !== undefined) {
      throw new ControlledAIError(
        status === 429 ? 'AI_PROVIDER_RATE_LIMITED' : 'AI_PROVIDER_ERROR',
        'Evo está tardando más de lo normal. Inténtalo de nuevo.',
        status === 408 || status === 429 || status >= 500,
      );
    }
    if (
      error instanceof Error &&
      ['AbortError', 'APIConnectionTimeoutError'].includes(error.name)
    ) {
      throw new ControlledAIError(
        'AI_PROVIDER_TIMEOUT',
        'Evo está tardando más de lo normal. Inténtalo de nuevo.',
        true,
      );
    }
    throw new ControlledAIError(
      'AI_PROVIDER_UNAVAILABLE',
      'Evo no está disponible por un momento. Inténtalo de nuevo.',
      true,
    );
  }
}

function extractConvexCode(error: unknown) {
  if (error instanceof ConvexError && typeof error.data === 'object' && error.data) {
    const code = (error.data as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  const message = error instanceof Error ? error.message : String(error);
  for (const code of [
    'AI_CREDIT_LIMIT_REACHED',
    'ACTION_LIMIT_REACHED',
    'GOAL_ID_REQUIRED',
    'INVALID_REQUEST_ID',
  ]) {
    if (message.includes(code)) return code;
  }
  return 'AI_REQUEST_FAILED';
}

function controlledFailure(
  config: Pick<ProviderConfig, 'provider' | 'model'>,
  error: unknown,
): AIServiceFailure {
  if (error instanceof ControlledAIError) {
    return {
      ok: false,
      error: { code: error.code, message: error.message, retryable: error.retryable },
      ...config,
    };
  }

  const code = extractConvexCode(error);
  const limitReached = code === 'AI_CREDIT_LIMIT_REACHED' || code === 'ACTION_LIMIT_REACHED';
  return {
    ok: false,
    error: {
      code,
      message: limitReached
        ? 'Alcanzaste el límite de IA de tu plan por ahora.'
        : 'Evo no pudo completar esta solicitud. Inténtalo de nuevo.',
      retryable: !limitReached && code !== 'GOAL_ID_REQUIRED',
    },
    ...config,
  };
}

export async function callAIService(
  ctx: ActionCtx,
  input: AIServiceInput,
): Promise<AIServiceResult> {
  let config: ProviderConfig;
  try {
    assertPrompt(input);
    config = getProviderConfig();
  } catch (error) {
    return controlledFailure({ provider: 'mock', model: 'unconfigured' }, error);
  }

  let reservation:
    { usageId: Id<'aiUsage'>; creditCost: number; reused: boolean; status: string } | undefined;
  try {
    reservation = await ctx.runMutation(internal.usageLimits.reserveAIUsage, {
      userId: input.userId,
      actionType: input.actionType,
      requestId: input.requestId,
      modelUsed: config.model,
      goalId: input.goalId,
      durationSeconds: input.durationSeconds,
    });

    if (reservation.reused) {
      return controlledFailure(
        config,
        new ControlledAIError(
          'AI_REQUEST_ALREADY_FINALIZED',
          'Esta solicitud ya fue procesada.',
          false,
        ),
      );
    }
  } catch (error) {
    return controlledFailure(config, error);
  }

  try {
    const result =
      config.provider === 'mock'
        ? await callMockProvider(input, config)
        : config.provider === 'anthropic'
          ? await callAnthropicProvider(input, config)
          : await callHttpJsonProvider(input, config);

    await ctx.runMutation(internal.usageLimits.finalizeAIUsage, {
      userId: input.userId,
      usageId: reservation.usageId,
      status: 'succeeded',
      modelUsed: config.model,
      inputTokenEstimate: result.inputTokens,
      outputTokenEstimate: result.outputTokens,
      costEstimate: result.costEstimate,
    });

    return {
      ok: true,
      data: result.data,
      provider: config.provider,
      model: config.model,
      usageId: reservation.usageId,
      usage: {
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        costEstimate: result.costEstimate,
        creditCost: reservation.creditCost,
      },
    };
  } catch (error) {
    const failure = controlledFailure(config, error);
    try {
      await ctx.runMutation(internal.usageLimits.finalizeAIUsage, {
        userId: input.userId,
        usageId: reservation.usageId,
        status: 'failed',
        modelUsed: config.model,
        inputTokenEstimate: estimateTokens(`${input.systemPrompt ?? ''}\n${input.prompt}`),
        outputTokenEstimate: 0,
        costEstimate: 0,
        errorCode: failure.error.code,
      });
    } catch {
      return controlledFailure(
        config,
        new ControlledAIError(
          'AI_USAGE_FINALIZATION_FAILED',
          'Evo no pudo cerrar esta solicitud. Inténtalo de nuevo.',
          true,
        ),
      );
    }
    return failure;
  }
}

export const AIService = {
  call: callAIService,
};
