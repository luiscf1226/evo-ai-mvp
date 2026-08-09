import { CRISIS_RESOURCE_URL, LEGAL_SITE_URL, PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from './legal';

describe('legal constants', () => {
  it('exposes stable HTTPS privacy and terms URLs on the canonical site', () => {
    expect(LEGAL_SITE_URL).toMatch(/^https:\/\//);
    expect(PRIVACY_POLICY_URL).toBe(`${LEGAL_SITE_URL}/privacidad`);
    expect(TERMS_OF_USE_URL).toBe(`${LEGAL_SITE_URL}/terminos`);
  });

  it('points crisis escalation to a concrete public IASP resource', () => {
    expect(CRISIS_RESOURCE_URL).toBe('https://www.iasp.info/suicidalthoughts/');
  });
});
