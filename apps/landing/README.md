# Evo AI launch landing

Spanish announcement and waitlist site for Evo AI.

## Local development

From the repository root:

```bash
npm install
npm run landing:dev
```

Set `NEXT_PUBLIC_CONVEX_URL` to the deployment that contains `waitlist.join`.
For local work, the server action also accepts the root app's existing
`EXPO_PUBLIC_CONVEX_URL`.

## Vercel

Create a separate Vercel project connected to this repository and set its root
directory to `apps/landing`. Use the standard Next.js preset and configure:

- `NEXT_PUBLIC_CONVEX_URL`: public Convex deployment URL.
- `NEXT_PUBLIC_SITE_URL`: canonical `https://` URL for metadata and sitemap.
- `NEXT_PUBLIC_TESTFLIGHT_URL`: leave blank until an official invite exists.
- `NEXT_PUBLIC_APP_STORE_URL`: leave blank until the App Store listing exists.
- `NEXT_PUBLIC_GOOGLE_PLAY_URL`: leave blank until the Play Store listing exists.

The current interface intentionally displays the waitlist CTA until official
store URLs are available.
