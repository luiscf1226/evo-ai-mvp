# Política de Privacidad de Evo AI

**Última actualización:** 9 de agosto de 2026  
**Contacto de privacidad:** luiscf1226@gmail.com  
**URL pública:** https://evo.lcfapps.com/privacidad

> La página canónica para App Store Connect y enlaces in-app es la landing en `/privacidad`. Este archivo es el espejo en el repositorio.

## 1. Qué es Evo AI

Evo AI ("la App", "nosotros") es una aplicación de crecimiento personal con un compañero virtual ("Orbit") que ayuda a las personas usuarias a definir objetivos, generar planes con inteligencia artificial y completar misiones diarias. Esta política aplica a la App disponible para iOS y Android bajo el identificador `com.lcfapps.evoai` y a la lista de espera en evo-ai.app. Evo AI no es un servicio médico, terapéutico ni de emergencia.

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
| Lista de espera (web)             | Correo, consentimiento, idioma, fuente                                                             | Landing                            |

No recopilamos datos de pago directamente: las compras dentro de la app las procesan Apple App Store o Google Play, y RevenueCat gestiona el estado de la suscripción sin que Evo AI vea el número de tarjeta ni datos financieros completos.

## 3. Cómo usamos la inteligencia artificial

Las funciones de IA de Evo AI (generación de planes, conversación con el coach, check-in matutino y reflexión nocturna) envían el contenido relevante — tu objetivo, tu mensaje o tu reflexión — a **Anthropic** para generar una respuesta.

- Anthropic procesa este contenido como encargado de tratamiento bajo sus propios términos y política de privacidad.
- El backend (Convex) solo envía a Anthropic lo necesario para la función solicitada.
- Ninguna llamada a la IA se registra en analítica (PostHog) con el contenido real del mensaje.

## 4. Con quién compartimos datos

No vendemos datos personales. Compartimos datos únicamente con proveedores necesarios para operar la App: Convex, Anthropic, PostHog, RevenueCat, Apple App Store / Google Play, y el servicio de notificaciones push de Expo.

## 5. Analítica y datos que NO recopilamos

Usamos PostHog para entender el uso agregado del producto. El sanitizador de eventos (`lib/observability/analytics.ts`) evita que los eventos incluyan el contenido real de mensajes, reflexiones o respuestas de IA.

## 6. Retención y eliminación de datos

Conservamos tus datos mientras tu cuenta esté activa. Puedes eliminar tu cuenta en cualquier momento desde Perfil → Privacidad y datos. Al eliminarla:

- Se eliminan tu perfil, objetivos, misiones, progreso, conversaciones, reflexiones y relaciones de amistad.
- Se revocan tus sesiones y credenciales de autenticación.
- Se anonimiza el registro de cuenta (nombre/correo identificables se sustituyen por un marcador no recuperable).
- El catálogo de artículos de personalización (`catalogItems`) es contenido compartido de la App y no se elimina.
- Los registros que Apple, Google o RevenueCat conservan por obligaciones de facturación siguen las políticas de esos proveedores.
- Eliminar la cuenta **no** cancela automáticamente una suscripción de App Store o Google Play.

La eliminación es permanente y no se puede deshacer.

## 7. Tus derechos

Dependiendo de tu país de residencia, puedes tener derecho a acceder, corregir, eliminar o exportar tus datos personales. Para ejercer estos derechos, escribe a luiscf1226@gmail.com.

## 8. Menores de edad

Evo AI no está dirigida a menores de 13 años. No recopilamos intencionalmente datos de menores por debajo de esa edad. Si crees que un menor nos proporcionó datos, contáctanos para eliminarlos.

## 9. Seguridad

Aplicamos controles técnicos razonables — autenticación con tokens, control de acceso a nivel de servidor en cada función del backend, y cifrado en tránsito — pero ningún sistema es completamente seguro.

## 10. Cambios a esta política

Podemos actualizar esta política cuando cambien nuestras prácticas o integraciones. Publicaremos la fecha de la última actualización al inicio del documento y, para cambios materiales, lo notificaremos dentro de la App cuando sea posible.

## 11. Contacto

luiscf1226@gmail.com
