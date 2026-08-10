import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';

import { showToast } from '@/components/providers/toast-provider';
import { AppText } from '@/components/ui';
import { mergeTranscript } from '@/lib/voice/mergeTranscript';
import { colors, radius, spacing } from '@/lib/theme';

type NativeSpeechPhase = 'idle' | 'listening' | 'finalizing';

type NativeSpeechTodoButtonProps = {
  value: string;
  maxLength: number;
  onChangeText: (text: string) => void;
  onTranscriptReady?: (text: string) => void;
  disabled?: boolean;
};

const SPEECH_LANG = 'es-ES';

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
  disabled = false,
}: NativeSpeechTodoButtonProps) {
  const [phase, setPhase] = useState<NativeSpeechPhase>('idle');
  const busyRef = useRef(false);
  const baseValueRef = useRef(value);
  const valueRef = useRef(value);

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

    if (!event.isFinal) return;

    onTranscriptReady?.(next);
    showToast({
      title: 'Revisa tu tarea',
      body: 'Edita el texto si quieres y pulsa Confirmar para guardarla.',
      tone: 'success',
    });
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
      showToast({
        title: 'No escuchamos nada',
        body: 'Intenta de nuevo y habla un poco más cerca del micrófono.',
        tone: 'warning',
      });
      return;
    }

    showToast({
      title: 'Voz no disponible',
      body: event.message || 'No pudimos usar el reconocimiento de voz ahora.',
      tone: 'error',
    });
  });

  useSpeechRecognitionEvent('nomatch', () => {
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
        : 'Dictar nueva tarea';

  const label =
    phase === 'listening' ? 'Escuchando…' : phase === 'finalizing' ? 'Listo…' : 'Dictar';

  const onPress = async () => {
    if (disabled || phase === 'finalizing') return;

    if (!isNativeSpeechSupported()) {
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
        showToast({
          title: 'Permiso denegado',
          body: 'Activa el micrófono y el reconocimiento de voz en los ajustes del dispositivo.',
          tone: 'warning',
        });
        return;
      }

      ExpoSpeechRecognitionModule.start({
        lang: SPEECH_LANG,
        interimResults: true,
        continuous: false,
        addsPunctuation: false,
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
          : 'Usa el micrófono del dispositivo para dictar el título de la tarea'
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
