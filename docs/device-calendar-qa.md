# Device calendar sync QA (Issue #138)

## Automated validation

Validated on 2026-08-10 with the Expo SDK 57 project:

- Permission request is explicit and the calendar is off by default.
- Only writable event calendars are presented.
- Existing writable calendars can be selected; a dedicated `Evo AI` calendar can be created.
- Timed events use `scheduledAt` plus `estimatedMinutes`.
- Untimed missions are excluded by default and become all-day events only after opt-in.
- SecureStore mappings keep repeated syncs idempotent and reconcile title, duration, completion, archive, and missing-event changes.
- Disconnect offers keep-events and remove-Evo-events paths.
- Tests cover connect, permission denial/revocation, first sync, idempotent resync, update, archive, and disconnect.

## Physical-device follow-up

Physical-device QA remains a release-gate follow-up because this workspace has no connected iOS device or Android device/provider session. Before release, verify on:

1. iOS Apple Calendar: grant, select/create, timed event, all-day opt-in, reschedule, complete, archive, revoke, reconnect.
2. Android with one writable provider: repeat the same matrix and confirm the Evo calendar is visible in the system Calendar app.

No provider OAuth or event import is part of this slice.
