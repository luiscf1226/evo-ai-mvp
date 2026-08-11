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

    // The public API intentionally cannot accept the original error's message or stack.
    reportError('night_reflection');

    const sentError = captureException.mock.calls[0][0] as Error;
    expect(sentError.message).toBe('Observed operation failed: night_reflection');
    expect(JSON.stringify(captureException.mock.calls)).not.toContain(privateError.message);
  });

  it('includes the caught error name, which cannot carry user text', () => {
    reportError('calendar_render', 'RangeError');

    expect(captureException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ operation: 'calendar_render', error_name: 'RangeError' }),
    );
  });

  it('drops an error name shaped like leaked free text instead of a class name', () => {
    reportError('calendar_render', 'Conversation text: I feel overwhelmed');

    expect(captureException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.not.objectContaining({ error_name: expect.anything() }),
    );
  });

  it('sends nothing when no provider is configured', () => {
    setObservabilityTransport(null);
    expect(() => trackEvent('pet_tapped', {})).not.toThrow();
    expect(capture).not.toHaveBeenCalled();
  });

  it('allowlists feedback, password-reset, and reminder permission events without free text', () => {
    trackEvent('feedback_submitted', {
      category: 'bug',
      message: 'private report text',
      email: 'private@example.com',
    } as never);
    trackEvent('password_reset_requested', { email: 'private@example.com' } as never);
    trackEvent('reminder_permission_result', {
      permission: 'granted',
      scheduled_count: 2,
      token: 'secret-push-token',
    } as never);

    expect(capture).toHaveBeenCalledWith('feedback_submitted', { category: 'bug' });
    expect(capture).toHaveBeenCalledWith('password_reset_requested', {});
    expect(capture).toHaveBeenCalledWith('reminder_permission_result', {
      permission: 'granted',
      scheduled_count: 2,
    });
    expect(JSON.stringify(capture.mock.calls)).not.toMatch(
      /private report|private@example|secret-push-token/i,
    );
  });

  it('records only allowlisted Apple auth lifecycle fields', () => {
    trackEvent('social_auth', {
      provider: 'apple',
      outcome: 'succeeded',
      email: 'private@example.com',
      code: '12345678',
    } as never);

    expect(capture).toHaveBeenCalledWith('social_auth', {
      provider: 'apple',
      outcome: 'succeeded',
    });
    expect(JSON.stringify(capture.mock.calls)).not.toMatch(/private@example|12345678/);
  });
});
