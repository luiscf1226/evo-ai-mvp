# Orchestration Handoff — Evo AI MVP

Snapshot of parallel-agent state, queues, and open decisions.
Baseline: `main` @ `f3eee69`.

---

## 1. Where the project stands

The **entire p0 tier is closed.** Onboarding, auth, plan generation/activation,
mission engine, gamification, rewards, Home, Progress, and the full AI lane
(coach chat, morning check-in, night reflection) are merged.

Recently landed:

| PR  | Issue | What                                        |
| --- | ----- | ------------------------------------------- |
| #63 | #23   | AI night reflection                         |
| #62 | #25   | Avatar/pet customization (backend + screen) |
| #61 | #22   | AI morning check-in                         |
| #60 | #21   | Pet coach conversations                     |
| #59 | #58   | Removed dead Profile language picker        |
| #57 | #20   | Home mission actions                        |

---

## 2. In flight right now

### Dev 1 — PR #64 `chore/split-convex-backend-tests` — **CI RED**

Splits the 1209-line `convex/backend.test.ts` into per-domain suites
(`convex/tests/{ai,core,customization,dashboard,onboarding}.test.ts` +
`testHarness.ts`).

- `Validate Convex backend and schema` → **fail** (58s)
- `Validate Expo app` → pending

**Must be fixed before anything else merges.** See the collision below.

### Dev 2 — uncommitted, no PR yet (#26 + #56)

Working tree contains a Free/Pro/Max paywall slice:

```
?? components/ui/limit-reached-modal.tsx
 M convex/home.ts            (+26)  usage period + reset date  → closes #56
 M convex/subscriptions.ts   (+46)
 M convex/lib/timeWindows.ts (+20)
 M convex/backend.test.ts    (+67)  ← COLLISION
 M components/ui/index.ts, components.test.tsx, timeWindows.test.ts
```

---

## 3. ⚠️ Live collision — resolve before either merges

**Dev 1's PR #64 splits and removes `convex/backend.test.ts`. Dev 2 is
currently adding 67 lines to that same file.**

Whichever merges second inherits a conflict against a file that no longer
exists in its original form.

**Resolution order (do not deviate):**

1. Dev 1 fixes PR #64's failing Convex check and merges **first**.
2. Dev 2 rebases onto the new `main`, then **relocates** their 67 test lines
   into the correct new suite — subscription/usage-limit tests belong in
   `convex/tests/core.test.ts` or a new `subscriptions.test.ts`, **not** back
   into `backend.test.ts`.
3. Dev 2 runs `npm run check`, then opens the #26 PR.

Dev 2 should **not** open their PR until #64 is merged.

---

## 4. Queues

### Dev 1 — AI + platform lane

1. **Fix PR #64** (red CI) and merge — unblocks Dev 2
2. **#30** — Expo notifications (reminder layer for check-in / reflection)
3. _(refill needed)_

### Dev 2 — monetization + customization lane

1. **#26 paywall + #56** — in progress, blocked on #64 merging
2. **#28** — basic friends (no external dependency; feeds #29 later)
3. **#27** — RevenueCat — **BLOCKED, do not start**, see §5

**Refill rule:** top a queue back to depth 2 when a dev reports finishing
item 1 — never wait for a queue to hit zero.

**Standing fallback:** if a queue empties and the orchestrator is
unreachable, take the next unblocked issue by priority label and open a
draft PR. Do not idle; do not invent scope.

---

## 5. 🔴 Blockers requiring a CTO decision

### 5.1 AI provider is not wired — the AI lane ships inert

`convex/services/aiService.ts` falls back to `provider: 'mock'` whenever
`EVO_AI_API_KEY` is unset. **It is unset.** Every AI feature returns its
hardcoded `mockResponse`.

This is a **deliberate, standing decision** — build and mock everything
first, swap the provider in one pass at the end. Recorded here so it does
not silently become the shipped state.

Scope of the eventual swap: `aiService.ts:247` posts a generic
`{model, system, prompt, responseFormat, responseSchema}` envelope expecting
`{output, usage}`. That is **not** the Anthropic Messages API shape — an
adapter branch calling `client.messages.create` with `output_config.format`
is required. Credit accounting, usage limits, schema validation, timeouts,
and the error taxonomy all stay as-is. Estimated ~half a day.

Affected and currently inert: **#21, #22, #23.**

### 5.2 RevenueCat not provisioned — #27 blocked

Same category. Without credentials, #27 will be built as a clean mocked
abstraction that looks finished and is inert. Needs an account + API keys.

### 5.3 Follow-ups to file

- **"Wire real providers"** tracking issue covering AI + RevenueCat together,
  so mock-mode cannot ship by default.
- **#33 (QA checklist) must record `AI = mock`** as a known blocking state.
  Otherwise QA sees the pet reply and marks it passing.
- **`convex/_generated/api.d.ts`** has been hand-edited in the past (no live
  Convex deployment in the worktrees). It is codegen output — it should be
  gitignored and generated in CI.
- **#25 is still open** despite PR #62 merging. Close it.

---

## 6. Merge protocol

Three standing rules for both lanes.

**1. First green merges; second rebases.** Two PRs are never both "ready."
Whoever's CI goes green first merges immediately; the other rebases onto the
new `main`, re-runs `npm run check`, then merges.

**2. Rebase before every push, not when the conflict appears.**
`git fetch origin && git rebase origin/main` at the start of every push.

**3. Shared files have handling rules:**

| File                         | Rule                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------- |
| `convex/_generated/api.d.ts` | **Never hand-edit.** On conflict take `main`'s version and regenerate.        |
| `convex/tests/*.test.ts`     | Post-#64: each lane owns its domain suite. Never re-add to `backend.test.ts`. |
| `app/(tabs)/_layout.tsx`     | Append-only. New `Tabs.Screen` at the end; on conflict keep both sides.       |

**Lane ownership** — outside the table above, each lane owns its files
outright. Dev 1: `convex/conversations.ts`, `convex/checkIns.ts`, coach /
check-in / reflection screens. Dev 2: `convex/customization.ts`,
`convex/services/customizationService.ts`, customization / paywall screens.

---

## 7. Reporting cadence

- **Batch** — report when both devs finish; one orchestration turn per pair.
- **Interrupt immediately** for: a blocked dev or a direct question, red CI
  they can't self-resolve, a discovery that changes the plan, a cross-lane
  collision, or anything faked where it should be real.
- Paste **raw** agent output. Do not pre-summarize — compressed reports have
  already hidden real risks (e.g. the hand-edited `api.d.ts`).

---

## 8. Remaining backlog

| Issue | Title                                         | State                          |
| ----- | --------------------------------------------- | ------------------------------ |
| #26   | Paywall Free/Pro/Max (no RevenueCat)          | Dev 2, in progress             |
| #56   | Usage period + reset date from `getHomeState` | Folded into #26                |
| #30   | Expo notifications                            | Dev 1, queued                  |
| #28   | Basic friends                                 | Dev 2, queued                  |
| #29   | Friend challenges + leaderboard               | Unassigned (needs #28)         |
| #27   | RevenueCat integration                        | **Blocked** — credentials      |
| #31   | Analytics + error tracking                    | Unassigned                     |
| #32   | Privacy, delete account, data controls        | Unassigned                     |
| #33   | End-to-end QA + release checklist             | **Blocked** — sequential, last |
| #25   | Avatar/pet customization                      | Merged, **needs closing**      |
