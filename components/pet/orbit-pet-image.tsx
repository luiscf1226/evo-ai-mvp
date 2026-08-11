import { Image, type ImageProps } from 'expo-image';
import { StyleSheet, type StyleProp, type ImageStyle } from 'react-native';

import {
  getOrbitMoodAccessibilityLabel,
  getOrbitMoodAsset,
  type OrbitMood,
} from '@/lib/pet/orbit-mood';

type OrbitPetImageProps = {
  mood: OrbitMood;
  accessibilityLabel?: string;
  contentFit?: ImageProps['contentFit'];
  contentPosition?: ImageProps['contentPosition'];
  size?: number;
  style?: StyleProp<ImageStyle>;
};

export function OrbitPetImage({
  mood,
  accessibilityLabel,
  contentFit = 'contain',
  contentPosition = 'center',
  size,
  style,
}: OrbitPetImageProps) {
  // `size` and the fill fallback are mutually exclusive rather than layered, so
  // no ordering of the style array can let the fallback swallow an explicit
  // size. Layering them is what once rendered the 76px sign-in avatar at
  // 100%×100%, pushing the whole auth form below the fold.
  const dimensionStyle = size === undefined ? styles.fill : { width: size, height: size };

  return (
    <Image
      accessibilityLabel={accessibilityLabel ?? getOrbitMoodAccessibilityLabel(mood)}
      contentFit={contentFit}
      contentPosition={contentPosition}
      source={getOrbitMoodAsset(mood)}
      style={[dimensionStyle, style]}
    />
  );
}

const styles = StyleSheet.create({
  fill: {
    width: '100%',
    height: '100%',
  },
});
