import { CRISIS_ESCALATION_MESSAGE, detectHighRiskCrisis } from './crisisGuard';

describe('crisisGuard', () => {
  it('detects obvious Spanish and English high-risk phrases', () => {
    expect(detectHighRiskCrisis('Quiero suicidarme')).toBe(true);
    expect(detectHighRiskCrisis('I want to kill myself')).toBe(true);
    expect(detectHighRiskCrisis('estoy pensando en autolesionarme')).toBe(true);
  });

  it('does not flag ordinary difficult feelings or mission talk', () => {
    expect(detectHighRiskCrisis('Hoy me siento triste y cansado')).toBe(false);
    expect(detectHighRiskCrisis('Ayúdame a empezar mi misión')).toBe(false);
    expect(detectHighRiskCrisis('')).toBe(false);
  });

  it('exposes a non-therapy escalation message without private user content', () => {
    expect(CRISIS_ESCALATION_MESSAGE).toMatch(/no es terapia/i);
    expect(CRISIS_ESCALATION_MESSAGE).toMatch(/emergencia/i);
    expect(CRISIS_ESCALATION_MESSAGE).toContain('https://www.iasp.info/suicidalthoughts/');
  });
});
