import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { NativeSpeechTodoButton } from './native-speech-todo-button';

const mockShowToast = jest.fn();

jest.mock('@/components/providers/toast-provider', () => ({
  showToast: (...args: unknown[]) => mockShowToast(...args),
}));

type SpeechMock = {
  isRecognitionAvailable: jest.Mock;
  requestPermissionsAsync: jest.Mock;
  start: jest.Mock;
  stop: jest.Mock;
  __emit: (event: string, payload?: unknown) => void;
  __resetListeners: () => void;
};

function getSpeechMock(): SpeechMock {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-speech-recognition').ExpoSpeechRecognitionModule;
}

describe('NativeSpeechTodoButton', () => {
  const onChangeText = jest.fn();
  const onTranscriptReady = jest.fn();
  const originalOs = Platform.OS;

  beforeEach(() => {
    onChangeText.mockReset();
    onTranscriptReady.mockReset();
    mockShowToast.mockReset();
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'ios' });
    const speech = getSpeechMock();
    speech.__resetListeners();
    speech.isRecognitionAvailable.mockReset().mockReturnValue(true);
    speech.requestPermissionsAsync
      .mockReset()
      .mockResolvedValue({ granted: true, status: 'granted' });
    speech.start.mockClear();
    speech.stop.mockClear();
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
  });

  it('requests permission and starts native listening when Dictar is tapped', async () => {
    const speech = getSpeechMock();
    const screen = render(
      <NativeSpeechTodoButton
        maxLength={90}
        onChangeText={onChangeText}
        onTranscriptReady={onTranscriptReady}
        value=""
      />,
    );

    expect(speech.requestPermissionsAsync).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('Dictar nueva tarea'));

    // Permission resolving is a step ahead of the listening state it unlocks,
    // so wait on the stop affordance before asserting how `start` was called.
    await waitFor(() => expect(speech.requestPermissionsAsync).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByLabelText('Detener dictado de tarea')).toBeTruthy());
    expect(speech.start).toHaveBeenCalledWith(
      expect.objectContaining({
        lang: 'es-ES',
        interimResults: true,
        continuous: false,
      }),
    );
  });

  it('uses Spanish recognition on Android', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
    const speech = getSpeechMock();
    const screen = render(
      <NativeSpeechTodoButton maxLength={90} onChangeText={onChangeText} value="" />,
    );

    fireEvent.press(screen.getByLabelText('Dictar nueva tarea'));

    await waitFor(() =>
      expect(speech.start).toHaveBeenCalledWith(expect.objectContaining({ lang: 'es-ES' })),
    );
  });

  it('shows a clear denied path without starting recognition', async () => {
    const speech = getSpeechMock();
    speech.requestPermissionsAsync.mockResolvedValueOnce({ granted: false, status: 'denied' });
    const screen = render(
      <NativeSpeechTodoButton maxLength={90} onChangeText={onChangeText} value="" />,
    );

    fireEvent.press(screen.getByLabelText('Dictar nueva tarea'));

    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Permiso denegado', tone: 'warning' }),
      ),
    );
    expect(speech.start).not.toHaveBeenCalled();
  });

  it('surfaces unsupported platforms without starting recognition', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    const speech = getSpeechMock();
    const screen = render(
      <NativeSpeechTodoButton maxLength={90} onChangeText={onChangeText} value="" />,
    );

    fireEvent.press(screen.getByLabelText('Dictar nueva tarea'));

    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Voz no disponible', tone: 'warning' }),
      ),
    );
    expect(speech.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('fills the composer from a final transcript without creating a mission', async () => {
    const speech = getSpeechMock();
    const screen = render(
      <NativeSpeechTodoButton
        maxLength={90}
        onChangeText={onChangeText}
        onTranscriptReady={onTranscriptReady}
        value="Hoy"
      />,
    );

    fireEvent.press(screen.getByLabelText('Dictar nueva tarea'));
    await waitFor(() => expect(speech.start).toHaveBeenCalled());

    act(() => {
      speech.__emit('result', {
        isFinal: true,
        results: [{ transcript: 'Comprar agua', confidence: 0.9, segments: [] }],
      });
      speech.__emit('end');
    });

    await waitFor(() => expect(onChangeText).toHaveBeenCalledWith('Hoy Comprar agua'));
    expect(onTranscriptReady).toHaveBeenCalledWith('Hoy Comprar agua');
    expect(mockShowToast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Revisa tu tarea',
        body: expect.stringContaining('Confirmar'),
      }),
    );
  });

  it('auto-submits one confident result only once when the recognizer repeats its final event', async () => {
    const speech = getSpeechMock();
    const onAutoSubmit = jest.fn();
    const screen = render(
      <NativeSpeechTodoButton
        maxLength={90}
        onAutoSubmit={onAutoSubmit}
        onChangeText={onChangeText}
        value=""
      />,
    );

    fireEvent.press(screen.getByLabelText('Dictar nueva tarea'));
    await waitFor(() => expect(speech.start).toHaveBeenCalled());
    act(() => {
      const result = {
        isFinal: true,
        results: [{ transcript: 'Comprar agua', confidence: 0.9, segments: [] }],
      };
      speech.__emit('result', result);
      speech.__emit('result', result);
    });

    await waitFor(() => expect(onAutoSubmit).toHaveBeenCalledWith('Comprar agua'));
    expect(onAutoSubmit).toHaveBeenCalledTimes(1);
  });

  it('handles empty or no-speech transcripts without writing text', async () => {
    const speech = getSpeechMock();
    const screen = render(
      <NativeSpeechTodoButton maxLength={90} onChangeText={onChangeText} value="" />,
    );

    fireEvent.press(screen.getByLabelText('Dictar nueva tarea'));
    await waitFor(() => expect(speech.start).toHaveBeenCalled());

    act(() => {
      speech.__emit('error', { error: 'no-speech', message: 'No speech detected' });
      speech.__emit('end');
    });

    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'No escuchamos nada', tone: 'warning' }),
      ),
    );
    expect(onChangeText).not.toHaveBeenCalled();
    expect(onTranscriptReady).not.toHaveBeenCalled();
  });

  it('stops listening when Detener is tapped', async () => {
    const speech = getSpeechMock();
    const screen = render(
      <NativeSpeechTodoButton maxLength={90} onChangeText={onChangeText} value="" />,
    );

    fireEvent.press(screen.getByLabelText('Dictar nueva tarea'));
    await waitFor(() => expect(screen.getByLabelText('Detener dictado de tarea')).toBeTruthy());

    fireEvent.press(screen.getByLabelText('Detener dictado de tarea'));
    expect(speech.stop).toHaveBeenCalled();
  });
});
