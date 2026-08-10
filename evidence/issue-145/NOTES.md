# Evidence — #145 Native voice quick todos

## Adapter

- Package: `expo-speech-recognition@56.0.1`
- Native APIs: iOS `SFSpeechRecognizer`, Android `SpeechRecognizer`
- Config plugin in `app.json` adds mic + speech-recognition permission copy
- **Requires a development / preview build** (not Expo Go)
- Does **not** call `convex.speech.transcribeAudio` or reserve AI credits

## Flow

1. Home → Dictar → permission → listen
2. Stop / final result → text into `draftTodo` (editable)
3. Review hint + **Confirmar** → `createQuickTodo`
4. Optional date/time/reminder via existing `MissionSchedulingControls`

## Verification

### Automated

- Focused tests: see `test-run.txt` (24 passed)
- Full suite: 463 passed (pre-doctor-upgrade run)
- `typecheck`, `convex:typecheck`, `lint`, `format:check`, `expo:export`, `security:secrets`: green
- Frontend CI / Backend CI / Landing CI: green on latest push (`a003df4`)
- `expo:doctor`: 18/18 after SDK 57 patch upgrades

### iPhone (simulator)

- EAS `ios-simulator-preview` build: https://expo.dev/accounts/luiscf1226/projects/evo-ai/builds/a78c4771-6529-4026-9904-2d35bc479d74
- Installed on `EvoAI iPhone 16 Pro`; app launches to welcome screen (`ios-standalone-clean.png`)
- Native module present: `expo-speech-recognition` strings in binary
- JS bundle contains `Dictar nueva tarea`, `Confirmar tarea dictada`, `Revisa el texto`, `Nueva tarea`
- Full authenticated Home mic interaction needs a signed-in session (no test credentials in this environment)

### Android

- Preview APK rebuild from `a003df4`: https://expo.dev/accounts/luiscf1226/projects/evo-ai/builds/1532c308-528e-4b83-ae1f-27f6b92dad17
- Earlier attempt `e9556ad6` failed in Gradle (pre-doctor-upgrade commit)
- Local Android SDK/emulator not available in this environment; EAS is the verification path
