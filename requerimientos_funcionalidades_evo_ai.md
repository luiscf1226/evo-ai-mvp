# Evo AI - Requerimientos y funcionalidades del MVP

## 1. Descripcion general

Evo AI es una app movil de crecimiento personal con inteligencia artificial, gamificacion y companion.

La app ayuda al usuario a convertir sus metas personales en misiones diarias coordinadas por un pet/companion de IA.

El producto no debe sentirse como una lista de tareas. La experiencia principal debe sentirse como hablar con un companion que ayuda al usuario a organizar su dia, completar misiones, ganar XP, ganar coins, mantener rachas y desbloquear mejoras visuales.

## 2. Principios del producto

### 2.1 Pet-first

El pet es la interfaz principal.

Debe:

- Saludar al usuario.
- Mostrar o sugerir las misiones del dia.
- Ayudar a mover, cambiar, eliminar o simplificar misiones.
- Celebrar progreso.
- Acompanar el check-in de manana.
- Acompanar la reflexion nocturna.
- Reaccionar a XP, rachas, retos y desbloqueos.

### 2.2 Misiones, no listas

Las tareas deben llamarse y sentirse como misiones.

Reglas:

- No mostrar listas largas en Home.
- Mostrar maximo 2 o 3 misiones principales en Home.
- Las misiones completadas desaparecen del Home.
- Las misiones pendientes pueden vivir en el sistema, pero no deben dominar la pantalla principal.
- El usuario debe poder gestionar misiones hablando con el pet.

### 2.3 Avatar no humano

El avatar no debe ser humano.

Debe ser una forma Evo:

- No humana.
- Simbolica.
- Personalizable.
- Expresiva.
- Evolutiva.
- Distinta del pet.

Diferencia:

- Pet: companion que acompana, habla y coordina.
- Avatar: representacion visual del progreso del usuario.

### 2.4 XP y coins separados

XP y coins tienen funciones diferentes.

XP:

- Mide progreso.
- Sube niveles.
- Desbloquea etapas.
- Alimenta barras de progreso.

Coins:

- Son moneda interna.
- Se ganan completando misiones, retos y metas.
- Se usan para comprar o equipar personalizaciones.
- Deben tener limites por plan para controlar la economia.

## 3. Areas de mejora del MVP

El MVP debe usar maximo 4 areas para evitar confusion.

### 3.1 Salud y bienestar

Incluye:

- Ejercicio.
- Alimentacion.
- Sueno.
- Energia.
- Meditacion.
- Cuidado personal.

### 3.2 Carrera y estudios

Incluye:

- Trabajo.
- Estudios.
- Aprendizaje.
- Productividad.
- Empleo.
- Desarrollo profesional.

### 3.3 Relaciones y vida social

Incluye:

- Amistades.
- Pareja.
- Familia.
- Comunicacion.
- Confianza social.
- Conocer personas.

### 3.4 Crecimiento personal

Incluye:

- Habitos.
- Disciplina.
- Confianza.
- Espiritualidad.
- Emprendimiento.
- Creacion de contenido.
- Mentalidad.

## 4. Modulos del MVP

## M-01 Autenticacion

Permite crear cuenta, iniciar sesion y mantener sesion activa.

Incluye:

- Email y contrasena.
- Google.
- Apple.
- Recuperar contrasena.
- Cerrar sesion.

## M-02 Onboarding

Permite configurar la experiencia inicial.

Incluye:

- Bienvenida.
- Seleccion de areas.
- Explicacion del objetivo.
- Seleccion inicial de pet.
- Seleccion inicial de avatar no humano.
- Generacion del primer plan con IA.
- Aceptar o ajustar el plan.

## M-03 Home pet-first

Pantalla principal.

Incluye:

- Pet central.
- XP ring.
- Nivel.
- Racha.
- Coins disponibles.
- Progreso del objetivo principal.
- 2 o 3 misiones del dia.
- Proxima recompensa.
- Boton para hablar con el pet.
- Boton para iniciar o completar mision.

## M-04 Mission Engine

Sistema interno de misiones.

Incluye:

- Crear misiones desde IA.
- Crear misiones manuales.
- Completar misiones.
- Posponer misiones.
- Mover misiones.
- Eliminar misiones.
- Cambiar dificultad.
- Cambiar XP/coins sugeridos.
- Reordenar misiones del dia.

## M-05 Coach IA / Pet Chat

Chat contextual con el pet.

Incluye:

- Check-in de manana.
- Reflexion nocturna.
- Chat libre limitado por plan.
- Ajuste de misiones.
- Resumen del dia.
- Recomendaciones.
- Motivacion personalizada.

## M-06 Progreso y gamificacion

Incluye:

- XP.
- Coins.
- Niveles.
- Rachas.
- Barras de progreso.
- Insignias.
- Retos.
- Recompensas.
- Animaciones de celebracion.

## M-07 Avatar no humano

Incluye:

- Avatar base no humano.
- Estilos visuales.
- Accesorios.
- Skins.
- Auras.
- Fondos.
- Insignias equipables.
- Evoluciones por nivel.
- Desbloqueos por plan.

## M-08 Pet

Incluye:

- Pet base.
- Nombre del pet.
- Reacciones.
- Estados de animo.
- Evolucion.
- Accesorios.
- Animaciones.
- Personalizacion por plan.

## M-09 Amigos y social

Incluye:

- Buscar amigos.
- Invitar amigos.
- Solicitudes.
- Ver XP semanal.
- Ver rachas.
- Retos con amigos.
- Leaderboard simple.

Para MVP, puede iniciar limitado.

## M-10 Perfil y configuracion

Incluye:

- Datos del usuario.
- Objetivos activos.
- Areas seleccionadas.
- Avatar equipado.
- Pet equipado.
- Plan actual.
- Notificaciones.
- Privacidad.
- Cuenta.

## M-11 Suscripciones

Incluye:

- Free.
- Pro.
- Max.
- Paywall.
- Limites por plan.
- Restaurar compra.
- Cambiar plan.
- Cancelar plan.

## M-12 Notificaciones

Incluye:

- Check-in de manana.
- Misiones pendientes.
- Reflexion nocturna.
- Racha en riesgo.
- Recompensa desbloqueada.
- Resumen semanal.
- Reto activo.

## 5. Requerimientos funcionales

## RF-01 Crear cuenta

El usuario debe poder crear una cuenta con email, Google o Apple.

## RF-02 Iniciar sesion

El usuario debe poder iniciar sesion y mantener su sesion activa.

## RF-03 Completar perfil basico

El usuario debe poder configurar:

- Nombre.
- Idioma.
- Zona horaria.
- Pais.
- Horario preferido.
- Nivel de intensidad.

## RF-04 Ver bienvenida

El usuario debe ver una introduccion simple que explique:

- Que Evo AI convierte metas en misiones.
- Que el pet acompana el progreso.
- Que se gana XP y coins.
- Que se desbloquean mejoras.

## RF-05 Seleccionar areas de mejora

El usuario debe poder seleccionar una o varias de las 4 areas principales.

## RF-06 Explicar objetivo

El usuario debe poder explicar que quiere lograr por texto o voz.

La app debe guiar con preguntas simples:

- Que quieres lograr?
- Por que es importante?
- Que te esta frenando?
- Cuanto tiempo tienes?
- Que tan intenso quieres que sea el plan?

## RF-07 Convertir voz a texto

La app debe poder convertir audio del usuario en texto para enviarlo al flujo de IA.

## RF-08 Generar plan con IA

La IA debe generar:

- Objetivo general.
- Meta mensual.
- Meta semanal.
- Misiones diarias.
- Tiempo estimado.
- Dificultad.
- XP sugerido.
- Coins sugeridas.

## RF-09 Revisar plan

El usuario debe poder:

- Aceptar plan.
- Ajustar con IA.
- Regenerar segun limites.
- Editar manualmente.

## RF-10 Activar plan

Al aceptar el plan, la app debe crear las misiones y llevar al usuario al Home.

## RF-11 Ver Home con pet

El usuario debe ver:

- Pet central.
- Misiones alrededor o cerca del pet.
- XP.
- Nivel.
- Racha.
- Coins.
- Progreso.
- Proxima recompensa.

## RF-12 Hablar con el pet desde Home

El usuario debe poder abrir el chat tocando el pet o el boton de hablar.

## RF-13 Completar mision desde Home

El usuario debe poder completar una mision desde Home.

Al completar:

- La mision desaparece de Home.
- Se gana XP.
- Se ganan coins si aplica.
- Se actualiza progreso.
- El pet reacciona.
- Se actualiza racha.
- Se revisan desbloqueos.

## RF-14 Mover mision

El usuario debe poder mover una mision a otro momento o a manana.

Puede hacerlo:

- Tocando accion rapida.
- Hablando con el pet.

## RF-15 Eliminar mision

El usuario debe poder eliminar una mision si ya no tiene sentido.

La app puede preguntar si desea reemplazarla.

## RF-16 Crear mision manual

El usuario debe poder crear una mision manual desde el plan o desde el chat.

## RF-17 Check-in de manana

La app debe permitir un check-in de manana con el pet.

El pet debe preguntar:

- Como te sientes?
- Cuanto tiempo tienes?
- Que quieres priorizar?
- Hay algo que complique tu dia?

## RF-18 Ajustar misiones en la manana

La IA debe poder sugerir:

- Reducir misiones.
- Cambiar orden.
- Cambiar dificultad.
- Mover misiones.
- Agregar mision pequena.

El usuario debe confirmar los cambios.

## RF-19 Reflexion nocturna

La app debe permitir que el usuario cuente como le fue.

El pet debe preguntar:

- Que lograste?
- Que no pudiste hacer?
- Que fue dificil?
- Que aprendiste?
- Que movemos para manana?

## RF-20 Detectar progreso desde reflexion

La IA debe sugerir tareas completadas a partir de lo que el usuario dijo.

El usuario debe confirmar antes de guardar.

## RF-21 Otorgar XP

El sistema debe otorgar XP por:

- Completar mision.
- Check-in.
- Reflexion.
- Completar meta semanal.
- Completar reto.
- Mantener racha.
- Completar objetivo.

## RF-22 Otorgar coins

El sistema debe otorgar coins por:

- Completar misiones.
- Completar todas las misiones del dia.
- Reflexion nocturna.
- Retos.
- Metas semanales.
- Subir de nivel si aplica.

## RF-23 Calcular nivel

El sistema debe calcular el nivel con base en XP total.

## RF-24 Calcular racha

El sistema debe mantener la racha si el usuario completa al menos una actividad valida en el dia.

Actividades validas:

- Mision.
- Check-in.
- Reflexion.
- Reto.

## RF-25 Mostrar progreso de objetivo

Cada objetivo debe mostrar porcentaje de progreso.

El progreso debe considerar:

- Peso de misiones.
- Metas semanales.
- Metas mensuales.
- Consistencia.

## RF-26 Mostrar pantalla de progreso

La pantalla de progreso debe mostrar:

- Nivel.
- XP.
- XP restante para subir.
- Coins.
- Racha.
- Objetivos.
- Insignias.
- Recompensas.
- Avatar no humano.
- Pet.

## RF-27 Crear avatar no humano

El usuario debe poder elegir una forma Evo base.

No debe ser humano.

## RF-28 Personalizar avatar no humano

El usuario debe poder cambiar:

- Skin.
- Color.
- Accesorios.
- Aura.
- Fondo.
- Insignias.
- Efectos.
- Animaciones segun plan.

## RF-29 Desbloquear items del avatar

El sistema debe desbloquear items por:

- Nivel.
- XP.
- Coins.
- Rachas.
- Retos.
- Metas.
- Plan Pro.
- Plan Max.

## RF-30 Ver items bloqueados

El usuario debe poder ver items bloqueados y saber como desbloquearlos.

## RF-31 Equipar items

El usuario debe poder equipar items desbloqueados.

## RF-32 Respetar limites de items por plan

El sistema debe validar si el usuario puede equipar items Free, Pro o Max.

## RF-33 Crear pet

El usuario debe tener un pet/companion inicial.

## RF-34 Nombrar pet

El usuario debe poder poner nombre al pet.

## RF-35 Personalizar pet

El usuario debe poder cambiar:

- Accesorios.
- Color o skin.
- Expresiones.
- Efectos.
- Animaciones.

## RF-36 Evolucionar pet

El pet debe evolucionar visualmente con:

- Nivel.
- Rachas.
- Retos.
- Objetivos completados.
- Plan Pro o Max.

## RF-37 Reacciones del pet

El pet debe reaccionar a:

- Completar mision.
- Fallar o mover mision.
- Subir de nivel.
- Ganar recompensa.
- Mantener racha.
- Perder racha.

## RF-38 Crear retos personales

La app debe crear retos personales basados en objetivos.

## RF-39 Crear retos con amigos

En planes permitidos, el usuario debe poder crear o aceptar retos con amigos.

## RF-40 Ver amigos

El usuario debe poder ver amigos, XP semanal y rachas.

## RF-41 Invitar amigos

El usuario debe poder invitar amigos mediante enlace o busqueda.

## RF-42 Leaderboard simple

La app debe mostrar una tabla simple por:

- XP semanal.
- Misiones completadas.
- Rachas.

## RF-43 Ver perfil

El usuario debe poder ver:

- Nombre.
- Avatar.
- Pet.
- Nivel.
- XP.
- Racha.
- Areas.
- Objetivos.
- Plan.

## RF-44 Editar objetivos desde perfil

El usuario debe poder cambiar sus objetivos desde Perfil o Plan Settings.

## RF-45 Configurar notificaciones

El usuario debe poder elegir:

- Horario de manana.
- Horario de noche.
- Recordatorios de misiones.
- Alertas de racha.

## RF-46 Recibir notificaciones

La app debe enviar notificaciones para:

- Check-in.
- Reflexion.
- Misiones.
- Racha.
- Retos.
- Recompensas.

## RF-47 Ver plan de suscripcion

El usuario debe poder ver su plan actual.

## RF-48 Ver paywall

Cuando el usuario llegue a un limite, la app debe mostrar un paywall claro.

## RF-49 Comprar Pro o Max

El usuario debe poder comprar Pro o Max.

## RF-50 Restaurar compra

El usuario debe poder restaurar compras.

## RF-51 Cancelar o cambiar plan

La app debe permitir gestionar la suscripcion segun reglas de App Store y Google Play.

## RF-52 Controlar uso de IA

El sistema debe registrar:

- Mensajes.
- Check-ins.
- Reflexiones.
- Generaciones de plan.
- Regeneraciones.
- Resumenes.

## RF-53 Limitar IA por plan

La app debe aplicar limites de IA por Free, Pro y Max.

## RF-54 Mostrar mensaje de limite

Cuando se alcanza un limite, la app debe explicar:

- Que limite se alcanzo.
- Cuando se reinicia.
- Que plan desbloquea mas uso.

## RF-55 Resumen semanal

La IA debe generar resumen semanal segun plan.

## RF-56 Privacidad

El usuario debe poder configurar visibilidad:

- Privado.
- Solo amigos.
- Visible en leaderboard.

## RF-57 Eliminar cuenta

El usuario debe poder eliminar su cuenta y datos.

## RF-58 Descargar datos

El usuario debe poder solicitar descarga de datos en fase posterior.

## 6. Reglas de XP y coins

### 6.1 Recompensas base

| Accion | XP | Coins |
|---|---:|---:|
| Mision pequena | 10 | 2 |
| Mision media | 25 | 5 |
| Mision dificil | 50 | 10 |
| Check-in de manana | 5 | 0 |
| Reflexion nocturna | 10 | 2 |
| Completar todas las misiones del dia | 20 | 5 |
| Completar meta semanal | 100 | 25 |
| Completar reto | 150 | 40 |
| Completar objetivo mensual | 300 | 75 |

### 6.2 Reglas

- XP mide progreso.
- Coins compran o activan personalizacion.
- No se debe desbloquear algo grande por cada mision.
- Las recompensas grandes deben venir por niveles, metas, retos o rachas.
- Free puede ganar coins, pero con limite semanal.
- Pro y Max tienen limites mas altos.

## 7. Planes y limites

## 7.1 Free

Objetivo:

Que el usuario sienta la magia sin que el costo de IA sea alto.

Incluye:

- Pet Home.
- 2 objetivos activos.
- Varias areas seleccionables.
- Misiones diarias.
- XP.
- Coins limitadas.
- Nivel.
- Racha.
- Avatar no humano basico.
- Pet basico.
- 1 generacion de plan por objetivo.
- 1 regeneracion por objetivo.
- Chat IA limitado.
- 1 reto personal por semana.
- Notificaciones basicas.
- Historial limitado.

Limites sugeridos:

- 2 objetivos activos.
- 5 conversaciones cortas con IA por semana.
- 1 regeneracion por objetivo.
- 150 coins por semana.
- 20-30 items Free.
- Sin retos con amigos o solo prueba limitada.
- Sin analisis avanzado.
- Sin animaciones premium.

## 7.2 Pro

Precio sugerido:

- USD 7.99 mensual.
- USD 59.99 anual.

Objetivo:

Experiencia completa para usuarios que quieren usar Evo AI todos los dias.

Incluye:

- 8 objetivos activos.
- Mas generaciones y regeneraciones.
- Check-in y reflexion diaria con IA.
- Chat con pet mas amplio.
- Ajustes de misiones con IA.
- Retos personales.
- Retos con amigos.
- Leaderboard simple.
- Mas XP bonuses.
- Mayor limite de coins.
- Catalogo avanzado de avatar.
- Catalogo avanzado de pet.
- Resumen semanal detallado.
- Historial extendido.
- Notificaciones inteligentes.

Limites sugeridos:

- 8 objetivos activos.
- 30 conversaciones completas con IA al mes.
- 10 regeneraciones al mes.
- 500 coins por semana.
- 100+ items de personalizacion.
- Retos con amigos.
- Algunas animaciones premium.

## 7.3 Max

Precio sugerido:

- USD 14.99 mensual.
- USD 119.99 anual.

Objetivo:

Experiencia premium para usuarios que quieren mas IA, mas analisis y mas personalizacion.

Incluye:

- Hasta 20 objetivos activos.
- Mayor uso de IA.
- Mayor memoria del coach.
- Regeneraciones amplias con uso razonable.
- Analisis semanal y mensual avanzado.
- Retos premium.
- Grupos privados.
- Leaderboards avanzados.
- Avatar premium.
- Pet premium.
- Evoluciones exclusivas.
- Animaciones premium.
- Efectos visuales.
- Fondos animados.
- Skins exclusivos.
- Acceso anticipado a funciones nuevas.

Limites sugeridos:

- 20 objetivos activos.
- 100 conversaciones completas con IA al mes.
- Regeneraciones amplias bajo uso razonable.
- 1200 coins por semana.
- Catalogo premium.
- Items Max-only.
- Retos avanzados.

## 7.4 Reglas al bajar de plan

Si el usuario baja de plan:

- Conserva XP.
- Conserva nivel.
- Conserva racha.
- Conserva items desbloqueados.
- Los items premium quedan guardados pero no equipables si el plan ya no los permite.
- Se debe explicar claramente como recuperar acceso.

## 8. Funcionalidades por pantalla

## 8.1 Home

Debe permitir:

- Ver pet.
- Hablar con pet.
- Ver misiones principales.
- Completar mision.
- Mover mision.
- Ver XP.
- Ver coins.
- Ver racha.
- Ver progreso.
- Ver recompensa siguiente.

## 8.2 Progreso

Debe permitir:

- Ver nivel.
- Ver XP.
- Ver coins.
- Ver racha.
- Ver progreso de objetivos.
- Ver recompensas.
- Ver avatar.
- Personalizar avatar.
- Personalizar pet.

## 8.3 Amigos

Debe permitir:

- Ver amigos.
- Invitar amigos.
- Ver retos.
- Ver XP semanal.
- Ver leaderboard.

## 8.4 Perfil

Debe permitir:

- Ver datos.
- Editar objetivos.
- Cambiar areas.
- Configurar notificaciones.
- Ver suscripcion.
- Cambiar privacidad.
- Gestionar cuenta.

## 9. Funciones que usan IA

Usan IA:

- Entender objetivos.
- Generar plan.
- Regenerar plan.
- Crear misiones.
- Ajustar misiones.
- Check-in de manana.
- Reflexion nocturna.
- Detectar progreso desde texto.
- Crear retos.
- Generar resumen semanal.
- Conversacion contextual con el pet.

No usan IA:

- Autenticacion.
- Pagos.
- Calculo de XP.
- Calculo de coins.
- Rachas.
- Permisos por plan.
- Ranking.
- Notificaciones programadas.
- Equipar items.
- Validaciones criticas.

## 10. MVP recomendado

Para primera version construible, priorizar:

1. Autenticacion.
2. Onboarding.
3. Generacion de plan con IA.
4. Home pet-first.
5. Mission Engine.
6. Completar, mover y eliminar misiones.
7. XP, coins, nivel y racha.
8. Avatar no humano basico.
9. Pet basico.
10. Coach IA con check-in y reflexion.
11. Progreso y desbloqueos basicos.
12. Free, Pro y Max.
13. Notificaciones basicas.

Fase 2:

- Retos con amigos avanzados.
- Grupos.
- Leaderboard avanzado.
- Mas catalogo de personalizacion.
- Analisis mensual avanzado.
- Integraciones con calendario.
- Integraciones con salud.

## 11. Criterios de exito

El MVP funciona si:

- El usuario completa onboarding.
- El usuario acepta un plan generado.
- El usuario entiende que el pet coordina misiones.
- El usuario completa al menos una mision.
- El usuario entiende XP y coins.
- El usuario quiere volver para mantener racha.
- El usuario quiere desbloquear items.
- El usuario entiende el valor de Pro o Max.

## 12. Nota de producto

La ventaja de Evo AI no es que genera tareas.

La ventaja es que el usuario siente:

**Tengo un companion que me conoce, me organiza, me acompana y me ayuda a evolucionar todos los dias.**
