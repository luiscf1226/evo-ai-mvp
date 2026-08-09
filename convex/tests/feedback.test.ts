import {
  api,
  bootstrapUser,
  convexTest,
  modules,
  schema,
} from '../../tests/convex/backendTestHarness';

describe('Convex backend: feedback reports', () => {
  it('requires authentication', async () => {
    const t = convexTest(schema, modules);
    await expect(
      t.mutation(api.feedback.submitFeedback, {
        category: 'bug',
        appVersion: '1.0.0',
        platform: 'ios',
        appEnv: 'development',
        clientRequestId: 'fb-test-unauth-01',
      }),
    ).rejects.toThrow('AUTH_REQUIRED');
  });

  it('stores a bounded report with safe metadata and rejects oversized messages', async () => {
    const t = convexTest(schema, modules);
    const { userId, authenticated } = await bootstrapUser(t);

    const result = await authenticated.mutation(api.feedback.submitFeedback, {
      category: 'idea',
      message: '  Consider a quieter home greeting.  ',
      appVersion: '0.1.0',
      platform: 'android',
      appEnv: 'preview',
      clientRequestId: 'fb-test-store-01',
    });

    expect(result.duplicate).toBe(false);
    const row = await t.run((ctx) => ctx.db.get(result.reportId));
    expect(row).toMatchObject({
      userId,
      category: 'idea',
      message: 'Consider a quieter home greeting.',
      appVersion: '0.1.0',
      platform: 'android',
      appEnv: 'preview',
      clientRequestId: 'fb-test-store-01',
    });

    await expect(
      authenticated.mutation(api.feedback.submitFeedback, {
        category: 'bug',
        message: 'x'.repeat(501),
        appVersion: '0.1.0',
        platform: 'ios',
        appEnv: 'development',
        clientRequestId: 'fb-test-store-02',
      }),
    ).rejects.toThrow('FEEDBACK_MESSAGE_TOO_LONG');
  });

  it('is idempotent for the same clientRequestId and rate-limits bursts', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);

    const first = await authenticated.mutation(api.feedback.submitFeedback, {
      category: 'bug',
      appVersion: '0.1.0',
      platform: 'web',
      appEnv: 'development',
      clientRequestId: 'fb-test-idem-01',
    });
    const second = await authenticated.mutation(api.feedback.submitFeedback, {
      category: 'bug',
      appVersion: '0.1.0',
      platform: 'web',
      appEnv: 'development',
      clientRequestId: 'fb-test-idem-01',
    });
    expect(second.duplicate).toBe(true);
    expect(second.reportId).toEqual(first.reportId);

    for (let index = 0; index < 4; index += 1) {
      await authenticated.mutation(api.feedback.submitFeedback, {
        category: 'other',
        message: `Unique note ${index}`,
        appVersion: '0.1.0',
        platform: 'web',
        appEnv: 'development',
        clientRequestId: `fb-test-rate-${index}`,
      });
    }

    await expect(
      authenticated.mutation(api.feedback.submitFeedback, {
        category: 'other',
        message: 'One more unique note',
        appVersion: '0.1.0',
        platform: 'web',
        appEnv: 'development',
        clientRequestId: 'fb-test-rate-over',
      }),
    ).rejects.toThrow('FEEDBACK_RATE_LIMITED');
  });

  it('exports reports only with the admin secret', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);
    process.env.FEEDBACK_ADMIN_SECRET = 'feedback-admin-secret';

    await authenticated.mutation(api.feedback.submitFeedback, {
      category: 'confusing',
      message: 'Where is night reflection?',
      appVersion: '0.1.0',
      platform: 'ios',
      appEnv: 'production',
      clientRequestId: 'fb-test-admin-01',
    });

    await expect(
      t.action(api.feedback.exportFeedbackReports, { adminSecret: 'wrong-secret' }),
    ).rejects.toThrow('FEEDBACK_ADMIN_UNAUTHORIZED');

    const exported = await t.action(api.feedback.exportFeedbackReports, {
      adminSecret: 'feedback-admin-secret',
      limit: 10,
    });
    expect(exported).toHaveLength(1);
    expect(exported[0]).toMatchObject({
      category: 'confusing',
      message: 'Where is night reflection?',
      platform: 'ios',
    });
  });
});
