import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { showToast, ToastProvider, useToast } from './toast-provider';

function Probe() {
  const { showToast: show } = useToast();
  return (
    <Text
      accessibilityRole="button"
      onPress={() => show({ title: 'Desde hook', tone: 'success', durationMs: 50 })}
    >
      Trigger
    </Text>
  );
}

function renderProvider() {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ToastProvider>
        <Probe />
      </ToastProvider>
    </SafeAreaProvider>,
  );
}

describe('ToastProvider', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows and auto-dismisses a toast', async () => {
    const screen = renderProvider();

    act(() => {
      showToast({ title: 'Misión completada', tone: 'success', durationMs: 1000 });
    });

    expect(screen.getByText('Misión completada')).toBeTruthy();
    expect(screen.getByText('Éxito')).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(1000);
    });

    await waitFor(() => {
      expect(screen.queryByText('Misión completada')).toBeNull();
    });
  });

  it('coalesces duplicate toasts and caps the queue at two', () => {
    const screen = renderProvider();

    act(() => {
      showToast({ title: 'Uno', durationMs: 0 });
      showToast({ title: 'Uno', durationMs: 0 });
      showToast({ title: 'Dos', durationMs: 0 });
      showToast({ title: 'Tres', durationMs: 0 });
    });

    expect(screen.queryAllByText('Uno')).toHaveLength(0);
    expect(screen.getByText('Dos')).toBeTruthy();
    expect(screen.getByText('Tres')).toBeTruthy();
  });

  it('runs toast actions and dismisses on press', () => {
    const onPress = jest.fn();
    const screen = renderProvider();

    act(() => {
      showToast({
        title: 'Con acción',
        durationMs: 0,
        action: { label: 'Ver progreso', onPress },
      });
    });

    fireEvent.press(screen.getByRole('button', { name: 'Ver progreso' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Con acción')).toBeNull();
  });

  it('exposes showToast through the hook', () => {
    const screen = renderProvider();
    fireEvent.press(screen.getByText('Trigger'));
    expect(screen.getByText('Desde hook')).toBeTruthy();
  });
});
