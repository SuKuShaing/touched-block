# Historia y decisiones

Cronología del proyecto y el motivo de cada decisión técnica. Las decisiones de **reglas del juego** (v1–v8) están con más detalle en [`reglas-y-balance.md`](reglas-y-balance.md#3-decisiones-de-diseño-historial-cronológico).

Autores: José Pinilla y Sebastián Sanhueza (el usuario con quien se trabaja en Claude Code), con Claude.

---

## Etapa 1: el juego original (antes de nov 2026)

- Un solo `index.html` + `style.css` + `game.js`, sin librerías, publicado en GitHub Pages (`https://sukushaing.github.io/touched-block/`). Hoy vive en `legacy/` solo como referencia.
- Se llamaba "Rompe el bloque"; pasó a llamarse **Touched Block** (el nombre queda en inglés, todo lo demás en español).
- Las reglas evolucionaron de v1 a v6 jugando: más bloques a la vez, vidas, trampas cada vez más sutiles (bomba → bloque negro → solo el número en rojo) y castigo ×5 por bloque escapado.
- Récord e historial solo en `localStorage` (`tb_best1`, `tb_hist1`).

## Etapa 2: web con cuentas y rankings (9 nov 2026)

### Lo que pidió el usuario

- Rankings **Tú / País / Mundial / Amigos** con filtros **semanal / mensual / anual / histórico**.
- Login con Google (y Apple más adelante), con un **nombre de usuario** único y editable.
- **Compartir** el logro en redes e **invitar amigos**.
- Preguntó si NestJS + Expo eran la mejor opción.
- A mitad de la conversación aclaró: **primero web** (la gente que recibía el link de GitHub Pages pedía registrarse) y, si le va bien, app móvil con el mismo código. Mismo backend para web y móvil.

### Decisiones y su porqué

**Expo Router con web primero (react-native-web)**, en vez de seguir con JS a mano.
- Permite pasar a Android/iOS reutilizando casi todo (pantallas, juego, API, login). Solo cambian módulos puntuales (`*.native.ts`).
- Costo aceptado: la web pesa más (~2 MB de JS, ~600 KB comprimido) y los estilos se escriben con `StyleSheet`.
- El usuario lo eligió explícitamente sabiendo eso.

**El juego se dibuja con `View` + Reanimated, no con Skia.** Skia en la web carga ~3 MB de WASM; para bloques rectangulares con texto no hace falta.

**NestJS + PostgreSQL + Prisma.** NestJS fue preferencia del usuario. Postgres porque los rankings son consultas ordenadas con índices compuestos (período, país, puntaje). Prisma 7 usa `@prisma/adapter-pg` y `prisma.config.ts`.

**Motor determinista compartido (`packages/engine`) y validación por *replay*.**
- Problema: si el cliente envía su puntaje, cualquiera lo falsifica.
- Solución: el servidor entrega la semilla, el cliente registra cada toque como `[tick, x, y]` y el servidor **repite la partida** con el mismo motor. Solo acepta el puntaje si da exactamente lo mismo.
- Para que eso funcione, el motor no puede usar `Math.random`, `Date` ni funciones de `Math` que varíen entre motores JS (sin, cos, pow…). Usa PRNG mulberry32 y un paso fijo de 1/60 s. Los toques se redondean a 0,1 px.
- Consecuencia: **las reglas viven solo en el motor**. El cliente dibuja a partir de los eventos (`drainEvents`) y no decide nada.
- Además del replay: límites de toques por segundo, partida enviada antes de 2 h y duración compatible con el reloj real (+5 s). Detalle en [`api.md`](api.md).

**Modo invitado.** El usuario quería que se pudiera entrar y jugar al tiro.
- Cada partida pide igual una semilla al servidor (`POST /runs` sin sesión) y recibe un `claimToken`.
- Al terminar se ofrece iniciar sesión. Si lo hace dentro de 1 h, la partida se **reclama** y entra al ranking. Si sigue como invitado, queda solo en el historial local, con aviso.
- Si la API no responde, se juega con semilla local (no rankeable).
- Una partida reclamada usa 5 corazones, así que no da ventaja.

**Invitaciones con "¿Quién te invitó?"**, idea del usuario.
- Un link de invitación pierde la trazabilidad al pasar por la Play Store o la App Store. Por eso el invitado escribe en su perfil el **nombre de usuario** de quien lo invitó: solo por nombre de usuario, una sola vez y nunca uno mismo.
- Quien invitó gana **+1 corazón por invitado, hasta 8** (5 de base). Ambos quedan siguiéndose.
- Sin reglas antiabuso: el usuario dijo que el tope de 8 basta porque "la idea es que sea un juego casual".

**Seguir sin aceptación**, por nombre de usuario. Alimenta la pestaña Amigos.

**País** tomado de la región del navegador y editable una vez cada 30 días (el primer cambio es libre). Se guarda desnormalizado en los récords para que el ranking por país sea una sola consulta.

**Sesión con *tokens*, no cookies.**
- La API vive en otro dominio que `github.io`, y Safari bloquea las cookies entre sitios.
- El JWT de acceso (15 min) vive en memoria. El *refresh token* rotativo vive en `localStorage`, y la base solo guarda su hash sha256.
- Es aceptable para un juego. Con un dominio propio se podría pasar a cookies.

**Login solo con Google al principio** (Google Identity Services en la web). `POST /auth/apple` ya está hecho con `jose` + JWKS de Apple, pero no se usa hasta la app iOS: Apple en la web exige dominio propio.

**Seguir en `github.io`, sin dominio propio** (decisión del usuario).
- La web se exporta como SPA (`output: "single"`, `baseUrl: "/touched-block"`) y el workflow copia `index.html` a `404.html` para que las rutas funcionen en Pages.
- Las páginas legales son HTML estático en `apps/client/public/`, no rutas de Expo: así responden 200 y se leen sin JavaScript (las revisa Google).

**Rankings con la tabla `BestScore`.**
- Una fila por usuario, período y versión de reglas. Los períodos van en UTC: semana ISO `2026-W45`, mes `2026-11`, año `2026` y `all`.
- Desempate: más destruidos, luego menos escapados, luego quien lo logró antes.
- Su clave incluye `rulesVersion`: al cambiar las reglas, los rankings parten de cero solos, sin borrar datos.

**Datos del servidor con TanStack Query.**
- Las claves incluyen el id del usuario (o `guest`), así que al entrar o salir se vuelven a pedir.
- Después de jugar, seguir a alguien o cambiar de país se invalidan `lb`, `myRuns`, `me` y `profile`.
- En los rankings, `placeholderData: keepPreviousData`: al cambiar de filtro se ve la lista anterior atenuada en vez de un spinner.

**Onboarding** (pedido del usuario al revisar el plan).
- Una slide por característica, con una animación que muestra lo que dice el texto. Usa los mismos componentes del juego para que se vea idéntico.
- Aparece **solo la primera vez en cada dispositivo** (`tb_onb1`). Se repite **únicamente** desde el Perfil, no desde el inicio.
- **Cambio (10 nov 2026): dos tutoriales.** El usuario sintió que era mucha información de una vez. El **básico** (slides 1–5 y combos, + invitar/ranking con cuentas) explica la dinámica y se abre en la 1.ª visita; en la 2.ª se va directo a jugar; el **avanzado** (operaciones, restas ≤ 0, solo positivos) se abre en la 3.ª. Una visita nueva = volver tras 30 min sin actividad, contado también al volver a una pestaña que quedó abierta (`visibilitychange`); recargar no cuenta. Nunca se abre en medio de una partida.
- En el Perfil, "Ver tutorial de nuevo" muestra el básico; si ya vio los dos, muestra el **completo** (básico y después avanzado, `?nivel=completo`), pedido del usuario el 10 nov 2026.
- Los números del texto salen de las constantes del motor.
- Con movimiento reducido se muestra un cuadro fijo.

**Favicon en PNG.** El SVG no se ve en todos los navegadores (Safari/iOS), así que se generaron `favicon-32.png`, `favicon-192.png` y `apple-touch-icon.png` (180 px, fondo cuadrado).

### Balance: el motor v2 (decisión de reglas v7)

Al diseñar la validación se notó que, pasados ~90 s, la dificultad se estancaba: un bot perfecto **nunca perdía**. El usuario diseñó la progresión:
- Números hasta 10.
- Sumas y restas hasta "10+10", luego multiplicaciones hasta "5×5" y divisiones exactas con ÷.
- Las restas ≤ 0 son trampa.
- Combos de 3/5/10/15/20 bloques seguidos.
- Etapa final con bloques que duran 4 → 1 s.

Ahora un bot que toca 10 veces por segundo pierde a los ~8–9 min. Detalle en `reglas-y-balance.md`.

### Despliegue del backend

- El usuario tiene un **VPS con Dokploy**. Cada **tag de git** `vX.Y.Z` corre un workflow de GitHub Actions: tests, imagen Docker en GHCR y llamada a la API de Dokploy.
- Primero se planeó como una "Application" de Dokploy más una base de datos creada aparte.
- **Cambio (9 nov 2026):** el usuario quería que Dokploy "cree la base de datos y la deje conectada al backend". Se pasó a un servicio **Compose** (`deploy/docker-compose.yml`) con la API y Postgres juntos:
  - La base se crea sola la primera vez y la API aplica las migraciones al arrancar.
  - Las variables se pegan desde `deploy/.env` (ignorado por git) en la pestaña Environment.
  - La API usa `pull_policy: always`, para bajar la `:latest` recién publicada.
  - La base se llama `tb-db`, para no chocar en DNS con otros servicios `db` del VPS.
  - Sin puertos publicados.
- Detalle en [`despliegue.md`](despliegue.md).

### Primera prueba en producción (10 nov 2026)

- **Conexión en frío.** El cliente esperaba a lo más 1,5 s la semilla de `POST /runs` antes de empezar con una local. En frío (DNS + TLS + *preflight* de CORS) la primera llamada tardaba ~1,5 s, así que la primera partida quedaba "Sin conexión con el servidor"; con la conexión abierta tarda ~0,15 s. Se agregó `warmConnection()` (`GET /health` al abrir la web y al volver al inicio, como máximo una vez por minuto) y la espera máxima pasó a 3 s (`START_WAIT_MS`).
- **Borde blanco del botón de Google.** La página declara `color-scheme: dark` y el iframe de Google es claro; cuando no coinciden, el navegador pinta un fondo blanco opaco detrás del iframe. Se arregla con `color-scheme: light` en el contenedor del botón (`platform/auth.web.ts`).
- **Verificado de punta a punta en producción:** partida de invitado con semilla del servidor, 25 bloques validados por *replay* (`valid: true`, reclamable), rankings y login real con Google (el usuario ya aparece en el ranking mundial).

### Repositorio público

El usuario preguntó si el backend puede quedar *open source*. Sí:
- Los secretos nunca entran al repo (`.env` y `.env.*` ignorados, salvo los `.env.example`). Viven en Dokploy y en los *secrets* de GitHub.
- El login falso de desarrollo (`AUTH_DEV_FAKE`) se ignora con `NODE_ENV=production`.
- El Client ID de Google **no** es secreto: va dentro de la web.
- La base de datos nunca se expone a internet.

### Motor v3 (decisión de reglas v8, 9 nov 2026)

- El castigo por escape pasa a depender de la **etapa** y no del tipo de bloque: ×5 / ×6 / ×7.
- Se agregó una slide propia que explica por qué una resta ≤ 0 es trampa.
- Se subió `RULES_VERSION` a 3 y las claves locales a `tb_best3`/`tb_hist3`, porque la v2 ya estaba publicada.

### Motor v4: corazón de recuperación (decisión de reglas v9, 10 nov 2026)

- El usuario pidió una forma de ganar vidas. Se le preguntó y eligió: cada racha múltiplo de 25 (25, 50, 75…), solo si falta algún corazón; no afecta la racha (ni al tocarlo ni al perderlo); no ocupa cupo de bloques simultáneos.
- Dura 1 s (`HEART_LIFE`), un toque. Es un `Block` con `heart: true` (sin tipo nuevo), así el replay de la API lo maneja sin cambios. Eventos nuevos: `heal` y `heartGone`.
- Se subió `RULES_VERSION` a 4 y las claves locales a `tb_best4`/`tb_hist4`.

### Motor v5: el corazón dura 2 s (11 nov 2026)

- 1 s era demasiado corto; el usuario pidió 2 s (`HEART_LIFE`). Se subió `RULES_VERSION` a 5 y las claves locales a `tb_best5`/`tb_hist5`. El texto del tutorial toma el valor de la constante.

### Plan de jugabilidad y retención (12 nov 2026)

El usuario preguntó cómo hacer que la gente vuelva a jugar y comparta. De la conversación salió [`plan-jugabilidad.md`](plan-jugabilidad.md), con seis fases. Decisiones del usuario y su motivo:

- **La base de datos solo crece.** Se puede modificar, pero manteniendo o aumentando lo que hay; ninguna migración borra datos de jugadores.
- **Las partidas de invitado se siguen borrando a las 24 h** y no se agrega un identificador por dispositivo. Costo aceptado: solo se puede medir con detalle a las cuentas.
- **Insignias de madera, bronce, plata, oro y diamante** (idea del usuario), atadas a las etapas del juego y ajustables con datos reales. Se calculan a partir de la duración de la mejor partida; no se guardan.
- **El campo de los retos se ajusta a la pantalla más chica** (idea del usuario): los celulares ya envían su tamaño y el servidor determina el campo. Se implementa como el percentil 5 de los tamaños reales, no el mínimo, para que una ventana minúscula no achique el campo de todos. En el reto a un amigo el campo se fija al crearlo, porque quien lo crea juega antes de que se conozca la pantalla del otro.
- **Las partidas de reto no cuentan para el ranking general ni el récord**: una misma semilla se puede repetir y practicar.
- **El reto diario cambia a la medianoche de cada jugador** (en UTC, en Chile cambiaría a las 21:00), con 3 intentos con cuenta y 1 como invitado.
- **La paleta para daltónicos es gratis** y cumple la misma regla de contraste que las demás, para que ninguna paleta haga más visibles las trampas.
- **Respaldos de la base antes de publicar la fase 2**, que es cuando se empieza a guardar progreso de los jugadores.
- El modo normal no cambia: sigue usando la pantalla completa de cada celular.

### Implementación del plan de jugabilidad (12 nov 2026)

Se implementaron las fases 1 a 5 del [plan](plan-jugabilidad.md) en una sola sesión, con agentes en paralelo (motor, API, cliente) y revisiones independientes. Se publicaron el mismo día (API `v0.3.0` y web). Decisiones tomadas al implementar, con su motivo:

**Motor**
- **Prueba dorada antes de tocar nada**: 40 partidas de un bot (20 semillas × 2 campos) generadas con el motor v5 sin modificadores; después de agregar los modificadores sigue pasando sin regenerarse. Una revisión aparte compiló el `game.ts` anterior (de `git`) y confirmó que da los mismos 40 resultados.
- **Modificadores**: un solo reloj de dificultad, `difficultyTime(s) = s.played + startAt`, en todas las curvas; sin modificadores es `x + 0 === x`, así que no cambia nada. `validateMods` rechaza claves desconocidas para que el servidor nunca repita una partida ignorando un modificador que el cliente sí usó. `mods.lives` reemplaza a `maxLives` en la configuración (el tope del corazón también).
- **Misiones de tipos distintos** cada día (evita "Racha de 10" y "Racha de 25" juntas).
- **Racha de días**: una fecha posterior a "hoy" (por la zona horaria) mantiene viva la racha.

**API**
- **Todas las migraciones agregan** (4 del plan y 1 de índice); ninguna borra ni reescribe datos. El relleno de `UserStats` usa las partidas válidas de todas las versiones de reglas, como el SQL del plan.
- **Columnas extra** (aditivas): `Challenge.creatorRunId` y `ChallengeEntry.isCreator` (saber quién creó el reto aunque sea invitado), `MissionReward.reward`, y `DailyEntry.runId` opcional (si se borra la partida, queda el resultado).
- **Reto a un amigo**: cuenta el primer resultado **válido** de cada cuenta (las partidas abandonadas o rechazadas no bloquean). Si al reclamar la cuenta ya tenía un resultado en ese reto, queda el más antiguo.
- **Insignia** `null` solo sin partidas válidas; quien solo jugó retos queda en Madera I.
- **Porcentaje del reto diario**: con un solo jugador vale 0; para un invitado, el total lo incluye. Con menos de 10 jugadores en el día, el mejor porcentaje guardado para el logro es 0 (solo participación), para que un día casi vacío no regale el logro máximo.
- Las copias de resultados de invitados en `ChallengeEntry` se conservan (plan 3.3: las partidas de invitado se borran a las 24 h y el reto sigue mostrando el resultado). No tienen datos personales.

**Cliente**
- **Franja de avisos fuera del campo**: la regla "un aviso a la vez, nunca sobre un bloque" se cumple poniendo todos los avisos (hito, récord, amigo, combo, racha cortada) en una franja bajo la barra de tiempo, que no recibe toques. Costo: el campo de la partida normal es unos 22 px más bajo (el tamaño de bloque no cambia en celulares, porque depende del ancho).
- **Inicio**: "Jugar" queda primero y después la única tarjeta (reto de hoy con misiones, o instalar); ícono de sonido arriba a la izquierda, también en la pantalla final.
- **Avisos de amigos**: solo de los amigos que todavía no superaste esta semana, para no repetir lo mismo en cada partida. "Te faltaron N bloques para tu récord" usa lo necesario para superarlo (récord − destruidos + 1).
- **Web instalable sin service worker**; un script corto en `index.html` guarda `beforeinstallprompt` apenas llega, porque las pantallas se cargan por partes. Chrome la reconoce como instalable sin errores.
- **Regla de no ventaja de las paletas ampliada al tono**: la primera versión solo comparaba contraste de luminancia, pero el texto rojo de la trampa se distingue sobre todo por el tono. Con solo luminancia, Diamante y Alto contraste quitaban el caso difícil de la Clásica (ventaja) y Dorado dejaba todas las trampas difíciles (castigo injusto a un premio de Oro). Ahora el test exige el rango de tono de la Clásica, un caso tan difícil como el suyo y una media cercana; Dorado, Diamante y Alto contraste se rediseñaron.
- **Estadísticas locales**: antes de escribir `tb_stats1` se vuelve a leer (otra pestaña pudo guardar más) y, si está dañado, se reconstruye desde el historial en vez de partir en cero. Las claves del récord pasaron a `lib/historyKeys.ts` (sin cambiar su valor) para cortar un ciclo de imports.
- **Retos**: después de un reto, "Jugar de nuevo" empieza una partida normal (la revancha tiene su botón). El reto pendiente durante el tutorial se guarda en `tb_reto1` (2 h). El parámetro `reto` se borra de la URL al usarlo.
- **Reto diario**: el intento de invitado se cuenta por dispositivo, también los empezados con cuenta (cerrar sesión no da intentos nuevos). Después de un reto, el botón principal es "Otro intento (quedan N)" mientras queden. `?diario=1` en la primera visita abre el tutorial y después la tarjeta con sus reglas: el intento se gasta solo con "Empezar", para que un jugador nuevo no pierda su único intento sin querer. Las celdas de compartir cuentan la dificultad alcanzada (con `startAt`). "Ayer ganó…" se muestra una vez por dispositivo, también a quien no jugó ayer.
- **Correcciones de la revisión del cliente**:
  - Durante 450 ms después de terminar se ignoran los botones que empiezan otra partida ("Jugar de nuevo", "Probar ahora", "Retar a un amigo", "Revancha"), para que quien estaba tocando bloques no se salte la pantalla final sin querer (`game/endGuard.ts`).
  - Con sesión, la partida se suma también a las estadísticas de la cuenta al calcular qué se desbloqueó, y el camino de etapas usa como mejor previa el máximo entre el dispositivo y la cuenta (si no, en un dispositivo nuevo felicitaba por hitos ya alcanzados).
  - En los retos el camino no muestra "tu mejor" ni "¡Llegaste a…!", porque no cuentan para la insignia (D6). Con `startAt` usa la dificultad alcanzada; con `only` se omite, porque los hitos no se cumplen en esa partida.
  - "Retar a un amigo" aparece desde la 2.ª visita (desde el 12 nov 2026, también con la 3.ª partida: ver "Desbloqueo por partidas"), salvo que el jugador haya llegado por un enlace de reto (regla del jugador nuevo).
  - Un reto cuya respuesta no trae un campo válido no empieza (antes usaba el tamaño de la pantalla y el servidor la habría rechazado).
  - La misión "Juega el reto del día" premiada en el dispositivo y otra vez en la cuenta al reclamar no se suma dos veces: la Colección toma el máximo de ambos, no la suma.

### El mejor porcentaje del reto diario se guarda al cerrar el día (12 nov 2026)

- El logro "Mejor resultado en un reto diario" usa `UserStats.bestDailyPct`, que se queda con el mayor valor guardado. La primera versión lo guardaba al leer el resumen de "ayer" en `GET /daily`, pero ese día todavía se está jugando en otras zonas horarias (la ventana acepta fechas hasta un día después de la UTC): pidiendo `GET /daily` con la fecha de mañana se guardaba el porcentaje de hoy a media jornada, inflado para siempre. Pasaba también sin querer a quienes viven en UTC+10 a +14.
- Ahora se guarda solo cuando el día **cerró** (su fecha salió de la ventana, más 2 h para terminar partidas y 1 h para reclamarlas: con la ventana de abajo, el del 12 cierra el 13 a las 15:00 UTC), revisando al leer `GET /daily` los días jugados de la semana anterior. Costo aceptado: el logro aparece un día después, y un día que el jugador no revisa en la semana siguiente no cuenta. Como dice el plan (5.3), "al cerrar cada día".

### Reto diario: ventana de fechas, reclamos de invitado y limpieza (12 nov 2026)

Correcciones de la revisión de las fases 2 a 5, pedidas por el coordinador:

- **Ventana de fechas por zonas horarias reales.** El plan decía "a no más de un día de la fecha UTC", pero así, entre las 00:00 y las 10:00 UTC, el servidor entregaba la semilla de una fecha que todavía no empezaba en ningún lugar (en UTC+14 aún era el día anterior), y un invitado podía practicarla sin límite; además, una cuenta podía jugar ayer, hoy y mañana el mismo día real y sacar una racha de 3 días al instante. Ahora la fecha D se acepta solo si alguna zona real (UTC−12 a UTC+14) está en D: `D 00:00 UTC − 14 h ≤ ahora < (D+1) 00:00 UTC + 12 h`. D7 sigue igual: un jugador con el reloj bien puesto siempre está dentro. Vale para `POST /runs` diario, `GET /daily` y `GET /missions`; `GET /daily/leaderboard` acepta además las fechas pasadas (no las que todavía no empezaron). Riesgo que queda: quien finge estar en UTC+14 recibe la semilla hasta 14 h antes que UTC (inevitable con D7).
- **Reclamar una partida diaria de invitado.** Antes se podía reclamar mientras la cuenta tuviera menos de 3 intentos: jugando N partidas de invitado (misma semilla, sin límite en el servidor) se reclamaban las 3 mejores. Ahora el intento de invitado (1, D8) pasa a ser el **primero** de la cuenta: se reclama solo si la cuenta todavía no empezó el reto de esa fecha, así que hay como máximo una partida diaria reclamada por cuenta y fecha, y después quedan 2 intentos con la cuenta. Si no, `409 daily_attempts_exhausted`. Sigue siendo posible practicar como invitado (riesgo aceptado en el plan).
- **Intentos abandonados de una cuenta**: se borran a las 72 h (antes, nunca). Para entonces su fecha ya cerró, así que no se recupera ningún intento.
- **`GET /daily` trae `week`**: las fechas jugadas en los 7 días que terminan en `date`, para la tira de la semana de la pantalla final.
- **Índice en `Challenge.creatorRunId`** (migración `add_challenge_creator_run_index`, solo agrega el índice): al reclamar una partida de reto se buscaba el reto por ese campo recorriendo toda la tabla.
- **Riesgo conocido, sin cambio**: en `GET /missions` el cliente elige la fecha y la zona horaria, así que unas mismas partidas pueden contar para las misiones de hasta 3 fechas (más `bonusXp`). Solo afecta el nivel, que es cosmético; arreglarlo exige asignar cada partida a una sola fecha local al terminarla.

### Decisiones antes de publicar el plan (12 nov 2026)

- **Valores provisorios confirmados tal cual** por el usuario: umbrales de las insignias, catálogo de premios, nivel `25·n·(n−1)`, misiones y logros. Se vuelven a medir con jugadores reales (los umbrales se mueven sin migraciones).
- **Jueves del reto diario**: "solo multiplicaciones y divisiones" ahora también parte en su dificultad (`startAt: MUL_START`). Sin eso eran unos 275 s de "2×2", largo y fácil.
- **Respaldos en el mismo VPS** (D10), porque el usuario no quiere pagar otro servicio: `pg_dump` diario con una tarea programada de Dokploy, en `/var/backups/touched-block/`, guardando los 14 más recientes. El respaldo diario del proveedor del VPS se lleva esos archivos fuera del servidor; el `pg_dump` sirve para volver solo esta base a un momento exacto, como justo antes de una migración. Detalle en `despliegue.md`.
- **Cómo se cargó `DAILY_SECRET` en Dokploy**: la herramienta de Dokploy que usa Claude oculta el Environment, y guardarlo desde ahí reemplaza el bloque entero, con riesgo de pisar las contraseñas. Por eso un script local lo leyó por la API de Dokploy, comprobó que las otras variables eran idénticas a `deploy/.env`, agregó solo la línea nueva y verificó el resultado, sin mostrar ningún valor. El Compose exige la variable (`${DAILY_SECRET:?…}`), así que el primer despliegue del tag, que corrió antes de cargarla, falló sin tocar los contenedores que estaban en uso.
- **Pruebas que no hacen falta ahora**: instalar la web en un Android real no es necesario, porque la web es para afinar el juego con amigos; quienes la instalen lo harán cuando sea app. iOS/Safari lo prueba el usuario en un iPhone antiguo. El login real de Google ya se probó en la versión anterior y no cambió.

### Desbloqueo por partidas, con aviso (12 nov 2026)

- **Qué pasó**: el usuario probó la web publicada en su iPhone 11 (iOS 26.5): todo funcionaba, incluido el login con Google y la misma cuenta que usa en Android, pero en el iPhone no le aparecían el reto de hoy ni las misiones. Era la regla del jugador nuevo: se mostraban desde la 2.ª visita, y las visitas se cuentan **por dispositivo** (una visita nueva es volver después de 30 min sin actividad). Por mucho que jugara seguido, el iPhone seguía en la 1.ª.
- **Decisión del usuario**: que una cuenta que ya jugó los vea en cualquier dispositivo, y que un jugador nuevo sepa que **jugar desbloquea cosas** ("te falta jugar 2 partidas más…").
- **Cómo quedó** (`lib/daily.ts`: `dailyVisible`, `runsToUnlock`, `playedRuns`; `components/UnlockHint.tsx`): el reto del día, las misiones y "Retar a un amigo" se desbloquean en la **2.ª visita o con la 3.ª partida** (`DAILY_FROM_RUNS = 3`), lo que llegue primero. Las partidas que cuentan son las del dispositivo o las de la cuenta (`stats.totalRuns`), la mayor; así la misma cuenta en un celular nuevo los ve al tiro. La 1.ª partida sigue siendo solo para jugar: el aviso sale después de ella, en el inicio y en la pantalla final ("Te faltan 2 partidas para desbloquear el reto del día y las misiones", con ●○○). La partida que los desbloquea dice "¡Desbloqueaste el reto del día y las misiones!" y muestra ahí mismo la tarjeta del reto y las misiones, porque después de una partida el jugador sigue en la pantalla final y el inicio solo vuelve al recargar.
- Se mantuvo la 2.ª visita como otra vía (quien ya los veía no los pierde). La tarjeta de instalar y el tutorial avanzado siguen contando solo visitas, porque son cosas del dispositivo.
- Antes se pensó en reconocer una cuenta "que ya jugaba" por su fecha de creación; se descartó porque contar partidas resuelve ese caso y además le da al jugador nuevo una meta visible.
- **Una vez desbloqueados, quedan así en el dispositivo** (16 nov 2026, tras una revisión de código; decisión del usuario). Como las partidas de la cuenta solo cuentan con la sesión abierta, al cerrarla el reto, las misiones y "Retar a un amigo" volvían a bloquearse y reaparecía "Te faltan 2 partidas". Ahora el primer desbloqueo, por visita o por partidas, se guarda en la clave local `tb_unlock1` (`rememberUnlock` / `useUnlockRemembered` en `lib/daily.ts`), y `dailyVisible` lo respeta. Es una clave nueva y no reinicia ningún registro.
- En la misma revisión, la celebración "¡Desbloqueaste…!" pasó a calcularse **al terminar la partida** (`end.unlockedByRun`). Solo se muestra si seguía bloqueado al empezar y es esa partida la que llega a las 3, contando las de la cuenta. Antes podía aparecer por una visita nueva o por una sesión que cargaba con la pantalla final abierta. Si la partida que desbloquea es un reto del día, no se repite la tarjeta del reto, porque ya están su resultado y "Otro intento".

### App Android (16 nov 2026)

El usuario y varios amigos ya habían probado la web y pidió pasarla a **app móvil**, manteniendo la web y aprovechando la **vibración** del teléfono. Se probó en el emulador de Android (no hay Mac, así que iOS queda para después). Criterio de terminado: la app y la web en un navegador de tamaño celular se ven y se juegan casi igual en todas las pantallas.

Decisiones y su porqué:
- **Identificador `app.touchedblock`** (Android y, más adelante, iOS): es el dominio `touchedblock.app` que compró el usuario, escrito al revés. Queda fijo para siempre al publicar en Google Play.
- **Mismo código, Expo con CNG**: la carpeta `apps/client/android` se genera con `expo prebuild` y está en `.gitignore`. Todo lo nativo se configura en `app.json` y en los *config plugins* de `apps/client/plugins/`.
- **Sonido con `react-native-audio-api`**: implementa la Web Audio API, así que los pitidos son el mismo grafo de osciladores que en la web (`fx.web.ts`) y suenan igual, sin archivos de audio.
- **Vibración con `expo-haptics`**: los toques cortos usan los motores hápticos del teléfono (más nítidos que encender el motor N ms) y los largos (trampa, fin) siguen con `Vibration.vibrate(ms)`. El mapeo está comentado en `platform/fx.native.ts`.
- **Almacenamiento síncrono con `expo-sqlite/kv-store`**: la interfaz `Storage` es síncrona y se usa al cargar los módulos. Mismas claves que en la web, así que la lógica de récords no cambia.
- **Login con Google nativo** (`@react-native-google-signin/google-signin`) configurado con el **Client ID web** como `webClientId`. Así el idToken trae la misma audiencia que en la web y la API no cambia. Google exige además clientes OAuth de tipo Android en el mismo proyecto: se crearon dos, uno con la huella SHA-1 de la clave debug y otro con la de release.
- **Clave de firma release fuera del repo** (`~/.touched-block/`, el repo es público). Ver `despliegue.md`.
- **Compartir en Android**: la hoja del sistema no acepta imagen y texto juntos, así que se copia el texto con el enlace al portapapeles, se avisa con un toast y luego se comparte la imagen (la misma tarjeta de 1080×1080 que en la web, dibujada con `View` y capturada con `react-native-view-shot`).
- **Hermes no trae `Intl.DisplayNames`**: los nombres de países en español van en una tabla para nativo (`platform/locale.native.ts`).
- **Rutas largas de Windows**: con pnpm, las librerías nativas viven en rutas como `node_modules/.pnpm/<paquete>_<hash>/node_modules/<paquete>/android/...`, y el C++ de varias (screens, worklets, audio-api, gesture-handler) pasaba de 260 caracteres. El ninja del SDK no las abre ("build.ninja still dirty", "Filename longer than 260 characters"). No se activaron las rutas largas de Windows (es una configuración del sistema y el ninja 1.10 del SDK igual no las usa). Se resolvió en el proyecto:
  - `virtualStoreDirMaxLength: 30` en `pnpm-workspace.yaml`, que acorta los nombres de `.pnpm`;
  - `plugins/withShortCxxPath.js`, que compila el C++ en `~/.tbcxx/<hash>/<hash>` con `CMAKE_OBJECT_PATH_MAX=250`, y genera el codegen de google-signin en `android/build/gsi`;
  - `react-native.config.js`, que le indica al autolinking dónde quedó ese codegen.
- **APK instalable primero**: la Play Store queda para después (cuenta de desarrollador, EAS Submit).

Diferencias que aparecieron al comparar pantalla por pantalla (web a 412×915 contra el emulador) y cómo se igualaron:
- **Corazones**: en Android "♥" se dibuja como emoji a color, sin respetar el color del texto, y los corazones perdidos no se veían grises. En nativo se usa "♥" seguido del selector de texto U+FE0E (`components/heart.ts`).
- **Número grande del panel final**: Android lo recortaba por arriba (tamaño 40 dentro de una línea de 24). Ahora tiene espacio arriba solo en nativo.
- **Enlace del reto**: en Android un `Text` seleccionable ignora `numberOfLines`. En nativo ya no es seleccionable; para eso está "Copiar enlace".
- **Fila "instalar la app" del Perfil**: en la app no se muestra.
- **Toques durante la sacudida**: la web mide el campo en cada toque, sacudida incluida. En nativo el origen se mide al cambiar de tamaño, así que ahora se descuenta el desplazamiento actual de la sacudida (`offsetX` de `useFieldTaps`).
- Se verificó que una partida jugada en la app la **valida el servidor** (`valid: true`), tanto normal como de reto, y que los toques caen al píxel.
- **Misma tipografía en todos lados**: la web usaba la fuente de cada sistema (Segoe UI en Windows, San Francisco en iOS) y la app usa Roboto, así que los pesos y los saltos de línea se veían distintos. Ahora la web carga Roboto variable (`platform/webFont.web.ts`). Son dos woff2 en `src/assets/fonts`, con licencia SIL OFL: latín, de ~43 KB, y latín extendido, de ~29 KB, que solo se baja si hace falta. Se registran con `FontFace` porque Metro no empaqueta los `url()` de un CSS. La tarjeta para compartir de la web usa la misma fuente.
- **Roboto incluida en el APK** (16 nov 2026): al instalar la app en un Motorola Edge 60 Pro se vio que la fuente del sistema **no** es Roboto en todas las marcas (Motorola trae otra, más redonda), así que el texto no se veía como en la web. La app ahora lleva su propia Roboto variable (`src/assets/fonts/roboto-variable.ttf`, la Roboto 3.015 de Android, SIL OFL, ~2,3 MB, pesos 100–900), registrada como familia "Roboto" con el plugin `expo-font` (un `<font>` por peso 400–900 con `fontVariationSettings`). Para no tocar los ~30 archivos que usan `Text`, `metro.config.js` hace que el código de `src/` en Android importe `platform/rnText.android.tsx` en vez de `react-native`: reexporta todo igual, pero su `Text` y `TextInput` llevan `fontFamily: Roboto` (un `fontFamily` explícito sigue mandando). Los `Animated.Text` de Reanimated (bloque, reloj, racha) no pasan por ahí y usan `APP_FONT` de `components/appFont.ts` en su estilo. La web no cambia.
- **Ícono propio para celulares** (17 nov 2026): el ícono adaptable usaba el mismo dibujo de la web (un cuadrado azul con sombra sobre fondo `#12121a`). Cada launcher lo recorta con su forma (círculo en Pixel, squircle en Motorola) y a distinta distancia, así que el borde oscuro se veía cortado. Se pensó en achicar el cuadrado, pero seguiría siendo un cuadrado dentro de otra forma, con un marco oscuro de grosor desigual y un ícono más chico que los demás. Se eligió un fondo azul completo con el "3" y la barra de tiempo en blanco: la forma de botón la pone el sistema. El fondo tiene un degradado vertical suave (`#2aa6ff` → `#0091ff` → `#0074d6`) para que se lea como botón con volumen. El "3" y la barra se centraron midiendo la tinta del glifo; la primera versión tenía la barra corrida a la izquierda y el conjunto un poco bajo, y se notaba en el teléfono. Es solo para la app (Android e iOS): la fuente está en `apps/client/assets/icono/icon-movil.svg` y los PNG se exportan desde Chrome. Son `android-background.png` (el degradado), `android-foreground.png` (transparente, usado también como ícono monocromático) e `icon-movil.png` (opaco, para iOS y Android antiguo). La web (favicon, `icon-512`, `icon-maskable-512` y `apple-touch-icon`) sigue con el dibujo original, porque ahí se ve bien (pedido del usuario).
- **Revisión de código de la app** (17 nov 2026): una revisión adversarial de los dos commits de la app encontró 14 problemas, todos corregidos. Los no obvios:
  - `metro.config.js`: `appFont.ts` también recibe el `react-native` real. Si recibía el sustituto, el sustituto y `appFont.ts` se importaban entre sí y `Platform` podía quedar sin definir al cargar.
  - Firma de release:
    - Si faltan solo algunas claves `TB_UPLOAD_*` o el keystore no existe, el build **falla**. Antes quedaba firmado con la clave debug sin avisar.
    - Si no hay ninguna clave, sigue firmando con debug, pero lo avisa.
    - Una ruta relativa al keystore se toma desde `~/.touched-block`.
    - El bloque del plugin se reemplaza en cada `prebuild` en vez de saltarse si ya estaba.
  - La tarjeta de Android se guarda como `touched-block-<hash>.png`, se borran las viejas (quedan las 2 últimas) y no se comparte si la pantalla ya se cerró.
  - La web espera a que cargue Roboto (máximo 1,5 s) antes de dibujar la tarjeta.
  - "Borrar cuenta" también cierra la sesión de Google en el teléfono.
  - El botón de Google nativo se desactiva mientras hay un login en curso.
  - El país del navegador ya no toma por región un subtag de script o variante (p. ej. `es-419`, `zh-Hant`).
  - Lección de esa prueba: después de cambiar `metro.config.js` hay que reiniciar Metro con `--clear`. Un Metro viejo seguía sirviendo la resolución anterior y la app fallaba con "Cannot read property 'OS' of undefined".

### Dominio propio touchedblock.app, landing, plataforma, medallas y celebraciones (17 nov 2026)

El usuario compró `touchedblock.app` en Cloudflare y pidió: landing en la raíz, juego en `web.`, API en `api.`, que GitHub Pages redirija a los jugadores antiguos, una columna para separar móvil de PC, medallas rediseñadas y una celebración al ganar premios. Se hizo con subagentes en paralelo (landing, plataforma, medallas, dominio, celebración) y una revisión de código posterior.

**Hosting**
- Landing y juego en **Cloudflare Workers con activos estáticos** (`apps/landing/wrangler.jsonc`, `apps/client/wrangler.jsonc`): gratis, CDN, el dominio ya está en Cloudflare y los dominios propios (`custom_domain`) crean solos su DNS. El juego usa `not_found_handling: single-page-application`; la landing, `404-page`.
- La landing tiene un Worker mínimo (`src/worker.js`) solo para redirigir `www.` a la raíz con 301; corre antes que los activos (`run_worker_first`).
- La API sigue en Dokploy; `api.touchedblock.app` es un registro A **sin proxy** de Cloudflare (nube gris) para que Traefik obtenga el certificado de Let's Encrypt directo. El dominio viejo `vps23906.cubepath.net` **se mantiene**: el APK ya repartido apunta ahí.
- Token de Cloudflare con permisos mínimos (Workers Scripts/Routes, DNS y Email Routing de la zona) creado el 17 nov 2026, guardado fuera del repo en `~/.touched-block/cloudflare.env`.
- Correo público de contacto `contacto@touchedblock.app` con Email Routing de Cloudflare (reenvía al Gmail del usuario, que no se publica). Lo eligió el usuario.

**Mudanza sin perder datos (GitHub Pages → web.touchedblock.app)**
- Los datos locales viven en `localStorage` del origen `sukushaing.github.io` y otro dominio no puede leerlos. Por eso Pages no hace un 301 ciego: publica `deploy/gh-pages-redirect/` (index.html = 404.html), que lee **una lista exacta de claves del juego** (el origen lo comparten todos los proyectos del usuario), las empaqueta en el fragmento `#tbmigrar=` (el fragmento no llega a ningún servidor) y redirige conservando ruta y parámetros.
- El destino las importa con un script inline al principio del `<head>` de `apps/client/public/index.html`, antes del bundle: nunca pisa datos del sitio nuevo, el récord y las visitas quedan con el mayor, las marcas de tutoriales vistos en `1`, y limpia el fragmento con `history.replaceState`.
- La **sesión** solo se importa si el referrer es `https://sukushaing.github.io` y no hay otra abierta, para que un enlace fabricado no deje a alguien dentro de una cuenta ajena.
- Si se agrega o renombra una clave `tb_*`, hay que actualizar las dos listas.
- Los enlaces de retos siguen por parámetro (`?reto=`), aunque el modo SPA ya respondería 200 en cualquier ruta, para no romper los enlaces repartidos.

**Páginas legales en la landing**: `/privacidad/`, `/terminos/`, `/eliminar-cuenta/` (Google Play exige una URL pública para pedir el borrado) y `/soporte/`, escritas a partir de lo que de verdad hace el código (datos de Google, retención, borrado en cascada de `DELETE /me`, permisos de Android, sin anuncios ni analítica). Las direcciones viejas redirigen ahí.

**Plataforma de cada partida (`Run.platform`)**: `app_android | app_ios | web_mobile | web_desktop`, columna opcional `VarChar(16)` (no enum, para agregar valores sin migración; sin índice, solo se usa en consultas manuales). El cliente la envía; si no viene (APK viejo, web en caché), la API la deduce del `User-Agent`. Un valor desconocido se ignora y nunca hace fallar la partida. Las partidas antiguas quedan en `NULL`. Consulta de ejemplo en `docs/api.md`.

**Medallas en SVG**: con `View` no se lograban degradados, laureles ni facetas. Se agregó `react-native-svg` (solo lo importa el archivo `.native`; en la web la medalla es un `<img>` con el SVG como data URI, sin peso extra ni choques de ids). Un mismo árbol (`cosmetics/medal.ts`) alimenta la web, la app y las tarjetas para compartir. Obliga a regenerar el APK.

**Celebración de premios**: pedido explícito del usuario, aunque el plan decía "nada de ventanas que haya que cerrar" en la pantalla final. Se mitiga con 900 ms de espera tras el resultado, toques bloqueados los primeros 600 ms y una sola ventana con los premios en secuencia. Solo se celebra lo que gana una partida en este dispositivo; lo que llega de la cuenta o de otro dispositivo, y todo lo que un jugador ya tenía al publicar esto, se registra en silencio (`tb_cele1`; los pendientes por ver en `tb_cele1p`). La fanfarria se sintetiza con `fx.beep`, como los demás sonidos.

**APK 0.2.0 (18 nov 2026, `versionCode` 3)**: el primer build release con las medallas se cerraba al abrir con `TypeError: Cannot read property 'get' of undefined`. Según el mapa de fuentes del bundle Hermes, el error está en `const K = 1 / PixelRatio.get()`, a nivel de módulo, en `ShareCardHost.native.tsx`, que se evalúa cuando expo-router carga `_layout`. Esa línea ya existía en el APK 0.1.1, que funcionaba. Lo nuevo es que antes de ella ahora se carga `TierBadge` → `MedalImage.native` → `react-native-svg`. No se encontró un ciclo de requires en el bundle y la causa exacta quedó sin aislar. Se resolvió calculando la escala al dibujar (`px()` llama a `PixelRatio.get()`). **Regla**: en el código nativo, no llamar APIs de `react-native` que lean el dispositivo (`PixelRatio`, `Dimensions`) a nivel de módulo, y probar cada APK release en el emulador antes de repartirlo: el modo desarrollo no reproduce este fallo. Además, el emulador tenía la app de desarrollo, firmada con la clave debug, y Android no instala encima un APK firmado con otra clave: hubo que desinstalarla primero. Los teléfonos con el APK 0.1.1 (misma clave de release) se actualizan sin perder datos.

### Créditos en el pie (18 nov 2026)

Pedido del usuario: "Idea del juego: José Pinilla" y "Desarrollo del juego y la web: Sebastián Sanhueza" (enlace a `https://sanhueza.pro`, en otra pestaña). Van en el pie de las 6 páginas de la landing (bajo la descripción, clase `.credits` en `site.css`) y en el pie del Perfil del juego (`components/LegalLinks.tsx`, que ya tenía los enlaces legales; el enlace usa `openExternal` de `lib/legal`: otra pestaña en la web, navegador integrado en la app). Se muestran en dos líneas, una por persona, porque a ancho de celular una sola línea con " · " se cortaba en cualquier parte; en la landing el " · " queda en el HTML solo para lectores sin CSS.

### Sonido de la web: desbloqueo en cada gesto (18 nov 2026)

El usuario reportó que en la web no sonaban los toques ni la rotura de los bloques. `fx.web.ts` creaba el `AudioContext` en el primer pitido y solo hacía `resume()` dentro de cada pitido, pero los pitidos del juego salen del `pointerdown` del campo o del `requestAnimationFrame`, y la partida que se empieza al terminar el tutorial sale de un efecto (`useFocusEffect`), no de un toque. Los navegadores solo arrancan el audio dentro de un gesto que **activa** la página (`touchend`, `pointerup`, `click`, `mousedown`, `keydown`). Un `pointerdown`/`touchstart` de un dedo no cuenta, ni en Chrome ni en iOS Safari. Si el contexto nacía fuera de un gesto, o iOS lo dejaba `interrupted` al volver de segundo plano, se quedaba suspendido y el juego no sonaba. Decisiones:
- `fx.web.ts` escucha en `window` (en captura y pasivo) esos eventos que activan la página. Mientras el contexto no esté `running`, cada uno lo crea o lo reanuda y reproduce un búfer de 1 muestra en silencio, que es el desbloqueo que exige WebKit. Así el primer toque en cualquier parte (el tutorial, "Jugar", o el `touchend` del mismo toque a un bloque) deja el audio listo, y el pitido sigue saliendo al instante en el `pointerdown`, sin latencia extra.
- El volumen se fija con `setValueAtTime(v, currentTime)` antes de la rampa, igual que en `fx.native.ts`. Con solo `gain.value = v`, algunos motores (WebKit) calculan la rampa exponencial desde el tiempo 0 del contexto, y con la página abierta un rato el pitido sale casi mudo.
- `latencyHint: 'interactive'` y `navigator.audioSession.type = 'ambient'` donde exista (Safari 16.4+), igual que la categoría `ambient` de la app en iOS: respeta el interruptor de silencio y no corta la música del jugador. **Ojo**: con el iPhone en silencio, la web no suena. Es intencional y es lo mismo que hace la app.
- Se mantienen los osciladores, sin archivos de audio, porque no hay nada que precargar y la app usa el mismo grafo.
- La **landing** (`apps/landing/public/assets/blocks.js`) no tenía sonido. Ahora copia lo mismo en JS plano (desbloqueo en cada gesto, búfer mudo, `setValueAtTime`, `latencyHint`, `ambient`) con los tonos del paquete "8 bits": toque (sube con cada toque, también en el que rompe), rotura, trampa y combo. El escape solo suena si se tocó un bloque en los últimos 8 s, porque en la página los bloques se escapan solos mientras se lee. Antes del primer gesto no se crea ningún `AudioContext`.

### Sonido en iPhone: el contexto solo nace en un gesto y se recrea si queda atascado (19 nov 2026)

El usuario reportó que en iPhone el sonido de la web fallaba a ratos: en dos teléfonos no sonaba, después sonó en uno y dejó de sonar, y luego sonaba en Safari y no en Chrome, o al revés. Los teléfonos **no** estaban en silencio (lo comprobó), así que no era la categoría `ambient`. Se mantiene `ambient`: el usuario decidió respetar el modo silencio y no cortar la música del jugador.

Causas encontradas en `fx.web.ts` (y la misma en `apps/landing/public/assets/blocks.js`):
- `beep()` creaba el `AudioContext` si no existía. Un pitido que llega antes del primer gesto (el tutorial o la cuenta regresiva que arrancan desde un efecto, un `pointerdown`) lo hacía nacer fuera de un gesto, y en iOS ese contexto queda `suspended` para siempre: ningún `resume()` posterior lo despierta. Ahora **solo `onGesture` crea el contexto**; antes del primer gesto no suena nada.
- Al volver de segundo plano (otra app, pantalla bloqueada, llamada, otra pestaña o el otro navegador usando el audio), WebKit deja el contexto en `interrupted` y a veces `resume()` no lo saca (WebAudio/web-audio-api#2585), o dice `running` con el reloj detenido. `onGesture` volvía sin hacer nada si el estado era `running`. Ahora, tras `visibilitychange`, `pageshow`, `focus` o `statechange`, el siguiente gesto reanuda el contexto, reproduce el búfer mudo y a los 300 ms comprueba que esté `running` y que `currentTime` avance; si no, el gesto siguiente lo cierra y crea uno nuevo (un contexto solo puede nacer dentro de un gesto). Explica el patrón "Safari sí, Chrome no, y al revés": el que usó el audio último deja al otro interrumpido.
- El búfer mudo usa `c.sampleRate` en vez de 22050.

Probado en Chromium (Playwright) simulando un contexto suspendido cuyo `resume()` no hace nada: el segundo toque lo recrea y suena; con un contexto sano no se recrea. Falta probarlo en iPhone real (ver pendientes).

### Menú nuevo: Colección como pestaña e íconos animados (20 nov 2026)

El usuario sentía que los íconos de la barra eran genéricos y que la Colección, escondida en una fila del Perfil, debía ser una pestaña. Decisiones (todas suyas, tras una ronda de preguntas):
- **4 pestañas**: Jugar · Rankings · Colección · Perfil. La ruta `/coleccion` sigue igual (ahora vive en `app/(tabs)/`). Sin API no hay barra: la Colección se abre desde el Perfil y conserva su botón Volver.
- **Barra flotante redondeada**, separada de los bordes (`TAB_BAR_H`/`TAB_BAR_GAP` en `lib/tabBar.ts`), con un solo color de acento.
- **Fondo translúcido con desenfoque** (pedido del usuario): `expo-blur` + un velo del color del panel (`components/TabBarBlur.tsx`). En la web es `backdrop-filter`. En Android el BlurView necesita un `BlurTargetView` con lo que hay que desenfocar: cada pantalla de las pestañas va envuelta en uno (`screenLayout` de las pestañas) y la que está a la vista se registra como objetivo. Se usa `dimezisBlurViewSdk31Plus` (en Android anterior al 12 queda solo el velo, sin el costo de RenderScript) y el desenfoque no se dibuja mientras la barra está escondida (partida). `expo-blur` es código nativo: **el próximo APK hay que compilarlo de nuevo** (el actual no lo trae).
  - Ajustes en Android (probados en el emulador): el desenfoque nativo suma un tinte gris y la barra se veía bastante más clara que el fondo (el usuario la notó como una "sombra rara"). Por eso, en Android el velo usa el color del fondo (`rgba(18,18,26,0.6)`). La sombra (`boxShadow`) queda solo para la web. La "sombra rara" que el usuario veía **debajo** de la barra era la `elevation: 8` que React Navigation le pone por defecto a la barra: con el fondo transparente, la sombra nativa quedaba a la vista. Se apagó con `elevation: 0`. Los márgenes laterales van con `marginHorizontal`, porque en Android la barra ignora `left`/`right`.
- **Íconos**: los de antes mejorados (no hechos de cuadros): play, podio, **trofeo** para Colección y la silueta de persona **con la insignia actual en el pecho**. Inactivo = solo borde; activo = relleno. Al cambiar de pestaña el relleno crece **desde el centro**, el ícono rebota y hay una vibración corta (respeta el ajuste). Se dibujan con `react-native-svg` (ya estaba instalado) en vez de Views, para tener bordes y rellenos limpios iguales en la web y en la app.
- La barra de navegación dibuja dos copias de cada ícono (activa e inactiva) y solo cambia cuál se ve, así que con su `focused` nunca habría animación: el estado activo sale de la ruta (`usePathname`).
- **Punto de novedad** en Colección cuando hay algo sin ver (insignia, premio, logro o nivel). Se guarda un solo número en `tb_set1` → `collectionSeen` (no se creó otra clave `tb_*`, así que la mudanza no cambia). Al abrir la Colección se guarda el máximo, para que cerrar sesión y volver a entrar no lo encienda; la 1.ª vez se siembra sin punto. Lógica en `lib/collectionScore.ts` (con tests) y `lib/collectionNews.ts`.
- **Invitado**: ve el Ranking ("Inicia sesión para guardar tus puntajes y aparecer en el ranking") y su Colección local con un aviso "Inicia sesión para guardar tus logros".

### APK 0.3.0 y la causa real de los cierres al abrir (20 nov 2026)

El primer build del APK 0.3.0 (`versionCode` 4, con el menú nuevo y `expo-blur`) se cerraba al abrir con `TypeError: Cannot read property 'create' of undefined`. Según el mapa de fuentes, el error estaba en el `StyleSheet.create` de `ShareCardHost.native.tsx`: el mismo síntoma que el APK 0.2.0 (`PixelRatio.get`), cuya causa había quedado sin aislar.

**Causa**: en el bundle, el sustituto de 'react-native' para Android (`platform/rnText.android.tsx`) dependía **de sí mismo**: su `import * as RN from 'react-native'` se resolvía al propio sustituto, que así exportaba solo `Text` y `TextInput`. `metro.config.js` excluía al sustituto y a `appFont.ts` comparando la ruta del archivo que importa, pero Metro guarda la resolución de un nombre **por carpeta** y no por archivo: con un registro de cada llamada se vio que `resolveRequest` recibe un solo 'react-native' por carpeta. La excepción solo funcionaba si esos archivos eran los primeros de su carpeta en resolverse. Al sumar archivos (las medallas en el 0.2.0, `TabBarBlur.tsx` ahora) cambiaba el orden y la app se rompía. El modo desarrollo no lo muestra.

**Arreglo** (sin depender del orden):
- El sustituto importa el real como **`react-native-real`**, un nombre que `metro.config.js` resuelve siempre al 'react-native' de verdad. Los tipos están en `platform/react-native-real.d.ts`.
- `appFont` ya no importa 'react-native': se dividió en `appFont.ts` (web e iOS: sin fuente) y `appFont.android.ts` (Roboto).
- Comprobado en el bundle de release: el sustituto ahora depende del módulo real.

**Regla**: un archivo de `src/` no puede importar 'react-native' esperando recibir el real. Si lo necesita, usa 'react-native-real'.

### Modo silencio en iOS y orden de los botones de inicio de sesión (19 nov 2026)

- **Modo silencio**: se mantiene `ambient` (web y app), como la mayoría de los juegos de iOS y lo que recomienda Apple para efectos de sonido: respeta el modo silencio y no corta la música del jugador. Ni la web ni la app pueden saber si el iPhone está en silencio, así que en iPhone/iPad (`appleDevice() === 'ios'`; un Mac no tiene modo silencio) se muestra un aviso general: una vez por dispositivo al empezar la primera partida con sonido (campo `silentTipSeen` dentro de `tb_set1`, sin clave nueva), cada vez que se enciende el sonido, y fijo bajo «Sonido» en el Perfil. Lógica en `components/silentTip.ts`. Sonar en silencio no exigiría permiso (web: `audioSession.type = 'playback'`, que corta la música; app: `playsInSilentMode` con `mixWithOthers`), pero el usuario prefirió respetarlo.
- **Orden de los botones de inicio de sesión** (pedido del usuario): en dispositivos de Apple (iPhone, iPad, Mac; en la app, iOS) va primero Apple y debajo Google; en los demás, o si no se sabe el dispositivo, Google primero y Apple debajo. Detección en `lib/webPlatform.ts` (`appleDeviceOf`, por userAgent/platform; iPadOS en modo escritorio cuenta como iOS) y `appleDevice()` en `platform/runPlatform`.

### Edad mínima para tener cuenta: 13 años (14 en Chile sin autorización) (18 nov 2026)

- Jugar como **invitado** sigue siendo para todo público (no se piden ni guardan datos personales). Para **crear cuenta** hay que tener al menos **13 años**; en Chile, bajo **14** se necesita autorización de la madre, padre o tutor (Ley 21.719), o la edad mayor que exija la ley del país. Un tutor puede pedir por correo que se borre la cuenta de un menor.
- Motivo: el usuario quería 10+, pero la cuenta recoge nombre y correo. En EE. UU., COPPA exige consentimiento parental verificable bajo 13, y Google y Apple exigen 13+ para cuentas propias; por eso 13 y no menos.
- En la misma pasada se agregó a la política de privacidad (pedido por Apple, guía 5.1.1(i)) que los encargados (alojamiento, Cloudflare, Google y Apple como proveedores de inicio de sesión) deben proteger los datos igual o más que la política, y una frase explícita de «No te rastreamos» (sin rastreo entre apps ni sitios, sin publicidad ni analítica de terceros, sin venta de datos: por eso la app no pide el permiso de rastreo de iOS). Páginas: `apps/landing/public/privacidad/` y `terminos/`.

### Sign in with Apple para iOS y revocación al eliminar la cuenta (18 nov 2026)

Apple exige Sign in with Apple si la app ofrece otro login social (guía 4.8) y, si se crea cuenta con Apple, revocar su token con la API REST de Apple al eliminar la cuenta (guía 5.1.1(v)).
- **Solo en iOS.** El botón aparece cuando `AppleAuthentication.isAvailableAsync()` lo confirma (`auth.appleAvailable()`, ahora una función asíncrona). En Android y en la web no se exige y no se muestra; en la web haría falta además un Services ID y un dominio verificado. El componente está separado por plataforma (`AppleSignInButton.ios.tsx` / `AppleSignInButton.tsx`, que no dibuja nada) para que la web no cargue el módulo.
- **Botón oficial** (`AppleAuthenticationButton`, ya aprobado y traducido por el sistema), estilo **blanco** porque el fondo de la app es oscuro (guía de Apple), del mismo tamaño y forma de píldora que el de Google (280×40, radio 20) y **arriba** de él.
- Se piden nombre y correo. El correo puede ser de reenvío privado (`@privaterelay.appleid.com`) y se acepta igual. El nombre solo llega en el primer inicio de sesión: se manda como `fullName`.
- **Revocación**: el cliente manda el `authorizationCode` y la API lo canjea en `/auth/token` por el refresh token de Apple. El `client_secret` es un JWT ES256 firmado con `jose` (ya era dependencia), con vencimiento de 1 h (Apple acepta hasta 6 meses) y se reutiliza mientras le quede tiempo. El refresh token se guarda en `AuthIdentity.providerRefreshToken`, cifrado con AES-256-GCM y una clave derivada de `JWT_SECRET` con HKDF. Así no hace falta otro secreto, y una copia de la base sin las variables no sirve para revocar ni usar el token. Al eliminar la cuenta se revoca (`token_type_hint=refresh_token`) **antes** de borrar; si Apple falla, se registra y la cuenta se borra igual, porque al jugador no se le puede negar el borrado por un problema de Apple.
- El canje ocurre en el mismo `POST /auth/apple`, con un tiempo máximo de 8 s, y nunca hace fallar el login: sin las variables (`APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`, `APPLE_CLIENT_ID`) o si Apple rechaza el código, solo queda un aviso en el log.
- **Avisos servidor a servidor** (`POST /auth/apple/notifications`): `consent-revoked` y `account-delete` borran la cuenta (sin volver a revocar). Se hizo porque era poco código: el JWT se verifica con el mismo JWKS de Apple que el login.
- Google en iOS: se pasa `iosClientId` (cliente OAuth iOS) además de `webClientId`, así que la audiencia del `idToken` sigue siendo el cliente web y `GOOGLE_CLIENT_IDS` no cambia.
- Junto al login (`LegalConsent`) se agregó la confirmación de edad para crear cuenta: 13+, o en Chile, con menos de 14, con autorización de la madre, padre o tutor (ver "Edad mínima para tener cuenta", arriba).

### Sign in with Apple también en la web (18 nov 2026)

Pedido del usuario: Android → solo Google; iOS → Apple y Google; **web → Apple y Google**, para que quien juega en el iPhone y en el computador use la misma cuenta (el `sub` de Apple es el mismo en todo el grupo del App ID principal).
- **Sign in with Apple JS en ventana emergente** (`usePopup: true`, `response_mode=web_message`): la respuesta vuelve a la misma página, así que no hace falta una ruta de retorno ni un servidor que reciba un `form_post`. El script oficial (`appleid.auth.js`) se carga solo cuando se muestran las opciones de login y solo si hay Services ID; se **precarga** al mostrar el botón para que el toque abra la ventana sin esperas (si hubiera una espera antes, el navegador la bloquea).
- **Botón dibujado por nosotros** (`AppleSignInButton.web.tsx`) con el estilo oficial (blanco sobre fondo oscuro, logo y "Iniciar sesión con Apple" en negro), 280×40 en píldora como el de Google. No se usa el botón que genera el script porque obliga a esperar al script y sale en inglés con el script `en_US`.
- **Interruptor**: el botón web aparece solo con `EXPO_PUBLIC_APPLE_SERVICES_ID` (variable del repositorio en `deploy-web.yml`) y API. Así la web se sigue publicando en cada push a `main` sin depender de la API nueva, que se publica recién cuando el usuario tenga las claves de Apple y cree el tag.
- **`client_id` por token**: Apple exige canjear y revocar con el mismo `client_id` de la autorización, que en la web es el Services ID y no el bundle ID. Se toma del `aud` del `identityToken` (ya validado contra `APPLE_AUDIENCES`) y se guarda **dentro del texto cifrado** junto al refresh token (JSON `{c, t}`), en vez de agregar una columna: no hay migración (había otra en paralelo en el esquema) y los tokens guardados antes, a secas, se siguen leyendo con `APPLE_CLIENT_ID`. El `client_secret` se firma por `client_id` (misma clave `.p8`).
- **`redirectUri`**: en la web, Apple pide en `/auth/token` el mismo `redirect_uri` de la autorización. Lo manda el cliente (es `origen + "/"`); la API solo lo reenvía a Apple, que lo compara con el registrado, así que no hace falta otra variable de entorno. Solo se acepta `https`.
- **Nombre del primer login**: Apple lo da una sola vez. El cliente lo recuerda en memoria por `sub` y lo reenvía si el `POST /auth/apple` falla (`lib/appleName.ts`). La API lo usa al crear la cuenta y, en una existente, solo completa `displayName` si está vacío (nunca reemplaza ni borra); el nombre del token de Google no rellena cuentas existentes.
- **Avisos de Apple**: la documentación actual usa `account-deleted` en los ejemplos (antes `account-delete`); se aceptan los dos.
- Apple no acepta `localhost` como Return URL: el login web con Apple solo se prueba de punta a punta en `https://web.touchedblock.app` (o con un túnel con dominio propio; ver `despliegue.md` → 6.10).

### Aviso por Telegram con cada reporte (18 nov 2026)

Para no depender de revisar la tabla a mano y cumplir el plazo de 24 h, cada reporte nuevo manda un mensaje de Telegram al dueño (`moderation/telegram.ts`).
- **Telegram** y no correo: no necesita un servicio de envío ni dominio verificado, llega al celular al instante y un bot se crea en un minuto con @BotFather. Opcional: sin `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` no se envía nada (un log al arrancar dice si está activo).
- **Nunca afecta al reporte**: se lanza sin esperarlo (`void`), con timeout de 5 s, y cualquier error queda en el log **sin el token** (se borra del texto por si la URL aparece en el error).
- **Sin datos del reportante** (ni su @usuario): el aviso solo sirve para saber que hay algo que revisar; quién reportó se ve en `moderation.mjs reports`. Así un chat de Telegram (servicio externo) no guarda quién denunció a quién.
- **Anti-spam en memoria**: como mucho un aviso por usuario reportado cada 10 min. Los reportes de esa ventana no avisan, pero se suman (línea "+N reportes…") al próximo aviso de ese usuario, y el conteo de pendientes siempre es el real. En memoria basta: hay una sola instancia de la API y un reinicio a lo más manda un aviso de más.
- Escapa el texto del jugador (`parse_mode: HTML`) y no muestra vista previa de enlaces. Prueba: `scripts/telegram-test.mjs` (o `moderation.mjs telegram-test`), y `--chat-id` para descubrir el chat id con `getUpdates`.

### Moderación: filtro de nombres, reportar y bloquear (18 nov 2026)

Para la guía 1.2 de Apple (contenido generado por usuarios). Lo único que un jugador escribe y otros ven es su nombre de usuario (rankings, perfiles, búsqueda).
- **Plazo de 24 horas**, no 7 días como prefería el usuario: el texto de la guía 1.2 solo pide "timely responses to concerns", pero el mensaje de rechazo de App Review por esa guía dice "The developer must act on objectionable content reports within 24 hours by removing the content and ejecting the user who provided the offending content". Se usa en los términos, en soporte y en el juego.
- **Filtro solo en la API** (`users/username-filter.ts`), dentro de `usernameProblem`: rige al crear la cuenta (el nombre generado desde Google lo cumple), en `PATCH /me`, en `check-username` y en el cambio forzado. Normaliza tildes, separadores, leet (0→o, 1→i/l, 3→e, 4→a, 5→s, 7→t, @→a, $→s) y letras repetidas (cada letra del término es `x+`). Para no caer en el "problema de Scunthorpe" hay tres listas: términos largos o inequívocos que valen en cualquier parte, palabras cortas que solo valen completas (con artículo delante y plural/diminutivo detrás) y `admin` al principio o al final. Los dígitos se cambian por letras solo si están pegados a una letra, y el 1→l solo entre dos letras (si no, "ana1" sería "anal"). Se sacaron "kike" (apodo común de Enrique) y "dev". Tests con casos positivos y negativos (`computadora`, `vergara`, `badminton`, `pineapple`, `therapist`, `yamashita`…).
- **Nombres existentes no se tocan solos** (regla de no romper registros): `scripts/check-usernames.mjs` los lista y `--rename` les pone `jugadorNNNN` si el dueño quiere.
- **Menú oculto por defecto** (pedido del usuario): botón "⋯" al pasar el mouse y toque sostenido de 500 ms en las filas de los rankings y en la cabecera del perfil público. El hover se detecta con `onPointerEnter/Leave` en un View que envuelve la fila y no con el hover de `Pressable`: en react-native-web un Pressable anidado (el enlace al perfil o el propio "⋯") corta el hover del de afuera (`contain: true`). El menú se abre **al soltar** el toque sostenido y los toques de los primeros 350 ms se ignoran: si se abría durante el toque, el navegador mandaba el "clic" del dedo al soltar al fondo del menú recién abierto y lo cerraba. El bloqueo se confirma dentro del mismo Modal (en iOS, abrir un Modal mientras otro se cierra puede fallar). Lista de bloqueados con "Desbloquear" en el Perfil, con una línea que explica cómo reportar.
- **Compatibilidad con la API v0.4.0**: la web se publica antes que la API. `GET /health` trae `features: ["moderation"]` y el cliente solo muestra el menú y la lista de bloqueados si aparece; si igual llega un 404 de ruta desconocida, dice "Disponible pronto".
- **Bloquear** borra los seguimientos en ambos sentidos y, mientras dure, nadie sigue al otro, no se ven en la búsqueda ni en los rankings de amigos (también se filtran en `resolveScope`, por si acaso) y el bloqueado recibe 404 en el perfil de quien lo bloqueó. Los rankings mundial y de país no cambian. "¿Quién te invitó?" con bloqueo da el corazón pero no crea seguimientos.
- **Reportes** en la tabla `Report` (uno por par y día UTC, con el nombre del reportado en ese momento; `SetNull` si alguna cuenta se borra, para no perder el historial). No hay correo: el dueño los revisa con `scripts/moderation.mjs` (no necesita token: quien entra al contenedor ya tiene la base) o con `/admin/*` y `ADMIN_TOKEN`. Sin la variable, o con un token incorrecto, `/admin/*` responde 404 para no revelar que existe. Eliminar desde moderación usa `UsersService.deleteMe` (revoca Apple). Migración `20261118200000_add_moderation`: solo agrega.

### Revisión adversarial de moderación y Apple (19 nov 2026)

Revisión adversarial del código de moderación, Telegram y Sign in with Apple, con cambios en la API, la app iOS, la política de privacidad, `/eliminar-cuenta/`, los términos y el soporte.
- **Los reportes se borran 1 año después de creados** (`REPORT_RETENTION_DAYS = 365`), en la limpieza periódica que ya borra partidas y sesiones vencidas. El usuario fijó ese máximo; ninguna norma aplicable exige menos, y un año es lo necesario para moderar reincidencias (ver si un nombre ya había sido reportado antes). Antes se guardaban sin plazo.
- **Lo que queda de un reporte tras eliminar una cuenta, declarado tal cual en la política**: el reporte se desvincula de la cuenta (`SetNull`) y se conservan el nombre de usuario del reportado en ese momento, el motivo, el comentario opcional, el estado, la resolución (lo que hizo el moderador) y las fechas. La política decía solo "nombre, motivo y fecha", que no coincidía con lo que se guarda. Los bloqueos se borran con la cuenta.
- **Telegram declarado como servicio externo** en la política de privacidad: recibe los datos del aviso de reporte (usuario reportado, motivo, comentario escapado, cuántos pendientes hay), nunca quién reportó.
- **Texto del bloqueo**: decía que quien te bloqueó "no puede ver tu perfil", pero los perfiles son públicos y sin sesión cualquiera los ve. Ahora dice que **con su cuenta** no puede seguirte ni ver tu perfil, y que los perfiles son públicos.
- **Nonce de Sign in with Apple, pospuesto**: el `identityToken` viaja solo por TLS directo a nuestra API y vence en minutos, así que por ahora no hace falta. Queda en pendientes.
- **El filtro de nombres mantiene "polla" y "retard"** (decisión del usuario).
- **La app iOS declara español** (`CFBundleDevelopmentRegion` "es" y `CFBundleLocalizations` ["es","en"]), para que el botón oficial de Apple, que traduce el sistema, salga en español a quien tenga el iPhone en español. Falta probarlo en un iPhone real.
- **Un solo refresh token de Apple por cuenta**: más adelante solo existirán las apps; la web es para probar e iterar rápido, así que no vale la pena guardar uno por plataforma.
- **`APPLE_TOKEN_KEY`** (opcional): clave propia para cifrar (AES-256-GCM) el refresh token de Apple, para desacoplarlo del `JWT_SECRET`. Sin ella se usa la derivada de `JWT_SECRET`, como antes; los tokens cifrados con la clave anterior se siguen leyendo, así que se puede rotar `JWT_SECRET` sin perder la revocación. Una vez definida no se cambia.
- **Aviso de Apple viejo ignorado por `event_time`**: `POST /auth/apple/notifications` ignora un aviso cuyo `event_time` sea anterior a la creación de la identidad, para que un reintento atrasado de Apple no borre una cuenta nueva creada después con el mismo Apple ID. Además queda con el límite de 20 por minuto del controlador de auth.
- **`DELETE /users/:username/block` no devuelve `block_self`** (solo `POST`): desbloquear es idempotente y responde 204.
- **Recorte de textos por caracteres (code points)**, no por unidades UTF-16, para no partir un emoji a la mitad.

### El antitrampas actual basta (12 nov 2026)

- Se repasó el sistema: replay con semilla del servidor, límites de toques por segundo, plazo de 2 h, duración compatible con el reloj real y una sola entrega por partida.
- Decisión del usuario: **alcanza para un juego pensado para usuarios comunes**. No se agregan heurísticas contra bots (precisión o ritmo inhumanos) por ahora; solo se reconsideran si aparecen puntajes sospechosos en los rankings. Las partidas rechazadas y sus toques quedaban guardados por si había que investigar; **desde el 6 dic 2026 ya no** (ver "Escalabilidad para 10.000 usuarios"): la fila rechazada se guarda sin toques y se borra a los 20 días.

### Los registros de los jugadores no se rompen (11 nov 2026)

- Al pasar el corazón de 1 a 2 s se subió `RULES_VERSION` a 5 (reinicio de rankings y récord local) siguiendo la regla de entonces. El usuario preguntó por qué se reiniciaba y decidió: queda en la v5, pero **de ahora en más no se rompen los registros** salvo un cambio muy grande que lo amerite, sobre todo porque se lanzará como app.
- Anotado en `CLAUDE.md`, `docs/desarrollo.md`, `docs/reglas-y-balance.md` y `docs/pendientes.md`.

### "¿Quién te invitó?" como buscador (10 nov 2026)

El usuario pidió que no haya que saberse el usuario exacto de quien te invitó: al escribir "S", "Se", "Seb"… se van mostrando los usuarios que calzan, primero los que **empiezan** con lo escrito y después los que lo tienen en **cualquier otra parte**, y un aviso si no hay nadie.
- `GET /users/search` pasó de buscar por prefijo a buscar en cualquier parte del usuario (también lo usa "Seguir").
- La búsqueda ignora tildes, mayúsculas, espacios, puntos y guiones bajos: "Sebastián S" encuentra a `sebastian.sanhueza`, porque los usuarios se generan desde el nombre de Google.
- Se hace con `strpos` en SQL y no con `LIKE`/`contains`, porque `_` es comodín en `LIKE` y es un carácter válido en los usuarios.
- Solo se busca por **usuario**, no por el nombre de Google (`displayName`), que es privado.
- Al tocar un resultado se pide confirmación, porque quien te invitó no se puede cambiar.
- Sin índice: recorre la tabla de usuarios, que es chica. Si crece mucho, agregar un índice trigram (`pg_trgm`).

### Panel de Dokploy con dominio y la API detrás de Cloudflare (24 nov 2026)

El VPS es compartido con Learn-it y UltimaType. Su administrador cerró el puerto 3000 del panel (ahora `https://dokploy.sanhueza.pro`) y protegió Learn-it para que solo acepte tráfico de Cloudflare; preguntó si Touched Block quería lo mismo.

- `DOKPLOY_URL` (secreto de GitHub y variable local) pasó a `https://dokploy.sanhueza.pro`. La API key de Dokploy se usó por HTTP sin cifrar: hay que rotarla.
- El usuario eligió poner **`api.touchedblock.app` detrás del proxy de Cloudflare** (protección DDoS/WAF) y bloquear el acceso directo a ese nombre con un `ipAllowList` propio en Traefik (`touchedblock-cloudflare-only`), asignado solo a ese dominio en Dokploy (no en la configuración global de Traefik, que es de los tres proyectos).
- **`vps23906.cubepath.net` se quitó** el mismo día: es el nombre del proveedor, no puede pasar por Cloudflare y solo lo usaba un APK viejo en un celular de prueba (los jugadores usan la web). Así todos los dominios del VPS quedan detrás de Cloudflare y el administrador puede limitar 80/443 a las IP de Cloudflare (opción C de su nota).
- **IP del jugador**: con Cloudflare delante, el `trust proxy` por defecto (`loopback, linklocal, uniquelocal`) haría que la API viera la IP del borde de Cloudflare y que todos compartieran el límite de 120 peticiones por minuto. Se agregaron los rangos de Cloudflare a `TRUST_PROXY` en `deploy/docker-compose.yml`: Express recorre el `X-Forwarded-For` desde la derecha saltando Traefik y Cloudflare, y se queda con la IP real. Sirve también para el acceso directo, porque ahí Traefik reescribe el `X-Forwarded-For` con la IP de la conexión. Se descartó `trust proxy = 2` porque fallaría con el acceso directo (tomaría un valor que el cliente puede inventar), y `CF-Connecting-IP` porque obliga a tocar código. Si Cloudflare cambia sus rangos, actualizar la lista (o sobrescribirla con la variable `TRUST_PROXY` en Dokploy).

### Premios, logros y reinicio de registros: reglas v6 (20 a 27 nov 2026; desplegado el 27 nov)

El usuario analizó insignias, logros, retos y premios en una réplica aparte (`config_logros/`), anotando 26 propuestas (CAMBIO-001 a 026), y el 27 nov pidió aplicarlas. Se hicieron en la rama `feat/premios-y-logros` y se publicaron el mismo día (ver "Despliegue de la v6" más abajo). Valores en `reglas-y-balance.md`.

**Qué cambia**: siete insignias (Papel, Cartón y Madera reemplazan a las tres maderas; ninguna bajo 20 s; Diamante a los bloques de 2 s), "Experiencia" con nivel desde 0, logros de siete materiales con iconos propios ("Partidas jugadas" reemplaza a "Bloques destruidos"), 55 premios, ciclo de 15 retos y 28 misiones desde el 7 dic, ver en grande y compartir premios y vista previa en la Colección.

**Reinicio (reset A)**

- Con la entrega nueva, mucha gente habría perdido premios ya ganados (se recalculan, no se guardan). El usuario prefirió reiniciar: "ahora solo tenemos testers" que saben del cambio, y eligió el alcance **A, todo**: se conservan las cuentas; partidas, rankings, estadísticas, nivel, logros, insignias, reto, misiones, desafíos e invitaciones vuelven a cero. Es la excepción aprobada a "no romper los registros".
- **`RULES_VERSION` 6 sin cambiar reglas de partida**: es la forma de que la API rechace las partidas de los clientes viejos y sus datos no vuelvan. Claves locales de progreso nuevas por el mismo motivo; las viejas no se borran ni se leen, y la mudanza dejó de importarlas.
- **El borrado es un script manual, no una migración**: las migraciones corren solas al arrancar el contenedor. Simulación por defecto, confirmación literal, una transacción y una marca (`DataReset`) para que no se repita. En el despliegue se corre con la API detenida, para que ninguna petición en curso reescriba datos viejos.
- Trampas cerradas: el servidor recalcula el porcentaje desde `DailyEntry` (se borra); el cliente toma el máximo entre dispositivo y cuenta (claves nuevas y servidor en cero); las estadísticas locales se reconstruyen desde el historial (lee las claves nuevas); la web vieja podía reimportar datos.
- **Sin respaldo previo**, por decisión del usuario (27 nov): el borrado no se puede deshacer. Se ejecutó después de su visto bueno en el celular y de mostrarle el conteo de producción.
- **`409 client_outdated`**: un cliente viejo podría gastar su intento del reto en una partida que la API rechazaría después; ahora `duel` y `daily` exigen `rulesVersion` y se cortan antes de crear nada. Consecuencia: el APK 0.3.1 deja de entrar al ranking y hay que repartir el 0.4.0.

**Fechas de retos y misiones**

- El ciclo de 15 retos y el pool de 28 rigen desde el lunes **7 dic 2026**. Antes de esa fecha no cambia nada: la API repite cada partida con los modificadores de su fecha y las misiones ya sorteadas no deben cambiar. Cliente y servidor deben estar publicados antes.

**Premios y celebraciones**

- Paletas por nivel, sonidos por insignia, efectos y fondos por logro (uno por escalón, 4 × 7), y tres por invitar. La paleta Constancia pasa a llamarse **Amistad** (premia invitar, no volver cada día); el id `constancia` se mantiene.
- Los premios que decide la cuenta (invitar, porcentaje y días seguidos del reto) se celebran **desde la cuenta**, comparando con lo ya anunciado: antes no se veían (la foto local no tenía invitados y lo del servidor se registraba en silencio). El día que completa una racha puede jugarse en otro equipo. En la primera siembra de un equipo con sesión se celebran una vez los de invitar y porcentaje ya ganados; los días seguidos se siembran en silencio.
- **Un invitado solo gana, en el logro del porcentaje, el escalón de participar**: no está en el ranking de un día cerrado, y lo que ve al terminar ("habrías quedado") es provisional. Al entrar con cuenta vale el porcentaje de la cuenta.
- La API guarda el porcentaje al leer `GET /daily`; si `/me` salió antes, no lo traía hasta recargar, así que el cliente vuelve a pedirlo.

**Dibujo y sonido**

- Paletas translúcidas (Cristal, Contorno, Esmerilado) sobre un **respaldo opaco**: su color no depende del fondo y la regla de no ventaja se puede medir sobre el color efectivo. Esmerilado va **sin desenfoque real** (decidido el 26 nov). Se descartó Contorno sin relleno, porque la trampa roja sobre el fondo oscuro se veía unas tres veces más que en la Clásica: quedó con relleno al 55 %. En Android anterior a la API 29, que no dibuja sombras interiores, Botón usa un degradado.
- Fondos animados con una sola propiedad por capa y efectos con un valor compartido por pieza, por rendimiento en Android; quietos con "reducir movimiento".
- Sonidos **híbridos** (decisión del usuario, 26 nov): sintetizados en vivo, los nuevos usan mucho más grafo de audio que los de antes (6 a 14 nodos por toque contra 2); se renderiza una vez el paquete elegido y se reutiliza, con respaldo en vivo. Sin muestras grabadas ni dependencias nuevas. `react-native-audio-api` 1.0.0 no libera los contextos de render si no se les quita a mano un aviso interno (revisar al actualizarla).
- Los 7 sonidos que la maqueta no definió se derivaron de la escala de cada paquete y quedaron en un solo archivo (`game/synth/events.ts`) para reemplazarlos.

**Colección más corta (CAMBIO-027, 27 nov)**

- Pedido del usuario al verla en el emulador: las tarjetas de paletas, sonidos, efectos y fondos hacían la pantalla muy larga. Ahora cada una muestra unas 4 filas, asoma la 5.ª y el resto se desplaza dentro de la tarjeta; en los extremos sigue la pantalla. El alto se calcula con las filas medidas (cambian con el texto, el ancho y la letra del sistema) y no pasa del 60 % de la pantalla (`lib/prizeList.ts`).

**APK de prueba**

- Para probar en el teléfono sin publicar ni tocar la app real: id `.prueba`, firma debug, API `https://api.invalid` (producción es v5 y además recibiría datos de prueba; una API local exige USB o red) y todo desbloqueado. Como las `EXPO_PUBLIC_*` quedan dentro del bundle, Gradle las declara como entradas de la tarea y el release se limpia antes: sin eso podía reutilizar el bundle de prueba.

**Valores por defecto adoptados** (sección B del plan; los marcados "por confirmar" están en `pendientes.md`): estrella sin numerales en Papel, Cartón y Madera; "Nivel 0" visible; "Máximo combo" en la pantalla final sin tocar misiones ni la franja; iconos de logros tal como se diseñaron; sin premio ganado se abre "Todavía no lo tienes" sin compartir; los premios cosméticos se comparten como tarjeta de texto; la misión "Invita a alguien" quedó fuera; Degradé en nivel 22 con 3,5 %; vista previa al final y solo con lo equipado; logro y premio en ventanas separadas; se reinicia "visto en Colección" y se conservan ajustes, selección y desbloqueo.

**Píxeles continuo (CAMBIO-028, 27 nov)**

- Única observación del usuario al probar el APK de prueba en su Motorola ("todo funciona muy bien"): el efecto Píxeles avanzaba en 8 pasos de tiempo sobre una grilla de 4 px y en el teléfono se veía a saltos. Ahora se mueve de forma continua (`fe5b5c4`).

**Despliegue de la v6 (27 nov 2026; 28 nov en UTC)**

- Orden de `despliegue.md`, sección 8: tag `v0.7.0` (`/health` con `rulesVersion: 6`), conteo de solo lectura mostrado al usuario (9 cuentas, 184 partidas, 64 filas de ranking, 26 premios de misión, entre otros), confirmación por escrito y reinicio `v6-2026` a las 00:20:53 UTC con la API detenida. Verificación: 9 cuentas y 0 en lo demás. Después, mezcla a `main` (`473ed49`).
- **Sin SSH**: el script se corrió con tareas temporales del servidor en Dokploy (tipo `dokploy-server`), borradas al terminar. Es la misma vía que el cortafuegos y no exige abrir otro acceso al VPS.
- APK de release `0.4.0` generado y probado en el emulador; se reparte después de probar en un teléfono su login con Google.

**Forma de trabajo y migraciones no destructivas (1 dic 2026)**

- Pedido del usuario: Claude solo orquesta y delega en subagentes (planean y después ejecutan; lo independiente en paralelo; otro subagente verifica), y puede hacer commit, tags y push sin preguntar; despliega cuando se lo piden o el cambio lo amerita. Quedó en `CLAUDE.md` ("Forma de trabajo").
- Las migraciones de Prisma deben ser no destructivas porque ya hay usuarios reales y la API las aplica sola al arrancar en producción: solo agregar (columnas opcionales o con valor por defecto), renombrar con `RENAME` y nada destructivo sin preguntar ni respaldar antes. Regla en `CLAUDE.md` ("Reglas importantes al tocar código").

### Rankings de 7, 30 y 365 días en vez de semana, mes y año (1 dic 2026; desplegado ese día)

- **Motivo**: con períodos de calendario el ranking quedaba vacío cada lunes (semana), cada día 1 (mes) y cada 1 de enero (año). Con pocos jugadores eso se nota y desanima. Ahora `week`, `month` y `year` son **ventanas móviles** de los últimos 7, 30 y 365 días (`now − N × 24 h`, UTC, a la hora exacta), en `GET /leaderboards` y `GET /me/runs`. `newBestPeriods` se calcula igual, por ventana.
- **Compatibilidad**: los nombres de los períodos no cambian, así que los APK viejos siguen funcionando (con sus etiquetas "Semana", "Mes", "Año", que ahora muestran ventanas). `periodKey` pasa a `"7d"`, `"30d"`, `"365d"` o `"all"` y se agrega `from` (inicio de la ventana o null). Pestañas nuevas del cliente: "7 días", "30 días", "365 días", "Histórico".
- **Cómo se calcula**: nueva fila `day` en `BestScore` (el mejor de cada día UTC, clave `"AAAA-MM-DD"`, por eso `varchar(10)`). Una ventana junta, en una consulta, las filas `day` de los días completos y las partidas de `Run` del día cortado en que empieza (índice nuevo `Run[status, mode, finishedAt]`): exacta sin recorrer todas las partidas del año.
- **Sin pérdida y reversible**: no cambia `RULES_VERSION` ni se borra nada. Dos migraciones que solo agregan (enum + `varchar(10)` + índice; y el relleno de las filas `day` con las partidas ya jugadas, aparte porque Postgres no deja usar un valor de enum nuevo en la misma transacción). Las filas de semana, mes y año de calendario se siguieron escribiendo aunque ya no se leían, para poder volver a la API anterior sin perder récords; **desde el 6 dic 2026 (v0.9.0) ya no se escriben y la limpieza las borra** (ver "Escalabilidad para 10.000 usuarios").

### Logros en el perfil público (1 dic 2026; desplegado ese día)

- `PublicProfileScreen` rediseñado: insignia grande, usuario, tipo de insignia, país y logros.
- `GET /users/:username` agrega `achievements: {racha, partidas, diasReto, mejorReto}` con los **valores crudos** (`mejorReto` null si nunca jugó un reto diario); el nivel lo calcula el cliente con `achievementLevel` del motor, como en la Colección. Así la regla de niveles vive en un solo lugar y la API no se ata a sus umbrales.
- Solo salen esos 4 valores, que ya se lucen en el juego; el resto de las estadísticas sigue privado. No se guarda la fecha de cada logro (no hacía falta y exigiría una migración); no hay migración. Con una API anterior el campo no viene y el cliente oculta la sección.

### Explicación del camino de etapas en la pantalla final (1 dic 2026; desplegado ese día)

- La barra de etapas de la pantalla de resultado no se entendía sola. La primera vez que aparece esa pantalla se muestra la tarjeta "¿Qué es esta barra?" (`components/StageGuide.tsx`, textos sacados de `MILESTONES` y constantes del motor en `lib/stageGuide.ts`), con el tramo al que llegó resaltado. No bloquea y se reabre tocando la barra.
- Se muestra una vez a **todos**, también a quien ya tenía partidas (la barra es nueva para todos). Clave local nueva `tb_resexp1`, que cuenta como vista apenas se muestra (si no, volvería a salir al cerrar sin tocar "Entendido"). Se suma a la mudanza de la web vieja.

### Tutorial interactivo sobre el motor real (1 dic 2026; desplegado ese día)

- Cada pantalla del tutorial muestra su animación y, al primer toque, pasa a una práctica. La práctica es una partida del **motor de verdad** (`createGame` con `spawnCd = Infinity`, así `step()` nunca genera bloques; los pone el tutorial con `putBlock`): toques, tiempo ganado, castigos, trampas, vidas, combos y corazón los decide el motor, y los textos ("+4 s", "−N") salen de él. Así el tutorial no puede contradecir las reglas.
- La 2.ª pantalla muestra "+4 s" grande con una barra de tiempo; la 3.ª, el escape con un "−N" rojo. Nada es obligatorio: se puede pasar de pantalla sin practicar. Un toque cuenta al levantar el dedo y solo si casi no se movió (10 px), para que deslizar entre pantallas no toque bloques ni cueste vidas.
- **Despliegue (1 dic 2026, 23:30 UTC)**: primero respaldo manual de la base, después solo el tag `v0.8.0` (sin empujar `main`, para que la web no saliera antes que la API) y, comprobada la API, `git push origin main`. Orden elegido porque la web nueva con la API vieja mostraría semana/mes/año de calendario bajo las etiquetas "7/30/365 días".
- El motor exporta `blockCount` (trampa y toques de un bloque, la misma función que usa `spawn`) y `HEART_COLOR`. Refactor puro: no cambian las reglas ni el replay.

### Insignia en grande en el perfil público (1 dic 2026)

- Tocar la insignia de la cabecera de `/u/[username]` abre la **misma ventana** de la Colección (`PrizeModal`), con la prop nueva `owner` ({username, isMe}). Sin `owner` la Colección queda igual.
- Con `owner` es de **solo lectura**: sin "Compartir" (la tarjeta lleva el usuario de quien mira, no del dueño) y sin el avance de este dispositivo ("Tu partida más larga"), que no corresponde al perfil mirado; bajo el nombre dice "de @usuario" y la meta va en tercera persona ("Llegó a…"). En el propio perfil público, igual de solo lectura pero en segunda persona ("Tu insignia", "Llegaste…"): compartir ya está en la Colección.
- Sin insignia, el "?" también se abre: muestra la silueta vacía, "@usuario todavía no tiene insignia" y cómo se gana la primera, como hace la Colección con su estado vacío (un botón que no hace nada confundiría).
- El toque sostenido sobre la insignia sigue abriendo "Reportar o bloquear" (`playerLongPress`).
- Lo mismo con cada **logro** de la sección "Logros" (`Pressable`, "Ver logro en grande"): `owner.values` lleva los valores que manda la API (`publicAchievements(...).values`) y la ventana muestra los de ESE jugador, nunca los del dispositivo: material, "Nivel 4 de 7", "Su máximo combo: 137", la barra y "Siguiente: Plata, con una racha de 200 (le faltan 63)" (sin "le faltan" en el reto diario, donde cuenta el mejor día). Bloqueado: "@x todavía no lo consigue" y "El primer material, Papel, se gana con…". Sin imperativos ("Juega 500 partidas") porque habla de otro; en el propio perfil, "Tu…", "te faltan" y "Todavía no lo tienes".

### Pantalla de arranque propia en la app (3 dic 2026)

- **Síntoma**: en un celular antiguo, al abrir la app salía la imagen de plantilla de Expo.
- **Causa**: `app.json` no configuraba ninguna pantalla de arranque, así que el proyecto generado por `expo prebuild` conservaba la de la plantilla. Se ve en Android 11 o anterior; desde Android 12 el sistema mostraba el ícono de la app.
- **Solución**: plugin `expo-splash-screen` con fondo `#12121a` (el de la app, para que no haya un salto de color al entrar) y `assets/icono/splash.png`. No hay código nuevo: expo-router la oculta al montar la navegación, sin esperar a la red, y también si hay un error al arrancar. La web no cambia.
- **Por qué un bloque**: el ícono de la app es un fondo azul completo que recorta el teléfono; sobre el fondo oscuro se vería como un cuadrado con puntas. Se usa el mismo dibujo con las esquinas redondeadas del bloque de `favicon.svg`, que es lo que se toca en el juego. Mide 140 dp para caber entero en el círculo de 192 dp con que Android recorta la imagen.
- **Barra de estado**: no se configuró nada más. Ni el tema de la pantalla de arranque ni `AppTheme` activan `windowLightStatusBar`, así que según los temas de Android los íconos salen blancos también con el teléfono en modo claro (comprobado en el emulador, Android 16; un fabricante puede cambiarlo). La opción `style` de `expo-status-bar` solo toca `AppTheme` y escribiría el mismo valor.

### Escalabilidad para 10.000 usuarios (2 a 6 dic 2026; desplegado el 7 dic 2026 UTC: API `v0.9.0` y web)

- **Motivo**: un análisis (2–5 dic 2026, medido en el notebook del usuario con datos sintéticos y en el VPS de producción) mostró lo que se rompería primero al crecer: los toques guardados para siempre, los errores de clave única al guardar récords, los rankings de 7/30/365 días recalculados en cada petición y un pool de conexiones sin tiempos límite. Meta acordada: llegar bien a **10.000 usuarios**. El encargo completo, con las decisiones del usuario y los números medidos, está en `mejoras-escalabilidad.md` (antes en la raíz del repo, como `MEJORAS-ESCALABILIDAD.md`); cada sección tiene su estado. Salió como API `v0.9.0` el 7 dic 2026 (UTC), con la confirmación expresa del usuario; registro en `pendientes.md` y `despliegue.md`. Nada cambia `RULES_VERSION` ni las claves `tb_best6`/`tb_hist6`.

**A. Las partidas rechazadas ya no guardan sus toques** (`d614196`)

- Antes se guardaban por si había que investigar (entrada "El antitrampas actual basta"). Una rechazada puede pesar lo mismo que la partida más larga y nadie la miraba; ahora la fila (puntaje, motivo, fecha) se guarda con `inputs` en `NULL` (SQL) y se borra a los 20 días (B).
- `MAX_INPUTS` sube de 50.000 a **110.000**: la partida más larga posible son 432.300 ticks; a 45 toques por cada 180 ticks (el tope de 15 toques/s) dan 108.090, más margen.
- El cuerpo admite **2,5 MB solo en `POST /runs/:id/finish`** y solo con `Content-Type` exactamente `application/json`; el resto de la API sigue en 1 MB. Así la ruta grande no abre la puerta a cuerpos grandes en las demás.
- CORS se aplica **antes** de los lectores del cuerpo: un 413 o un 400 del lector llevan las cabeceras CORS y el navegador puede leer el error (antes lo veía como un fallo de red).
- Queda anotado, sin cambio: el costo de `JSON.parse` de un cuerpo grande se paga antes del límite de peticiones (el *throttler* corre después).

**B. Retención de 20 días** (`7fd59f9`)

- La limpieza horaria, en lotes (1.000 filas, máx. 20 lotes por paso en cada pasada; si quedan más, sigue en la siguiente y lo indica con `more`), hace dos cosas nuevas:
  1. A las partidas **válidas** terminadas hace más de 20 días (`finishedAt`) les quita los toques (`inputs = NULL`). La fila queda: la usan el historial y el récord.
  2. **Borra** las partidas **rechazadas** con dueño de más de 20 días. Nunca borra partidas válidas: `BestScore.runId` tiene `onDelete: Cascade` y se llevaría los récords.
- El log (en español) lista solo las partes que hicieron algo.
- Índice parcial `Run_finishedAt_inputs_idx` (`finishedAt`) `WHERE inputs IS NOT NULL` (migración `20261206050605_run_inputs_partial_index`), para que la búsqueda no recorra las partidas ya limpiadas. Es un `CREATE INDEX IF NOT EXISTS` normal, no `CONCURRENTLY`: `prisma migrate deploy` corre antes de que arranque la API (nadie escribe mientras tanto) y la tabla es chica. Pide `previewFeatures = ["partialIndexes"]` en Prisma.
- `finish` y `claim` ya no leen la columna `inputs` (la omiten): no hace falta traer megas para revisar el estado.
- **Espacio en disco**: el *autovacuum* de Postgres reutiliza el espacio liberado, pero el archivo no se achica. No se usa `VACUUM FULL` (bloquea la tabla).
- `backfill-streaks` queda **obsoleto** (ya corrió en producción el 12 nov 2026): ahora salta las partidas sin toques, así que solo serviría con las de los últimos 20 días.

**C. `BestScore` sin errores de clave y solo con `day` y `all`** (`79c052c`)

- **Medido antes**: cada finish con cuenta causaba en promedio 7,3 errores de clave única y 7,3 conexiones nuevas, porque cada error de clave cerraba una conexión del pool (medido después: 0 y 0). Ahora cada fila se escribe con `INSERT … ON CONFLICT DO NOTHING` y, si ya existía, un segundo `UPDATE` condicional (`writeIfBetter`): sin errores. Lo mismo en `recordEntry` del reto diario.
- Ya no se escriben las filas `week`/`month`/`year` (desde la v0.8.0 solo se leían `day` y `all`). La limpieza borra **todas** las `week`/`month`/`year` (de cualquier `rulesVersion`) y las `day` de más de **366 días** (`DAY_ROW_RETENTION_DAYS = WINDOW_DAYS.year + 1`: la ventana móvil de 365 días necesita hasta 2 días de margen y la foto de F, 1).
- El enum `PeriodType` conserva `week`, `month` y `year`: quitar valores sería una migración destructiva.
- **Consecuencia aceptada por el usuario**: después del borrado ya no se puede volver a una API anterior a la `v0.8.0` (esas leían las filas de calendario). A la `v0.8.x` sí: lee `day` y `all`, y la columna nueva `Run.result` (D) es opcional.

**D. Finish y claim atómicos e idempotentes, y cola en el cliente** (servidor `181be82`, cliente `96a7760`)

- **Problema**: el finish marcaba la partida y después guardaba en sentencias sueltas récords, estadísticas, reto y reto diario. Si algo fallaba a la mitad (o se cortaba la red al responder), la partida quedaba terminada a medias y un reintento recibía `409 run_already_finished`: la partida se perdía.
- **Servidor**: `verifyRun` corre antes; después todo va en **una transacción interactiva** (`maxWait` 5 s, `timeout` 10 s, por debajo de los 15 s de `idle_in_transaction_session_timeout` de G). Si algo falla, se deshace entera: la partida sigue `started` y el reintento funciona. Columna nueva opcional `Run.result` (JSONB, migración `20261206051508_run_result`, solo `ALTER TABLE "Run" ADD COLUMN "result" JSONB;`) con el núcleo de la respuesta (`{v, kind: account|guest|rejected, stats, isNewBest, newBestPeriods, isBestToday}`); las posiciones, la vista del reto, la posición/intentos/racha del diario y `claimExpiresAt` se recalculan en cada respuesta.
- **Finish repetido** por el dueño (el mismo usuario, o el mismo `claimToken` si es de invitado) → `200` con el mismo resultado; la identidad se comprueba antes que el estado y los toques del reintento se ignoran. Dos finish simultáneos: los dos `200`, un solo efecto. Las partidas terminadas por la API anterior (`result` NULL) siguen dando `409 run_already_finished`.
- **Claim repetido** por la misma cuenta → `200` de nuevo (aunque ya pasara la hora para reclamar); por otra cuenta → `409 run_already_claimed`, sin datos. Una fila reclamada con la API anterior (`result` NULL) repetida por la misma cuenta → `409 run_already_claimed`. Si una partida de invitado ya la reclamó X, un reintento del finish con la sesión de X devuelve el resultado de la cuenta; sin ella, `403`.
- Las entradas del reto a un amigo usan un *advisory lock* en vez de capturar `P2002`, porque un error de clave aborta la transacción de Postgres entera.
- **Cliente**: cola persistente `tb_pend1` (`{"v":1,"w":"<marca>","runs":[…]}`, donde `w` cambia en cada escritura para comprobar al leer de vuelta que se guardó; cada partida se pasa a JSON una sola vez, porque volver a serializar la cola entera trababa el final de la partida en Android; `game/pendingRuns.ts` y `game/usePendingRunsFlush.ts`). La partida (con sus toques) se guarda **antes** de llamar al finish y se quita con un `2xx`. Se reenvía al abrir la app, al volver a ella, con el evento `online` de la web, al cambiar la sesión y por temporizador (10 s, 30 s, 2 min, 5 min, 10 min; máx. 8 intentos), y se descarta a las 2 h de `POST /runs` (el plazo del servidor).
  - Definitivos (se quita de la cola): `400`, `403`, `404`, `410`, `413` y cualquier otro `409`. `409 run_already_finished` cuenta como ya enviada. Se reintenta: red, `5xx` y `429` (al menos 60 s; no hay `Retry-After`). Espera (sin gastar intento): `401` (60 s o hasta que cambie la sesión) u otra sesión.
  - Una partida con cuenta solo se reenvía con la sesión de esa cuenta (`auth: 'required'`); si no, el cliente caería en silencio a invitado y recibiría `403`.
  - Tope: 3 partidas y 1,5 M caracteres; una sola, hasta 2,6 M si queda sola. Se lee de vuelta para confirmar que se guardó.
  - Las partidas de invitado que se guardan tarde y vuelven reclamables se reclaman solas si hay sesión (**decisión provisional**). `useClaimPendingDaily` salta las que siguen en la cola. Al guardarse una en diferido sale el aviso "Se guardó una partida que había quedado pendiente".
  - `tb_pend1` **no se lleva en la mudanza** de la web vieja: son partidas de menos de 2 h, la web vieja nunca la escribió y una cola con toques supera el tope de 200.000 caracteres (`MAX`) del fragmento. Los APK 0.5.x no tienen la cola.

**E. Caché del ranking de 7 días** (`cd120db`, invalidación `0942eb7`)

- **Medido**: 7 días, mundo: de 198 a **521 req/s** con 10k usuarios sintéticos y de 10,4 a **81 req/s** con 100k (resumen de todas las mediciones al final de esta entrada).
- Mundo y país de 7 días salen de una lista completa ordenada en memoria, que dura **60 s**, con una sola carga en curso por clave. La lista sirve mientras `|ahora − sello| < 60 s`: una cargada con un reloj apenas posterior (peticiones simultáneas) se usa; una con un sello muy en el futuro se recarga (`0ee1022`). País = la lista del mundo filtrada en memoria por el país **actual** de cada jugador (hasta 60 s de atraso después de cambiar de país).
- `me` e `isMe` siempre en vivo: el mejor de la ventana del jugador (`windowBest`) y búsqueda binaria en la lista sin contar su propia fila vieja; si no está, `total + 1`.
- Si el jugador aún no está en la lista guardada (hasta 60 s de atraso): `inTop: false`, `around=me` abre la última página y `pages`/`visibleTotal` salen del largo real de la lista, no de `total`. Así `visibleTotal` puede quedar uno menos que `min(total, cap)`, a cambio de no mostrar una página vacía (**pendiente de confirmar con el usuario**). Antes se usaba su posición calculada, que podía apuntar a una fila que no existía (`0ee1022`).
- Para que un récord no tarde 60 s en verse donde más se mira: después de un finish o claim confirmado cuyo récord del día mejoró y entra al top 100 del mundo o del país del jugador, la caché se invalida.
- Los nombres de las filas visibles se leen en vivo (un cambio de nombre se ve al tiro); las insignias, en cada petición.
- **Solo sirve con un proceso de la API.** Con varias réplicas haría falta un canal compartido para invalidar (§5 de `mejoras-escalabilidad.md`).

**F. 30 y 365 días: foto diaria hasta ayer** (`cd120db`)

- Mundo y país de 30 y 365 días son una **foto** de los días UTC completos hasta ayer, `[hoy 00:00 − N días, hoy 00:00)`, armada solo con las filas `day`. Se calcula sola con la primera petición después de las 00:00 UTC (una sola consulta en curso). La respuesta agrega `asOf` (ayer, `AAAA-MM-DD`); `from` es el inicio de la foto. `me` sale de la misma foto (también el país, el de la foto). Las partidas de hoy aparecen mañana; el cliente muestra "Actualizado hasta ayer" cuando viene `asOf`.
- Amigos sigue en vivo (ventana móvil, sin `asOf`), igual que `improvedWindows` y el historial personal.
- La foto guarda la ventana con que se calculó (`start`/`asOf`) y la respuesta toma `from`/`asOf` de ella, no del reloj de la petición. Una petición que todavía es del día D y llega justo después de que otra cargó la foto de D+1 recibe esa (más nueva), en vez de recargar la vieja y pisarla (`0ee1022`).
- Una cuenta borrada por la API (`DELETE /me`) sale de las listas en memoria (`forgetUser`), también de lo que devuelva una carga en curso, sin descartarla. Los nombres se leen en vivo. Una cuenta borrada desde otro proceso (la CLI de moderación) sigue contando en `total` y en las posiciones hasta que su fila aparece en una página pedida (ahí se saca) o la lista se recarga: ≤ 60 s en 7 días, ≤ 24 h en 30/365 días (aceptado).
- Motivo: medido, el de 30 días tardaba 42 ms con 10k usuarios y 736 ms con 100k; el de 365, más. Una vez al día basta para un ranking de un mes o un año.

**J. Topes y páginas en los rankings** (servidor `cd120db`)

- Parámetros opcionales `page` (≥ 1) y `around=me`; 25 por página. Topes: 100 en 7/30/365 días y 1.000 en el histórico (mundo y país); amigos sin tope. El tope solo limita lo que se muestra: **no se borra ningún dato**. Las posiciones son las globales.
- `/health` agrega `leaderboardPages` a `features` y el cliente solo manda `page`/`around` si lo ve: la API anterior responde `400` a los parámetros que no conoce. Sin `page` ni `around` la respuesta conserva su forma.
- El cliente abre en la página del jugador y lo lleva a su fila (**provisional**); si está fuera del tope, abre en la última con "…" y "#4.500 · Tú". "Anterior"/"Siguiente" con "2 / 4", ocultos si hay una sola página.

**G. Tiempos límite del pool** (`bccd158`)

- El pool de `pg` no tenía tope de espera ni `statement_timeout`: una consulta lenta podía retener conexiones y dejar en cola a toda la API. Ahora, por variable de entorno: `DB_POOL_MAX` 10, `DB_CONNECTION_TIMEOUT_MS` 5000, `DB_STATEMENT_TIMEOUT_MS` 10000 (≈10× la consulta legítima más lenta), `DB_IDLE_IN_TRANSACTION_TIMEOUT_MS` 15000; `0` desactiva cada límite.
- Van en la configuración del pool, **no** en `DATABASE_URL`: así no afectan a `prisma migrate deploy`, que usa su propia conexión con la URL.
- Un tiempo agotado, el pool lleno o una transacción que no puede empezar responden `503 db_unavailable` ("El servidor está ocupado. Inténtalo de nuevo.") en vez de un `500` genérico. Una sesión cortada por `idle_in_transaction` sigue siendo `500` (es un error del código, no sobrecarga).

**H. Respaldos a 7 días** (hecho en Dokploy el 6 dic 2026, autorizado por el usuario)

- Los respaldos son lo primero que llenaría el disco (≈6–7 veces lo que ocupa la base, estimado). Decisión: guardar **7** en vez de 14 y reordenar la tarea para que borre los viejos aunque falle el `pg_dump`. La tarea vive en Dokploy, no en el repo (comando en `despliegue.md`, "Respaldos").
- El comando anterior encadenaba todo con `&&`: si fallaba el `pg_dump`, no llegaba a borrar los viejos. Ahora el borrado corre en las dos ramas de un `if` y el `parcial.tmp` se borra al empezar y si falla. Se escribió sin variables de shell para no depender de cómo Dokploy arma el `sh -c`.
- El usuario autorizó borrar los respaldos del 23 al 30 nov 2026, incluidos los de antes del reinicio de la v6.

**Medición antes y después** (6 dic 2026; notebook i7-11370H, Postgres 17 desechable, datos sintéticos, mismo script; sirve para comparar, no son tiempos del VPS)

| Medida | 10k usuarios | 100k usuarios |
|---|---|---|
| Finish por HTTP | 27,1 → **115,1 req/s** | 26,0 → **100,8 req/s** |
| Conexiones nuevas y errores de clave por finish | 7,25 → **0** | 7,45 → **0** |
| CPU por finish, API / Postgres | 37/157 → **10,3/12,2 ms** | 39/180 → **10,9/32,5 ms** |
| 7 días, mundo | 198 → **521 req/s** | 10,4 → **81 req/s** |
| 30 días, mundo (en caliente) | 123 → **702 req/s** | 7,3 → **695 req/s** |
| 365 días, mundo (en caliente) | 20,4 → **631 req/s** | 0,7 → **792 req/s** |
| `/me` con 20 rankings de 365 días en paralelo, p50 | 722 → **43 ms** | 14,1 s → **44 ms** |

Detalle (p50, país, en frío, SQL de cada consulta) en `mejoras-escalabilidad.md`, §6, punto 3.

### App 0.5.4 para Google Play: copia de seguridad, token y permisos (7 dic 2026)

- **Copia de seguridad de Android sin la sesión.** Hasta la 0.5.3 el refresh token (`tb_rt1`) vivía en el almacén clave/valor de expo-sqlite junto con todo lo demás, y `allowBackup` estaba activo sin reglas: una copia restaurada en otro teléfono traía la sesión abierta. Opciones: (a) `allowBackup: false`, simple pero el invitado pierde sus récords al cambiar de teléfono; (b) excluir de la copia la base de sqlite, que tiene también los récords (mismo efecto); (c) **mover el token a expo-secure-store** (Keystore de Android, cifrado con una clave que no sale del teléfono) y respaldar solo la base de sqlite. Se eligió (c): conserva los récords del invitado y deja la sesión fuera.
  - Las reglas que trae expo-secure-store (`configureAndroidBackup`) incluyen solo las SharedPreferences, con lo que la base de sqlite (los récords) dejaría de respaldarse. Por eso va `configureAndroidBackup: false` y un plugin propio, `plugins/withBackupRules.js`, con un único `include` de `files/SQLite/` (Android 11 o anterior: `fullBackupContent`; 12 o posterior: `dataExtractionRules`, para la nube y la transferencia entre teléfonos). Con un solo `include` Android respalda nada más que esa carpeta; SecureStore queda fuera. No se pone un `exclude` de SecureStore porque el lint de Android marca como error excluir algo que no está incluido.
  - `src/platform/sessionToken.native.ts`: la primera vez que se lee, si el token está en sqlite se pasa a SecureStore y se borra de sqlite (quien actualiza encima sigue con su sesión). Si SecureStore falla en un teléfono, se sigue usando sqlite (mejor eso que no poder iniciar sesión). En la web no cambia nada (`sessionToken.web.ts`: localStorage con la misma clave, que usa la mudanza).
  - Límites conocidos: una copia hecha con la 0.5.3 o anterior todavía trae el token en sqlite (pocos casos: el APK se repartió a mano), y los bytes de una fila borrada pueden quedar en páginas libres del archivo de sqlite. En los dos casos el token es viejo: rota en cada uso, así que una vez usada la sesión ya no sirve. La copia del usuario (`tb_me2`) sí viaja, pero sin token la app arranca como invitado. En iOS el Keychain sobrevive a desinstalar la app (comportamiento normal de SecureStore).
- **Aceptación de los términos.** La cuenta (con un nombre generado) se crea al iniciar sesión, y en todos los lugares donde se puede (Perfil, Rankings, menú del jugador y la pantalla final) `LoginOptions` ya muestra debajo de los botones "Al entrar aceptas las Condiciones y la Política de privacidad", con enlaces (`LegalConsent`, `lib/legal.ts`), y la confirmación de edad; el nombre se cambia después, con la cuenta ya creada. Es el mismo componente en la web y en la app: no hizo falta cambiar nada.
- **Sin permisos de almacenamiento.** `READ_EXTERNAL_STORAGE` y `WRITE_EXTERNAL_STORAGE` los agregaba una dependencia; la app no los usa (la tarjeta para compartir se guarda en la caché propia y se comparte con expo-sharing). Van en `android.blockedPermissions`, así Play no pide declararlos.
- **Sin permisos de biometría** (7 dic 2026, antes de subir nada a Play). expo-secure-store depende de `androidx.biometric`, cuyo manifiesto agrega `USE_BIOMETRIC` y `USE_FINGERPRINT`. Son permisos normales (sin diálogo), pero aparecen en la ficha de Play y la app no usa biometría. En el código de expo-secure-store 58.0.3 para Android, `AuthenticationHelper.authenticateCipher` devuelve el cifrador sin tocarlo si no se pidió `requireAuthentication`, y `BiometricManager`/`BiometricPrompt` solo se usan con esa opción o con `canUseBiometricAuthentication()`; la app solo llama a `getItem`, `setItem` y `deleteItemAsync` sin opciones. Por eso los dos van también en `android.blockedPermissions`, y la 0.5.4 (mismo `versionCode` 11, que no se había subido a ninguna parte) se recompiló. Si algún día se usa `requireAuthentication`, hay que quitarlos de esa lista.

### Google Play: comerciante, correo de soporte y países (7 y 8 dic 2026)

- **Declarado comerciante** en Play Console (7 dic 2026), no "no comerciante": el dueño va a publicar otra app de pago y quizá agregue anuncios a esta más adelante; ganar dinero de forma regular es una señal de comerciante, y declararlo desde el principio evita cambiarlo después. Costo aceptado: en una cuenta personal Google muestra en la ficha el nombre legal, la dirección, el teléfono y el correo (esos datos viven solo en Play Console, nunca en el repo). A cambio, se puede distribuir en el EEE y el Reino Unido.
- **Producción en todos los países** (8 dic 2026); la prueba cerrada, en los países de los testers. La versión en inglés está en curso.
- **Correo de soporte: `contacto@touchedblock.app`** (8 dic 2026), también para el IARC: ya existía, se reenvía al dueño y puede responder desde él. Reemplaza a `soporte@touchedblock.app`, decidido el 7 dic; su regla de enrutamiento en Cloudflare ("soporte -> Gmail") se creó el 7 dic y se borró el 8 dic 2026. La regla de `contacto@` sigue igual.

### Google Play: formularios, fichas y prueba cerrada (11 dic 2026)

- **Prueba cerrada en todos los países** (177 y el resto del mundo), no solo en los de los testers: igual solo pueden instalarla quienes están en las listas ("Mis Beta Testers" y "Yo"), y así no hay que adivinar dónde vive cada uno.
- **Captura 03 en vez de la 03b**: Play solo acepta capturas de teléfono 16:9 o 9:16 y la 03b es 2:1. Las dos fichas usan 01, 07, 02, 08, 03, 09, 04, 05; la 03b se conserva en el repo.
- **IARC, moderación de chat: No**: la app no tiene chat; la interacción es por nombres de usuario y perfiles, con bloquear y reportar (ambos Sí).
- **Recursos de IA sin etiquetar** ("No etiquetar recursos"): las capturas son de la app real y el gráfico de funciones se hizo con HTML exportado desde Chrome.

### Barra de pestañas solo con íconos para quien ya la conoce (11 dic 2026)

- **Qué**: cuando el jugador ya entró al menos 5 veces (`LABELS_HIDE_AFTER`) a cada una de las cuatro pestañas (Jugar, Rankings, Colección, Perfil), la barra quita los textos y deja solo los íconos, más grandes (34 px en vez de 26), en el mismo alto de barra.
- **Por qué**: pedido del usuario. Quien ya usó cada pestaña varias veces reconoce los íconos; los textos solo ocupan lugar, y los íconos más grandes se tocan y se ven mejor.
- **Los cuatro a la vez**: nunca unos con texto y otros sin; una barra mezclada se ve rota.
- **No en la misma sesión**: la decisión se lee una sola vez al abrir el juego (web: al cargar la página; app: al abrirla). Si la quinta visita llega durante la sesión, solo se marca `done` en `tb_nav1` para la próxima vez; la barra no cambia de golpe mientras se usa. Una vez escondidos, no vuelven.
- **Qué es una visita**: entrar a la pestaña desde otra, o la que se ve al abrir; volver a dibujarla, quedarse en ella o pasar por una pantalla fuera de las pestañas y regresar no cuenta. Se sigue con `usePathname` en el layout de las pestañas (`lib/navLabels.ts`, con tests).
- **Accesibilidad**: sin texto visible, cada pestaña lleva su nombre (es/en) como etiqueta accesible.
- **Mudanza**: `tb_nav1` se sumó a `CLAVES`/`REGLAS` como pide la regla de claves nuevas, aunque la web vieja ya no corre el juego y nunca la tendrá.
- **De 3 a 5 visitas** (mismo día): la primera versión pedía 3 por pestaña; el usuario lo subió a 5 porque 3 eran muy pocas. Como la de 3 alcanzó a estar unas horas en la web, puede haber quien tenga `done: true` con cuentas de 3: `done` ya no se cree a ciegas, se recalcula al leer (solo vale si las cuatro llegan a 5), así nadie se queda sin textos por el umbral viejo y sus cuentas siguen sumando hasta 5. Se prefirió a dejar esos `done` como estaban porque el costo es nulo y la regla queda una sola. El número vive en `LABELS_HIDE_AFTER`; el script de la mudanza (`public/index.html`) lo repite y un test (`mudanza.test.ts`) comprueba que coincidan.

### El juego también en inglés (8 dic 2026)

- **Qué**: el cliente (web y app) muestra todo en español o en inglés. El español sigue siendo el original y no se reescribió; el nombre "Touched Block" queda igual en los dos.
- **Cómo se elige**: la primera vez, según el idioma del dispositivo (`navigator.languages` en la web, `getLocales()` de expo-localization en la app): el primero de la lista que sea español o inglés; si hay idiomas pero ninguno de esos dos, inglés; sin ningún dato, español. El jugador lo cambia en el Perfil ("Idioma: Español / English", cada nombre en su propio idioma) y la interfaz cambia al instante, sin reiniciar. Solo se guarda lo que el jugador elige (`tb_lang1`, `es`|`en`): mientras no elija, se sigue al dispositivo, así un cambio de idioma del teléfono se respeta. La clave va en la mudanza de la web vieja (`CLAVES`/`REGLAS`, regla `idioma`: se trae solo si aquí no se eligió).
- **Por qué un módulo propio y no i18next**: son dos idiomas y unos cientos de textos; un diccionario tipado (`src/i18n`, `useT()`/`tr()`) no suma dependencias al paquete de la web, hace que `tsc` falle si falta una clave en inglés (`Dict<typeof es>`) y deja los textos con números como funciones normales de TypeScript (plurales, constantes del motor) sin un formato de interpolación aparte. i18next (+ react-i18next) pesa decenas de KB, tipa las claves con más ceremonia y sus ventajas (cargar idiomas por red, plurales de CLDR para muchos idiomas) no hacen falta aquí.
- **Textos del motor** (nombres de hitos, insignias, logros, misiones y retos del día): el motor no se tocó; el cliente los traduce por id/índice, y un test comprueba que el español del diccionario es idéntico al del motor.
- **Lo que queda en español**: el `<title>` y las etiquetas `og:`/`twitter:` de `public/index.html` (las leen los bots al previsualizar un enlace, sin JS), las páginas legales de la landing (mismas URLs; pendiente traducirlas) y los textos que arma el servidor (filtro de nombres, palabras reservadas).

### La landing también en inglés (14 dic 2026)

- **Qué**: touchedblock.app (inicio, privacidad, términos, eliminar cuenta, soporte y la 404) tiene versión en inglés en `/en/`, con un selector `ES | EN` en la cabecera. El español sigue siendo el original y sus URLs no cambian (las usan la pantalla de consentimiento de Google OAuth y Play Console). Cómo funciona y cómo agregar un texto: `despliegue.md`, "Idiomas de la landing".
- **Por qué**: la ficha de Google Play ya está en inglés y enlaza a la política de privacidad y a eliminar cuenta, y la prueba cerrada suma testers de otros países: un tester o un revisor que no habla español llegaba a páginas legales solo en español.
- **Páginas aparte en `/en/` y no un diccionario en JS sobre la misma URL**: el inglés queda en HTML rastreable, con `hreflang` y su propia URL (buscadores y vistas previas de enlaces, que no corren JS, ven el idioma correcto), las páginas legales (textos largos) no viven dentro de un script, y sin JS todo funciona. El costo es mantener dos copias de cada página; la landing ya era HTML a mano, así que es el mismo trabajo por idioma.
- **Detección y elección en el navegador, sin cookies ni Worker**: un script en línea en el `<head>` decide antes de dibujar (sin destello del otro idioma): primero la elección guardada (`localStorage` `tb_lang1`), si no, `navigator.languages` con la misma regla que el juego. Se descartó redirigir en el Worker por `Accept-Language`: para recordar la elección habría necesitado una cookie, y la política dice que no usamos cookies propias; además, mezclar detección en el servidor con una elección guardada solo en el navegador puede hacer bucles. A los bots no se les redirige por idioma (Googlebot renderiza en `en-US`: si no, dejaría de ver el español). `x-default` apunta al inglés, porque es lo que se muestra a quien no habla ni español ni inglés.
- **Política de privacidad**: se agregó (en los dos idiomas) que la landing guarda también el idioma elegido, e "idioma" en los ajustes que el juego guarda en el dispositivo. Es una precisión de lo que ya pasa, no un cambio de fondo; no se cambió la fecha de vigencia.
- **Sin opción "Automático", ni aquí ni en el juego** (decisión del usuario, 14 dic 2026): cuando alguien elige un idioma (con `ES | EN` en la landing o en "Idioma" del Perfil del juego), esa elección queda, y no hay una opción "Automático" para volver a seguir el idioma del teléfono o del navegador. En palabras del usuario: si lo cambió del que venía por defecto, es porque quería. Mientras no elija nada, se sigue al dispositivo.

### Recorrido guiado en la pantalla final (14 dic 2026)

- **Qué**: la primera pantalla final ya no abre la tarjeta "¿Qué es esta barra?" bajo el camino de etapas. En su lugar sale un recorrido con resaltado (*coach marks*): se oscurece todo menos un elemento, con una burbuja corta, "Siguiente" y "Saltar". Recorre la pista entera, la barra de hoy, la marca de tu mejor, los cuatro grupos de tramos (números, sumas y restas, multiplicaciones y divisiones, etapa final), "Jugar de nuevo", el ranking, compartir, el récord y "Tus partidas", desplazando la pantalla hasta cada uno. Al terminar o saltar, "vuela" al "?" del camino, que late, con "Para repetir el tutorial, presiona aquí". Detalle en `arquitectura.md` ("Recorrido de la pantalla final").
- **Por qué**: al usuario la primera pantalla final le pareció demasiado cargada: la tarjeta abierta sumaba un bloque de texto a todo lo demás (premio, camino, ranking, inicio de sesión, historial). Un paso a la vez se lee mejor y además explica el resto de la pantalla, no solo la barra.
- **Misma marca `tb_resexp1`, no una clave nueva**: significa lo mismo ("ya se mostró sola la explicación de la pantalla final") y la regla pedida es justamente que quien ya vio la tarjeta no vea el recorrido solo. Una clave nueva solo habría obligado a sumarla a la mudanza sin cambiar ningún comportamiento. Se guarda al empezar el recorrido (igual que la tarjeta, que contaba como vista al aparecer).
- **Se quitó la tarjeta** (`components/StageGuide.tsx`) y sus textos sin uso (título, cuerpo, "desde"): no se usaba en otro lugar y el recorrido repite sus textos de los tramos (`stageGuideRows`, sacados del motor) y la frase "Esta vez llegaste al…" (`stageGuideReached`). Tocar el camino o su "?" abre el recorrido.
- **Hecho a mano con React Native + Reanimated, sin librería**: ninguna de las librerías de *coach marks* sirve igual en la web y en Android con la `ScrollView` y la barra de pestañas flotante. El hueco es un `View` con un borde enorme (sin SVG) y va en un `Modal` para quedar sobre la barra de pestañas; Atrás/Escape llegan por `onRequestClose`.
- **Espera a las celebraciones**: en la primera partida suele salir "¡Desbloqueaste!" (un sonido); el recorrido empieza cuando la cola de celebraciones está vacía, y mientras dura las celebraciones nuevas esperan, para no apilar dos ventanas. Esperan con `held` de `CelebrationHost`, no con `blocked`: `blocked` cierra la ventana de lo que llega tarde por la partida (`disarmCelebrations`, pensado para cuando empieza otra partida), y el recorrido habría hecho que, p. ej., una paleta por los bloques extra de una misión que llega durante el recorrido se registrara sin celebrar (revisión del 14 dic 2026).
- **Revisión independiente (14 dic 2026)**: el paso de "Tus partidas" solo nombra la estrella si alguna fila visible la tiene (con récord 0 no hay estrella); ir a otra pestaña cierra el recorrido en vez de dejarlo para retomarlo desde el principio al volver; y el tope del desplazamiento se mide con el contenedor de la `ScrollView` (`getInnerViewRef`), porque en la web `onContentSizeChange` no avisa cuando solo cambia el relleno inferior (el espacio de la barra de pestañas) y "Tus partidas" quedaba en parte bajo la barra a 360×740.

### App de iPhone con EAS y pocos builds (14 dic 2026)

- **Qué**: se preparó el proyecto para compilar la app iOS en la nube con EAS Build (`apps/client/eas.json`, `.easignore`, ajustes de iOS en `app.json` y `apps/client/locales/`). Pasos en `publicar-app-store.md`.
- **Un build de desarrollo y Metro desde Windows, no builds de prueba en serie**: el usuario no tiene Mac y el plan Free de Expo trae 15 builds de iOS (expo.dev/pricing, 14 dic 2026), con una sola máquina macOS a la vez y cola lenta. Un build con `expo-dev-client` (instalado desde la app Android; solo actúa en builds de desarrollo) carga el JS desde el Metro del PC, así que los arreglos de JS se prueban sin compilar; solo un cambio nativo pide otro build.
- **Sin perfil `preview`**: TestFlight prueba el mismo binario de release que va a la tienda sin gastar un build más.
- **Número de build remoto** (`appVersionSource: remote`, `autoIncrement` en producción): EAS lleva el `CFBundleVersion` y no hay que acordarse de subirlo (un número repetido es rechazo seguro). No afecta a Android: el APK/AAB se compila en local con Gradle y sigue leyendo `android.versionCode` de `app.json`. Si algún día se compila Android en EAS, fijar antes el número remoto con `eas build:version:set` (mayor que el último de Play).
- **Variables en `eas.json` y no en el entorno de EAS**: `EXPO_PUBLIC_API_URL` y el Client ID web de Google son públicos (ya están en el workflow de la web y en los docs), así que se versionan y quedan a la vista. `apps/client/.env` apunta a `localhost` y no se sube (`.gitignore`/`.easignore`). Un test (`unlockGuard.test.ts`) impide que un perfil lleve `EXPO_PUBLIC_UNLOCK_ALL`, `TB_TEST_APK` o `EXPO_PUBLIC_AUTH_DEV_FAKE`.
- **pnpm 12 fijado en `eas.json`**: la imagen de EAS para SDK 58 trae pnpm 11, y el lockfile y `pnpm-workspace.yaml` (`allowBuilds`, `minimumReleaseAgeExclude`) son de pnpm 12. Node 24, igual que el CI.
- **`.easignore` en la raíz**: EAS sube el repositorio entero (desde la raíz de git) y, por defecto, también los archivos sin seguimiento que no estén ignorados (p. ej. `.agents/`). Con `.easignore` se sube solo lo necesario; como reemplaza a todos los `.gitignore`, repite sus reglas (incluidos `.env` y `apps/client/android/`).
- **`NSPhotoLibraryAddUsageDescription`**: la tarjeta para compartir se pasa como archivo a la hoja de iOS, que ofrece "Guardar imagen"; sin ese texto iOS cierra la app al tocarlo. La app no lee la fototeca.
- **Manifiesto de privacidad en `app.json`**: Apple no siempre lee los `PrivacyInfo` de los pods estáticos; se repiten en la app las razones que declaran las dependencias (React Native, expo-file-system, expo-constants, expo-localization, expo-system-ui).
- **Sin actualizar las dependencias** (`expo-doctor`, 14 dic 2026, pide expo 58.1.x, react-native 0.88.2, expo-router 58.1 y otras de parche): no se tocaron para no cambiar también el APK/AAB en medio de la prueba cerrada de Play. Si se actualizan, que sea **antes** del build de desarrollo de iOS (es un cambio nativo).
- **`eas init` (15 dic 2026): solo `owner` y `projectId` en `app.json`**: `eas init` también escribe en `app.json` valores que calculan los plugins (`extra.router.asyncRoutes`, `supportsRTL`, `ExpoLocalization_supportsRTL`…) y reformatea arreglos; se descartaron para que la configuración siga saliendo de los plugins y no cambie la web ni Android, y se dejaron solo `owner` y `extra.eas.projectId`.

### Dependencias de SDK 58 al día antes del primer build de iOS (15 dic 2026)

- **Qué**: se subieron los 15 paquetes que marcaba `expo install --check` (sin cambiar de SDK): expo 58.0.23 → 58.1.3, expo-router 58.0.30 → 58.1.0, expo-web-browser 58.0.8 → 58.1.0, react-native 0.88.1 → 0.88.2, react-native-screens 4.30.1 → 4.31.0, expo-dev-client 58.0.20 → 58.0.23 y parches de @expo/metro-runtime, expo-constants, expo-file-system, expo-font, expo-linking, expo-secure-store, expo-sharing, expo-sqlite y expo-status-bar. De paso llegan Metro 0.88.2 (vía `@expo/metro` 58.1.1), expo-modules-core 58.2.2 y `@expo/cli` 58.1.25.
- **Por qué ahora**: el build de desarrollo de iOS es caro (15 builds en el plan Free) y solo se rehace por cambios nativos. Actualizar después obligaría a gastar otro. El 14 dic 2026 se había dejado para no cambiar el APK/AAB en medio de la prueba cerrada; como la 0.5.7 ya está compilada y enviada, esto solo entra en la **próxima** versión de Android (anotarlo en `CAMBIOS-PRUEBA-CERRADA.md` cuando se compile).
- **Cómo**: `pnpm exec expo install --fix` funciona con pnpm. El primer intento sube expo y después falla al relanzarse con `npx` (`spawn npx ENOENT`); se vuelve a correr y aplica el resto.
- **Override de `@react-native/metro-config` en `pnpm-workspace.yaml`**: es un par opcional que pnpm instala solo (react-native-worklets lo pide con `*`). Con RN 0.88.2 quedaba en 0.88.1 (pnpm conserva lo que ya estaba en el lockfile) y `pnpm peers check` avisaba. `pnpm update` sin versión lo subía a 0.89.0, de otra versión de RN. El override lo deja igual que react-native: **al subir react-native, subir esa línea también**.
- **Dos Metro conviven** (0.88.2 para Expo, 0.87.3 para el plugin de CLI de React Native): así lo trae Expo 58.1. Metro 0.88 tiene cambios que rompen, pero Expo 58.1.1 los desactiva en `getDefaultConfig`. Nuestro `resolveRequest` pasa todo lo que no maneja al resolvedor por defecto, así que sigue funcionando.
- **Notas de versión revisadas**: no hay nada que rompa para este proyecto. RN 0.88.2 solo trae arreglos (bloqueos en iOS, texto en Android 15+). screens 4.31 exige RN ≥ 0.86. expo-router 58.1 deja obsoleto `removeRoutes`, que no se usa. Sigue abierto el problema de `openAuthSessionAsync` con redirecciones https en Android (expo/expo#54888), que viene desde la 58.0.8. No nos afecta: la app solo usa `openBrowserAsync` para las páginas legales (`lib/legal.native.ts`), y los logins son nativos.

---

### Ficha de la App Store (15 dic 2026)

- **Versión 0.5.8 en las dos tiendas**: App Store Connect creó la versión 1.0, pero el código ya cambió (Expo 58.1) y Android sigue en 0.5.x. Decisión del dueño: la próxima versión es la **0.5.8** en Android y en iOS, y en App Store Connect la 1.0 se cambia a 0.5.8 antes del build de producción. Un solo número visible evita confusiones al comparar comentarios de las dos tiendas.
- **Sin China continental**: publicar un juego allí exige licencia de juegos (ISBN), registro ICP y declaraciones propias que solo puede tramitar una empresa en China; el juego es gratis, sin chino y con Google Sign-In, que allí no funciona. Se excluye en la disponibilidad (Hong Kong, Macao y Taiwán quedan).
- **Juegos › Casual y Puzle** en vez de Arcade: la App Store no tiene subcategoría Arcade (Play sí); Casual es la equivalente y Puzle ayuda a quien busca cálculo mental.
- **Etiquetas de privacidad desde el código**, no desde la política: se revisaron el esquema de Prisma, la API y las dependencias del cliente (sin SDK de analítica, anuncios ni fallos). El país se declara como "Ubicación aproximada" (conservador, igual que en Play) y la plataforma de cada partida como "Interacción con el producto" con Analítica, porque la política dice que se usa para contar el juego por plataforma.
- **Cuestionario de edad**: contenido generado por usuarios "Sí" (nombres de usuario) no sube la edad; el navegador integrado para las páginas legales no es "acceso web sin restricciones" (eso daría 16+). Resultado esperado 4+.
- **Cuenta de revisión**: la misma cuenta de Google de revisión de Play, con la contraseña solo en App Store Connect; el revisor puede usar además Sign in with Apple con su propio Apple ID.
- **Capturas en dos tamaños**: la página de Apple de diciembre de 2026 marca como obligatorio el iPhone con Dynamic Island de pantalla mediana (1206 × 2622); se hicieron esas y las de 6,9" (1320 × 2868).

### Cuenta regresiva antes de cada partida (18 dic 2026)

- **Qué**: al empezar una partida se ve "¡Prepárate!" y 3, 2, 1 (un segundo cada uno) en el centro del campo, con el marcador ya puesto. Vale para todas: Jugar, al terminar el tutorial, "Jugar de nuevo", retos a un amigo y reto diario. La práctica dentro del tutorial no la tiene (no es una partida).
- **Por qué**: pedido del usuario: el juego partía de golpe, sin tiempo para prepararse.
- **Solo del cliente**: no cambian el motor, las reglas ni `RULES_VERSION`. La partida queda creada en el tick 0 y el motor, el reloj y el registro de toques empiezan al llegar a cero; los toques durante la cuenta no hacen nada.
- **No afecta la validación**: el servidor solo exige que la partida no dure **más** que el tiempo real desde `POST /runs` (+5 s) y que se envíe antes de 2 h. Empezar 3 s después deja más holgura, no menos.
- **Primero `POST /runs`, después la cuenta**: al revés, una red lenta dejaría un hueco entre el "1" y el primer bloque, y un reto sin conexión fallaría después de contar. El costo es que los 3 s se suman a la espera de la red.
- **Solo corre a la vista**: con la app en segundo plano, la pestaña oculta u otra pantalla encima se detiene, y al volver parte de nuevo desde 3 con la misma partida (no gasta otro intento del reto diario). Mientras tanto vuelven las pestañas, para poder regresar. Si la pantalla se desmonta, se cancela.
- **Sonido**: el de inicio sigue dentro del toque (iOS solo habilita el audio en un gesto); el 2 y el 1 usan el golpe del paquete elegido, con su vibración corta y los ajustes de siempre.

## Cómo se trabajó

- El usuario pidió **usar subagentes** para delegar y los MCP/skills disponibles, y avisarle si hace falta instalar alguna conexión.
- El cliente, la API y partes del onboarding los construyeron subagentes a partir del plan. Luego se verificaron con tests y con Playwright en viewport de celular.
- El plan original aprobado está resumido en este documento. No existe otra copia en el repo.
