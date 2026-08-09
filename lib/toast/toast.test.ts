import {
  createToastItem,
  DEFAULT_TOAST_DURATION_MS,
  setToastListener,
  showToast,
  toastIdentity,
} from './toast';

describe('toast helpers', () => {
  afterEach(() => {
    setToastListener(null);
  });

  it('creates toast items with defaults', () => {
    const item = createToastItem({ title: 'Listo' });
    expect(item.tone).toBe('info');
    expect(item.durationMs).toBe(DEFAULT_TOAST_DURATION_MS);
    expect(item.id).toMatch(/^toast-/);
  });

  it('coalesces identical toast identities', () => {
    expect(toastIdentity({ title: 'A', body: 'B', tone: 'success' })).toBe('success|A|B');
    expect(toastIdentity({ title: 'A', body: 'B', tone: 'success' })).toBe(
      toastIdentity({ title: 'A', body: 'B', tone: 'success' }),
    );
  });

  it('forwards showToast to the registered listener', () => {
    const listener = jest.fn();
    setToastListener(listener);
    showToast({ title: 'Guardado', tone: 'success' });
    expect(listener).toHaveBeenCalledWith({ title: 'Guardado', tone: 'success' });
  });
});
