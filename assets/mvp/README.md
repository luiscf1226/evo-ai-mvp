# Evo AI - MVP Image Assets

Esta carpeta contiene el set visual minimo para empezar el prototipo MVP de Evo AI.

## Assets

## 1. `evo-ai-pet-final-reference.png`

Referencia principal del pet/companion.

Uso recomendado:

- Guia visual del personaje.
- Brand reference.
- Presentaciones.
- Referencia para nuevos renders.

## 2. `evo-ai-pet-states-sheet.png`

Sheet con 6 estados del pet:

1. Idle / happy.
2. Greeting / waving.
3. Thinking / processing.
4. Mission complete celebration.
5. Gentle encouragement.
6. Sleepy / night reflection.

Uso recomendado:

- Prototipo de Home.
- Check-in de manana.
- Reflexion nocturna.
- Animaciones fake en Figma o React Native.

## 3. `evo-ai-reward-icons-sheet.png`

Sheet de iconos 3D para gamificacion:

- XP orb.
- Coin/progress token.
- Streak flame.
- Mission badge.
- Level-up star.
- Unlocked accessory.
- Friend challenge trophy.
- Weekly progress ring.

Uso recomendado:

- Pantalla de progreso.
- Home.
- Rewards.
- Paywall.
- Retos.

## 4. `evo-ai-pet-plan-tiers-sheet.png`

Sheet con pet por plan:

- Free.
- Pro.
- Max.

Uso recomendado:

- Paywall.
- Pricing.
- Explicar personalizacion premium.
- Mostrar evolucion visual del pet.

## 5. `evo-ai-home-hero.png`

Hero visual del concepto pet-first.

Uso recomendado:

- Bienvenida.
- Landing de validacion.
- Pantalla de onboarding.
- Presentacion del concepto.

## 6. `evo-ai-non-human-avatar-options.png`

Opciones de avatar no humano / forma Evo.

Uso recomendado:

- Pantalla de perfil.
- Personalizacion.
- Progreso.
- Validar si el usuario prefiere avatar no humano.

## 7. Orbit mood cutouts

The six transparent PNGs below are split from `evo-ai-pet-states-sheet.png` and
keep the same framing, materials, chest ring and lighting as the source sheet:

- `pet-idle.png`
- `pet-greeting.png`
- `pet-thinking.png`
- `pet-celebration.png`
- `pet-encouragement.png`
- `pet-sleepy.png`

Use them for Home, Welcome, plan generation, mission completion, gentle nudges
and night reflection respectively.

## 8. Brand logo exports

The following transparent exports are derived from `evo-ai-logo-concept-03.png`:

- `../evo-ai-logo-horizontal.png` — 800×200 Welcome/header wordmark.
- `../evo-ai-logo-mark.png` — 512×512 full-color mark.
- `../evo-ai-logo-mark-dark.png` — dark monochrome mark.
- `../evo-ai-logo-mark-white.png` — white monochrome mark.

## Recomendacion para MVP

Para el primer prototipo no hace falta tener animaciones reales. Se puede simular con:

- Cambio de imagen segun estado.
- Pequeno bounce.
- Floating idle animation.
- Glow en el chest ring.
- Confetti o sparkle usando Lottie.
- Progress ring animado con UI nativa.

## Siguiente paso recomendado

Si una direccion visual queda aprobada, separar el sheet del pet en PNGs individuales:

- `pet-idle.png`
- `pet-greeting.png`
- `pet-thinking.png`
- `pet-celebration.png`
- `pet-encouragement.png`
- `pet-sleepy.png`

Luego se pueden usar directamente en React Native o Figma.
