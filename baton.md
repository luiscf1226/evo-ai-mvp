# Baton — #145 (Add non-AI voice input for creating scheduled todos)

**Status:** `done` — implementation complete, focused + full tests green, ready for `pr-no-mistakes` / PR.
**Branch:** `feat/145-native-voice-todo`
**Base:** `origin/main`

## What changed

1. Added `expo-speech-recognition@56.0.1` (native iOS `SFSpeechRecognizer` / Android `SpeechRecognizer`).
   Configured the Expo config plugin in `app.json` with mic + speech-recognition permission copy.
   Requires a development build / native regenerate (`expo run:ios` / `expo run:android`) — not Expo Go.
2. New `NativeSpeechTodoButton` in `components/voice/` for Home quick-todo only.
   Existing AI-backed `VoiceInputButton` (Convex `speech.transcribeAudio`) is unchanged.
3. Home composer (`app/(tabs)/index.tsx`) places the mic beside "Nueva tarea".
   Transcript fills `draftTodo` (editable, max 90). Stopping recognition never creates a mission.
   Review state flips the save button to **Confirmar** before `createQuickTodo`.
4. Scheduling still goes through `MissionSchedulingControls` + existing mutation args.
5. Analytics: `mission_created.source` accepts `quick_todo_voice`.
6. Tests: `native-speech-todo-button.test.tsx` + Home voice confirmation / schedule cases.
   Global Jest mock for `expo-speech-recognition` in `jest.setup.ts`.
7. Evidence: `evidence/issue-145/`.

## Verified

- Focused voice/home tests: 24 passed (`evidence/issue-145/test-run.txt`)
- Full suite: 463 passed
- `typecheck`, `convex:typecheck`, `lint`, `format:check`, `expo:export`, `security:secrets`: green
- `expo:doctor`: only pre-existing Expo patch drift (unrelated); speech package not flagged

## Next step

Run `pr-no-mistakes` (or open the PR) against `main`.
