# Development handoff

## Current pull request

- PR [#64 — Split Convex backend suites by domain](https://github.com/luiscf1226/evo-ai-mvp/pull/64)
- Branch: `chore/split-convex-backend-tests`
- Replaces `convex/backend.test.ts` with domain suites in `convex/tests/`.
- Keeps the shared test harness in `tests/convex/backendTestHarness.ts`, outside the Convex function tree. This placement is required because Convex codegen treats non-test TypeScript files under `convex/` as deployable modules.
- All 32 backend cases are preserved. Focused backend tests and `npx convex dev --once` pass locally.

Before merging, wait for both refreshed CI checks to pass. Continue following the repository protocol: `git fetch origin && git rebase origin/main`, then `npm run check && npm run ci:backend`, before every push. Never edit `convex/_generated/` manually; regenerate with `npm run convex:once` (see README Developer workflow).

## Completed

- #23 night reflection merged in PR [#63](https://github.com/luiscf1226/evo-ai-mvp/pull/63).

## Remaining queue

1. Merge PR #64 after CI is green.
2. Implement #30 Expo notifications from a new branch based on fresh `origin/main`. No #30 implementation work has started.

Provider wiring remains on hold. Do not add provider integration while implementing #30.
