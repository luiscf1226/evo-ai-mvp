# Baton — #56 (getHomeState usage window) + #26 (Paywall)

**Status:** `in_progress` — backend done and verified green, frontend paywall screen not started.
**Trigger for this handoff:** deliberate session switch (user asked to stop and hand off).
**Worktree:** `/Users/luiscf1226/orca/workspaces/evo-ai-mvp/dev2`
**Branch:** `feat/26-paywall`
**Last verified-good commit:** `2673f14` — "wip: #56 usage.period/resetsAt + #26 paywall backend + LimitReachedModal"

## ⚠️ First thing the next session must do: rebase

`feat/26-paywall` was branched from `main` right after PR #62 merged (commit `bf87eb5`). While this
session worked, **PR #63 "feat: add AI night reflection" merged to main** (commit `f3eee69`). This
branch is now 1 commit behind origin/main. Night reflection touches `convex/missions.ts`,
`convex/schema.ts`, `convex/services/usageLimitService.ts`, and adds `app/(tabs)/night-reflection.tsx`
— none of that has been checked against this branch's changes yet.

```
cd /Users/luiscf1226/orca/workspaces/evo-ai-mvp/dev2
git fetch origin
git rebase origin/main
```

Watch specifically for conflicts in `convex/backend.test.ts` (both PRs likely touch the Home-state
test block) and `convex/services/usageLimitService.ts` (this branch didn't touch it, but check the
diff didn't move code this branch's `home.ts` change depends on — `getUsageSummaryForUser`'s return
shape, specifically the `timezone` and `actions.petMessages.period` fields). Run `npm run check`
again after the rebase before writing another line of new code.

## Context: how we got here

This session first landed PR #62 (`feat/25-avatar-pet-customization`) — rebased it onto main, resolved
3 conflicts (`convex/_generated/api.d.ts` hand-merged with main's `checkIns` module plus this branch's
new `customization` module in the real codegen format; `convex/backend.test.ts` import order;
`app/(tabs)/_layout.tsx` kept both `morning-checkin` and `customization` `Tabs.Screen` entries),
verified `npm run check` green, and merged it. That PR is done — no further action needed there.

The user then asked to scope and build **#26 (paywall)** with **#56 folded in** (#56 blocks #26: the
paywall's "resets in N days" upsell copy needs a real reset date, which `getHomeState` didn't expose).
Went through the `add-feature` skill: clarifying questions were asked and answered, a full plan was
written and approved. That approved plan is reproduced in full below — follow it, don't re-plan.

**Decisions the user already made (do not re-litigate):**

1. Trigger scope: wire only the 2 _live_ in-app triggers (AI/message limit, Pro/Max-locked item) +
   a persistent "Ver planes" CTA in Profile. Goal-limit and regeneration-limit triggers stay inside
   onboarding untouched (no real surface exists outside onboarding today). Friend-challenges trigger
   is skipped entirely — that feature doesn't exist yet (#28/#29 are still placeholders).
2. Dev plan switcher: Profile screen, `__DEV__`-gated on the client, **and** server-side gated behind
   `process.env.ALLOW_PLAN_OVERRIDE === 'true'` (already implemented in `setDevPlan`) so it's inert
   even if a dev build somehow points at a real prod deployment.
3. After #26 ships: **do not start #27 (RevenueCat) without explicit confirmation** — it needs
   credentials that aren't provisioned yet. This came from the user directly, not from this plan.

## Done (verified — `npm run check` green: typecheck, convex typecheck, lint, format, 221 tests)

- `convex/lib/timeWindows.ts` — added `getUsagePeriodEnd(timestamp, period, timezone)`, calendar-correct
  next-period-start, mirrors the existing `getUsagePeriodStart` week/month math. Tests in
  `convex/lib/timeWindows.test.ts`.
- `convex/home.ts` — `getHomeState`'s `usage` now returns `{ aiRemaining, period, resetsAt }`.
  `period` is whichever of `credits`/`actions.petMessages` actually bound the `Math.min` (ties favor
  petMessages — see `buildUsageWindow` helper, placed just above `getTodayMissionState`). Purely
  additive to the validator and return shape.
- `convex/backend.test.ts` — fixed the one exact-match assertion on `state.usage` (was
  `toEqual({ aiRemaining: 3 })`, now includes `period`/`resetsAt`). Added a new test:
  "binds usage.period to the tighter of the two AI quotas per plan" covering Free (weekly),
  Pro (monthly), Max (monthly). Also added "returns the plan catalog and gates setDevPlan behind
  ALLOW_PLAN_OVERRIDE".
- `convex/subscriptions.ts` — added `getPlanCatalog` query (auth required, returns `PLAN_LIMITS` for
  all 3 plans — single source of truth for the paywall's comparison table) and `setDevPlan` mutation
  (throws `DEV_PLAN_OVERRIDE_DISABLED` unless `ALLOW_PLAN_OVERRIDE=true` is set on the Convex
  deployment via `npx convex env set`; patches the caller's own `subscriptions` row).
- `components/ui/limit-reached-modal.tsx` — new `LimitReachedModal`, the first Modal in the shared UI
  kit (RN `Modal` primitive, backdrop + `GlassCard`, "Ahora no" / "Ver planes" actions). Exported via
  `components/ui/index.ts`. Tested in `components/components.test.tsx`.

## Not started — exact next steps, in order

1. **Paywall screen** — `app/(tabs)/paywall.tsx`, new hidden route (`href: null`, same pattern as
   `coach`/`morning-checkin`/`customization` in `app/(tabs)/_layout.tsx`). Add the route to
   `lib/constants/routes.ts` (`tabs.paywall`) and register the `Tabs.Screen` in `_layout.tsx`.
   - Free / Pro ($7.99/mo) / Max ($14.99/mo) cards, numbers sourced from
     `api.subscriptions.getPlanCatalog` (don't hardcode limits in the UI).
   - Current plan highlighted (from `api.subscriptions.getEntitlements` or `getCurrentSubscription`).
   - "Actualizar" button is **genuinely mock** — no mutation call. Real upgrade is #27's job. Show
     copy explaining payments aren't live yet (this is NOT the dev plan switcher — that's Profile-only).
   - Accept an optional `?reason=` param for contextual copy when arriving from a limit (e.g. the
     AI-limit case can say "se renueva en N días" using `getHomeState().usage.period`/`resetsAt`).
2. **Wire the AI-limit trigger** — `app/(tabs)/coach.tsx` and `app/(tabs)/morning-checkin.tsx` each
   already have an inline "limit reached" `GlassCard` (search for `limitReached` in both files). Add
   a "Ver planes" `AppButton` to each, navigating to `/paywall`.
3. **Wire the Pro/Max-item trigger** — `app/(tabs)/customization.tsx`. Currently `planBlocked` items
   are just `disabled` and do nothing on tap (see the `canEquip`/`planBlocked` logic in the item
   `Pressable`). Change so tapping a `planBlocked` (not `requirementBlocked`) item opens
   `LimitReachedModal` with the item's name/description as the `benefit` copy and a CTA into
   `/paywall`. `requirementBlocked` items stay non-actionable (progression gate, not a plan gate).
4. **Profile.tsx** — two additions near the existing `PLAN {plan}` badge / entitlements card:
   - Persistent "Ver planes" `AppButton` (always visible, not limit-gated) navigating to `/paywall`,
     same pattern as the existing "Personalizar avatar y pet" button.
   - "Dev tools" section rendered only when `__DEV__` is true, with Free/Pro/Max buttons calling
     `api.subscriptions.setDevPlan({ plan })`.
5. **Frontend tests** — new `tests/app/tabs/paywall.test.tsx`; update
   `tests/app/tabs/coach.test.tsx`, `tests/app/tabs/morning-checkin.test.tsx`,
   `tests/app/tabs/customization.test.tsx`, `tests/app/tabs/profile.test.tsx` for the new
   buttons/modal behavior.
6. **`npm run check`** must be green again, then gated reviews per the `add-feature` skill:
   code review + duplication scan (always), security review (gated — `setDevPlan` is a client-callable
   mutation that changes a user's own plan, already has the env-var guard, but give it a fresh look
   post-rebase), then `agentsystem-core:simplify` on the full diff.
7. Known constraint carried over from this session: no Expo simulator available in this environment.
   Verification is `npm run check` plus manual code reading, not a live on-device run — say so when
   reporting done, don't claim a browser/simulator check that didn't happen.

## Files touched so far (all in commit `2673f14`)

- `convex/lib/timeWindows.ts`, `convex/lib/timeWindows.test.ts`
- `convex/home.ts`
- `convex/backend.test.ts`
- `convex/subscriptions.ts`
- `components/ui/limit-reached-modal.tsx`, `components/ui/index.ts`, `components/components.test.tsx`

## Not yet touched (next session's work)

- `app/(tabs)/paywall.tsx` (new)
- `app/(tabs)/_layout.tsx`, `lib/constants/routes.ts`
- `app/(tabs)/coach.tsx`, `app/(tabs)/morning-checkin.tsx`, `app/(tabs)/customization.tsx`,
  `app/(tabs)/profile.tsx`
- `tests/app/tabs/paywall.test.tsx` (new), and updates to the corresponding existing test files
