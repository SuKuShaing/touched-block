# Arquitectura

Monorepo con **pnpm workspaces** (`pnpm-workspace.yaml`: `apps/*`, `packages/*`).

```
packages/engine/   @tb/engine   reglas del juego, TypeScript puro y determinista
apps/client/       @tb/client   web (Expo Router SDK 58, react-native-web); mañana Android/iOS
apps/api/          @tb/api      NestJS 12 + Prisma 7 + PostgreSQL
deploy/                         docker-compose de producción para Dokploy (API + Postgres)
legacy/                         juego original HTML/CSS/JS (reglas v6), solo referencia
docs/                           esta documentación
```

## 1. Motor (`packages/engine`)

| Archivo | Contenido |
|---|---|
| `src/constants.ts` | **Todas** las constantes de balance, curvas de progresión, combos, castigos por etapa (`missMultAt`), colores, `RULES_VERSION` |
| `src/game.ts` | Estado y reglas: `createGame`, `step`, `tap`, `blockAt`, `drainEvents`, `blockCount(value, red)` (si un bloque es trampa y cuántos toques pide; lo usan `spawn` y el tutorial) y `HEART_COLOR`. Modificadores opcionales `GameConfig.mods` (`startAt`, `only`, `lives`, `noRed`), `validateMods` y `difficultyTime(s)` (segundos jugados + `startAt`, el reloj de todas las curvas). Sin `mods` la partida es idéntica a la de antes |
| `src/replay.ts` | `replay(config, inputs)`, `validateInputs`, `MAX_REPLAY_TICKS` (6 h) |
| `src/rng.ts` | PRNG mulberry32 (`nextRandom`), `randomSeed` |
| `src/progress.ts` | Hitos de la partida (`MILESTONES`, `milestoneIndexAt`, calculados con las mismas curvas del motor) e insignias (`TIERS`, `tierForTicks`, `tierRefForTicks`): Papel, Cartón, Madera, Bronce, Plata, Oro y Diamante según la duración de la mejor partida (ninguna bajo 20 s) |
| `src/daily.ts` | Reto diario: fechas `AAAA-MM-DD` con aritmética entera, número del reto, modificadores de cada fecha (`dailyModsFor`: calendario semanal y, desde el 7 dic 2026, ciclo de 15), intentos y racha de días con perdón (`dailyStreak`) |
| `src/missions.ts` | Misiones del día (`missionsFor(fecha)`, 3 deterministas; pool de 13 y, desde el 7 dic 2026, de 28) y su avance (`missionProgress`) |
| `src/achievements.ts` | Logros de siete niveles (Papel a Diamante) |
| `test/game.test.ts` | Tests de reglas, generación, operaciones, castigos, combos, determinismo |
| `test/golden.test.ts` + `golden.json` | **Prueba dorada**: 40 partidas jugadas por un bot (20 semillas × 2 campos) que deben dar exactamente el mismo resultado y los mismos bloques. Se generó con el motor anterior a los modificadores y solo se regenera (`GOLDEN_WRITE=1`) con un cambio de reglas aprobado por el usuario |

- **Determinismo**:
  - Paso fijo `DT = 1/60` s (un *tick*). El campo (`fieldW`, `fieldH`) se fija al crear la partida.
  - Todo azar sale del PRNG con semilla, guardado en el estado.
  - Prohibido `Math.random`, `Date` y funciones de `Math` cuyo resultado varíe entre motores JS.
- **Eventos** que el cliente consume para sonidos y efectos:
  - `spawn`, `hit`, `kill{gain}`
  - `trap{penalty}`, `expire{penalty}`, `trapGone`
  - `miss`, `combo{streak, bonus}`, `comboBreak{streak, earned}`, `end`
- **Bloque**:
  - Campos: `id, kind ('num'|'add'|'sub'|'mul'|'div'), a, b, label, value, total, left, trap, red, life, max, x, y, w, h, color`.
  - `trap` marca cualquier trampa; `red` marca la trampa roja. Una resta ≤ 0 tiene `trap` pero no `red`.
- **Empaquetado**:
  - `package.json` declara `"main": "dist/index.js"` (la API usa el JS compilado: `pnpm --filter @tb/engine build`).
  - También declara `"react-native": "src/index.ts"`; el cliente importa el código fuente vía `metro.config.js`.

## 2. Cliente (`apps/client`)

**Rutas** (`src/app`, Expo Router):

| Ruta | Archivo |
|---|---|
| `/` | `(tabs)/index.tsx`: inicio y juego |
| `/rankings` | `(tabs)/rankings.tsx` |
| `/perfil` | `(tabs)/perfil.tsx` |
| `/como-jugar?nivel=basico|avanzado|completo` | `como-jugar.tsx`: onboarding (básico, avanzado o los dos seguidos) |
| `/u/[username]` | `u/[username].tsx`: perfil público |
| `/coleccion` | `(tabs)/coleccion.tsx`: pestaña con insignia, nivel, premios y logros (sin API, sin barra: se abre desde el Perfil), con la vista previa al final |

- Los retos se abren por **parámetro**, no por ruta: `/?reto=CÓDIGO` (reto a un amigo) y `/?diario=1` (reto diario). En GitHub Pages una ruta como `/reto/CODIGO` respondía 404 (aunque cargara la app) y rompía la vista previa del enlace en WhatsApp. En Cloudflare (modo SPA) una ruta ya respondería 200, pero el formato se mantiene para no romper los enlaces ya compartidos.

- Las pestañas (Jugar · Rankings · Colección · Perfil, barra flotante con íconos SVG animados en `components/TabIcons.tsx`) solo aparecen con cuentas activadas.
- Cuando el jugador ya entró al menos 5 veces (`LABELS_HIDE_AFTER`) a **cada** pestaña, la barra pierde los textos y deja solo los íconos, más grandes (`TAB_ICON_PX_BIG`, 34 px en vez de 26; mismo alto de barra). Los cuatro a la vez. Lógica en `lib/navLabels.ts` (`navTracker`): una visita es entrar a la pestaña desde otra (la que se ve al abrir cuenta; quedarse o pasar por `/como-jugar` y volver, no); la decisión se lee una vez al abrir el juego y no cambia en la sesión, así que el cambio se ve la próxima vez que se abre; una vez escondidos no vuelven. `done` se recalcula al leer (vale solo si las cuatro cuentas llegan al umbral), así un `done` del umbral viejo (3) no cuenta. Sin texto, cada pestaña lleva `tabBarAccessibilityLabel` con su nombre.
- `_layout.tsx` monta `GestureHandlerRootView`, `QueryClientProvider` (staleTime 30 s, sin refetch al enfocar) y los *toasts*.

**Carpetas de `src/`:**

| Carpeta | Qué hay |
|---|---|
| `game/` | `useGameRunner.ts` (bucle con `requestAnimationFrame` y acumulador de paso fijo; registra toques `[tick, x, y]`; crea la partida con `mods`; `onFrame` opcional; en desarrollo expone `window.__tb_debug`), `rankedRun.ts` (pide semilla en modo `normal`, `duel` o `daily`, envía y reclama partidas; en los retos no hay semilla local de respaldo y los fallos vuelven tipados; antes del finish deja la partida en la cola `tb_pend1`), `pendingRuns.ts` (cola persistente de partidas por enviar: guardar antes del finish, quitar con `2xx`, clasificar errores en definitivos, reintento o espera; topes y descarte a las 2 h) + `usePendingRunsFlush.ts` (montado en `_layout`: reenvía al abrir, al volver a la app, con `online` en la web, al cambiar la sesión y por temporizador; aviso "Se guardó una partida que había quedado pendiente"), `playArea.ts` (área de juego con una sola escala y desplazamiento para los retos; toques fuera se ignoran), `notices.ts` (avisos de la franja, uno a la vez por prioridad), `endPrize.ts` (insignia nueva y premios desbloqueados de la partida), `endGuard.ts` (ignora por 450 ms los botones que empiezan otra partida al terminar), `sounds.ts` (paquetes de sonido: `sounds.play(nombre)`), `synth/` (los 6 paquetes sintetizados, ver abajo), `celebrations.ts` + `celebrationQueue.ts` (qué se celebra y la cola), `types.ts` |
| `screens/` | `GameScreen` (inicio, partida y pantalla final de todos los modos), `RankingsScreen` (General / Reto de hoy), `ProfileScreen`, `PublicProfileScreen`, `CollectionScreen` |
| `components/` | `Block` (con la paleta elegida), `Fx` (partículas según el efecto elegido, texto flotante, destello), `FieldBackground` + `backgrounds/` (`setA` y `setB` estáticos, `animated`), `AchievementIcon`, `EffectIcon`, `PaletteSwatch`, `PrizeModal` (premio en grande y compartir), `PreviewPanel` (vista previa de la Colección), `Hud` (reloj, corazones, barra, racha, línea de avance), `Notice` (franja de avisos), `StageTrack` (camino de etapas), `PrizeCard`, `TierBadge`, `InstallCard`, `ChallengePanel`, `DailyCard`, `DailyRulesSheet`, `DailyResult`, `WeekStrip`, `MissionList`, `EndPanel`, `tour/` (recorrido guiado de la pantalla final: `ResultsTour` y el registro de elementos `tourTargets`; ver "Recorrido de la pantalla final" abajo), `LoginOptions`, `AccountPrompt`, `LegalLinks`, `Toast`, `ConfirmModal`, `Segmented`… |
| `cosmetics/` | `ids.ts` (ids de los premios), `catalog.ts` (los 55 premios y sus condiciones, funciones puras de las estadísticas), `palettes.ts` (paletas, su estilo de dibujo y la regla de no ventaja), `active.ts` (premios en uso, validados contra lo desbloqueado), `medal.ts` (insignias), `achievementIcon.ts` (iconos de logros como SVG), `tiers.ts` (colores de los materiales) |
| `onboarding/` | `Onboarding.tsx` (carrusel y textos), `demos.tsx` (una demo por slide: animación hasta que se toca y, desde el primer toque, práctica), `useSandbox.ts` (la práctica de una slide: bloques en ciclo por lugar, toques, `step()` por fotograma; vuelve a la animación al salir de la slide), `practice.tsx` (capa de toques que distingue toque de deslizar, textos grandes "+4 s"/"−N", barra de tiempo, bloque que se escapa), `timeline.ts`, `TapFinger.tsx` |
| `platform/` | Módulos por plataforma `*.web.ts` / `*.native.ts`. `synthAudio` (contexto de audio en vivo y `OfflineAudioContext` para renderizar los sonidos). Web: `auth` (Google Identity Services), `share` (Web Share API con tarjeta PNG en `<canvas>`), `fx` (WebAudio + `navigator.vibrate`), `storage` (`localStorage`), `fieldTaps` (`pointerdown` nativo del DOM, por latencia y multitáctil), `install` (`beforeinstallprompt`), `lifecycle` (`visibilitychange`), `locale`, `runPlatform` (`web_mobile`/`web_desktop` para `POST /runs`, con `lib/webPlatform.ts`). App (Android): `auth` (Google Sign-In nativo), `share` (tarjeta dibujada por `components/ShareCardHost.native.tsx`, capturada con `react-native-view-shot` y compartida con `expo-sharing`; texto al portapapeles), `fx` (`react-native-audio-api`, los mismos osciladores, + `expo-haptics`), `storage` (`expo-sqlite/kv-store`, síncrono), `fieldTaps` (`onTouchStart`), `lifecycle` (`AppState`), `locale` (`expo-localization`: idiomas y región, y tablas de países en español e inglés, porque Hermes no tiene `Intl.DisplayNames`), `runPlatform` (`app_android`/`app_ios` según `Platform.OS`). `lib/legal.native.ts` abre las páginas legales en el navegador integrado (Custom Tabs, con `expo-web-browser`; el del sistema solo si ese falla) |
| `api/` | `client.ts` (fetch con renovación de token), `session.ts`, `endpoints.ts`, `hooks.ts` (TanStack Query), `types.ts`, `daily.ts` + `dailyHooks.ts` (reto diario y misiones) |
| `lib/` | `history.ts` (récord e historial local), `historyKeys.ts`, `stats.ts`, `settings.ts`, `level.ts`, `stagePath.ts`, `stageGuide.ts` (textos de los tramos del camino de etapas, sacados de `MILESTONES`, y la marca `tb_resexp1`), `resultsTour.ts` (pasos, cuáles se saltan, cuándo sale solo, dónde va la burbuja y cuánto desplazar: funciones puras), `tutorialSandbox.ts` (campo de práctica del tutorial sobre el motor real: `createSandbox` con `spawnCd = Infinity`, `putBlock`, y `gainFor`/`escapePenaltyFor`/`trapPenaltyFor` para los textos), `publicAchievements.ts` (logros del perfil público: nivel con `achievementLevel` del motor a partir de los valores crudos), `leaderboardPages.ts` (páginas de los rankings: "Anterior"/"Siguiente", fila "…" + "#4.500 · Tú" fuera del tope, "Actualizado hasta ayer" si viene `asOf`), `challenge.ts`, `daily.ts`, `missions.ts`, `dailyShare.ts`, `onboarding.ts`, `periods.ts`, `countries.ts`, `legal.ts`, `shareText.ts`, `achievementValues.ts`, `fxShapes.ts` (fórmulas puras de los efectos), `previewStep.ts`… |
| `i18n/` | Textos visibles en español e inglés (ver "Idiomas" abajo) |
| `config.ts` | `features.accounts`: activo solo si existen `EXPO_PUBLIC_API_URL` **y** `EXPO_PUBLIC_GOOGLE_CLIENT_ID`. Sin ellas, la web queda solo para invitados. `config.unlockAll` (`EXPO_PUBLIC_UNLOCK_ALL=1`): todo desbloqueado, solo para el APK de prueba |

**Recorrido de la pantalla final** (desde el 14 dic 2026; `components/tour/`, `lib/resultsTour.ts`):

- Reemplaza la tarjeta "¿Qué es esta barra?". Oscurece toda la pantalla (también la barra de pestañas: va en un `Modal` a pantalla completa, `statusBarTranslucent` y `navigationBarTranslucent`) menos un hueco alrededor de un elemento, con una burbuja de texto, "Siguiente" ("Terminar" en el último) y "Saltar". El hueco es un `View` con un borde enorme del color de la capa oscura y radio = borde + 12, así queda redondeado sin SVG.
- Pasos, en orden (`TOUR_STEPS`): la pista entera, la barra de hoy (con "Esta vez llegaste al 7"), la marca de tu mejor, números, sumas y restas, multiplicaciones y divisiones, etapa final (estos cuatro con los textos de `stageGuideRows`, sacados del motor), "Jugar de nuevo", la tarjeta del ranking, los botones de compartir, el récord y "Tus partidas". Se salta el paso cuyo elemento no está o no se puede medir (invitado sin ranking, primera partida sin mejor ni récord, sin compartir, reto sin marca de mejor).
- Cada componente registra su elemento en un `TourContext` que pone `GameScreen` (`useTourTarget` con un `ref` y `collapsable={false}`, o `useTourMeasure` con una medida propia: los tramos se calculan sobre la pista medida). Las medidas son `measureInWindow` (web y Android). Antes de cada paso, `scrollDelta` decide cuánto desplazar la `ScrollView` de la pantalla final para que el elemento y la burbuja quepan sobre la barra de pestañas; el hueco viaja a la posición prevista mientras se desplaza y se ajusta al volver a medir. `placeBubble` pone la burbuja abajo o arriba según el espacio, siempre dentro de la pantalla.
- Al terminar o al saltar, la burbuja se encoge hacia el "?" del camino de etapas, el hueco vuela hasta él, el "?" late (anillo dorado, 4 veces) y sale "Para repetir el tutorial, presiona aquí" con "Entendido"; tocar en cualquier parte también lo cierra. Atrás (Android) y Escape (web) saltan; en ese aviso final, cierran. Con movimiento reducido no hay vuelo ni latido: el hueco cambia de lugar y la burbuja aparece con un fundido. El foco va a la burbuja en cada paso.
- Sale solo la primera vez que aparece una pantalla final con el camino de etapas, si `tb_resexp1` no está (se guarda al empezar), después del llenado del camino y cuando no hay celebraciones en cola (mientras dura, las celebraciones esperan). Después se abre tocando el camino o su "?". No toca la partida: solo mide y desplaza la pantalla final.

**Cuenta regresiva** (desde el 18 dic 2026; `game/countdown.ts`, `components/Countdown.tsx`):

- `startGame` (GameScreen) pide la partida y la deja lista con `runner.load()`, detenida en el tick 0; `Countdown` muestra 3, 2, 1 y, al llegar a cero, `beginGame` llama a `runner.begin()`, que recién ahí echa a andar el motor y acepta toques. Es el único camino para empezar una partida.
- `runCountdown` es pura (temporizadores encadenados y una función que cancela todo). Corre solo si `countdownRuns`: hay una partida por empezar, la pantalla tiene el foco y la app está visible. Si deja de cumplirse se cancela, y al volver empieza desde 3 con la misma partida.
- Mientras cuenta (`counting`), la pantalla se comporta como en plena partida: sin inicio encima, sin celebraciones, recorrido ni tutorial automático, y `startGame` ignora otra petición.
- Con movimiento reducido los números no cambian de escala. Se anuncia con una región activa (web y Android) o `announceForAccessibility` (iOS).

**Idiomas** (`src/i18n`, desde el 8 dic 2026):

- `strings/<área>.ts` (common, game, daily, onboarding, cosmetics, account, share): cada uno exporta `es` (el texto original) y `en: Dict<typeof es>`. `Dict` exige las mismas claves y, donde el español tiene una función (números, plurales, constantes del motor), una función con los mismos parámetros: si falta una traducción, `tsc` falla. `i18n.test.ts` además compara las claves de los dos diccionarios en ejecución.
- `index.ts`: `useT()` en componentes (se vuelven a dibujar al cambiar el idioma) y `tr()` fuera de React, siempre al momento de usar el texto (nunca en una constante del módulo). `fmtInt` (miles: `4.500` / `4,500`), `intlLocale()` para `Intl`/`toLocale*`.
- `lang.ts` + `detect.ts`: el idioma es el que el jugador eligió en el Perfil (`tb_lang1`) o, si no eligió, el del dispositivo (`deviceLocale.languages()`: `navigator.languages` en la web, `getLocales()` de expo-localization en la app): el primero que sea `es-*` o `en-*`; otro idioma, inglés; sin datos, español. Solo se guarda la elección explícita. En la web pone `<html lang>`.
- Textos del motor (nombres de hitos, insignias, logros, misiones, retos del día): el cliente los traduce por id (`cosmetics/tiers.ts`, `lib/stagePath.ts`, `lib/missions.ts`, `lib/daily.ts`); tests comprueban que el español sale idéntico al del motor.
- Errores de la API: `errorMessage(e)` (`api/client.ts`) muestra el mensaje del servidor en español y lo traduce por `code` en inglés.
- Quedan en español: `<title>`/`og:` de `public/index.html` (los leen los bots sin JS), los textos que arma el servidor sin código conocido.
- La landing (`apps/landing`) tiene su propia versión en inglés en `/en/` (páginas estáticas aparte; ver `despliegue.md`, "Idiomas de la landing").
- **Agregar un texto**: ponerlo en el `es` del área que corresponda (texto o función), su traducción en `en` (tsc avisa si falta) y usarlo con `t.<área>.<clave>` / `tr().<área>.<clave>`. Los tests corren en español (`i18n/testSetup.ts`); para probar en inglés, `resetLangForTests('en')`.

**Tests del cliente**: `vitest` solo para módulos puros (`lib/`, `cosmetics/`, `game/`, `components/**/*.test.ts`): `pnpm --filter @tb/client test`.

**Premios (cosméticos)**:

- Nada se guarda como ganado: `catalog.ts` lo recalcula desde las estadísticas (insignia, nivel, escalón de logro, partidas o invitados).
- **Paletas**: el motor asigna su color y el cliente lo traduce por posición; `blockPaint()` da el estilo (liso, atenuado, vidrio, contorno, degradé, esmerilado o relieve) con propiedades que sirven en web y en la app (sin desenfoque; los translúcidos van sobre un respaldo opaco; relieve con degradado en Android anterior a la API 29).
- **Fondos**: `FieldBackground` dibuja `grilla`, `estrellas` y `aurora` y delega el resto en `backgrounds/`, por id; un id desconocido no dibuja nada. Cada animado anima una sola propiedad por capa y se detiene en miniatura, con la partida terminada, con "reducir movimiento" y en segundo plano.
- **Efectos**: `lib/fxShapes.ts` sortea las piezas y calcula cada fotograma (worklets); `Fx.tsx` solo las dibuja y da a cada efecto su duración.
- **Sonidos**: híbrido. Cada sonido del paquete elegido se renderiza una vez a un `AudioBuffer` y se reutiliza (24 búferes, un paquete en memoria, 12 voces, limitador en el bus en vivo); si el búfer no está o el render falla, se sintetiza en vivo con la misma voz. En la app hay que soltar a mano cada contexto de render (`synthAudio.release`; ver el comentario).
- **Celebraciones**: al terminar la partida (`runCelebrations`) y, con sesión, desde la cuenta (`accountCelebrations`: invitados, días seguidos y porcentaje del reto). `tb_cele2` recuerda lo ya celebrado. Como el porcentaje lo guarda el servidor al leer `GET /daily`, `useMeRefresh` vuelve a pedir `/me` después de esa respuesta (una vez por fecha y día cerrado).

**Almacenamiento local**: todo envuelto en `try/catch`.

| Clave | Contenido |
|---|---|
| `tb_best6` / `tb_hist6` | Récord e historial (últimas 30) de las reglas v6, solo de partidas normales. Cada entrada `{k, m, d}` suma `t` (ticks) y `s` (mejor racha) opcionales |
| `tb_stats2` | Estadísticas del dispositivo `{bestTicks, bestStreak, totalKilled, runs, bonusXp}`, independientes de la versión de reglas (si falta, se arma desde `tb_hist6`/`tb_best6`). Definen la insignia y los premios como invitado |
| `tb_set1` | Ajustes del dispositivo: sonido, vibración, paleta, sonidos, efecto, fondo, si se descartó la tarjeta de instalar y `seenScore` (punto de novedad de la Colección; −1 = sin medir) |
| `tb_daily2` | Reto diario en este dispositivo: intentos por fecha (1 como invitado), mejores resultados, partidas por reclamar, racha local, si participó (`bestPct`), si vio las reglas y el aviso de ayer |
| `tb_miss2` | Misiones ya premiadas en este dispositivo, por fecha (invitado) |
| `tb_cele2` / `tb_cele2p` | Celebraciones ya anunciadas / las que faltan por ver |
| `tb_reto1` | Reto a un amigo pendiente mientras se ve el tutorial de la primera visita (vence a las 2 h) |
| `tb_onb1` / `tb_onb_adv1` | Ya vio el tutorial básico / el avanzado (`tb_onb1` era el del tutorial único de antes; cuenta como básico) |
| `tb_unlock1` | El reto y las misiones ya se desbloquearon en este dispositivo |
| `tb_visits1` / `tb_last1` | Visitas del dispositivo y última actividad (ms). Deciden cuándo se abre cada tutorial |
| `tb_rt1` | El *refresh token* (el de acceso solo vive en memoria) |
| `tb_me2` | Copia en caché del perfil propio |
| `tb_mig1` | Ya se hizo la mudanza desde la web vieja |
| `tb_resexp1` | Ya se mostró sola la explicación de la pantalla final: hasta el 14 dic 2026 la tarjeta "¿Qué es esta barra?", desde entonces el recorrido guiado (cuenta como vista al empezar). Quien ya vio la tarjeta no ve el recorrido solo |
| `tb_lang1` | Idioma elegido en el Perfil (`es` o `en`); sin la clave se sigue al dispositivo. Desde el 8 dic 2026; va en la mudanza (solo si aquí no se eligió) |
| `tb_nav1` | Visitas a cada pestaña `{play, rankings, coleccion, perfil, done}` (tope 5 = `LABELS_HIDE_AFTER` cada una; `done` = la barra va sin textos desde la próxima apertura, y al leer se recalcula con las cuentas). Desde el 11 dic 2026; va en la mudanza (el mayor por pestaña con el mismo tope, `done` solo si las cuatro llegan) |
| `tb_pend1` | Cola de partidas por enviar al servidor (`{"v":1,"w":"<marca>","runs":[…]}`, con sus toques; `w` cambia en cada escritura; máx. 3 partidas, se descartan a las 2 h). Desde el 6 dic 2026. **No se lleva en la mudanza** de la web vieja (`despliegue.md`) |

Con el reset de la v6 las claves de progreso cambiaron (`tb_best5`, `tb_hist5`, `tb_stats1`, `tb_daily1`, `tb_miss1`, `tb_cele1`, `tb_cele1p`, `tb_me1` y las anteriores): **no se borran ni se leen**, y nunca se copia una vieja a una nueva.

**Archivos estáticos** (`public/`):
- `index.html` con las etiquetas `og:`/`twitter:`, el enlace al manifest, las etiquetas `apple-mobile-web-app-*`, un script corto que guarda `beforeinstallprompt` apenas llega y otro que importa los datos locales que manda la web vieja de GitHub Pages (`#tbmigrar=…`, ver `despliegue.md`).
- `manifest.webmanifest` (web instalable, `start_url` y `scope` en `/`, sin service worker: un caché mal manejado dejaría a la gente con una web vieja).
- Íconos de la web (`icon-512.png`, `icon-maskable-512.png`, …), `og-image.png`. El ícono de la app (Android e iOS) es otro y está en `assets/icono/` (fondo azul completo; ver `historia-y-decisiones.md`).
- `politica-de-privacidad/index.html` y `condiciones-del-servicio/index.html`: solo redirigen a las páginas legales, que ahora viven en la landing (`https://touchedblock.app/privacidad/` y `/terminos/`).
- `_headers`: caché de Cloudflare (los archivos con hash, un año e `immutable`).

## 3. API (`apps/api`)

| Módulo | Qué hace |
|---|---|
| `auth` | `POST /auth/google` y `/auth/apple` (verificadores en `verifiers.ts`), `/auth/apple/notifications` (avisos de Apple), `/auth/refresh`, `/auth/logout`. `apple-tokens.ts`: canje del `authorizationCode` de Apple, refresh token de Apple cifrado y su revocación al eliminar la cuenta. JWT de acceso de 15 min y *refresh token* rotativo (hash sha256 en la base). Con `AUTH_DEV_FAKE=1` acepta `dev:<sub>:<nombre>`, solo fuera de producción |
| `users` | `/me` (ver, editar nombre y país, eliminar), disponibilidad del nombre de usuario, búsqueda, perfil público (`public-achievements.ts`: los 4 valores de logros que se exponen) |
| `social` | "¿Quién te invitó?" (`POST /me/inviter`), seguir y dejar de seguir |
| `runs` | Crear partida (semilla) en modo `normal`, `duel` o `daily`, terminarla (`run-verification.ts` repite la partida con el motor, con la semilla, vidas, campo y `mods` guardados; desde la `v0.9.0` el finish y el claim guardan todo en una sola transacción y son idempotentes gracias a `Run.result`), reclamar partida de invitado, historial propio (solo modo normal). `common-field.service.ts`: campo común de los retos (percentil 5 de los campos reales de los últimos 30 días, con límites; en memoria 1 h). `runs-cleanup.service.ts` (cada hora, `CLEANUP_INTERVAL_MS`, en lotes) borra las partidas de invitado sin reclamar a las 24 h y los intentos diarios abandonados de las cuentas a las 72 h; desde la `v0.9.0` también quita los toques de las partidas válidas de más de 20 días, borra las rechazadas de más de 20 días y las filas `week`/`month`/`year` (todas) y `day` (de más de 366 días) de `BestScore` |
| `stats` | `UserStats` por cuenta (mejor duración y racha solo de partidas normales; bloques y partidas de todos los modos), con una sola sentencia atómica. `backfill-streaks.ts` + `scripts/backfill-streaks.mjs` rellenan la mejor racha repitiendo partidas guardadas (obsoleto: ya corrió el 12 nov 2026 y solo alcanza a partidas con toques, de los últimos 20 días) |
| `challenges` | Reto a un amigo: código de 8 caracteres, misma semilla y campo para todos, `GET /challenges/:code`. Cuenta el primer intento válido de cada cuenta |
| `daily` | Reto diario: semilla `HMAC-SHA256(DAILY_SECRET, fecha)`, campo del día fijado con la primera partida, 3 intentos con cuenta, ranking del día, porcentaje, racha, `GET /daily` y `GET /daily/leaderboard` |
| `missions` | `GET /missions`: avance de las misiones del día calculado al leer; premio único en bloques extra (`MissionReward` + `UserStats.bonusXp`) |
| `leaderboards` | `periods.ts`: ventanas móviles (`week`/`month`/`year` = últimos 7/30/365 días, `windowStart`, `windowKey`) y filas guardadas. `best-scores.service.ts` actualiza las filas `day` (día UTC) y `all` de `BestScore` de una partida válida de modo normal (desde la `v0.9.0`, con `INSERT … ON CONFLICT DO NOTHING` + `UPDATE` condicional, sin errores de clave; hasta la `v0.8.0` también semana/mes/año de calendario) y calcula el mejor de una ventana (`windowBest`, `improvedWindows`); `leaderboards.service.ts` arma el top y tu posición, con la insignia de cada fila: el histórico lee las filas `all`; una ventana, en una sola consulta SQL, las filas `day` de los días completos más las partidas (`Run`) del día en que empieza la ventana, desde la hora exacta del corte. Desde la `v0.9.0`: `leaderboard-cache.service.ts` guarda en memoria la lista completa ordenada del mundo de 7 días (sirve mientras `|ahora − sello| < 60 s`, una carga en curso por clave; el país se filtra de ella; se invalida si un récord nuevo entra al top 100) y la **foto diaria** de 30/365 días hasta ayer (se arma con la primera petición después de las 00:00 UTC y guarda su ventana, de donde salen `from`/`asOf`; una petición del día anterior que llega justo después recibe la nueva); `forgetUser` saca una cuenta borrada de las listas y de las cargas en curso sin descartarlas (`single-flight-cache.ts`); `sorted-board.ts` ordena, ubica al jugador (búsqueda binaria) y pagina (25 por página, topes 100/1.000). Amigos e histórico, en vivo. Vive en un solo proceso: con varias réplicas haría falta un canal compartido |
| `health` | `GET /health`: estado, base de datos, `rulesVersion`, versión y `features` (`moderation`, `leaderboardPages`) |
| `maintenance` | `reset-progress.ts` + `scripts/reset-progress.mjs`: reinicio de registros **manual** (reglas v6), una sola vez (tabla `DataReset`); `despliegue.md`, sección 8 |

- **Esquema** en `prisma/schema.prisma`: `User`, `AuthIdentity`, `RefreshToken`, `Run` (con `mode`, `challengeCode`, `dailyDate`, `config`, `bestStreak`, `endReason`, `platform`: desde dónde se jugó, solo estadística, ver `docs/api.md`; índice `[status, mode, finishedAt]` para las ventanas; `inputs` se vacía a los 20 días, con el índice parcial `Run_finishedAt_inputs_idx` para encontrarlas; `result` JSONB opcional con el núcleo de la respuesta del finish o claim, desde la `v0.9.0`), `BestScore` (`periodType` `day` | `week` | `month` | `year` | `all`; `periodKey` `varchar(10)`: `"2026-12-01"`, `"2026-W49"`, `"2026-12"`, `"2026"` o `"all"`; desde el 1 dic 2026 solo se leen `day` y `all`; desde la `v0.9.0` las de calendario ya no se escriben y la limpieza las borra, pero el enum conserva sus valores para no hacer una migración destructiva), `Follow`, `UserStats`, `Challenge`, `ChallengeEntry`, `DailyChallenge`, `DailyEntry`, `MissionReward`, `DataReset`. Las migraciones están en `prisma/migrations/` y **solo agregan** (regla 9 del plan de jugabilidad): ninguna borra ni reescribe datos de jugadores (el borrado del reset va en un script aparte, para que no se ejecute solo al desplegar). Las tablas nuevas con datos de un usuario se borran con su cuenta (`onDelete: Cascade`).
- **Contrato exacto** en [`api.md`](api.md).
- **Configuración** en `src/config/app-config.ts`, leída de variables de entorno: `DATABASE_URL`, `JWT_SECRET`, `GOOGLE_CLIENT_IDS`, `APPLE_AUDIENCES`, `APPLE_CLIENT_ID`/`APPLE_TEAM_ID`/`APPLE_KEY_ID`/`APPLE_PRIVATE_KEY` (revocación de Apple, opcionales), `APPLE_TOKEN_KEY` (clave para cifrar el refresh token de Apple; opcional, si no está se deriva de `JWT_SECRET`), `CORS_ORIGINS`, `PORT`, `TRUST_PROXY`, `THROTTLE_LIMIT`, `THROTTLE_DISABLED` (solo tests e2e), `CLEANUP_INTERVAL_MS`, `AUTH_DEV_FAKE`, `NODE_ENV`, `DAILY_SECRET` (obligatoria en producción, mínimo 32 caracteres), `ADMIN_TOKEN` (endpoints `/admin/*`; opcional, mínimo 32 caracteres en producción), `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` (avisos de reportes por Telegram, opcionales), `DB_POOL_MAX`, `DB_CONNECTION_TIMEOUT_MS`, `DB_STATEMENT_TIMEOUT_MS` y `DB_IDLE_IN_TRANSACTION_TIMEOUT_MS` (pool de `pg` en `prisma/prisma.service.ts`; un tiempo agotado responde `503 db_unavailable`). `APP_VERSION` (la pone la imagen Docker) la lee `health/health.controller.ts` para `/health`.
- Límite de peticiones por IP con `@nestjs/throttler`.
- **Docker**: el `Dockerfile` es *multi-stage* sobre `node:24-alpine`, con el contexto de build en la raíz del monorepo para incluir el motor. Al arrancar ejecuta `prisma migrate deploy` y luego `node dist/main.js`. Tiene `HEALTHCHECK` contra `/health`.

## 4. Flujo de una partida con ranking

1. El cliente llama a `POST /runs` (con o sin sesión; con `mode` `duel` o `daily` para los retos) y recibe `{runId, seed, maxLives, rulesVersion, fieldW, fieldH, mode, mods, claimToken?}`. En los retos el servidor decide el campo, las vidas y los modificadores.
2. Juega localmente con `createGame({seed, maxLives, fieldW, fieldH, mods})` y guarda los toques. En los retos el campo del servidor se dibuja escalado y centrado en la pantalla; los toques fuera de él se ignoran.
   En los retos el cliente envía además `rulesVersion`; la API rechaza (`409 client_outdated`) a los clientes con otra versión antes de crear nada.
3. Al terminar, guarda la partida en la cola local `tb_pend1` y llama a `POST /runs/:id/finish {inputs, fieldW, fieldH, killed, missed}`. El servidor ejecuta `replay()` y compara el resultado; desde la `v0.9.0` guarda todo en una transacción y un reintento recibe el mismo resultado. Con un `2xx` la partida sale de la cola; si no hubo respuesta, se reenvía después (`api.md`, "Idempotencia").
   - Si es válida y la partida tiene usuario, se actualizan sus `UserStats` y, solo en modo normal, sus `BestScore` (las partidas de reto no entran al ranking general ni al récord, decisión D6).
   - En un reto a un amigo se guarda una `ChallengeEntry`; en el reto diario, la `DailyEntry` del día si mejora.
4. Si era invitado e inicia sesión, `POST /runs/:id/claim {claimToken}` asigna la partida a su cuenta.
5. El cliente invalida las consultas `lb`, `myRuns`, `me` y `profile`.

## 5. Despliegue (resumen)

| Qué | Cuándo | Cómo |
|---|---|---|
| Web | Cada push a `main` que toque el cliente o el motor | `.github/workflows/deploy-web.yml` a Cloudflare Workers (`https://web.touchedblock.app`) |
| Landing | Cada push a `main` que toque `apps/landing/**` | `.github/workflows/deploy-landing.yml` a Cloudflare Workers (`https://touchedblock.app`) |
| Redirección de la web vieja | Cuando cambia `deploy/gh-pages-redirect/**` | `.github/workflows/deploy-pages.yml` a GitHub Pages |
| API | Cada tag `vX.Y.Z` | `.github/workflows/deploy-api.yml`: imagen en GHCR y despliegue del Compose en Dokploy |

Detalle en [`despliegue.md`](despliegue.md).
