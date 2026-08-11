import { render } from '@testing-library/react-native';

import { OrbitPetImage } from './orbit-pet-image';

const IDLE_LABEL = 'Orbit en calma, listo para acompañarte';

describe('OrbitPetImage', () => {
  it('honors its compact size on native screens', () => {
    const screen = render(<OrbitPetImage mood="idle" size={76} />);

    expect(screen.getByLabelText(IDLE_LABEL)).toHaveStyle({ width: 76, height: 76 });
  });

  it('keeps its compact size when the caller also passes decorative styles', () => {
    const screen = render(
      <OrbitPetImage mood="idle" size={76} style={{ borderWidth: 2, borderRadius: 38 }} />,
    );

    expect(screen.getByLabelText(IDLE_LABEL)).toHaveStyle({
      width: 76,
      height: 76,
      borderWidth: 2,
    });
  });

  it('fills its parent when no size is given', () => {
    const screen = render(<OrbitPetImage mood="idle" />);

    expect(screen.getByLabelText(IDLE_LABEL)).toHaveStyle({ width: '100%', height: '100%' });
  });

  it('lets an explicit style override the fill fallback', () => {
    const screen = render(<OrbitPetImage mood="idle" style={{ width: '92%', height: 285 }} />);

    expect(screen.getByLabelText(IDLE_LABEL)).toHaveStyle({ width: '92%', height: 285 });
  });
});
