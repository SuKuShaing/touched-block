# Privacidad de la app (etiquetas de privacidad de la App Store)

Respuestas para App Store Connect → la app → **Privacidad de la app** (*App Privacy*), preparadas el 15 dic 2026 a partir del **código** (no de suposiciones) y de la política publicada (`apps/landing/public/privacidad/index.html` y `en/privacy/index.html`). Es la misma base que la "Seguridad de los datos" de Play (`play-store/formularios.md`, sección 6), traducida a las categorías de Apple. Guía oficial: <https://developer.apple.com/app-store/app-privacy-details/>.

URL de la política de privacidad (se pide en esta misma página): `https://touchedblock.app/privacidad/` (es-MX) y `https://touchedblock.app/en/privacy/` (en-US).

## Qué se revisó

- **Base de datos** (`apps/api/prisma/schema.prisma`): `User` (nombre de usuario público, `displayName` = nombre de Google/Apple, `email`, `country`, quién lo invitó), `AuthIdentity` (proveedor `google`/`apple`, `subject` = ID de la cuenta del proveedor, correo, token de Apple cifrado solo para revocar), `RefreshToken` (solo un hash), `Run` (semilla, toques, resultado, modo, `platform`, fechas; las de invitado sin usuario), `BestScore`, `UserStats`, `DailyEntry`, `Challenge`/`ChallengeEntry`, `MissionReward`, `Follow`, `Report` (motivo y comentario opcional de hasta 200 caracteres), `Block`.
- **API**: `platform` de cada partida, la que manda la app o la deducida del User-Agent (`apps/api/src/runs/platform.ts`); el User-Agent no se guarda. La IP solo se usa en el momento (límite de peticiones); los registros técnicos del servidor pueden tenerla por un tiempo limitado.
- **Inicio de sesión**: Google (`@react-native-google-signin/google-signin`) y Sign in with Apple (`expo-apple-authentication`, `AppleSignInButton.ios.tsx`). Solo se reciben el ID de la cuenta, el correo y el nombre.
- **App** (`apps/client/package.json`): **ningún SDK de analítica, publicidad, atribución ni informes de fallos** (no hay Firebase, Sentry, Crashlytics, Amplitude, AdMob, Facebook ni similares). No hay IDFA ni App Tracking Transparency, y no se genera ningún identificador del dispositivo o de instalación. El país sale de la **región configurada** en el teléfono (`expo-localization`, `getLocales().regionCode`), no del GPS; no se pide permiso de ubicación.
- **Compartir**: la tarjeta del resultado se dibuja en el teléfono (`react-native-view-shot`) y se entrega a la hoja de compartir de iOS; no se sube a ningún servidor.
- **Manifiesto de privacidad** (`app.json`, `ios.privacyManifests`): sin rastreo (`NSPrivacyTracking` falso), sin dominios de rastreo; solo las razones de las API de uso obligatorio declarar.

## Respuestas

### 1. "¿Usted o sus socios externos recopilan datos de esta app?"

**Sí, recopilamos datos de esta app.**

("Recopilar", para Apple, es sacar datos del dispositivo de forma que se puedan consultar después del momento en que se atiende la petición. Las partidas y la cuenta se guardan en el servidor, así que sí hay recopilación).

### 2. Tipos de datos a marcar

Para **todos**: **vinculados a la identidad** del usuario: **Sí** (cuando hay cuenta; Apple pide marcarlo si se vincula en algún caso). **Usados para rastreo**: **No**. Finalidades posibles en Apple: Publicidad de terceros, Marketing del desarrollador, Analítica, Personalización del producto, Funcionalidad de la app, Otros fines.

| Categoría de Apple → tipo | Qué es en Touched Block | Vinculado | Rastreo | Finalidad |
|---|---|---|---|---|
| Información de contacto → **Correo electrónico** | el correo que entrega Google o Apple (con Apple puede ser el de reenvío); privado, nunca se muestra | Sí | No | Funcionalidad de la app |
| Información de contacto → **Nombre** | el nombre que entrega Google o Apple (Apple solo la 1.ª vez y si el usuario lo comparte); privado, solo para proponer el nombre de usuario | Sí | No | Funcionalidad de la app |
| Ubicación → **Ubicación aproximada** | el **país** (código de 2 letras) tomado de la región del teléfono, editable y público en los rankings | Sí | No | Funcionalidad de la app |
| Contenido del usuario → **Contenido del juego** (*Gameplay Content*) | partidas (semilla, toques con momento y posición, resultado), récords, estadísticas, retos, misiones | Sí | No | Funcionalidad de la app |
| Contenido del usuario → **Otro contenido del usuario** | el nombre de usuario que escribe el jugador (público) y el comentario opcional de un reporte | Sí | No | Funcionalidad de la app |
| Identificadores → **ID de usuario** | el ID interno de la cuenta, el ID de la cuenta de Google/Apple (`subject`) y el nombre de usuario | Sí | No | Funcionalidad de la app |
| Datos de uso → **Interacción con el producto** | a quién sigue, quién lo invitó, bloqueos y reportes, y la plataforma de cada partida (para saber cuánto se juega en cada una, sin herramientas de terceros) | Sí | No | Funcionalidad de la app; **Analítica** |

Notas:
- **Ubicación aproximada** es la respuesta conservadora: el país no sale de los servicios de ubicación, pero sí indica dónde está la persona y se muestra en los rankings. Declararlo no tiene costo (no pide permiso ni cambia la clasificación); omitirlo podría verse como una omisión si el revisor ve el país en el ranking. Es lo mismo que se declaró en Play ("Ubicación aproximada").
- **Analítica** en "Interacción con el producto" se marca solo porque la plataforma de cada partida se usa para contar cuánto se juega en iPhone, Android y web (lo dice la política, sección 7). Si se prefiere, se puede dejar solo "Funcionalidad de la app", pero la política menciona ese uso, así que es más fiel marcarla.
- Las **partidas de invitado** también se envían (sin cuenta, sin nada que identifique y borradas a las 24 h si nadie las guarda en una cuenta). Quedan cubiertas por "Contenido del juego"; como con cuenta sí se vinculan, la respuesta "vinculado: Sí" vale para el tipo.

### 3. Tipos de datos que **no** se marcan

- **Salud y estado físico, Información financiera, Información confidencial, Contactos, Historial de navegación, Historial de búsqueda, Compras**: no existen en la app.
- **Ubicación precisa**: no (no hay permiso de ubicación).
- **Información de contacto → Número de teléfono, Dirección física, Otra información de contacto**: no.
- **Contenido del usuario → Correos o mensajes de texto, Fotos o videos, Datos de audio, Atención al cliente, Otro**: no hay chat ni mensajes. La imagen que se comparte se crea en el teléfono y no llega al servidor. Si alguien escribe a `contacto@touchedblock.app`, eso es correo fuera de la app (no se declara como dato de la app).
- **Identificadores → ID del dispositivo**: no (no hay IDFA, IDFV ni ID de instalación).
- **Datos de uso → Datos de publicidad, Otros datos de uso**: no.
- **Diagnóstico → Datos de fallos, Datos de rendimiento, Otros datos de diagnóstico**: no hay SDK de fallos ni de rendimiento. Los informes de fallos que el usuario comparte con Apple los gestiona Apple, no la app.
- **Otros datos**: no.

### 4. Rastreo

- "¿Esta app rastrea a los usuarios?" (*tracking*: vincular datos de la app con datos de otras empresas para publicidad, o compartirlos con *data brokers*): **No**. No hay publicidad ni SDK de terceros; no se pide permiso de App Tracking Transparency.
- Si en el futuro se agregan anuncios (idea del dueño: con más de 10 000 usuarios), **hay que rehacer estas respuestas**, el manifiesto de privacidad (`ios.privacyManifests`), probablemente pedir permiso de rastreo (ATT), actualizar la política y la clasificación por edad (pregunta de publicidad) antes de publicar esa versión.

### 5. Resultado esperado en la ficha

Apple mostrará "**Datos vinculados a ti**": Información de contacto, Ubicación, Contenido del usuario, Identificadores, Datos de uso. Y **ninguno** en "Datos usados para rastrearte".

## Diferencias entre la política de privacidad y el código

Ninguna bloqueaba el envío. Las dos primeras **se corrigieron el 15 dic 2026** en la landing (`apps/landing/public/privacidad/index.html` y `en/privacy/index.html`, "Última actualización: 15 de diciembre de 2026"):

1. **Fotos en iPhone** (sección 5, "Permisos de la app"): la política dice que la app no pide acceso a las fotos. En iPhone, al compartir el resultado, la hoja de compartir del sistema ofrece **"Guardar imagen"**, y para eso iOS pide el permiso de **solo agregar** a Fotos (`NSPhotoLibraryAddUsageDescription` en `app.json`); la app no puede leer las fotos. Sugerencia: "La app no pide acceso a tu ubicación, cámara, micrófono, contactos ni archivos, y no puede ver tus fotos. En iPhone, si eliges «Guardar imagen» al compartir un resultado, iOS te pide permiso para agregar esa imagen a Fotos."
2. **Resumen de la política** ("En resumen"): dice "La cuenta es opcional, se crea con Google…" ("is created with Google") y "Tu correo y tu nombre de Google nunca se muestran". Las secciones 3, 8 y 12 ya dicen "Google o Apple". Sugerencia: "se crea con Google o con Apple" y "Tu correo y tu nombre de Google o Apple nunca se muestran".
3. **"Cuando esté disponible"** (app para iPhone): se quita al publicar (ya está en `publicar-app-store.md`, fase D).
4. **Registros del servidor con la IP** (sección 9): la política lo dice; en Apple no hay un tipo "dirección IP" y la IP no se usa para ubicar ni identificar a nadie, así que no se declara (Apple solo lo pide si se usa para deducir la ubicación aproximada).

Fuera de eso, la política y el código coinciden: datos de la cuenta, país, partidas con sus toques, reportes y bloqueos, plataforma, token de Apple cifrado solo para revocar, borrado inmediato al eliminar la cuenta, sin analítica ni rastreo de terceros.
