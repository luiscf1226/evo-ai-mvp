# Proceso de release

## Versionado

- `app.json` → `expo.version` = versión comercial (`1.0.0`). Increméntala tú mismo antes de cualquier release que los usuarios vayan a notar (funcionalidades nuevas, correcciones, actualización del listado en la tienda). Semver: patch para correcciones, minor para funcionalidades, major para cambios incompatibles/reescrituras.
- Los números de build (`ios.buildNumber`, `android.versionCode`) **no** se gestionan a mano. `eas.json` define `"appVersionSource": "remote"` y cada perfil de build tiene `"autoIncrement": true`, así que EAS los incrementa automáticamente en cada build. Ignora los valores estáticos en `app.json`.
- Todo cambio en `main` que deba publicarse: incrementa `expo.version` en el mismo PR, haz commit, mergea, y luego ejecuta el workflow de release (abajo).

## Cómo publicar un build

Todos los builds/envíos se ejecutan mediante **GitHub Actions → "Release build"** (`.github/workflows/release.yml`), disparado manualmente:

```
gh workflow run release.yml -f target=all -f submit=true
```

- `target`: `ios` | `android-play` | `android-apk` | `all`
- `submit=false` solo genera el build, permite inspeccionarlo antes de publicarlo
- `submit=true` también lo publica en TestFlight / pista de Play / GitHub Release (APK)

Los builds de Android se ejecutan **localmente en el runner de CI** (`eas build --local`), no en la cola en la nube de EAS — así no se consumen los créditos mensuales de build de Android del plan gratuito de EAS (que se agotaron en 2026). iOS sigue usando el servicio de build en la nube de EAS.

## Llegar a producción en iOS (App Store)

1. Incrementa `expo.version`, mergea a `main`.
2. Ejecuta `release.yml` con `target=ios submit=true` → sube a App Store Connect, llega a TestFlight (~5–30 min de procesamiento).
3. En App Store Connect (appleTeamId `W6X2AU66BG`, app id `6801947418`):
   - Completa/verifica el listado de la tienda: capturas de pantalla, descripción, etiqueta de privacidad, URL de soporte.
   - En la pestaña **App Store**, selecciona el nuevo build de TestFlight, responde el cumplimiento de exportación.
   - Envía a revisión. La revisión de Apple suele tardar de 1 a 3 días.
4. Una vez aprobado, publícalo manualmente o deja que se publique automáticamente según el tipo de release que hayas elegido.

Configuración inicial (ya hecha aquí, solo como referencia): registro de la app creado en App Store Connect, certificados/perfil de firma guardados como secretos de GitHub (`IOS_DIST_CERT_P12_BASE64`, etc.), clave de API de ASC configurada en `eas.json`.

## Llegar a producción en Android (Play Store)

1. Incrementa `expo.version`, mergea a `main`.
2. Ejecuta `release.yml` con `target=android-play submit=true` → envía a la pista configurada en `eas.json` (`submit.android.track`, actualmente `internal`).
3. En Play Console:
   - Completa el listado de la tienda, el cuestionario de clasificación de contenido, el formulario de seguridad de datos, el público objetivo y la declaración de anuncios, la política de privacidad — requeridos antes de que cualquier pista pueda pasar a producción.
   - **Las cuentas de desarrollador nuevas deben ejecutar una pista de pruebas cerradas con ≥12 testers inscritos durante 14 días continuos** antes de que Google permita una release de producción. Si aún no se cumple, promueve primero el build interno a una pista de **Pruebas cerradas**, consigue testers y espera los 14 días.
   - Una vez que sea elegible, promueve la release ya probada desde Play Console (Release → Producción → "Promover release") en lugar de volver a enviarla — esto reutiliza el build ya revisado.
4. La revisión de Google tras enviar a producción suele tardar de horas a unos pocos días.

Para saltarte Play por completo y entregarle a alguien un archivo instalable, usa `target=android-apk submit=true` — genera un APK firmado con el keystore de producción y lo publica como GitHub Release (no se distribuye a través de Play).

## Actualizaciones OTA (sin revisión de tienda)

Para cambios que solo afectan al JS y no tocan código nativo, `.github/workflows/ota-update.yml` publica una EAS Update en el canal correspondiente en lugar de un build completo para la tienda — mucho más rápido, sin espera de revisión. Úsalo para correcciones de copy/lógica/UI; usa un build de release completo cuando cambien dependencias nativas, permisos o `app.json`/`eas.json`.

## Secretos requeridos (ya configurados, listados como referencia)

`EXPO_TOKEN`, `IOS_DIST_CERT_P12_BASE64`, `IOS_DIST_CERT_PASSWORD`, `IOS_PROVISIONING_PROFILE_BASE64`, `IOS_ASC_API_KEY_P8_BASE64`, `GOOGLE_SERVICE_ACCOUNT_JSON`.
