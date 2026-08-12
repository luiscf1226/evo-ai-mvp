import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';

import { showToast } from '@/components/providers/toast-provider';
import { AppText } from '@/components/ui';
import { trackEvent } from '@/lib/observability';
import { mergeTranscript } from '@/lib/voice/mergeTranscript';
import { colors, radius, spacing } from '@/lib/theme';

type NativeSpeechPhase = 'idle' | 'listening' | 'finalizing';

type NativeSpeechTodoButtonProps = {
  value: string;
  maxLength: number;
  onChangeText: (text: string) => void;
  onTranscriptReady?: (text: string) => void;
  onAutoSubmit?: (text: string) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  flow?: 'todo' | 'response';
  /** Android recognizers use this natural-pause threshold before finalizing. */
  androidSilenceThresholdMillis?: number;
};

const SPEECH_LANG = 'es-ES';
const MIN_CONFIDENCE = 0.6;
const DEFAULT_ANDROID_SILENCE_THRESHOLD_MS = 2_200;

function isNativeSpeechSupported() {
  if (Platform.OS === 'web') return false;
  try {
    return ExpoSpeechRecognitionModule.isRecognitionAvailable();
  } catch {
    return false;
  }
}

export function NativeSpeechTodoButton({
  value,
  maxLength,
  onChangeText,
  onTranscriptReady,
  onAutoSubmit,
  disabled = false,
  accessibilityLabel: idleAccessibilityLabel = 'Dictar nueva tarea',
  flow = 'todo',
  androidSilenceThresholdMillis = DEFAULT_ANDROID_SILENCE_THRESHOLD_MS,
}: NativeSpeechTodoButtonProps) {
  const [phase, setPhase] = useState<NativeSpeechPhase>('idle');
  const busyRef = useRef(false);
  const baseValueRef = useRef(value);
  const valueRef = useRef(value);
  const finalizedRef = useRef(false);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useSpeechRecognitionEvent('start', () => {
    setPhase('listening');
  });

  useSpeechRecognitionEvent('end', () => {
    busyRef.current = false;
    setPhase('idle');
  });

  useSpeechRecognitionEvent('result', (event) => {
    const transcript = event.results[0]?.transcript?.trim() ?? '';
    if (!transcript) return;

    const next = mergeTranscript(baseValueRef.current, transcript, maxLength);
    onChangeText(next);

    if (!event.isFinal || finalizedRef.current) return;
    finalizedRef.current = true;

    if (
      typeof event.results[0]?.confidence === 'number' &&
      event.results[0].confidence < MIN_CONFIDENCE
    ) {
      trackEvent('voice_failed', { flow, reason: 'low_confidence' });
      onTranscriptReady?.(next);
      showToast({
        title: 'Confirma lo que escuché',
        body: 'La transcripción no fue totalmente clara. Revísala antes de enviarla.',
        tone: 'warning',
      });
      return;
    }

    onTranscriptReady?.(next);
    if (onAutoSubmit) {
      trackEvent('voice_auto_submitted', { flow });
      onAutoSubmit(next);
    } else {
      showToast({
        title: 'Revisa tu tarea',
        body: 'Edita el texto si quieres y pulsa Confirmar para guardarla.',
        tone: 'success',
      });
    }
  });

  useSpeechRecognitionEvent('error', (event) => {
    busyRef.current = false;
    setPhase('idle');

    if (event.error === 'aborted') return;

    if (event.error === 'not-allowed') {
      showToast({
        title: 'Permiso denegado',
        body: 'Activa el micrófono y el reconocimiento de voz en los ajustes del dispositivo.',
        tone: 'warning',
      });
      return;
    }

    if (event.error === 'no-speech' || event.error === 'speech-timeout') {
      trackEvent('voice_failed', { flow, reason: 'empty' });
      showToast({
        title: 'No escuchamos nada',
        body: 'Intenta de nuevo y habla un poco más cerca del micrófono.',
        tone: 'warning',
      });
      return;
    }

    trackEvent('voice_failed', { flow, reason: 'recognition' });
    showToast({
      title: 'Voz no disponible',
      body: event.message || 'No pudimos usar el reconocimiento de voz ahora.',
      tone: 'error',
    });
  });

  useSpeechRecognitionEvent('nomatch', () => {
    trackEvent('voice_failed', { flow, reason: 'empty' });
    showToast({
      title: 'Transcripción vacía',
      body: 'No reconocimos texto. Inténtalo de nuevo.',
      tone: 'warning',
    });
  });

  const accessibilityLabel =
    phase === 'listening'
      ? 'Detener dictado de tarea'
      : phase === 'finalizing'
        ? 'Procesando dictado de tarea'
        : idleAccessibilityLabel;

  const label =
    phase === 'listening' ? 'Escuchando…' : phase === 'finalizing' ? 'Listo…' : 'Dictar';

  const onPress = async () => {
    if (disabled || phase === 'finalizing') return;

    if (!isNativeSpeechSupported()) {
      trackEvent('voice_permission_result', { permission: 'unavailable' });
      showToast({
        title: 'Voz no disponible',
        body: 'El dictado nativo funciona en iOS y Android con un development build.',
        tone: 'warning',
      });
      return;
    }

    if (phase === 'listening') {
      setPhase('finalizing');
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {
        setPhase('idle');
        showToast({
          title: 'No se pudo detener',
          body: 'Intenta de nuevo en un momento.',
          tone: 'error',
        });
      }
      return;
    }

    if (busyRef.current) return;
    busyRef.current = true;
    baseValueRef.current = valueRef.current;
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        trackEvent('voice_permission_result', { permission: 'denied' });
        showToast({
          title: 'Permiso denegado',
          body: 'Activa el micrófono y el reconocimiento de voz en los ajustes del dispositivo.',
          tone: 'warning',
        });
        return;
      }

      trackEvent('voice_permission_result', { permission: 'granted' });
      trackEvent('voice_recording_started', { flow });
      finalizedRef.current = false;
      ExpoSpeechRecognitionModule.start({
        lang: SPEECH_LANG,
        interimResults: true,
        continuous: false,
        addsPunctuation: false,
        androidIntentOptions: {
          EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: androidSilenceThresholdMillis,
          EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: androidSilenceThresholdMillis,
        },
        iosTaskHint: 'dictation',
      });
      setPhase('listening');
    } catch {
      showToast({
        title: 'Voz no disponible',
        body: 'Este entorno no puede usar el reconocimiento de voz ahora.',
        tone: 'warning',
      });
      setPhase('idle');
    } finally {
      busyRef.current = false;
    }
  };

  return (
    <Pressable
      accessibilityHint={
        phase === 'listening'
          ? 'Detiene el dictado y deja el texto listo para revisar'
          : 'Al tocar, Evo pedirá permiso si hace falta y escuchará hasta que termines de hablar'
      }
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{
        disabled: disabled || phase === 'finalizing',
        busy: phase !== 'idle',
      }}
      disabled={disabled || phase === 'finalizing'}
      onPress={() => void onPress()}
      style={({ pressed }) => [
        styles.button,
        phase === 'listening' && styles.listening,
        (disabled || phase === 'finalizing') && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {phase === 'finalizing' ? (
        <ActivityIndicator color={colors.skyDeep} size="small" />
      ) : (
        <AppText tone={phase === 'listening' ? 'coral' : 'sky'} variant="bodyStrong">
          {phase === 'listening' ? '●' : '◉'}
        </AppText>
      )}
      <View style={styles.copy}>
        <AppText tone={phase === 'listening' ? 'coral' : 'sky'} variant="caption">
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    minWidth: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.round,
    backgroundColor: colors.skySoft,
  },
  listening: {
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
