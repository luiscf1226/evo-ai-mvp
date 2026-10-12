import { httpRouter } from 'convex/server';

import { internal } from './_generated/api';
import { httpAction } from './_generated/server';
import { adminHttp } from './adminAdapter';
import { auth } from './auth';
import { timingSafeEqual } from './lib/timingSafeEqual';

const http = httpRouter();

auth.addHttpRoutes(http);

/**
 * RevenueCat server notifications. Configure the dashboard Authorization header to match
 * the Convex deployment env var `REVENUECAT_WEBHOOK_AUTH` exactly.
 */
http.route({
  path: '/revenuecat/webhook',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    const secret = process.env.REVENUECAT_WEBHOOK_AUTH;
    if (!secret) {
      return new Response('RevenueCat webhook is not configured', { status: 503 });
    }

    const authorization = request.headers.get('Authorization') ?? '';
    if (!timingSafeEqual(authorization, secret)) {
      return new Response('Unauthorized', { status: 401 });
    }

    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return new Response('Invalid JSON', { status: 400 });
    }

    await ctx.runMutation(internal.subscriptions.applyRevenueCatWebhook, { payload });
    return new Response(null, { status: 200 });
  }),
});

/** Dashboard de admin multi-app (luiscf1226/lcf-admin). Pide `Authorization: Bearer <ADMIN_API_TOKEN>`. */
http.route({
  pathPrefix: '/admin/',
  method: 'GET',
  handler: adminHttp,
});

export default http;
