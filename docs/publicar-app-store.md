# Publicar en la App Store (iPhone) con EAS: pasos y pendientes

**Última actualización**: 15 dic 2026.
**Estado** (15 dic 2026): el proyecto quedó listo para compilar en EAS (`apps/client/eas.json`, `.easignore` en la raíz, ajustes de iOS en `app.json` y `apps/client/locales/`). La app ya existe en App Store Connect (nombre "Touched Block", Apple ID **6847803101**, ya puesto como `ascAppId` en `eas.json`). Todavía no se ha hecho ningún build de iOS. **Lo que sigue (dueño)**: terminar la fase A (`eas login` / `eas init` hechos el 15 dic 2026; falta registrar el iPhone con `eas device:create`) y después el build de desarrollo (fase B).

**Pendientes que bloquean la publicación** (además de los pasos de abajo):
- **Versión**: App Store Connect creó la versión **1.0** y la app está en **0.5.7** (`version` de `app.json`). Hay que resolverlo **antes del build de producción** (fase C, paso 1): o se sube `version` en `app.json` a 1.0, o se cambia la versión en App Store Connect a la del build. Detalle en la ficha (paso "Número de versión").
- **Declaración de comerciante de la UE** (estado de comerciante, Ley de Servicios Digitales/DSA): App Store Connect la pide antes de distribuir en la UE (Negocios → Cumplimiento / Comercio). Sin ella, la app no puede estar en los países de la UE.
- **Cuestionario nuevo de clasificación por edad**: App Store Connect avisa de preguntas nuevas; responderlo en la ficha (paso "Clasificación por edad").
- El aviso de requisitos de **AIGC para China continental** no aplica mientras no se distribuya en China (al elegir la disponibilidad, revisar si China continental queda incluida).

**Cómo usarlo**: al terminar un paso, cambia `[ ]` por `[x]` y agrega la fecha, por ejemplo "(hecho: 15 dic 2026)". Cada paso dice quién lo hace: **Tú** (el dueño) o **Claude**. Este repo es público: aquí no van contraseñas, el correo de la cuenta de Apple, el Team ID ni el correo o la contraseña de la cuenta de revisión.

Todos los comandos se corren en **PowerShell, dentro de `apps/client`** (EAS se usa desde la carpeta de la app, no desde la raíz del monorepo). En esta máquina no hay npm: `pnpm dlx eas-cli@latest …` en vez de `npx eas …`. Para no escribirlo cada vez se puede instalar una vez con `pnpm add -g eas-cli` y usar `eas …` (en lo que sigue se escribe `eas` por brevedad). Al correr `pnpm dlx eas-cli`, pnpm pregunta si aprueba los scripts de instalación de `dtrace-provider` y `protobufjs`: no elegir ninguno (solo Enter); no hacen falta.

## La estrategia: pocos builds en la nube

El plan **Free** de Expo trae **15 builds de iOS** (y 15 de Android), con 1 build de macOS a la vez, tope de 45 min por build y cola de prioridad baja (en horas punta, esperas de 90 min o más). Fuente: <https://expo.dev/pricing> (consultada el 14 dic 2026; la página no dice si el cupo se renueva cada mes: revisar el uso en expo.dev → Billing). Un build que falla también gasta cupo.

Por eso:

1. **Un solo build de desarrollo** (`development`: `expo-dev-client`, distribución interna, el iPhone registrado). Se instala una vez. Ese build no lleva el código del juego: lo pide al **Metro del PC con Windows**, así que **cada arreglo de JavaScript/TypeScript se ve al instante, sin compilar de nuevo**.
2. **Solo se vuelve a compilar si cambia algo nativo**: una librería nativa nueva o actualizada, un plugin, `app.json` (permisos, íconos, `infoPlist`, `locales`, esquemas de URL) o la versión de Expo. Los cambios en `src/`, el motor o los textos no lo necesitan.
3. **Un build de producción** (`production`) → `eas submit` → **TestFlight** en el iPhone para revisar la versión real de release → revisión de Apple.
4. **Sin build `preview`**: TestFlight ya prueba el binario de release exacto que va a la tienda, sin gastar otro build. Si alguna vez hiciera falta un release instalable sin TestFlight (p. ej. para un iPhone que no puede usar TestFlight), se agrega un perfil `preview` con `"distribution": "internal"` en `eas.json`.

Mínimo: **2 builds** hasta la tienda. Más adelante, para mandar arreglos de JS sin pasar por la revisión, se puede evaluar EAS Update (`expo-updates`; es un cambio nativo, así que habría que incluirlo en un build).

## Qué quedó preparado en el repo (Claude, 14 dic 2026)

- [x] **Claude** · `apps/client/eas.json` (14 dic 2026):
  - `cli`: EAS CLI `>= 28.3.0`, `appVersionSource: "remote"` (EAS guarda el número de build de iOS y lo sube solo en cada build de producción: `autoIncrement`) y sin preguntas de notificaciones push (la app no las usa).
  - Perfil `base`: Node `24.23.0` y pnpm `12.16.1` (las mismas de este PC y del CI; la imagen de EAS trae pnpm 11) y las variables públicas de producción: `EXPO_PUBLIC_API_URL=https://api.touchedblock.app` y `EXPO_PUBLIC_GOOGLE_CLIENT_ID` (el Client ID **web**, el mismo de la web y de Android). `apps/client/.env` (que apunta a `localhost`) está en `.gitignore` y no se sube.
  - `development`: `developmentClient: true`, `distribution: "internal"`.
  - `production`: `distribution: "store"`, `autoIncrement: true`.
  - `submit.production.ios`: `"ascAppId": "6847803101"` (agregado el 15 dic 2026, fase A, paso 6). El `ascAppId` no es secreto.
  - Nunca `EXPO_PUBLIC_UNLOCK_ALL`, `TB_TEST_APK` ni `EXPO_PUBLIC_AUTH_DEV_FAKE` en un perfil: lo vigila `src/lib/unlockGuard.test.ts`.
- [x] **Claude** · `.easignore` en la raíz (EAS lo lee solo ahí y reemplaza a todos los `.gitignore`, por eso los repite): no sube `node_modules`, `.env`, `entregas/`, `apps/client/android/`, `apps/client/ios/`, `docs/`, `legacy/`, `config_logros/`, la landing, `.agents/` ni `Videos_publicitarios/`. **Si se agrega una regla a un `.gitignore`, copiarla también aquí.**
- [x] **Claude** · `app.json` (iOS): `ITSAppUsesNonExemptEncryption = false` (`ios.config.usesNonExemptEncryption`; solo HTTPS, que está exento: App Store Connect no pide documentos de exportación), manifiesto de privacidad (`ios.privacyManifests`: las razones de UserDefaults, marcas de tiempo de archivos, hora de arranque y espacio en disco que declaran React Native, expo-file-system, expo-constants, expo-localization y expo-system-ui; cubren también lo que usan sin manifiesto propio expo-sharing, react-native-audio-api y el SQLite de expo-sqlite; sin rastreo), `NSPhotoLibraryAddUsageDescription` (la hoja de compartir de iOS ofrece "Guardar imagen" con la tarjeta del resultado: sin ese texto la app se cierra al tocarlo) y `locales` con `apps/client/locales/es.json` y `en.json` (nombre "Touched Block" y los textos de permisos en los dos idiomas; el español es el idioma base, `CFBundleDevelopmentRegion: es`).
- [x] **Claude** · `expo-dev-client` ya estaba instalado (desde el 16 nov 2026, con la app Android): solo actúa en los builds de desarrollo; el APK/AAB de release no cambia.
- [x] **Claude** · Comprobado sin Mac (14 dic 2026): `expo prebuild -p ios` (corrido en WSL, porque en Windows Expo se salta iOS) genera el `Info.plist` con los esquemas `touchedblock`, `app.touchedblock` y el de Google (`com.googleusercontent.apps.1065315828810-pgb0…`), ATS sin cargas arbitrarias, `ITSAppUsesNonExemptEncryption = false`, solo iPhone, iOS 16.4 o superior, escenas (Xcode 27); `TouchedBlock.entitlements` con Sign in with Apple; `PrivacyInfo.xcprivacy` con las cuatro categorías; `InfoPlist.strings` en `es.lproj` y `en.lproj`; ícono 1024×1024 sin transparencia. El bundle de iOS (`expo export -p ios`) compila y lleva la API de producción. La configuración de Android no cambió (sección `android` de `app.json` idéntica); lo único que toca a Android es que, por `locales`, el próximo `expo prebuild` de Android escribe `values-b+es/strings.xml` y `values-b+en/strings.xml` **vacíos** (los JSON solo tienen la clave `ios`), sin efecto en la app.

## A. Preparación (una vez)

1. [x] **Tú** · Cuenta en <https://expo.dev> (gratis). Después, en PowerShell: `pnpm add -g eas-cli` y `eas login`. (hecho: 15 dic 2026.)
2. [x] **Tú** · En `apps/client`: `eas init`. Crea el proyecto en expo.dev y agrega a `app.json` `extra.eas.projectId` (y quizá `owner`). Esos valores no son secretos: **se commitean** (avisarle a Claude para que lo haga). (hecho: 15 dic 2026: proyecto **@sukushaing/touched-block**, `extra.eas.projectId` `183c5247-df11-4c46-bc46-44c190144fb8` y `owner` `sukushaing` en `app.json`. `eas init` también escribe en `app.json` valores que calculan los plugins (`asyncRoutes`, `supportsRTL`…): se descartaron y quedaron solo esos dos.)
3. [ ] **Tú** · Comprobar qué se subiría (no gasta builds): `eas build:inspect -p ios --stage archive --output ..\..\..\eas-archive` (carpeta fuera del repo; debe pesar pocos MB y no tener `.env`, `entregas`, `android` ni `node_modules`). Borrar la carpeta después.
4. [x] **Tú** · Revisar en <https://developer.apple.com/account> → Identifiers que el App ID `app.touchedblock` siga con **Sign in with Apple** (se creó el 19 nov 2026, `despliegue.md`, sección 6.1). EAS crea los certificados y perfiles por su cuenta. (hecho: 15 dic 2026: el App ID existe con Sign in with Apple como App ID principal; también tiene In-App Purchase, activado por defecto y sin usar.)
5. [x] **Tú** · Crear la app en <https://appstoreconnect.apple.com> → Apps → **+** → Nueva app: plataforma iOS; nombre `Touched Block: toca y cuenta` (el mismo de Play; si está tomado, otro de hasta 30 caracteres); idioma principal **Español (México)** (el más cercano al es-419 de Play); bundle ID `app.touchedblock`; SKU `touchedblock`; acceso completo. Si se salta este paso, `eas submit` ofrece crearla. (hecho: 15 dic 2026: nombre **"Touched Block"** (estaba libre), iOS, Español (México), bundle ID `app.touchedblock`, SKU `touchedblock`, acceso completo; se aceptaron los términos de App Store Connect. Apple creó la versión **1.0** "En preparación para el envío": ver el pendiente de la versión arriba.)
6. [x] **Tú** · Copiar el **Apple ID** de la app (App Store Connect → la app → Información de la app → "Apple ID", un número) y pasárselo a Claude para ponerlo como `ascAppId` en `eas.json` (`submit.production.ios`). (hecho: 15 dic 2026: Apple ID **6847803101**, puesto como `ascAppId` por Claude.)
7. [ ] **Tú** · Registrar el iPhone de prueba: `eas device:create` → entrar con la cuenta de Apple (con verificación en dos pasos) → elegir **Website**. Abrir el enlace o el QR **en Safari del iPhone** → "Download Profile" → Ajustes → "Perfil descargado" → **Instalar** (pide el código del iPhone). Al terminar, Safari muestra que el dispositivo quedó registrado. Hacerlo **con tiempo**: en cuentas de Apple nuevas o recién renovadas, Apple puede tardar 24 a 72 h en dejar usar un dispositivo nuevo, y el primer build con él puede fallar.
8. [ ] **Tú** · Activar el **Modo de desarrollador** en el iPhone (iOS 16+): Ajustes → Privacidad y seguridad → Modo de desarrollador → activar → reiniciar → confirmar "Activar". La opción aparece recién cuando hay instalada una app de desarrollo (si no se ve, instalar primero el build de la fase B y volver aquí).

## B. Build de desarrollo y pruebas desde Windows

1. [ ] **Tú** · `eas build -p ios --profile development`. Respuestas:
   - Bundle identifier: `app.touchedblock` (ya está en `app.json`).
   - "Do you want to log in to your Apple account?": **Sí** (Apple ID + código de dos pasos).
   - Certificado de distribución y perfil de aprovisionamiento: **dejar que EAS los cree y los guarde** (Yes / Generate new).
   - "Select devices for the ad hoc build": marcar el iPhone registrado.
   - Push notifications: no debería preguntar (`promptToConfigurePushNotifications: false`); si pregunta, **No**.
   - "iOS app only uses standard/exempt encryption?": no debería preguntar (ya está en `app.json`); si pregunta, **Sí**.
   El build espera en la cola y tarda (en horas punta, más de una hora). Si falla, pasar a Claude el enlace del build o el texto del error (pestaña Logs en expo.dev): se corrige y se repite.
2. [ ] **Tú** · Instalarlo: en la página del build en expo.dev → **Install** → escanear el QR con la cámara del iPhone → instalar. La app "Touched Block" aparece con el lanzador de desarrollo.
3. [ ] **Tú** · Arrancar Metro en el PC, en `apps/client`, **con las variables de producción** (el `.env` local apunta a `localhost`, que en el iPhone no existe; las variables puestas en la terminal ganan al `.env`):
   ```powershell
   $env:EXPO_PUBLIC_API_URL = 'https://api.touchedblock.app'
   $env:EXPO_PUBLIC_GOOGLE_CLIENT_ID = '1065315828810-mr72tnt45h219lvr056efbojdjpvman0.apps.googleusercontent.com'
   pnpm exec expo start --dev-client --clear
   ```
   (`--clear` la primera vez y cada vez que cambien esas variables: van incrustadas en el bundle).
   - **Misma red Wi-Fi** del PC y del iPhone. La red de Windows debe ser **Privada** y el Firewall debe dejar entrar el puerto 8081. Una vez, en PowerShell **como administrador**: `New-NetFirewallRule -DisplayName "Metro 8081" -Direction Inbound -Protocol TCP -LocalPort 8081 -Action Allow -Profile Private`.
   - Si no conecta por la red local (Wi-Fi de invitados, aislamiento de clientes), usar `pnpm exec expo start --dev-client --tunnel`. Si pide instalar `@expo/ngrok` y falla por falta de npm: `pnpm add -g @expo/ngrok@^4.1.0` y repetir.
4. [ ] **Tú** · Abrir la app en el iPhone: la primera vez iOS pregunta por la **red local**: **Permitir**. Elegir el servidor del PC en la lista (o escanear con la cámara el QR de la terminal). Cada cambio del código se recarga solo; para recargar a mano, agitar el iPhone → Reload.
5. [ ] **Tú y Claude** · Probar en el iPhone (anotar lo que falle):
   - **Sign in with Apple**: botón blanco arriba del de Google; primer login con nombre y correo (probar también "Ocultar mi correo"); cerrar sesión y volver a entrar (ya sin nombre).
   - **Google**: login con el cliente iOS (vuelve a la app por el esquema `com.googleusercontent.apps…`).
   - **Eliminar cuenta** (Perfil → Sesión → Eliminar cuenta) con una cuenta de Apple de prueba, y ver que la app desaparece de Ajustes → [tu nombre] → Iniciar sesión con Apple.
   - **Sonido** (sintetizador, con el interruptor de silencio del iPhone puesto y quitado) y **vibración** (háptica).
   - **Compartir** la tarjeta del resultado y de un premio: la imagen y el texto juntos; **"Guardar imagen"** debe pedir permiso con el texto en el idioma del iPhone y guardar en Fotos sin cerrarse; copiar.
   - Pantalla: **solo vertical**, la isla o muesca y la barra de inicio sin tapar nada (zonas seguras), la barra de pestañas, teclado al cambiar el nombre de usuario.
   - **Idioma**: iPhone en español y en inglés; "Idioma" del Perfil; nombre de la app bajo el ícono.
   - **Recorrido de la pantalla final**, tutoriales, partida completa validada por el servidor, rankings, reto diario, reportar y bloquear (toque sostenido).
   - **Sin conexión**: terminar una partida en modo avión, volver a tener red y reabrir: debe salir "Se guardó una partida que había quedado pendiente" (cola `tb_pend1`).
   - Volver desde segundo plano en plena partida (ciclo de vida, pausa).
6. **Cómo pasarle los errores a Claude**: captura de pantalla del iPhone (lateral + subir volumen) o la pantalla roja del error; el texto de la terminal de Metro (ahí salen los `console.log` y los errores de JS); qué se tocó justo antes. Con Metro corriendo, Claude también puede leer los registros y errores de la app desde el PC (MCP de Metro). Un cierre **nativo** (la app se cierra sin pantalla roja) no sale en Metro: Ajustes → Privacidad y seguridad → Análisis y mejoras → Datos de análisis → archivo `TouchedBlock-…` → compartir el texto.
7. [ ] **Claude** · Corregir lo que falle **en JS** (se ve al instante, sin build). Si hace falta un cambio **nativo**, juntarlos todos y hacer **un** build de desarrollo nuevo (vuelve a la fase B, paso 1).

## C. Build de producción, TestFlight y revisión

1. [ ] **Claude** · Antes de compilar: resolver la diferencia de versión (App Store Connect tiene 1.0, `app.json` 0.5.7; ver la ficha, "Número de versión"), subir `version` en `app.json` si corresponde (es la versión visible, `CFBundleShortVersionString`; el número de build lo pone EAS), `tsc`, tests y que el `ascAppId` esté en `eas.json`. Commit.
2. [ ] **Tú** · `eas build -p ios --profile production` (los certificados ya existen; para la tienda EAS crea un perfil "App Store", sin elegir dispositivos). El número de build remoto se inicia solo (sin `ios.buildNumber` en `app.json` arranca en 1; el build de desarrollo puede haberlo creado ya) y `autoIncrement` lo sube en cada build de producción. Si alguna vez hubiera que fijarlo a mano: `eas build:version:set -p ios`.
3. [ ] **Tú** · `eas submit -p ios --latest` (o `--profile production`). Pide entrar con la cuenta de Apple; puede ofrecer crear una **clave de la API de App Store Connect** para no pedir la contraseña cada vez: **Sí, que EAS la cree y la guarde**. Apple procesa el build (5 a 30 min) y llega un correo.
4. [ ] **Tú** · TestFlight: App Store Connect → la app → TestFlight → **Pruebas internas** → crear un grupo (p. ej. "Yo") y agregarte (internos: hasta 100 personas del equipo, sin revisión de Apple). Instalar la app **TestFlight** en el iPhone y aceptar la invitación. Esta versión **reemplaza** al build de desarrollo (mismo bundle ID; los datos locales se conservan). Repetir lo esencial de la fase B, paso 5, ahora sin Metro. Para testers externos (fuera del equipo) Apple pide una revisión beta corta.
5. [ ] **Tú** · Si Apple manda un correo por razones faltantes del manifiesto de privacidad ("ITMS-91053: Missing API declaration"), pasárselo a Claude: se agregan en `ios.privacyManifests` y hace falta otro build.

### Ficha de la App Store (App Store Connect → la app → versión 1.0 / Información de la app)

Los textos salen de `play-store/ficha.md` (español y su sección en inglés). Límites de Apple: nombre 30, **subtítulo 30**, texto promocional 170, descripción 4000, **palabras clave 100** (separadas por coma, sin espacios), novedades 4000.

- [ ] **Claude** · Preparar en `docs/app-store/ficha.md` (cuando se llegue aquí): subtítulo, palabras clave y textos en Español (México) e Inglés (EE. UU.), adaptados de la ficha de Play (sin mencionar Android ni Google Play).
- [ ] **Tú** · Categoría principal **Juegos → Arcade** (la misma de Play); secundaria opcional **Juegos → Puzle**. Precio: **gratis**. Disponibilidad: todos los países.
- [ ] **Tú** · URLs: soporte `https://touchedblock.app/soporte/`, marketing `https://touchedblock.app/`, política de privacidad `https://touchedblock.app/privacidad/` (en inglés: `/en/privacy/` y `/en/support/`).
- [ ] **Claude** · Capturas: Apple pide al menos una del tamaño **6,9"** (1320 × 2868, 1290 × 2796 o 1260 × 2736 en vertical); si no hay, usa las de **6,5"** (1284 × 2778 o 1242 × 2688). Hasta 10 por tamaño, PNG o JPG **sin transparencia**. Se pueden sacar en el iPhone de prueba (si es de otro tamaño, recortar o rehacer) o con Playwright a 440 × 956 con escala 3 (= 1320 × 2868), usando las mismas escenas de `play-store/capturas/` y `capturas-en/`. Como `supportsTablet` es `false`, no hacen falta capturas de iPad.
- [ ] **Tú** · Clasificación por edad (cuestionario nuevo de Apple): todo **No / Ninguno** (sin violencia, miedo, sexo, groserías, drogas, apuestas ni compras), salvo **contenido generado por usuarios: Sí** (el nombre de usuario lo escribe el jugador y es público, igual que en el IARC de Play, `play-store/formularios.md`, sección 4). Sin chat ni mensajes; sin navegador web sin restricciones. Aceptar la edad que calcule.
- [ ] **Tú** · **Privacidad de la app** ("etiquetas de privacidad"), traducido de la Seguridad de los datos de Play (`play-store/formularios.md`, sección 6). ¿Se recopilan datos? **Sí**. Ninguno se usa para **rastreo** ni publicidad. Para cada tipo: "vinculado a la identidad del usuario": **Sí**; finalidad indicada:
  | Tipo de Apple | Qué es | Finalidad |
  |---|---|---|
  | Información de contacto → Correo electrónico | correo de Google o Apple (privado) | Funcionalidad de la app |
  | Información de contacto → Nombre | nombre de Google o Apple (privado, solo para proponer el nombre de usuario) | Funcionalidad de la app |
  | Identificadores → ID de usuario | ID interno, `sub` de Google/Apple y nombre de usuario público | Funcionalidad de la app |
  | Ubicación → Ubicación aproximada | país (de la región del teléfono; editable, público) | Funcionalidad de la app |
  | Contenido del usuario → Contenido de juegos | partidas (semilla, toques, resultado), récords, retos y misiones | Funcionalidad de la app |
  | Contenido del usuario → Otro contenido del usuario | nombre de usuario escrito por el jugador y comentario opcional de un reporte | Funcionalidad de la app |
  | Datos de uso → Interacción con el producto | a quién sigue, invitaciones, bloqueos, reportes; plataforma de cada partida | Funcionalidad de la app; Análisis |
  No se recopilan: finanzas, salud, ubicación precisa, contactos, fotos (la imagen para compartir se dibuja en el teléfono), audio, historial de navegación o de búsqueda, identificadores de dispositivo o publicidad, datos de diagnóstico ni de fallos (no hay Sentry, Crashlytics ni analítica). Las partidas de invitado también se envían (sin cuenta), pero Apple pregunta por los datos en general: con las de arriba queda cubierto.
- [ ] **Tú** · **Información para la revisión** (App Review Information):
  - "Se requiere iniciar sesión": **Sí**, con la **cuenta de Google de revisión** (la misma de Play; correo y contraseña **solo en App Store Connect**, nunca en el repo). Avisar en las notas que también pueden usar **Sign in with Apple** con su propio Apple ID.
  - Contacto: nombre, teléfono y correo del dueño (solo en App Store Connect).
  - Notas (en inglés): adaptar el texto de `play-store/formularios.md`, sección 3 ("Otras instrucciones"), cambiando "On Android the only sign-in method is Google" por "On iPhone you can sign in with Apple or with Google". Incluir: cómo **eliminar la cuenta** dentro de la app (Perfil → Sesión → Eliminar cuenta; guía **5.1.1(v)**), cómo **reportar y bloquear** (guía **1.2**: filtro de nombres, reporte, bloqueo y contacto `contacto@touchedblock.app`) y que Sign in with Apple está porque hay login con Google (guía **4.8**).
  - Si el revisor prueba en un iPad, la app corre en modo iPhone (`supportsTablet: false`): conviene abrirla una vez así en TestFlight si hay un iPad a mano.
- [ ] **Tú** · **Declaración de comerciante de la UE** (DSA): en App Store Connect → Negocios (o el aviso de la página de apps), declarar si la cuenta es o no comerciante. Es obligatoria para distribuir en los países de la UE; si es comerciante, Apple muestra en la ficha de la UE los datos de contacto declarados.
- [ ] **Tú y Claude** · Número de versión (**decidir antes del build de producción**, fase C, paso 1): App Store Connect creó la versión "1.0" (15 dic 2026), pero el build lleva el `version` de `app.json` (`CFBundleShortVersionString`, hoy `0.5.7`) y solo se puede elegir un build cuya versión coincida. Antes de enviar, cambiar el número de la versión en App Store Connect al del build (o subir `version` en `app.json` antes del build de producción, fase C, paso 1). TestFlight no tiene esta restricción.
- [ ] **Tú** · Elegir el build en la versión, "Publicación: manual" (para lanzar cuando quieras) y **Enviar a revisión**. Si la rechazan, pasarle a Claude el mensaje completo de Apple.

## D. Al publicar

- [ ] **Claude** · Landing (`apps/landing/public/index.html` y `en/index.html`): cambiar "Próximamente en / Coming soon to the App Store" por el enlace a la ficha (`https://apps.apple.com/app/id<ascAppId>`) en los tres lugares de cada página (portada, sección de descarga y meta descripciones "pronto en App Store"). Usar el distintivo oficial de Apple si se pone una imagen.
- [ ] **Claude** · Políticas (`apps/landing/public/privacidad/index.html` y `en/privacy/index.html`): quitar "cuando esté disponible" / "once it's available" de la app para iPhone (tres lugares en cada una).
- [ ] **Claude** · Actualizar `pendientes.md`, `historia-y-decisiones.md`, `CLAUDE.md` y esta lista.

## Qué no se puede comprobar sin el iPhone

- Que `pnpm install` del monorepo funcione en los servidores de EAS con pnpm 12 (se fijó la versión en `eas.json`; si falla, el log lo dice en "Install dependencies").
- Sonido real (react-native-audio-api) y su latencia, la háptica, la hoja de compartir con "Guardar imagen", los dos logins nativos, las zonas seguras con la isla, la barra de pestañas con desenfoque (`expo-blur`) y el rendimiento.
- Si Apple pide razones extra del manifiesto de privacidad (llega por correo tras subir el build).
