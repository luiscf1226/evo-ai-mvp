import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { VoiceInputButton } from './voice-input-button';

const mockRequestPermissions = jest.fn();
const mockSetAudioMode = jest.fn();
const mockPrepare = jest.fn();
const mockRecord = jest.fn();
const mockStop = jest.fn();
const mockTranscribe = jest.fn();
const mockReadRecording = jest.fn();
const mockShowToast = jest.fn();

const recorder = {
  prepareToRecordAsync: (...args: unknown[]) => mockPrepare(...args),
  record: (...args: unknown[]) => mockRecord(...args),
  stop: (...args: unknown[]) => mockStop(...args),
  uri: 'file:///tmp/clip.m4a',
  currentTime: 2.4,
};

jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: (...args: unknown[]) => mockRequestPermissions(...args),
  setAudioModeAsync: (...args: unknown[]) => mockSetAudioMode(...args),
  useAudioRecorder: () => recorder,
  useAudioRecorderState: () => ({ durationMillis: 2400, isRecording: false }),
}));

jest.mock('convex/react', () => ({
  useAction: () => mockTranscribe,
}));

jest.mock('@/components/providers/toast-provider', () => ({
  showToast: (...args: unknown[]) => mockShowToast(...args),
}));

jest.mock('@/lib/voice/readRecording', () => ({
  readRecordingAsBase64: (...args: unknown[]) => mockReadRecording(...args),
}));

describe('VoiceInputButton', () => {
  const onChangeText = jest.fn();

  beforeEach(() => {
    onChangeText.mockReset();
    mockRequestPermissions.mockReset().mockResolvedValue({ granted: true });
    mockSetAudioMode.mockReset().mockResolvedValue(undefined);
    mockPrepare.mockReset().mockResolvedValue(undefined);
    mockRecord.mockReset();
    mockStop.mockReset().mockResolvedValue(undefined);
    mockTranscribe.mockReset().mockResolvedValue({
      ok: true,
      text: 'Quiero caminar diez minutos',
      creditCost: 1,
    });
    mockReadRecording.mockReset().mockResolvedValue({
      audioBase64: 'YWJj',
      mimeType: 'audio/mp4',
    });
    mockShowToast.mockReset();
  });

  it('requests permission only when Hablar is tapped, then records', async () => {
    const screen = render(
      <VoiceInputButton maxLength={160} onChangeText={onChangeText} value="" />,
    );

    expect(mockRequestPermissions).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('Usar voz'));

    await waitFor(() => expect(mockRequestPermissions).toHaveBeenCalled());
    expect(mockPrepare).toHaveBeenCalled();
    expect(mockRecord).toHaveBeenCalled();
    expect(screen.getByLabelText('Detener grabación de voz')).toBeTruthy();
  });

  it('shows a clear denied path without starting the recorder', async () => {
    mockRequestPermissions.mockResolvedValueOnce({ granted: false });
    const screen = render(
      <VoiceInputButton maxLength={160} onChangeText={onChangeText} value="" />,
    );

    fireEvent.press(screen.getByLabelText('Usar voz'));
    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Micrófono bloqueado', tone: 'warning' }),
      ),
    );
    expect(mockRecord).not.toHaveBeenCalled();
  });

  it('transcribes on stop and inserts text into the field', async () => {
    const screen = render(
      <VoiceInputButton maxLength={160} onChangeText={onChangeText} value="Hoy" />,
    );

    fireEvent.press(screen.getByLabelText('Usar voz'));
    await waitFor(() => expect(mockRecord).toHaveBeenCalled());
    fireEvent.press(screen.getByLabelText('Detener grabación de voz'));

    await waitFor(() =>
      expect(onChangeText).toHaveBeenCalledWith('Hoy Quiero caminar diez minutos'),
    );
    expect(mockTranscribe).toHaveBeenCalledWith(
      expect.objectContaining({
        audioBase64: 'YWJj',
        mimeType: 'audio/mp4',
        durationSeconds: 3,
      }),
    );
  });

  it('surfaces quota errors from the speech action', async () => {
    mockTranscribe.mockResolvedValueOnce({
      ok: false,
      error: {
        code: 'AI_CREDIT_LIMIT_REACHED',
        message: 'Alcanzaste el límite de voz de tu plan por ahora.',
        retryable: false,
      },
    });
    const screen = render(
      <VoiceInputButton maxLength={160} onChangeText={onChangeText} value="" />,
    );

    fireEvent.press(screen.getByLabelText('Usar voz'));
    await waitFor(() => expect(mockRecord).toHaveBeenCalled());
    fireEvent.press(screen.getByLabelText('Detener grabación de voz'));

    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.objectContaining({
          tone: 'error',
          body: 'Alcanzaste el límite de voz de tu plan por ahora.',
        }),
      ),
    );
    expect(onChangeText).not.toHaveBeenCalled();
  });
});
