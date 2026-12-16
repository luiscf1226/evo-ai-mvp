# Prioridades de retención — diciembre 2026

Alcance: solo la app Evo AI (Expo + Convex). Fuera de alcance: `apps/whatsapp-demo` y `apps/landing`.
Enfoque: misiones, XP, rachas y la mascota (Orbit).

## Estado de partida (13 dic 2026)

- `main` en `6e2a3f1` (merge #178). Sin actividad desde el 23 nov 2026.
- `npm run lint`, `npm run typecheck`, `npm run convex:typecheck`, `npm run format:check` y
  `npx jest --runInBand` (79 suites, 538 tests) pasan en verde. **No falla nada en la base.**
- `HANDOFF.md` y `baton.md` están desactualizados: hablan de los PR #64 y #145, que ya se mergearon.
  `QA_CHECKLIST_DRAFT.md` (agosto) sigue con las demos manuales de iOS/Android en `NOT RUN`.
- Issues abiertos: #171 (rechazo de App Store: guías 2.2 y 2.1(a)), #162 (epic de UX de Orbit),
  #156 (Google sign-in) y #131 (TestFlight). Ninguno trata de retención. El badge `BETA` de #171 ya no
  está en `welcome.tsx`. Siguen pendientes las credenciales de reviewer, la prueba en iPad y RevenueCat.
- No hay PRs abiertos.

## Cómo se ordenó

Orden = impacto en retención (1–5) / esfuerzo (S ≈ ≤1 día, M ≈ 2–3 días, L ≈ 1 semana+).
Pesa más lo que el usuario ve todos los días (Home y Progreso) y lo que le hace sentir que la
app "le mintió" o que "no pasa nada".

| #   | Ítem                                                                            | Impacto | Esfuerzo | Estado               |
| --- | ------------------------------------------------------------------------------- | ------- | -------- | -------------------- |
| 1   | La racha caducada se sigue mostrando, se reinicia en DST y genera avisos falsos | 5       | S        | **Hecho en este PR** |
| 2   | El check-in de mañana no mantiene la racha (contradice la spec §11.3)           | 4       | S        | Pendiente            |
| 3   | El XP semanal y el mensual se quedan congelados en Progreso                     | 4       | S        | Pendiente            |
| 4   | Las misiones pendientes de días anteriores desaparecen de Home                  | 5       | M        | Pendiente            |
| 5   | Orbit no reacciona a la actividad: el ánimo y la evolución nunca cambian        | 5       | M        | Pendiente            |
| 6   | El aviso de "racha en riesgo" solo sale si hay una misión fácil                 | 3       | S        | Pendiente            |
| 7   | Comunicar el estado de la racha (en riesgo, perdida, récord) en Home            | 3       | S–M      | Pendiente            |
| 8   | Las métricas de admin cuentan rachas caducadas                                  | 2       | S        | Pendiente            |
| 9   | Protector de racha con monedas (hoy las monedas no se pueden gastar)            | 4       | L        | Requiere diseño      |

---

## 1. La racha caducada se sigue mostrando, se reinicia en DST y genera avisos falsos ✅

**Por qué.** `userProgress.currentStreak` solo se reescribe en la siguiente actividad
(`updateStreakForUser`). Si el usuario deja de usar la app 5 días, Home, Progreso, Amigos y el mensaje
de Orbit le siguen diciendo "Llevas 6 días avanzando". Cuando vuelve y completa una misión, el número
cae de golpe a 1, justo en el momento en que más se le quiere retener. Además:

- `updateStreakForUser` calculaba "ayer" como `todayStart - 24h`. En las zonas con horario de verano,
  el día del cambio dura 23 o 25 horas, así que la racha se reiniciaba a 1 dos veces al año aunque el
  usuario no fallara ningún día.
- El aviso push `streak_risk` salía para rachas ya perdidas ("no pierdas tu racha" cuando ya la
  perdió) y también para rachas que el usuario ya había asegurado ese día.
- El progreso de las recompensas por racha (`pet-steady-star-streak-3`) contaba la racha caducada.

**Archivos.** `convex/services/gamificationService.ts` (`getEffectiveStreak`,
`getPreviousLocalDayStart`, `updateStreakForUser`, `getUserProgressSummary`),
`convex/services/rewardService.ts` (`getUnlockSnapshot`), `convex/home.ts`, `convex/friends.ts`,
`convex/notifications.ts` (`listReminderCandidates`).

**Cómo se prueba.** `convex/tests/streak.test.ts` (15 casos): la función pura con
hoy/ayer/día perdido y los dos cambios de horario de Nueva York de 2026. A nivel backend, Home, Progreso,
`getUserProgress`, el inventario de recompensas y la lista de amigos muestran 0 cuando la racha caducó
y el valor guardado cuando sigue viva. La racha vuelve a 1 tras días perdidos y sube a pesar del
cambio de horario. El aviso `streak_risk` sale solo con la racha viva y sin actividad hoy.
Prueba manual: un usuario con `lastActivityDate` de hace 3 días ve "0d" en Home y en Progreso.

## 2. El check-in de mañana no mantiene la racha

**Por qué.** La spec (`system_design_evo_ai.md` §11.3) dice que un check-in cuenta como actividad
válida. `applyMissionAdjustments` (el paso que cierra el check-in de mañana) da 5 XP pero nunca llama a `updateStreakForUser`. La reflexión de
noche y los retos sí la llaman. Un usuario que solo hace el check-in de mañana pierde la racha
aunque abra la app todos los días.

**Archivos.** `convex/checkIns.ts` (`applyMissionAdjustments`, al final del handler que llama a `awardXpForUser` con
`sourceType: 'checkin'`, ~línea 585). Opcional: devolver `currentStreak` en el resultado y mostrarlo
en `app/(tabs)/morning-checkin.tsx`.

**Cómo se prueba.** Un test de Convex: finalizar el check-in deja `currentStreak = 1` y
`lastActivityDate` en ese momento. Si se finaliza dos veces el mismo día, la racha no cambia.
En `convex/tests/journey.test.ts`, verificar la racha después del paso de la mañana.

## 3. El XP semanal y el mensual se quedan congelados en Progreso

**Por qué.** `weeklyXp` y `monthlyXp` se guardan en `userProgress` y solo se recalculan cuando se gana
XP. El lunes, la tarjeta "XP semanal" de Progreso sigue mostrando el total de la semana anterior hasta
la primera misión. El push `weekly_summary` del domingo lleva al usuario a esa pantalla, así que el
dato incorrecto se ve justo ahí. Los retos ya lo calculan bien desde `xpEvents` (`challenges.ts`
~519).

**Archivos.** `convex/services/gamificationService.ts` (`getUserProgressSummary`: calcular desde
`xpEvents` con el índice `by_userId_and_createdAt`), `convex/progress.ts:117` y
`app/(tabs)/progress.tsx:119`.

**Cómo se prueba.** Un test de Convex con `xpEvents` de la semana pasada: `getProgressOverview` en la
semana actual devuelve `weeklyXp = 0`. Con un evento de hoy, devuelve ese valor. También hay que
cubrir el borde de inicio de semana en la zona horaria del usuario.

## 4. Las misiones pendientes de días anteriores desaparecen de Home

**Por qué.** `getTodayMissionState` (`convex/home.ts` ~128) solo lee las misiones con `date` de hoy.
Ningún cron ni mutación mueve las misiones `active_today`/`pending` no hechas. Si el usuario
falla un día, sus misiones desaparecen sin aviso y Home puede decirle "No tienes misiones para hoy".
Así se pierde lo que planeó y el siguiente paso deja de ser obvio. Ya existe `moveMission`, así que la
acción "pasar a hoy" está casi lista.

**Archivos.** `convex/home.ts` (agregar `overdueMissions`, limitado a unas 5),
`convex/missions.ts` (`moveMission`, o una mutación `rollOverdueToToday`),
`app/(tabs)/index.tsx` y `components/missions/*` (una sección compacta "Pendientes de ayer" con
"Hacer hoy" y "Descartar").

**Cómo se prueba.** Un test de Convex: una misión de ayer `active_today` aparece en
`overdueMissions` y no en `missions`. Después de `moveMission`, aparece en las de hoy con
`status: 'active_today'`. Las completadas y archivadas no aparecen. Un test de UI en `tests/app/tabs`:
la sección se ve solo cuando hay vencidas.

## 5. Orbit no reacciona a la actividad: el ánimo y la evolución nunca cambian

**Por qué.** Orbit es el centro de la experiencia, pero `petStates.mood` solo se escribe al activar el
plan (`planActivation.ts:161`). `evolutionStage` de la mascota y del avatar se queda en 1 para
siempre (solo se escribe en `users.ts` al crear la cuenta), y nadie escribe `lastReaction`. Subir de
nivel o mantener una racha no cambia nada visible en Orbit, y ese es el bucle de recompensa principal
del producto.

**Archivos.** `convex/missions.ts` (`completeMissionForUser`: poner `mood: 'proud'` y un
`lastReaction` breve), `convex/services/gamificationService.ts` (una función pura
`evolutionStageForLevel`), `convex/home.ts` (ánimo `concerned` cuando la racha caducó, usando
`getEffectiveStreak` del ítem 1), `lib/pet/orbit-mood.ts` y `components/pet/*`.

**Cómo se prueba.** Tests de Convex: al completar una misión, la mascota queda en `mood: 'proud'` y
con `lastReaction`. Al cruzar los niveles 5 y 10, `evolutionStage` sube una sola vez (es idempotente).
Un test unitario en `tests/lib/orbit-mood.test.ts` cubre la nueva correspondencia de ánimos.
Prueba manual: completar una misión en la web y ver la celebración de Orbit.

## 6. El aviso de "racha en riesgo" solo sale si hay una misión fácil

**Por qué.** `hasEasyActionRemaining` exige una misión `difficulty: 'easy'` pendiente hoy. Si las
misiones del usuario son de dificultad media, o no tiene ninguna, nunca recibe el aviso, aunque la
reflexión de noche también salva la racha.

**Archivos.** `convex/notifications.ts` (`hasEasyActionRemaining`, `reminderCopy.streak_risk` y
`routeByType`). Cuando no queda ninguna misión, el aviso puede llevar a `night-reflection`.

**Cómo se prueba.** Tests de `listReminderCandidates`: con la racha viva y solo misiones medias
sale el aviso; sin misiones, sale con la ruta a la reflexión; con actividad hoy, no sale (ya cubierto
en el ítem 1).

## 7. Comunicar el estado de la racha (en riesgo, perdida, récord) en Home

**Por qué.** Tras el ítem 1, la racha caducada se ve como "0d" sin explicación. Un mensaje compasivo
de Orbit ("Empezamos de nuevo — tu récord es 6 días") y un indicador "en riesgo" (racha viva, sin
actividad hoy) convierten la pérdida en motivo para volver. `getEffectiveStreak` ya da `isAlive`
y `activeToday`.

**Archivos.** `convex/home.ts` (`buildPetMessage` y un campo `streakStatus`) y
`app/(tabs)/index.tsx:351`.

**Cómo se prueba.** Tests de `getHomeState` para cada estado y test de UI del indicador.

## 8. Las métricas de admin cuentan rachas caducadas

**Por qué.** `adminAdapter.ts:286` agrupa por `row.currentStreak` sin comprobar si la racha caducó, así
que el dashboard infla la retención y las decisiones de producto se toman con un dato falso.

**Archivos.** `convex/adminAdapter.ts`. Hay que usar `getEffectiveStreak` con la zona horaria de
cada perfil.

**Cómo se prueba.** Extender `convex/tests/adminAdapter.test.ts` con un usuario de racha caducada,
que debe caer en el grupo 0.

## 9. Protector de racha con monedas

**Por qué.** Hoy las monedas solo se acumulan. `requirementProgress` devuelve `met: false` para
`coins` y no hay ninguna mutación para comprar. Un protector de racha que cueste monedas y cubra un día
perdido es la palanca de retención más probada en apps de hábitos, y le da sentido a la moneda.

**Archivos.** `convex/schema.ts` (`streakFreezes` o un campo en `userProgress`),
`convex/services/gamificationService.ts` (consumirlo en `updateStreakForUser` y en
`getEffectiveStreak`), `convex/services/rewardService.ts`, `convex/customization.ts` y
`app/(tabs)/customization.tsx`.

**Cómo se prueba.** Tests de backend: comprar descuenta monedas una sola vez (idempotente). Un día
perdido consume el protector y mantiene la racha; dos días perdidos la pierden. Requiere decisión de
producto (precio, máximo acumulable) antes de implementarlo.
