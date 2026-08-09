import {
  bootstrapUser,
  convexTest,
  internal,
  modules,
  schema,
} from '../../tests/convex/backendTestHarness';

describe('Convex backend: speech_to_text', () => {
  it('transcribes in mock mode and meters speech credits by duration', async () => {
    const t = convexTest(schema, modules);
    const { userId } = await bootstrapUser(t);

    const result = await t.action(internal.speech.transcribeAudioInternal, {
      userId,
      audioBase64: Buffer.from('fake-audio').toString('base64'),
      mimeType: 'audio/mp4',
      durationSeconds: 60,
      requestId: 'speech-test-happy-path-1',
    });

    expect(result).toEqual({
      ok: true,
      text: 'Quiero construir una rutina que pueda mantener con constancia.',
      creditCost: 1,
    });

    const usage = await t.run(async (ctx) =>
      ctx.db
        .query('aiUsage')
        .withIndex('by_userId_and_actionType_and_createdAt', (builder) =>
          builder.eq('userId', userId).eq('actionType', 'speech_to_text'),
        )
        .collect(),
    );
    expect(usage).toHaveLength(1);
    expect(usage[0]).toMatchObject({
      status: 'succeeded',
      creditCost: 1,
      actionType: 'speech_to_text',
    });
  });

  it('charges two credits for a 61-second reservation through the shared cost helper path', async () => {
    const t = convexTest(schema, modules);
    const { userId } = await bootstrapUser(t);

    // Duration is capped at 60 for the public action; exercise the 2-credit path via reserve.
    await expect(
      t.mutation(internal.usageLimits.reserveAIUsage, {
        userId,
        actionType: 'speech_to_text',
        requestId: 'speech-test-two-credits',
        modelUsed: 'test',
        durationSeconds: 61,
      }),
    ).resolves.toMatchObject({ creditCost: 2, reused: false });
  });

  it('rejects invalid mime types without reserving usage', async () => {
    const t = convexTest(schema, modules);
    const { userId } = await bootstrapUser(t);

    const result = await t.action(internal.speech.transcribeAudioInternal, {
      userId,
      audioBase64: 'YWJj',
      mimeType: 'image/png',
      durationSeconds: 2,
      requestId: 'speech-test-bad-mime',
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'INVALID_AUDIO_MIME_TYPE' },
    });

    const usage = await t.run(async (ctx) =>
      ctx.db
        .query('aiUsage')
        .withIndex('by_userId_and_actionType_and_createdAt', (builder) =>
          builder.eq('userId', userId).eq('actionType', 'speech_to_text'),
        )
        .collect(),
    );
    expect(usage).toHaveLength(0);
  });
});
