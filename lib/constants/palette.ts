/**
 * Temporary placeholder palette so the foundation screens are readable.
 *
 * Values follow the warm premium direction of the validation prototype (mint,
 * sky, lavender, coral, navy over soft white surfaces). Issue 02 replaces this
 * with the real design tokens in `lib/theme/`, sourced from the design artifact.
 * Do not build new UI on top of this file.
 */
export const PLACEHOLDER_PALETTE = {
  mint: '#4FD6B5',
  sky: '#4DA3FF',
  lavender: '#9B6CFF',
  coral: '#FF6F87',
  navy: '#0E1B33',
  background: '#F7FAFF',
  card: '#FFFFFF',
  muted: '#5A6B8C',
  border: '#E3EAF7',
} as const;
