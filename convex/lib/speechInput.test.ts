import { ConvexError } from 'convex/values';

import { normalizeSpeechMimeType, validateSpeechInput } from './speechInput';

describe('speech input validation', () => {
  it('accepts common mobile recording mime types', () => {
    expect(normalizeSpeechMimeType('audio/mp4; codecs=mp4a')).toBe('audio/mp4');
    expect(normalizeSpeechMimeType('audio/wav')).toBe('audio/wav');
  });

  it('rejects invalid payloads and durations', () => {
    expect(() =>
      validateSpeechInput({
        audioBase64: '',
        mimeType: 'audio/mp4',
        durationSeconds: 3,
        requestId: 'speech-12345678',
      }),
    ).toThrow(ConvexError);

    expect(() =>
      validateSpeechInput({
        audioBase64: 'YWJj',
        mimeType: 'audio/mp4',
        durationSeconds: 0,
        requestId: 'speech-12345678',
      }),
    ).toThrow(ConvexError);

    expect(
      validateSpeechInput({
        audioBase64: 'YWJj',
        mimeType: 'audio/mp4',
        durationSeconds: 2.2,
        requestId: 'speech-12345678',
      }),
    ).toEqual({ mimeType: 'audio/mp4', durationSeconds: 3 });
  });
});
