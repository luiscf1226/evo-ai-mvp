import { useAction } from 'convex/react';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';

import { showToast } from '@/components/providers/toast-provider';
import { AppText } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { isTimeoutError, withTimeout } from '@/lib/network/with-timeout';
import { mergeTranscript, voiceRequestId } from '@/lib/voice/mergeTranscript';
import { readRecordingAsBase64 } from '@/lib/voice/readRecording';
import { colors, radius, spacing } from '@/lib/theme';

type VoicePhase = 'idle' | 'recording' | 'transcribing';

const TRANSCRIBE_TIMEOUT_MS = 20_000;

type VoiceInputButtonProps = {
  value: string;
  maxLength: number;
  onChangeText: (text: string) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
};

export function VoiceInputButton({
  value,
  maxLength,
  onChangeText,
  disabled = false,
  accessibilityLabel = 'Usar voz',
}: VoiceInputButtonProps) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 250);
  const transcribeAudio = useAction(api.speech.transcribeAudio);
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const busyRef = useRef(false);

  const label =
    phase === 'recording' ? 'Detener' : phase === 'transcribing' ? 'Transcribiendo…' : 'Hablar';

  const onPress = async () => {
    if (disabled || busyRef.current || phase === 'transcribing') return;
    if (Platform.OS === 'web') {
      showToast({
        title: 'Voz no disponible',
        body: 'La grabación de voz funciona en iOS y Android.',
        tone: 'warning',
      });
      return;
    }

    if (phase === 'recording') {
      busyRef.current = true;
      setPhase('transcribing');
      try {
        await recorder.stop();
        const uri = recorder.uri;
        const durationSeconds = Math.max(1, Math.ceil(recorder.currentTime || 0));
        if (!uri) {
          showToast({
            title: 'Grabación vacía',
            body: 'No capturamos audio. Inténtalo de nuevo.',
            tone: 'warning',
          });
          return;
        }
        if (durationSeconds > 60) {
          showToast({
            title: 'Grabación muy larga',
            body: 'Mantén el audio en 60 segundos o menos.',
            tone: 'warning',
          });
          return;
        }

        const { audioBase64, mimeType } = await readRecordingAsBase64(uri);
        const result = await withTimeout(
          transcribeAudio({
            audioBase64,
            mimeType,
            durationSeconds,
            requestId: voiceRequestId(),
          }),
          TRANSCRIBE_TIMEOUT_MS,
        );

        if (!result.ok) {
          showToast({
            title: 'No se pudo transcribir',
            body: result.error.message,
            tone: 'error',
          });
          return;
        }

        onChangeText(mergeTranscript(value, result.text, maxLength));
        showToast({
          title: 'Texto listo',
          body: 'Revisa lo que escuchó Evo y edítalo si quieres.',
          tone: 'success',
        });
      } catch (voiceError) {
        showToast({
          title: 'No se pudo usar la voz',
          body: isTimeoutError(voiceError)
            ? 'Evo tardó demasiado en transcribir. Inténtalo de nuevo.'
            : 'Revisa el micrófono e inténtalo de nuevo.',
          tone: 'error',
        });
      } finally {
        busyRef.current = false;
        setPhase('idle');
      }
      return;
    }

    busyRef.current = true;
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        showToast({
          title: 'Micrófono bloqueado',
          body: 'Activa el micrófono en los ajustes del dispositivo para hablar con Evo.',
          tone: 'warning',
        });
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setPhase('recording');
    } catch {
      showToast({
        title: 'Micrófono no disponible',
        body: 'Este entorno no puede grabar audio ahora.',
        tone: 'warning',
      });
      setPhase('idle');
    } finally {
      busyRef.current = false;
    }
  };

  return (
    <Pressable
      accessibilityLabel={phase === 'recording' ? 'Detener grabación de voz' : accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{
        disabled: disabled || phase === 'transcribing',
        busy: phase !== 'idle',
      }}
      disabled={disabled || phase === 'transcribing'}
      onPress={() => void onPress()}
      style={({ pressed }) => [
        styles.button,
        phase === 'recording' && styles.recording,
        (disabled || phase === 'transcribing') && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {phase === 'transcribing' ? (
        <ActivityIndicator color={colors.skyDeep} size="small" />
      ) : (
        <AppText tone={phase === 'recording' ? 'coral' : 'sky'} variant="bodyStrong">
          {phase === 'recording' ? '●' : '◉'}
        </AppText>
      )}
      <View style={styles.copy}>
        <AppText tone={phase === 'recording' ? 'coral' : 'sky'} variant="caption">
          {label}
        </AppText>
        {phase === 'recording' ? (
          <AppText tone="subtle" variant="caption">
            {Math.min(60, Math.floor((recorderState.durationMillis ?? 0) / 1000))}s
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.skySoft,
  },
  recording: {
    backgroundColor: colors.coralSoft,
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.82,
  },
  copy: {
    alignItems: 'flex-start',
  },
});
