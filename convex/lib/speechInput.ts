import { ConvexError } from 'convex/values';

export const MAX_SPEECH_DURATION_SECONDS = 60;
export const MAX_SPEECH_BASE64_CHARS = 5_500_000; // ~4MB decoded

const ALLOWED_MIME_TYPES = new Set([
  'audio/mp4',
  'audio/m4a',
  'audio/aac',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/webm',
  'audio/ogg',
  'audio/3gpp',
]);

export function normalizeSpeechMimeType(mimeType: string) {
  const normalized = mimeType.trim().toLowerCase().split(';')[0] ?? '';
  return ALLOWED_MIME_TYPES.has(normalized) ? normalized : null;
}

export function validateSpeechInput(args: {
  audioBase64: string;
  mimeType: string;
  durationSeconds: number;
  requestId: string;
}) {
  if (args.requestId.trim().length < 8 || args.requestId.length > 128) {
    throw new ConvexError({ code: 'INVALID_REQUEST_ID' });
  }
  if (
    !Number.isFinite(args.durationSeconds) ||
    args.durationSeconds <= 0 ||
    args.durationSeconds > MAX_SPEECH_DURATION_SECONDS
  ) {
    throw new ConvexError({ code: 'INVALID_VOICE_DURATION' });
  }
  if (!args.audioBase64 || args.audioBase64.length > MAX_SPEECH_BASE64_CHARS) {
    throw new ConvexError({ code: 'INVALID_AUDIO_PAYLOAD' });
  }
  const mimeType = normalizeSpeechMimeType(args.mimeType);
  if (!mimeType) throw new ConvexError({ code: 'INVALID_AUDIO_MIME_TYPE' });
  return { mimeType, durationSeconds: Math.ceil(args.durationSeconds) };
}

export function extensionForSpeechMime(mimeType: string) {
  if (mimeType.includes('wav')) return 'wav';
  if (mimeType.includes('webm')) return 'webm';
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('mpeg') || mimeType.includes('mp3')) return 'mp3';
  if (mimeType.includes('3gpp')) return '3gp';
  return 'm4a';
}
