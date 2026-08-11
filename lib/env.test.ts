describe('public environment configuration', () => {
  const originalAppEnv = process.env.EXPO_PUBLIC_APP_ENV;
  const originalConvexUrl = process.env.EXPO_PUBLIC_CONVEX_URL;
  const originalAppleAuthEnabled = process.env.EXPO_PUBLIC_APPLE_AUTH_ENABLED;
  const originalPosthogApiKey = process.env.EXPO_PUBLIC_POSTHOG_API_KEY;
  const originalPosthogHost = process.env.EXPO_PUBLIC_POSTHOG_HOST;
  const originalRcIos = process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY;
  const originalRcAndroid = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY;

  afterEach(() => {
    if (originalAppEnv === undefined) delete process.env.EXPO_PUBLIC_APP_ENV;
    else process.env.EXPO_PUBLIC_APP_ENV = originalAppEnv;
    if (originalConvexUrl === undefined) delete process.env.EXPO_PUBLIC_CONVEX_URL;
    else process.env.EXPO_PUBLIC_CONVEX_URL = originalConvexUrl;
    if (originalAppleAuthEnabled === undefined) delete process.env.EXPO_PUBLIC_APPLE_AUTH_ENABLED;
    else process.env.EXPO_PUBLIC_APPLE_AUTH_ENABLED = originalAppleAuthEnabled;
    if (originalPosthogApiKey === undefined) delete process.env.EXPO_PUBLIC_POSTHOG_API_KEY;
    else process.env.EXPO_PUBLIC_POSTHOG_API_KEY = originalPosthogApiKey;
    if (originalPosthogHost === undefined) delete process.env.EXPO_PUBLIC_POSTHOG_HOST;
    else process.env.EXPO_PUBLIC_POSTHOG_HOST = originalPosthogHost;
    if (originalRcIos === undefined) delete process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY;
    else process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY = originalRcIos;
    if (originalRcAndroid === undefined) delete process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY;
    else process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY = originalRcAndroid;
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
    delete process.env.EXPO_PUBLIC_APPLE_AUTH_ENABLED;
    delete process.env.EXPO_PUBLIC_POSTHOG_API_KEY;
    delete process.env.EXPO_PUBLIC_POSTHOG_HOST;
    delete process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY;
    delete process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY;
    let module = loadEnvironment();
    expect(module.env).toEqual({
      appEnv: 'development',
      convexUrl: '',
      appleAuthEnabled: false,
      posthogApiKey: '',
      posthogHost: '',
      revenueCatIosApiKey: '',
      revenueCatAndroidApiKey: '',
    });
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
      process.env.EXPO_PUBLIC_APPLE_AUTH_ENABLED = 'true';
      const module = loadEnvironment();

      expect(module.env).toEqual({
        appEnv,
        convexUrl: 'https://example.convex.cloud',
        appleAuthEnabled: true,
        posthogApiKey: '',
        posthogHost: '',
        revenueCatIosApiKey: '',
        revenueCatAndroidApiKey: '',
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
