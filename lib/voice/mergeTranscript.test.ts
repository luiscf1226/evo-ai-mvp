import { mergeTranscript } from './mergeTranscript';

describe('mergeTranscript', () => {
  it('replaces empty fields and appends when text already exists', () => {
    expect(mergeTranscript('', 'Hola mundo', 100)).toBe('Hola mundo');
    expect(mergeTranscript('Prioridad', 'caminar', 100)).toBe('Prioridad caminar');
  });

  it('respects max length', () => {
    expect(mergeTranscript('12345', 'abcdef', 8)).toBe('12345 ab');
  });

  it('ignores blank transcripts', () => {
    expect(mergeTranscript('Keep', '   ', 40)).toBe('Keep');
  });
});
