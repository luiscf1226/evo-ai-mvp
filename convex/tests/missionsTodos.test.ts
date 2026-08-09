import {
  api,
  convexTest,
  schema,
  modules,
  bootstrapUser,
} from '../../tests/convex/backendTestHarness';

describe('Convex backend: mission todos', () => {
  it('creates a quick todo as today’s manual mission with safe defaults', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);

    const mission = await authenticated.mutation(api.missions.createQuickTodo, {
      title: '  Comprar agua  ',
    });

    expect(mission).toMatchObject({
      title: 'Comprar agua',
      description: 'Comprar agua',
      estimatedMinutes: 15,
      difficulty: 'easy',
      importance: 'medium',
      source: 'manual',
      status: 'active_today',
    });

    const home = await authenticated.query(api.home.getHomeState);
    expect(home.missions.map((item) => item.title)).toContain('Comprar agua');
  });

  it('rejects short quick-todo titles and returns Home missions beyond three', async () => {
    const t = convexTest(schema, modules);
    const { authenticated } = await bootstrapUser(t);

    await expect(
      authenticated.mutation(api.missions.createQuickTodo, { title: 'ab' }),
    ).rejects.toThrow('INVALID_MISSION_TITLE');

    for (let index = 1; index <= 4; index += 1) {
      await authenticated.mutation(api.missions.createQuickTodo, {
        title: `Tarea número ${index}`,
      });
    }

    const home = await authenticated.query(api.home.getHomeState);
    expect(home.missions).toHaveLength(4);
  });
});
