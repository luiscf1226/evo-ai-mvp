import type { ReactNode } from 'react';
import { ConvexProvider, ConvexReactClient } from 'convex/react';

import { env } from '@/lib/env';

export const convexClient = env.convexUrl
  ? new ConvexReactClient(env.convexUrl, {
      unsavedChangesWarning: false,
    })
  : null;

export const isConvexConfigured = convexClient !== null;

/**
 * Keeps static builds usable without private deployment configuration while
 * wrapping the complete app tree whenever EXPO_PUBLIC_CONVEX_URL is present.
 */
export function ConvexClientProvider({ children }: { children: ReactNode }) {
  if (!convexClient) {
    return children;
  }

  return <ConvexProvider client={convexClient}>{children}</ConvexProvider>;
}
