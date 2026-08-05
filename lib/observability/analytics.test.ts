import {
  reportError,
  sanitizeEventProperties,
  setObservabilityTransport,
  trackEvent,
  type AnalyticsTransport,
} from './analytics';

describe('privacy-safe observability', () => {
  const capture = jest.fn();
  const captureException = jest.fn();
  const transport: AnalyticsTransport = { capture, captureException };

  beforeEach(() => {
    capture.mockReset();
    captureException.mockReset();
    setObservabilityTransport(transport);
  });

  afterAll(() => setObservabilityTransport(null));

  it('removes goal, reflection, conversation, and identity text at runtime', () => {
    trackEvent('goal_submitted', {
      area_count: 2,
      goal: 'My private goal',
      reflection: 'My private reflection',
      conversation: 'My private coach message',
      email: 'private@example.com',
    } as never);

    expect(capture).toHaveBeenCalledWith('goal_submitted', { area_count: 2 });
    expect(JSON.stringify(capture.mock.calls)).not.toMatch(
      /private goal|private reflection|private coach|private@example/i,
    );
  });

  it('drops an event when an allowlisted property has an invalid value', () => {
    expect(
      sanitizeEventProperties('night_reflection_completed', {
        completed_count: 1,
        moved_count: 0,
        simplified_count: 'the reflection said...',
      }),
    ).toBeNull();
  });

  it('records limit-triggered paywall views with an allowlisted source', () => {
    trackEvent('paywall_viewed', { source: 'checkin_limit' });

    expect(capture).toHaveBeenCalledWith('paywall_viewed', { source: 'checkin_limit' });
  });

  it('reports a generic operation error without the caught error or its message', () => {
    const privateError = new Error('Conversation text: I feel overwhelmed');

    // The public API intentionally cannot accept the original error.
    reportError('night_reflection');

    const sentError = captureException.mock.calls[0][0] as Error;
    expect(sentError.message).toBe('Observed operation failed: night_reflection');
    expect(JSON.stringify(captureException.mock.calls)).not.toContain(privateError.message);
  });

  it('sends nothing when no provider is configured', () => {
    setObservabilityTransport(null);
    expect(() => trackEvent('pet_tapped', {})).not.toThrow();
    expect(capture).not.toHaveBeenCalled();
  });
});
