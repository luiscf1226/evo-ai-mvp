/**
 * Constant-time string comparison for webhook secrets. A plain `!==` compares byte-by-byte
 * with an early exit, so response timing can leak the secret's length and correct prefix to
 * an attacker who can measure latency. This always walks the full max length and never
 * branches on the comparison result.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  const length = Math.max(a.length, b.length);
  let mismatch = a.length === b.length ? 0 : 1;
  for (let index = 0; index < length; index += 1) {
    const charA = index < a.length ? a.charCodeAt(index) : 0;
    const charB = index < b.length ? b.charCodeAt(index) : 0;
    mismatch |= charA ^ charB;
  }
  return mismatch === 0;
}
