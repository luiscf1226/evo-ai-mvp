# Evo AI - System Design MVP

## 1. Objetivo del sistema

Construir una app movil donde el usuario interactua principalmente con un pet/companion de IA para coordinar misiones, progreso, XP, coins, rachas, avatar no humano, personalizacion y retos.

El sistema debe soportar:

- Onboarding con IA.
- Generacion de planes.
- Home pet-first.
- Misiones diarias.
- Check-in de manana.
- Reflexion nocturna.
- Gamificacion.
- Avatar no humano.
- Pet.
- Friends/social.
- Free, Pro y Max.
- Control de costos de IA.

## 2. Stack recomendado

## 2.1 Frontend

Recomendado:

- React Native.
- Expo.
- TypeScript.

Librerias utiles:

- Expo Router para navegacion.
- Zustand o Context para estado local simple.
- React Hook Form para formularios.
- Reanimated para animaciones.
- Expo Notifications para notificaciones.
- RevenueCat SDK para suscripciones.

## 2.2 Backend

Recomendado:

- Convex.

Razones:

- Desarrollo rapido.
- Datos reactivos.
- Funciones backend integradas.
- Buen fit para app movil con estado en tiempo real.
- Menos infraestructura al inicio.

Alternativa:

- Supabase si se prefiere Postgres/SQL desde el inicio.

## 2.3 IA

Usar una capa interna de IA para poder cambiar modelos o proveedores sin rehacer la app.

Servicios internos:

- `AIService`.
- `PlanGeneratorService`.
- `CoachService`.
- `ReflectionAnalyzerService`.
- `ChallengeGeneratorService`.

Regla:

No llamar directamente al proveedor de IA desde el frontend.

Todas las llamadas a IA deben pasar por backend.

## 2.4 Pagos

Recomendado:

- RevenueCat.
- Apple In-App Purchases.
- Google Play Billing.

## 2.5 Analitica y errores

Recomendado:

- PostHog, Amplitude o Mixpanel para eventos.
- Sentry para errores.

## 3. Arquitectura general

```mermaid
flowchart TD
  A["Mobile App - React Native / Expo"] --> B["Convex Backend"]
  B --> C["Database"]
  B --> D["AI Provider Layer"]
  B --> E["RevenueCat / Store Billing"]
  B --> F["Push Notifications"]
  B --> G["Analytics"]
  D --> H["Plan Generation Model"]
  D --> I["Coach Chat Model"]
  D --> J["Speech To Text"]
```

## 4. Principios de arquitectura

## 4.1 Backend como fuente de verdad

El backend debe validar:

- XP.
- Coins.
- Niveles.
- Rachas.
- Desbloqueos.
- Suscripciones.
- Limites de IA.
- Permisos sociales.

El frontend nunca debe poder asignarse XP, coins o items premium directamente.

## 4.2 IA controlada

La IA no debe decidir cambios criticos sin confirmacion del usuario.

Ejemplos:

- Completar misiones.
- Mover misiones.
- Eliminar misiones.
- Cambiar objetivo.

La IA puede sugerir, pero el usuario confirma.

## 4.3 Costos controlados

El sistema debe:

- Limitar llamadas por plan.
- Usar contexto resumido.
- Evitar enviar todo el historial.
- Usar salidas estructuradas.
- Guardar resultados.
- Reusar planes si no hubo cambios importantes.
- Registrar uso por usuario.

## 5. Modulos del sistema

## 5.1 Auth Module

Responsable de:

- Registro.
- Login.
- Logout.
- Proveedores externos.
- Sesion.
- User ID.

## 5.2 Profile Module

Responsable de:

- Perfil basico.
- Idioma.
- Zona horaria.
- Horarios.
- Nivel de intensidad.
- Preferencias.

## 5.3 Onboarding Module

Responsable de:

- Seleccion de areas.
- Captura de objetivo.
- Primera seleccion de pet.
- Primera seleccion de avatar no humano.
- Generacion del primer plan.

## 5.4 Goals Module

Responsable de:

- Objetivos.
- Areas.
- Metas mensuales.
- Metas semanales.
- Progreso.

## 5.5 Mission Engine

Responsable de:

- Crear misiones.
- Completar misiones.
- Mover misiones.
- Posponer misiones.
- Eliminar misiones.
- Reordenar misiones.
- Asignar XP/coins.
- Mantener estado.

## 5.6 Coach IA Module

Responsable de:

- Chat con pet.
- Check-in de manana.
- Reflexion nocturna.
- Ajustes sugeridos.
- Contexto personalizado.

## 5.7 Gamification Module

Responsable de:

- XP.
- Coins.
- Niveles.
- Rachas.
- Recompensas.
- Insignias.
- Desbloqueos.

## 5.8 Avatar Module

Responsable de:

- Avatar no humano.
- Items.
- Inventario.
- Equipar items.
- Evoluciones.
- Validar plan requerido.

## 5.9 Pet Module

Responsable de:

- Pet.
- Nombre.
- Estado de animo.
- Reacciones.
- Animaciones.
- Evolucion.
- Items.

## 5.10 Social Module

Responsable de:

- Amigos.
- Solicitudes.
- Retos con amigos.
- Leaderboard.
- Visibilidad.

## 5.11 Subscription Module

Responsable de:

- Free.
- Pro.
- Max.
- Entitlements.
- Limites.
- Paywall.
- Sincronizacion con RevenueCat.

## 5.12 Notification Module

Responsable de:

- Programar recordatorios.
- Enviar pushes.
- Configurar horarios.
- Racha en riesgo.
- Recompensas.

## 6. Modelo de datos

Los nombres son orientativos.

## 6.1 users

Campos:

- `_id`
- `email`
- `name`
- `authProvider`
- `createdAt`
- `updatedAt`
- `deletedAt`

## 6.2 profiles

Campos:

- `_id`
- `userId`
- `country`
- `timezone`
- `language`
- `availableDays`
- `availableTimeWindows`
- `intensityLevel`
- `onboardingCompleted`
- `morningReminderTime`
- `nightReminderTime`

## 6.3 growthAreas

Campos:

- `_id`
- `userId`
- `type`
- `title`
- `description`
- `isActive`
- `createdAt`

Tipos:

- `health_wellness`
- `career_studies`
- `relationships_social`
- `personal_growth`

## 6.4 goals

Campos:

- `_id`
- `userId`
- `areaId`
- `title`
- `description`
- `motivation`
- `currentSituation`
- `obstacles`
- `targetDate`
- `status`
- `progressPercent`
- `priority`
- `createdByAI`
- `createdAt`
- `updatedAt`

Estados:

- `active`
- `paused`
- `completed`
- `archived`

## 6.5 milestones

Campos:

- `_id`
- `userId`
- `goalId`
- `type`
- `title`
- `description`
- `startDate`
- `endDate`
- `progressPercent`
- `status`

Tipos:

- `monthly`
- `weekly`

## 6.6 missions

Campos:

- `_id`
- `userId`
- `goalId`
- `milestoneId`
- `title`
- `description`
- `date`
- `estimatedMinutes`
- `difficulty`
- `importance`
- `xpReward`
- `coinReward`
- `status`
- `source`
- `completedAt`
- `createdAt`
- `updatedAt`

Estados:

- `pending`
- `active_today`
- `completed`
- `postponed`
- `skipped`
- `archived`

Fuentes:

- `ai_plan`
- `ai_adjustment`
- `manual`
- `challenge`

## 6.7 checkIns

Campos:

- `_id`
- `userId`
- `type`
- `date`
- `mood`
- `energy`
- `availableMinutes`
- `priorityText`
- `rawText`
- `aiSummary`
- `createdAt`

Tipos:

- `morning`
- `night`

## 6.8 conversations

Campos:

- `_id`
- `userId`
- `type`
- `title`
- `summary`
- `createdAt`
- `updatedAt`

Tipos:

- `onboarding`
- `morning_checkin`
- `night_reflection`
- `coach`
- `weekly_review`

## 6.9 messages

Campos:

- `_id`
- `conversationId`
- `userId`
- `role`
- `content`
- `createdAt`
- `tokenEstimate`

Roles:

- `user`
- `assistant`
- `system`

## 6.10 userProgress

Campos:

- `_id`
- `userId`
- `totalXp`
- `level`
- `currentStreak`
- `longestStreak`
- `weeklyXp`
- `monthlyXp`
- `coinBalance`
- `lastActivityDate`
- `updatedAt`

## 6.11 xpEvents

Campos:

- `_id`
- `userId`
- `sourceType`
- `sourceId`
- `amount`
- `description`
- `createdAt`

Fuentes:

- `mission`
- `checkin`
- `reflection`
- `challenge`
- `streak`
- `goal`
- `admin_adjustment`

## 6.12 coinEvents

Campos:

- `_id`
- `userId`
- `sourceType`
- `sourceId`
- `amount`
- `direction`
- `description`
- `createdAt`

Direction:

- `earn`
- `spend`
- `refund`
- `adjustment`

## 6.13 avatarStates

Campos:

- `_id`
- `userId`
- `baseForm`
- `colorTheme`
- `equippedItems`
- `evolutionStage`
- `currentAura`
- `updatedAt`

## 6.14 petStates

Campos:

- `_id`
- `userId`
- `petType`
- `name`
- `mood`
- `evolutionStage`
- `equippedItems`
- `lastReaction`
- `updatedAt`

## 6.15 catalogItems

Usado para avatar y pet.

Campos:

- `_id`
- `targetType`
- `name`
- `itemType`
- `rarity`
- `planRequired`
- `coinPrice`
- `unlockRequirementType`
- `unlockRequirementValue`
- `assetUrl`
- `isActive`

Target:

- `avatar`
- `pet`

Tipos:

- `skin`
- `accessory`
- `aura`
- `background`
- `badge`
- `effect`
- `animation`

Plan required:

- `free`
- `pro`
- `max`

## 6.16 userInventory

Campos:

- `_id`
- `userId`
- `itemId`
- `unlockedAt`
- `unlockSource`
- `isEquipped`

## 6.17 challenges

Campos:

- `_id`
- `title`
- `description`
- `type`
- `areaType`
- `creatorUserId`
- `startDate`
- `endDate`
- `xpReward`
- `coinReward`
- `status`
- `createdByAI`

Tipos:

- `personal`
- `friend`
- `weekly`
- `premium`

## 6.18 challengeParticipants

Campos:

- `_id`
- `challengeId`
- `userId`
- `status`
- `progress`
- `joinedAt`
- `completedAt`

## 6.19 friendships

Campos:

- `_id`
- `requesterUserId`
- `receiverUserId`
- `status`
- `createdAt`
- `updatedAt`

Estados:

- `pending`
- `accepted`
- `rejected`
- `blocked`

## 6.20 subscriptions

Campos:

- `_id`
- `userId`
- `plan`
- `status`
- `provider`
- `providerCustomerId`
- `providerSubscriptionId`
- `currentPeriodStart`
- `currentPeriodEnd`
- `updatedAt`

Planes:

- `free`
- `pro`
- `max`

## 6.21 aiUsage

Campos:

- `_id`
- `userId`
- `actionType`
- `modelUsed`
- `inputTokenEstimate`
- `outputTokenEstimate`
- `costEstimate`
- `createdAt`

Acciones:

- `plan_generation`
- `plan_regeneration`
- `morning_checkin`
- `night_reflection`
- `coach_message`
- `weekly_summary`
- `challenge_generation`
- `speech_to_text`

## 7. Entitlements por plan

## 7.1 Tabla base

| Feature | Free | Pro | Max |
|---|---:|---:|---:|
| Objetivos activos | 2 | 8 | 20 |
| Conversaciones IA al mes | 20 cortas | 30 completas | 100 completas |
| Regeneraciones | 1 por objetivo | 10 al mes | Uso amplio |
| Coins por semana | 150 | 500 | 1200 |
| Retos personales | 1 por semana | Ilimitados razonables | Avanzados |
| Retos con amigos | No o prueba | Si | Avanzados |
| Avatar | Basico | Avanzado | Premium |
| Pet | Basico | Avanzado | Premium |
| Historial | Limitado | Extendido | Completo |
| Resumen semanal | Simple | Detallado | Avanzado |

## 7.2 Funcion `getEntitlements(userId)`

Debe devolver:

```json
{
  "plan": "pro",
  "activeGoalLimit": 8,
  "monthlyAiConversationLimit": 30,
  "monthlyRegenerationLimit": 10,
  "weeklyCoinCap": 500,
  "friendChallengesEnabled": true,
  "premiumAvatarEnabled": true,
  "premiumPetEnabled": true,
  "advancedAnalyticsEnabled": false
}
```

## 8. Flujos principales

## 8.1 Onboarding y generacion de plan

```mermaid
sequenceDiagram
  participant U as User
  participant App as Mobile App
  participant API as Convex Backend
  participant AI as AI Service
  participant DB as Database

  U->>App: Select areas and describe goal
  App->>API: submitOnboardingGoal()
  API->>API: validate subscription and limits
  API->>AI: generatePlan(context)
  AI-->>API: structured plan
  API->>DB: save goal, milestones, missions
  API-->>App: return plan preview
  U->>App: accept plan
  App->>API: activatePlan()
  API->>DB: mark missions active
  API-->>App: home state
```

## 8.2 Completar mision

```mermaid
sequenceDiagram
  participant U as User
  participant App as Mobile App
  participant API as Convex Backend
  participant DB as Database

  U->>App: complete mission
  App->>API: completeMission(missionId)
  API->>DB: mark mission completed
  API->>API: calculate XP and coins
  API->>DB: create xpEvent and coinEvent
  API->>API: update streak and progress
  API->>API: check unlocks
  API-->>App: updated home and rewards
```

## 8.3 Check-in de manana

```mermaid
sequenceDiagram
  participant U as User
  participant App as Mobile App
  participant API as Convex Backend
  participant AI as AI Service

  U->>App: talks to pet
  App->>API: morningCheckIn(input)
  API->>API: build compact context
  API->>AI: suggest daily adjustment
  AI-->>API: suggested changes
  API-->>App: changes pending confirmation
  U->>App: confirms
  App->>API: applyMissionAdjustments()
```

## 8.4 Reflexion nocturna

```mermaid
sequenceDiagram
  participant U as User
  participant App as Mobile App
  participant API as Convex Backend
  participant AI as AI Service

  U->>App: tells pet what happened
  App->>API: nightReflection(input)
  API->>AI: analyze reflection with mission context
  AI-->>API: completed mission suggestions and summary
  API-->>App: pending updates
  U->>App: confirms completed/moved missions
  App->>API: applyReflectionUpdates()
```

## 9. Backend functions/actions

Nombres orientativos.

## 9.1 Auth/Profile

- `createProfile`
- `updateProfile`
- `getProfile`
- `completeOnboarding`

## 9.2 Goals

- `createGoal`
- `updateGoal`
- `pauseGoal`
- `completeGoal`
- `deleteGoal`
- `getActiveGoals`

## 9.3 Plans

- `generateInitialPlan`
- `regeneratePlan`
- `previewPlan`
- `activatePlan`

## 9.4 Missions

- `getTodayMissions`
- `completeMission`
- `postponeMission`
- `moveMission`
- `deleteMission`
- `createManualMission`
- `applyMissionAdjustments`

## 9.5 Coach IA

- `sendCoachMessage`
- `morningCheckIn`
- `nightReflection`
- `generateWeeklySummary`

## 9.6 Gamification

- `awardXp`
- `awardCoins`
- `spendCoins`
- `updateStreak`
- `calculateLevel`
- `checkUnlocks`
- `getProgressOverview`

## 9.7 Avatar/Pet

- `getAvatarState`
- `updateAvatarState`
- `equipAvatarItem`
- `getPetState`
- `updatePetState`
- `equipPetItem`
- `getCatalog`
- `getInventory`

## 9.8 Social

- `sendFriendRequest`
- `acceptFriendRequest`
- `removeFriend`
- `getFriends`
- `createFriendChallenge`
- `joinChallenge`
- `getLeaderboard`

## 9.9 Subscriptions

- `getSubscription`
- `syncSubscription`
- `getEntitlements`
- `validateFeatureAccess`

## 10. IA design

## 10.1 Contexto compacto

Cada llamada de IA debe recibir solo lo necesario.

Contexto para Coach:

```json
{
  "user": {
    "name": "Luis",
    "timezone": "America/Tegucigalpa",
    "intensityLevel": "balanced"
  },
  "progress": {
    "level": 4,
    "currentStreak": 6,
    "totalXp": 640,
    "coinBalance": 130
  },
  "activeGoals": [],
  "todayMissions": [],
  "recentReflectionsSummary": "User has been consistent with fitness but postpones content creation.",
  "subscription": {
    "plan": "free",
    "limitsRemaining": {}
  }
}
```

## 10.2 Salida estructurada para planes

La IA debe responder con JSON valido.

Ejemplo:

```json
{
  "goal": {
    "title": "Crear una rutina constante de ejercicio",
    "description": "Entrenar de forma sostenible durante el mes"
  },
  "monthlyMilestone": {
    "title": "Completar 12 entrenamientos este mes"
  },
  "weeklyMilestone": {
    "title": "Completar 3 entrenamientos esta semana"
  },
  "missions": [
    {
      "title": "Caminar 20 minutos",
      "estimatedMinutes": 20,
      "difficulty": "easy",
      "importance": "medium",
      "xpReward": 20,
      "coinReward": 4
    }
  ]
}
```

## 10.3 Salida estructurada para reflexion

```json
{
  "summary": "The user completed the workout but postponed content work.",
  "completedMissionIds": [],
  "missionsToMove": [],
  "suggestedNewMissions": [],
  "petMessage": "Hoy si avanzaste. Manana hacemos el contenido mas pequeno."
}
```

## 10.4 Personalidad del pet

El pet debe sonar:

- Cercano.
- Claro.
- Positivo.
- Poco dramatico.
- No culpabilizante.
- Practico.

No debe sonar:

- Como chatbot generico.
- Como terapeuta clinico.
- Como jefe.
- Como lista de productividad.

## 11. Gamification Engine

## 11.1 XP

XP se calcula en backend.

Formula simple inicial:

```text
xp = baseXpByDifficulty + importanceBonus
```

Ejemplo:

- Easy: 10 XP.
- Medium: 25 XP.
- Hard: 50 XP.
- Importance bonus: 0, 5 o 10.

## 11.2 Coins

Coins se calculan en backend y respetan cap semanal por plan.

Ejemplo:

```text
coinsEarned = min(rawCoins, remainingWeeklyCoinCap)
```

## 11.3 Rachas

Una racha se mantiene si el usuario hace al menos una actividad valida en su dia local.

Actividades validas:

- Completar mision.
- Check-in.
- Reflexion.
- Completar reto.

## 11.4 Desbloqueos

Al cambiar XP, nivel, racha o retos, ejecutar:

```text
checkUnlocks(userId)
```

Debe revisar:

- Items por nivel.
- Items por racha.
- Items por reto.
- Items por meta.
- Items por plan.

## 12. Home state

El frontend debe poder pedir un estado compacto para Home.

Ejemplo:

```json
{
  "pet": {},
  "avatar": {},
  "progress": {
    "level": 4,
    "xpToNextLevel": 80,
    "currentStreak": 6,
    "coinBalance": 130
  },
  "mainGoal": {
    "title": "Mejorar condicion fisica",
    "progressPercent": 42
  },
  "missions": [],
  "nextReward": {},
  "petMessage": "Hoy avanzamos con 3 pequenos pasos."
}
```

## 13. Seguridad

## 13.1 Reglas

- El cliente no puede modificar XP directamente.
- El cliente no puede modificar coins directamente.
- El cliente no puede equipar items premium sin validacion backend.
- El cliente no puede cambiar plan manualmente.
- El cliente no puede saltar limites de IA.
- Todas las mutations deben validar `userId`.

## 13.2 Privacidad

Datos sensibles:

- Objetivos personales.
- Reflexiones.
- Conversaciones.
- Estado emocional.

Reglas:

- No mostrar datos privados en social.
- Permitir perfil privado.
- Permitir eliminar cuenta.
- No usar reflexiones en leaderboards.

## 14. Control de costos de IA

## 14.1 Estrategias

- Limites por plan.
- Contexto resumido.
- Respuestas cortas por defecto.
- Salidas JSON para tareas.
- No usar IA para calculos simples.
- Cachear resumenes.
- Guardar resumen de conversacion.
- Usar modelos economicos para conversaciones simples.
- Usar modelos mas fuertes solo para planificacion compleja.

## 14.2 AI usage guard

Antes de cada llamada:

1. Obtener entitlements.
2. Revisar uso del periodo.
3. Revisar tipo de accion.
4. Permitir, reducir o bloquear.
5. Registrar uso.

## 15. Notificaciones

## 15.1 Tipos

- Morning check-in.
- Night reflection.
- Mission reminder.
- Streak risk.
- Reward unlocked.
- Weekly review.
- Friend challenge.

## 15.2 Reglas

- Respetar zona horaria.
- Permitir apagar notificaciones.
- Evitar spam.
- Maximo 2-3 notificaciones diarias por defecto.

## 16. Analitica

Eventos clave:

- `signup_started`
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
- `avatar_customized`
- `pet_customized`
- `morning_checkin_completed`
- `night_reflection_completed`
- `paywall_viewed`
- `subscription_started`
- `friend_added`
- `challenge_started`

Metricas:

- Activacion.
- Retencion D1.
- Retencion D7.
- Misiones completadas por usuario.
- Uso de IA por usuario.
- Conversion Free a Pro.
- Conversion Pro a Max.
- Items desbloqueados.
- Uso de pet chat.

## 17. Estados de error

La app debe manejar:

- IA no responde.
- Limite de IA alcanzado.
- Pago fallido.
- Sin internet.
- Notificaciones no permitidas.
- Plan no pudo generarse.
- Mision no pudo completarse.
- Item premium no disponible.

Mensajes deben ser claros y no tecnicos.

## 18. Roadmap tecnico recomendado

## Fase 1 - Base

- Expo app.
- Convex setup.
- Auth.
- Perfil.
- Onboarding.
- Datos base.

## Fase 2 - IA y planes

- AIService.
- Generacion de plan.
- Mission Engine.
- Activacion de plan.

## Fase 3 - Home pet-first

- Home state.
- Pet UI.
- Misiones visuales.
- Completar/mover misiones.

## Fase 4 - Gamificacion

- XP.
- Coins.
- Niveles.
- Rachas.
- Rewards.

## Fase 5 - Avatar y pet

- Catalogo.
- Inventario.
- Equipar items.
- Evoluciones.

## Fase 6 - Suscripciones

- RevenueCat.
- Entitlements.
- Paywall.
- Limites.

## Fase 7 - Social

- Amigos.
- Retos.
- Leaderboard simple.

## Fase 8 - Pulido

- Notificaciones.
- Analitica.
- Estados vacios.
- Errores.
- Animaciones.

## 19. Decisiones abiertas

Pendiente definir:

- Nombre final del pet.
- Cuantos tipos de pet iniciales.
- Cuantas formas de avatar no humano iniciales.
- Si Friends entra completo en MVP o solo prototipo.
- Limites finales de IA segun costo real.
- Modelo visual final del catalogo.
- Si coins se pueden gastar o solo desbloquear items.
- Si hay tienda interna desde MVP.

## 20. Recomendacion final

La arquitectura debe proteger la idea central:

**Evo AI no es una lista de tareas con IA. Es un companion gamificado que coordina misiones y hace visible la evolucion del usuario.**

Cada decision tecnica debe apoyar eso:

- Home pet-first.
- Misiones pequenas.
- IA contextual.
- XP y coins claros.
- Avatar no humano.
- Pet expresivo.
- Limites por plan controlados desde backend.
