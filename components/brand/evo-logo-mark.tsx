import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

const logoAssets = {
  color: require('@/assets/evo-ai-logo-mark.png'),
  dark: require('@/assets/evo-ai-logo-mark-dark.png'),
  white: require('@/assets/evo-ai-logo-mark-white.png'),
} as const;

type EvoLogoMarkVariant = keyof typeof logoAssets;

type EvoLogoMarkProps = {
  size?: number;
  style?: StyleProp<ViewStyle>;
  variant?: EvoLogoMarkVariant;
};

export function EvoLogoMark({ size = 40, style, variant = 'color' }: EvoLogoMarkProps) {
  return (
    <View
      accessibilityLabel="Evo AI"
      style={[
        styles.container,
        { width: size, height: size, borderRadius: size / 2 },
        variant === 'white' && styles.onDark,
        style,
      ]}
    >
      <Image
        accessibilityElementsHidden
        contentFit="contain"
        importantForAccessibility="no"
        source={logoAssets[variant]}
        style={styles.image}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  onDark: {
    backgroundColor: 'rgba(16, 26, 47, 0.35)',
  },
  image: {
    width: '88%',
    height: '88%',
  },
});
