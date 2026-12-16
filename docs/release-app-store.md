# Release a producción y al App Store (iOS)

Este documento complementa `docs/RELEASE.md` (proceso general) y `docs/app-store-review-checklist.md`
(checklist de revisión). Aquí están los pasos exactos, en orden, para subir una versión a producción.

Datos fijos del proyecto:

| Cosa                    | Valor                                                                         |
| ----------------------- | ----------------------------------------------------------------------------- |
| Bundle id iOS           | `com.lcfapps.evoai`                                                           |
| App Store Connect app   | `6801947418` · Team `W6X2AU66BG`                                              |
| Proyecto EAS            | `@luiscf1226/evo-ai` (`8d1a7862-b0bb-48b5-930a-c48dad27b8a7`)                 |
| Convex prod             | `whimsical-oriole-670` (según #171)                                           |
| Canal EAS de producción | `production` (perfil `production` en `eas.json`)                              |
| `runtimeVersion`        | política `appVersion`: un OTA solo llega a builds con el mismo `expo.version` |

---

## 0. ¿Este cambio necesita build nuevo, OTA o solo Convex?

Hay que decidirlo antes de empezar:

| Qué cambió                                                                  | Qué hay que publicar                                                                             |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Solo `convex/**` (queries, mutations, crons)                                | **Solo deploy de Convex** (paso 2). Ni OTA ni tienda.                                            |
| JS/TS de la app (`app/`, `components/`, `lib/`) o assets, sin código nativo | Deploy de Convex (si aplica) y **EAS Update** (paso 7).                                          |
| `app.json`/`eas.json`, permisos, plugins, dependencias nativas, SDK de Expo | Deploy de Convex y **build nuevo + App Store** (pasos 3–6).                                      |
| Cambio de `expo.version`                                                    | Build nuevo obligatorio: el OTA ya no llega a los builds viejos (`runtimeVersion = appVersion`). |

### El cambio de este PR (ítem #1: expiración de la racha)

Solo cambian archivos de `convex/` (más tests y docs). **Basta con desplegar Convex a prod.** No hace
falta EAS Update ni pasar por la tienda. La app instalada ya pinta `currentStreak` tal como lo devuelve
el backend, así que en cuanto Convex se despliega todos los usuarios, en todas las versiones
instaladas, ven la racha corregida. Tampoco cambia el esquema (`convex/schema.ts`), así que no hay
migración.

### La alineación de dependencias de Expo (también en este PR)

El PR sube 21 paquetes `expo-*` (`expo` 57.0.14 → 57.0.34, entre otros), `react-native` 0.86.2 →
0.86.3, `jest-expo` y `eslint-config-expo` a las versiones patch que pide el SDK 57. No cambia de
SDK ni toca `app.json`. Consecuencias:

- **El arreglo de la racha sigue necesitando solo el deploy de Convex.**
- Varios de esos paquetes llevan código nativo y `runtimeVersion` sigue igual (`1.0.0`). **No publiques un
  EAS Update desde este commit (o posteriores) a builds hechos antes de él**: llevaría JS compilado
  contra módulos nativos más nuevos que los del binario instalado. El siguiente cambio de cliente
  debe salir con build nuevo (pasos 3–6), idealmente con `expo.version` subida a `1.0.1` para que el
  `runtimeVersion` separe los builds viejos de los nuevos.

> Ojo: `.github/workflows/deploy-convex.yml` despliega Convex a prod **automáticamente** cuando
> "Backend and Database CI" o "Frontend CI" terminan en verde sobre `main`. Mergear este PR equivale a
> desplegarlo.

---

## 1. Preflight (local, en la rama ya mergeada en `main`)

```bash
git checkout main && git pull
npm ci
npm run check          # typecheck app+convex, lint, prettier, jest, landing
npm run ci:backend     # convex dev --once, _generated limpio y scripts verify (necesita deployment de dev)
npm run security:secrets
npx expo-doctor        # revisar avisos nuevos; los de versión patch de Expo son preexistentes
```

Todo tiene que pasar. Si `convex/_generated` cambia, hay que commitearlo antes de seguir (nunca a mano:
`npm run convex:once`).

## 2. Deploy de Convex a producción

Opción A, recomendada: dejar que corra `Deploy Convex` al mergear a `main`, o lanzarlo a mano:

```bash
gh workflow run deploy-convex.yml
gh run watch $(gh run list --workflow=deploy-convex.yml --limit 1 --json databaseId --jq '.[0].databaseId')
```

Opción B, local, solo si CI no está disponible:

```bash
CONVEX_DEPLOY_KEY=<clave de prod> npx convex deploy
```

Verificación después del deploy:

```bash
npx convex run health:healthCheck --prod
npx convex run gamification:verifyGamificationCases --prod
npx convex logs --prod      # mirar errores durante unos minutos
```

Además: en el dashboard de Convex (prod), revisar que el plan no esté por encima del límite. Por eso
se deshabilitaron los proyectos en septiembre (#171).

**Rollback:** revertir el commit en `main` y volver a desplegar. Como este cambio no toca el esquema,
el rollback es inmediato.

> Para el ítem #1 el release termina aquí. Los pasos 3–6 son para cuando haga falta binario nuevo.

## 3. Versión y buildNumber

- `app.json` → `expo.version`: subirla a mano en el mismo PR (semver: patch para correcciones, minor
  para funcionalidades). Ejemplo: `1.0.0` → `1.0.1`.
- `ios.buildNumber` y `android.versionCode`: **no se tocan a mano**. `eas.json` tiene
  `"appVersionSource": "remote"` y el perfil `production` tiene `"autoIncrement": true`. EAS guarda
  el contador y lo sube en cada build, así que el `"buildNumber": "1"` de `app.json` se ignora.
  Para ver o corregir el contador remoto:

  ```bash
  eas build:version:get -p ios
  eas build:version:set -p ios     # solo si App Store Connect rechaza el número por duplicado
  ```

Cada versión nueva (`expo.version`) necesita un registro de versión nuevo en App Store Connect
(paso 5). Apple rechaza subir un build a una versión ya aprobada.

## 4. Build de producción iOS

Opción A, recomendada: el workflow de GitHub reconstruye las credenciales desde los secretos.

```bash
npm run release:ios            # = gh workflow run release.yml -f target=ios -f submit=true
npm run release:watch
```

Opción B, local, equivalente a lo que hace el workflow. El perfil usa `credentialsSource: local`, así
que hace falta `credentials.json`, el `.p12`, el `.mobileprovision` y `credentials/AuthKey_5ZPPKU47L8.p8`
en la raíz. Nunca se commitean.

```bash
npm i -g eas-cli
eas login
eas build --platform ios --profile production
```

Al terminar, EAS imprime el link del build y el número asignado (ej. `1.0.1 (10)`).

Antes de lanzar el build, revisar las variables de EAS del entorno `production`:

```bash
eas env:list --environment production
```

Tiene que estar `EXPO_PUBLIC_CONVEX_URL` apuntando a prod. Si las compras están activas, también
`EXPO_PUBLIC_REVENUECAT_IOS_API_KEY`. Si se usa Sign in with Apple, `EXPO_PUBLIC_APPLE_AUTH_ENABLED=true`
(ver #171: o se configura completo o se quita `usesAppleSignIn`).

## 5. Submit a App Store Connect

Si se usó `npm run release:ios` con `submit=true`, el submit ya está hecho (`--auto-submit`). Si no:

```bash
eas submit --platform ios --profile production --latest
# o un build concreto:
eas submit --platform ios --profile production --id <BUILD_ID>
```

Usa la API key de ASC configurada en `eas.json` (`ascApiKeyId 5ZPPKU47L8`). Apple procesa el build
en 5–30 min y luego aparece en TestFlight.

## 6. Qué revisar en App Store Connect

1. **TestFlight**: el build aparece como "Ready to Test". Instalarlo en un iPhone **y en un iPad**
   (Apple revisa en iPad aunque `supportsTablet` sea `false`) con la cuenta de reviewer. Recorrer
   login, onboarding, Home, completar una misión, Progreso, Perfil y borrar la cuenta.
2. **App Store → versión nueva** (`+` versión con el mismo número que `expo.version`):
   - "Novedades de esta versión" en español.
   - Seleccionar el build de TestFlight y contestar el cumplimiento de exportación. Como
     `usesNonExemptEncryption: false`, la respuesta es "No".
   - Capturas actualizadas si cambió la UI (iPhone 6.9" y 6.5").
3. **App Review Information**: marcar "Sign-in required" con las credenciales exactas de una cuenta
   de reviewer verificada (probada en el paso 1). En las notas: login con email y contraseña, sin OTP.
   Evo AI es un acompañante de crecimiento personal, no atención médica.
4. **App Privacy**: las etiquetas tienen que coincidir con PostHog y los datos de cuenta.
   **Privacy Policy URL** y **Support URL** tienen que responder.
5. **Suscripciones/IAP**: si el paywall está activo en este binario, adjuntar los IAP a la versión.
   Si no, confirmar que el paywall no se puede abrir en producción (#171, guía 2.2). No puede quedar
   ningún texto de "no disponible", "beta" ni "próximamente".
6. **Tipo de release**: manual (recomendado) o automática al aprobarse. Opcional: phased release
   de 7 días.
7. **Submit for Review**. Si es un reenvío tras rechazo, contestar en el hilo de Resolution Center
   qué se corrigió.

Después de la aprobación: publicar (si es manual), vigilar `npx convex logs --prod`, PostHog y los
crashes en Xcode Organizer y TestFlight durante 24–48 h.

## 7. EAS Update (OTA)

Solo sirve para cambios de JS/assets sobre un binario ya publicado con el **mismo** `expo.version`:

```bash
npm run ota:production         # = gh workflow run ota-update.yml -f channel=production
# local:
eas update --channel production --message "Corrige X"
```

- Llega la próxima vez que el usuario abre la app (en frío). No pasa por revisión de Apple, pero tiene
  que respetar la guía 2.5.2 (sin cambiar el propósito de la app).
- No sirve para permisos, plugins, módulos nativos, cambios en `app.json` ni subidas de versión.
- Rollback: `eas update:rollback` o volver a publicar el commit anterior en el canal.

Para el ítem #1 **no hace falta OTA** porque el cliente no cambió (ver paso 0). Después de la
alineación de dependencias de este PR, no publiques OTA a los builds anteriores. El próximo cambio de
cliente sale con build nuevo.
