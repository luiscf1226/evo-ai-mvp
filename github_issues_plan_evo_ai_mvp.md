# Evo AI - Plan de GitHub Issues para MVP

## 1. Objetivo del documento

Este documento convierte la especificacion funcional y tecnica de Evo AI en un backlog ordenado para GitHub Issues.

Stack obligatorio para el MVP:

- Mobile app: React Native + Expo + TypeScript.
- Backend/database: Convex.
- Navegacion: Expo Router.
- Animaciones: React Native Reanimated.
- Notificaciones: Expo Notifications.
- Suscripciones: RevenueCat en fase MVP avanzada.
- IA: llamadas desde backend Convex, nunca directo desde el frontend.

Principio principal:

**Evo AI no debe sentirse como una lista de tareas. La pantalla principal debe ser pet-first: el pet coordina misiones, progreso, XP, coins y conversaciones.**

## 2. Orden recomendado de construccion

Este orden esta pensado como Project Manager para reducir bloqueos entre agentes.

1. Base tecnica del proyecto.
2. Convex schema y datos base.
3. Autenticacion completa.
4. Perfil y preferencias.
5. Entitlements Free/Pro/Max y limites de uso.
6. Onboarding sin IA.
7. AI service abstraction.
8. Generacion de plan con IA.
9. Mission Engine.
10. Gamification Engine.
11. Home pet-first.
12. Coach chat.
13. Check-in de manana.
14. Reflexion nocturna.
15. Avatar/pet customization.
16. Progreso.
17. Suscripciones/paywall.
18. Social/friends.
19. Notificaciones.
20. Analytics, privacidad, QA y polish.

## 3. Labels sugeridos

Crear estos labels en GitHub:

- `setup`
- `frontend`
- `backend`
- `convex`
- `auth`
- `ai`
- `missions`
- `gamification`
- `pet`
- `avatar`
- `subscriptions`
- `social`
- `notifications`
- `analytics`
- `privacy`
- `qa`
- `mvp`
- `blocked`
- `nice-to-have`

## 4. Milestones sugeridos

## Milestone 0 - Foundation

Objetivo: tener app, backend, estructura, tema, assets y data model base.

Issues:

- Issue 01.
- Issue 02.
- Issue 03.
- Issue 04.

## Milestone 1 - Auth + Profile + Limits

Objetivo: usuarios reales, perfil, entitlements y limites por plan.

Issues:

- Issue 05.
- Issue 06.
- Issue 07.
- Issue 08.

## Milestone 2 - Onboarding + AI Plan

Objetivo: capturar metas, llamar IA desde backend y crear primer plan.

Issues:

- Issue 09.
- Issue 10.
- Issue 11.
- Issue 12.
- Issue 13.

## Milestone 3 - Missions + Gamification

Objetivo: completar/mover misiones, ganar XP/coins, rachas y progreso.

Issues:

- Issue 14.
- Issue 15.
- Issue 16.
- Issue 17.
- Issue 18.

## Milestone 4 - Pet-first Experience

Objetivo: Home con pet central, chat, check-in y reflexion.

Issues:

- Issue 19.
- Issue 20.
- Issue 21.
- Issue 22.
- Issue 23.

## Milestone 5 - Customization + Progress + Paywall

Objetivo: personalizacion, desbloqueos, pantalla de progreso y monetizacion.

Issues:

- Issue 24.
- Issue 25.
- Issue 26.
- Issue 27.

## Milestone 6 - Social + Notifications + Release

Objetivo: social basico, notificaciones, analytics, privacidad y QA.

Issues:

- Issue 28.
- Issue 29.
- Issue 30.
- Issue 31.
- Issue 32.
- Issue 33.

---

# Issues

## Issue 01 - Inicializar proyecto Expo + TypeScript

Labels: `setup`, `frontend`, `mvp`

Dependencias:

- Ninguna.

Objetivo:

Crear la base de la app mobile con React Native, Expo y TypeScript.

Alcance:

- Crear app Expo con TypeScript.
- Configurar Expo Router.
- Configurar estructura de carpetas.
- Agregar linting/formato basico.
- Agregar soporte para variables de entorno.
- Agregar README inicial con comandos del proyecto.

Estructura sugerida:

```text
app/
  _layout.tsx
  index.tsx
  (auth)/
  (onboarding)/
  (tabs)/
components/
  ui/
  pet/
  missions/
  gamification/
  avatar/
convex/
lib/
  theme/
  constants/
  utils/
assets/
```

Tareas:

- [ ] Inicializar proyecto Expo.
- [ ] Instalar y configurar Expo Router.
- [ ] Crear pantalla temporal `index`.
- [ ] Crear estructura base de carpetas.
- [ ] Crear archivo de constantes de rutas.
- [ ] Agregar instrucciones de setup en README.

Criterios de aceptacion:

- La app corre localmente con `npm run start` o comando equivalente.
- TypeScript compila sin errores.
- Existe estructura base para auth, onboarding y tabs.
- La pantalla inicial renderiza correctamente.

Fuera de alcance:

- UI final.
- Conexion con Convex.
- Auth real.

---

## Issue 02 - Configurar tema visual, tokens y assets MVP

Labels: `frontend`, `setup`, `pet`, `mvp`

Dependencias:

- Issue 01.

Objetivo:

Crear la base visual de Evo AI para que todas las pantallas se vean consistentes.

Assets disponibles:

- `assets/mvp/evo-ai-pet-final-reference.png`
- `assets/mvp/evo-ai-pet-states-sheet.png`
- `assets/mvp/evo-ai-reward-icons-sheet.png`
- `assets/mvp/evo-ai-pet-plan-tiers-sheet.png`
- `assets/mvp/evo-ai-home-hero.png`
- `assets/mvp/evo-ai-non-human-avatar-options.png`

Alcance:

- Definir colores.
- Definir tipografia.
- Definir spacing.
- Definir radios.
- Definir sombras.
- Crear componentes UI base.

Tokens sugeridos:

- Mint: `#4FD6B5`
- Sky: `#4DA3FF`
- Lavender: `#9B6CFF`
- Coral: `#FF6F87`
- Navy: `#0E1B33`
- Background: `#F7FAFF`
- Card: `#FFFFFF`

Componentes base:

- `AppScreen`
- `AppText`
- `PrimaryButton`
- `SecondaryButton`
- `IconButton`
- `ProgressBar`
- `StatPill`
- `GlassCard`
- `MissionBubble`

Tareas:

- [ ] Crear `lib/theme/colors.ts`.
- [ ] Crear `lib/theme/spacing.ts`.
- [ ] Crear `lib/theme/radius.ts`.
- [ ] Crear componentes UI base.
- [ ] Cargar y validar assets MVP.
- [ ] Crear pantalla temporal de style guide.

Criterios de aceptacion:

- Los componentes base pueden usarse en cualquier pantalla.
- Los assets se renderizan correctamente en la app.
- No hay estilos hardcodeados innecesarios en pantallas.
- La app se siente friendly, moderna y premium.

Fuera de alcance:

- Animaciones complejas.
- Pantallas finales.

---

## Issue 03 - Configurar Convex en el proyecto

Labels: `backend`, `convex`, `setup`, `mvp`

Dependencias:

- Issue 01.

Objetivo:

Conectar la app Expo con Convex y dejar lista la estructura backend.

Alcance:

- Instalar Convex.
- Configurar cliente Convex en React Native.
- Crear carpeta `convex`.
- Crear primera query de prueba.
- Crear provider Convex en el layout raiz.

Tareas:

- [ ] Instalar dependencias de Convex.
- [ ] Configurar proyecto Convex.
- [ ] Crear `convex/schema.ts` inicial.
- [ ] Crear query `healthCheck`.
- [ ] Conectar `ConvexProvider` en la app.
- [ ] Mostrar resultado de `healthCheck` en pantalla temporal.

Criterios de aceptacion:

- La app puede leer una query de Convex.
- El backend esta versionado dentro del repo.
- Hay instrucciones en README para correr Convex local/dev.

Fuera de alcance:

- Schema completo.
- Auth.
- Mutations reales.

---

## Issue 04 - Crear schema Convex base para usuarios, objetivos, misiones, IA y gamificacion

Labels: `backend`, `convex`, `mvp`

Dependencias:

- Issue 03.

Objetivo:

Definir la base de datos principal del MVP.

Tablas requeridas:

- `users`
- `profiles`
- `growthAreas`
- `goals`
- `milestones`
- `missions`
- `conversations`
- `messages`
- `checkIns`
- `userProgress`
- `xpEvents`
- `coinEvents`
- `avatarStates`
- `petStates`
- `catalogItems`
- `userInventory`
- `subscriptions`
- `aiUsage`
- `friendships`
- `challenges`
- `challengeParticipants`

Tareas:

- [ ] Crear schema con tipos fuertes.
- [ ] Agregar indices por `userId`.
- [ ] Agregar indices por estado y fecha para misiones.
- [ ] Agregar indices para `aiUsage` por usuario y periodo.
- [ ] Agregar indices para friendships.
- [ ] Crear seed minimo para catalog items Free/Pro/Max.

Criterios de aceptacion:

- El schema compila en Convex.
- Las tablas principales existen.
- Hay indices suficientes para Home, progreso y limites de IA.
- El seed puede crear items iniciales de avatar/pet.

Fuera de alcance:

- UI.
- Logica de negocio completa.

---

## Issue 05 - Implementar autenticacion completa

Labels: `auth`, `frontend`, `backend`, `convex`, `mvp`

Dependencias:

- Issue 03.
- Issue 04.

Objetivo:

Permitir que un usuario cree cuenta, inicie sesion, cierre sesion y tenga un registro asociado en Convex.

Alcance:

- Email/password.
- Google o Apple pueden quedar preparados si el setup lo permite.
- Crear o sincronizar usuario en Convex.
- Proteger rutas autenticadas.

Pantallas:

- Sign in.
- Sign up.
- Forgot password, si aplica.
- Loading auth state.

Tareas frontend:

- [ ] Crear layout `(auth)`.
- [ ] Crear pantalla login.
- [ ] Crear pantalla registro.
- [ ] Crear estado de carga.
- [ ] Redirigir a onboarding si no esta completo.
- [ ] Redirigir a Home si ya completo onboarding.

Tareas backend:

- [ ] Crear o sincronizar usuario en tabla `users`.
- [ ] Crear `profiles` inicial.
- [ ] Crear `userProgress` inicial.
- [ ] Crear `subscription` Free por defecto.
- [ ] Crear `petState` inicial.
- [ ] Crear `avatarState` inicial.

Criterios de aceptacion:

- Usuario nuevo puede registrarse.
- Usuario existente puede iniciar sesion.
- Usuario puede cerrar sesion.
- Usuario nuevo queda con plan Free.
- Usuario nuevo queda con progreso inicial en 0 XP, 0 coins y nivel 1.

Fuera de alcance:

- Paywall.
- Onboarding completo.

---

## Issue 06 - Implementar perfil basico y preferencias

Labels: `frontend`, `backend`, `convex`, `mvp`

Dependencias:

- Issue 05.

Objetivo:

Permitir guardar informacion basica del usuario y preferencias necesarias para IA, misiones y notificaciones.

Campos:

- Nombre.
- Idioma.
- Pais.
- Zona horaria.
- Dias activos.
- Horario de manana.
- Horario de noche.
- Nivel de intensidad: `soft`, `balanced`, `intense`.

Tareas backend:

- [ ] Crear query `getProfile`.
- [ ] Crear mutation `updateProfile`.
- [ ] Validar que solo el usuario propietario edite su perfil.

Tareas frontend:

- [ ] Crear pantalla de perfil basico.
- [ ] Crear formulario de preferencias.
- [ ] Guardar cambios en Convex.
- [ ] Mostrar errores y estado de guardado.

Criterios de aceptacion:

- El usuario puede ver y editar su perfil.
- La zona horaria se guarda.
- El nivel de intensidad se guarda.
- Las preferencias quedan disponibles para IA y notificaciones.

Fuera de alcance:

- Perfil social publico.
- Avatar customization.

---

## Issue 07 - Implementar SubscriptionService y entitlements Free/Pro/Max

Labels: `backend`, `subscriptions`, `convex`, `mvp`

Dependencias:

- Issue 04.
- Issue 05.

Objetivo:

Centralizar los limites de cada plan en backend.

Planes:

Free:

- 2 objetivos activos.
- 20 acciones de IA al mes.
- 5 mensajes libres con pet por semana.
- 3 check-ins de manana con IA por semana.
- 3 reflexiones nocturnas con IA por semana.
- 1 regeneracion por objetivo.
- 150 coins por semana.

Pro:

- 8 objetivos activos.
- 120 acciones de IA al mes.
- 60 mensajes libres con pet al mes.
- 1 check-in diario.
- 1 reflexion diaria.
- 10 regeneraciones al mes.
- 500 coins por semana.

Max:

- 20 objetivos activos.
- 400 acciones de IA al mes.
- 200 mensajes libres con pet al mes.
- 1 check-in diario avanzado.
- 1 reflexion diaria avanzada.
- 30 regeneraciones al mes.
- 1200 coins por semana.

Tareas:

- [ ] Crear constantes de entitlements.
- [ ] Crear query `getCurrentSubscription`.
- [ ] Crear query/method `getEntitlements`.
- [ ] Crear helper backend `requireEntitlement`.
- [ ] Crear helper backend `getPlanLimits`.
- [ ] Crear tests o casos manuales para Free/Pro/Max.

Criterios de aceptacion:

- Todo usuario tiene un plan.
- Free es plan por defecto.
- Backend puede responder limites del usuario actual.
- Ninguna funcion critica usa limites hardcodeados fuera del servicio.

Fuera de alcance:

- RevenueCat real.
- Paywall visual.

---

## Issue 08 - Implementar UsageLimitService para IA, regeneraciones y coins

Labels: `backend`, `ai`, `subscriptions`, `convex`, `mvp`

Dependencias:

- Issue 07.

Objetivo:

Controlar consumo por usuario antes de llamar IA o entregar rewards limitados.

Acciones de IA:

- `coach_message`
- `morning_checkin`
- `night_reflection`
- `plan_generation`
- `plan_regeneration`
- `weekly_summary`
- `monthly_analysis`
- `challenge_generation`
- `speech_to_text`

Pesos:

- Ligera: 1 credito.
- Media: 3 creditos.
- Pesada: 8 creditos.
- Voz: por minuto o evento.

Tareas:

- [ ] Crear tabla/uso `aiUsage`.
- [ ] Crear helper `canUseAI(userId, actionType)`.
- [ ] Crear helper `recordAIUsage`.
- [ ] Crear helper `getUsageSummary`.
- [ ] Crear helper `canRegeneratePlan`.
- [ ] Crear helper `canEarnCoins`.
- [ ] Aplicar cap semanal de coins.
- [ ] Devolver errores claros cuando llegue al limite.

Criterios de aceptacion:

- Free no puede superar sus limites.
- Pro y Max tienen limites diferentes.
- Todo uso de IA queda registrado.
- El backend puede mostrar uso restante.
- Coins respetan el limite semanal por plan.

Fuera de alcance:

- UI de paywall.
- Llamadas reales a IA.

---

## Issue 09 - Construir onboarding UI sin IA

Labels: `frontend`, `mvp`

Dependencias:

- Issue 02.
- Issue 05.
- Issue 06.

Objetivo:

Crear el flujo visual de onboarding antes de conectar IA.

Pantallas:

1. Bienvenida.
2. Seleccion de areas.
3. Explicacion del objetivo.
4. Seleccion inicial de pet.
5. Seleccion inicial de avatar no humano.
6. Preview placeholder del plan.

Areas:

- Salud y bienestar.
- Carrera y estudios.
- Relaciones y vida social.
- Crecimiento personal.

Tareas:

- [ ] Crear layout `(onboarding)`.
- [ ] Crear pantalla bienvenida con pet.
- [ ] Crear selector de areas.
- [ ] Crear formulario de objetivo con texto.
- [ ] Preparar boton de voz como placeholder.
- [ ] Crear seleccion inicial de pet/avatar usando assets.
- [ ] Crear pantalla de loading "creando plan".
- [ ] Guardar estado local del onboarding.

Criterios de aceptacion:

- Usuario nuevo entra al onboarding.
- Usuario puede seleccionar areas.
- Usuario puede escribir objetivo.
- Usuario puede avanzar y retroceder.
- Todavia no se llama IA.

Fuera de alcance:

- Generacion real de plan.
- Voz real.

---

## Issue 10 - Guardar areas y objetivos iniciales en Convex

Labels: `backend`, `frontend`, `convex`, `mvp`

Dependencias:

- Issue 09.
- Issue 04.

Objetivo:

Persistir lo que el usuario define en onboarding.

Tareas backend:

- [ ] Crear mutation `saveSelectedAreas`.
- [ ] Crear mutation `createDraftGoal`.
- [ ] Crear query `getOnboardingState`.
- [ ] Validar limite de objetivos activos segun plan.

Tareas frontend:

- [ ] Conectar pantallas de onboarding con Convex.
- [ ] Guardar areas seleccionadas.
- [ ] Guardar texto del objetivo.
- [ ] Mostrar errores si excede limite.

Criterios de aceptacion:

- Areas quedan guardadas por usuario.
- Objetivo inicial queda guardado como draft.
- Free no puede crear mas de 2 objetivos activos.
- El usuario puede cerrar y volver sin perder el avance.

Fuera de alcance:

- IA.
- Activacion final del plan.

---

## Issue 11 - Crear AIService backend abstraction

Labels: `backend`, `ai`, `convex`, `mvp`

Dependencias:

- Issue 08.

Objetivo:

Crear una capa unica para llamadas a IA desde Convex.

Reglas:

- El frontend nunca llama IA directamente.
- Toda llamada registra uso.
- Toda llamada valida limites antes.
- El servicio debe permitir cambiar proveedor/modelo despues.

Tareas:

- [ ] Crear modulo `convex/services/aiService.ts`.
- [ ] Crear funcion interna `callAI`.
- [ ] Soportar respuesta JSON estructurada.
- [ ] Manejar errores.
- [ ] Registrar `aiUsage`.
- [ ] Usar variables de entorno para API key/modelo.
- [ ] Crear modo mock para desarrollo si no hay API key.

Criterios de aceptacion:

- Otros servicios pueden llamar `AIService`.
- Si usuario supera limite, no se llama IA.
- Uso exitoso se registra.
- Errores no rompen la app; devuelven mensaje controlado.

Fuera de alcance:

- Prompts definitivos.
- UI de chat.

---

## Issue 12 - Implementar PlanGeneratorService con salida estructurada

Labels: `backend`, `ai`, `convex`, `mvp`

Dependencias:

- Issue 11.
- Issue 10.

Objetivo:

Generar objetivo, metas y misiones desde la descripcion del usuario.

Input:

- Perfil del usuario.
- Areas seleccionadas.
- Texto del objetivo.
- Nivel de intensidad.
- Tiempo disponible si existe.

Output JSON:

```json
{
  "goal": {
    "title": "string",
    "description": "string"
  },
  "monthlyMilestone": {
    "title": "string",
    "description": "string"
  },
  "weeklyMilestone": {
    "title": "string",
    "description": "string"
  },
  "missions": [
    {
      "title": "string",
      "description": "string",
      "estimatedMinutes": 20,
      "difficulty": "easy",
      "importance": "medium",
      "xpReward": 20,
      "coinReward": 4
    }
  ]
}
```

Tareas:

- [ ] Crear prompt de generacion de plan.
- [ ] Validar JSON de respuesta.
- [ ] Normalizar dificultad e importancia.
- [ ] Limitar misiones iniciales a pocas acciones.
- [ ] Guardar plan como preview, no activo todavia.
- [ ] Manejar regeneracion con limites.

Criterios de aceptacion:

- Se puede generar plan desde un objetivo.
- La respuesta tiene objetivo, meta mensual, meta semanal y misiones.
- Las misiones tienen XP y coins sugeridos.
- El plan no se activa hasta confirmacion del usuario.
- La regeneracion respeta limites del plan.

Fuera de alcance:

- UI final de preview.
- Mission completion.

---

## Issue 13 - Construir preview de plan generado, aceptar y regenerar

Labels: `frontend`, `backend`, `ai`, `mvp`

Dependencias:

- Issue 12.

Objetivo:

Permitir que el usuario revise el plan de IA, lo acepte o pida regeneracion.

Tareas frontend:

- [ ] Mostrar objetivo general.
- [ ] Mostrar meta semanal.
- [ ] Mostrar maximo 3 misiones iniciales.
- [ ] Mostrar XP y coins por mision.
- [ ] Mostrar botones: aceptar, ajustar/regenerar.
- [ ] Mostrar limite restante de regeneraciones.

Tareas backend:

- [ ] Crear mutation `activatePlan`.
- [ ] Al activar, crear `goals`, `milestones` y `missions` reales.
- [ ] Marcar onboarding como completado.
- [ ] Redirigir usuario a Home.

Criterios de aceptacion:

- Usuario puede ver plan generado.
- Usuario puede aceptar plan.
- Al aceptar, se crean misiones reales.
- Usuario queda marcado como onboarding completo.
- Usuario llega a Home.
- Si no tiene regeneraciones, se muestra limite.

Fuera de alcance:

- Paywall real.
- Edicion avanzada de plan.

---

## Issue 14 - Implementar Mission Engine backend

Labels: `backend`, `missions`, `convex`, `mvp`

Dependencias:

- Issue 04.
- Issue 13.

Objetivo:

Crear la logica backend para manejar misiones.

Funciones requeridas:

- `getTodayMissions`
- `createManualMission`
- `completeMission`
- `moveMission`
- `postponeMission`
- `deleteMission`
- `getMissionById`

Reglas:

- Solo el owner puede modificar sus misiones.
- Completar mision debe ser idempotente.
- Mover mision no debe duplicarla.
- Eliminar debe archivar si se necesita historial.

Tareas:

- [ ] Implementar queries/mutations.
- [ ] Validar permisos por `userId`.
- [ ] Validar estados permitidos.
- [ ] Agregar errores claros.
- [ ] Preparar hooks frontend si aplica.

Criterios de aceptacion:

- Se pueden listar misiones de hoy.
- Se puede completar una mision.
- Se puede mover a manana.
- Se puede crear mision manual.
- Se puede eliminar/archivar mision.

Fuera de alcance:

- XP/coins.
- UI Home.

---

## Issue 15 - Implementar GamificationService: XP, coins, niveles y rachas

Labels: `backend`, `gamification`, `convex`, `mvp`

Dependencias:

- Issue 08.
- Issue 14.

Objetivo:

Crear logica de progreso que no dependa de IA.

Reglas base:

- Mision pequena: 10 XP + 2 coins.
- Mision media: 25 XP + 5 coins.
- Mision dificil: 50 XP + 10 coins.
- Check-in manana: 5 XP.
- Reflexion nocturna: 10 XP + 2 coins.
- Completar todas las misiones del dia: 20 XP + 5 coins.
- Meta semanal: 100 XP + 25 coins.
- Reto: 150 XP + 40 coins.

Tareas:

- [ ] Crear `awardXp`.
- [ ] Crear `awardCoins`.
- [ ] Crear `calculateLevel`.
- [ ] Crear `updateStreak`.
- [ ] Crear `getUserProgress`.
- [ ] Crear `xpEvents`.
- [ ] Crear `coinEvents`.
- [ ] Integrar `completeMission` con rewards.
- [ ] Respetar cap semanal de coins por plan.

Criterios de aceptacion:

- Completar mision suma XP.
- Completar mision suma coins si no supera cap.
- Nivel se recalcula.
- Racha se actualiza.
- Eventos quedan registrados.
- Cliente no puede sumar XP/coins manualmente.

Fuera de alcance:

- UI de progreso.
- Desbloqueos visuales.

---

## Issue 16 - Implementar progreso de objetivos y metas

Labels: `backend`, `missions`, `gamification`, `mvp`

Dependencias:

- Issue 14.
- Issue 15.

Objetivo:

Actualizar progreso de objetivos y milestones cuando se completan misiones.

Reglas:

- Cada mision tiene `importance`.
- Misiones importantes pesan mas.
- El objetivo muestra porcentaje.
- La meta semanal muestra porcentaje.

Tareas:

- [ ] Crear helper `recalculateGoalProgress`.
- [ ] Crear helper `recalculateMilestoneProgress`.
- [ ] Ejecutar al completar/mover/eliminar mision.
- [ ] Guardar `progressPercent`.
- [ ] Devolver progreso en Home state.

Criterios de aceptacion:

- Al completar mision aumenta progreso.
- El progreso nunca supera 100%.
- Mover o eliminar mision recalcula progreso.
- Home puede mostrar barra de progreso.

Fuera de alcance:

- UI Home.
- Resumen semanal.

---

## Issue 17 - Implementar unlocks basicos de avatar/pet

Labels: `backend`, `gamification`, `avatar`, `pet`, `mvp`

Dependencias:

- Issue 04.
- Issue 15.

Objetivo:

Desbloquear items por nivel, racha, retos o plan.

Tipos de items:

- `skin`
- `accessory`
- `aura`
- `background`
- `badge`
- `effect`
- `animation`

Planes:

- Free.
- Pro.
- Max.

Tareas:

- [ ] Crear catalog items seed.
- [ ] Crear `checkUnlocks(userId)`.
- [ ] Crear `getInventory`.
- [ ] Crear `unlockItem`.
- [ ] Validar items por plan.
- [ ] Integrar unlocks con subida de nivel.

Criterios de aceptacion:

- Usuario Free tiene items basicos.
- Al subir de nivel se desbloquea item si aplica.
- Items Pro/Max pueden verse bloqueados.
- Items premium no se pueden equipar sin plan.

Fuera de alcance:

- UI de customizacion.
- RevenueCat.

---

## Issue 18 - Crear Home state backend agregado

Labels: `backend`, `convex`, `missions`, `gamification`, `pet`, `mvp`

Dependencias:

- Issue 14.
- Issue 15.
- Issue 16.
- Issue 17.

Objetivo:

Crear una query unica para pintar Home pet-first sin que el frontend junte datos de muchos lugares.

Query:

- `getHomeState`

Debe devolver:

```json
{
  "pet": {},
  "avatar": {},
  "progress": {
    "level": 1,
    "totalXp": 0,
    "xpToNextLevel": 100,
    "coinBalance": 0,
    "currentStreak": 0
  },
  "mainGoal": {
    "title": "string",
    "progressPercent": 0
  },
  "missions": [],
  "nextReward": {},
  "usage": {
    "aiRemaining": 0
  },
  "petMessage": "string"
}
```

Tareas:

- [ ] Crear query `getHomeState`.
- [ ] Seleccionar 2 o 3 misiones principales.
- [ ] Incluir progreso.
- [ ] Incluir pet/avatar state.
- [ ] Incluir reward siguiente.
- [ ] Incluir mensaje simple del pet sin IA si no hay llamada activa.

Criterios de aceptacion:

- Home puede renderizarse con una sola query principal.
- La query solo devuelve datos del usuario autenticado.
- Si no hay misiones, devuelve empty state amigable.
- No llama IA.

Fuera de alcance:

- UI Home.

---

## Issue 19 - Construir Home pet-first UI

Labels: `frontend`, `pet`, `missions`, `gamification`, `mvp`

Dependencias:

- Issue 02.
- Issue 18.

Objetivo:

Construir la pantalla principal donde el pet es el centro de la experiencia.

Debe mostrar:

- Pet grande al centro.
- 2 o 3 mission bubbles alrededor o debajo.
- XP ring/progress indicator.
- Nivel.
- Racha.
- Coins.
- Barra de progreso del objetivo principal.
- Proxima recompensa.
- Boton hablar.
- Acciones rapidas.

Regla:

Home no debe verse como checklist ni lista larga.

Tareas:

- [ ] Crear tab `Home`.
- [ ] Consumir `getHomeState`.
- [ ] Renderizar pet.
- [ ] Renderizar mission bubbles.
- [ ] Renderizar stats.
- [ ] Agregar empty state.
- [ ] Agregar loading state.
- [ ] Agregar error state.
- [ ] Animar entrada del pet con Reanimated.

Criterios de aceptacion:

- Home se ve pet-first.
- Misiones completadas desaparecen visualmente.
- El usuario entiende siguiente accion.
- No se muestran listas largas.
- Funciona en iPhone pequeno y grande.

Fuera de alcance:

- Chat real.
- Check-in/reflexion.

---

## Issue 20 - Conectar acciones de misiones en Home

Labels: `frontend`, `backend`, `missions`, `gamification`, `mvp`

Dependencias:

- Issue 15.
- Issue 19.

Objetivo:

Permitir completar, mover y eliminar misiones desde Home.

Acciones:

- Completar.
- Mover a manana.
- Eliminar/archivar.
- Ver siguiente mision.

Tareas:

- [ ] Conectar `completeMission`.
- [ ] Conectar `moveMission`.
- [ ] Conectar `deleteMission`.
- [ ] Mostrar animacion de XP/coins.
- [ ] Actualizar Home state despues de accion.
- [ ] Mostrar reaccion del pet.
- [ ] Manejar errores.

Criterios de aceptacion:

- Completar mision actualiza XP/coins/progreso.
- Mision completada desaparece del Home.
- Mover a manana remueve la mision de hoy.
- Pet reacciona visualmente.
- No se llama IA para estas acciones manuales.

Fuera de alcance:

- Chat con pet.
- Push notifications.

---

## Issue 21 - Crear modelo y UI base de conversaciones con pet

Labels: `frontend`, `backend`, `ai`, `pet`, `mvp`

Dependencias:

- Issue 11.
- Issue 19.

Objetivo:

Crear la base del chat con el pet.

Tipos de conversacion:

- `coach`
- `morning_checkin`
- `night_reflection`
- `weekly_review`

Tareas backend:

- [ ] Crear `createConversation`.
- [ ] Crear `getConversationMessages`.
- [ ] Crear `saveMessage`.
- [ ] Crear `sendCoachMessage`.
- [ ] Validar limites con UsageLimitService.

Tareas frontend:

- [ ] Crear pantalla/modal de Coach.
- [ ] Mostrar mensajes.
- [ ] Input de texto.
- [ ] Botones de respuestas rapidas.
- [ ] Mostrar limite restante.
- [ ] Mostrar estado "pensando".

Criterios de aceptacion:

- Usuario puede abrir chat desde Home.
- Usuario puede enviar mensaje.
- Mensaje se guarda.
- Respuesta del pet se guarda.
- Si llega al limite, se muestra mensaje claro y acciones rapidas sin IA.

Fuera de alcance:

- Check-in guiado.
- Reflexion nocturna.
- Voz.

---

## Issue 22 - Implementar check-in de manana con IA y limites

Labels: `frontend`, `backend`, `ai`, `pet`, `missions`, `mvp`

Dependencias:

- Issue 21.
- Issue 14.
- Issue 08.

Objetivo:

Permitir que el usuario hable con el pet en la manana para ajustar misiones del dia.

Inputs:

- Estado de animo.
- Energia.
- Tiempo disponible.
- Prioridad.
- Obstaculo del dia.

IA debe sugerir:

- Mantener misiones.
- Reducir misiones.
- Cambiar orden.
- Mover una mision.
- Agregar una mision pequena.

Regla:

La IA sugiere, el usuario confirma.

Tareas backend:

- [ ] Crear mutation/action `morningCheckIn`.
- [ ] Crear contexto compacto para IA.
- [ ] Validar limite de check-in.
- [ ] Guardar check-in.
- [ ] Devolver ajustes sugeridos.
- [ ] Crear `applyMissionAdjustments`.

Tareas frontend:

- [ ] Crear flujo guiado desde Home.
- [ ] Mostrar preguntas del pet.
- [ ] Mostrar sugerencias de ajuste.
- [ ] Permitir confirmar o rechazar.
- [ ] Mostrar XP por check-in si aplica.

Criterios de aceptacion:

- Free tiene 3 check-ins con IA por semana.
- Pro/Max tienen check-in diario.
- Cambios no se aplican sin confirmacion.
- Se registra uso de IA.
- Si no hay limite, se ofrecen acciones rapidas sin IA.

Fuera de alcance:

- Voz.
- Analisis nocturno.

---

## Issue 23 - Implementar reflexion nocturna con deteccion de progreso

Labels: `frontend`, `backend`, `ai`, `pet`, `missions`, `mvp`

Dependencias:

- Issue 21.
- Issue 15.
- Issue 16.

Objetivo:

Permitir que el usuario cuente como le fue y que la IA detecte progreso.

IA debe sugerir:

- Misiones completadas.
- Misiones a mover.
- Misiones a simplificar.
- Resumen del dia.
- Recomendacion para manana.

Regla:

La IA no marca misiones como completadas sin confirmacion del usuario.

Tareas backend:

- [ ] Crear `nightReflection`.
- [ ] Crear prompt de analisis de reflexion.
- [ ] Validar limites.
- [ ] Guardar reflexion.
- [ ] Devolver sugerencias pendientes.
- [ ] Aplicar cambios confirmados.
- [ ] Otorgar XP/coins por reflexion.

Tareas frontend:

- [ ] Crear flujo nocturno.
- [ ] Permitir texto libre.
- [ ] Mostrar sugerencias detectadas.
- [ ] Permitir confirmar.
- [ ] Mostrar resumen de XP/coins/racha.

Criterios de aceptacion:

- Free tiene 3 reflexiones con IA por semana.
- Pro/Max tienen reflexion diaria.
- Misiones detectadas requieren confirmacion.
- XP/coins se otorgan desde backend.
- Se registra uso de IA.

Fuera de alcance:

- Voz.
- Resumen semanal.

---

## Issue 24 - Construir pantalla de progreso

Labels: `frontend`, `backend`, `gamification`, `avatar`, `pet`, `mvp`

Dependencias:

- Issue 15.
- Issue 16.
- Issue 17.

Objetivo:

Mostrar el avance del usuario de forma gamificada.

Debe mostrar:

- Nivel.
- XP total.
- XP restante para siguiente nivel.
- Coins.
- Racha.
- Progreso de objetivos.
- Insignias.
- Recompensas desbloqueadas.
- Avatar no humano.
- Pet.
- Proxima recompensa.

Tareas backend:

- [ ] Crear query `getProgressOverview`.
- [ ] Incluir objetivos y progreso.
- [ ] Incluir inventory/unlocks.
- [ ] Incluir streak.

Tareas frontend:

- [ ] Crear tab `Progress`.
- [ ] Mostrar XP progress.
- [ ] Mostrar coins.
- [ ] Mostrar objetivos.
- [ ] Mostrar reward cards.
- [ ] Mostrar locked/unlocked items.

Criterios de aceptacion:

- Usuario entiende su progreso.
- Usuario ve proxima recompensa.
- Usuario ve items bloqueados y como desbloquearlos.
- Pantalla no se siente como dashboard frio.

Fuera de alcance:

- Equipar items.
- Paywall.

---

## Issue 25 - Implementar personalizacion de avatar no humano y pet

Labels: `frontend`, `backend`, `avatar`, `pet`, `gamification`, `mvp`

Dependencias:

- Issue 17.
- Issue 24.

Objetivo:

Permitir equipar items desbloqueados en avatar no humano y pet.

Reglas:

- Avatar no debe ser humano.
- Pet es companion.
- Avatar representa progreso del usuario.
- Items Pro/Max no se equipan sin plan activo.

Tareas backend:

- [ ] Crear `getCatalog`.
- [ ] Crear `getInventory`.
- [ ] Crear `equipAvatarItem`.
- [ ] Crear `equipPetItem`.
- [ ] Validar plan requerido.
- [ ] Validar item desbloqueado.

Tareas frontend:

- [ ] Crear pantalla/section customization.
- [ ] Separar avatar y pet.
- [ ] Mostrar items equipados.
- [ ] Mostrar items bloqueados.
- [ ] Mostrar items premium.
- [ ] Permitir equipar/des-equipar.

Criterios de aceptacion:

- Usuario puede equipar item desbloqueado.
- Usuario no puede equipar item premium sin plan.
- Avatar y pet se actualizan en Home/Progress.
- Items bloqueados indican requisito.

Fuera de alcance:

- Compra de coins.
- Animaciones avanzadas.

---

## Issue 26 - Implementar paywall Free/Pro/Max sin RevenueCat real

Labels: `frontend`, `backend`, `subscriptions`, `mvp`

Dependencias:

- Issue 07.
- Issue 08.
- Issue 25.

Objetivo:

Crear la experiencia visual de upgrade y bloqueo por limites antes de integrar pagos reales.

Debe mostrar:

- Free.
- Pro: USD 7.99/mes.
- Max: USD 14.99/mes.
- Comparacion de beneficios.
- Limite alcanzado.
- Boton mock de upgrade.

Triggers de paywall:

- Limite de IA.
- Limite de objetivos.
- Item Pro/Max.
- Retos con amigos.
- Regeneraciones agotadas.

Tareas:

- [ ] Crear pantalla Paywall.
- [ ] Crear componente `LimitReachedModal`.
- [ ] Mostrar beneficio concreto.
- [ ] Crear mutation dev-only para cambiar plan manualmente.
- [ ] Conectar paywall con limites.

Criterios de aceptacion:

- Usuario entiende por que se bloqueo una accion.
- Usuario ve diferencia Free/Pro/Max.
- En dev se puede cambiar plan para probar.
- No hay pagos reales todavia.

Fuera de alcance:

- RevenueCat.
- App Store billing.

---

## Issue 27 - Integrar RevenueCat para suscripciones reales

Labels: `frontend`, `backend`, `subscriptions`, `mvp`

Dependencias:

- Issue 26.

Objetivo:

Conectar compras reales Pro y Max.

Tareas frontend:

- [ ] Instalar RevenueCat SDK.
- [ ] Configurar offerings.
- [ ] Mostrar productos Pro y Max.
- [ ] Comprar suscripcion.
- [ ] Restaurar compra.
- [ ] Manejar cancelacion/estado.

Tareas backend:

- [ ] Sincronizar entitlement con Convex.
- [ ] Actualizar tabla `subscriptions`.
- [ ] Validar plan desde backend.
- [ ] Manejar webhook si aplica.

Criterios de aceptacion:

- Usuario puede comprar Pro/Max en entorno de prueba.
- Usuario puede restaurar compra.
- Convex refleja plan activo.
- Limites cambian segun plan.

Fuera de alcance:

- Precios finales en produccion.
- Promociones.

---

## Issue 28 - Implementar amigos basico

Labels: `frontend`, `backend`, `social`, `convex`, `mvp`

Dependencias:

- Issue 05.
- Issue 24.

Objetivo:

Permitir social basico entre usuarios.

Funciones:

- Buscar usuario.
- Enviar solicitud.
- Aceptar solicitud.
- Rechazar solicitud.
- Eliminar amigo.
- Ver lista de amigos.

Tareas backend:

- [ ] Crear `searchUsers`.
- [ ] Crear `sendFriendRequest`.
- [ ] Crear `acceptFriendRequest`.
- [ ] Crear `rejectFriendRequest`.
- [ ] Crear `removeFriend`.
- [ ] Crear `getFriends`.

Tareas frontend:

- [ ] Crear tab `Friends`.
- [ ] Crear busqueda.
- [ ] Crear lista de solicitudes.
- [ ] Crear lista de amigos.

Criterios de aceptacion:

- Usuario puede agregar amigo.
- Usuario puede aceptar/rechazar.
- Usuario puede ver amigos.
- Datos privados no se muestran.

Fuera de alcance:

- Chat entre amigos.
- Retos.

---

## Issue 29 - Implementar retos con amigos y leaderboard simple

Labels: `frontend`, `backend`, `social`, `gamification`, `mvp`

Dependencias:

- Issue 28.
- Issue 15.
- Issue 26.

Objetivo:

Crear competencia sana con amigos.

Reglas:

- Free no tiene retos con amigos o solo preview.
- Pro incluye retos con amigos.
- Max incluye retos avanzados.

Funciones:

- Crear reto.
- Invitar amigo.
- Aceptar reto.
- Ver progreso.
- Ver ganador.
- Leaderboard semanal por XP.

Tareas backend:

- [ ] Crear `createFriendChallenge`.
- [ ] Crear `joinChallenge`.
- [ ] Crear `getChallengeProgress`.
- [ ] Crear `getFriendLeaderboard`.
- [ ] Validar plan.

Tareas frontend:

- [ ] Mostrar retos activos.
- [ ] Crear reto simple.
- [ ] Mostrar leaderboard.
- [ ] Mostrar paywall si Free intenta crear reto con amigos.

Criterios de aceptacion:

- Pro puede crear reto con amigos.
- Free ve limite/paywall.
- Leaderboard muestra XP semanal.
- Privacidad se respeta.

Fuera de alcance:

- Grupos privados Max.
- Chat social.

---

## Issue 30 - Implementar notificaciones con Expo Notifications

Labels: `frontend`, `backend`, `notifications`, `mvp`

Dependencias:

- Issue 06.
- Issue 19.
- Issue 22.
- Issue 23.

Objetivo:

Enviar recordatorios utiles sin spam.

Tipos:

- Check-in de manana.
- Misiones pendientes.
- Reflexion nocturna.
- Racha en riesgo.
- Recompensa desbloqueada.
- Resumen semanal.

Reglas:

- Respetar zona horaria.
- Maximo 2-3 notificaciones por dia por defecto.
- Usuario puede apagar tipos de notificacion.

Tareas frontend:

- [ ] Pedir permisos.
- [ ] Guardar token.
- [ ] Crear settings de notificaciones.
- [ ] Programar locales para MVP si aplica.

Tareas backend:

- [ ] Guardar preferencias.
- [ ] Preparar funcion para enviar push.
- [ ] Crear scheduler si aplica.

Criterios de aceptacion:

- Usuario puede activar/desactivar notificaciones.
- Se programa check-in manana.
- Se programa reflexion nocturna.
- Horarios usan zona horaria del usuario.

Fuera de alcance:

- Campanas marketing.
- Segmentacion avanzada.

---

## Issue 31 - Implementar analytics y error tracking basico

Labels: `analytics`, `frontend`, `backend`, `mvp`

Dependencias:

- Issue 19.
- Issue 21.
- Issue 26.

Objetivo:

Medir activacion, engagement y conversion.

Eventos requeridos:

- `signup_completed`
- `onboarding_started`
- `area_selected`
- `goal_submitted`
- `plan_generated`
- `plan_accepted`
- `home_viewed`
- `pet_tapped`
- `mission_completed`
- `mission_moved`
- `xp_earned`
- `coins_earned`
- `level_up`
- `item_unlocked`
- `morning_checkin_completed`
- `night_reflection_completed`
- `paywall_viewed`
- `subscription_started`
- `friend_added`
- `challenge_started`

Tareas:

- [ ] Elegir herramienta de analytics.
- [ ] Crear wrapper `trackEvent`.
- [ ] Agregar eventos principales.
- [ ] Agregar Sentry o manejo basico de errores.
- [ ] No enviar texto sensible de reflexiones a analytics.

Criterios de aceptacion:

- Eventos principales se disparan.
- Errores se capturan.
- No se envian datos personales sensibles.

Fuera de alcance:

- Dashboards avanzados.

---

## Issue 32 - Implementar privacidad, eliminar cuenta y controles de datos

Labels: `privacy`, `backend`, `frontend`, `mvp`

Dependencias:

- Issue 05.
- Issue 21.
- Issue 28.

Objetivo:

Proteger datos personales y dar control al usuario.

Funciones:

- Perfil privado.
- Visible solo amigos.
- Visible en leaderboard.
- Eliminar cuenta.
- Eliminar historial de conversaciones.

Tareas backend:

- [ ] Agregar campos de privacidad a profile.
- [ ] Validar privacidad en social/leaderboard.
- [ ] Crear mutation `deleteConversationHistory`.
- [ ] Crear mutation `requestAccountDeletion` o `deleteAccount`.
- [ ] Asegurar soft delete si aplica.

Tareas frontend:

- [ ] Crear settings de privacidad.
- [ ] Crear boton eliminar historial.
- [ ] Crear flujo de eliminar cuenta con confirmacion.

Criterios de aceptacion:

- Usuario puede poner perfil privado.
- Leaderboard respeta privacidad.
- Usuario puede borrar historial.
- Usuario puede iniciar eliminacion de cuenta.

Fuera de alcance:

- Export completo de datos.
- Legal final de Terms/Privacy.

---

## Issue 33 - QA end-to-end del MVP y checklist de release

Labels: `qa`, `mvp`

Dependencias:

- Issues 01-32.

Objetivo:

Validar que el flujo completo funciona antes de compartir con usuarios.

Flujos a probar:

1. Registro.
2. Onboarding.
3. Seleccion de areas.
4. Explicacion de objetivo.
5. Generacion de plan.
6. Aceptar plan.
7. Home pet-first.
8. Completar mision.
9. Ganar XP/coins.
10. Check-in de manana.
11. Reflexion nocturna.
12. Ver progreso.
13. Desbloquear item.
14. Equipar item.
15. Llegar a limite Free.
16. Ver paywall.
17. Cambiar a Pro/Max en modo dev/test.
18. Agregar amigo.
19. Crear reto.
20. Recibir notificacion.

Checklist:

- [ ] No hay errores de TypeScript.
- [ ] App corre en iOS simulator.
- [ ] App corre en Android simulator si aplica.
- [ ] Convex deploy/dev funciona.
- [ ] No hay llamadas IA desde frontend.
- [ ] Limites se validan en backend.
- [ ] XP/coins no se pueden manipular desde cliente.
- [ ] Free/Pro/Max tienen comportamientos distintos.
- [ ] Home no parece una lista de tareas.
- [ ] Pet aparece como centro de experiencia.
- [ ] Datos sensibles no se mandan a analytics.

Criterios de aceptacion:

- Demo end-to-end funciona con usuario nuevo.
- Demo end-to-end funciona con usuario existente.
- Flujos de limite se sienten claros.
- MVP esta listo para validacion con usuarios.

Fuera de alcance:

- Optimizacion profunda.
- App Store submission.

---

# 5. Issues que recomiendo crear primero en GitHub

Si vas a empezar manana, crea primero estos 8 issues:

1. Issue 01 - Inicializar proyecto Expo + TypeScript.
2. Issue 03 - Configurar Convex en el proyecto.
3. Issue 04 - Crear schema Convex base.
4. Issue 05 - Implementar autenticacion completa.
5. Issue 07 - Implementar SubscriptionService y entitlements.
6. Issue 08 - Implementar UsageLimitService.
7. Issue 09 - Construir onboarding UI sin IA.
8. Issue 11 - Crear AIService backend abstraction.

Despues de esos, el proyecto ya tiene columna vertebral:

- App.
- Backend.
- Usuarios.
- Datos.
- Limites.
- Onboarding.
- IA preparada.

## 6. Plan de ejecucion en paralelo con varios agentes

Este plan asume que varios agentes pueden trabajar al mismo tiempo. La idea es evitar que todos toquen los mismos archivos o dependan de algo que todavia no existe.

## 6.1 Regla general de paralelizacion

No todo se debe hacer en paralelo desde el dia 1.

Primero hay que crear una base comun:

1. Proyecto Expo.
2. Convex conectado.
3. Schema base.
4. Auth basica.
5. Entitlements y limites.

Despues de esa base, si se pueden abrir varios frentes en paralelo.

## 6.2 Fase 0 - Trabajo inicial que debe ir casi secuencial

Estas issues deben hacerse en orden porque desbloquean todo lo demas:

1. Issue 01 - Inicializar proyecto Expo + TypeScript.
2. Issue 03 - Configurar Convex en el proyecto.
3. Issue 04 - Crear schema Convex base.
4. Issue 05 - Implementar autenticacion completa.

Mientras esto ocurre, otro agente puede trabajar en paralelo solo en:

- Issue 02 - Configurar tema visual, tokens y assets MVP.

Orden recomendado:

| Orden | Issue | Puede ir en paralelo? | Motivo |
|---:|---|---|---|
| 1 | Issue 01 | No | Crea la app base |
| 2 | Issue 03 | Parcial | Necesita proyecto creado |
| 3 | Issue 04 | Parcial | Necesita Convex |
| 4 | Issue 05 | No del todo | Necesita Convex/schema |
| 5 | Issue 02 | Si | Puede avanzar UI/theme sin backend completo |

## 6.3 Fase 1 - Primer bloque paralelo despues de auth

Cuando Issue 05 este listo, se puede dividir asi:

### Agente A - Backend limits

Issues:

- Issue 07 - SubscriptionService y entitlements Free/Pro/Max.
- Issue 08 - UsageLimitService.

Responsabilidad:

- Limites de objetivos.
- Limites de IA.
- Limites de regeneraciones.
- Limites de coins.
- Reglas Free/Pro/Max.

### Agente B - Frontend onboarding

Issues:

- Issue 09 - Onboarding UI sin IA.
- Issue 10 - Guardar areas y objetivos iniciales.

Responsabilidad:

- Flujo visual.
- Areas.
- Objetivo.
- Seleccion inicial de pet/avatar.
- Persistencia de onboarding.

### Agente C - Perfil y settings

Issues:

- Issue 06 - Perfil basico y preferencias.

Responsabilidad:

- Nombre.
- Zona horaria.
- Idioma.
- Horarios.
- Intensidad.

Dependencia importante:

- Issue 10 necesita que Issue 07 exista si va a validar limites de objetivos.
- Issue 09 puede avanzar con datos mock mientras Issue 10 espera backend.

## 6.4 Fase 2 - IA y planificacion en paralelo controlado

Cuando Issue 07 y Issue 08 esten listos, abrir:

### Agente A - IA backend

Issues:

- Issue 11 - AIService backend abstraction.
- Issue 12 - PlanGeneratorService.

Responsabilidad:

- Capa de IA.
- Prompts.
- Salidas JSON.
- Registro de uso.
- Modo mock.

### Agente B - Preview frontend

Issues:

- Issue 13 - Preview de plan, aceptar y regenerar.

Responsabilidad:

- Pantalla del plan.
- Mostrar objetivo/meta/misiones.
- UX de aceptar o regenerar.

Puede avanzar con mock data mientras Issue 12 termina.

### Agente C - Mission backend

Issue:

- Issue 14 - Mission Engine backend.

Responsabilidad:

- Crear/listar/completar/mover/eliminar misiones.

Puede avanzar despues de schema, aunque se integra mejor cuando Issue 13 cree misiones reales.

## 6.5 Fase 3 - Misiones, gamificacion y Home en paralelo

Cuando Issue 14 este avanzado, abrir:

### Agente A - Gamification backend

Issues:

- Issue 15 - XP, coins, niveles y rachas.
- Issue 16 - Progreso de objetivos y metas.
- Issue 17 - Unlocks basicos de avatar/pet.

Responsabilidad:

- Reglas de progreso.
- Eventos XP/coins.
- Caps por plan.
- Unlocks.

### Agente B - Home backend aggregate

Issue:

- Issue 18 - Home state backend agregado.

Responsabilidad:

- Query unica para Home.
- Pet state.
- Misiones principales.
- Progreso.
- Uso restante.
- Next reward.

Depende de:

- Issue 14.
- Issue 15.
- Issue 16.
- Issue 17.

Puede empezar con una version parcial y luego integrar rewards.

### Agente C - Home frontend

Issues:

- Issue 19 - Home pet-first UI.
- Issue 20 - Acciones de misiones en Home.

Responsabilidad:

- UI pet-first.
- Mission bubbles.
- Animaciones.
- Completar/mover misiones.

Puede avanzar con mock `HomeState` mientras Issue 18 termina.

## 6.6 Fase 4 - Conversaciones con pet

Cuando Issue 11, Issue 18 y Issue 19 esten listos, abrir:

### Agente A - Chat base

Issue:

- Issue 21 - Modelo y UI base de conversaciones con pet.

Responsabilidad:

- Conversaciones.
- Mensajes.
- Input.
- Limites.
- Respuestas del pet.

### Agente B - Check-in de manana

Issue:

- Issue 22 - Check-in de manana con IA y limites.

Responsabilidad:

- Flujo guiado.
- Ajustes sugeridos.
- Confirmacion.
- Limites Free/Pro/Max.

Depende de Issue 21.

### Agente C - Reflexion nocturna

Issue:

- Issue 23 - Reflexion nocturna con deteccion de progreso.

Responsabilidad:

- Analizar texto.
- Detectar misiones completadas.
- Mover pendientes.
- Resumen del dia.

Depende de Issue 21 y Mission/Gamification.

## 6.7 Fase 5 - Progreso, personalizacion y monetizacion

Cuando Gamification y Home funcionen, abrir:

### Agente A - Progress UI

Issue:

- Issue 24 - Pantalla de progreso.

### Agente B - Customization

Issue:

- Issue 25 - Personalizacion de avatar no humano y pet.

### Agente C - Paywall mock

Issue:

- Issue 26 - Paywall Free/Pro/Max sin RevenueCat real.

Estos tres pueden avanzar en paralelo porque tocan areas distintas, pero deben compartir:

- Entitlements.
- Catalog items.
- Inventory.
- Theme.

Despues:

- Issue 27 - RevenueCat real.

RevenueCat debe esperar hasta que el paywall mock y entitlements funcionen bien.

## 6.8 Fase 6 - Social, notificaciones y release

Cuando MVP core este estable, abrir:

### Agente A - Social

Issues:

- Issue 28 - Amigos basico.
- Issue 29 - Retos con amigos y leaderboard.

### Agente B - Notifications

Issue:

- Issue 30 - Expo Notifications.

### Agente C - Analytics y privacidad

Issues:

- Issue 31 - Analytics y error tracking.
- Issue 32 - Privacidad, eliminar cuenta y datos.

### Agente D - QA

Issue:

- Issue 33 - QA end-to-end.

QA puede empezar con checklist parcial, pero el cierre real depende de todas las issues principales.

## 6.9 Distribucion recomendada si tienes 3 agentes

### Agente 1 - Backend core

Orden:

1. Issue 03.
2. Issue 04.
3. Issue 07.
4. Issue 08.
5. Issue 14.
6. Issue 15.
7. Issue 16.
8. Issue 18.

### Agente 2 - Frontend product

Orden:

1. Issue 01.
2. Issue 02.
3. Issue 09.
4. Issue 13.
5. Issue 19.
6. Issue 20.
7. Issue 24.

### Agente 3 - IA, coach y monetizacion

Orden:

1. Issue 11.
2. Issue 12.
3. Issue 21.
4. Issue 22.
5. Issue 23.
6. Issue 26.
7. Issue 27.

Despues de eso, repartir social, notifications, analytics y privacy segun disponibilidad.

## 6.10 Distribucion recomendada si tienes 5 agentes

### Agente 1 - App shell + UI system

- Issue 01.
- Issue 02.
- Issue 09.
- Issue 19.
- Issue 24.

### Agente 2 - Convex + auth + data

- Issue 03.
- Issue 04.
- Issue 05.
- Issue 06.
- Issue 10.

### Agente 3 - Limits + missions + gamification

- Issue 07.
- Issue 08.
- Issue 14.
- Issue 15.
- Issue 16.
- Issue 17.
- Issue 18.

### Agente 4 - IA + pet coach

- Issue 11.
- Issue 12.
- Issue 13.
- Issue 21.
- Issue 22.
- Issue 23.

### Agente 5 - Growth systems

- Issue 25.
- Issue 26.
- Issue 27.
- Issue 28.
- Issue 29.
- Issue 30.
- Issue 31.
- Issue 32.
- Issue 33.

## 6.11 Orden de merges recomendado

Para evitar conflictos, mergear en este orden:

1. Foundation: Issue 01, 02, 03.
2. Data/auth: Issue 04, 05, 06.
3. Limits: Issue 07, 08.
4. Onboarding: Issue 09, 10.
5. IA plan: Issue 11, 12, 13.
6. Missions/gamification: Issue 14, 15, 16, 17, 18.
7. Home: Issue 19, 20.
8. Coach: Issue 21, 22, 23.
9. Progress/customization/paywall: Issue 24, 25, 26, 27.
10. Social/notifications/analytics/privacy: Issue 28, 29, 30, 31, 32.
11. QA: Issue 33.

## 6.12 Riesgos de paralelizar demasiado pronto

Evitar que varios agentes trabajen a la vez en:

- `convex/schema.ts`
- Auth provider/root layout.
- Theme/tokens base.
- Entitlements.
- Mission status model.
- Home state shape.
- AI response schemas.

Si dos agentes necesitan tocar alguno de esos contratos, primero deben acordar la interfaz y dejarla documentada.

## 7. Notas para agentes

Cada agente debe respetar estas reglas:

- No llamar IA desde frontend.
- No calcular XP/coins desde frontend.
- No permitir que el cliente modifique plan, XP, coins o premium items.
- Toda validacion importante vive en Convex.
- Home debe ser pet-first.
- Misiones no deben sentirse como una lista larga.
- Las acciones manuales como completar/mover mision no deben consumir IA.
- Chat, check-in, reflexion y generacion de plan si consumen IA y deben pasar por `UsageLimitService`.
- Los cambios sugeridos por IA deben requerir confirmacion del usuario antes de aplicarse.

## 8. Definicion de done global

Una issue esta terminada solamente si:

- La funcionalidad funciona en app.
- Backend valida permisos.
- Estados loading/error/empty estan cubiertos.
- No rompe limites Free/Pro/Max.
- No introduce datos hardcodeados que pertenezcan a servicios.
- Se actualiza documentacion si cambia una decision.
- Se puede probar manualmente con pasos claros.
