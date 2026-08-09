/**
 * Minimal high-risk escalation: detect obvious self-harm / urgent-danger language
 * before content is sent to the coach model. This is a safety boundary, not therapy.
 */

/** Public IASP finder for local suicidal-thoughts resources. */
export const CRISIS_RESOURCE_URL = 'https://www.iasp.info/suicidalthoughts/';

const HIGH_RISK_PATTERNS: RegExp[] = [
  /\b(suicid(?:io|arme|arse)?|quitarme la vida|me quiero morir|quiero morir)\b/i,
  /\b(matarme|hacerme daño|autolesion(?:arme|arse)?|cortarme)\b/i,
  /\b(kill myself|end my life|want to die|self[- ]?harm)\b/i,
  /\b(no quiero vivir|acabar con todo)\b/i,
];

/** Fixed Spanish response shown instead of a model reply when high risk is detected. */
export const CRISIS_ESCALATION_MESSAGE = `Siento que esto sea tan pesado. Evo no es terapia ni un servicio de emergencia. Si estás en peligro o pensando en hacerte daño, busca ayuda inmediata: habla con alguien de confianza, contacta servicios locales de emergencia, o consulta recursos de tu país en ${CRISIS_RESOURCE_URL}`;

export function detectHighRiskCrisis(text: string): boolean {
  const normalized = text.trim();
  if (!normalized) return false;
  return HIGH_RISK_PATTERNS.some((pattern) => pattern.test(normalized));
}
