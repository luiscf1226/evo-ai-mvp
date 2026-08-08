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
  const dimensionStyle = size ? { width: size, height: size } : undefined;

  return (
    <Image
      accessibilityLabel={accessibilityLabel ?? getOrbitMoodAccessibilityLabel(mood)}
      contentFit={contentFit}
      contentPosition={contentPosition}
      source={getOrbitMoodAsset(mood)}
      style={[dimensionStyle, styles.image, style]}
    />
  );
}

const styles = StyleSheet.create({
  image: {
    width: '100%',
    height: '100%',
  },
});
