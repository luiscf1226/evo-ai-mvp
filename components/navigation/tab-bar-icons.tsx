import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '@/lib/theme';

export type TabBarIconName = 'home' | 'progress' | 'calendar' | 'friends' | 'profile';

type TabBarIconProps = {
  color: ColorValue;
  focused?: boolean;
  name: TabBarIconName;
};

const SIZE = 24;

function strokeWidth(focused?: boolean) {
  return focused ? 2.25 : 1.85;
}

/** Orbit hub — pet mission home. */
function HomeIcon({ color, focused }: Omit<TabBarIconProps, 'name'>) {
  const sw = strokeWidth(focused);
  return (
    <>
      <Circle cx={12} cy={12} r={8.25} stroke={color} strokeWidth={sw} fill="none" />
      {focused ? (
        <Path
          d="M12 3.75a8.25 8.25 0 0 1 8.25 8.25"
          fill="none"
          stroke={colors.mint}
          strokeLinecap="round"
          strokeWidth={2}
        />
      ) : null}
      <Circle cx={12} cy={12} fill={color} r={2.25} />
    </>
  );
}

/** Level and XP evolution. */
function ProgressIcon({ color, focused }: Omit<TabBarIconProps, 'name'>) {
  const sw = strokeWidth(focused);
  return (
    <>
      <Path d="M5 17V11" fill="none" stroke={color} strokeLinecap="round" strokeWidth={sw} />
      <Path d="M10 17V8" fill="none" stroke={color} strokeLinecap="round" strokeWidth={sw} />
      <Path d="M15 17V5" fill="none" stroke={color} strokeLinecap="round" strokeWidth={sw} />
      <Path d="M19 17H4.5" fill="none" stroke={color} strokeLinecap="round" strokeWidth={sw} />
      {focused ? (
        <Path
          d="M15 5l2.5-2.5L20 5"
          fill="none"
          stroke={colors.mint}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.75}
        />
      ) : null}
    </>
  );
}

/** Date grid for the native mission agenda. */
function CalendarIcon({ color, focused }: Omit<TabBarIconProps, 'name'>) {
  const sw = strokeWidth(focused);
  return (
    <>
      <Rect
        x={4.25}
        y={5.5}
        width={15.5}
        height={14.25}
        rx={2.5}
        fill="none"
        stroke={color}
        strokeWidth={sw}
      />
      <Path
        d="M4.75 9.5h14.5M8 3.75v3.5M16 3.75v3.5"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={sw}
      />
      {focused ? (
        <Circle cx={12} cy={14.25} fill={colors.mint} r={1.6} />
      ) : (
        <Circle cx={12} cy={14.25} fill={color} r={1.15} />
      )}
    </>
  );
}

/** Social circle — friends and challenges. */
function FriendsIcon({ color, focused }: Omit<TabBarIconProps, 'name'>) {
  const sw = strokeWidth(focused);
  return (
    <>
      <Circle cx={9} cy={10} fill="none" r={3.25} stroke={color} strokeWidth={sw} />
      <Circle cx={15.5} cy={10} fill="none" r={3.25} stroke={color} strokeWidth={sw} />
      <Path
        d="M4.5 18.5c.75-2.75 2.75-4.25 4.5-4.25s3.75 1.5 4.5 4.25"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={sw}
      />
      <Path
        d="M13 18.5c.55-2 2.1-3.1 3.25-3.1 1.3 0 2.45 1.05 3.25 3.1"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={sw}
      />
      {focused ? <Circle cx={17.75} cy={6.75} fill={colors.mint} r={1.35} /> : null}
    </>
  );
}

/** Profile and preferences. */
function ProfileIcon({ color, focused }: Omit<TabBarIconProps, 'name'>) {
  const sw = strokeWidth(focused);
  return (
    <>
      <Circle cx={12} cy={8.75} fill="none" r={3.5} stroke={color} strokeWidth={sw} />
      <Path
        d="M5.25 19.25c1.1-3.15 3.35-4.75 6.75-4.75s5.65 1.6 6.75 4.75"
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={sw}
      />
      {focused ? (
        <Rect fill={colors.mint} height={1.75} rx={0.875} width={5.5} x={9.25} y={18.75} />
      ) : null}
    </>
  );
}

const labels: Record<TabBarIconName, string> = {
  home: 'Home',
  progress: 'Progreso',
  calendar: 'Calendario',
  friends: 'Amigos',
  profile: 'Perfil',
};

const icons: Record<TabBarIconName, typeof HomeIcon> = {
  home: HomeIcon,
  progress: ProgressIcon,
  calendar: CalendarIcon,
  friends: FriendsIcon,
  profile: ProfileIcon,
};

/**
 * Line-style tab icons aligned with the Evo AI orbit mark.
 * Active tabs use navy stroke plus a mint accent; inactive tabs inherit tabBar tint.
 */
export function TabBarIcon({ color, focused = false, name }: TabBarIconProps) {
  const Icon = icons[name];
  return (
    <Svg accessibilityLabel={labels[name]} height={SIZE} viewBox="0 0 24 24" width={SIZE}>
      <Icon color={color} focused={focused} />
    </Svg>
  );
}
