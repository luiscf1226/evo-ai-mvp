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

## CI

`Landing Web CI` runs for landing-related pull request and `main` changes. It installs the root
workspace, then typechecks, lints, and builds the Next.js application with
`npm run landing:check`.

## Vercel

The landing is linked to the standalone `evo-ai-landing` Vercel project. It is intentionally not
connected to Vercel Git auto-deployments: GitHub Actions is the only deployment path.

`Deploy Landing to Vercel` is manual-only (`workflow_dispatch`). In GitHub Actions, choose the
branch or tag to deploy, then choose either `preview` or `production`. The workflow uses the
matching `vercel-preview` or `vercel-production` GitHub environment and deploys Vercel's prebuilt
output. Production is restricted to the `main` branch by both the workflow and the GitHub
environment deployment policy.

Each GitHub environment requires these secrets:

- `VERCEL_TOKEN`: Vercel access token used by the CLI.
- `VERCEL_ORG_ID`: Vercel team or account ID.
- `VERCEL_PROJECT_ID`: ID of the `evo-ai-landing` project.

Configure these public values in the matching Vercel Preview and Production environments:

- `NEXT_PUBLIC_CONVEX_URL`: public Convex deployment URL.
- `NEXT_PUBLIC_SITE_URL`: canonical `https://` URL for metadata and sitemap.
- `NEXT_PUBLIC_TESTFLIGHT_URL`: leave blank until an official invite exists.
- `NEXT_PUBLIC_APP_STORE_URL`: leave blank until the App Store listing exists.
- `NEXT_PUBLIC_GOOGLE_PLAY_URL`: leave blank until the Play Store listing exists.

The deployment workflow fails before building when `NEXT_PUBLIC_CONVEX_URL` or
`NEXT_PUBLIC_SITE_URL` is missing. This prevents publishing a landing page whose waitlist cannot
reach its backend.

The current interface intentionally displays the waitlist CTA until official
store URLs are available.

Do not place Vercel credentials in `.env` files or repository variables. The local `.vercel`
directory is ignored and contains only project linkage and pulled build configuration.
