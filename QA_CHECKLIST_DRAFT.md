# #33 QA end-to-end — checklist draft

Status: **preparación / dry run**. This is not the final sequential QA pass and must not be used to
declare the MVP release-ready.

## Entry gates for final QA

- [ ] Issues #1–#32 and the real AI provider integration are merged into the candidate branch.
- [ ] A single immutable candidate build/commit is identified.
- [ ] The Convex test deployment is reachable and has the required environment variables.
- [ ] `EVO_AI_API_KEY` is configured only in Convex, never in an `EXPO_PUBLIC_*` variable.
- [ ] Anthropic model access is confirmed for the configured `EVO_AI_MODEL`.
- [ ] iOS and Android test devices/simulators and supported OS versions are recorded.
- [ ] Notification credentials and a physical device are available for push validation.
- [ ] The #27 decision is explicit: RevenueCat sandbox is ready, or dev/test plan switching is the
      accepted MVP behavior and real purchases are marked blocked/out of scope.
- [ ] Two clean accounts plus one existing-state account are available for social and migration
      scenarios.

## Evidence convention

For every case record: `PASS`, `FAIL`, `BLOCKED`, or `NOT RUN`; platform/build; account; timestamp;
evidence link; and defect ID when applicable. A retry does not replace the original failed result.

## Automated preflight

| ID     | Check                                       | Command / evidence                                      | Dry-run result (2026-08-02)           |
| ------ | ------------------------------------------- | ------------------------------------------------------- | ------------------------------------- |
| PRE-01 | App and Convex TypeScript                   | `npm run typecheck && npm run convex:typecheck`         | PASS                                  |
| PRE-02 | Lint                                        | `npm run lint`                                          | PASS                                  |
| PRE-03 | Formatting                                  | `npm run format:check`                                  | PASS                                  |
| PRE-04 | Unit/integration suites                     | `npm test -- --runInBand`                               | PASS — 41 suites, 293 tests           |
| PRE-05 | Full local gate                             | `npm run check`                                         | PASS                                  |
| PRE-06 | Convex build/deploy and generated API clean | `npm run convex:once && npm run convex:generated-check` | NOT RUN                               |
| PRE-07 | Expo dependency health                      | `npm run expo:doctor`                                   | NOT RUN                               |
| PRE-08 | Export all targets                          | `npm run expo:export`                                   | NOT RUN                               |
| PRE-09 | Production dependency audit                 | `npm audit --omit=dev`                                  | REVIEW — 11 moderate, 0 high/critical |

The audit findings are in the existing Expo toolchain dependency tree. Review against the final
candidate rather than applying the suggested incompatible Expo downgrade automatically.

## Core end-to-end journey

Run the numbered cases in order with a new account. Repeat the applicable journey with an existing
account after app restart and sign-in.

| ID     | Flow                                 | Primary expected result                                         | iOS | Android | Evidence / defect |
| ------ | ------------------------------------ | --------------------------------------------------------------- | --- | ------- | ----------------- |
| E2E-01 | Register and sign in                 | Session is created; invalid credentials stay controlled         | [ ] | [ ]     |                   |
| E2E-02 | Complete onboarding and choose areas | Choices persist after navigation/restart                        | [ ] | [ ]     |                   |
| E2E-03 | Describe goal                        | Input validation is clear and no duplicate draft is created     | [ ] | [ ]     |                   |
| E2E-04 | Generate plan with Anthropic         | Real structured plan renders; usage is recorded once            | [ ] | [ ]     |                   |
| E2E-05 | Accept plan                          | Preview activates exactly once and Home becomes available       | [ ] | [ ]     |                   |
| E2E-06 | View pet-first Home                  | Pet is the visual focus; screen does not read as a task list    | [ ] | [ ]     |                   |
| E2E-07 | Complete mission                     | Mission updates once; XP/coins match backend reward             | [ ] | [ ]     |                   |
| E2E-08 | Morning check-in                     | AI suggestions render; no change applies before confirmation    | [ ] | [ ]     |                   |
| E2E-09 | Night reflection                     | Only explicit evidence is suggested; user confirms changes      | [ ] | [ ]     |                   |
| E2E-10 | View progress                        | Totals, level, streak, and completed work agree with Home       | [ ] | [ ]     |                   |
| E2E-11 | Unlock and equip item                | Eligibility is enforced and equipped state persists             | [ ] | [ ]     |                   |
| E2E-12 | Reach Free limit                     | Backend rejects the next action without invoking AI             | [ ] | [ ]     |                   |
| E2E-13 | View paywall                         | Limit context and Free/Pro/Max differences are understandable   | [ ] | [ ]     |                   |
| E2E-14 | Switch plan in accepted test mode    | Entitlements and limits change without client authority         | [ ] | [ ]     |                   |
| E2E-15 | Add a friend                         | Search/privacy/request/accept states are correct for both users | [ ] | [ ]     |                   |
| E2E-16 | Create and join challenge            | Membership and leaderboard update for eligible friends          | [ ] | [ ]     |                   |
| E2E-17 | Receive notification                 | Permission, scheduling, tap, and destination work on device     | [ ] | [ ]     |                   |
| E2E-18 | Restart and sign in again            | Existing state restores without duplicate rewards or usage      | [ ] | [ ]     |                   |

## AI provider and usage cases

| ID    | Case                         | Expected result                                                    | Status | Evidence / defect |
| ----- | ---------------------------- | ------------------------------------------------------------------ | ------ | ----------------- |
| AI-01 | No API key                   | Deterministic mock mode; no outbound provider request              | [ ]    |                   |
| AI-02 | Key set, provider omitted    | Anthropic is selected with configured/default model                | [ ]    |                   |
| AI-03 | Structured output            | Messages request carries system/user content and JSON schema       | [ ]    |                   |
| AI-04 | Token accounting             | Anthropic input/output usage is finalized on the one reservation   | [ ]    |                   |
| AI-05 | Schema mismatch/invalid JSON | Controlled retryable error; failed usage is finalized              | [ ]    |                   |
| AI-06 | 429                          | Controlled rate-limit error; no double reservation or hidden retry | [ ]    |                   |
| AI-07 | Timeout/network failure      | Request ends near 30 seconds and returns a controlled error        | [ ]    |                   |
| AI-08 | Duplicate request ID         | Finalized request is not run or charged again                      | [ ]    |                   |
| AI-09 | Oversized prompt/response    | Rejected by the existing size guards                               | [ ]    |                   |
| AI-10 | Secret boundary              | Key is absent from bundle, UI, logs, analytics, and error text     | [ ]    |                   |

## Cross-cutting release gates

- [ ] No frontend module imports an AI SDK or calls an AI provider directly.
- [ ] AI/action limits and Free/Pro/Max entitlements are enforced in Convex.
- [ ] XP, coins, item eligibility, and challenge scores cannot be supplied by the client.
- [ ] Loading, empty, offline, retry, rate-limit, and duplicate-submit states are usable.
- [ ] Profile visibility and leaderboard opt-out work for direct-ID and search paths.
- [ ] Conversation deletion removes only the current user's conversation data.
- [ ] Account deletion revokes auth data and cannot resurrect the account through a stale session.
- [ ] Reflection, goal, and conversation text is absent from analytics and operational logs.
- [ ] Accessibility labels, focus order, dynamic text, contrast, and reduced motion are checked.
- [ ] Home remains pet-first at supported viewport/font sizes.
- [ ] Notification denial and disabled-settings recovery are clear.
- [ ] User-facing errors contain no stack, provider payload, request prompt, or secret.

## Exit criteria

- [ ] Every required case has evidence on every supported platform.
- [ ] New-account and existing-account journeys both pass on the same candidate build.
- [ ] No open release blocker, privacy/security defect, or unexplained data mismatch remains.
- [ ] High-priority defects were fixed and the affected journey plus adjacent regressions rerun.
- [ ] The final `npm run check`, Convex deployment check, Expo Doctor, and export all pass.
- [ ] Product owner records the RevenueCat decision and accepts any explicitly deferred scope.

## Current dry-run blockers / intentionally unverified items

- No live Anthropic request was made because `EVO_AI_API_KEY` is unset locally.
- No iOS/Android simulator or physical-device flow was executed.
- Convex deployment, Expo Doctor, and export checks were not part of this dry run.
- RevenueCat #27 is not scaffolded here; the current app still exposes dev/test plan switching.
- Final #33 execution remains blocked until its prerequisite implementation issues are complete and
  a release candidate is frozen.
