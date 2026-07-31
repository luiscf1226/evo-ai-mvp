/**
 * Evo AI color system.
 *
 * The core palette comes from the validation artifact. Semantic aliases keep
 * screens expressive without coupling them to one-off hex values.
 */
export const colors = {
  mint: '#4FD6B5',
  mintDeep: '#25B995',
  mintSoft: '#E4F9F3',
  sky: '#4DA3FF',
  skyDeep: '#287FE0',
  skySoft: '#E8F3FF',
  lavender: '#9B6CFF',
  lavenderDeep: '#7650DA',
  lavenderSoft: '#F0EAFF',
  coral: '#FF6F87',
  coralDeep: '#E9506B',
  coralSoft: '#FFF0F3',
  gold: '#F8B84E',
  goldSoft: '#FFF6DF',
  navy: '#0E1B33',
  navySoft: '#24364E',
  background: '#F7FAFF',
  surface: '#FFFFFF',
  surfaceRaised: '#FCFDFF',
  surfaceMuted: '#EEF3FA',
  text: '#0E1B33',
  textMuted: '#63718A',
  textSubtle: '#8D99AC',
  border: '#E1E8F3',
  borderStrong: '#CDD8E8',
  white: '#FFFFFF',
  success: '#31B48D',
  warning: '#F3A83B',
  danger: '#E9506B',
  overlay: 'rgba(14, 27, 51, 0.48)',
  glass: 'rgba(255, 255, 255, 0.88)',
  glassStrong: 'rgba(255, 255, 255, 0.96)',
  transparent: 'transparent',
} as const;

export const colorGroups = {
  brand: [colors.mint, colors.sky, colors.lavender, colors.coral],
  petAura: [colors.mint, colors.sky, colors.lavender],
  surfaces: [colors.background, colors.surface, colors.surfaceMuted],
} as const;

export type EvoColor = (typeof colors)[keyof typeof colors];
