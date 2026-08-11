import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import CoachScreen from '../../../app/(tabs)/coach';

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockCreateConversation = jest.fn();
const mockSendCoachMessage = jest.fn();
const mockUseQuery = jest.fn();

const messages = [
  {
    _id: 'message-1',
    conversationId: 'conversation-1',
    role: 'user',
    content: 'Me cuesta empezar.',
    createdAt: 1,
  },
  {
    _id: 'message-2',
    conversationId: 'conversation-1',
    role: 'assistant',
    content: 'Hagamos solo dos minutos.',
    createdAt: 2,
  },
];

let remaining = 3;

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
}));

jest.mock('convex/react', () => ({
  useAction: () => mockSendCoachMessage,
  useMutation: () => mockCreateConversation,
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

describe('CoachScreen', () => {
  beforeEach(() => {
    remaining = 3;
    mockBack.mockReset();
    mockPush.mockReset();
    mockCreateConversation.mockReset().mockResolvedValue({ _id: 'conversation-1' });
    mockSendCoachMessage
      .mockReset()
      .mockResolvedValue({ ok: true, assistantMessage: 'Empieza con dos minutos.' });
    mockUseQuery.mockReset().mockImplementation((_reference: unknown, args: unknown) => {
      if (args === 'skip') return undefined;
      if (args && typeof args === 'object' && 'conversationId' in args) return messages;
      return {
        credits: { remaining },
        actions: { petMessages: { remaining } },
      };
    });
  });

  it('creates a coach conversation and renders its messages and remaining allowance', async () => {
    const screen = render(<CoachScreen />);

    await waitFor(() => expect(mockCreateConversation).toHaveBeenCalledWith({ type: 'coach' }));
    // The mock resolving is a step ahead of the render it triggers, so wait on
    // the message itself before asserting the rest of the conversation.
    await waitFor(() => expect(screen.getByText('Me cuesta empezar.')).toBeTruthy());
    expect(screen.getByText('Hagamos solo dos minutos.')).toBeTruthy();
    expect(screen.getByText('3 mensajes disponibles')).toBeTruthy();
  });

  it('shows a non-clinical disclaimer with a concrete crisis resource link', async () => {
    const screen = render(<CoachScreen />);
    await waitFor(() => expect(mockCreateConversation).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.getByText(/Evo no es terapia ni un servicio de emergencia/)).toBeTruthy(),
    );
    expect(screen.getByRole('link', { name: 'Abrir recursos de ayuda (IASP)' })).toBeTruthy();
  });

  it('supports quick replies and sends a persisted coach exchange', async () => {
    const screen = render(<CoachScreen />);
    await waitFor(() => expect(screen.getByText('Me cuesta empezar.')).toBeTruthy());

    fireEvent.press(screen.getByRole('button', { name: 'Hazlo más pequeño' }));
    expect(screen.getByDisplayValue('Hazlo más pequeño')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Enviar a Evo' }));

    await waitFor(() =>
      expect(mockSendCoachMessage).toHaveBeenCalledWith({
        conversationId: 'conversation-1',
        content: 'Hazlo más pequeño',
        requestId: expect.stringMatching(/^coach-/),
      }),
    );
    await waitFor(() => expect(screen.getByDisplayValue('')).toBeTruthy());
  });

  it('shows the thinking state while Evo prepares a response', async () => {
    let resolveSend: ((value: { ok: true; assistantMessage: string }) => void) | undefined;
    mockSendCoachMessage.mockReturnValue(
      new Promise((resolve) => {
        resolveSend = resolve;
      }),
    );
    const screen = render(<CoachScreen />);
    await waitFor(() => expect(screen.getByText('Me cuesta empezar.')).toBeTruthy());
    fireEvent.changeText(screen.getByLabelText('Mensaje para Evo'), 'Necesito ayuda');
    fireEvent.press(screen.getByRole('button', { name: 'Enviar a Evo' }));

    await waitFor(() => expect(screen.getByText('Evo está pensando…')).toBeTruthy());

    // Resolve inside `act` so React flushes the continuation before we assert.
    // Resolving outside it leaves the update pending under a loaded worker,
    // which is what made this spec fail intermittently in full-suite runs.
    await act(async () => {
      resolveSend?.({ ok: true, assistantMessage: 'Vamos paso a paso.' });
    });
    expect(screen.queryByText('Evo está pensando…')).toBeNull();
  });

  it('shows clear non-AI actions when the message limit is exhausted', async () => {
    remaining = 0;
    const screen = render(<CoachScreen />);
    await waitFor(() => expect(screen.getByText('Evo necesita una pausa')).toBeTruthy());

    expect(screen.queryByLabelText('Mensaje para Evo')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Dame un paso sin IA' }));
    expect(screen.getByText(/Respira, elige la misión más corta/)).toBeTruthy();
    expect(mockSendCoachMessage).not.toHaveBeenCalled();

    fireEvent.press(screen.getByRole('button', { name: 'Ver planes' }));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/paywall?reason=ai-limit');

    fireEvent.press(screen.getByRole('button', { name: 'Volver a misiones' }));
    expect(mockBack).toHaveBeenCalled();
  });

  it('keeps the draft and displays controlled coach errors', async () => {
    mockSendCoachMessage.mockResolvedValue({
      ok: false,
      error: { code: 'ACTION_LIMIT_REACHED', message: 'Alcanzaste el límite.', retryable: false },
    });
    const screen = render(<CoachScreen />);
    await waitFor(() => expect(screen.getByText('Me cuesta empezar.')).toBeTruthy());
    fireEvent.changeText(screen.getByLabelText('Mensaje para Evo'), 'Mi borrador');
    fireEvent.press(screen.getByRole('button', { name: 'Enviar a Evo' }));

    await waitFor(() => expect(screen.getByText('Alcanzaste el límite.')).toBeTruthy());
    expect(screen.getByDisplayValue('Mi borrador')).toBeTruthy();
  });
});
