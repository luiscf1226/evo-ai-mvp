import { timingSafeEqual } from './timingSafeEqual';

describe('timingSafeEqual', () => {
  it('returns true for identical strings', () => {
    expect(timingSafeEqual('super-secret', 'super-secret')).toBe(true);
    expect(timingSafeEqual('', '')).toBe(true);
  });

  it('returns false for differing strings of the same length', () => {
    expect(timingSafeEqual('super-secret', 'super-secreT')).toBe(false);
  });

  it('returns false for differing lengths, including empty vs non-empty', () => {
    expect(timingSafeEqual('super-secret', 'super-secre')).toBe(false);
    expect(timingSafeEqual('super-secret', 'super-secret-extra')).toBe(false);
    expect(timingSafeEqual('', 'nonempty')).toBe(false);
    expect(timingSafeEqual('nonempty', '')).toBe(false);
  });
});
