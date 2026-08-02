import PostHog from 'posthog-react-native';

import { env } from '@/lib/env';

import { setObservabilityTransport, type AnalyticsTransport } from './analytics';

let initialized = false;

export function initializeObservability() {
  if (initialized) return;
  initialized = true;

  if (!env.posthogApiKey || !env.posthogHost) return;

  const client = new PostHog(env.posthogApiKey, {
    host: env.posthogHost,
    captureAppLifecycleEvents: false,
    disableGeoip: true,
    disableRemoteFeatureFlags: true,
    enableSessionReplay: false,
    preloadFeatureFlags: false,
    sendFeatureFlagEvent: false,
    setDefaultPersonProperties: false,
  });

  const posthogTransport: AnalyticsTransport = {
    capture(event, properties) {
      client.capture(event, properties);
    },
    captureException(error, properties) {
      client.captureException(error, properties);
    },
  };

  setObservabilityTransport(posthogTransport);
}
