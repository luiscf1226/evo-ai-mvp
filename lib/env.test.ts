describe('public environment configuration', () => {
  const originalAppEnv = process.env.EXPO_PUBLIC_APP_ENV;
  const originalConvexUrl = process.env.EXPO_PUBLIC_CONVEX_URL;

  afterEach(() => {
    if (originalAppEnv === undefined) delete process.env.EXPO_PUBLIC_APP_ENV;
    else process.env.EXPO_PUBLIC_APP_ENV = originalAppEnv;
    if (originalConvexUrl === undefined) delete process.env.EXPO_PUBLIC_CONVEX_URL;
    else process.env.EXPO_PUBLIC_CONVEX_URL = originalConvexUrl;
    jest.resetModules();
  });

  function loadEnvironment() {
    jest.resetModules();
    // The module reads its environment at import time, so each case needs a fresh CommonJS load.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('./env') as typeof import('./env');
  }

  it('defaults unknown or absent app environments to development', () => {
    delete process.env.EXPO_PUBLIC_APP_ENV;
    delete process.env.EXPO_PUBLIC_CONVEX_URL;
    let module = loadEnvironment();
    expect(module.env).toEqual({ appEnv: 'development', convexUrl: '' });
    expect(module.isDevEnv).toBe(true);

    process.env.EXPO_PUBLIC_APP_ENV = 'staging';
    module = loadEnvironment();
    expect(module.env.appEnv).toBe('development');
  });

  it.each(['development', 'preview', 'production'] as const)(
    'accepts the documented %s environment',
    (appEnv) => {
      process.env.EXPO_PUBLIC_APP_ENV = appEnv;
      process.env.EXPO_PUBLIC_CONVEX_URL = 'https://example.convex.cloud';
      const module = loadEnvironment();

      expect(module.env).toEqual({
        appEnv,
        convexUrl: 'https://example.convex.cloud',
      });
      expect(module.isDevEnv).toBe(appEnv === 'development');
      expect(module.requireEnv('convexUrl')).toBe('https://example.convex.cloud');
    },
  );

  it('throws a clear message only when a required value is missing', () => {
    delete process.env.EXPO_PUBLIC_APP_ENV;
    delete process.env.EXPO_PUBLIC_CONVEX_URL;
    const { requireEnv } = loadEnvironment();
    expect(() => requireEnv('convexUrl')).toThrow(
      'Missing environment variable for "convexUrl". Copy .env.example to .env and fill it in.',
    );
    expect(requireEnv('appEnv')).toBe('development');
  });
});
