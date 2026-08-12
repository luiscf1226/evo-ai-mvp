import { NativeSpeechTodoButton } from './native-speech-todo-button';

type VoiceInputButtonProps = {
  value: string;
  maxLength: number;
  onChangeText: (text: string) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
};

/**
 * Shared voice input for free-form responses. Native recognition ends after
 * natural speech silence, so no record → stop → add sequence is required.
 */
export function VoiceInputButton({
  value,
  maxLength,
  onChangeText,
  disabled = false,
  accessibilityLabel = 'Usar voz',
}: VoiceInputButtonProps) {
  return (
    <NativeSpeechTodoButton
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      flow="response"
      maxLength={maxLength}
      onChangeText={onChangeText}
      value={value}
    />
  );
}
