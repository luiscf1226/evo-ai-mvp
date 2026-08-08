# Evo AI — plan de landing de lanzamiento

## Objetivo

Crear una landing en español para presentar Evo AI a jóvenes y adultos jóvenes, explicar su propuesta en menos de diez segundos y convertir visitas en registros para el lanzamiento.

Mientras no existan builds públicos, el CTA principal será **“Quiero probar Evo AI”** y guardará el correo en una lista de espera de Convex. La interfaz quedará preparada para activar TestFlight, App Store y Google Play mediante configuración cuando esos enlaces estén disponibles.

## Dirección creativa

**Concepto:** _Tu evolución ya está en movimiento._

Orbit será el centro de una composición 3D luminosa: misiones, XP y recompensas flotan a su alrededor y reaccionan al desplazamiento. La estética debe sentirse optimista, tecnológica y premium, pero nunca infantil ni como un dashboard de productividad.

- Paleta existente: mint, cielo, lavanda, coral, navy y superficies blancas.
- Tipografía: display expresiva y redondeada; cuerpo editorial y legible.
- Movimiento: entrada orquestada, profundidad, parallax ligero, órbitas y microinteracciones.
- Rendimiento: imágenes optimizadas, animación por transform/opacity y respeto a `prefers-reduced-motion`.
- Diferenciador memorable: Orbit “vive” dentro de un escenario de progreso que se transforma al recorrer la página.

## Arquitectura

- Mantener la app Expo existente en la raíz.
- Añadir `apps/landing` como aplicación Next.js dentro del mismo repositorio.
- Usar componentes de servidor por defecto; aislar la animación y el formulario en componentes cliente pequeños.
- Guardar registros mediante una acción de servidor que valida y normaliza el correo antes de llamar a Convex.
- Añadir una tabla `waitlistSignups` con correo normalizado único, fecha, fuente y estado de consentimiento.
- Preparar variables para URL pública, TestFlight, App Store y Google Play.
- Desplegar `apps/landing` como proyecto independiente de Vercel con el directorio raíz configurado a esa carpeta.

## Narrativa de la página

1. **Hero:** promesa clara, Orbit, señales de progreso y CTA de lista de espera.
2. **Cómo funciona:** una meta se convierte en tres misiones pequeñas y accionables.
3. **Experiencia viva:** Orbit acompaña, celebra y ayuda a ajustar el camino.
4. **Progreso visible:** XP, rachas, monedas y recompensas sin convertir la experiencia en una lista de tareas.
5. **Vista de producto:** composición con pantallas reales y estados de Orbit.
6. **Cierre:** invitación a ser de las primeras personas en probar Evo AI.
7. **Footer:** privacidad, contacto y estado “Próximamente en iOS y Android”.

## Analítica propuesta

- `landing_viewed`
- `waitlist_cta_clicked`
- `waitlist_submitted`
- `waitlist_submission_failed`
- `store_cta_clicked` cuando existan enlaces

No se enviará el correo ni contenido personal a analítica.

## Seguridad y privacidad

- Validación estricta y normalización del correo en cliente, servidor y Convex.
- Campo honeypot y límite de tamaño del payload.
- Registro idempotente por correo normalizado.
- Errores públicos genéricos, sin detalles internos.
- Consentimiento explícito y enlace a la política de privacidad.
- Encabezados CSP, anti-framing, MIME sniffing y política de referrer.
- Scripts protegidos con nonce por solicitud; `unsafe-inline` queda limitado a estilos porque Motion aplica transformaciones mediante atributos `style`.
- Sin secretos en variables `NEXT_PUBLIC_*`.

## Criterios de aceptación

- La propuesta se entiende en el primer viewport y el CTA aparece sin hacer scroll.
- El formulario confirma registros nuevos y existentes sin filtrar si un correo ya estaba almacenado.
- La página funciona desde 320 px hasta pantallas desktop grandes.
- Navegación por teclado, foco visible, contraste AA y movimiento reducido.
- Metadatos, Open Graph, robots, sitemap y datos estructurados configurados.
- `next build`, TypeScript, lint, formato y pruebas relevantes pasan.
- No se modifica el comportamiento de la app Expo.
- El mismo issue y PR contienen diseño, implementación, QA y documentación de despliegue.

## Fuera de alcance

- Testimonios inventados o métricas sin evidencia.
- Descargas antes de disponer de enlaces oficiales.
- Escena WebGL pesada o modelo 3D nuevo para la primera versión.
- Panel de administración de la lista de espera.
- Automatización de campañas de correo; Convex será la fuente inicial de registros.
