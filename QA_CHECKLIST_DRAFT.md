# #33 QA end-to-end — release checklist

**Date:** 2026-08-04 (UTC)  
**Signer:** Dev 3 (Cursor-DEV-3 worktree) — automated + prep pass  
**Candidate base:** `origin/main` @ `6d89897` (+ open PRs #93 journey, #95 consistency)  
**AI provider state for this pass: `AI = mock`**

> Per #69 §6.3 / orchestration rule: QA must record AI mode at the top. This pass used the
> local Convex deployment with **no** `EVO_AI_API_KEY` in client env (`.env.local` only has
> Convex URLs). Pet/plan replies in simulator would be mocked. **Do not treat AI copy quality
> as live-validated.** Dev 2 owns live validation (`npm run convex:anthropic-validate`, #75 /
> #85). Flip this header to `AI = live` only after that runner passes on the candidate deploy.

**Overall verdict:** **NOT release-ready.** Automatable backend journey and CI gates are green;
manual new-user / returning-user UI demos, push notifications, and RevenueCat sandbox remain
open. **#33 stays open** until those exit criteria clear.

---

## Entry gates

| Gate                                                  | Result             | Notes                                                            |
| ----------------------------------------------------- | ------------------ | ---------------------------------------------------------------- |
| Issues #1–#32 feature work shipped                    | PASS               | Product features merged; cleanup/release issues remain (#83–#92) |
| Immutable candidate commit frozen                     | FAIL / OPEN        | Still landing QA PRs #93/#95; no RC tag                          |
| Convex reachable for QA                               | PASS (local)       | `convex dev --once` → local `:3212`                              |
| `EVO_AI_API_KEY` only in Convex (not `EXPO_PUBLIC_*`) | PASS               | No `EVO_AI_*` / AI keys in `.env.local`                          |
| Anthropic model access confirmed                      | BLOCKED            | #75 / #85 — credentials                                          |
| iOS simulator available                               | PASS               | Xcode 16.4; `EvoAI iPhone 16 Pro` (iOS 18.6)                     |
| Android simulator                                     | NOT RUN            | Not exercised this pass                                          |
| Push credentials + physical device                    | BLOCKED            | Needs EAS profiles (#84)                                         |
| RevenueCat sandbox decision                           | BLOCKED / DEFERRED | Scaffold merged (#82); live sandbox #83; EAS #84                 |
| Clean test accounts ready                             | NOT RUN            | Manual demos not completed                                       |

---

## Evidence convention

`PASS` | `FAIL` | `BLOCKED` | `NOT RUN` — with platform, account, timestamp, evidence, defect ID.
Retries do not erase an original FAIL.

---

## Automated preflight (2026-08-04)

| ID      | Check                         | Command / evidence                                      | Result                                                                            |
| ------- | ----------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------- |
| PRE-01  | App + Convex TypeScript       | `npm run typecheck && npm run convex:typecheck`         | PASS                                                                              |
| PRE-02  | Lint                          | `npm run lint`                                          | PASS                                                                              |
| PRE-03  | Formatting                    | `npm run format:check`                                  | PASS                                                                              |
| PRE-04  | Unit/integration suites       | `npm test -- --runInBand`                               | PASS — 46 suites, 319 tests (includes journey once #93 merges)                    |
| PRE-05  | Full local gate               | `npm run check`                                         | PASS                                                                              |
| PRE-06  | Convex once + generated clean | `npm run convex:once && npm run convex:generated-check` | PASS                                                                              |
| PRE-06b | Convex verify scripts         | `npm run ci:backend`                                    | PASS                                                                              |
| PRE-07  | Expo Doctor                   | `npm run expo:doctor`                                   | REVIEW — 17/18; `react-native-gesture-handler` 2.32.0 vs expected ~3.1.0          |
| PRE-08  | Expo export iOS               | `npx expo export --platform ios`                        | PASS — bundled 1967 modules → `/tmp/evo-export-ios`                               |
| PRE-09  | Prod dependency audit         | `npm audit --omit=dev`                                  | REVIEW — 12 vulns (11 moderate, 1 high) in Expo toolchain; do not force-downgrade |

**Backend journey (automatable half of #33):** `convex/tests/journey.test.ts` (PR #93) walks
register → onboarding → plan → Home → mission rewards → level-up → morning/night → progress →
unlock/equip → Free AI limit → Pro override → friends → challenge → leaderboard → account
deletion preserves `catalogItems`. Asserts Free vs Pro limits and internal-only reward grants.

---

## Core end-to-end journey (20 flows from #33)

Run with a **new** account, then repeat applicable steps with a **returning** account after
restart/sign-in. Record iOS and Android separately.

| ID     | Flow (#33)             | Expected                                    | Backend journey           | iOS UI  | Android UI | Evidence / defect                       |
| ------ | ---------------------- | ------------------------------------------- | ------------------------- | ------- | ---------- | --------------------------------------- |
| E2E-01 | Register               | Session created; bad credentials controlled | PASS                      | NOT RUN | NOT RUN    | Journey `bootstrapUser` / session state |
| E2E-02 | Onboarding areas       | Choices persist                             | PASS                      | NOT RUN | NOT RUN    |                                         |
| E2E-03 | Goal explanation       | Valid draft, no duplicates                  | PASS                      | NOT RUN | NOT RUN    |                                         |
| E2E-04 | Generate plan          | Structured plan; usage once                 | PASS (mock AI / fallback) | NOT RUN | NOT RUN    | Live Anthropic = BLOCKED (#75)          |
| E2E-05 | Accept plan            | Activates once; Home available              | PASS                      | NOT RUN | NOT RUN    |                                         |
| E2E-06 | Home pet-first         | Pet is focus; not a to-do list              | N/A (judgement)           | NOT RUN | NOT RUN    | Needs human UI pass                     |
| E2E-07 | Complete mission       | XP/coins once                               | PASS                      | NOT RUN | NOT RUN    |                                         |
| E2E-08 | XP/coins/streak deltas | Match backend rewards                       | PASS                      | NOT RUN | NOT RUN    |                                         |
| E2E-09 | Level up               | Crosses level threshold                     | PASS                      | NOT RUN | NOT RUN    |                                         |
| E2E-10 | Morning check-in       | Suggestions; confirm before apply           | PASS (mock)               | NOT RUN | NOT RUN    |                                         |
| E2E-11 | Night reflection       | Confirm before apply                        | PASS (mock)               | NOT RUN | NOT RUN    |                                         |
| E2E-12 | Progress               | Totals agree with Home                      | PASS                      | NOT RUN | NOT RUN    |                                         |
| E2E-13 | Unlock item            | Eligibility enforced                        | PASS                      | NOT RUN | NOT RUN    |                                         |
| E2E-14 | Equip item             | Equipped state persists                     | PASS                      | NOT RUN | NOT RUN    |                                         |
| E2E-15 | Free limit             | Backend rejects; no AI call                 | PASS                      | NOT RUN | NOT RUN    |                                         |
| E2E-16 | Paywall                | Limit context clear                         | N/A                       | NOT RUN | NOT RUN    | Dev 1; RC live BLOCKED #83              |
| E2E-17 | Dev/test → Pro/Max     | Entitlements change server-side             | PASS (`setDevPlan`)       | NOT RUN | NOT RUN    |                                         |
| E2E-18 | Add friend             | Request/accept correct                      | PASS                      | NOT RUN | NOT RUN    |                                         |
| E2E-19 | Create challenge       | Leaderboard reflects both (Pro+)            | PASS                      | NOT RUN | NOT RUN    |                                         |
| E2E-20 | Receive notification   | Permission, schedule, tap, route            | BLOCKED                   | BLOCKED | BLOCKED    | Needs EAS #84 + device                  |

### Returning-user demo

| ID     | Case                                  | Result  | Notes                      |
| ------ | ------------------------------------- | ------- | -------------------------- |
| RET-01 | Restart + sign-in restores state      | NOT RUN | Required by #33 acceptance |
| RET-02 | No duplicate rewards/usage on restore | NOT RUN |                            |

---

## #33 security / release checklist

| Check                                    | Result        | Evidence                                                                                                                          |
| ---------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| No TypeScript errors                     | PASS          | PRE-01                                                                                                                            |
| App runs on iOS simulator                | PARTIAL       | Prebuild + CocoaPods OK; full interactive UI demo NOT RUN (Metro port conflict with sibling worktree on 8081; export bundle PASS) |
| App runs on Android simulator            | NOT RUN       |                                                                                                                                   |
| Convex deploy/dev works                  | PASS          | Local `convex:once`                                                                                                               |
| No AI calls from frontend                | PASS (static) | AI SDK only under `convex/`; no `EXPO_PUBLIC` AI key                                                                              |
| Limits enforced in backend               | PASS          | Journey Free block + Pro lift                                                                                                     |
| XP/coins not client-writable             | PASS          | Journey asserts internal reward grants; public surface is mission/complete/etc.                                                   |
| Free/Pro/Max behave differently          | PASS          | Journey entitlements + challenge Pro gate                                                                                         |
| Home not a task list                     | NOT RUN       | Human judgement                                                                                                                   |
| Pet is experience center                 | NOT RUN       | Human judgement                                                                                                                   |
| Sensitive data not in analytics          | PASS (unit)   | `lib/observability/analytics.test.ts` sanitizer; dead `paywall_viewed` removed (#94)                                              |
| `catalogItems` survives account deletion | PASS          | Journey step 20                                                                                                                   |

---

## AI provider cases (Dev 2 lane — status only)

| ID            | Case                           | Status                                                             |
| ------------- | ------------------------------ | ------------------------------------------------------------------ |
| AI-01 … AI-10 | Live Anthropic matrix in draft | BLOCKED / owned by Dev 2 — see `docs/anthropic-live-validation.md` |

This checklist records **`AI = mock`** for the Dev 3 pass. Do not close live-AI items from here.

---

## Cross-cutting gates

- [x] No frontend AI SDK / provider calls (static review)
- [x] Limits + entitlements in Convex (journey + `ci:backend` verify)
- [x] XP/coins/unlocks not client-supplied (journey)
- [ ] Loading / empty / offline UX human pass on all screens
- [ ] Privacy / leaderboard / account deletion UI pass
- [x] Analytics sanitizer contract tested
- [ ] A11y full pass (partial: owned screens labeled; no VoiceOver session)
- [ ] Home pet-first judgement
- [ ] Notification denial recovery (blocked on EAS)
- [ ] User-facing errors free of secrets/stacks (spot-check NOT RUN)

---

## Exit criteria → #33 close

| Criterion                                                | Met?                         |
| -------------------------------------------------------- | ---------------------------- |
| Every required case evidenced on supported platforms     | NO                           |
| New-account + existing-account demos pass same candidate | NO                           |
| No open release blocker / privacy defect                 | NO — #83, #84, #85, #75 open |
| `npm run check` + Convex + Expo export green             | YES (this pass)              |
| Product owner accepts RevenueCat deferral                | OPEN (#83 / #87)             |

**Decision:** leave **#33 OPEN**. Re-run this checklist with header `AI = live` after Dev 2 validation, complete iOS new/returning demos on a free Metro port (or EAS build), then re-evaluate close.

---

## Open defects / follow-ups filed this session

| Issue     | Owner       | Topic                                                |
| --------- | ----------- | ---------------------------------------------------- |
| #94       | Dev 1       | Re-add `paywall_viewed` only when paywall fires it   |
| PR #93    | Dev 3       | Full backend journey test                            |
| PR #95    | Dev 3       | `ScreenErrorBoundary` + routes/analytics consistency |
| #84       | Dev 1       | EAS profiles (blocks push + RC device QA)            |
| #83       | Dev 1       | RevenueCat sandbox                                   |
| #75 / #85 | Dev 2 / CTO | Live Anthropic credentials                           |

---

## Judgement notes (when UI demos run)

Record here after simulator/device pass:

- Home pet-first vs task-list feel: _pending_
- Limit moments clear vs punitive: _pending_
- AI replies (only valid if header says `AI = live`): _n/a this pass_
