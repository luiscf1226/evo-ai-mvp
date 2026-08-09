# Notification QA notes (Issue #120 Slice 3)

## What is implemented

| Path            | Behavior                                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Android channel | `evo-reminders` via `prepareAndroidChannel` + `app.json` `defaultChannel`                                                 |
| Permission      | Expo `requestPermissionsAsync` on settings save when master toggle is on                                                  |
| Local daily     | Morning check-in + night reflection via `syncDailyReminders`                                                              |
| Remote push     | `pending_missions`, `streak_risk`, `reward_unlocked`, `weekly_summary` through Convex `deliverNotification` + hourly cron |
| Tap routing     | `NotificationProvider` → allowlisted `data.route`                                                                         |

## Expo Go vs development build

| Capability                     | Expo Go                               | Dev / production build               |
| ------------------------------ | ------------------------------------- | ------------------------------------ |
| Notification permission prompt | Yes                                   | Yes                                  |
| Android channel creation       | Yes                                   | Yes                                  |
| Local morning/night schedule   | Yes                                   | Yes                                  |
| Expo push token registration   | No (`pushUnavailableReason: expo-go`) | Yes (requires `extra.eas.projectId`) |
| Remote `sendPush` delivery     | No                                    | Yes                                  |

`eas init` must write `expo.extra.eas.projectId` before push tokens can register. Do not invent an ID.

## Device checklist

### Android (emulator or physical)

1. Fresh install → open **Recordatorios** → enable master toggle → save.
2. Confirm the system permission dialog (Android 13+).
3. Confirm channel **Recordatorios de Evo** exists under system notification settings.
4. With morning/night toggles on, confirm local schedules are created (settings toast success).
5. Tap a fired local notification → lands on morning check-in or night reflection.
6. On a **dev build** only: confirm a push token registers and at least one remote type delivers (`pending_missions` afternoon window or `reward_unlocked` after unlock).

### iOS (simulator or device)

1. Same settings permission + save path.
2. Simulator: locals may work; remote push token path returns `simulator`.
3. Device + dev build: confirm push token + one remote delivery + tap route.

## Known limits for MVP

- Exact-alarm / Doze delays can shift local fire times; acceptable for MVP.
- One Android channel is intentional; streak-risk higher-importance channel is future work.
- Marketing / inbox history remain out of scope.
