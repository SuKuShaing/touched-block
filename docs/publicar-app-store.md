# Publicar en la App Store (iPhone) con EAS: pasos y pendientes

**Última actualización**: 15 dic 2026.
**Estado** (15 dic 2026): el proyecto quedó listo para compilar en EAS (`apps/client/eas.json`, `.easignore` en la raíz, ajustes de iOS en `app.json` y `apps/client/locales/`). La app ya existe en App Store Connect (nombre "Touched Block", Apple ID **6847803101**, ya puesto como `ascAppId` en `eas.json`). Todavía no se ha hecho ningún build de iOS. **Lo que sigue (dueño)**: terminar la fase A (`eas login` / `eas init` hechos el 15 dic 2026; falta registrar el iPhone con `eas device:create`) y después el build de desarrollo (fase B).

**Ficha preparada (Claude, 15 dic 2026)** en [`app-store/`](app-store/): textos en es-MX y en-US con conteos ([`ficha.md`](app-store/ficha.md)), etiquetas de privacidad ([`privacidad-etiquetas.md`](app-store/privacidad-etiquetas.md)), cuestionario de edad, resultado esperado **4+** ([`clasificacion-edad.md`](app-store/clasificacion-edad.md)), notas para el revisor, cuenta de prueba y declaración de comerciante ([`revision.md`](app-store/revision.md)) y capturas en `app-store/capturas/`. Comprobado en el código: hay **eliminación de cuenta dentro de la app** (5.1.1(v)) y **Sign in with Apple** en iOS (4.8); no hay bloqueos por eso.

**Pendientes que bloquean la publicación** (además de los pasos de abajo):
- **Versión (decidido el 15 dic 2026)**: la próxima versión, para **Android y iOS**, será la **0.5.8** (el código ya cambió con la actualización a Expo 58.1). Antes del build de producción (fase C, paso 1) se sube `version` en `app.json` a `0.5.8` (y `versionCode` de Android a 15 cuando se compile para Play) y se cambia el número de la versión de App Store Connect de **1.0** a **0.5.8**, para que coincida con el build. Las dos tiendas llevan el mismo número de versión visible.
- **Declaración de comerciante de la UE** (DSA): la cuenta se declara **comerciante** (decisión del dueño). Dónde y qué datos: [`app-store/revision.md`](app-store/revision.md), "Declaración de comerciante". Sin ella, la app no puede estar en los países de la UE.
- **Cuestionario nuevo de clasificación por edad**: respuestas en [`app-store/clasificacion-edad.md`](app-store/clasificacion-edad.md).
- **China continental**: **excluirla** de la disponibilidad (requisitos de licencia de juegos, registro ICP y declaraciones propias que solo puede tramitar una empresa en China; ver [`app-store/ficha.md`](app-store/ficha.md), "Disponibilidad"). Así tampoco aplica el aviso de **AIGC**.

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

1. [ ] **Claude** · Antes de compilar: subir `version` en `app.json` a `0.5.8` (decidido el 15 dic 2026; App Store Connect se cambia de 1.0 a 0.5.8, ver "Número de versión") (es la versión visible, `CFBundleShortVersionString`; el número de build lo pone EAS), `tsc`, tests y que el `ascAppId` esté en `eas.json`. Commit.
2. [ ] **Tú** · `eas build -p ios --profile production` (los certificados ya existen; para la tienda EAS crea un perfil "App Store", sin elegir dispositivos). El número de build remoto se inicia solo (sin `ios.buildNumber` en `app.json` arranca en 1; el build de desarrollo puede haberlo creado ya) y `autoIncrement` lo sube en cada build de producción. Si alguna vez hubiera que fijarlo a mano: `eas build:version:set -p ios`.
3. [ ] **Tú** · `eas submit -p ios --latest` (o `--profile production`). Pide entrar con la cuenta de Apple; puede ofrecer crear una **clave de la API de App Store Connect** para no pedir la contraseña cada vez: **Sí, que EAS la cree y la guarde**. Apple procesa el build (5 a 30 min) y llega un correo.
4. [ ] **Tú** · TestFlight: App Store Connect → la app → TestFlight → **Pruebas internas** → crear un grupo (p. ej. "Yo") y agregarte (internos: hasta 100 personas del equipo, sin revisión de Apple). Instalar la app **TestFlight** en el iPhone y aceptar la invitación. Esta versión **reemplaza** al build de desarrollo (mismo bundle ID; los datos locales se conservan). Repetir lo esencial de la fase B, paso 5, ahora sin Metro. Para testers externos (fuera del equipo) Apple pide una revisión beta corta.
5. [ ] **Tú** · Si Apple manda un correo por razones faltantes del manifiesto de privacidad ("ITMS-91053: Missing API declaration"), pasárselo a Claude: se agregan en `ios.privacyManifests` y hace falta otro build.

### Ficha de la App Store (App Store Connect → la app → versión 1.0 / Información de la app)

Todo lo de esta sección está preparado en [`app-store/`](app-store/) (Claude, 15 dic 2026); aquí queda solo la lista. Límites de Apple (comprobados el 15 dic 2026): nombre 30, subtítulo 30, texto promocional 170, descripción 4000, **palabras clave 100 bytes** (separadas por coma, sin espacios), novedades 4000 (no se pide en la primera versión).

- [x] **Claude** · Textos en Español (México) e Inglés (EE. UU.): subtítulo, texto promocional, palabras clave y descripción, con sus conteos, adaptados de la ficha de Play (sin mencionar Android ni Google Play; el login dice "con Apple o con Google"). En [`app-store/ficha.md`](app-store/ficha.md). (hecho: 15 dic 2026)
- [ ] **Tú** · Categoría: **Juegos**, subcategorías **Casual** y **Puzle** (en la App Store no hay subcategoría "Arcade"; ver la ficha). Copyright `2026 Touched Block`. Precio: **gratis**. Disponibilidad: todos los países **menos China continental**.
- [ ] **Tú** · URLs por idioma (las seis comprobadas el 15 dic 2026): soporte `https://touchedblock.app/soporte/` y `/en/support/`, marketing `https://touchedblock.app/` y `/en/`, política de privacidad `https://touchedblock.app/privacidad/` y `/en/privacy/`.
- [ ] **Claude** · Capturas en `app-store/capturas/{es,en}/`: la página de especificaciones de Apple (consultada el 15 dic 2026) pide como **obligatoria** al menos una de **iPhone con Dynamic Island, pantalla mediana** (6,1": 1206 × 2622 o 1179 × 2556); la de **pantalla grande** (6,9": 1320 × 2868, 1290 × 2796 o 1260 × 2736) es opcional. Se hacen las dos (`61/` y `69/`). Hasta 10 por tamaño, PNG o JPG **sin transparencia**. Como `supportsTablet` es `false`, no hacen falta de iPad. Detalle en la ficha, "Capturas".
- [ ] **Tú** · Clasificación por edad (cuestionario nuevo): respuestas en [`app-store/clasificacion-edad.md`](app-store/clasificacion-edad.md). Resultado esperado: **4+**.
- [ ] **Tú** · **Privacidad de la app** (etiquetas): respuestas comprobadas en el código en [`app-store/privacidad-etiquetas.md`](app-store/privacidad-etiquetas.md) (7 tipos de datos, todos vinculados, ninguno para rastreo). Las dos diferencias con la política de la landing (fotos en iPhone y el resumen que decía "se crea con Google") se corrigieron el 15 dic 2026.
- [ ] **Tú** · **Información para la revisión**: "Se requiere iniciar sesión" con la **misma cuenta de Google de revisión de Play** (correo y contraseña **solo en App Store Connect**), contacto del dueño y las notas en inglés de [`app-store/revision.md`](app-store/revision.md) (cómo jugar como invitado, Sign in with Apple, **eliminar la cuenta**, reportar y bloquear). Si el revisor prueba en un iPad, la app corre en modo iPhone (`supportsTablet: false`).
- [ ] **Tú** · **Declaración de comerciante de la UE** (DSA): declarar **comerciante** (decisión del dueño). Negocios → Acuerdos → Cumplimiento → Digital Services Act; pide dirección, teléfono y correo que se **publican** en la ficha de la UE, con verificación. Detalle en [`app-store/revision.md`](app-store/revision.md). Datos personales: solo los escribe el dueño.
- [ ] **Tú y Claude** · Número de versión: **decidido (15 dic 2026): 0.5.8** en Android y en iOS. Claude sube `version` en `app.json` a `0.5.8` antes del build de producción (fase C, paso 1); el dueño cambia en App Store Connect la versión "1.0" a **0.5.8** (solo se puede elegir un build cuya versión coincida). TestFlight no tiene esta restricción.
- [ ] **Tú** · Elegir el build en la versión, "Publicación: manual" (para lanzar cuando quieras) y **Enviar a revisión**. Si la rechazan, pasarle a Claude el mensaje completo de Apple.

## D. Al publicar

- [ ] **Claude** · Landing (`apps/landing/public/index.html` y `en/index.html`): cambiar "Próximamente en / Coming soon to the App Store" por el enlace a la ficha (`https://apps.apple.com/app/id<ascAppId>`) en los tres lugares de cada página (portada, sección de descarga y meta descripciones "pronto en App Store"). Usar el distintivo oficial de Apple si se pone una imagen.
- [ ] **Claude** · Políticas (`apps/landing/public/privacidad/index.html` y `en/privacy/index.html`): quitar "cuando esté disponible" / "once it's available" de la app para iPhone (tres lugares en cada una).
- [ ] **Claude** · Actualizar `pendientes.md`, `historia-y-decisiones.md`, `CLAUDE.md` y esta lista.

## Qué no se puede comprobar sin el iPhone

- Que `pnpm install` del monorepo funcione en los servidores de EAS con pnpm 12 (se fijó la versión en `eas.json`; si falla, el log lo dice en "Install dependencies").
- Sonido real (react-native-audio-api) y su latencia, la háptica, la hoja de compartir con "Guardar imagen", los dos logins nativos, las zonas seguras con la isla, la barra de pestañas con desenfoque (`expo-blur`) y el rendimiento.
- Si Apple pide razones extra del manifiesto de privacidad (llega por correo tras subir el build).
