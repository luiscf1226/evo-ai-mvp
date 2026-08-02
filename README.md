# Evo AI MVP

Evo AI is a pet-first personal growth app concept.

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

| Variable                      | Required | Description                                            |
| ----------------------------- | -------- | ------------------------------------------------------ |
| `EXPO_PUBLIC_APP_ENV`         | no       | `development` \| `preview` \| `production`             |
| `EXPO_PUBLIC_CONVEX_URL`      | yes      | Public Convex URL; generated in `.env.local`           |
| `EXPO_PUBLIC_POSTHOG_API_KEY` | no       | Public PostHog project token; blank disables telemetry |
| `EXPO_PUBLIC_POSTHOG_HOST`    | no       | Regional ingestion host paired with the project token  |

Read client env values through `lib/env.ts` instead of touching `process.env` directly.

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

| Variable          | Required for live AI | Description                               |
| ----------------- | -------------------- | ----------------------------------------- |
| `EVO_AI_PROVIDER` | no                   | `mock` or `http_json`; defaults to mock   |
| `EVO_AI_API_KEY`  | yes                  | Server-side bearer token                  |
| `EVO_AI_API_URL`  | yes                  | JSON provider adapter endpoint            |
| `EVO_AI_MODEL`    | no                   | Provider model; defaults to `evo-default` |

The `http_json` adapter sends `model`, `system`, `prompt`, `responseFormat`, and `responseSchema`,
and accepts `{ "output": <JSON>, "usage": { ... } }`. This boundary keeps provider-specific code
out of product services.

## Commands

| Command                      | What it does                                                     |
| ---------------------------- | ---------------------------------------------------------------- |
| `npm start`                  | Start the Metro dev server (press `i` / `a` to open a simulator) |
| `npm run ios`                | Build and run the native iOS app on a simulator                  |
| `npm run android`            | Build and run the native Android app                             |
| `npm run web`                | Run the app in a browser                                         |
| `npm run convex:dev`         | Start Convex, push changes, and watch backend files              |
| `npm run convex:once`        | Push Convex once and exit                                        |
| `npm run convex:codegen`     | Regenerate `convex/_generated/`                                  |
| `npm run convex:health`      | Execute `health:healthCheck` against the dev deployment          |
| `npm run convex:seed`        | Idempotently create the starter Free/Pro/Max catalog             |
| `npm run convex:seed-status` | Show catalog totals by plan and avatar/pet target                |
| `npm run convex:typecheck`   | Typecheck the Convex runtime project                             |
| `npm test`                   | Run the Jest unit and backend integration test suite             |
| `npm run test:watch`         | Re-run affected tests while files change                         |
| `npm run test:coverage`      | Run tests and write the coverage report to `coverage/`           |
| `npm run typecheck`          | `tsc --noEmit`                                                   |
| `npm run lint`               | ESLint                                                           |
| `npm run lint:fix`           | ESLint with autofix                                              |
| `npm run format`             | Prettier write                                                   |
| `npm run format:check`       | Prettier check                                                   |
| `npm run check`              | typecheck + lint + format check                                  |
| `npm run ci:frontend`        | Full Expo PR validation and Android/iOS/web export               |
| `npm run ci:backend`         | Isolated Convex schema, generated API, seed, and behavior checks |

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

Run `npx convex login` before `npm run convex:dev` if you want to link this checkout to a cloud Convex project instead. Generated files in `convex/_generated/` are committed because they provide the end-to-end API types used by the app.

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

## Plans

- Free
- Pro
- Max

## Assets

MVP visual assets are in `assets/mvp/`. App icon and splash images are in `assets/images/`.
