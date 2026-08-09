/** Insert a transcript into an existing field without overflowing the max length. */
export function mergeTranscript(current: string, transcript: string, maxLength: number) {
  const next = transcript.trim();
  if (!next) return current;
  const combined = current.trim() ? `${current.trim()} ${next}` : next;
  return combined.slice(0, maxLength);
}

export function voiceRequestId() {
  return `speech-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
