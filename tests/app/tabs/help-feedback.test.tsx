import { fireEvent, render, waitFor } from '@testing-library/react-native';

import HelpFeedbackScreen from '../../../app/(tabs)/help-feedback';
import { trackEvent } from '../../../lib/observability';

const mockSubmitFeedback = jest.fn();
const mockBack = jest.fn();

jest.mock('convex/react', () => ({
  useMutation: () => mockSubmitFeedback,
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
}));

jest.mock('expo-application', () => ({
  nativeApplicationVersion: '1.2.3',
}));

jest.mock('../../../lib/observability', () => ({
  trackEvent: jest.fn(),
  reportError: jest.fn(),
}));

describe('HelpFeedbackScreen', () => {
  beforeEach(() => {
    mockSubmitFeedback.mockReset().mockResolvedValue({
      reportId: 'report-1',
      createdAt: 1,
      duplicate: false,
    });
    mockBack.mockReset();
    jest.mocked(trackEvent).mockReset();
  });

  it('submits a category report and shows confirmation', async () => {
    const screen = render(<HelpFeedbackScreen />);
    expect(screen.getByText('Ayuda y comentarios')).toBeTruthy();
    fireEvent.press(screen.getByRole('radio', { name: /Idea/ }));
    fireEvent.changeText(screen.getByLabelText('Mensaje de comentarios'), 'More calm copy');
    fireEvent.press(screen.getByRole('button', { name: 'Enviar reporte' }));

    await waitFor(() =>
      expect(mockSubmitFeedback).toHaveBeenCalledWith(
        expect.objectContaining({
          category: 'idea',
          message: 'More calm copy',
          appVersion: '1.2.3',
          clientRequestId: expect.stringMatching(/^fb-/),
        }),
      ),
    );
    expect(trackEvent).toHaveBeenCalledWith('feedback_submitted', { category: 'idea' });
    expect(screen.getByText('Gracias, lo recibimos')).toBeTruthy();
  });

  it('shows a retryable error when submission fails', async () => {
    mockSubmitFeedback.mockRejectedValueOnce(new Error('FEEDBACK_RATE_LIMITED'));
    const screen = render(<HelpFeedbackScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Enviar reporte' }));
    await waitFor(() => expect(screen.getByText(/Ya enviaste varios reportes/)).toBeTruthy());
    expect(screen.queryByText('Gracias, lo recibimos')).toBeNull();
  });
});
