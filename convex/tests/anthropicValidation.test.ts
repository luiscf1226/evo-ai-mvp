import {
  convexTest,
  insertUser,
  internal,
  modules,
  schema,
} from '../../tests/convex/backendTestHarness';

describe('Anthropic live validation support', () => {
  it('creates an isolated fixture, summarizes only accounting metadata, and cleans up', async () => {
    const t = convexTest(schema, modules);
    const fixture = await t.mutation(internal.anthropicValidation.prepare, {
      runId: 'test-run-1234',
    });
    const requestIds = {
      plan: 'anthropic-plan-test',
      coach: 'anthropic-coach-test',
      morning: 'anthropic-morning-test',
      night: 'anthropic-night-test',
    };

    await t.run(async (ctx) => {
      const rows = [
        ['plan_generation', requestIds.plan, 8],
        ['coach_message', requestIds.coach, 1],
        ['morning_checkin', requestIds.morning, 1],
        ['night_reflection', requestIds.night, 1],
      ] as const;
      for (const [actionType, requestId, creditCost] of rows) {
        await ctx.db.insert('aiUsage', {
          userId: fixture.userId,
          actionType,
          status: 'succeeded',
          creditCost,
          requestId,
          modelUsed: 'claude-test',
          inputTokenEstimate: 20,
          outputTokenEstimate: 10,
          costEstimate: 0.001,
          createdAt: Date.now(),
        });
      }
    });

    const summary = await t.query(internal.anthropicValidation.summarize, {
      userId: fixture.userId,
      requestIds,
    });
    expect(summary).toMatchObject({
      allSucceeded: true,
      tokenAccountingValid: true,
      totalCredits: 11,
      expectedCreditTotal: 11,
    });
    expect(JSON.stringify(summary)).not.toMatch(
      /Construir una rutina|Ayúdame|Completé|Tengo poco tiempo/,
    );

    await expect(
      t.mutation(internal.anthropicValidation.cleanup, { userId: fixture.userId }),
    ).resolves.toEqual({ deleted: true });
    await expect(t.run((ctx) => ctx.db.get(fixture.userId))).resolves.toBeNull();
    await expect(
      t.run((ctx) =>
        ctx.db
          .query('aiUsage')
          .withIndex('by_userId', (builder) => builder.eq('userId', fixture.userId))
          .collect(),
      ),
    ).resolves.toEqual([]);
  });

  it('refuses to clean up a non-validation user', async () => {
    const t = convexTest(schema, modules);
    const userId = await insertUser(t);

    await expect(t.mutation(internal.anthropicValidation.cleanup, { userId })).rejects.toThrow(
      'VALIDATION_FIXTURE_REQUIRED',
    );
    await expect(t.run((ctx) => ctx.db.get(userId))).resolves.not.toBeNull();
  });

  it('rejects unsafe fixture identifiers', async () => {
    const t = convexTest(schema, modules);

    await expect(
      t.mutation(internal.anthropicValidation.prepare, { runId: '../production' }),
    ).rejects.toThrow('INVALID_VALIDATION_RUN_ID');
  });
});
