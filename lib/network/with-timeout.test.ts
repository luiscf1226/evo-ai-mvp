import { isTimeoutError, TimeoutError, withTimeout } from './with-timeout';

describe('withTimeout', () => {
  it('resolves when the promise finishes before the timeout', async () => {
    await expect(withTimeout(Promise.resolve('ok'), 1000)).resolves.toBe('ok');
  });

  it('rejects with TimeoutError when the promise hangs', async () => {
    const hanging = new Promise<string>(() => undefined);
    await expect(withTimeout(hanging, 20, 'SLOW')).rejects.toBeInstanceOf(TimeoutError);
  });

  it('detects timeout errors', () => {
    expect(isTimeoutError(new TimeoutError())).toBe(true);
    expect(isTimeoutError(new Error('offline'))).toBe(false);
  });
});
