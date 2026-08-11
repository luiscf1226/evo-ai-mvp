# Evo AI MVP

Evo AI is a pet-first personal growth app concept.

The repository also contains the Spanish launch landing in `apps/landing`. It
collects early-access signups in Convex and can be deployed independently on
Vercel.

The product helps users turn personal goals into daily missions with AI, XP, coins, streaks, rewards, a companion pet, and a non-human evolving avatar.

## Product Direction

Evo AI should not feel like a task list.

The core experience is:

1. The user opens the app.
2. The pet greets them.
3. The pet coordinates 2-3 daily missions.
4. The user completes missions or talks with the pet.
5. Missions disappear after completion.
6. XP, coins, streaks, progress, and unlocks update.

## MVP Stack

- React Native `0.86` + Expo SDK `57`
- TypeScript (strict)
- Expo Router (file-based routing)
- Convex (backend and database)
- React Native Reanimated
- Expo Notifications
- RevenueCat

AI calls are controlled from the backend through usage limits. XP, coins, streaks, rewards, payments, and unlocks should be backend logic and should not require AI calls.

## Requirements

- Node.js 20 or newer (developed on 22)
- npm 10 or newer
- iOS: **Xcode 26 or newer** (Swift tools 6.2) plus an installed iOS Simulator runtime
- Android: Android Studio with an emulator or a device

Expo SDK 57 builds `ExpoModulesJSI` from a Swift package that declares Swift tools `6.2.0`. On Xcode 16.4 (Swift 6.1) the native build fails with `package 'apple' is using Swift tools version 6.2.0 but the installed version is 6.1.0`, and Expo Go 57 crashes at startup inside `react-native-worklets`. Metro, TypeScript, linting and the web target all work on the older toolchain — only the native iOS build needs Xcode 26.

## Setup

```bash
npm install
cp .env.example .env
npm run convex:once
```

The first Convex command configures a development deployment, generates the typed API in `convex/_generated/`, pushes the schema and functions, and writes the local deployment URL to `.env.local`.

Then fill in any remaining values in `.env`. Only non-secret values belong there: Expo inlines every `EXPO_PUBLIC_*` variable into the client bundle. Secrets (AI provider keys, webhook secrets) live in the Convex deployment environment.

| Variable                                 | Required | Description                                                      |
| ---------------------------------------- | -------- | ---------------------------------------------------------------- |
| `EXPO_PUBLIC_APP_ENV`                    | no       | `development` \| `preview` \| `production`                       |
| `EXPO_PUBLIC_CONVEX_URL`                 | yes      | Public Convex URL; generated in `.env.local`                     |
| `EXPO_PUBLIC_APPLE_AUTH_ENABLED`         | no       | `true` exposes Apple sign-in in configured iOS native builds     |
| `EXPO_PUBLIC_POSTHOG_API_KEY`            | no       | Public PostHog project token; blank disables telemetry           |
| `EXPO_PUBLIC_POSTHOG_HOST`               | no       | Regional ingestion host paired with the project token            |
| `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY`     | no       | RevenueCat public Apple SDK key; billing unavailable when blank  |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY` | no       | RevenueCat public Google SDK key; billing unavailable when blank |

Convex deployment settings and secrets (never `EXPO_PUBLIC_*`):

| Variable                  | Required          | Description                                                                |
| ------------------------- | ----------------- | -------------------------------------------------------------------------- |
| `AUTH_APPLE_ID`           | for Apple sign-in | Apple Services ID; configure together with `AUTH_APPLE_SECRET`             |
| `AUTH_APPLE_SECRET`       | for Apple sign-in | Server-only signed Apple client-secret JWT                                 |
| `SITE_URL`                | for OAuth         | Trusted HTTPS web origin used to validate authentication redirects         |
| `REVENUECAT_WEBHOOK_AUTH` | for live billing  | Exact `Authorization` header value from the RevenueCat webhook integration |
| `ALLOW_PLAN_OVERRIDE`     | no                | Set `true` only on non-prod deployments to enable Profile → setDevPlan     |

Read client env values through `lib/env.ts` instead of touching `process.env` directly.
Apple Developer setup, secret rotation, device acceptance, and rollback are documented in
[`docs/apple-auth-setup.md`](docs/apple-auth-setup.md).

### EAS environments and native builds

`eas.json` defines three build profiles. Each profile explicitly selects the EAS environment with
the same name, so development, preview, and production never accidentally share a Convex
deployment, PostHog project, or RevenueCat app:

| Profile       | Artifact                                        | EAS environment |
| ------------- | ----------------------------------------------- | --------------- |
| `development` | Internal dev client for a registered device     | `development`   |
| `preview`     | Internal iOS ad hoc build or installable APK    | `preview`       |
| `production`  | Store-signed AAB/IPA for Google Play/TestFlight | `production`    |

The CTO must first sign in to the Expo organization and link this checkout once. `eas init` writes
the EAS project ID to `expo.extra.eas.projectId` in `app.json`; commit that generated ID rather
than inventing one:

```bash
npx eas-cli@latest login
npx eas-cli@latest init
```

For **each** EAS environment (`development`, `preview`, and `production`), create the public client
variables below with that environment's real values. These are intentionally plaintext because
Expo embeds every `EXPO_PUBLIC_*` value in the installed app:

```bash
npx eas-cli@latest env:set development --name EXPO_PUBLIC_CONVEX_URL --value https://YOUR-DEV.convex.cloud --visibility plaintext
npx eas-cli@latest env:set development --name EXPO_PUBLIC_APPLE_AUTH_ENABLED --value false --visibility plaintext
npx eas-cli@latest env:set development --name EXPO_PUBLIC_POSTHOG_API_KEY --value YOUR_DEV_POSTHOG_TOKEN --visibility plaintext
npx eas-cli@latest env:set development --name EXPO_PUBLIC_POSTHOG_HOST --value https://us.i.posthog.com --visibility plaintext
npx eas-cli@latest env:set development --name EXPO_PUBLIC_REVENUECAT_IOS_API_KEY --value YOUR_DEV_APPLE_PUBLIC_SDK_KEY --visibility plaintext
npx eas-cli@latest env:set development --name EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY --value YOUR_DEV_GOOGLE_PUBLIC_SDK_KEY --visibility plaintext
```

Repeat those six commands with `preview` and `production` as the first argument and the matching
deployment values. `EXPO_PUBLIC_APP_ENV` is already fixed per profile in `eas.json`; do not create a
competing EAS value. Confirm the mapping without starting or paying for a build:

```bash
npx eas-cli@latest config --platform ios --profile development --non-interactive
npx eas-cli@latest config --platform android --profile preview --non-interactive
npx eas-cli@latest config --platform ios --profile production --non-interactive
```

Do not put `AUTH_APPLE_SECRET`, `EVO_AI_API_KEY`, or `REVENUECAT_WEBHOOK_AUTH` in EAS. Set them on
the matching Convex deployment with `npx convex env set`; they must never enter a client bundle.

#### Device build commands

Register the test iPhone once, then produce its iOS development client:

```bash
npx eas-cli@latest device:create
npx eas-cli@latest build --platform ios --profile development
```

After installing the client, start Metro with the development values in the local `.env`:

```bash
npx expo start --dev-client
```

Produce an Android internal APK that runs without Metro:

```bash
npx eas-cli@latest build --platform android --profile preview
```

The `preview` iOS profile produces an ad hoc internal build. TestFlight uses the store-signed
`production` profile instead:

```bash
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios --profile production --latest
```

No paid build is needed to validate this configuration. Before the first real build/submission,
the CTO must supply:

| Credential                       | Needed for                                                                                                  |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Apple Developer team ID          | Signing the `com.evoai.app` development, ad hoc, and App Store builds                                       |
| App Store Connect numeric app ID | Submitting the existing `com.evoai.app` record to TestFlight (`ascAppId` when submission is automated)      |
| App Store Connect API key        | Non-interactive iOS device registration, signing refresh, and submission                                    |
| Google Play service-account JSON | Automated Play submission; store it in EAS credentials or a secure ignored path, never commit the JSON file |

EAS may generate and manage the iOS certificates/provisioning profiles and Android keystore, but
only an authorized Apple/Google account owner can grant that access. An iOS ad hoc build also
requires every test device UDID to be registered before the build.

### Analytics and error tracking

PostHog is the single provider for product analytics and basic handled-error reporting. The app
uses only anonymous SDK identities and disables lifecycle capture, GeoIP enrichment, feature flag
requests, session replay, and touch/screen autocapture. Product code must use the typed functions
in `lib/observability/`; do not import the PostHog client directly. Runtime allowlists discard
unknown fields and invalid values, and the error API accepts an operation name instead of the
original exception so goal, reflection, and conversation text cannot enter telemetry.

Choose the US or EU project region before setting `EXPO_PUBLIC_POSTHOG_HOST`; PostHog does not let
an existing project change regions. Source-map upload credentials are build-only values and must
not use the `EXPO_PUBLIC_` prefix. Configure `POSTHOG_CLI_API_KEY`, `POSTHOG_CLI_PROJECT_ID`, and
`POSTHOG_CLI_HOST` in EAS when enabling symbolicated production error reports.

The Convex-only `AIService` runs in deterministic mock mode when no provider key is present. To
connect a provider later, set these values in the Convex deployment environment (never in an
`EXPO_PUBLIC_*` variable):

| Variable          | Required for live AI | Description                                                                  |
| ----------------- | -------------------- | ---------------------------------------------------------------------------- |
| `EVO_AI_PROVIDER` | no                   | `anthropic`, `mock`, or `http_json`; defaults to Anthropic when a key is set |
| `EVO_AI_API_KEY`  | yes                  | Server-side Anthropic/provider key                                           |
| `EVO_AI_API_URL`  | for `http_json` only | JSON provider adapter endpoint                                               |
| `EVO_AI_MODEL`    | no                   | Provider model; Anthropic defaults to `claude-haiku-4-5`                     |

The Anthropic adapter calls the Messages API and uses structured outputs when a response schema is
present. The legacy `http_json` adapter sends `model`, `system`, `prompt`, `responseFormat`, and
`responseSchema`, and accepts `{ "output": <JSON>, "usage": { ... } }`. This boundary keeps
provider-specific code out of product services.

## Commands

| Command                      | What it does                                                             |
| ---------------------------- | ------------------------------------------------------------------------ |
| `npm start`                  | Start the Metro dev server (press `i` / `a` to open a simulator)         |
| `npm run ios`                | Build and run the native iOS app on a simulator                          |
| `npm run android`            | Build and run the native Android app                                     |
| `npm run web`                | Run the app in a browser                                                 |
| `npm run landing:dev`        | Run the launch landing at `http://localhost:3000`                        |
| `npm run landing:build`      | Create a production build of the launch landing                          |
| `npm run landing:typecheck`  | Typecheck the Next.js launch landing                                     |
| `npm run landing:lint`       | Lint the Next.js launch landing                                          |
| `npm run convex:dev`         | Start Convex, push changes, and watch backend files                      |
| `npm run convex:once`        | Push Convex once and exit                                                |
| `npm run convex:codegen`     | Regenerate `convex/_generated/`                                          |
| `npm run convex:health`      | Execute `health:healthCheck` against the dev deployment                  |
| `npm run convex:seed`        | Idempotently create the starter Free/Pro/Max catalog                     |
| `npm run convex:seed-status` | Show catalog totals by plan and avatar/pet target                        |
| `npm run convex:typecheck`   | Typecheck the Convex runtime project                                     |
| `npm test`                   | Run the Jest unit and backend integration test suite                     |
| `npm run test:watch`         | Re-run affected tests while files change                                 |
| `npm run test:coverage`      | Run tests and write the coverage report to `coverage/`                   |
| `npm run typecheck`          | `tsc --noEmit`                                                           |
| `npm run lint`               | ESLint                                                                   |
| `npm run lint:fix`           | ESLint with autofix                                                      |
| `npm run format`             | Prettier write                                                           |
| `npm run format:check`       | Prettier check                                                           |
| `npm run check`              | typecheck + lint + format check + unit/integration tests + landing build |
| `npm run ci:frontend`        | Full Expo PR validation and Android/iOS/web export                       |
| `npm run ci:backend`         | Isolated Convex schema, generated API, seed, and behavior checks         |

## Developer workflow

### Pre-push gate

`npm run check` alone does **not** match Backend CI. Local `check` covers TypeScript, Convex
TypeScript, lint, Prettier, and Jest. It does **not** push Convex, verify that committed
`convex/_generated/` matches a fresh codegen run, or execute the backend verification mutations.

Before every push, run:

```bash
git fetch origin && git rebase origin/main
npm run check && npm run ci:backend
```

`ci:backend` is `convex:once` → `convex:generated-check` → `convex:verify`. That is the same
sequence Backend and Database CI runs, so stale or hand-edited generated files fail locally
instead of only on GitHub.

### `convex:once` versus `convex:codegen`

| Script                   | Command             | When to use                                                                                                                                                                                                             |
| ------------------------ | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run convex:once`    | `convex dev --once` | **Default.** Provisions an anonymous local backend if needed, regenerates `convex/_generated/`, pushes schema/functions, then exits. No Convex account or `CONVEX_DEPLOYMENT` required — this is why CI is secret-free. |
| `npm run convex:codegen` | `convex codegen`    | Regenerate typed API **only** when a deployment is already configured (`CONVEX_DEPLOYMENT` / linked project). Does not push functions. Fails in fresh worktrees and agent checkouts that have never run `convex:once`.  |

Prefer `npm run convex:once` after changing Convex functions, validators, or schema. Reach for
`convex:codegen` only when you already have a working local or cloud deployment and need a
codegen-only refresh.

`npm run convex:dev` is the long-running watch mode for day-to-day backend work. It is not a
substitute for the pre-push gate above.

### Generated Convex API

- `convex/_generated/` is **committed**. The app and tests import `api`, `internal`, `Id`, and
  server helpers from those files for end-to-end typing.
- **Never hand-edit** anything under `convex/_generated/` (including `api.d.ts` / `api.js`).
  Edits are overwritten on the next codegen and fail `convex:generated-check`.
- After backend source changes, regenerate with `npm run convex:once`, then commit any updates
  under `convex/_generated/` together with the function/schema change.
- On merge conflicts in `convex/_generated/*`, take `main`'s version and regenerate with
  `npm run convex:once` — do not resolve by hand-merging generated output.
- `npm run convex:generated-check` runs `git diff --exit-code -- convex/_generated` and is part of
  `ci:backend`. If it fails, regenerate and commit; do not skip the check.

## Pull request validation

Every pull request runs two secret-free GitHub Actions workflows:

- **Frontend CI** installs from the lockfile, runs the TypeScript, Convex TypeScript, lint,
  formatting, and Expo Doctor checks, then produces Android, iOS, and web bundles.
- **Backend and Database CI** provisions an anonymous local Convex deployment, verifies that the
  committed generated API is current, applies the schema, seeds the starter catalog, and runs the
  backend health and domain verification functions.

Both workflows also run after changes land on `main` and can be started manually. They use Node
`22.13.0`, matching React Native's supported engine range, and receive read-only repository
permissions. The backend workflow never connects to a shared development or production database.

Locally, mirror both gates with `npm run check && npm run ci:backend` before opening or updating a
pull request (see [Pre-push gate](#pre-push-gate)).

### Running Convex locally

Convex supports a local deployment without an account. Start it in one terminal:

```bash
npm run convex:dev
```

Then start Expo in a second terminal:

```bash
npm start
```

`convex dev` writes `CONVEX_DEPLOYMENT`, `EXPO_PUBLIC_CONVEX_URL`, and `EXPO_PUBLIC_CONVEX_SITE_URL` to the git-ignored `.env.local`. Restart Expo after the URL changes so the public value is rebundled.

For a one-shot push and codegen (setup, agents, CI, or after pulling schema/function changes), use
`npm run convex:once` instead of the watch command. See
[`convex:once` versus `convex:codegen`](#convexonce-versus-convexcodegen).

To verify the backend directly:

```bash
npm run convex:health
```

Expected result:

```json
{
  "service": "evo-ai-backend",
  "status": "ok",
  "version": 1
}
```

Bootstrap the starter avatar and pet catalog after the backend is running:

```bash
npm run convex:seed
npm run convex:seed-status
```

The seed is safe to run repeatedly. It creates or reconciles six prototype-aligned items: one avatar item and one pet item for each Free, Pro, and Max plan. The mutation is internal, so app clients cannot invoke catalog administration.

Run `npx convex login` before `npm run convex:dev` if you want to link this checkout to a cloud Convex project instead.

### Running on iOS

`npm run ios` runs `expo prebuild` and builds the native project. Two gotchas seen on macOS:

1. If `pod install` fails with a Unicode/encoding error, the shell locale is not UTF-8:

   ```bash
   export LANG=en_US.UTF-8
   ```

2. If `xcodebuild` reports `Unable to find a destination matching the provided destination specifier`, the installed simulator runtime is older than the Xcode SDK. Install a matching one:

   ```bash
   xcodebuild -downloadPlatform iOS
   ```

The generated `ios/` and `android/` folders are build output and are git-ignored — never edit them by hand. Native configuration belongs in `app.json`.

## Project Structure

```text
app/                      # Expo Router routes (file-based)
  _layout.tsx             # Root stack + providers
  index.tsx               # Temporary entry screen
  +not-found.tsx
  (auth)/
    welcome.tsx           # Pantalla 1 - Bienvenida       -> Issues 02, 05
    sign-in.tsx           # Sign in / sign up             -> Issue 05
  (onboarding)/
    setup.tsx             # Pantalla 2 - areas y objetivo -> Issues 09-10
    plan-preview.tsx      # Pantalla 3 - plan por IA      -> Issues 12-13
  (tabs)/                 # Home | Progreso | Amigos | Perfil
    index.tsx             # Pantalla 4 - Pet Mission Hub  -> Issues 18-20
    progress.tsx          # Pantalla 5 - progreso         -> Issues 24-25
    friends.tsx           # Pantalla 6a - amigos y retos  -> Issues 28-29
    profile.tsx           # Pantalla 6b - perfil          -> Issues 06, 26, 32
components/
  providers/               # Root service providers (Convex)
  system/                  # Temporary foundation/status surfaces
  ui/                     # Shared primitives          -> Issue 02
  pet/                    # Pet states and animations
  missions/               # Mission cards and bubbles
  gamification/           # XP, coins, streaks, levels
  avatar/                 # Non-human avatar
convex/
  schema.ts               # Typed MVP data model       -> Issue 04
  validators.ts           # Shared domain validators   -> Issue 04
  seed.ts                 # Starter catalog seed       -> Issue 04
  health.ts               # Backend health query       -> Issue 03
  _generated/             # Checked-in typed API
lib/
  theme/                  # Design tokens              -> Issue 02
  constants/              # Shared route constants
  utils/
  env.ts                  # Typed public env access
assets/                   # Images and app icons
```

The route graph mirrors the 6-screen validation prototype (`prototipo_6_pantallas_evo_ai.md`) so screens can be implemented without route churn. Main navigation is 4 tabs: Home, Progreso, Amigos, Perfil.

### Routing conventions

- Routes live in `app/` and are grouped with Expo Router groups: `(auth)`, `(onboarding)`, `(tabs)`.
- Navigate with the constants in `lib/constants/routes.ts`, not with hardcoded strings.
- Typed routes are enabled (`experiments.typedRoutes`), so `Href` values are checked at compile time.
- Path alias: `@/` maps to the repo root, e.g. `import { ROUTES } from '@/lib/constants/routes'`.

## Current Status

Foundation Issues 01-04 are in place: Expo + TypeScript and routing, the shared pet-first visual system, a working Convex provider/query pipeline, and the typed MVP data model with its initial avatar/pet catalog. The temporary style guide shows live backend health when a deployment URL is configured. Product screens remain intentional placeholders for their owning feature issues.

## Main Docs

- `especificacion_tecnica_funcional_mvp_app_crecimiento_ia.md`
- `requerimientos_funcionalidades_evo_ai.md`
- `system_design_evo_ai.md`
- `prototipo_6_pantallas_evo_ai.md`
- `github_issues_plan_evo_ai_mvp.md`
- `docs/anthropic-live-validation.md` — isolated live-provider smoke-test runbook

## Plans

- Free
- Pro
- Max

## Assets

MVP visual assets are in `assets/mvp/`. App icon and splash images are in `assets/images/`.
