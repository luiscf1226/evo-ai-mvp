'use node';

import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import type { ActionCtx } from './_generated/server';
import { action, internalAction } from './_generated/server';
import { extensionForSpeechMime, validateSpeechInput } from './lib/speechInput';

type SpeechSuccess = { ok: true; text: string; creditCost: number };
type SpeechFailure = {
  ok: false;
  error: { code: string; message: string; retryable: boolean };
};
export type SpeechResult = SpeechSuccess | SpeechFailure;

function speechFailure(code: string, message: string, retryable: boolean): SpeechFailure {
  return { ok: false, error: { code, message, retryable } };
}

function readEnv(name: string) {
  return process.env[name]?.trim() || undefined;
}

async function transcribeWithProvider(args: {
  audioBase64: string;
  mimeType: string;
  durationSeconds: number;
}): Promise<{ text: string; model: string }> {
  const provider = (readEnv('EVO_SPEECH_PROVIDER') || readEnv('EVO_AI_PROVIDER') || 'mock')
    .trim()
    .toLowerCase();
  const apiKey = readEnv('EVO_SPEECH_API_KEY') || readEnv('OPENAI_API_KEY');

  if (provider === 'mock' || !apiKey) {
    return {
      model: 'evo-speech-mock-v1',
      text: 'Quiero construir una rutina que pueda mantener con constancia.',
    };
  }

  if (provider !== 'openai' && provider !== 'whisper') {
    throw new ConvexError({ code: 'SPEECH_PROVIDER_UNSUPPORTED' });
  }

  const bytes = Uint8Array.from(Buffer.from(args.audioBase64, 'base64'));
  const form = new FormData();
  form.append(
    'file',
    new Blob([bytes], { type: args.mimeType }),
    `recording.${extensionForSpeechMime(args.mimeType)}`,
  );
  form.append('model', readEnv('EVO_SPEECH_MODEL') || 'whisper-1');
  form.append('language', 'es');
  form.append('response_format', 'json');

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });

  if (!response.ok) {
    const retryable = response.status === 408 || response.status === 429 || response.status >= 500;
    throw new ConvexError({
      code: response.status === 429 ? 'SPEECH_RATE_LIMITED' : 'SPEECH_PROVIDER_ERROR',
      retryable,
    });
  }

  const payload = (await response.json()) as { text?: unknown };
  const text = typeof payload.text === 'string' ? payload.text.trim() : '';
  if (!text) throw new ConvexError({ code: 'SPEECH_EMPTY_TRANSCRIPT' });
  return { text, model: readEnv('EVO_SPEECH_MODEL') || 'whisper-1' };
}

function mapSpeechError(error: unknown): SpeechFailure {
  if (error instanceof ConvexError && typeof error.data === 'object' && error.data) {
    const data = error.data as { code?: string; retryable?: boolean };
    const code = data.code ?? 'SPEECH_REQUEST_FAILED';
    if (code === 'AI_CREDIT_LIMIT_REACHED' || code === 'AI_RATE_LIMIT_EXCEEDED') {
      return speechFailure(code, 'Alcanzaste el límite de voz de tu plan por ahora.', false);
    }
    if (code === 'INVALID_VOICE_DURATION') {
      return speechFailure(code, 'La grabación debe durar entre 1 y 60 segundos.', false);
    }
    if (code === 'INVALID_AUDIO_PAYLOAD' || code === 'INVALID_AUDIO_MIME_TYPE') {
      return speechFailure(code, 'No pudimos leer esa grabación. Inténtalo de nuevo.', true);
    }
    if (code === 'SPEECH_PROVIDER_UNSUPPORTED' || code === 'SPEECH_EMPTY_TRANSCRIPT') {
      return speechFailure(code, 'Evo no pudo entender el audio. Inténtalo de nuevo.', true);
    }
    return speechFailure(
      code,
      'Evo no pudo transcribir tu audio. Inténtalo de nuevo.',
      data.retryable ?? true,
    );
  }
  return speechFailure(
    'SPEECH_REQUEST_FAILED',
    'Evo no pudo transcribir tu audio. Inténtalo de nuevo.',
    true,
  );
}

async function runSpeechTranscription(
  ctx: ActionCtx,
  userId: Id<'users'>,
  args: {
    audioBase64: string;
    mimeType: string;
    durationSeconds: number;
    requestId: string;
  },
): Promise<SpeechResult> {
  let validated: { mimeType: string; durationSeconds: number };
  try {
    validated = validateSpeechInput(args);
  } catch (error) {
    return mapSpeechError(error);
  }

  let reservation:
    { usageId: Id<'aiUsage'>; creditCost: number; reused: boolean; status: string } | undefined;
  try {
    reservation = await ctx.runMutation(internal.usageLimits.reserveAIUsage, {
      userId,
      actionType: 'speech_to_text',
      requestId: args.requestId,
      modelUsed: 'speech-pending',
      durationSeconds: validated.durationSeconds,
    });
    if (reservation.reused) {
      return speechFailure(
        'AI_REQUEST_ALREADY_FINALIZED',
        'Esta solicitud ya fue procesada.',
        false,
      );
    }
  } catch (error) {
    return mapSpeechError(error);
  }

  try {
    const transcript = await transcribeWithProvider({
      audioBase64: args.audioBase64,
      mimeType: validated.mimeType,
      durationSeconds: validated.durationSeconds,
    });

    await ctx.runMutation(internal.usageLimits.finalizeAIUsage, {
      userId,
      usageId: reservation.usageId,
      status: 'succeeded',
      modelUsed: transcript.model,
      inputTokenEstimate: Math.ceil(validated.durationSeconds),
      outputTokenEstimate: Math.ceil(transcript.text.length / 4),
      costEstimate: 0,
    });

    return { ok: true, text: transcript.text, creditCost: reservation.creditCost };
  } catch (error) {
    const failure = mapSpeechError(error);
    try {
      await ctx.runMutation(internal.usageLimits.finalizeAIUsage, {
        userId,
        usageId: reservation.usageId,
        status: 'failed',
        modelUsed: 'speech-failed',
        inputTokenEstimate: Math.ceil(validated.durationSeconds),
        outputTokenEstimate: 0,
        costEstimate: 0,
        errorCode: failure.error.code,
      });
    } catch {
      return speechFailure(
        'AI_USAGE_FINALIZATION_FAILED',
        'Evo no pudo cerrar esta solicitud. Inténtalo de nuevo.',
        true,
      );
    }
    return failure;
  }
}

const speechResultValidator = v.union(
  v.object({
    ok: v.literal(true),
    text: v.string(),
    creditCost: v.number(),
  }),
  v.object({
    ok: v.literal(false),
    error: v.object({
      code: v.string(),
      message: v.string(),
      retryable: v.boolean(),
    }),
  }),
);

export const transcribeAudio = action({
  args: {
    audioBase64: v.string(),
    mimeType: v.string(),
    durationSeconds: v.number(),
    requestId: v.string(),
  },
  returns: speechResultValidator,
  handler: async (ctx, args): Promise<SpeechResult> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
    return runSpeechTranscription(ctx, userId, args);
  },
});

/** Test/trusted entry that skips client auth for convex-test harnesses. */
export const transcribeAudioInternal = internalAction({
  args: {
    userId: v.id('users'),
    audioBase64: v.string(),
    mimeType: v.string(),
    durationSeconds: v.number(),
    requestId: v.string(),
  },
  returns: speechResultValidator,
  handler: async (ctx, args): Promise<SpeechResult> => {
    const { userId, ...rest } = args;
    return runSpeechTranscription(ctx, userId, rest);
  },
});
