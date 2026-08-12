import Svg, { Circle, Line, Path, Polyline } from 'react-native-svg';

import { colors } from '@/lib/theme';

export type AppIconName =
  | 'check'
  | 'chevron-down'
  | 'flame'
  | 'gift'
  | 'mic'
  | 'plus'
  | 'search'
  | 'sparkle'
  | 'target'
  | 'users';

type AppIconProps = {
  color?: string;
  name: AppIconName;
  size?: number;
  strokeWidth?: number;
};

/** A deliberately small, consistent outline icon set for product controls. */
export function AppIcon({ color = colors.text, name, size = 20, strokeWidth = 1.8 }: AppIconProps) {
  const common = {
    fill: 'none',
    stroke: color,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    strokeWidth,
  };

  return (
    <Svg accessibilityElementsHidden height={size} viewBox="0 0 24 24" width={size}>
      {name === 'check' ? <Polyline {...common} points="5 12 10 17 19 7" /> : null}
      {name === 'chevron-down' ? <Polyline {...common} points="6 9 12 15 18 9" /> : null}
      {name === 'plus' ? (
        <>
          <Line {...common} x1="12" x2="12" y1="5" y2="19" />
          <Line {...common} x1="5" x2="19" y1="12" y2="12" />
        </>
      ) : null}
      {name === 'search' ? (
        <>
          <Circle {...common} cx="11" cy="11" r="6" />
          <Line {...common} x1="16" x2="20" y1="16" y2="20" />
        </>
      ) : null}
      {name === 'target' ? (
        <>
          <Circle {...common} cx="12" cy="12" r="8" />
          <Circle {...common} cx="12" cy="12" r="3" />
        </>
      ) : null}
      {name === 'users' ? (
        <>
          <Circle {...common} cx="9" cy="9" r="3" />
          <Path {...common} d="M3.5 19c.7-3.2 2.5-5 5.5-5s4.8 1.8 5.5 5" />
          <Path {...common} d="M15 7.2a3 3 0 0 1 0 5.6M16 14.5c2.4.4 3.8 1.9 4.5 4.5" />
        </>
      ) : null}
      {name === 'mic' ? (
        <>
          <Path {...common} d="M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0V6Z" />
          <Path {...common} d="M6 11a6 6 0 0 0 12 0M12 17v3M9 20h6" />
        </>
      ) : null}
      {name === 'flame' ? (
        <Path
          {...common}
          d="M12 21c-4 0-7-2.8-7-6.8 0-3.3 2-5.6 4.6-8.7.2 2.1 1 3.3 2.2 4.3.3-3.2 1.8-5.7 4.2-7.8.3 3.2 3 5.5 3 9.8 0 5.1-3 9.2-7 9.2Z"
        />
      ) : null}
      {name === 'gift' ? (
        <>
          <Path {...common} d="M4 10h16v10H4zM3 6h18v4H3zM12 6v14" />
          <Path
            {...common}
            d="M12 6H8.8A2.3 2.3 0 1 1 11 3.1L12 6Zm0 0h3.2A2.3 2.3 0 1 0 13 3.1L12 6Z"
          />
        </>
      ) : null}
      {name === 'sparkle' ? (
        <Path
          {...common}
          d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3Zm7 12 .6 2.4L22 18l-2.4.6L19 21l-.6-2.4L16 18l2.4-.6L19 15Z"
        />
      ) : null}
    </Svg>
  );
}
