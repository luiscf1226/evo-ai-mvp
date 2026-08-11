import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import type { ViewStyle } from 'react-native';

import { EvoLogoMark } from './brand/evo-logo-mark';
import { ProgressRing } from './gamification/progress-ring';
import { OrbitPetImage } from './pet/orbit-pet-image';
import { ProgressBar } from './ui/progress-bar';

/**
 * Every component here takes a dimension prop and also carries a StyleSheet
 * default for the same property. When those two get layered in the wrong order,
 * the default silently wins and the component renders at the wrong size —
 * which is invisible to text-based screen tests, so it reaches production.
 *
 * The sign-in avatar shipped that way once: a 76px Orbit rendered at 100%×100%
 * and pushed the whole auth form off-screen, which read to users as a hung app.
 * These cases lock the contract for the whole family.
 */
type SizingCase = {
  name: string;
  expected: ViewStyle;
  /** Rendered with only the dimension prop set. */
  sized: ReactElement;
  /** Same dimension prop, plus a decorative `style` that must not clobber it. */
  sizedWithStyle: ReactElement;
  /** Accessibility label of the node the dimension prop must land on. */
  label: string;
};

const cases: SizingCase[] = [
  {
    name: 'OrbitPetImage',
    expected: { width: 76, height: 76 },
    sized: <OrbitPetImage mood="idle" size={76} />,
    sizedWithStyle: <OrbitPetImage mood="idle" size={76} style={{ borderWidth: 2 }} />,
    label: 'Orbit en calma, listo para acompañarte',
  },
  {
    name: 'EvoLogoMark',
    expected: { width: 40, height: 40 },
    sized: <EvoLogoMark size={40} />,
    sizedWithStyle: <EvoLogoMark size={40} style={{ borderWidth: 2 }} />,
    label: 'Evo AI',
  },
  {
    name: 'ProgressRing',
    expected: { width: 120, height: 120 },
    sized: <ProgressRing size={120} value={50} />,
    sizedWithStyle: <ProgressRing size={120} style={{ borderWidth: 2 }} value={50} />,
    label: 'XP: 50%',
  },
  {
    name: 'ProgressBar',
    expected: { height: 8 },
    sized: <ProgressBar accessibilityLabel="Progreso" height={8} value={50} />,
    sizedWithStyle: (
      <ProgressBar accessibilityLabel="Progreso" height={8} style={{ borderWidth: 2 }} value={50} />
    ),
    label: 'Progreso',
  },
];

describe('dimension props survive the component style defaults', () => {
  it.each(cases)('$name honors its dimension prop', ({ expected, label, sized }) => {
    expect(render(sized).getByLabelText(label)).toHaveStyle(expected);
  });

  it.each(cases)(
    '$name keeps its dimension prop alongside a caller style',
    ({ expected, label, sizedWithStyle }) => {
      expect(render(sizedWithStyle).getByLabelText(label)).toHaveStyle(expected);
    },
  );
});
