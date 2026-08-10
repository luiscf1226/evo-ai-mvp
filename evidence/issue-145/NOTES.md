# Evidence — #145 Native voice quick todos

## Adapter

- Package: `expo-speech-recognition@56.0.1`
- Native APIs: iOS `SFSpeechRecognizer`, Android `SpeechRecognizer`
- Config plugin in `app.json` adds mic + `NSSpeechRecognitionUsageDescription` / Android speech service visibility
- **Requires a development build** (`npx expo run:ios` / `npx expo run:android` or EAS). Not available in Expo Go.
- Does **not** call `convex.speech.transcribeAudio` or reserve AI credits

## Flow

1. Home → Dictar → permission → listen
2. Stop / final result → text into `draftTodo` (editable)
3. Review hint + **Confirmar** → `createQuickTodo`
4. Optional date/time/reminder via existing `MissionSchedulingControls`

## Verification

- Focused tests: see `test-run.txt` (24 passed)
- Full suite: 463 passed
- `typecheck`, `convex:typecheck`, `lint`, `format:check`, `expo:export`, `security:secrets`: green
- `expo:doctor`: pre-existing Expo patch drift only (unrelated to this change); speech package not flagged
