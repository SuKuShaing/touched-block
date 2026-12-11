# Formularios de Play Console: respuestas listas para copiar

**Preparado**: 7 dic 2026, sobre el código de `main` (API `v0.9.0`, APK `0.5.3`) y la política de privacidad de la landing en su estado de ese día (que otro trabajo estaba editando).
**Para qué**: llenar **Política → Contenido de la app** en Play Console (fase 6 de `docs/publicar-play-store.md`) y, al final, la **solicitud de acceso a producción** (fase 8).

Cómo leerlo:

- Las respuestas van en el orden en que las muestra la consola. Los nombres de las opciones salen de las páginas de ayuda oficiales en español (es-419). Si la consola usa otras palabras, vale el sentido.
- **[DUEÑO]** marca lo que tienes que decidir o llenar tú.
- Google cambia estos formularios. Antes de enviar, compara con la consola; si algo no calza, avísale a Claude para actualizar este archivo.
- **Aquí no van credenciales.** El correo y la contraseña de la cuenta de prueba se escriben solo en Play Console.

Fuentes consultadas el 7 dic 2026: al final del documento.

## Estado en Play Console (11 dic 2026)

Guardado por el dueño el 10 y 11 dic 2026 (lo que difiere de lo preparado abajo va en negrita):

- **Política de privacidad**: `https://touchedblock.app/privacidad/`. **Anuncios**: No. **ID de publicidad**: No. **Apps gubernamentales, financieras y de salud**: No.
- **Estado de comerciante a nivel de app**: Sí, con la URL de términos `https://touchedblock.app/terminos/`.
- **Clasificación de contenido (IARC)**: correo `contacto@touchedblock.app`; interacción en línea: Sí; bloquear usuarios: Sí; reportar usuarios: Sí; **moderación de chat: No** (no hay chat); **interacción limitada a amigos invitados: No**.
- **Público objetivo**: 13–15, 16–17 y 18+.
- **Seguridad de los datos**: guardada, sin datos compartidos (sección 6).
- **Acceso a la app**: "Sí, hay partes restringidas", con la cuenta `revision@touchedblock.app` e instrucciones en inglés y español (inglés primero). **Falta**: que el dueño escriba la contraseña (solo en Play Console).
- **Categoría** Juego › Arcade; **contacto** `contacto@touchedblock.app` y sitio `https://touchedblock.app` (publicados); fichas es-419 y en-US (ver `ficha.md`).
- **Prueba cerrada "Prueba cerrada - Alpha"**: 0.5.5, los 177 países y el resto del mundo, listas "Mis Beta Testers" (17) y "Yo", contacto para comentarios `contacto@touchedblock.app`. Pendiente: "Enviar 18 cambios a revisión" (después de escribir la contraseña).

---

## 1. Política de privacidad

**URL**: `https://touchedblock.app/privacidad/`

Cumple lo que pide Google: es pública, está en una página web normal (no en un PDF), trata de esta app y la app la enlaza (inicio de sesión y pie del Perfil, con `lib/legal.ts`). Antes de enviar, abrirla y comprobar que carga.

---

## 2. Anuncios

**¿Tu app contiene anuncios?** → **No, mi app no contiene anuncios.**

No hay ningún SDK de anuncios. Ni el APK 0.5.3 ni el APK y el AAB de la 0.5.4 piden `com.google.android.gms.permission.AD_ID` (permisos comprobados con `aapt2 dump permissions`).

---

## 3. Acceso a la app

### Cómo funciona hoy

- **Sin iniciar sesión** se puede hacer casi todo: jugar, ver los rankings (mundial, por país, reto diario), jugar un reto a un amigo y el reto diario (1 intento), ver perfiles públicos y la Colección.
- **Hace falta cuenta** para: guardar puntajes en los rankings, seguir jugadores y ver el ranking de amigos, "¿Quién te invitó?", misiones del día, cambiar el nombre de usuario y el país, **reportar y bloquear** jugadores y **eliminar la cuenta**.
- En Android la cuenta se crea **solo con Google** (Credential Manager). La primera vez que alguien entra con Google se le crea la cuenta sola, con un nombre de usuario propuesto.

### Recomendación: declarar acceso restringido y dar una cuenta de Google de prueba

La opción "no hay restricciones" no sirve: reportar, bloquear y eliminar la cuenta (funciones que Google revisa por las políticas de contenido de usuarios y de borrado de cuenta) solo se ven con sesión. La página de detalles de acceso pide que, si la app usa "Acceder con Google", se dé "toda la información de la cuenta con instrucciones detalladas", y no dice que el revisor pueda usar su propia cuenta de Google. Por eso conviene una **cuenta de Google creada solo para la revisión**:

1. **[DUEÑO]** Crear una cuenta de Gmail nueva solo para esto (por ejemplo `touchedblock.review@…`; el nombre es tuyo). No usar tu cuenta personal.
2. **[DUEÑO]** Dejarla **sin verificación en 2 pasos** y con un correo o teléfono de recuperación tuyo. Google exige credenciales "accesibles en todo momento, reutilizables y válidas" y que no fallen por verificaciones de un solo uso. Riesgo conocido: al entrar desde un dispositivo nuevo, Google a veces pide "Verifica que eres tú". Para bajarlo, entra con esa cuenta en un par de dispositivos antes de enviar y no cambies la contraseña después.
3. **[DUEÑO]** Entrar a Touched Block con esa cuenta y dejarla con datos: jugar 3 o 4 partidas (que aparezca en el ranking), seguir a 1 o 2 jugadores y anotar el nombre de usuario que quedó (por ejemplo `revisor_play`).
4. **[DUEÑO]** En la consola: **Acceso a la app** → "Hay partes de mi app restringidas" (o como lo nombre la consola) → **+ Agregar instrucciones nuevas**.
   - Nombre de las instrucciones: `Google test account`
   - Nombre de usuario o correo: [correo de la cuenta de prueba]
   - Contraseña: [contraseña]
   - Otras instrucciones: el texto de abajo, **en inglés** (Google pide los detalles de acceso en inglés).
   - Marcar "Los datos de acceso de esta declaración permiten el acceso completo…" (es cierto: no hay compras ni niveles de pago).
   - "Permitir que Android use los datos de acceso para pruebas de rendimiento y compatibilidad": **Sí** (recomendado; solo usaría la cuenta de prueba).
5. **[DUEÑO]** Si cambias la contraseña o Google bloquea la cuenta, actualizar estos datos de inmediato: Google rechaza la app si los datos de acceso no funcionan.

### Texto para "Otras instrucciones" (en inglés, para pegar)

```
The core game works without signing in: tap "Jugar" (Play) on the home screen. Rankings, daily challenge, friend challenges and public profiles can also be viewed as a guest.

An account is only needed for: saving scores to the leaderboards, following players, daily missions, changing username/country, reporting and blocking players, and deleting the account. On Android the only sign-in method is Google.

To sign in: open the "Perfil" (Profile) tab and tap "Iniciar sesión con Google" (Sign in with Google). Choose the Google test account provided above. The first sign-in creates the game account automatically; no other credentials, codes or payments are needed. Any other Google account also works.

Account features:
- Report / block a player: in "Rankings", long-press (about half a second) a player's row, or open a player's profile and long-press it, then choose "Reportar" (Report) or "Bloquear" (Block). Reports are reviewed by the developer within 24 hours.
- Delete account: "Perfil" tab > "Sesión" section > "Eliminar cuenta" (Delete account) > confirm. Deletion is immediate and permanent; you would need to sign in again afterwards to keep testing (a new empty account is created). Web alternative: https://touchedblock.app/eliminar-cuenta/
- Username and country: "Perfil" tab.

The app is in Spanish. It has no ads and no in-app purchases.
```

> **Comprobar antes de enviar** ([DUEÑO] o Claude en el emulador): que los nombres de los botones y el camino del menú "⋯" (toque sostenido de ~500 ms en las filas del ranking y en el perfil público) sigan iguales en la versión que se sube. Si el revisor borra la cuenta de prueba, al volver a entrar se crea otra vacía con la misma cuenta de Google: no hace falta crear otra cuenta de Google.

Alternativa (no recomendada): declarar "todas las funciones están disponibles sin acceso especial" e indicar que se puede entrar con cualquier cuenta de Google. Es más simple, pero las páginas oficiales no confirman que Google lo acepte, y un rechazo retrasa la publicación.

---

## 4. Clasificación de contenido (cuestionario IARC)

Pasos (Google): Contenido de la app → Clasificación de contenido → **Iniciar** → correo para el IARC → categoría → cuestionario → **Resumen** → **Enviar**.

- **Correo**: `contacto@touchedblock.app` (decidido: 8 dic 2026), el mismo de soporte de la ficha. Ahí llega el certificado del IARC. No usar aquí ni escribir en el repo el correo de la cuenta de desarrollador.
- **Categoría**: **Juego** (no "Social", "Entretenimiento" ni "Referencia, noticias o educación").

Respuestas por tema. Las preguntas exactas solo se ven en la consola; esta lista sigue los temas oficiales del cuestionario (ayuda "Ratings questionnaire").

| Tema | Respuesta | Por qué |
|---|---|---|
| Violencia (violencia de cualquier tipo, sangre, muerte de personajes) | **No** | Se tocan bloques de color con números; al romperse sueltan partículas. No hay personajes, armas ni daño a seres vivos. |
| Miedo / contenido aterrador | **No** | |
| Sexualidad, desnudos, ropa provocativa | **No** | |
| Lenguaje soez u ofensivo | **No** | Los textos del juego no tienen groserías. Los nombres de usuario pasan por un filtro de palabras ofensivas y se pueden reportar. |
| Drogas, alcohol, tabaco (y incentivos a drogas ilegales) | **No** | |
| Humor grosero | **No** | |
| Apuestas o juegos de azar (con dinero real o simulados; casinos) | **No** | No hay premios en dinero, cajas de botín ni nada que se compre. Los premios de la Colección se ganan jugando. |
| Símbolos nazis, instrucciones criminales, situaciones sexuales de menores | **No** | |
| **Interacción en línea o intercambio de contenido** ("¿los usuarios pueden interactuar o intercambiar contenido?") | **Sí** (decidido por el dueño: 7 dic 2026) | El IARC dice "Sí" si los usuarios "intercambian libremente contenido que crearon". No hay chat, mensajes, comentarios ni fotos, pero el **nombre de usuario** lo escribe el jugador y lo ven todos (rankings, perfiles públicos, búsqueda), y se puede seguir a otros jugadores. Es la lectura prudente. Agrega en la ficha el elemento interactivo "Los usuarios interactúan"; no sube la edad de la clasificación. |
| Redes sociales, foros o contenido generado por usuarios como foco principal | **No** | No es el propósito principal: es un juego. El IARC excluye las apps que solo usan una red social para identificar al usuario o compartir. |
| Muestra la ubicación del usuario a otros | **No** | Solo se muestra el **país** (bandera). El IARC dice que "Alemania" o una ciudad son ubicación amplia y no cuentan; solo cuenta la ubicación precisa y actual. |
| Compras digitales (dentro de la app) | **No** | No hay compras. |
| Navegador web o buscador sin restricciones | **No** | Los enlaces a la política y los términos se abren en el navegador del sistema. La búsqueda es solo de nombres de usuario. |
| Estilo pixelado o infantil / presentación | **No** | No hay personajes ni animaciones infantiles; son bloques y números. |

Clasificación esperada: la mínima en todos los sistemas (PEGI 3, ESRB Everyone o equivalentes), con el elemento interactivo "Los usuarios interactúan" si se responde "Sí" arriba. Si cambia algo de lo anterior (por ejemplo, chat), hay que repetir el cuestionario.

---

## 5. Público objetivo y contenido

Decidido el 3 dic 2026: **13 años o más**.

1. **Grupos de edad** (se marcan seguidos): **De 13 a 15 años**, **De 16 a 17 años** y **Mayores de 18 años**. No marcar ningún grupo de 12 años o menos, porque eso activa la política de Familias.
   - Ojo, según Google: en algunos lugares el grupo de 13 a 15 cuenta como niños.
   - "Restricción de acceso a menores": solo aparece si se marca únicamente 18+. No aplica.
2. **Atractivo para niños**. La consola puede preguntar si la app o su ficha podrían atraer a niños sin quererlo. Respuesta recomendada: **No**.
   - Motivo: es un juego tenso y difícil, sin personajes, mascotas ni dibujos infantiles. La cuenta es para mayores de 13 y la política lo dice.
   - **Riesgo**: las sumas y restas ("2+3") pueden parecer un juego educativo infantil. La ficha (`docs/play-store/ficha.md`) **no** debe decir "para niños", "aprende a sumar" ni nada parecido, ni usar imágenes infantiles. Google revisa el público declarado contra la ficha y puede tardar 7 días o más.
   - **[DUEÑO]** Confirma al leer la ficha final.
3. **Anuncios**: no aparece porque no hay anuncios ni grupos menores de 13.
4. **Guardar.**

Coherencia: la app avisa, junto al botón de entrar, "Al crear una cuenta confirmas tener 13 años o más (en Chile, si tienes menos de 14, con autorización de tu madre, padre o tutor)" (`components/LegalLinks.tsx`). La política de privacidad dice lo mismo en el punto 12. Jugar como invitado es para todo público y no pide datos; eso no cambia el público objetivo declarado.

---

## 6. Seguridad de los datos

Todo sale del código: `apps/api/prisma/schema.prisma`, los servicios de la API, `apps/client/src/platform/*` y el APK 0.5.3.

### 6.1 Recopilación y seguridad

| Pregunta | Respuesta |
|---|---|
| ¿Tu app recopila o comparte alguno de los tipos de datos del usuario requeridos? | **Sí** |
| ¿Todos los datos del usuario que recopila tu app se encriptan en tránsito? | **Sí**. El cliente solo habla con `https://api.touchedblock.app`, detrás del proxy de Cloudflare. El modo SSL de la zona es **Completo (estricto)** (consultado en Cloudflare el 7 dic 2026), así que también va cifrado de Cloudflare al servidor. |
| ¿Qué métodos de creación de cuenta admite tu app? | **OAuth** (Google; en la web y en iOS también Apple). No hay usuario y contraseña propios. |
| Vínculo para borrar la cuenta | `https://touchedblock.app/eliminar-cuenta/`. Nombra la app, explica los pasos en el juego y por correo, qué se borra y qué queda. |
| ¿Ofreces una forma de pedir que se borren algunos datos o todos **sin borrar la cuenta**? | **Sí** (opcional). La misma página dice que se puede pedir por correo a `contacto@touchedblock.app`; el enlace puede ser el mismo. **[DUEÑO]**: si no quieres atender borrados parciales, marca **No** y quita esa frase de la página. |
| Insignias opcionales (política de Familias, revisión de seguridad independiente, UPI) | **No** a todas. |

### 6.2 Tipos de datos

Resumen: se declaran **8 tipos**. Ninguno se **comparte** con terceros según la definición de Google (ver 6.3). Ninguno es efímero: todos se guardan en la base de datos. "Opcional" quiere decir que solo existe si el jugador crea una cuenta, y la cuenta es opcional.

| Categoría de Google → tipo | Qué es en Touched Block | ¿Recopilado? | ¿Compartido? | ¿Efímero? | ¿Obligatorio u opcional? | Finalidades |
|---|---|---|---|---|---|---|
| **Ubicación → Ubicación aproximada** | **País** (ISO-2): se toma de la región del idioma del teléfono o navegador (`expo-localization`; no hay GPS ni IP). El jugador lo cambia en el Perfil y es público en rankings y perfil. | Sí | No | No | Opcional | Funcionalidades de la app |
| **Información personal → Nombre** | Nombre del perfil de Google (o Apple), en `User.displayName`, privado. Solo sirve para proponer el nombre de usuario. | Sí | No | No | Opcional | Administración de la cuenta |
| **Información personal → Dirección de correo electrónico** | Correo de Google (o Apple), en `User.email` y `AuthIdentity.email`, privado. | Sí | No | No | Opcional | Administración de la cuenta; Seguridad, cumplimiento y prevención de fraudes (comprobar quién pide borrar su cuenta por correo) |
| **Información personal → ID de usuario** | ID interno (UUID), identificador de Google (`sub`) y **nombre de usuario** público. | Sí | No | No | Opcional | Funcionalidades de la app; Administración de la cuenta; Seguridad, cumplimiento y prevención de fraudes (moderación, bloqueos) |
| **Actividad en apps → Interacciones en la app** | Cada partida: semilla, tamaño del campo, modo, toques `[momento, x, y]`, resultado, duración y fechas, y tipo de plataforma (`app_android`…; si el cliente no lo manda, se deduce del User-Agent). **También como invitado**: la partida se manda al servidor sin identificar a nadie y se borra a las 24 h si no se guarda en una cuenta. Además: estadísticas, récords, reto diario, retos a un amigo y misiones. | Sí | No | No | **Obligatorio** (para jugar conectado siempre se manda la partida) | Funcionalidades de la app (rankings, retos, insignias); Análisis (cuánto se juega en cada plataforma, cifras internas sin herramientas de terceros); Seguridad, cumplimiento y prevención de fraudes (el servidor repite la partida para validar el puntaje) |
| **Actividad en apps → Otro contenido generado por usuarios** | El **nombre de usuario** que escribe el jugador (público) y el **comentario opcional de un reporte** (hasta 200 caracteres, privado: solo lo ve el desarrollador, también por Telegram). | Sí | No | No | Opcional | Funcionalidades de la app; Seguridad, cumplimiento y prevención de fraudes (moderación) |
| **Actividad en apps → Otras acciones** | A quién sigue, quién lo invitó ("¿Quién te invitó?"), bloqueos, reportes hechos (motivo y fecha) y premios de misiones recibidos. | Sí | No | No | Opcional | Funcionalidades de la app; Seguridad, cumplimiento y prevención de fraudes (reportes y bloqueos) |
| **Actividad en apps → Historial de búsqueda en la app** | **No se declara**: la búsqueda de jugadores se responde al momento y no se guarda (procesamiento efímero, que Google excluye). | — | — | — | — | — |

**No se recopilan** (marcar que no): información financiera, salud y actividad física, mensajes, fotos y videos (la imagen para compartir se dibuja en el teléfono y la envía el usuario con la app que elija), audio, archivos y documentos, calendario, contactos, apps instaladas, historial de navegación, registros de fallas, diagnóstico y otros datos de rendimiento (no hay Crashlytics, Sentry ni analítica), dispositivo u otros IDs (no hay ID de publicidad ni de dispositivo; la sesión es un token ligado a la cuenta), ubicación precisa, dirección, teléfono, raza, creencias, orientación y "otra información" personal.

Notas:

1. **País como "Ubicación aproximada"** (recomendado). Google define la ubicación aproximada como un área de 3 km² o más, "incluida la inferida". Un país sacado de la configuración regional se parece más a una preferencia que a una ubicación física, pero declararlo es lo prudente: la política dice que el país se toma de la región del teléfono y es público. Lo único que cambia es que la ficha muestre "Ubicación". **[DUEÑO]**: la otra opción, más discutible, es "Información personal → Otra información".
2. **Dirección IP** (no se declara). La API usa la IP solo en memoria, para limitar peticiones (`@nestjs/throttler`), sin guardarla en la base. El código de la API tampoco la escribe en sus registros: el filtro de errores registra solo el error. Esto entra en el procesamiento efímero, y Cloudflare (que la ve como proxy) es un proveedor de servicios. **Sin confirmar**: si el Traefik de Dokploy o Cloudflare guardan registros de acceso con IP. La política ya lo cubre ("Registros técnicos del servidor (pueden incluir la dirección IP)"). Si se supiera que esos registros se guardan y se usan para algo más que operar el servidor, habría que reconsiderarlo.
3. **User-Agent**: solo sirve para deducir el tipo de plataforma de la partida y no se guarda entero. Se declara dentro de "Interacciones en la app".
4. **Invitados**: Google no distingue entre datos ligados y no ligados al usuario. Las partidas de invitado salen del dispositivo, así que cuentan en "Interacciones en la app" (por eso es "Obligatorio"). Sus resultados en retos a un amigo quedan guardados con el reto, sin nada que identifique.
5. **Datos que quedan en el dispositivo** (récord local, ajustes, tutoriales, cola `tb_pend1`, token de sesión): no se declaran, porque no salen del dispositivo hacia nosotros. La copia de seguridad automática de Android (desde la 0.5.4, solo la carpeta de expo-sqlite, `plugins/withBackupRules.js`) va a la cuenta de Google del usuario, que la controla; el desarrollador no la recibe, así que tampoco cuenta como recopilación. El token de sesión va en expo-secure-store y queda fuera de esa copia. La política lo explica en el punto 4.

### 6.3 Por qué nada es "compartido"

Google no cuenta como compartir lo que hacen los **proveedores de servicios** por cuenta del desarrollador, ni las **acciones iniciadas por el usuario**:

- **Cloudflare** (proxy de la API y de las webs) y el **VPS** con Dokploy (API y PostgreSQL): proveedores de servicios.
- **Telegram**: recibe el aviso de cada reporte (nombre del reportado, motivo y comentario, nunca quién reportó) para que lo lea el desarrollador. Es un canal interno de moderación: proveedor de servicios.
- **Google / Apple**: son la **fuente** del inicio de sesión (nos entregan el token); no les mandamos datos del juego.
- **Lo público** (nombre de usuario, país, puntajes, insignia y logros): se muestra a otros jugadores dentro del servicio, como explica la política. No se transfiere a otra empresa.
- **Compartir un resultado o un reto**: lo inicia el usuario con el menú del sistema (o el portapapeles en Android).

### 6.4 Vista previa que debería quedar en la ficha

- "No se comparten datos con terceros"
- "Esta app puede recopilar estos tipos de datos: Ubicación, Información personal y Actividad en apps"
- "Los datos se encriptan en tránsito"
- "Puedes solicitar que se borren los datos"

---

## 7. Eliminación de la cuenta

Va dentro de Seguridad de los datos (6.1), pero se anota aparte porque es lo primero que revisa Google:

- **URL**: `https://touchedblock.app/eliminar-cuenta/`
- **En la app**: Perfil → Sesión → **Eliminar cuenta** → confirmar. El borrado es inmediato (`DELETE /me`).
- La página cumple los requisitos ([detalle](https://support.google.com/googleplay/android-developer/answer/13327111)): nombra "Touched Block", tiene un camino en la app y otro por correo para quien ya no tiene la app, dice qué se borra, qué se conserva y por cuánto tiempo (reportes desvinculados por 1 año; respaldos, menos de 30 días) y da un plazo máximo de 30 días para las solicitudes por correo.

---

## 8. Las demás declaraciones de "Contenido de la app"

| Declaración | Respuesta |
|---|---|
| **ID de publicidad** ("¿Tu app usa un ID de publicidad?") | **No**. Ni la app ni sus SDK lo usan, y el APK no tiene el permiso `AD_ID`. |
| **Apps gubernamentales** ("¿La desarrolló un gobierno o se desarrolló en su nombre?") | **No** |
| **Funciones financieras** | **Mi app no ofrece ninguna función financiera** |
| **Apps de salud** (obligatoria desde el 28 ene 2026) | **Mi app no tiene funciones de salud** (o la opción equivalente: ninguna) |
| **Noticias y revistas** | **No** es una app de noticias. Solo debería aparecer para la categoría Noticias. |
| **Formulario de declaración de permisos** (SMS, registro de llamadas, ubicación en segundo plano, todos los archivos, etc.) | No aplica: la 0.5.4 pide solo `INTERNET` y `VIBRATE` (bloquea `READ/WRITE_EXTERNAL_STORAGE`, que traía la 0.5.3, y `USE_BIOMETRIC`/`USE_FINGERPRINT`, que agrega `androidx.biometric`; comprobado con `aapt2` en el APK y el AAB del 7 dic 2026). Sin servicios en primer plano. |
| **Estándares de seguridad infantil (CSAE)** | Google la pide a las apps de las categorías **Social** y **Citas**. Esta es un **Juego** y no tiene mensajes entre usuarios, así que no debería aparecer. Si la consola la pide, avisar a Claude: hay que publicar una página de estándares contra el abuso y la explotación sexual infantil y nombrar un contacto. |
| **COVID-19** (rastreo de contactos o estado de salud) | Si aparece: **No** es una app de COVID-19. |
| **Restricción de acceso a menores** | No aplica (solo con 18+ como único grupo). |
| **Programa Teacher Approved** | No aplica (no hay grupos menores de 13). |

---

## 9. Solicitud de acceso a producción (plantilla)

Se pide desde **Panel → Solicitar acceso a producción** cuando la prueba cerrada cumple **12 testers inscritos durante 14 días seguidos**. Google dice que estas respuestas no se publican ni afectan la visibilidad. Las respuestas van en español (si el formulario pide inglés, Claude las traduce). Completar los `____` con datos reales de la prueba.

### Sección 1: Acerca de la prueba cerrada

**¿Qué tan fácil fue reclutar testers?** → **[DUEÑO]** elegir la opción que corresponda (por ejemplo "Algo difícil" o "Fácil").

**Participación de los testers** (¿usaron todas las funciones? ¿se comportaron como usuarios reales?):

> Participaron ____ testers durante ____ días (del ____ al ____ de 2026): amigos, familiares y jugadores de la versión web, todos con Android y cuenta de Google. La mayoría ya jugaba Touched Block en la web, así que el uso fue parecido al de un jugador real: partidas cortas varias veces al día, el reto diario y retos entre ellos.
>
> Usaron las funciones principales: partidas como invitado y con cuenta de Google, rankings (mundial, por país y de amigos), reto diario, retos a un amigo con enlace, seguir jugadores, "¿Quién te invitó?", misiones del día, la Colección de premios y compartir resultados. ____ de ellos probaron también reportar o bloquear y ____ eliminaron una cuenta de prueba y volvieron a entrar.
>
> Diferencias con lo esperado: ____ (por ejemplo: "casi nadie cambió el país, que ya viene del teléfono" o "algunos jugaron solo como invitados y después crearon la cuenta").

**Resumen de los comentarios y cómo se reunieron**:

> Los comentarios llegaron por un grupo de ____ (WhatsApp/Telegram), por mensajes directos y por el correo de soporte (contacto@touchedblock.app). También revisamos los reportes del juego y las estadísticas propias del servidor (partidas por plataforma, partidas rechazadas por la validación). Lo principal fue:
> 1. ____
> 2. ____
> 3. ____

### Sección 2: Acerca de tu app o juego

**Público objetivo** (lo más concreto posible):

> Jugadores casuales de 13 años o más, de habla hispana (sobre todo de Chile y Latinoamérica), que buscan partidas cortas y exigentes en el celular: reflejos y cálculo mental rápido, con rankings para competir con amigos y con su país. No está dirigido a niños.

**Qué hace único al juego** (propuesta de valor):

> Touched Block mezcla reflejos y cálculo mental: cada bloque muestra un número o una operación ("2+3", "8÷2") y hay que tocarlo tantas veces como su resultado antes de que desaparezca, cuidándose de los bloques trampa. Es supervivencia contra el reloj, con vidas y combos, y se vuelve más rápido a medida que avanza. El servidor repite cada partida para validar el puntaje, así que los rankings son limpios. Tiene un reto diario igual para todos, retos a un amigo con un enlace, rankings mundiales, por país y de amigos, y una colección de premios (paletas, fondos, efectos y sonidos) que se gana jugando. Es gratis, sin anuncios ni compras, y se puede jugar sin cuenta.

**Instalaciones estimadas el primer año** → **[DUEÑO]** elegir el rango (dato de referencia: la web tiene ____ jugadores y ____ cuentas al ____).

### Sección 3: Preparación para producción

**Cambios hechos a partir de los comentarios**:

> - ____ (por ejemplo: "corregimos ____ que reportaron en Android ____").
> - ____
> - Además, durante la prueba publicamos la versión ____ (versionCode ____) con ____.

**Cómo determinaron que está listo**:

> El juego lleva en producción en la web (web.touchedblock.app) desde ____ de 2026, con jugadores reales, cuentas, rankings y moderación funcionando. La app Android usa el mismo código y el mismo servidor. Antes de la prueba cerrada se probó en el navegador con viewport de celular, en el emulador de Android (API 36) y en celulares reales (Android ____). Durante los ____ días de la prueba cerrada no hubo ____ (fallos graves, cierres, problemas de inicio de sesión) en ____ partidas; ____ partidas validadas por el servidor, con ____ % de rechazos. El inicio de sesión con Google se comprobó instalando desde Play. Están publicadas la política de privacidad, los términos, el soporte y la página para eliminar la cuenta, y la app permite reportar y bloquear jugadores (los reportes se revisan en 24 horas).

---

## 10. Discrepancias encontradas con la política de privacidad y la app

> **Estado (7 dic 2026, revisión posterior)**: la 2 y la 3 ya están corregidas en la política sin commitear (Cloudflare delante de `api.touchedblock.app`; resultados de invitado en retos "no se borran"), y los dos recordatorios del final también (logros públicos en el punto 6; "últimos 7, 30 y 365 días" en la política, los términos y la landing). La 1 está corregida y comprobada: el APK y el AAB de la 0.5.4 (recompilados el 7 dic 2026) piden solo `INTERNET` y `VIBRATE`. Sigue abierta la 4.

Política leída el 7 dic 2026 en `apps/landing/public/privacidad/index.html` ("Vigente desde el 7 de diciembre de 2026"; el archivo tenía cambios sin commitear de otro trabajo).

1. **Permisos de almacenamiento.** La política (punto 5) dice que la app pide solo Internet y Vibración y "no pide acceso a … archivos". El **APK 0.5.3 pide `READ_EXTERNAL_STORAGE` y `WRITE_EXTERNAL_STORAGE`** (hasta Android 12, `maxSdkVersion=32`; comprobado con `aapt2`). En el árbol de trabajo, `apps/client/app.json` ya los tiene en `blockedPermissions` (cambio sin commitear), pero `apps/client/android/` está generado de antes y todavía los declara. **Hacer `expo prebuild` antes de generar el AAB** y comprobar con `aapt2 dump permissions` que no aparezcan.
2. **Cloudflare delante de la API.** La política (punto 8) dice que Cloudflare "publica las páginas web (touchedblock.app y web.touchedblock.app)", pero `api.touchedblock.app` también pasa por el proxy de Cloudflare: todo el tráfico de la **app** (partidas, toques, token de sesión, IP) cruza Cloudflare. Conviene agregar la API a esa frase.
3. **Resultados de invitado en retos a un amigo.** La política (punto 9) dice "mientras exista el reto". Los retos **nunca se borran** (`expiresAt`, a 30 días, solo impide jugarlos; no hay limpieza de `Challenge` ni de `ChallengeEntry`), así que en la práctica se guardan para siempre. No identifican a nadie, pero sería más exacto decir "sin plazo" o agregar una limpieza.
4. **Registros de acceso con IP: sin confirmar.** La política dice que los registros técnicos "pueden incluir la dirección IP" por "un tiempo limitado". El código de la API no registra IPs; falta saber si el Traefik de Dokploy o Cloudflare guardan registros de acceso y por cuánto tiempo. No contradice nada, pero conviene confirmar el plazo.
5. **Coherente, sin cambios:** guardar una partida de invitado en la cuenta dentro de 1 hora (`CLAIM_WINDOW_MS`), borrado a las 24 h (`GUEST_RUN_TTL_MS`), toques a los 20 días, partidas rechazadas a los 20 días, sesiones de 60 días, reportes de 1 año, nombre y correo privados, país de la región del teléfono, Telegram, portapapeles al compartir en Android, borrado inmediato de la cuenta y respaldos de menos de 30 días (Dokploy guarda 7).

Recordatorios de `docs/publicar-play-store.md`, fase 4, todavía abiertos según ese archivo: agregar a la política los logros públicos (ya aparecen en el punto 6 de la versión leída, así que quizá solo falta marcarlo) y cambiar "semana/mes/año" por los últimos 7/30/365 días (la versión leída ya dice "últimos 7, 30 y 365 días").

---

## 11. Preguntas abiertas para el dueño

1. **Cuenta de Google de prueba** (abierto; la crea el dueño): crearla, dejarla sin verificación en 2 pasos, cargarle datos y escribir las credenciales solo en la consola (sección 3). 11 dic 2026: cargada en Acceso a la app con `revision@touchedblock.app`; falta la contraseña.
2. ~~**IARC "Interacción en línea"**~~: **Sí** (decidido por el dueño: 7 dic 2026; sección 4).
3. **País en Seguridad de los datos**: ¿"Ubicación aproximada" (recomendado) u "Otra información"? (sección 6.2, nota 1)
4. **Borrado parcial sin eliminar la cuenta**: ¿lo ofreces por correo (Sí) o no? (sección 6.1)
5. ~~**Correo para el IARC**~~: `contacto@touchedblock.app`, el mismo de soporte de la ficha (decidido por el dueño: 8 dic 2026; `ficha.md`).
6. **"Atractivo para niños"**: confirmar "No" al ver la ficha final (sección 5).
7. ~~**Países de distribución**~~ (decidido: 8 dic 2026): en la **prueba cerrada**, los países donde viven los testers (los agrega el dueño; el 11 dic 2026 se dejaron todos, porque solo instalan los testers de las listas); en **producción**, todos los países (la versión en inglés está en curso). El dueño se declaró **comerciante** en Play Console (7 dic 2026; fase 1 de `publicar-play-store.md`), lo que permite el EEE y el Reino Unido y hace públicos en la ficha su nombre legal, dirección, teléfono y correo. No cambia estos formularios.
8. **Registros de Traefik y Cloudflare**: ¿hay registros de acceso con IP y cuánto duran? (secciones 6.2 nota 2 y 10.4)

---

## Fuentes (consultadas el 7 dic 2026)

- Contenido de la app (resumen de declaraciones): https://support.google.com/googleplay/android-developer/answer/9859455?hl=es-419
- Seguridad de los datos (tipos, finalidades, recopilar y compartir, excepciones): https://support.google.com/googleplay/android-developer/answer/10787469?hl=es-419
- Detalles de acceso para la revisión: https://support.google.com/googleplay/android-developer/answer/15748846?hl=es-419 (y requisitos previos al envío: https://support.google.com/googleplay/android-developer/answer/10788890?hl=es-419)
- Clasificación de contenido: https://support.google.com/googleplay/android-developer/answer/9898843?hl=es-419 y https://support.google.com/googleplay/android-developer/answer/9859655?hl=es-419
- Temas del cuestionario IARC: https://support.google.com/googleplay/android-developer/topic/6181287?hl=en. En particular, interacción en línea (https://support.google.com/googleplay/android-developer/answer/6161115?hl=en), redes sociales y contenido de usuarios (https://support.google.com/googleplay/android-developer/answer/6159973?hl=en) y ubicación mostrada a otros (https://support.google.com/googleplay/android-developer/answer/6161128?hl=en).
- Público objetivo y contenido: https://support.google.com/googleplay/android-developer/answer/9867159?hl=es-419
- Borrado de cuenta: https://support.google.com/googleplay/android-developer/answer/13327111?hl=es-419
- Prueba cerrada y solicitud de producción: https://support.google.com/googleplay/android-developer/answer/14151465?hl=es-419
- Preguntas de cada declaración (API de App Store Review; incluye salud, ID de publicidad, gobierno, finanzas, credenciales de prueba, público objetivo, seguridad infantil y noticias): https://developers.google.com/android-publisher/app-store-review/policy-declarations?hl=es-419
- Modo SSL de la zona `touchedblock.app` en Cloudflare: "strict" (API de Cloudflare, 7 dic 2026).
