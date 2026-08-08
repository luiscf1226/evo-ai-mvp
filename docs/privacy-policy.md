# Política de Privacidad de Evo AI

> [!IMPORTANT]
> **Borrador para revisión legal, no publicar sin esa revisión.** Este documento fue redactado a partir del código y las integraciones reales del producto (ver "Fuentes" al final), pero no sustituye asesoría legal. Antes de publicarlo: (1) reemplaza cada marcador `[ENTRE CORCHETES]` con el dato real, (2) confírmalo con un abogado familiarizado con las leyes de protección de datos de cada mercado donde se publique la app (incluida la decisión de región de datos de PostHog en #85), y (3) publícalo en una URL pública estable antes de enviar la app a las tiendas — Apple y Google **rechazan** envíos sin una Política de Privacidad accesible.

**Última actualización:** [FECHA DE PUBLICACIÓN]
**Responsable del tratamiento:** [NOMBRE DE LA ENTIDAD LEGAL], [PAÍS DE CONSTITUCIÓN]
**Contacto de privacidad:** [EMAIL DE CONTACTO]

## 1. Qué es Evo AI

Evo AI ("la App", "nosotros") es una aplicación de crecimiento personal con un compañero virtual ("EvoPet") que ayuda a las personas usuarias a definir objetivos, generar planes con inteligencia artificial y completar misiones diarias. Esta política aplica a la App disponible para iOS y Android bajo el identificador `com.evoai.app`.

## 2. Datos que recopilamos

| Categoría                         | Ejemplos                                                                                           | Fuente                             |
| --------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Datos de cuenta                   | Nombre, correo electrónico, contraseña (con hash), zona horaria                                    | Registro y perfil                  |
| Contenido generado por el usuario | Objetivos, respuestas de onboarding, mensajes al coach, check-ins matutinos, reflexiones nocturnas | Uso normal de la App               |
| Datos de progreso                 | Misiones completadas, XP, monedas, nivel, rachas, desbloqueos de personalización                   | Uso normal de la App               |
| Datos sociales                    | Nombre de amistades, retos compartidos, tabla de posiciones                                        | Función de amigos/retos            |
| Datos de suscripción              | Plan (Free/Pro/Max), estado de la suscripción, identificador de compra, fechas de renovación       | RevenueCat, App Store, Google Play |
| Datos de uso y diagnóstico        | Eventos de producto (por ejemplo, misión completada, plan generado), errores técnicos              | PostHog (analítica)                |
| Datos técnicos                    | Identificador de dispositivo para notificaciones push, tipo de plataforma                          | Expo Notifications                 |

No recopilamos datos de pago directamente: las compras dentro de la app las procesan Apple App Store o Google Play, y RevenueCat gestiona el estado de la suscripción sin que Evo AI vea el número de tarjeta ni datos financieros completos.

## 3. Cómo usamos la inteligencia artificial

Las funciones de IA de Evo AI (generación de planes, conversación con el coach, check-in matutino y reflexión nocturna) envían el contenido relevante — tu objetivo, tu mensaje o tu reflexión — a **Anthropic** (proveedor externo de modelos de lenguaje) para generar una respuesta. Esto incluye, cuando aplica, el contenido de reflexiones nocturnas y conversaciones con el coach, que consideramos el contenido más sensible de la App.

- Anthropic procesa este contenido como encargado de tratamiento bajo sus propios términos y política de privacidad; no lo usa para entrenar sus modelos según el acuerdo comercial vigente al momento de esta publicación. [CONFIRMAR con el acuerdo/plan de Anthropic contratado antes de publicar.]
- El backend (Convex) solo envía a Anthropic lo necesario para la función solicitada — no reenvía tu perfil completo ni tu historial fuera de la conversación activa.
- Ninguna llamada a la IA se registra en analítica (PostHog) con el contenido real del mensaje; ver sección 5.

## 4. Con quién compartimos datos

No vendemos datos personales. Compartimos datos únicamente con los siguientes proveedores, en la medida necesaria para operar la App:

| Proveedor                                  | Qué recibe                                                   | Para qué                             |
| ------------------------------------------ | ------------------------------------------------------------ | ------------------------------------ |
| **Convex**                                 | Todos los datos de la App                                    | Hospedaje de base de datos y backend |
| **Anthropic**                              | Contenido enviado a las funciones de IA (ver sección 3)      | Generar respuestas de IA             |
| **PostHog**                                | Eventos de producto anonimizados/sanitizados (ver sección 5) | Analítica de producto                |
| **RevenueCat**                             | Identificador de usuario, estado de suscripción              | Gestión de suscripciones             |
| **Apple App Store / Google Play**          | Identificador de compra, datos de facturación de la tienda   | Procesamiento de pagos               |
| **Expo / servicio de notificaciones push** | Token de dispositivo                                         | Notificaciones y recordatorios       |

Podemos divulgar datos si la ley lo exige o para proteger los derechos, la seguridad o la propiedad de Evo AI o de terceros.

## 5. Analítica y datos que NO recopilamos

Usamos PostHog para entender el uso agregado del producto (por ejemplo, cuántas personas completan el onboarding o alcanzan un nivel). Nuestro sanitizador de eventos (`lib/observability/analytics.ts`) está diseñado para que **ningún evento de analítica incluya el contenido real de un mensaje, reflexión o respuesta de IA** — solo metadatos como el tipo de acción, el conteo o la categoría.

Región de almacenamiento de los datos de analítica: [POR DEFINIR — decisión de #85, EE. UU. o UE; fija el régimen de privacidad aplicable y no se puede cambiar después de crear el proyecto].

## 6. Retención y eliminación de datos

Conservamos tus datos mientras tu cuenta esté activa. Puedes eliminar tu cuenta en cualquier momento desde Perfil → Privacidad. Al eliminarla:

- Se eliminan tu perfil, objetivos, misiones, progreso, conversaciones con el coach, reflexiones y relaciones de amistad.
- Se revocan tus sesiones y credenciales de autenticación.
- El catálogo de artículos de personalización (`catalogItems`) es contenido compartido de la App, no datos personales, y no se elimina.
- Los registros que Apple, Google o RevenueCat conservan por sus propias obligaciones de facturación siguen las políticas de esos proveedores, no la nuestra.

La eliminación es permanente y no se puede deshacer.

## 7. Tus derechos

Dependiendo de tu país de residencia, puedes tener derecho a acceder, corregir, eliminar o exportar tus datos personales, y a oponerte u objetar ciertos usos. Para ejercer estos derechos, escribe a [EMAIL DE CONTACTO]. Responderemos dentro del plazo que exija la ley aplicable en tu jurisdicción.

## 8. Menores de edad

Evo AI no está dirigida a menores de [EDAD MÍNIMA — confirmar según cada mercado, típicamente 13 o 16 años]. No recopilamos intencionalmente datos de menores por debajo de esa edad. Si crees que un menor nos proporcionó datos, contáctanos para eliminarlos.

## 9. Seguridad

Aplicamos controles técnicos razonables — autenticación con tokens, control de acceso a nivel de servidor en cada función del backend, y cifrado en tránsito — pero ningún sistema es completamente seguro. [Agregar cualquier certificación o medida adicional relevante antes de publicar.]

## 10. Cambios a esta política

Podemos actualizar esta política cuando cambien nuestras prácticas o integraciones. Publicaremos la fecha de la última actualización al inicio del documento y, para cambios materiales, lo notificaremos dentro de la App.

## 11. Contacto

[NOMBRE DE LA ENTIDAD LEGAL]
[DIRECCIÓN POSTAL, SI APLICA]
[EMAIL DE CONTACTO]

---

### Fuentes (para quien revise este borrador)

Este borrador se basa en la integración real del producto, no en una plantilla genérica:

- `convex/services/aiService.ts`, `convex/anthropic.ts` — flujo de IA vía Anthropic.
- `lib/observability/analytics.ts` — sanitizador de eventos de PostHog.
- `convex/accountDeletion.ts` — flujo real de eliminación de cuenta (ver también la revisión de seguridad de #32).
- `convex/subscriptions.ts`, `convex/services/subscriptionSyncService.ts`, `convex/http.ts` — integración de RevenueCat.
- `app.json` — identificador de la app (`com.evoai.app`) y plataformas soportadas.
- Issue #85 — checklist original que identificó la ausencia de este documento como bloqueador de publicación.
