import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { VoiceInputButton } from './voice-input-button';

const mockShowToast = jest.fn();

jest.mock('@/components/providers/toast-provider', () => ({
  showToast: (...args: unknown[]) => mockShowToast(...args),
}));

function getSpeechMock() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-speech-recognition').ExpoSpeechRecognitionModule;
}

describe('VoiceInputButton', () => {
  const onChangeText = jest.fn();
  const originalOs = Platform.OS;

  beforeEach(() => {
    onChangeText.mockReset();
    mockShowToast.mockReset();
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'ios' });
    const speech = getSpeechMock();
    speech.__resetListeners();
    speech.requestPermissionsAsync.mockReset().mockResolvedValue({ granted: true });
    speech.start.mockClear();
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
  });

  it('starts one native dictation session and inserts its final transcript without a Stop tap', async () => {
    const speech = getSpeechMock();
    const screen = render(
      <VoiceInputButton maxLength={160} onChangeText={onChangeText} value="Hoy" />,
    );

    fireEvent.press(screen.getByLabelText('Usar voz'));
    await waitFor(() => expect(speech.start).toHaveBeenCalled());
    act(() => {
      speech.__emit('result', {
        isFinal: true,
        results: [{ transcript: 'caminar diez minutos', confidence: 0.9, segments: [] }],
      });
      speech.__emit('end');
    });

    await waitFor(() => expect(onChangeText).toHaveBeenCalledWith('Hoy caminar diez minutos'));
    expect(speech.stop).not.toHaveBeenCalled();
  });

  it('does not replace the field from a low-confidence final result', async () => {
    const speech = getSpeechMock();
    const screen = render(
      <VoiceInputButton maxLength={160} onChangeText={onChangeText} value="" />,
    );

    fireEvent.press(screen.getByLabelText('Usar voz'));
    await waitFor(() => expect(speech.start).toHaveBeenCalled());
    act(() => {
      speech.__emit('result', {
        isFinal: true,
        results: [{ transcript: 'texto dudoso', confidence: 0.2, segments: [] }],
      });
    });

    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Confirma lo que escuché', tone: 'warning' }),
      ),
    );
    expect(onChangeText).toHaveBeenCalledWith('texto dudoso');
  });
});
