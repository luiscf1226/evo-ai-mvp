# Baton — #32 (Privacy, account deletion, data controls)

**Status:** `done` — implementation complete, `npm run check` green, gated code review run and
findings fixed, ready for `pr-no-mistakes` / PR.
**Branch:** `feat/32-privacy-account-deletion`
**Base:** `main` at `f3b44d7` (includes #29 friend challenges + leaderboard, already merged).
**Last verified-good commit:** `d9e6cf8` — "fix: close deletion-bypass gaps found in review (#32)"

## Context: how we got here

Issue #32's scope: private profile / friends-only / public visibility, a leaderboard opt-out,
`deleteConversationHistory`, and `deleteAccount` with a cascade across every user-owned table
(`catalogItems` is global seed data and must never be touched — the trap the issue calls out).

Mid-session this worktree was shared with another lane's #29 (friend-challenges) work and both
got entangled into a single "SAFETY SNAPSHOT" commit on `luiscf1226/Team-Orchestratror`. #29 was
already split out, committed clean, and merged to `main` as PR #73 (commit `f3b44d7`). This branch
was rebuilt by diffing the snapshot against #29's clean commit to extract only the #32-specific
changes, replaying them on top of `main`, then finishing the frontend work that hadn't started yet.

After the initial implementation, a `pr-review-toolkit:code-reviewer` pass (security-focused, since
account deletion is inherently high-blast-radius) found and this session fixed:

1. `ensureCurrentUser` didn't check `deletedAt` — a still-valid session token could resurrect every
   row `deleteAccount` had just cascaded away. Fixed: it now throws `ACCOUNT_DELETED`.
2. `deleteAccount` never touched `@convex-dev/auth`'s own tables (`authAccounts`, `authSessions`,
   `authRefreshTokens`, `authVerificationCodes`) — the password/OAuth credential and email survived,
   so the "deleted" user could still authenticate (and get bounced forever by the auth gate) and
   could never re-register with the same email. Fixed in
   `convex/services/accountDeletionService.ts`'s `deleteAuthDataForUser`.
3. `sendFriendRequest` only hid `private` profiles from search, not from a request sent by a
   directly-known user id. Fixed with a `profileVisibility === 'private'` check in `friends.ts`.
4. `DeleteAccountModal` could be dismissed via backdrop tap / Android back button mid-delete. Fixed
   with a `deleting`-gated `requestClose`.

**Known, accepted limitation (not fixed, flagged in PR description):** `deleteOwnedRows` and
`deleteConversationHistory` each `.collect()` + delete every row for ~20 tables inside a single
mutation transaction. At MVP data volumes this is fine; if a power user's row counts ever approach
Convex's per-mutation write limits, this would need to move to a batched/scheduled deletion instead.
Not addressed here — flag it if it comes up again.

## Done (verified — `npm run check` green: typecheck, convex typecheck, lint, format, 288 tests)

**Backend**

- `convex/validators.ts` — `profileVisibilityValidator` (`public` / `friends` / `private`).
- `convex/schema.ts` — `profiles.profileVisibility` and `profiles.leaderboardVisible`, both
  `v.optional` (existing rows default via `?? 'public'` / `?? true` at read time, not backfilled).
- `convex/profiles.ts` — `getProfile` returns the two new fields; new `updatePrivacySettings`
  mutation.
- `convex/friends.ts` — `searchUsers` hides `private` entirely and `friends`-visibility unless
  already a friend; `sendFriendRequest` rejects a `private` receiver id directly.
- `convex/challenges.ts` — `getFriendLeaderboard` skips members with `leaderboardVisible === false`
  (except the viewer themself, who always sees their own row).
- `convex/conversations.ts` — `deleteConversationHistory` mutation, hard-deletes all of the
  caller's `messages` + `conversations` rows.
- `convex/accountDeletion.ts` + `convex/services/accountDeletionService.ts` — `deleteAccount`
  mutation. Cascades a hard delete across every `by_userId`-indexed table the user owns (never
  `catalogItems`), both directions of `friendships`, anonymizes (`creatorUserId: undefined`) or
  hard-deletes challenges the user created depending on whether other participants remain, deletes
  the user's auth credentials/sessions, then soft-deletes `users` (`deletedAt`).
- `convex/users.ts` — `getSessionState` returns a distinct `{ accountDeleted: true }` branch instead
  of `null` when `deletedAt` is set; `ensureCurrentUser` throws `ACCOUNT_DELETED` for a deleted user.
- `components/auth/auth-route-gate.tsx` — handles the `accountDeleted` session branch by calling
  `signOut()` instead of falling into the existing bootstrap-via-`ensureCurrentUser` effect.
- Tests: `convex/tests/privacy.test.ts`, `convex/tests/accountDeletion.test.ts`, plus a fixed
  pre-existing assertion in `convex/tests/core.test.ts` for `getProfile`'s new fields.

**Frontend**

- `app/(tabs)/privacy-settings.tsx` — new hidden route: visibility picker, leaderboard toggle
  (saves immediately on change, reverts + shows an error on failure), "eliminar historial"
  (native `Alert.alert` confirm, matches `friends.tsx`'s existing destructive-action pattern), and
  "eliminar cuenta" (opens `DeleteAccountModal`).
- `components/ui/delete-account-modal.tsx` — new custom `Modal`, mirrors
  `limit-reached-modal.tsx`'s structure; ignores dismissal while `deleting`.
- Registered in `app/(tabs)/_layout.tsx` (hidden tab) and `lib/constants/routes.ts`
  (`ROUTES.tabs.privacySettings`); linked from `profile.tsx` via a new "Privacidad y datos" button.
- Tests: `tests/app/tabs/privacy-settings.test.tsx`, a route-registration assertion added to
  `tests/app/routes.test.tsx`, a nav-button test added to `tests/app/tabs/profile.test.tsx`, and
  `DeleteAccountModal` cases added to `components/components.test.tsx`.

## Not started / explicitly out of scope

- Per issue #32 itself: full data export, final legal Terms/Privacy copy.
- No Expo simulator available in this environment — verification is `npm run check` (typecheck,
  convex typecheck, lint, format, all 288 tests) plus manual code reading, not a live on-device or
  browser run. Say so explicitly if asked to confirm the UI was visually checked.

## Next step

Run `pr-no-mistakes` (or open the PR directly) against `main`. No rebase needed — branch is already
current with `main` at `f3b44d7`.
