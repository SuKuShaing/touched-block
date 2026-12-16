# Pendientes, riesgos e ideas

Estado al **15 dic 2026**.

## App de iPhone con EAS (14–15 dic 2026)

**Hecho en el código** (Claude): `apps/client/eas.json` (perfiles `development` y `production`, API de producción, número de build remoto), `.easignore` en la raíz, `app.json` (cifrado exento, manifiesto de privacidad, permiso de "Guardar imagen", `locales` es/en) y la lista [`publicar-app-store.md`](publicar-app-store.md). Comprobado sin Mac: `expo prebuild -p ios` en WSL (Info.plist, entitlements de Sign in with Apple, PrivacyInfo, InfoPlist.strings), bundle de iOS, `tsc` y tests; Android sin cambios (salvo dos `strings.xml` vacíos que `locales` hace escribir al prebuild de Android, sin efecto). Revisado por un verificador independiente (14 dic 2026): `eas.json` validado con `@expo/eas-json` 28.3.1, manifiesto de privacidad completo para las dependencias instaladas. Por qué: `historia-y-decisiones.md` (14 dic 2026).

**Hecho (15 dic 2026)**: app creada en App Store Connect ("Touched Block", Español (México), bundle ID `app.touchedblock`, SKU `touchedblock`, Apple ID 6847803101, ya como `ascAppId` en `eas.json`); `eas login` / `eas init` hechos: proyecto @sukushaing/touched-block, `projectId` y `owner` commiteados en `app.json`.

**Falta (dueño)**: resto de la fase A de `publicar-app-store.md`: lo siguiente es registrar el iPhone con `eas device:create` (con tiempo: Apple puede tardar 24–72 h), después **un** build de desarrollo y las pruebas en el iPhone con Metro desde Windows (fase B). Antes de publicar (dueño, en App Store Connect): cargar la ficha, las etiquetas de privacidad, el cuestionario de edad, la información para la revisión (misma cuenta de Google de revisión de Play, contraseña solo ahí) y la **declaración de comerciante de la UE** (DSA, como comerciante), todo preparado en [`app-store/`](app-store/); disponibilidad en todos los países **menos China continental**.

**Hecho (15 dic 2026, Claude)**: ficha de la App Store en [`app-store/`](app-store/): textos es-MX y en-US con conteos, etiquetas de privacidad sacadas del código, cuestionario de edad (4+), notas para el revisor y capturas de iPhone (6,1" obligatoria y 6,9"). Comprobado: eliminación de cuenta dentro de la app y Sign in with Apple en iOS están (sin bloqueos). **Versión decidida**: la próxima, en Android y iOS, es la **0.5.8** (`version` de `app.json` se sube antes del build de producción; en App Store Connect la versión 1.0 se cambia a 0.5.8). Las dos correcciones a la política de la landing (fotos en iPhone con "Guardar imagen" y el resumen que decía "se crea con Google") se publicaron el 15 dic 2026 (detalle en `app-store/privacidad-etiquetas.md`).

**Hecho (15 dic 2026)**: dependencias de SDK 58 al día antes del build de iOS: expo 58.1.3, react-native 0.88.2, expo-router 58.1.0, react-native-screens 4.31.0 y parches, con un override de `@react-native/metro-config` en `pnpm-workspace.yaml`. Verificado: tests, `expo export`, la web con Playwright y el emulador (build de desarrollo solo x86_64 con `--max-workers=2`, instalado como `app.touchedblock.dbg` junto a la app real: abre, partida completa, las 4 pestañas, recorrido "?" de la pantalla final, logcat sin FATAL/ANR). Detalle y motivo en `historia-y-decisiones.md` (15 dic 2026). **Ojo**: entra en la próxima versión de Android (la 0.5.7 enviada no lo trae); al compilarla, anotarlo en `CAMBIOS-PRUEBA-CERRADA.md` y probar el APK de release en el emulador.

**Hecho (15 dic 2026, Claude en el Chrome del dueño)**: ficha cargada en App Store Connect: subtítulos es-MX/en-US, idioma Inglés (EE. UU.) agregado, Juegos (Recreativos = Casual + Puzle), derechos de contenido ("contiene contenido de terceros y tengo los derechos"), clasificación por edad **4+** (Brasil A6, Corea ALL, Vietnam 00+), gratis en 174 países (sin China continental), privacidad (URLs es/en y 7 tipos de datos) **publicada**, versión cambiada a **0.5.8** con textos, URLs, copyright y 6 capturas de 6,1" por idioma, notas en inglés para el revisor, "Es necesario iniciar sesión" marcado y publicación manual. Detalle en `publicar-app-store.md`, fase C. **Falta (dueño, en la versión 0.5.8 → Información para la revisión)**: usuario y contraseña de la cuenta de Google de revisión, y nombre, apellidos, teléfono y correo de contacto; la declaración DSA; el build; y enviar a revisión.

**Riesgos**: `pnpm install` del monorepo en EAS (pnpm 12 fijado); lo que solo se ve en el iPhone (sonido, háptica, "Guardar imagen", logins nativos, zonas seguras); razones extra del manifiesto de privacidad que Apple pida por correo.

## Recorrido guiado de la pantalla final (14 dic 2026)

**Hecho en el código, sin commit ni despliegue** (`components/tour/`, `lib/resultsTour.ts`; ver `arquitectura.md`): reemplaza la tarjeta "¿Qué es esta barra?". Probado en la web con Playwright (390×844 y 360×740, español e inglés, invitado y con cuenta de desarrollo, movimiento reducido) y en el emulador `Pixel_Mi_Device` con un APK de prueba x86_64 (`TB_TEST_APK=1`): resaltados en su lugar, desplazamiento hasta "Tus partidas" y de vuelta al "?", Atrás salta y luego cierra, sin cierres de la app. Revisado y vuelto a probar por un verificador independiente (14 dic 2026, web 390×844 y 360×740 y emulador): corrigió el texto de la estrella en "Tus partidas", el retener las celebraciones sin cerrar su ventana, el cierre al cambiar de pestaña y el tope del desplazamiento en la web (`historia-y-decisiones.md`).

**Falta**:
1. Que el usuario lo pruebe y, si le gusta, publicarlo (push a `main` = despliegue de la web; la app, en la próxima versión).
2. Probarlo en un teléfono real (posiciones del resaltado con la barra de navegación del sistema y con TalkBack).

## Google Play: formularios, fichas y prueba cerrada (11 dic 2026)

**Hecho** (10 y 11 dic 2026): el dueño instaló la 0.5.5 **desde Play** (prueba interna, lista "Yo") en su teléfono y el login con Google funciona. En Play Console quedaron guardados los formularios de "Contenido de la app", la categoría (Juego › Arcade), el contacto y las fichas es-419 y en-US (detalle en `play-store/formularios.md`, "Estado en Play Console"). Creada la prueba cerrada "Prueba cerrada - Alpha" (0.5.5, todos los países, listas "Mis Beta Testers" con 17 y "Yo"). El 11 dic 2026 el dueño escribió la contraseña de la cuenta de revisión en Acceso a la app y envió los 18 cambios a revisión.

**Falta (dueño)**:
1. Esperar la aprobación de Google.
2. Pasar el enlace de inscripción `https://play.google.com/apps/testing/app.touchedblock` a los testers y mantener 12 o más inscritos durante 14 días seguidos (`publicar-play-store.md`, fase 7).
3. Pedir el acceso a producción (fase 8). Mientras tanto, anotar cada versión y cada comentario de los testers en [`../CAMBIOS-PRUEBA-CERRADA.md`](../CAMBIOS-PRUEBA-CERRADA.md) (también tiene las preguntas del cuestionario); se borra cuando Google apruebe producción.

**Versión 0.5.6** (`versionCode` 13, 11 dic 2026; barra de pestañas solo con íconos tras 5 visitas a cada una): APK y AAB compilados y comprobados (`entregas/touched-block-0.5.6.apk` y `.aab`; el AAB el 12 dic 2026, 63,5 MB; clave de subida, `versionCode` 13, API de producción; `despliegue.md`, sección 5). El 14 dic 2026 el dueño subió el AAB a "Prueba cerrada - Alpha" y Claude guardó la versión (`13 (0.5.6)`, notas es-419 y en-US, lanzamiento completo) y la **envió a revisión** (sin errores ni advertencias); Google la **aprobó** y quedó disponible para los testers el 14 dic 2026 a las 15:10. **Falta**: (Claude) probar el APK en el emulador (`adb install -r` encima de la 0.5.5).

**Versión 0.5.7** (`versionCode` 14, 14 dic 2026; recorrido guiado de la pantalla final y páginas legales en el idioma del juego): APK y AAB compilados y comprobados el 14 dic 2026 (`entregas/touched-block-0.5.7.apk` y `.aab`, 63,5 MB el AAB; clave de subida, `versionCode` 14, API de producción; `despliegue.md`, sección 5). Notas es-419 y en-US en `play-store/notas-de-version.md`. El 14 dic 2026 el dueño subió el AAB a "Prueba cerrada - Alpha" y Claude guardó la versión (`14 (0.5.7)`, notas es-419 y en-US, lanzamiento completo, la 13 en "No incluidos") y la **envió a revisión** (sin errores ni advertencias). **Falta**: la aprobación de Google. El APK se probó en el emulador el 14 dic 2026 (`despliegue.md`, sección 5).

**Cuenta de revisión** (`revision@touchedblock.app`): no cambiarle la contraseña al terminar la revisión, porque Google puede volver a revisar la app en cualquier momento y debe poder entrar. Mantenerla (y, si alguna vez cambia, actualizarla en Acceso a la app) y no reutilizarla en ningún otro sitio.

## Google Play: app creada y prueba interna (10 dic 2026)

App creada en Play Console (`Touched Block: toca y cuenta`, `app.touchedblock`, claves generadas por Google) y la **0.5.5** (`versionCode` 12) publicada en la prueba interna. Huellas de la clave de firma de apps anotadas en `despliegue.md`, sección 5, y sus tres SHA-1 registradas como clientes Android en Google Cloud (10 dic 2026, "Touched Block Android (Play 1/2/3)"). ~~**Falta**: instalar desde el enlace de la prueba interna en un teléfono y probar el login con Google~~ (hecho: 11 dic 2026). Sigue pendiente revisar en el teléfono la sesión y el idioma (`publicar-play-store.md`, fases 2 y 7).

## Versión en inglés (8 dic 2026)

**Hecho y desplegado** (web: 8 dic 2026, commit `d02034a`; revisado en producción con Playwright: `en-US` en inglés, `es-CL` en español, y el botón de Google de la web dice "Sign in with Google" en inglés e "Iniciar sesión con Google" en español): el cliente (web y app) en español e inglés (`src/i18n`; por qué en `historia-y-decisiones.md`, cómo en `arquitectura.md`, "Idiomas"); selector "Idioma" en el Perfil; `tb_lang1` en la mudanza; `app.json` en **0.5.5** (`versionCode` 12) con `expo-localization` (`supportedLocales: es, en`, `supportsRTL: false`). Probado en el navegador (Playwright 360×640, `en-US` y `es-CL`).

**Falta**:
1. ~~Compilar y probar la 0.5.5 en el emulador~~ (hecho: 8 dic 2026; `entregas/touched-block-0.5.5.apk` y `.aab`, verificación en `despliegue.md`, sección 5). **Falta**: probarla en un teléfono en inglés. Comportamiento visto en el emulador: el idioma por app de Android 13+ se aplica al arrancar en frío y solo mientras el jugador no elija idioma en el Perfil (después manda `tb_lang1`; no hay opción "Automático" para volver a seguir al dispositivo, y así queda: decisión del usuario del 14 dic 2026, ver `historia-y-decisiones.md`). En el mismo teléfono, las pruebas que quedaron abiertas de la 0.5.4 (sesión al actualizar desde la 0.5.3, compartir en Android ≤ 12, login con Google), ahora con la 0.5.5. También mirar en un teléfono si se repite la **pantalla negra** de los primeros arranques que se vio en el emulador recién encendido.
2. ~~Páginas legales en inglés~~ (hecho en el código el 14 dic 2026; se publica con el push a `main`): la landing entera tiene versión en inglés en `/en/` (`despliegue.md`, "Idiomas de la landing"). El juego abre las páginas legales en su idioma (`lib/legalUrl.ts`: `/en/privacy/?lang=en` o `/privacidad/?lang=es`; el `?lang=` manda sobre el idioma del navegador); en la web llega con el push a `main` y en la app Android con la 0.5.7, ya compilada el 14 dic 2026 (la 0.5.6 abre las URLs en español y la landing decide por el idioma del navegador).
3. `<title>` y etiquetas `og:`/`twitter:` de `public/index.html` siguen en español (las leen los bots sin JS; una sola versión).
4. ~~Botón de Google de la web en inglés~~: en producción (8 dic 2026, con el client ID real) dice "Sign in with Google" con `en-US` e "Iniciar sesión con Google" con `es-CL`. En la app (Android) también cambia con el idioma.
5. Textos que arma el servidor sin código conocido (y títulos de retos o misiones nuevos que el cliente no conozca) se muestran en español.
6. ~~Ficha de Google Play en inglés~~ (hecha: 8 dic 2026, `play-store/ficha.md`, capturas en `play-store/capturas-en/`). Falta que el dueño la revise y la cargue como traducción en-US; el gráfico de funciones sigue en español (opcional hacer uno en inglés). Se agregaron capturas 07 a 10 con fondos, paletas y efectos (en las dos fichas) y un orden propuesto de 8.
7. **Investigar** (visto en la prueba de inglés, probablemente anterior al i18n): tras jugar solo el reto diario y un reto con un amigo, el Perfil dice que aún no hay partidas mientras la Colección cuenta 3.
8. Detalle menor: en inglés se mantiene la abreviatura "esc." (escapados) en "Your games" y en la columna de los rankings; quizá "missed"/"esc." se entienda poco en inglés.

## Google Play: versión 0.5.4 y ficha (7 dic 2026)

**Hecho en el código** (compilado el 7 dic 2026: `entregas/touched-block-0.5.4.apk` y `.aab`; verificación en `despliegue.md`, sección 5): la **0.5.4** (`versionCode` 11) guarda el token de sesión en `expo-secure-store` (con vuelta a expo-sqlite si el almacenamiento seguro falla), trae reglas de respaldo de Android (`plugins/withBackupRules.js`: solo la base de expo-sqlite), bloquea `READ/WRITE_EXTERNAL_STORAGE`, `USE_BIOMETRIC` y `USE_FINGERPRINT` y no declara `NSFaceIDUsageDescription` en iOS (`faceIDPermission: false`). La política de privacidad, los términos y la landing se actualizaron (logros públicos, "últimos 7, 30 y 365 días", Cloudflare delante de la API, respaldo de Android). La ficha (`play-store/ficha.md`: textos, ícono, gráfico de funciones y 6 capturas más la 03b, el inicio alargado) y las respuestas de los formularios (`play-store/formularios.md`) están preparadas. Por qué: `historia-y-decisiones.md` (7 dic 2026); pasos: `publicar-play-store.md`.

**Falta:**

1. ~~AAB y APK de la 0.5.4~~: hecho el 7 dic 2026 (APK 87,1 MB, AAB 63,7 MB, firmados con la clave de subida, `versionCode` 11, `targetSdk` 36, sin permisos de almacenamiento, reglas de respaldo presentes; probado en el emulador: arranque, partida, compartir y Perfil). **Falta**: (a) probar en un teléfono que quien actualiza desde la 0.5.3 **con sesión** la conserva (el token pasa de expo-sqlite al almacenamiento seguro; el emulador no tenía sesión) y el login con Google; (b) probar compartir en **Android 12 o anterior** (el emulador es Android 16); (c) ~~decidir si se bloquean también `USE_BIOMETRIC` y `USE_FINGERPRINT`~~: bloqueados en `app.json` (7 dic 2026; expo-secure-store solo usa la biometría con `requireAuthentication`, que la app no usa) y la 0.5.4 se recompiló sin subirla a ninguna parte (`despliegue.md`, sección 5); (d) **revisar en un teléfono real**: en el emulador, sin cuenta de Google, tocar el botón de login con Google dejó la app sin responder a los toques hasta pasarla a segundo plano y volver (después salió el error "No se pudo iniciar sesión…"); ver si pasa también en un teléfono, con y sin cuenta de Google.
2. **Abierto de `play-store/formularios.md`, sección 10**: confirmar si Traefik (Dokploy) o Cloudflare guardan registros de acceso con IP y por cuánto tiempo (punto 4).
3. **Preguntas para el dueño, `play-store/formularios.md`, sección 11**: **cuenta de Google de prueba para quien revise la app** (la crea el dueño; credenciales solo en Play Console, nunca en el repo); país como "Ubicación aproximada" u "Otra información"; borrado parcial por correo; "Atractivo para niños"; registros de Traefik y Cloudflare. Ya decidido: IARC "Interacción en línea": Sí (7 dic 2026); correo de soporte de la ficha y del IARC: `contacto@touchedblock.app` (8 dic 2026); declarado comerciante (7 dic 2026); producción en todos los países (8 dic 2026).
4. **Ficha**: decidido el 7 dic 2026 el nombre (`Touched Block: toca y cuenta`), publicar la captura 04 con nombres inventados; el 8 dic 2026, el correo de soporte (`contacto@touchedblock.app`) y los países: prueba cerrada en los países de los testers (los agrega el dueño), producción en todos (la versión en inglés está en curso; como comerciante se puede distribuir en el EEE y el Reino Unido). Falta la categoría. La clave de firma ya está respaldada fuera del PC (7 dic 2026).
5. **Capturas 03 y 05**: detrás del inicio y de la tarjeta de resultado se ve tenue el marcador de la partida ("DESTRUIDOS", "TIEMPO", corazones). No es un error de la captura: el menú es una capa al 95 % de opacidad sobre la pantalla de juego (`C.overlay`, `rgba(18,18,26,0.95)`, igual que `#12121af2` en el juego original de `legacy/`). En la 03 la línea "Récord: 210 bloques" queda bajo la barra de pestañas; no se repitió porque a 360×640 el inicio mide 817 px y al desplazarlo el botón de sonido, que queda fijo, tapa el titular. Si se quiere un inicio sin el marcador detrás, habría que subir la opacidad de la capa (decisión de diseño del dueño). Para el corte del récord se agregó la **03b** (7 dic 2026, `capturas/03b-inicio-alargada.png`, 1080×2160): el inicio entero con la línea del récord sin cortar. Resuelto el 11 dic 2026: Play solo acepta capturas de teléfono 16:9 o 9:16, así que se subió la 03 y la 03b (2:1) no se usa.

## Mejoras de escalabilidad (6 dic 2026; desplegadas el 7 dic 2026 UTC)

**Hecho** (A–J e I de `mejoras-escalabilidad.md`): partidas rechazadas sin toques, retención de 20 días, `BestScore` sin errores de clave y solo con `day`/`all`, finish y claim atómicos e idempotentes, cola persistente `tb_pend1` en el cliente, caché de 7 días, foto diaria de 30/365 días, topes y páginas en los rankings, tiempos límite del pool, respaldos a 7 y esta documentación. Qué cambia y por qué: `historia-y-decisiones.md` ("Escalabilidad para 10.000 usuarios"); contratos en `api.md`; pasos y registro en `despliegue.md` ("Publicar las mejoras de escalabilidad").

**Desplegado** (con la confirmación expresa del usuario del 6 dic 2026):
- **H** en Dokploy: retención de 14 a 7 y la tarea reordenada (borra los viejos aunque falle el `pg_dump`, sin `parcial.tmp`). Respaldo manual el 7 dic 00:08 UTC: `touched_block-20261207-000845.dump`, `OK`, 16 tablas con datos, 7 `.dump`.
- **API `v0.9.0`** (tag sobre `f7f2bd5`, 7 dic 00:11 UTC): arrancó a las 00:15:12 UTC con las dos migraciones aplicadas; `/health` con `v0.9.0` y `leaderboardPages`; `/leaderboards` de 7/30/365 días e histórico, con y sin `page`/`around=me`, responde como dice `api.md` (30/365 con `asOf`). Sin errores de clave duplicada en Postgres desde el arranque. Hasta las 00:40 UTC el log de la API no tenía errores; la primera limpieza (prevista hacia las 01:15 UTC) quedó sin revisar. Disco del VPS: 16,7 GB usados de 105,5 GB.
- **Web** desde `main` (`f7f2bd5`, 7 dic 00:17 UTC): en producción, con viewport de celular y sin sesión, los rankings piden `around=me`, muestran "Actualizado hasta ayer" en 30 y 365 días (no en 7) y no muestran "Anterior"/"Siguiente" porque hay una sola página (5 jugadores).

**Falta:**

1. ~~Revisar la primera limpieza de la `v0.9.0`~~: hecho. A las 01:15:12 UTC del 7 dic el log dijo `[Limpieza] Limpieza: 17 récords de semana/mes/año` (se esperaban "unos 25 como mucho"), sin `Falló la limpieza`, sin `ERROR` en la API desde el arranque y sin errores de clave duplicada en Postgres.
2. ~~Probar la cola y los rankings en el emulador y generar el APK~~: hecho con el **APK 0.5.3** (ver abajo). Falta **probarlo en el celular** del usuario.
3. Ver el paginador con datos reales cuando haya más de 25 jugadores en un ranking (hoy no se puede ver en producción).

**APK 0.5.3** (`versionCode` 10, 7 dic 2026): `entregas/touched-block-0.5.3.apk` (ignorado por git, 87,0 MB), compilado desde `58df5a0` (lo de la 0.5.2 más la cola de partidas `tb_pend1`, "Actualizado hasta ayer" y el paginador de los rankings), con `https://api.touchedblock.app` y la misma firma de release (SHA-1 `B5:7F:…:58:0A`). En el emulador (Android 16) se instaló encima de la 0.5.2 (`adb install -r`) y, como invitado, se comprobó contra producción: arranque en frío con el bloque sobre el fondo oscuro y después el inicio, sin "MODO PRUEBA"; Rankings de 7 días sin aviso y de 30 y 365 días con "Actualizado hasta ayer" (una sola página: sin "Anterior"/"Siguiente"); y la cola: partida de invitado empezada con red (POST /runs) y terminada en modo avión ("No se pudo conectar con el servidor"), app cerrada, red de vuelta y al reabrir el aviso "Se guardó una partida que había quedado pendiente" (la API no registró errores). Capturas en `entregas/capturas-0.5.3/`. Ojo: una partida que **empieza** sin red se juega con semilla local y no entra en la cola (así está diseñado).

**Hecho (6 dic 2026):** medición antes y después con datos sintéticos (p. ej. finish de 27,1 a 115,1 req/s y 7 días, mundo, de 198 a 521 req/s con 10k usuarios; tabla en `mejoras-escalabilidad.md`, §6, punto 3, y resumen en `historia-y-decisiones.md`).

**Decisiones provisionales** (revisar con el usuario cuando las vea):
- **Cliente**: reclamo automático de una partida de invitado que se guardó tarde (cola `tb_pend1`) si hay sesión; las cuentas borradas o sacadas nunca aparecen en los rankings y los nombres se muestran siempre al día; el ranking abre en la página del jugador y se desplaza solo hasta su fila, y "Anterior"/"Siguiente" se ocultan si hay una sola página.
- **API, 7 días**: si el jugador aún no está en la lista guardada (hasta 60 s de atraso), `inTop` es `false`, `around=me` abre la última página y `pages`/`visibleTotal` salen del largo real de la lista, así que `visibleTotal` puede quedar uno menos que `min(total, cap)` (para no mostrar una página vacía). Confirmar con el usuario que el comportamiento le sirve.
- **API, aceptado**: una cuenta borrada desde la CLI de moderación (otro proceso) puede seguir contando en `total` hasta que su fila se muestra o la lista se recarga (≤ 60 s en 7 días, ≤ 24 h en 30/365 días).

**Fuera de alcance por ahora** (§5 de `mejoras-escalabilidad.md`): monitoreo, copia de respaldos a R2, varias réplicas de la API (la caché de 7 días vive en un solo proceso y necesitaría un canal compartido para invalidarse), base aparte y rankings precalculados en tabla.

## Rankings de 7/30/365 días, perfil público, explicación de etapas y tutorial interactivo (1 dic 2026)

**Desplegado el 1 dic 2026** (23:35 UTC): API `v0.8.0` (`d7191e7`; las 2 migraciones se aplicaron sin error y el relleno creó las filas `day`) y después la web desde `main` (`d7191e7`). Antes se corrió a mano el respaldo `touched-block-respaldo` (`/var/backups/touched-block/touched_block-20261201-233052.dump`, `OK`, 16 tablas con datos). Qué cambia y por qué: `historia-y-decisiones.md` (entradas del 1 dic); contratos en `api.md`.

**APK 0.5.0** (`versionCode` 7, 1 dic 2026): `entregas/touched-block-0.5.0.apk` (ignorado por git), compilado desde `d7191e7` con `https://api.touchedblock.app` y el Client ID web de producción, firma de release (SHA-1 `B5:7F:…:58:0A`, la misma de la 0.4.0). En el emulador se instaló encima de la 0.4.0 (`adb install -r`, sin desinstalar) y, como invitado y sin jugar partidas, se comprobó: inicio sin "MODO PRUEBA" y con el reto del servidor, Rankings con las pestañas 7/30/365 días con datos de producción, perfil público con sus logros y el tutorial que reacciona a los toques.

**APK 0.5.1** (`versionCode` 8, 2 dic 2026): `entregas/touched-block-0.5.1.apk` (ignorado por git), compilado desde `11fa253` (lo de la 0.5.0 más la insignia y los logros del perfil público en grande), con `https://api.touchedblock.app`, firma de release (SHA-1 `B5:7F:…:58:0A`, la misma). No se probó en el emulador (no estaba abierto y la máquina andaba corta de memoria).

**APK 0.5.2** (`versionCode` 9, 3 dic 2026): `entregas/touched-block-0.5.2.apk` (ignorado por git), lo de la 0.5.1 más la pantalla de arranque propia (`historia-y-decisiones.md`, entrada del 3 dic), con `https://api.touchedblock.app` y la misma firma de release (SHA-1 `B5:7F:…:58:0A`). En el emulador (Android 16, modo claro) se instaló encima de la 0.5.0 y se abrió en frío: se ve el bloque entero sobre el fondo oscuro, con los íconos de la barra de estado en blanco, y después el inicio; sin conexión también llega al inicio.

**Falta:**

- **Probar la pantalla de arranque (0.5.2 o 0.5.3) en el celular antiguo** (Android 11 o anterior, donde salía la imagen de Expo) **y en un teléfono con Android 12 o posterior**: bloque entero, sin esquinas cortadas, y que se quite sola. Probar también una instalación nueva, que abre el tutorial (no se probó en el emulador para no borrar sus datos).
- **Probar el APK 0.5.3 en el celular del usuario** (reemplaza a la 0.5.2; sección "Mejoras de escalabilidad"), incluido el login con Google (no se puede probar en el emulador). Con la 0.5.1 el login ya funcionó en un Motorola One Fusion con Android 11 (3 dic 2026). Después repartirlo; reemplaza al 0.5.2, al 0.5.1, al 0.5.0 y al 0.4.0, que no llegaron a repartirse.
- **Tutorial: textos dobles** (detalle menor): si se toca justo cuando la animación automática dispara su efecto, se ven dos textos a la vez (por ejemplo dos «−30 s»).
- **Probar el tutorial en Android** (emulador y teléfono): sonido y vibración de la práctica, y que deslizar entre pantallas no cuente como toque.
- ~~**Ranking de 365 días**: medir su tiempo de respuesta y, si crece mucho la cantidad de jugadores, cachearlo o precalcularlo~~: medido y resuelto con la foto diaria de 30/365 días (sección "Mejoras de escalabilidad", desplegada el 7 dic 2026).

## Premios, logros y reinicio de registros (reglas v6)

**Desplegado el 27 nov 2026** (28 nov en UTC): API `v0.7.0`, web desde `main` (`473ed49`) y reinicio `v6-2026` aplicado (9 cuentas conservadas, todo lo demás en 0). Detalle y conteos: `despliegue.md`, sección 8. Qué cambia y por qué: `historia-y-decisiones.md`; cambios pedidos: `../config_logros/cambios.md` (001 a 028).

**Falta:**

- ~~Probar el login con Google en el APK de release 0.4.0~~: lo reemplaza el **0.5.3** (ver la sección "Mejoras de escalabilidad"). Al repartir el 0.5.3, avisar a quienes tengan el 0.3.1 de que deben actualizar (el 0.3.1 ya no entra al ranking) y de que sus registros parten de cero.
- **Aviso de BlurView en el teléfono**: logcat muestra `dimezisBlurViewSdk31Plus ... blurTarget not configured`, desde `TabBarBlur.tsx` (código sin cambios en esta entrega). En algunas pantallas el desenfoque del menú puede quedar sin efecto. Revisar si se ve mal.
- Flujos con cuenta (misión de seguir, celebraciones desde la cuenta) comprobarlos ya en producción con una cuenta real.

**Hecho:**

1. **(27 nov 2026)** APK de prueba (`entregas/touched-block-prueba.apk`, ignorado por git; paquete `app.touchedblock.prueba`, 0.4.0, firma debug) revisado en el emulador, ya con las tarjetas de premios con desplazamiento propio (CAMBIO-027). Se vieron partidas, celebraciones, compartir imagen, Colección, 14 paletas, 20 fondos, 12 efectos, 9 sonidos (solo registros, sin cierres) y las pestañas sin servidor. Memoria: 311 MB antes de cambiar sonidos, pico 375. El emulador no llega a 60 cuadros ni en la partida normal; con galaxia y fuegos artificiales apenas cambia. Sin comprobar: cómo suena, vibración, rendimiento real, jugar el reto diario.
2. **(27 nov 2026)** Prueba del usuario en su Motorola con el APK de prueba: "todo funciona muy bien". Lo único que pidió corregir fue el efecto Píxeles, que se veía a saltos (CAMBIO-028, `fe5b5c4`).
3. **(27 nov 2026)** Visto bueno, conteo de producción mostrado, reinicio confirmado por escrito y despliegue (antes del 7 dic, así que `DAILY_CYCLE_FROM` y `MISSIONS_POOL_FROM` no se movieron).

**Decisiones abiertas** (se aplicó el valor por defecto; siguen sin confirmar y se pueden ajustar ya publicadas):

| Tema | Hoy en el código |
|---|---|
| Umbrales de logros (B4) | Combo 300 y 500, 365 días seguidos y 6.000 partidas pueden ser inalcanzables y tienen premio. Cambiarlos no pierde datos |
| Fecha de retos y misiones (B7) | 7 dic 2026 |
| Niveles de las paletas (B9) | 3 a 30, con salto de 25 a 30 |
| 7 sonidos derivados (B12) | `start`, `trap`, `heal`, `expire`, `miss`, `end` y `milestone` de los 6 paquetes salen de la escala de cada uno; el usuario dijo que los definiría (`game/synth/events.ts`) |
| Volumen y realismo de los sonidos (B13) | Síntesis sin muestras grabadas, volumen como antes; ajustar de oído |
| Reparto 4 × 7 de efectos y fondos (B16) | El de `reglas-y-balance.md` |
| Clientes viejos (B21) | El APK 0.3.1 deja de entrar al ranking y no puede jugar retos |
| "Partidas jugadas" se puede inflar | Cuenta cualquier partida terminada: dejando morir partidas (unos segundos cada una) se suben el logro y sus premios (Chispas a Galaxia). Opciones a evaluar: exigir una duración o un mínimo de bloques |
| Cristal y la trampa roja | La regla de no ventaja no cuenta el brillo: contándolo, el contraste del rojo en el color más difícil baja a 1,13/1,12, bajo el mínimo de la Clásica (≈ 1,16). Decidir si se atenúa el brillo o se mide con él |
| Compartir el reto con menos de 20 s | Ya no hay insignia bajo 20 s, así que el texto compartido sale con los 7 cuadros negros |

Otras que quedaron sin respuesta, aplicadas con el valor por defecto: porcentaje al pasar de invitado a cuenta (el de la cuenta); logro y premio en ventanas separadas.

**Riesgos anotados:**

- El porcentaje del reto vale 0 los días con menos de 10 jugadores: sin ellos no se ganan los premios de 25 % a 99 %.
- Desde el reinicio, un APK 0.3.1 sin actualizar sigue mostrando su Colección y su récord locales (solo en ese equipo).
- Fuera de alcance: respaldo y restauración de producción, iOS, Google Play, muestras grabadas, desenfoque real en Esmerilado, misión "Invita a alguien" y actualizar la recta de niveles de la maqueta.

## Estado

- **Menú nuevo (20 nov 2026)**: Colección como pestaña, barra flotante con fondo desenfocado (`expo-blur`), íconos SVG animados y punto de novedad (ver `historia-y-decisiones.md` → "Menú nuevo"). En la web está publicado (v0.6.0). El usuario confirmó que el trofeo de Colección no se confunde con el podio de Rankings.
  - **APK 0.3.0** (`versionCode` 4), firmado con la clave de release (SHA-1 comprobada). Probado en el emulador: abre, barra con márgenes, desenfoque, pestaña Colección con el aviso de invitado, insignia en el ícono de Perfil y sin errores en logcat. Se instaló encima del 0.2.0 sin perder datos. Para que abriera hubo que arreglar la causa de los cierres al abrir (ver historia-y-decisiones → "APK 0.3.0"). Falta repartirlo.
  - **APK 0.3.1** (`versionCode` 5, 24 nov 2026): el mismo código, regenerado porque el APK del celular de prueba apuntaba a `vps23906.cubepath.net` (ya quitado). Firmado con la clave de release (SHA-1 `B5:7F:…:58:0A` comprobada con `apksigner`), con `https://api.touchedblock.app` en el bundle (sin `localhost` ni `cubepath`). Probado en el emulador encima del 0.3.0: abre sin cerrarse, carga el reto de hoy y las misiones, la partida de invitado se envía y el servidor la valida (aparece la oferta de iniciar sesión, que solo sale con `valid` y `claimable`), los Rankings muestran datos de producción y logcat no tiene errores de red. Instalado encima en el celular de prueba (Motorola Edge 60 Pro) el 24 nov 2026: conserva los datos locales, el login con Google funciona y los Rankings muestran a los demás jugadores.

- **Dominio propio (17 nov 2026)**: publicado. Motivos en `historia-y-decisiones.md` → "Dominio propio touchedblock.app…"; operación en `despliegue.md`.
  - Landing en https://touchedblock.app (Cloudflare Workers, `apps/landing`), con `/privacidad/`, `/terminos/`, `/eliminar-cuenta/` y `/soporte/`. `www` redirige a la raíz.
  - Juego en https://web.touchedblock.app (Cloudflare Workers). Verificado en producción: carga, tutorial de 1.ª visita, partida creada contra la API nueva enviando `platform`, sin errores de consola.
  - API `v0.4.0` en https://api.touchedblock.app; el dominio viejo `vps23906.cubepath.net` se quitó el 24 nov 2026. `CORS_ORIGINS` = `https://web.touchedblock.app,https://sukushaing.github.io`. Respaldo previo `touched_block-20261118-001134.dump` (OK). Migración `add_run_platform` aplicada.
  - GitHub Pages publica solo la redirección con mudanza de datos (`deploy/gh-pages-redirect/`). Probado en producción: un enlace viejo llega a la misma ruta con el récord; un jugador antiguo que entra primero por un enlace nuevo (`/?reto=…`) hace una sola ida y vuelta y vuelve al reto con sus datos. Las URLs legales viejas llevan a la landing.
  - Google Cloud: origen `https://web.touchedblock.app` autorizado; página principal y legales en `touchedblock.app`; dominio autorizado `touchedblock.app`. Login real con Google en la web nueva **confirmado por el usuario** (18 nov 2026).
  - Correo `contacto@touchedblock.app` (Email Routing de Cloudflare → Gmail del usuario). Correo de prueba **confirmado por el usuario** (18 nov 2026).
  - Secretos `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` creados en GitHub (18 nov 2026). `deploy-web` y `deploy-landing`, lanzados a mano, publicaron bien en Cloudflare. Se puede borrar la variable `EXPO_PUBLIC_API_URL` del repo.
  - **APK 0.2.0** (`versionCode` 3, 18 nov 2026), firmado con la clave de release y apuntando a `https://api.touchedblock.app`. Probado en el emulador: abre (hubo que arreglar un cierre al abrir; ver historia-y-decisiones → "APK 0.2.0"), tutorial, partida, celebración con confeti (Madera I y Suave), tarjeta para compartir con la medalla, Rankings con datos de producción y Perfil. Instalado encima del 0.1.1 en el Motorola Edge 60 Pro del usuario sin perder datos (récord, historial, sesión). **Confirmado por el usuario** (18 nov 2026): todo funciona. Falta repartirlo.
  - Medallas rediseñadas y celebración de premios: probadas en la web; las medallas también en el emulador. Que el usuario juegue las primeras partidas y diga si la celebración aparece demasiado seguido (Madera I, Suave, logros de madera…). Corazones (al invitar) ya no se celebra porque llega desde la cuenta.
  - Riesgos de la mudanza: quien ya usó el sitio nuevo no repite la ida y vuelta (`tb_mig1`); los acumulados (`runs`, `totalKilled`) quedan con el mayor de los dos lados, no con la suma; si se agrega una clave `tb_*`, sumarla en las dos listas. La landing pasa por un Worker en cada petición (`run_worker_first`, 100 000/día gratis); si crece, cambiarlo por una Redirect Rule de Cloudflare.

- **App Android** (16 nov 2026, sin publicar): APK firmado con la clave de release, que apunta a la API de producción (`apps/client/android/app/build/outputs/apk/release/app-release.apk`). Se probó en el emulador contra la web en tamaño celular: todas las pantallas, la partida validada por el servidor, sonido, vibración, botón atrás y enlaces `touchedblock://`. Detalle en `historia-y-decisiones.md` → "App Android" y en `despliegue.md` → sección 5. Falta:
  - Probado en el emulador (16 nov 2026): **toque simultáneo con dos dedos** (dos bloques bajan a la vez, con un MotionEvent de dos punteros inyectado vía InputManager desde `app_process`, porque `sendevent` y la consola del emulador no llegan a la app) y **escritura con teclado** en el campo de texto del Perfil.
  - **Confirmado por el usuario (17 nov 2026)**: en su Motorola Edge 60 Pro la app se ve y se juega igual que la web en tamaño celular (ahí se vio que la fuente del sistema de Motorola no es Roboto; ver historia-y-decisiones → "Roboto incluida en el APK").
  - Queda por afinar en teléfonos reales: cómo se siente la vibración (el emulador no vibra; sí registra los eventos), latencia del sonido, el teclado en pantalla completo (el emulador tiene teclado físico y muestra solo la barra) y login real con Google (el cliente Android de release recién creado puede tardar unos minutos en activarse).
  - ~~Respaldar `~/.touched-block/` (clave de firma)~~ (hecho por el dueño: 7 dic 2026).
  - Google Play: todos los pasos, con casillas y responsable, en [`publicar-play-store.md`](publicar-play-store.md) (cuenta, clave de firma, `.aab`, login, ficha, prueba cerrada y App Links).
  - iOS: necesita Mac o EAS Build y cuenta de Apple (USD 99/año). **Sign in with Apple ya está en el código** (18 nov 2026; ver historia-y-decisiones → "Sign in with Apple para iOS…"), pero **sin probar en iOS real** (se hizo en Windows: solo `tsc`, tests y el *bundle* JS de iOS). Falta, del usuario (pasos en `despliegue.md` → sección 6):
    - **Configuración de Apple y web: hecha y probada (19 nov 2026)**: App ID, Services ID, clave `.p8`, variables en Dokploy, API `v0.5.0` y variable `EXPO_PUBLIC_APPLE_SERVICES_ID` con la web republicada. El usuario probó en `https://web.touchedblock.app` (Safari y Chrome del iPhone): entrar con Apple, volver a entrar con el mismo nombre, y eliminar una cuenta de prueba, que desaparece de *Iniciar sesión con Apple* (la revocación con la `.p8` funciona). Políticas de la landing actualizadas el mismo día.
    - Probar en un iPhone: botón de Apple (blanco, arriba del de Google), primer login con nombre y correo (también "Ocultar mi correo"), segundo login sin nombre, eliminar cuenta y ver que la app desaparece de Ajustes → Iniciar sesión con Apple; login con Google en iOS (cliente iOS + `iosUrlScheme` ya configurados).
    - Las cuentas creadas con Apple antes de cargar las variables quedan sin token guardado (no se pueden revocar) hasta su siguiente login.
  - Sin probar en la app: compartir la imagen hasta una red social real.
- **Web**: GitHub Pages **con cuentas y rankings activos** desde el 10 nov 2026 (variables `EXPO_PUBLIC_API_URL` y `EXPO_PUBLIC_GOOGLE_CLIENT_ID` creadas). Incluye las reglas v5, las páginas legales y los dos tutoriales (básico y avanzado). Se verificó de punta a punta: partida de invitado validada por el servidor, rankings y login real con Google.
- **Dokploy** (panel `https://dokploy.sanhueza.pro` desde el 24 nov 2026; el puerto 3000 del panel quedó cerrado, así que `http://vps23906.cubepath.net:3000` ya no responde. IP 144.225.147.103, Dokploy v0.31.4. En el mismo VPS viven también UltimaType (`ultimatype.xyz`) y Learn-it (`getlearnit.app`); la configuración global de Traefik se coordina con sus responsables):
  - **Pendiente (24 nov 2026)**: rotar la API key de Dokploy (viajó sin cifrar por `http://…:3000`) y actualizarla en el secreto `DOKPLOY_API_KEY` de GitHub y en la variable local `DOKPLOY_API_KEY`.
  - **`api.touchedblock.app` detrás del proxy de Cloudflare desde el 24 nov 2026** (opción B de la nota del VPS; motivo y diseño en `historia-y-decisiones.md`):
    - `TRUST_PROXY` con los rangos de Cloudflare en `deploy/docker-compose.yml`, desplegado.
    - Zona `touchedblock.app` en SSL **Full (strict)**; registro `api` con proxy (nube naranja).
    - Middleware `touchedblock-cloudflare-only@file` (`/etc/dokploy/traefik/dynamic/touchedblock-cloudflare-only.yml`, `ipAllowList` con los rangos de Cloudflare) asignado **solo** al dominio `api.touchedblock.app` en Dokploy.
    - Verificado: `/health` 200 por Cloudflare (IPv4 e IPv6) y 403 al entrar directo a la IP del VPS; preflight CORS desde `web.touchedblock.app` 204; la API ve la IP real (el contador `X-Ratelimit-Remaining` de `/daily` baja en conjunto entre los dos nombres); Learn-it, UltimaType, la landing, la web y el panel siguen en 200.
    - Cómo revertir (en este orden, si no da 403 a todos): quitar el middleware del dominio en Dokploy y redesplegar; después volver el registro `api` a "DNS only". `TRUST_PROXY` puede quedarse.
    - TLS mínimo de la zona `touchedblock.app` subido de 1.0 a 1.2 (24 nov 2026; verificado: TLS 1.1 se rechaza).
    - La API key de Dokploy para GitHub se rotó el 24 nov 2026 ("Key para Github"). Sigue existiendo "Api Key para mis MCPs" (9 nov), que también viajó por HTTP: rotarla.
    - Dominio `vps23906.cubepath.net` quitado del Compose el 24 nov 2026 (redesplegado; ahora responde 404). Los APK viejos ya no se conectan; solo quedaba uno, en un celular de prueba. Todos los dominios del VPS pasan ahora por Cloudflare.
    - **Cortafuegos del VPS aplicado (24 nov 2026, opción C)**: 80/443 (TCP y 443/UDP) solo desde los rangos de Cloudflare (IPv4 e IPv6), y 2377/tcp, 7946/tcp+udp y 4789/udp cerrados desde la interfaz externa `enp6s18` (Swarm de un solo nodo, anunciado en `172.17.0.1`: no necesita esos puertos hacia fuera). SSH (22) sin tocar.
      - Cómo estaba: sin ufw/ipset, iptables en modo nf_tables con `INPUT` en ACCEPT; Traefik (`dokploy-traefik`) publica 80/443 con `-p` → en IPv4 pasa por DNAT y `DOCKER-USER` (vacía); en IPv6 no hay DNAT y llega a `docker-proxy` por `INPUT`. Por eso se filtra en las dos cadenas.
      - En el host: script `/usr/local/sbin/cf-firewall.sh` (`apply|update|remove|status`), rangos en `/etc/cf-firewall/ips-v4.txt` e `ips-v6.txt`, unidad `cf-firewall.service` (habilitada; `After=`/`PartOf=docker.service`, se reaplica al arrancar y al reiniciar Docker). Solo usa sus cadenas `CF-ONLY`, `CF-IN` (desde `INPUT`) y `CF-DU` (desde `DOCKER-USER`; deja pasar ESTABLISHED primero, para no cortar las respuestas a conexiones salientes de los contenedores, p. ej. Traefik → Let's Encrypt). Copia previa de las reglas en `/root/cf-firewall-backup/20261124-203051.v4|.v6`.
      - Actualizar rangos de Cloudflare: `cf-firewall.sh update` (baja `https://api.cloudflare.com/client/v4/ips`, valida y aplica). Revertir: `cf-firewall.sh remove && systemctl disable cf-firewall.service`. Los rangos de los middlewares `*-cloudflare-only` de Traefik y `TRUST_PROXY` son aparte.
      - Se ejecutó desde la API de Dokploy con una tarea temporal `dokploy-server` (campo `script`, corre en el contenedor de Dokploy) + `docker run --privileged --pid=host --net=host dokploy/dokploy:v0.31.4 nsenter -t 1 …`; la tarea ya se borró.
      - Verificado: los seis dominios en 200 por Cloudflare; la IP directa en 80/443 (IPv4 e IPv6) da timeout; escaneo TCP: 22 abierto, 80/443/2377/7946 cerrados; Traefik sigue llegando a Let's Encrypt; Swarm y servicios sanos. La renovación HTTP-01 sigue funcionando porque Let's Encrypt llega por Cloudflare (permitido).
      - Queda a la vista `5355` (LLMNR de systemd-resolved) escuchando en todas las interfaces; no se tocó.
  - Proyecto **Touched Block** (`6eSA39oT4nPDO4U034YGw`), entorno `production`.
  - Compose **API**: id `5ZlPmSATtXjdrF-3c-vPs`, appName `touched-block-bz408h`. Fuente Git `https://github.com/SuKuShaing/touched-block.git`, rama `main`, ruta `./deploy/docker-compose.yml`. *Isolated Deployment* activado y *autoDeploy* desactivado (se despliega por tag).
  - Las variables de `deploy/.env` están cargadas (incluida `DAILY_SECRET` desde el 12 nov 2026).
  - API en producción en `https://api.touchedblock.app` (hasta el 17 nov 2026 fue `https://vps23906.cubepath.net`, el hostname del proveedor, quitado el 24 nov 2026). Certificado Let's Encrypt vigente hasta el 8 feb 2027, con renovación automática por Traefik. `/health` responde `rulesVersion: 5`, versión `v0.3.0` (desde el 12 nov 2026). CORS solo acepta `https://sukushaing.github.io`.
  - Tarea programada `touched-block-respaldo` (respaldo diario de la base, ver `despliegue.md`).
  - Se despliega solo con cada tag: `v0.1.1` y `v0.1.2` (10 nov 2026, buscador de "¿Quién te invitó?") corrieron completos, tests → GHCR → Dokploy.
  - Desde el 17 nov 2026 la API también responde en `https://api.touchedblock.app` (la que usan la web y los APK nuevos). El hostname del VPS se mantiene mientras haya APK viejos repartidos.
- **GHCR**: la imagen `ghcr.io/sukushaing/touched-block-api` (`v0.1.0` y `latest`) es pública.
- Los secretos `DOKPLOY_*` ya están en GitHub. El tag `v0.1.0` falló en el paso de Dokploy porque todavía no existían; `v0.1.1` funcionó completo.
- Google Cloud: la app está "En producción". Los orígenes `https://sukushaing.github.io` y `http://localhost:8081` están autorizados. La verificación de marca sigue pendiente; es opcional con los scopes básicos.

- **Corazón de recuperación (reglas v5)**: publicado el 10 nov 2026 (web y API `v0.2.0`/`v0.2.1`) con 1 s de duración; el 11 nov 2026 pasó a 2 s (reglas v5), API de producción con `RULES_VERSION = 5` desde el tag `v0.2.2` (11 nov 2026). Tiene su slide en el tutorial avanzado.

## Plan de jugabilidad y retención (12 nov 2026)

Plan por fases en [`plan-jugabilidad.md`](plan-jugabilidad.md). **Fases 1 a 5 publicadas el 12 nov 2026** (API `v0.3.0` y web). Decisiones de la implementación en `historia-y-decisiones.md`.

Cómo se publicó (12 nov 2026), en orden:
1. `tb-db` monta `/var/backups/touched-block` del VPS y la tarea de Dokploy `touched-block-respaldo` hace un `pg_dump` diario (07:00 UTC, guarda 14). Se sacó un respaldo justo antes de las migraciones (`touched_block-20261112-135728.dump`).
2. `DAILY_SECRET` agregada al Environment del Compose. Un script local leyó el Environment, comprobó que las otras 5 variables eran iguales a `deploy/.env` y agregó solo esa línea, sin mostrar valores. El primer despliegue del tag había fallado a propósito por no tenerla, sin tocar los contenedores.
3. Tag `v0.3.0`: las 5 migraciones se aplicaron al arrancar y `/health` responde `v0.3.0`, `rulesVersion: 5`. Antes se probó la imagen en local sobre una base de la v0.2.2 con partidas reales.
4. Relleno de rachas con una tarea temporal de Dokploy (ya borrada): 17 partidas de las reglas v5, todas coincidieron con su repetición; 1 jugador con mejor racha nueva.
5. Push de la web a `main`.

**Revisión en producción** (12 nov 2026, Playwright con pantalla de celular, como invitado):
- 1.ª visita: se abre el tutorial básico; inicio sin reto diario ni retos (regla del jugador nuevo).
- Partida normal validada por el servidor (`valid: true`, 94 bloques): "¡Nuevo récord!", mejor racha, primera insignia (Madera II) con sus premios y "Probar ahora", camino de etapas.
- 2.ª visita: "Retar a un amigo", tarjeta del reto #1 (jueves: solo multiplicaciones y divisiones), misiones del día; tarjeta para instalar la web (Chromium la reconoce como instalable).
- Reto diario validado (`valid: true`): "Habrías quedado 1.º de 1", racha de 1 día, tira de la semana y misión "Juega el reto del día" cumplida. El ranking del día sigue vacío (las partidas de invitado no se guardan ahí).
- Reto a un amigo: creado (`?reto=…`, campo común 360 × 540); un invitado nuevo que abre el enlace ve primero el tutorial y vuelve al reto; al jugarlo, la comparación ("¡Empate!"), Revancha y Compartir resultado.
- Colección (insignia, nivel, paletas, sonidos, efectos, fondos del campo, logros), Rankings (general y "Reto de hoy") y Perfil (sonido, vibración, Colección, instalar). La consola solo muestra los 404 esperados de las rutas directas en Pages.
- Las claves locales siguen siendo `tb_best5`/`tb_hist5`.
- Lo que necesita una cuenta no se puede probar en producción porque el login de Google no se automatiza. Se probó el mismo día en local con el código publicado (API compilada con `AUTH_DEV_FAKE=1` y web de desarrollo, Playwright con pantalla de celular), además de los e2e de la API (63 en verde):
  - Un invitado juega el reto diario, entra con "Entrar (dev)" desde la pantalla final y la partida se **reclama** (`POST /runs/:id/claim` → válida): la cuenta queda con 1 de 3 intentos y la pantalla pasa a "Otro intento (quedan 2)".
  - **Ranking del día con cuenta**: la cuenta aparece con "TU POSICIÓN".
  - **Misiones guardadas en el servidor**: "Juega el reto del día" premiada al reclamar; después de una partida normal, "Llega al 5" y "Destruye 30 bloques hoy" también; `bonusXp` 80 y la tarjeta muestra 3/3.
  - **Partida normal con cuenta** validada: `UserStats` en el servidor (mejor racha, bloques, partidas), "¡Subiste a Madera III!" con sus premios y récord en el ranking.
  - **Colección y Perfil con sesión**: insignia y nivel de la cuenta (bloques + misiones), usuario, país, "¿Quién te invitó?" e invitar amigos.
  - **2.º intento del reto** con cuenta: empieza directo y queda "Te queda 1 intento".
  - **Ranking general con cuenta**: aparece con su insignia y "TU POSICIÓN #1 de 4".
  - **Reto a un amigo entre dos cuentas**: `prueba.publicacion` lo crea (`DHF3DZGQ`; su resultado guarda usuario e insignia); `amigo.prueba` abre el enlace ("Reto de @prueba.publicacion: 0 bloques"), lo juega y ve "¡Ganaste por 10!" con los dos resultados; el enlace muestra ambos a cualquiera que lo abra.
- **Login de Google** (iniciar sesión de verdad no se puede automatizar; el usuario lo probó en la versión anterior): `platform/auth.web.ts`, `LoginOptions.tsx` y el módulo `auth` de la API no cambiaron desde la v0.2.2; en la web publicada el script de Google carga y el botón se dibuja con el Client ID; `POST /auth/google` de producción rechaza un token inválido con `401 invalid_provider_token`.
- **Safari**: la web publicada se probó en WebKit (el motor de Safari) emulando un iPhone 12 con toques reales: tutorial en la 1.ª visita, partida validada por el servidor, reto del día y misiones en la 2.ª, Colección, sin errores de consola. **Ojo con iOS anterior a 15.4**: las librerías (no el código del juego) usan `Array.prototype.findLast` (expo-router, al navegar) y `structuredClone` (animaciones de Reanimated), que no existen ahí. Si un iPhone muy antiguo falla, ver su versión y agregar polyfills.
- **Prueba del usuario en dispositivos reales (12 nov 2026)**: en su iPhone 11 (iOS 26.5) el juego funciona, inició sesión con Google y la Colección aparece; con la misma cuenta en Android también funciona todo. En el iPhone no veía el reto de hoy ni las misiones: no era un error, era la regla de la 2.ª visita, que se cuenta por dispositivo (y en el iPhone seguía siendo la 1.ª). Se cambió la regla el mismo día (ver "Desbloqueo por partidas" en `historia-y-decisiones.md`).
- Datos de prueba que quedaron en producción: 5 partidas de invitado (la 5.ª, para ver el aviso "Te faltan 2 partidas…" ya publicado) y un reto (`2MHKV5VF`, vence el 12 dic 2026). En la base local, las cuentas `prueba.publicacion` y `amigo.prueba`.

**Confirmado por el usuario (12 nov 2026)**: los valores provisorios quedan tal cual (umbrales de las insignias, catálogo de premios, nivel `25·n·(n−1)`, paleta Constancia a los 7 días, misiones, racha con perdón y logros) y el jueves del reto diario parte en la dificultad de las multiplicaciones.

**Volver a medir con jugadores reales** (regla 8 del plan):
- Umbrales de las insignias (D1). Datos de la fase 0 (sección 4.2 del plan, 12 nov 2026): de 6 cuentas, 5 llegan a Madera II, 1 a Madera III y **nadie a Bronce (140 s)**. La muestra es chica: volver a medir en unas semanas y bajar Bronce si sigue lejos (se mueve sin migraciones). Repetir también la primera consulta otros días para tener muestra de invitados.
- Martes y sábado del reto diario (directo a sumas / multiplicaciones) pueden ser muy cortos, porque parten con 10 s, hasta 6 bloques y castigo ×6/×7: revisar jugando.
- La paleta Dorado se rediseñó (ya no es toda dorada) para cumplir la regla de no ventaja: verla en el juego.
- `DAILY_EPOCH` = 12 nov 2026 es el reto #1: si se publica más tarde, conviene moverla al día de la publicación (no guarda nada, solo cambia el número).

**Riesgos conocidos** (anotados, sin cambiar):
- Misiones: el cliente elige fecha y zona horaria en `GET /missions`, así que unas mismas partidas pueden contar para hasta 3 fechas. Solo afecta el nivel (cosmético).
- Un invitado puede practicar la semilla del reto diario sin límite (riesgo aceptado en el plan; si se abusa, exigir cuenta).
- Las copias de resultados de invitados en los retos a un amigo no vencen (no tienen datos personales).
- Ya existía: los números 1, 2, 7 y 10 siempre son de color rojizo; si son trampa roja, el motor les cambia el color a uno de `SAFE`, así que un "2" que no es naranja delata la trampa además del texto rojo. Cambiarlo es una decisión de reglas.
- Detalles menores del cliente: un invitado que vuelve a abrir un reto que ya jugó ve "Ya lo jugó 1 persona más" (se cuenta a sí mismo); si recarga en la 1.ª visita después de usar un enlace de reto, "Retar a un amigo" se oculta hasta la 2.ª visita o la 3.ª partida.
- Sin probar en esta etapa: la fluidez con el procesador limitado (repetirla con el build de producción) y el camino de etapas con `startAt` en la app real (cubierto con tests). No hace falta por ahora (decisión del usuario): instalar la web en un Android real, porque eso será cuando sea app; ni repetir el login real de Google, que ya funcionaba y no cambió.
- Correcciones de la revisión de código de la app (17 nov 2026): probadas en el emulador y en la web (toques, tarjeta, corazones, Roboto, firma con `signingReport`). Falta repetir el login real de Google en la app, porque cambió el orden de `configure` y ahora "Borrar cuenta" cierra la sesión de Google.
- La base de desarrollo local (`touched_block`) quedó con cuentas y partidas de prueba (`seba.prueba`, `*.bot`…). No afecta producción.

- **Moderación (guía 1.2 de Apple, 18 nov 2026)**: filtro de nombres, reportar, bloquear y herramientas del dueño, **publicado el 19 nov 2026** con la API `v0.5.0` (ver historia-y-decisiones → "Moderación…" y `despliegue.md` → sección 7). Probado: tests de la API (unitarios y e2e), `tsc` y tests del cliente, y en la web local con Playwright (escritorio: "⋯" al pasar el mouse, reportar, reporte repetido; celular con toque emulado: toque sostenido en el perfil, bloquear, lista de bloqueados, desbloquear; y con `/health` sin `features`, que no aparece nada). **Sin probar en la app Android/iOS real** (el toque sostenido y los Modal). Falta, del usuario:
  - ~~Crear `ADMIN_TOKEN` en Dokploy (opcional) y publicar la API con un tag~~: publicada el 19 nov 2026 (API `v0.5.0`, migración `add_moderation`, solo agrega tablas; `/health` trae `features: ["moderation"]`). `ADMIN_TOKEN` sigue siendo opcional: sin ella `/admin/*` responde 404 y `moderation.mjs` funciona igual.
  - ~~Después, `check-usernames.mjs` para ver los nombres antiguos que no pasan el filtro~~: hecho el 19 nov 2026, todos los nombres actuales pasan el filtro (no hubo que renombrar a nadie).
  - Revisar los reportes **cada día** (plazo publicado: 24 h) con `moderation.mjs reports`.
  - **Aviso por Telegram** de cada reporte nuevo: **funcionando en producción (19 nov 2026)**. Bot creado, variables en Dokploy, log "Avisos de reportes por Telegram activados." y `node scripts/telegram-test.mjs` (después de `cd /app`) entregó el mensaje de prueba. Falta ver llegar un aviso de un reporte real.
  - **Revisión adversarial de moderación y Apple (19 nov 2026, en el código y sin publicar)**: los reportes se borran al año, avisos de Apple viejos ignorados por `event_time`, `APPLE_TOKEN_KEY`, `DELETE …/block` sin `block_self`, entre otros (ver historia-y-decisiones → "Revisión adversarial de moderación y Apple"). Falta, del usuario: definir `APPLE_TOKEN_KEY` en Dokploy (`openssl rand -base64 48`; una vez definida no se cambia; ver `despliegue.md`, sección 6.6) y publicar la API con un tag nuevo para que se apliquen estos cambios (limpieza de reportes, avisos de Apple, etc.).
  - Nonce en Sign in with Apple (web e iOS): pospuesto (el token viaja solo por TLS directo a nuestra API y vence en minutos); agregarlo cuando convenga.
  - Probar en un iPhone real que el botón oficial de Apple salga en español (la app declara `CFBundleDevelopmentRegion` "es" y `CFBundleLocalizations` ["es","en"]).
- **Sonido en iPhone (19 nov 2026)**: corregido en el código (el contexto de audio solo nace en un gesto y se recrea si queda atascado al volver de segundo plano; ver historia-y-decisiones). Falta probar en los iPhone donde fallaba, en Safari y en Chrome: primera carga, bloquear la pantalla y volver, cambiar a otra app con música y volver, y alternar entre Safari y Chrome con el juego abierto en ambos. El iPhone debe estar sin modo silencio (la web lo respeta a propósito).
  - Para App Review: en las notas, explicar dónde están reportar/bloquear (toque sostenido sobre un nombre en Rankings o en un perfil) y dar dos cuentas de prueba.

## Lo que tiene que hacer el usuario

1. Seguridad: el panel de Dokploy va por HTTP, así que el token viaja sin cifrar. Conviene darle al panel un dominio con HTTPS.
2. Opcional: pedir la verificación de marca en Google Cloud (Centro de verificación), para que el login muestre el nombre y el logo de la app.
3. Crear los secretos de Cloudflare en GitHub (ver Estado).

## Riesgos conocidos

- **Balance sin probar con personas**:
  - Los castigos ×6/×7 son muy altos: "10+10" escapado resta −120 s y "5×5" resta −175 s.
  - Al empezar las restas, cerca del 30 % de las operaciones son trampas ("1−1", "1−2", "2−2").
  - Cambiar el balance después de abrir los rankings los reinicia (`RULES_VERSION`). **Desde el 11 nov 2026 no se deben romper los registros de los jugadores** salvo un cambio muy grande y aprobado.
  - Idea para cumplirlo: separar los cambios compatibles (no reinician nada) de los que rompen la comparación (temporadas con rankings archivados) y migrar el récord local en vez de cambiar su clave. Sin hacer.
- **Bots**: el replay garantiza que la partida es real, pero no distingue un script que toca bien de una persona. La etapa final hace que todos pierdan. Decidido (12 nov 2026): con lo actual basta para un juego casual. Solo si aparecen puntajes sospechosos se agregarían heurísticas (precisión y ritmo inhumanos).
- **Respaldos de la base**: `pg_dump` diario en el mismo VPS (ver `despliegue.md`). Si se pierde el VPS, dependen del respaldo diario del proveedor.
- **Búsqueda de usuarios** sin índice (`strpos` recorre la tabla). Basta con pocos miles de usuarios; si crece, agregar un índice trigram (`pg_trgm`).
- **Peso de la web**: ~2 MB de JS (≈600 KB comprimido) por react-native-web.
- Quien ya vio el tutorial único de antes (`tb_onb1`) no vuelve a ver el básico; verá el avanzado en su 3.ª visita contada desde este cambio.

## Ideas (sugerencias, no decisiones)

- Pausa (silenciar sonido y vibración ya está, desde el plan de jugabilidad).
- Que las restas aparezcan un poco después que las sumas.
- App iOS y Google Play (ver Estado).
- Más tipos de bloque (tiempo extra, congelar, escudo).
- Limpiar los íconos sobrantes de la raíz (`favicon-32.png`, `favicon-192.png`, `apple-touch-icon.png`, `favicon.svg`, `og-image.png`), porque los que se usan están en `apps/client/public/`. Confirmar antes de borrar.
