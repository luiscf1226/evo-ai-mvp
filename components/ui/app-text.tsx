import { Text, type TextProps } from 'react-native';

import { colors, textStyles, type TextVariant } from '@/lib/theme';

type TextTone = 'default' | 'muted' | 'subtle' | 'inverse' | 'mint' | 'sky' | 'lavender' | 'coral';

type AppTextProps = TextProps & {
  align?: 'left' | 'center' | 'right';
  tone?: TextTone;
  variant?: TextVariant;
};

const toneColors: Record<TextTone, string> = {
  default: colors.text,
  muted: colors.textMuted,
  subtle: colors.textSubtle,
  inverse: colors.white,
  mint: colors.mintDeep,
  sky: colors.skyDeep,
  lavender: colors.lavenderDeep,
  coral: colors.coralDeep,
};

export function AppText({
  align = 'left',
  style,
  tone = 'default',
  variant = 'body',
  ...textProps
}: AppTextProps) {
  return (
    <Text
      {...textProps}
      style={[textStyles[variant], { color: toneColors[tone], textAlign: align }, style]}
    />
  );
}
