# Prompt para el LLM que ejecuta

Eres Claude Code en el repo de Touched Block. Tu tarea es implementar las mejoras A–J de este documento, en el orden de la [§4](#4-orden-de-ejecución-recomendado). El documento es el encargo. Las decisiones de la [§2](#2-decisiones-del-usuario) ya las tomó el usuario: no las reabras. Si el código contradice el documento, o algo no está cubierto, detente en ese punto y pregunta al usuario. No improvises.

**Antes de empezar**
- Lee `CLAUDE.md` y sigue su forma de trabajo:
  - orquesta y delega en subagentes;
  - cada uno planea antes de ejecutar;
  - lo independiente va en paralelo y lo dependiente en secuencia;
  - al final de cada fase, un subagente distinto verifica el trabajo;
  - tú le resumes al usuario.
- Lee también `docs/historia-y-decisiones.md`, `docs/api.md`, `docs/despliegue.md` y `docs/pendientes.md`.
- Confirma cada `archivo:línea` citado antes de editar, porque el código pudo cambiar.

**Reglas que no se rompen** (detalle en `CLAUDE.md`)
- Las migraciones no son destructivas. No quites valores del enum `PeriodType`, y las columnas nuevas van opcionales o con valor por defecto. Revisa cada `migration.sql`.
- Todo borrado de datos va en lotes dentro de la limpieza horaria de la API, nunca en una migración, y se limita a lo que dicen B y C.
- Nunca borres partidas `valid`: `BestScore.runId` tiene `onDelete: Cascade` y se llevaría los récords.
- No reinicies registros ni toques `RULES_VERSION` ni las claves `tb_best6`/`tb_hist6`.
- El motor sigue siendo determinista.
- Envuelve el almacenamiento local en `try/catch`.
- Para la clave `tb_*` nueva de la cola, sigue lo que dice D sobre la mudanza.
- Los textos visibles van en español.
- La web y el APK deben verse y jugarse igual.
- Nada de `alert`/`confirm`/`prompt`.

**Pruebas**
- **Antes de cambiar código**, toma la medición "antes" de la [§6](#6-verificación-global), punto 3. Si los scripts del scratchpad ya no existen, rehazlos con un Postgres desechable. Repite la medición al final.
- En cada sección, escribe los tests que pide (`pnpm --filter @tb/api test` y `test:e2e`).
- Después de los tests de la API, prueba el cliente en Playwright con viewport de celular, luego en el emulador `Pixel_Mi_Device` y al final con el APK de release.

**Producción y datos (importante)**
- La primera API que llegue a producción con B y C borra datos de forma **irreversible**:
  - toques de más de 20 días;
  - partidas rechazadas de más de 20 días;
  - filas `week`/`month`/`year`;
  - filas `day` de más de 366 días.
- Antes de crear el tag `v0.9.0`:
  1. Pide confirmación expresa al usuario.
  2. Pide (o haz, si tienes acceso) un respaldo manual con "Run now" en la tarea `touched-block-respaldo` de Dokploy, y confirma que quedó marcado `OK`.
- Un push a `main` que toque el cliente o el motor despliega la web: respeta el orden de la §4 (primero la API, después la web y el APK).
- Haz commits frecuentes y semánticos, en español, con la línea `Co-Authored-By` que indique tu entorno.
- H (respaldos a 7 días) se cambia en Dokploy, no en el repo, y solo si el usuario lo autoriza en esa sesión. Si no tienes acceso o autorización, deja al usuario los pasos exactos.

**Al terminar**
- Completa la [§6](#6-verificación-global), incluida la revisión de logs y disco en Dokploy después del tag.
- Actualiza los docs según I, incluido `docs/pendientes.md`, y mueve este documento a `docs/` o marca cada sección como hecha, con fecha.
- Entrega al usuario un resumen con:
  - lo que hiciste;
  - lo que verificaste y su evidencia: tests y mediciones antes y después;
  - lo que quedó pendiente;
  - lo que debe hacer el usuario: H si no la hiciste, probar el APK, etc.

---

# Mejoras de escalabilidad (acordadas el 2–6 dic 2026)

Este documento es para el LLM que haga las correcciones. Explica cada mejora, por qué existe y cómo ejecutarla. **No escribas código antes de leer `CLAUDE.md` y `docs/historia-y-decisiones.md`.** Las líneas citadas (`archivo:línea`) se verificaron contra el código el 6 dic 2026 (commit `4bda2a9`); confírmalas antes de editar.

---

## 1. Contexto

**Sistema**
- **Juego:** "Touched Block", un juego táctil. El motor es determinista y está en `packages/engine`.
- **Cliente:** Expo, para web y APK Android (`apps/client`). La web se sirve desde Cloudflare Workers.
- **API:** NestJS 12, Prisma 7 y PostgreSQL 17 (`apps/api`). Corre en **un solo VPS** con Dokploy: 4 CPU, 7,7 GiB de RAM y 105 GB de disco, compartido con otros proyectos. Hay una réplica de la API y una de Postgres (`deploy/docker-compose.yml`).
- **Validación:** la API vuelve a jugar cada partida con `replay()` para validar el puntaje.

**El análisis (2–5 dic 2026)**
- Lo hicieron dos subagentes. Un tercero verificó sus conclusiones.
- **Medido en el notebook del usuario** (i7-11370H, Docker con 8 hilos y 8 GB, Postgres 17 desechable con la configuración por defecto, datos sintéticos con 10 % de activos al día):
  - tiempos de SQL de los rankings;
  - finish/s por HTTP;
  - costo de `verifyRun`;
  - tamaño por partida.
- **Medido en producción (Dokploy):** recursos del VPS, respaldos y la configuración de Traefik.
- Los tiempos sirven para comparar, no son los del VPS.
- Todo lo marcado como **(estimado)** se calculó con supuestos y no se midió.

**Meta acordada con el usuario:** llegar bien a **10.000 usuarios** registrados y ver cómo se comporta el servidor. Lo que hace falta para 100.000 a 1.000.000 queda fuera; ver §5.

**Reglas que hay que respetar** (detalle en `CLAUDE.md` y `docs/`):
- Las migraciones **no pueden ser destructivas**, porque se aplican solas al arrancar la API con el tag. Revisa siempre el `migration.sql`.
- **No reiniciar registros:** no subir `RULES_VERSION` ni cambiar `tb_best6`/`tb_hist6`.
- Borrar *filas* con una tarea de limpieza está permitido para lo que se detalla aquí; el usuario lo aprobó. No borres nada más.
- **Forma de trabajo:** Claude orquesta y delega en subagentes. Cada subagente planea y después ejecuta. Lo independiente va en paralelo, y verifica un subagente distinto.
- **Flujo de pruebas:** Playwright con viewport de celular → emulador `Pixel_Mi_Device` → APK de release.
- La web y la app deben comportarse igual.
- Audio, vibración y almacenamiento siempre van en `try/catch`.
- No usar `alert`/`confirm`/`prompt`.
- Todo texto visible va en español.
- **Despliegue:**
  - Un push a `main` que toque `apps/client` o `packages/engine` **despliega la web**.
  - Un tag `v*.*.*` despliega la API.

---

## 2. Decisiones del usuario

| Tema | Decisión |
|---|---|
| Toques (`Run.inputs`) de partidas **rechazadas** | No se guardan. La fila (puntaje, motivo, fecha) se guarda sin toques y **se borra a los 20 días**. |
| Toques de partidas **válidas** | Se guardan **como máximo 20 días**; después `inputs = NULL`. La fila de la partida se conserva, porque la usan el historial y el récord. |
| Filas `week`/`month`/`year` de `BestScore` | **Dejar de escribirlas y borrar las existentes.** Se acepta que ya no se podrá volver a una API anterior a la v0.8.0. |
| Finish fallido | Finish y claim **atómicos e idempotentes**, más una **cola persistente en el cliente** que reenvía las partidas pendientes aunque se cierre el juego. |
| Respaldos locales | **7 días** de retención (hoy 14), en la tarea `touched-block-respaldo` de Dokploy. Esa tarea **no está en el repo**. |
| Ranking de 7 días | Caché en el servidor de **60 s**. "Mi posición" (`me`) se calcula **en vivo**, y la caché se invalida cuando un récord entra al top visible (E, paso 6). |
| Rankings de 30 y 365 días | **Foto calculada hasta ayer**, con corte a las **00:00 UTC**, una vez cada 24 h y en caché ese tiempo. "Mi posición" sale **de esa misma foto**, y el cliente muestra "Actualizado hasta ayer". |
| Ranking de amigos | **En vivo** en todos los períodos (también 30 y 365 días; no sale de la foto). Ya es barato (0,4 ms). |
| Ranking histórico (`all`) | **Sigue al instante**; ya es barato. |
| Topes y paginación de rankings | Se muestran como máximo **100** jugadores en 7, 30 y 365 días y **1.000** en el histórico, en mundo y país; amigos sin tope. **25 por página.** Se abre en la página del jugador; si está fuera del tope, en la última página con "…" y "#4.500 · Tú". **No se borra ningún dato** por el tope (J). |
| Tope de toques y del cuerpo | `MAX_INPUTS` sube a **110.000** y el cuerpo de `POST /runs/:id/finish` a **2,5 MB**, **solo en esa ruta**; el resto de la API sigue con 1 MB (A, paso 3). |
| Filas `day` de `BestScore` | Se borran las de más de **366 días**, en la limpieza, en lotes (C, paso 5). |
| Pool de conexiones | `statement_timeout` y tiempo máximo de espera de conexión. |
| Monitoreo y copia de respaldos a R2 | **Fuera de alcance:** el usuario lo hará más adelante (Dokploy, Uptime Kuma, y R2 desde ~1.000 usuarios). |
| Réplicas, base aparte, rankings precalculados en tabla | Fuera de alcance por ahora (§5). |

---

## 3. Mejoras, por prioridad

### A. No guardar los toques de las partidas rechazadas, y validar mejor el DTO — **urgente**

**Estado: hecho (6 dic 2026) y desplegado el 7 dic 2026 UTC (API `v0.9.0` y web)** (`d614196`).

**Problema**
- `finish` (`apps/api/src/runs/runs.service.ts:205-260`) hace un único `updateMany` (`:218-232`) que guarda `inputs: dto.inputs` (`:229`) **también cuando `verifyRun` rechaza la partida** (`status: 'rejected'`, `rejectReason`).
- La limpieza horaria (`runs.service.ts:393-410`, programada por `runs-cleanup.service.ts` cada `CLEANUP_INTERVAL_MS`, 1 h por defecto en `config/app-config.ts:48`) borra las partidas de invitado y las nunca terminadas, pero **nunca las terminadas con dueño** (válidas o rechazadas).
- `FinishRunDto.inputs` (`apps/api/src/runs/dto.ts:54-56`) solo exige `@IsArray()` y `@ArrayMaxSize(MAX_INPUTS)` (`MAX_INPUTS = 50_000`, `run-verification.ts:22`), sin validar cada elemento.
- El cuerpo JSON admite 1 MB para **toda** la API (`app.setup.ts:21`, `useBodyParser('json', { limit: '1mb' })`).
- La validación por elemento ocurre en `verifyRun` (`run-verification.ts:99-106`), que llama a `validateInputs` (`packages/engine/src/replay.ts:54-65`) **antes** del replay; si falla, la partida igual se guarda como `invalid_inputs`, con los toques.

**Por qué importa**
- Una sola cuenta puede mandar ~1 MB de basura por partida, y se guarda para siempre.
- Medido: ~980 kB en la base y ~744 kB por respaldo.
- Con el límite de 30 finish por minuto e IP son **~42 GB al día** **(estimado** a partir del tamaño medido; no se ejecutó contra la API). Llenaría el disco libre (~85 GB) en unos 2 días, contando los respaldos.

**Plan**
1. En `finish`, si `v.valid` es falso (el tipo es `Verification`, `run-verification.ts:81-83`; no hay `v.ok`), guardar `inputs: Prisma.DbNull`. Usa `DbNull` (NULL de SQL), **no** `Prisma.JsonNull` (guardaría el JSON `null`, que no cumple `inputs IS NULL` y se saltaría la limpieza de B). Se conservan `status`, `rejectReason`, `killed`, `missed`, `finishedAt`, etc.
2. Los valores de `rejectReason` (`run-verification.ts:24-32`) son `rules_version`, `expired`, `invalid_inputs`, `out_of_bounds`, `tap_rate`, `not_finished`, `unused_inputs`, `mismatch`. Ninguno necesita los toques después: hoy nada lee `inputs` de una partida rechazada (confirmado: el único lector es `backfill-streaks`, que filtra `status: 'valid'`).
3. Tope de toques y del cuerpo. **Decisión del usuario: subir a 110.000 toques y 2,5 MB, solo en el finish.** Cálculo con las constantes (6 dic 2026):
   - El motor **no tiene duración máxima**: la partida termina por tiempo o por vidas (`game.ts:405`, `:496`), y los combos suman segundos, así que en teoría no tiene fin.
   - El tope real lo pone el servidor: `MAX_RUN_AGE_MS` = 2 h (`run-verification.ts:14`) más `WALL_CLOCK_SLACK_MS` = 5 s (`:16`) dan `allowedTicks` ≤ ⌈7.205 s × 60⌉ = 432.300 ticks (`:119-122`). `MAX_REPLAY_TICKS` = 6 h (`replay.ts:24`) no actúa antes.
   - Frecuencia: `MAX_TAPS_PER_SEC` = 15 en ventanas de 3 s (45 toques por ventana; `run-verification.ts:18-19`, `:110-115`) y `MAX_BURST_PER_SEC` = 25 en 1 s (`:21`). (La constante se llama `MAX_TAPS_PER_SEC`, no `MAX_TAP_RATE`.)
   - Máximo que hoy pasaría la verificación: 45 × ⌈432.300 / 180⌉ = 45 × 2.402 = **108.090 toques**.
   - Tamaño: el cliente redondea x e y a 1 decimal (`apps/client/src/game/useGameRunner.ts:150-160`). Cada toque ocupa 20–23 bytes de JSON (`[432299,4095.9,4095.9],` = 23). 108.090 toques ≈ **2,5 MB**. Con el límite actual de 1 MB caben ~45.000–50.000 toques (~50–55 min a 15/s).
   - **Por qué subirlo:** con los límites de hoy, una partida legítima de más de ~50 min a ritmo máximo se perdería (400 `validation_error` por `@ArrayMaxSize` o 413 por el cuerpo). Con los pasos 1 y B el disco ya no corre peligro por los toques: las rechazadas no los guardan y las válidas los pierden a los 20 días. La partida más larga observada duró 1.189 s, ~20 min, con ~392 kB **(estimado: simulada a 15 toques/s)**.
   - **Qué cambiar:**
     - `MAX_INPUTS = 110_000` (`run-verification.ts:22`), con un comentario que deje el cálculo (432.300 ticks / 180 × 45 = 108.090, más margen). `dto.ts:54-56` ya lo usa en `@ArrayMaxSize`.
     - Cuerpo de **2,5 MB solo para `POST /runs/:id/finish`**. El global de `app.setup.ts:21` (`express.useBodyParser('json', { limit: '1mb' })`) se queda en 1 MB para el resto.
   - **Cómo está montado hoy (verificado el 6 dic 2026 en `node_modules`):**
     - `@nestjs/platform-express` 12.4.2 usa **Express 5.3.0** y **body-parser 2.4.0**. `apps/api` **no** tiene `express` ni `body-parser` como dependencia directa (solo `@types/express`); con pnpm, `import { json } from 'express'` **no resuelve**.
     - `main.ts:15` llama a `NestFactory.create(AppModule, { bufferLogs: false })` (`bodyParser` por defecto, `true`) y después `configureApp` (`main.ts:16`); los e2e hacen lo mismo con `createNestApplication()` + `configureApp` (`test/helpers/app.ts:37-38`). **No hay prefijo global** (`setGlobalPrefix` no aparece en `src/`). La ruta es `@Post('runs/:id/finish')` en `@Controller()` (`runs/runs.controller.ts:10`, `:21`).
     - `app.useBodyParser(...)` registra el parser **en el acto** (`ExpressAdapter.useBodyParser` hace `this.use(express[type](opts))`), antes de `init()`. En `init()`, Nest solo agrega su parser JSON por defecto si no hay ya una capa llamada `jsonParser` (`isMiddlewareApplied`, `express-adapter.js:357`, `:533-539`); como `app.setup.ts:21` ya la puso, Nest no agrega otro. Las rutas y los middlewares de módulos se registran **después**, en `init()`.
     - body-parser 2.x **ya no mira `req._body`**: un segundo parser se salta el cuerpo porque `onFinished.isFinished(req)` es verdadero una vez leído (`body-parser/lib/read.js:46-50`). El efecto es el mismo: el primer parser JSON que lea el cuerpo gana.
   - **Cómo darle un límite propio a esa ruta (sin dependencias nuevas):** en `configureApp`, reemplaza la línea 21 por **dos** llamadas, en este orden:
     ```ts
     // POST /runs/:id/finish: hasta 2,5 MB (110.000 toques); el resto, 1 MB
     const FINISH_PATH = /^\/runs\/[^/?#]+\/finish\/?(?:[?#]|$)/i;
     const isJson = (req: IncomingMessage) => /^application\/json\b/i.test(req.headers['content-type'] ?? '');
     express.useBodyParser('json', { limit: '2.5mb', type: (req: IncomingMessage) => FINISH_PATH.test(req.url ?? '') && isJson(req) });
     express.useBodyParser('json', { limit: '1mb' });
     ```
     - `type` como función es parte de las opciones de body-parser y está en el tipo de Nest (`NestExpressBodyParserOptions.type`). Si devuelve `false`, ese parser pasa de largo y el de 1 MB toma la petición. `req.url` es la ruta completa porque el parser va a nivel de app, sin ruta de montaje. `IncomingMessage` viene de `node:http`.
     - No uses `app.use(...)` con un middleware de módulo (`MiddlewareConsumer`): se registraría **después** del parser global de 1 MB, que ya habría respondido 413.
     - Alternativa equivalente, si se prefiere montar por ruta: agregar `express` 5.x como dependencia directa de `@tb/api` (misma versión que trae Nest) y hacer `express.use('/runs/:id/finish', json({ limit: '2.5mb' }))` **antes** de `useBodyParser`. No hace falta.
     - Pruébalo con e2e: ~2 MB al finish pasa; >2,5 MB al finish da 413; ~2 MB a `POST /runs` da 413.
     - `AllExceptionsFilter` ya traduce 413 a `payload_too_large` (`common/http-exception.filter.ts:10`); los errores de los parsers de Express pasan por el manejador de errores que registra Nest, que usa los filtros globales. Confírmalo en el e2e (código `payload_too_large`, no HTML de Express).
     - Delante hay Cloudflare (límite de cuerpo de 100 MB en el plan gratuito) y Traefik (sin límite por defecto): no hace falta cambiarlos.
   - **Costo (estimado):** un cuerpo de 2,5 MB tarda ~20 ms en `JSON.parse` y `ValidationPipe` en el hilo principal (medido: 72 ms con 803 kB y 50.000 toques en el peor caso de basura), más la validación y el replay. Con el límite de 30 finish por minuto e IP es aceptable. Las rechazadas ya no guardan esos toques (paso 1).
4. Validación por elemento: **ya existe** y corre antes del replay (`validateInputs`; ver "Problema"). No agregues `@ValidateNested`/class-validator por elemento: con 50.000 elementos es mucho más lento que el bucle actual. Con el paso 1 basta (la partida `invalid_inputs` ya no guarda los toques). Si quieres responder 400 en vez de marcar la partida `rejected`, decídelo y documéntalo en `docs/api.md`; hoy el cliente lo trata como partida rechazada.

**Cuidados**
- El cliente de la web y de los APK viejos (0.5.x) manda el mismo formato. No cambies el formato de `inputs`, solo los límites.
- Un 413 o 400 en el finish hace que el cliente muestre error. La cola de D no debe reintentarlos: son definitivos.
- El límite de 2,5 MB vale para cualquier partida, válida o no. Las rechazadas igual se descartan sin guardar toques (paso 1), así que mandar basura grande solo cuesta CPU, no disco.
- No subas el límite global de 1 MB: ninguna otra ruta lo necesita, y ampliaría la superficie de abuso.

**Verificación**
- Test e2e: una partida rechazada queda con `inputs IS NULL` y con su `rejectReason`.
- e2e de límites: el finish acepta un cuerpo de ~2 MB; un cuerpo de más de 2,5 MB devuelve 413 sin escribir en la base; otra ruta con 2 MB devuelve 413; más de 110.000 toques devuelve 400.
- Una partida válida larga sigue pasando (genera una con el motor de más de 50.000 toques).

---

### B. Retención de toques y de partidas rechazadas (20 días)

**Estado: hecho (6 dic 2026) y desplegado el 7 dic 2026 UTC (API `v0.9.0` y web)** (`7fd59f9`).

**Problema**
- `Run.inputs` (`Json?`, `apps/api/prisma/schema.prisma:123`) ocupa ~90 % de cada fila `Run`, y nunca se borra en las partidas con dueño.
- Medido con partidas simuladas por el motor:

| Duración | Toques | En disco | En el respaldo |
|---|---|---|---|
| 40 s | — | ~2,1 kB | — |
| 100 s | ~364 | ~6,2 kB | ~2,9 kB |
| 180 s | — | ~10,9 kB | — |

**Por qué importa**
- Con 10.000 usuarios, 10 % activos y 8 partidas por activo al día **(estimado)**, la base crece 6–32 GB al año (central ~18 GB).
- Los 14 respaldos completos multiplican eso por 6–7. El disco se llenaría en **4–24 meses (central ~7,5)** **(estimado)**.
- Después de validar, nada lee `inputs`, salvo el script manual `apps/api/src/stats/backfill-streaks.ts:38,47` (y su envoltorio `apps/api/scripts/backfill-streaks.mjs`), que rellena `bestStreak`/`endReason` en partidas viejas.
- El finish ya guarda `bestStreak` y `endReason` (`runs.service.ts:227-228`), así que ese script ya no es necesario para partidas nuevas.

**FK hacia `Run` (confirmado en `schema.prisma`, 6 dic 2026)**

| Tabla.columna | `onDelete` | Efecto de borrar la partida |
|---|---|---|
| `BestScore.runId` (`:271`, `:274`) | **`Cascade`** | Borra el récord. Solo apunta a partidas **válidas** (`record` se llama solo con válidas). |
| `DailyEntry.runId` (`:172`, `:184`) | `SetNull` | La entrada del día queda con `runId = NULL`. Solo válidas. |
| `ChallengeEntry.runId` (`:221`, `:231`) | `SetNull` | Igual. Solo válidas. |
| `Challenge.creatorRunId` (`:202`) | sin FK | Ya convive con partidas borradas (las de invitado se borran a las 24 h). |
| `MissionReward`, `UserStats`, `Follow`, `Block`, `Report` | sin relación con `Run` | — |

- Conclusión: borrar partidas **rechazadas** no toca ninguna otra fila. **Nunca** borres partidas válidas: el `Cascade` borraría récords.
- Las partidas diarias rechazadas cuentan como intentos gastados (`daily.service.ts:139-141` cuenta `Run` de cualquier estado). Borrarlas a los 20 días no afecta: la fecha deja de poder jugarse a las ~53 h.

**Plan**
1. Agregar a la limpieza horaria de `runs.service.ts:393-410` dos pasos, ambos **en lotes** (p. ej. 1.000–5.000 filas por iteración, con un tope por ejecución para no bloquear):
   - `UPDATE "Run" SET inputs = NULL WHERE status = 'valid' AND inputs IS NOT NULL AND "finishedAt" < now() - 20 días`, para las partidas válidas. Con Prisma: `inputs: Prisma.DbNull`. En SQL crudo, por lotes: `WHERE id IN (SELECT id … LIMIT n)`.
   - `DELETE FROM "Run" WHERE status = 'rejected' AND "userId" IS NOT NULL AND "finishedAt" < now() - 20 días`, para las rechazadas con dueño (las de invitado ya se borran a las 24 h).
   - Las rechazadas anteriores a A todavía tienen `inputs`; el borrado de los 20 días se encarga de ellas.
   - Actualizar el retorno de `cleanup()` y el mensaje del log de `runs-cleanup.service.ts:30-31`.
2. Poner las constantes de retención junto a las existentes (`runs.service.ts:33`, `:39`), con nombre y comentario.
3. Evaluar un índice parcial que acelere la limpieza, por ejemplo sobre `("finishedAt") WHERE inputs IS NOT NULL`.
   - Si se crea, la migración debe ser aditiva.
   - Ojo: un `CREATE INDEX` normal bloquea escrituras en `Run`. Con la tabla chica de hoy no importa, pero conviene `CREATE INDEX CONCURRENTLY`. Eso no corre dentro de la transacción de Prisma, así que hay que revisar cómo lo soporta `prisma migrate`, o descartar el índice si no hace falta.
4. Pedir `select` explícito sin `inputs` en los `findUnique` de finish (`runs.service.ts:206`) y claim (`:263`). Hoy traen la fila completa, incluido `inputs`, sin usarlo. Ojo: `recordForUser` recibe un `Run` completo (`:314`); ajusta el tipo (p. ej. `Omit<Run, 'inputs'>`) en vez de volver a pedir la fila.
5. Script `backfill-streaks`:
   - Dejarlo, pero documentar en el propio script y en `docs/` que solo funciona con partidas de los últimos 20 días.
   - Si ya se corrió en producción, marcarlo como obsoleto.
   - **No borrarlo** sin preguntar.
6. `VACUUM`: Postgres reutiliza el espacio liberado por `UPDATE`/`DELETE` vía autovacuum, pero el archivo no se achica solo.
   - No hace falta `VACUUM FULL`, que bloquea la tabla.
   - Basta con dejar que autovacuum trabaje; documéntalo.

**Cuidados**
- No es una migración destructiva de esquema, pero sí borra datos. El usuario lo aprobó para estos dos casos y para nada más.
- Primera ejecución en producción: hoy hay pocas filas, así que el primer lote es pequeño. Aun así, que la limpieza no tome más de unos segundos por pasada.
- **No tocar:** el historial (`runs.service.ts:353-385`, `select` en `:364`) y las ventanas (`windowBest`/`improvedWindows`, `best-scores.service.ts:73-100`, `select` en `:82`) leen `Run` sin `inputs` (confirmado).

**Verificación**
- Test de la limpieza:
  - una válida de 21 días queda con `inputs NULL` y la fila intacta;
  - una válida de 19 días conserva `inputs`;
  - una rechazada de 21 días desaparece;
  - una rechazada de 19 días queda.
- El historial y el récord de un usuario siguen iguales después de la limpieza.

---

### C. `BestScore`: guardar sin errores, dejar de escribir `week`/`month`/`year` y limpiar filas viejas

**Estado: hecho (6 dic 2026) y desplegado el 7 dic 2026 UTC (API `v0.9.0` y web)** (`79c052c`).

**Problema**
- Al terminar una partida normal con cuenta, `record` (`apps/api/src/leaderboards/best-scores.service.ts:35-58`) escribe 5 filas (`STORED_PERIODS`, `periods.ts:25`; `storedKeysFor`, `:62-64`): `day`, `week`, `month`, `year` y `all`.
- Para cada fila:
  1. Hace `updateMany` con `where` "lo guardado es peor" (`worseThan`, `ranking.ts:28-37`).
  2. Si actualiza 0 filas, hace `create` (`:48`).
  3. Si `create` falla con P2002 (clave primaria compuesta `@@id([userId, rulesVersion, periodType, periodKey])`, `schema.prisma:276`), traga el error y repite una vez.
- En el caso más común (la partida **no** mejora el récord y las filas ya existen), son hasta **10 errores de clave única por partida** (2 intentos × 5 filas).
- `pg-pool` 3.14.0 cierra la conexión al recibir un error en `pool.query` fuera de transacción (`node_modules/.pnpm/pg-pool@3.14.0_pg@8.23.1/node_modules/pg-pool/index.js:392`, `:474`; confirmado). Medido: **10,0 conexiones nuevas por `record()`**.
- `week`/`month`/`year` se escriben solo "para poder volver a una versión anterior de la API" (`periods.ts:19-23`; también el comentario de `schema.prisma:19-20`). **Nada las lee** (confirmado con grep: las únicas lecturas de `periodType` son `day` y `all`):
  - las ventanas usan filas `day` (`leaderboards.service.ts:151`) y `Run`;
  - el histórico, el perfil (`users.service.ts:200-203`) y la posición usan `all`.
- `apps/api/src/daily/daily.service.ts:162-172` (`recordEntry`, `:152-175`) usa el mismo patrón crear-y-atrapar.

**Por qué importa**

| Medido | Valor |
|---|---|
| `POST /runs/:id/finish` por HTTP, hoy | ~25 req/s con 1k usuarios sintéticos, ~32 req/s con 100k |
| Solo `record()`, con `create` | ~17/s |
| Solo `record()`, con `createMany({ skipDuplicates: true })` | ~111/s |
| CPU por finish | 180–230 ms entre API y Postgres |

- El 71 req/s que se mencionó antes **no tiene resultado guardado**; no lo uses como dato.
- Con 10.000 usuarios no es un límite de capacidad **(estimado)**, pero desperdicia CPU, llena el log de Postgres de errores y abre conexiones sin necesidad.
- Con picos o con más usuarios es lo primero que se satura.

**Plan**
1. Cambiar cada `create` por `createMany({ data: [...], skipDuplicates: true })` (`INSERT … ON CONFLICT DO NOTHING`), o por un `INSERT … ON CONFLICT (...) DO UPDATE … WHERE <lo guardado es peor>` en SQL crudo.
2. **Conservar el segundo `updateMany`** después del insert. Cubre la carrera en la que otra petición insertó un puntaje peor entre el primer `updateMany` y el insert. Con `createMany` + `skipDuplicates` hay que volver a intentar el `updateMany` si el insert devolvió `count: 0`. Se probó con 150 jugadores × 12 puntajes simultáneos: 0 filas incorrectas, 0 errores.
3. Dejar de escribir `week`/`month`/`year`: solo `day` y `all`.
   - Ajustar `STORED_PERIODS`/`StoredPeriod` (`periods.ts:19-25`), `storedKeysFor` (`:61-64`) y sus comentarios, el comentario de `record` (`best-scores.service.ts:30-34`) y los tests de `periods.spec.ts`. `isoWeekKey`/`storedKey` quedan sin uso para `week`/`month`/`year`: puedes simplificarlos.
   - No confundir con `Period` (`'week'|'month'|'year'|'all'`, `periods.ts:7`): son los nombres de la API y **no** cambian.
   - `improved` (el retorno de `record`) solo se usa para `includes('all')` (`runs.service.ts:341-344`; confirmado). E usará también `includes('day')`.
   - **No** quites `week`/`month`/`year` del enum `PeriodType` (`schema.prisma:21-27`): sería una migración destructiva y rompería la vuelta atrás de esquema. El enum queda con valores sin uso.
4. Borrar las filas existentes con `periodType IN ('week','month','year')`.
   - Hacerlo en lotes dentro de la limpieza horaria (recomendado: no requiere acceso manual a producción; al vaciarse, el paso no hace nada). Ninguna tabla tiene FK hacia `BestScore`.
   - **No** hacerlo en una migración de Prisma: una migración que borra datos va contra la regla del proyecto, aunque el usuario aprobó borrar estas filas. Si se prefiere migración, preguntar antes.
5. Retención de filas `day` (**aprobada por el usuario**): borrar las de más de **366 días**, es decir `periodType = 'day' AND "periodKey" < dayKey(new Date(now − 366 × DAY_MS))` (comparación de texto `AAAA-MM-DD`, válida; `<` estricto).
   - Define el corte con una constante derivada, no con un número suelto: `DAY_ROW_RETENTION_DAYS = WINDOW_DAYS.year + 1` (`periods.ts:15`), con un comentario que explique el margen. Si algún día cambia la ventana larga, el corte la sigue.
   - **Margen comprobado contra los lectores de filas `day`** (con `now` = hora de la limpieza; las lecturas posteriores necesitan días aún más recientes):
     - Ventana móvil de 365 días (hoy en `windowBoard`; con F la siguen usando **amigos** en 30/365): lee `"periodKey" > dayKey(now − 365 días)` (`leaderboards.service.ts:140`, `:151`). El día más viejo que lee es `dayKey(now − 364 días)`; se conserva desde `dayKey(now − 366 días)`: **2 días de margen**. El día cortado de la ventana sale de `Run`, no de `day`.
     - Foto de F: lee `"periodKey" >= dayKey(hoy00:00 − 365 días)`. Como `now − 366 días` cae siempre en el día anterior a `hoy00:00 − 365 días`, queda **1 día de margen**.
     - Nada más lee filas `day` viejas (`improvedWindows`, `windowBest` y el historial leen `Run`).
   - **No cambies `windowStart`** para esto (lo usan el historial, `windowBest` e `improvedWindows`; ver F, paso 1): el margen sale solo del corte.
   - Test: con `now` fijo, la fila de `dayKey(now − 366 días)` se conserva, la de `dayKey(now − 367 días)` se borra, y el ranking de 365 días (amigos en vivo y foto de F) da lo mismo antes y después de la limpieza.
   - Va en la limpieza, en lotes. Hoy no borra nada (las filas `day` empiezan con el reinicio v6, 28 nov 2026, y el relleno de `20261201120100_backfill_day_best_scores`).
6. Aplicar la misma corrección (insert sin error + segundo intento) en `daily.service.ts:162-172`. Ojo: después del bucle hay un `updateMany` de `attempts` (`:173`) que hay que conservar.
7. `users.service.ts:144` (cambio de país) hace `updateMany` sobre todas las filas `BestScore` del usuario. Sigue funcionando con menos filas; no requiere cambios.

**Cuidados**
- Los APK viejos que piden `period=week|month|year` **no se ven afectados**. Desde la v0.8.0 esos nombres significan ventanas móviles calculadas desde `day` y `Run` (`leaderboards.controller.ts:13-15`, `periods.ts:1-5`), no las filas de calendario.
- Después del borrado ya no se puede volver a la API anterior a v0.8.0; el usuario lo aceptó. Anótalo en `docs/historia-y-decisiones.md`.
- `apps/api/scripts/reset-progress.mjs` referencia `BestScore`. No lo corras.

**Verificación**
- Test unitario y de concurrencia de `record()`:
  - con puntaje peor, igual y mejor: resultado correcto y **sin excepciones P2002**;
  - N llamadas concurrentes del mismo usuario dejan el mejor puntaje.
- Contar conexiones nuevas por finish (`pg_stat_database.numbackends` o el log de conexiones): deberían ser ~0.
- Un finish ya no crea filas `week`/`month`/`year`.

---

### D. Finish y claim atómicos e idempotentes, más cola persistente en el cliente

**Estado: hecho (6 dic 2026) y desplegado el 7 dic 2026 UTC (API `v0.9.0` y web)** (servidor `181be82`, cliente `96a7760`).

**Problema en el servidor**
- `finish` (`runs.service.ts:205-260`) primero marca la partida como `valid`/`rejected` con un `updateMany` condicional (`:218-233`).
- Después guarda, **en sentencias separadas**:
  - la entrada del reto a un amigo (`challenges.recordEntry`, `:245`; también para invitados);
  - en `recordForUser` (`:314-336`): `challenges.claimEntry` (`:317`, al reclamar), el reto diario (`daily.recordEntry`, `:323`), los récords (`:333`, vía `recordBest` `:338-347`) y las estadísticas (`stats.record`, `:318`, `:330`, `:334`).
- Si algo falla en medio, la partida queda `valid` sin `BestScore`/`UserStats`/`DailyEntry`/`ChallengeEntry`. Un reintento recibe **409 `run_already_finished`** (`:213`, `:233`) **sin devolver el resultado**.
- Lo mismo pasa si el primer finish funcionó pero se perdió la respuesta: el cliente ve un error aunque todo se guardó.
- `claim` (`:262-299`, más `assign` `:302-308`) tiene el mismo problema (`run_already_claimed`, `:265`, `:307`). Solo la parte diaria usa transacción (`:282-286`), y `recordForUser` corre fuera de ella.

**Problema en el cliente**
- `GameScreen.tsx:440` llama a `submitRun` (`apps/client/src/game/rankedRun.ts:145-152`) y pasa la promesa a `EndPanel`.
- Si falla el finish, `EndPanel.tsx` queda en estado de error (`:124`) y muestra "Reintentar" (`retry`, `:132-136`; botón en `:216`). En el diario, `EndPanel.tsx:236` le pasa `onRetry` a `DailyResult.tsx:122`.
- Los `inputs` solo viven en memoria (`useGameRunner.ts:66`, `:160`). Si se cierra el panel o la app, **la partida nunca llega al ranking**.
- El récord local `tb_best6` sí se guarda siempre (`GameScreen.tsx:467`, `recordRun` en `lib/history.ts:52-60`).
- `pendingDailyClaims` (`dailyHooks.ts:126`) es otra cosa: reclamos de partidas de invitado.

**Por qué importa:** si falla la red o el servidor al terminar, se pierde un récord. Pasará más a menudo con más usuarios, picos o despliegues (corte de 10–35 s por despliegue, **estimado**).

**Plan en el servidor**
1. Envolver la marca de estado y todo lo que depende de ella en **una transacción** (`prisma.$transaction` interactiva).
   - Incluye: récords, estadísticas, entrada diaria y misiones/premios, si se escriben ahí.
   - Las transacciones interactivas de Prisma tienen 2 s de espera y 5 s de duración por defecto. `verifyRun` (replay) debe ejecutarse **antes** de abrir la transacción, porque es CPU pura de hasta ~4 ms medidos para la partida más larga vista.
   - Pásales el `tx`: `StatsService.record` ya acepta `db` (`stats.service.ts:68`); `BestScoresService.record`/`improvedWindows`, `DailyService.recordEntry`/`attemptsUsed` y `ChallengesService.recordEntry`/`claimEntry` usan `this.prisma` y hay que agregarles el parámetro (patrón `type Db`, `runs.service.ts:49`).
   - `ChallengesService.claimEntry` (`challenges.service.ts:125-150`) abre **su propia** `$transaction` (`:129`). Prisma no anida transacciones interactivas: hay que refactorizarla para que reciba el `tx` de afuera.
   - Deja **fuera** de la transacción las lecturas que solo arman la respuesta (`ranksOf`, `daily.resultFor`, `challenges.view`): son varias `count` y alargan la transacción, que retiene una de las 10 conexiones del pool.
2. **Idempotencia:** si llega un finish para una partida ya terminada **del mismo usuario** (o con el mismo `claimToken` en invitado), devolver **la misma respuesta** que el primero, con 200 y no 409.
   - Opción recomendada: guardar el resultado calculado en la fila `Run`, en una columna nueva **opcional** (`Json?`, migración aditiva), escrita en la misma transacción, y devolverlo. La limpieza de B no debe tocar esa columna.
   - La alternativa es recalcularlo desde `Run`/`BestScore`.
   - Los campos dependientes del momento, como `ranks`, pueden recalcularse; documenta cuál se devuelve.
   - **Privacidad:** la identidad se comprueba **antes** de mirar el estado (como hoy, `:208-212`). Otro usuario recibe 403 `not_your_run`, nunca el resultado guardado. El resultado solo contiene datos del dueño (`stats`, `ranks`) y datos ya públicos (vista del reto, posición diaria).
   - Caso borde: una partida de invitado terminada y después **reclamada** por X. `claim` pone `claimTokenHash = NULL` (`:305`) y `userId = X`. Un reintento del finish de invitado sin sesión de X da 403; con sesión de X devolvería el resultado de invitado (`claimable: true`). Decide si en ese caso se devuelve el resultado con cuenta o 409, y documéntalo.
3. Si los inputs del reintento no son los mismos que los guardados, decidir qué responder y documentarlo en `docs/api.md`.
   - Como los `inputs` se borran a los 20 días (mejora B), no compares contra ellos.
   - Recomendación: aceptar el reintento solo por identidad (usuario/`claimToken` + `runId`) y devolver el resultado guardado.
4. `claim`: hacerlo también atómico e idempotente (`assign` + `recordForUser` en una transacción). Si la partida ya es del mismo usuario, devolver éxito con el resultado; si es de otro, 409 `run_already_claimed` **sin datos**. Después del primer claim no queda `claimTokenHash` para comprobar: basta con que `run.userId` sea el usuario de la sesión.
5. Actualizar `docs/api.md` (tabla de errores, `:81-82`): el finish repetido ya no da 409 para el dueño; el código queda solo para otros casos.
   - Los APK viejos tratan cualquier error del finish como error y ofrecen "Reintentar" (`EndPanel.tsx:122-124`).
   - Con 200 verán el resultado por el camino normal (`EndPanel.tsx:117-122`). Compatible; confírmalo con `git show 53de809:apps/client/src/components/EndPanel.tsx` (commit del APK 0.5.2).

**Plan en el cliente**
1. Al terminar una partida con servidor, guardar el envío pendiente (`runId`, `inputs`, `killed`, `missed`, `claimToken` si hay, `mode`, el `startedAt` que devolvió `POST /runs` y el `userId` de la sesión, o `null` si es invitado) en almacenamiento local **antes** de llamar a finish. El punto natural es `submitRun` (`game/rankedRun.ts:145`), que usan `GameScreen.tsx:440` y el "Reintentar" de `EndPanel.tsx:135`. Borrarlo cuando el servidor responda 2xx.
2. Reenviar las pendientes al abrir la app y al volver a verla, con espera creciente y un tope de intentos.
   - Dónde: un `useEffect` en `App` de `app/_layout.tsx:39-48` (ahí están `warmSession` y `startVisitTracking`, y el `QueryClient` `qc`, `:40`).
   - "Al volver a verla": `lifecycle.onVisibility` (`src/platform/lifecycle.*`). En la web, además, el evento `online`. El cliente no tiene NetInfo; no agregues una dependencia nativa solo para esto.
   - Descartar las de más de **2 h desde `startedAt`** (no desde que terminó): el servidor rechaza por `expired` (`run-verification.ts:14`, `:96-97`).
   - Descartar sin reintentar las respuestas definitivas: 400, 403 (`not_your_run`, `invalid_claim_token`), 404, 413, y 409 que no sean de la misma partida. Reintentar solo los errores de red y 5xx.
   - Enviar solo con la sesión del mismo `userId` con que se jugó. Si el jugador cerró sesión o cambió de cuenta, esperar o descartar; no mandarla con otra cuenta (daría 403).
   - El reenvío y el "Reintentar" del panel pueden chocar: el finish idempotente del servidor lo resuelve, pero evita dos envíos simultáneos de la misma partida desde el mismo cliente.
   - Mostrar el resultado de forma discreta.
3. Usar el módulo de almacenamiento por plataforma (`src/platform/storage.web.ts` / `storage.native.ts`, que ya envuelven todo en `try/catch`).
   - En la web es `localStorage` (cupo de ~5 MB **(estimado)** compartido con las demás claves `tb_*`). Una partida larga ocupa cientos de kB. Pon un tope a la cola (p. ej. 3 partidas o ~1,5 MB) y comprueba que se guardó, leyéndola de vuelta: `storage.set` falla en silencio.
4. Si se crea una **clave local nueva** (p. ej. `tb_pend1`):
   - agregarla a la lista de claves de `CLAUDE.md`;
   - decidir si se migra. Recomendación: **no migrarla** y anotarlo. Son partidas de menos de 2 h, y el transporte de la mudanza tiene un tope de 200.000 caracteres (`MAX`, `deploy/gh-pages-redirect/index.html:67` y `404.html:67`) que una cola con toques superaría (las claves que no caben se saltan, `:113`). Anota la excepción en el comentario de `404.html:25` y en `docs/despliegue.md`.
   - Si se decide migrarla: sumarla a `CLAVES` en **los dos** archivos (`deploy/gh-pages-redirect/index.html:59` y `404.html:59`) y a `REGLAS` del script `tb-mudanza` (`apps/client/public/index.html:131`), con tests en `src/lib/mudanza.test.ts`.
5. Invalidar las consultas de TanStack Query como hoy (`EndPanel.tsx:110`: `'lb', 'myRuns', 'me', 'profile', 'challenge', 'daily', 'dailyLb', 'missions'`) cuando se confirme un envío diferido. Fuera de un componente, usa `qc.invalidateQueries` (el hook `useInvalidate` está en `api/hooks.ts:177-182`).
6. Los APK ya instalados (0.5.x) no tendrán la cola: siguen perdiendo la partida si se cierra la app antes de enviarla. Solo se arregla al actualizar.

**Cuidados**
- **Conservar** la verificación anti-trampas: los mismos límites (2 h, frecuencia de toques, etc.).
- Concurrencia: dos finish simultáneos de la misma partida. Uno gana el `updateMany` condicional dentro de la transacción; el otro queda esperando el bloqueo de la fila y, cuando el primero confirma, ve `count: 0`. Entonces debe releer la fila (fuera de esa transacción) y devolver el resultado guardado, no 409 ni 500. Si el primero hace rollback, el segundo debe poder ganar.
- No cambiar las reglas ni `RULES_VERSION`.

**Verificación**
- e2e:
  - finish dos veces da la misma respuesta 200;
  - finish con un error simulado a mitad (mock que falla en `stats.record`) no deja la partida `valid` sin récord, y el reintento funciona;
  - dos finish concurrentes dejan un solo efecto.
- Cliente en Playwright: cortar la red, terminar una partida, recargar, restaurar la red y comprobar que la partida aparece en el historial y el ranking.
- Repetir en el emulador.

---

### E. Caché del ranking de 7 días (60 s)

**Estado: hecho (6 dic 2026) y desplegado el 7 dic 2026 UTC (API `v0.9.0` y web)** (`cd120db`; invalidación por récord en el top, `0942eb7`). **Medido después** (6 dic 2026, mismo notebook y datos sintéticos; tabla completa en §6, punto 3): 7 días, mundo, de 198 a **521 req/s** con 10k usuarios y de 10,4 a **81 req/s** con 100k (país: de 248 a 525 y de 12,5 a 432).

**Problema**
- `GET /leaderboards` (`leaderboards.controller.ts:34-44`, `@OptionalAuth`; `limit` de 1 a 100, por defecto 50, `:22-27`) arma la ventana en cada petición (`windowBoard`, `leaderboards.service.ts:139-192`).
- Además, cada respuesta consulta las insignias de las filas (`stats.tiersFor`, `:65`) y arma `from` con la hora actual (`:66`, `:71`).
- El SQL está en `leaderboards.service.ts:147-176`:
  1. filas `day` de `BestScore`;
  2. `Run` del día de corte;
  3. `DISTINCT ON userId`;
  4. join con `User`;
  5. orden de todos para devolver 50.
- No hay caché.
- Las ventanas son móviles a la hora exacta (`periods.ts:15`, `:67-69`).
- La respuesta **mezcla** la lista pública con datos del que pregunta:
  - `isMe` en cada entrada (`:83`);
  - el bloque `me` (`:85-97`);
  - la fila propia agregada aunque esté fuera del límite (`:146`, `:175`), con su posición `RANK()` (`rk`, `:166`, `:189`): cuántos tienen un puntaje estrictamente mejor + 1.
- El alcance `friends` depende por completo del usuario.
- El país del ranking de país es el **actual** del jugador (`u."country"`, `:142`), no el de la fila `day`.

**Por qué importa**

| Medido (SQL solo, en caliente) | 10k usuarios | 100k usuarios |
|---|---|---|
| Ranking 7 días, mundo | 24–29 ms | 545 ms |
| Ranking 7 días, mundo, 20 clientes simultáneos | — | p50 1,9 s, p95 10 s |
| Ranking 7 días, país | 18 ms | ~495 ms |
| Ranking 7 días, amigos | 0,4 ms | 0,4 ms |

- Con ~10 consultas lentas en vuelo se agota el pool de 10 conexiones y **frena toda la API**. Medido con 100k: `/me` pasó de 15 ms a 9,5 s.
- Se puede pedir sin sesión, así que una sola IP dentro del límite de 120/min puede saturarlo.

**Plan**
1. Caché en memoria del proceso, con clave `(period='week', scope='world'|'country', country)`. Contenido: **la lista ordenada completa** de jugadores de la ventana (userId, puntaje y campos públicos) y su `total`. Es obligatoria la lista completa (no solo el top): J la usa para paginar y para la posición real de quien está fuera del top.
   - Guárdala como arreglo compacto. Con 10.000 usuarios son pocos MB **(estimado)**.
   - Así "mi posición" sale de la caché con búsqueda binaria, sin otra consulta.
   - Recomendado: calcular solo la lista **mundial** (con el país actual de cada jugador) y sacar la de cada país filtrándola en memoria (puedes guardar el resultado filtrado junto a la mundial, con el mismo vencimiento). Una sola consulta por vencimiento, sin claves por país, y la invalidación de la regla 2 se reduce a una clave.
   - La consulta es la de `windowBoard` (`leaderboards.service.ts:147-176`) sin el `WHERE rn <= limit` (y sin `meSql`), y ordenada por el mismo criterio.
2. Vida de **60 s**, con **una sola consulta en vuelo** por clave (coalescing): si llegan 100 peticiones con la caché vencida, solo una va a la base y el resto espera ese resultado.
3. Armar la respuesta por petición: `entries` del top de la caché, más `isMe` y el bloque `me` calculados con el `userId` del que pregunta sobre la caché.
   - Debe ser **idéntica en forma** a la actual (`docs/api.md`); no cambies el contrato.
   - `from` puede seguir calculándose con la hora de la petición (`:66`); el cliente no lo usa (confirmado con grep en `apps/client/src`).
   - `tier` (`stats.tiersFor`, `:65`) es una lectura por clave de ≤ 101 jugadores. Puede quedar por petición o guardarse en la caché; si se guarda, la insignia de alguien puede tardar 60 s en cambiar.
4. `friends`: sin caché o con caché corta por usuario. Ya es barato (0,4 ms).
5. `all` (histórico): sigue al instante, sin cambios (decisión del usuario).
   - Opcional: caché del `count` total si se mide que hace falta. Con 10k son ~1,5 ms; no hace falta ahora.
6. **Frescura después de terminar una partida** (decisión del usuario). La app ya invalida su caché local del ranking (`EndPanel.tsx:110`), pero la caché de 60 s está en el servidor. Sin estas dos reglas, quien bate un récord tardaría hasta 60 s en verlo.
   - **Regla 1, "me" siempre en vivo:** el bloque `me` (posición) y el `isMe` se calculan en cada petición, comparando el mejor puntaje **actual** del jugador en la ventana de 7 días (`best.windowBest(userId, 'week', now)`, `best-scores.service.ts:73-85`, una lectura por índice) con la lista en caché. Es un cálculo en memoria, así que el jugador ve su récord y su posición al instante.
     - Al contar "estrictamente mejores", **excluye la entrada vieja del propio jugador** que pueda estar en la caché. Si no estaba en la caché, `total` sube en 1 para él.
     - En el ranking de país, `me` solo aparece si su país actual es el del ranking (igual que hoy: la consulta filtra por `u."country"`).
     - Si `windowBest` no encuentra nada, `me = null`.
   - **Regla 2, invalidar solo si cambia el top visible:**
     - Se aplica cuando un finish mejora el mejor puntaje del día del jugador (`best.record` devuelve `'day'` en `improved`, `runs.service.ts:341`) **y** ese puntaje entra en el top visible: los primeros **100** (el `limit` máximo de hoy y el tope de J). Entra si la lista tiene menos de 100, si supera al puesto 100, o si el jugador ya estaba entre los 100 y mejora su puntaje. Compruébalo en la lista mundial **y** en la de su país actual: basta con que entre en una.
     - En ese caso se invalidan las entradas de la caché de 7 días que lo incluyen: **mundo y su país**.
     - Si no entra al top visible, la caché se mantiene.
   - **Resultado:**
     - Los demás ven al instante los cambios del top visible, y los de más abajo en 60 s como máximo.
     - La caché sigue sirviendo, porque pocas partidas entran al top.
   - El aviso a la caché debe ir **después** de confirmar la transacción del finish (mejora D), no dentro.
   - Ojo con el panel de fin de partida: muestra posiciones (`ranks` de `ranksOf`, `best-scores.service.ts:113-122`, sobre `all`) que no pasan por esta caché.
   - El juego también lee el ranking de amigos de 7 días durante la partida (`useFetchFriendsWeek`, `apps/client/src/api/hooks.ts:82`). `friends` queda sin caché, así que no cambia.
7. Esto vale con **un solo proceso de API**, que es lo previsto hasta 10.000 usuarios. Con varias réplicas, cada proceso tendría su propia caché y la invalidación necesitaría un canal compartido (§5).
8. **30 y 365 días no usan esta caché:** mundo y país salen de la foto de ayer (F) y amigos se calcula en vivo. Ni la regla 1 ni la regla 2 se les aplican.

**Cuidados**
- La caché **no debe filtrar datos personales**: la lista pública no lleva nada que dependa del que pregunta.
- Bloqueos entre usuarios (confirmado el 6 dic 2026): `world` y `country` **no** filtran bloqueados. `resolveScope` (`scope.ts:20-48`) solo los quita en `friends` (`:38-46`, `blockedEitherWay`). Una lista compartida para `world`/`country` no cambia lo que ve nadie. Si en el futuro se filtran, hacerlo **después** de leer la caché.
- Un cambio de país (`users.service.ts:140-148`) no invalida nada: el jugador aparece en su país nuevo en ≤ 60 s. Aceptable; documéntalo.
- Memoria: si hay claves por país, ponerles un tope.

**Verificación**
- Test unitario: dos peticiones dentro de 60 s hacen una sola consulta, y 50 concurrentes con la caché vencida hacen una sola.
- `me` correcto para un usuario dentro y fuera del top.
- Un jugador bate su récord y entra al top: en la petición siguiente (suya y de otro usuario) se ve reflejado **sin esperar los 60 s**.
- Un récord que no entra al top no invalida la caché, pero el `me` de ese jugador sí muestra su nueva posición.
- Medir con el script de carga: el ranking de 7 días con 100k sintéticos debería pasar de ~5 req/s a cientos.

---

### F. Rankings de 30 y 365 días: foto diaria hasta ayer (corte 00:00 UTC)

**Estado: hecho (6 dic 2026) y desplegado el 7 dic 2026 UTC (API `v0.9.0` y web)** (servidor `cd120db`; el cliente muestra "Actualizado hasta ayer"). **Medido después** (§6, punto 3): 365 días, mundo, de 20,4 a **631 req/s** con 10k usuarios y de 0,7 a **792 req/s** con 100k, con la foto ya calculada; la consulta de la foto corre una vez al día.

**Problema:** igual que en E, pero más caro. Medido (SQL solo):

| Ranking | 10k usuarios | 100k usuarios | 1M usuarios |
|---|---|---|---|
| 30 días | 42 ms | 736 ms | 5,3 s |
| 365 días | 251 ms | 3,5 s (26 s con 20 clientes simultáneos) | — |

**Decisión del usuario**
- Se calculan **una vez al día**, con los datos **hasta el final de ayer (00:00 UTC)**, y se guardan en caché 24 h.
- "Mi posición" sale de **esa misma foto**, y el cliente muestra "Actualizado hasta ayer".
- Las partidas de hoy aparecen al día siguiente.

**Plan**
1. Nueva definición en el servidor para `period=month|year`: la ventana son los **30 / 365 días UTC completos que terminan ayer**, `[hoy00:00 − N días, hoy00:00)`.
   - Se calcula **solo con filas `day`**: `"periodKey" >= dayKey(hoy00:00 − N días) AND "periodKey" < dayKey(hoy00:00)`, sin `Run`. Se conserva el `JOIN "User"` para `username` y el país actual. Es más simple y barato que la consulta actual.
   - `period=week` sigue siendo móvil (E).
   - **No cambies `windowStart` ni `WINDOW_DAYS`** (`periods.ts:15`, `:67-69`): también los usan el historial (`runs.service.ts:354`), `windowBest` e `improvedWindows`, que deben seguir móviles (paso 5). Crea una función aparte para el inicio y el fin de la foto.
   - `friends` en 30/365 días: **en vivo, como hoy** (decisión del usuario), sin la foto y sin el aviso "Actualizado hasta ayer". Es barato (0,4 ms) y así el jugador ve al instante si superó a un amigo. Sigue usando la ventana móvil actual (`windowBoard`).
2. Calcular la foto:
   - perezosamente, en la primera petición después de las 00:00 UTC, con coalescing (una sola consulta en vuelo);
   - y/o con una tarea programada a las 00:00 UTC, como la limpieza horaria.
   - Guardar la lista completa ordenada, como en E, por `(period, scope, country)`.
   - Si se reinicia el proceso, se recalcula en la primera petición.
3. La respuesta mantiene la forma actual y **agrega un campo opcional** que indique hasta cuándo es la foto, p. ej. `asOf: "2026-12-05"` o `updatedUntil`.
   - Es un cambio **aditivo** en `docs/api.md`; los APK viejos lo ignoran.
   - `from` pasa a ser el inicio de la foto (`hoy00:00 − N días`). El cliente no lo usa; actualiza su descripción en `docs/api.md:834`.
   - El bloque `me` sale de la foto: un jugador sin partidas hasta ayer recibe `me: null` aunque haya jugado hoy.
   - Todo esto vale solo para `scope=world|country`. Con `scope=friends` la respuesta de 30/365 días **no** lleva `asOf`, `from` sigue siendo el inicio de la ventana móvil y `me` se calcula en vivo (paso 1).
4. Cliente (`apps/client/src/screens/RankingsScreen.tsx`, `apps/client/src/api/types.ts`): si viene ese campo, mostrar "Actualizado hasta ayer" (en español, discreto) en las pestañas de 30 y 365 días. Si no viene (API vieja, o amigos), no mostrar nada. Decide por la presencia del campo, no por el período.
5. **Efecto en el finish:**
   - `recordBest` (`runs.service.ts:338-347`) calcula `newBestPeriods` con `improvedWindows` (`best-scores.service.ts:91-100`), que mira `Run` en ventanas **móviles**. El cliente lo usa en `EndPanel.tsx:268` (`newBestPeriods?.includes('week')`) para avisar de un nuevo mejor puntaje.
   - La foto no rompe `improvedWindows`: no lee filas `day` ni la caché, y B no le quita nada (solo pone `inputs = NULL` en válidas y borra rechazadas, que `RANKED_RUN` ya excluye).
   - Decide y documenta: esas ventanas siguen móviles (el aviso "mejoraste tu marca de 30 días" se refiere a tu historial y no a la foto), o se alinean.
   - Recomendación: **dejar `improvedWindows` y el historial personal (`history`, `runs.service.ts:353-385`, con `windowBest`) como están**. Son consultas por usuario y baratas. La foto diaria solo cambia los rankings públicos.
   - Anotar en `docs/historia-y-decisiones.md` que el ranking de 30/365 días puede no reflejar todavía una marca de hoy.
6. `ranksOf` (`best-scores.service.ts:106-122`) usa `all`; no cambia.

**Cuidados**
- La definición de la ventana de 30/365 días cambia ligeramente: de móvil a la hora exacta, a días UTC completos hasta ayer. Los puntajes de cada jugador no cambian, solo qué días entran. **No** requiere `RULES_VERSION`.
- Las filas `day` son la única fuente. El SQL de `apps/api/prisma/migrations/20261201120100_backfill_day_best_scores/migration.sql` rellena el mejor de cada día UTC de **todas** las partidas válidas de modo normal con dueño (cualquier `rulesVersion`), con `ON CONFLICT DO NOTHING` (confirmado leyendo el SQL). Desde entonces `record` escribe `day` en cada partida válida y en cada claim. Que se haya aplicado en producción no se comprobó: revisa `_prisma_migrations` si tienes acceso.
- La retención `day` > 366 días (mejora C) es compatible con la ventana de 365 días que termina ayer (la foto usa como mucho `hoy − 365`).
- Si cambian las insignias o el nombre de un jugador, la foto muestra lo de ayer hasta la siguiente (salvo que `username`/`tier` se lean por petición). Documenta lo que elijas.

**Verificación**
- Test: con una partida de hoy, la foto de 30 días no la incluye; con el reloj simulado a mañana sí.
- Test: con una partida de hoy, el ranking de **amigos** de 30 y 365 días sí la incluye al instante y no trae `asOf`.
- `asOf` correcto.
- Una sola consulta por día y clave (contarla).
- Playwright: se ve "Actualizado hasta ayer" en 30 y 365 días, y no en 7 días ni en histórico.

---

### J. Topes y paginación de rankings (se abre en la página del jugador)

**Estado: hecho (6 dic 2026) y desplegado el 7 dic 2026 UTC (API `v0.9.0` y web)** (servidor `cd120db`; cliente con "Anterior"/"Siguiente").

Esta sección va aquí porque depende de E y F, pero conserva la letra J para no renombrar las demás.

**Problema**
- Hoy cada `GET /leaderboards` devuelve una sola lista de hasta `limit` filas (1–100, por defecto 50; `leaderboards.controller.ts:22-27`, `:41`), más la fila propia si queda fuera. No hay páginas.
- El jugador no ve dónde está sin desplazarse, y no puede recorrer el ranking.
- El histórico (`allTimeBoard`, `leaderboards.service.ts:101-125`; consulta en `:105-108`) lee filas `all` ordenadas por índice con `take`, más un `count`, y la posición propia con `rankOf` (`:122`).
- Hoy el `rank` de cada entrada es su orden en la lista (`i + 1`, `:75`) y el de `me` es `RANK()` (cuántos tienen un puntaje estrictamente mejor + 1). Como el orden desempata por `achievedAt` (`ranking.ts:9-13`), los empates totales son prácticamente imposibles y ambos coinciden.

**Decisión del usuario**
- Topes de lo que **se muestra y se pagina**: **100** en 7, 30 y 365 días; **1.000** en el histórico. Lo mismo en mundo y país. Amigos sin tope.
- **25 jugadores por página**: el top 100 son 4 páginas y el histórico, 40.
- Por defecto se abre **en la página donde está el jugador**, para que se vea sin desplazarse. Puede avanzar y retroceder.
- Si está **fuera del tope**, se abre la **última página** (#76–#100, o #976–#1.000 en el histórico) y debajo aparece una fila "…" y su fila con su **puesto real**: "#4.500 · Tú". Esa fila solo la ve él.

**Los datos NO se borran por el tope**
- El tope limita lo que se muestra y lo que se guarda en caché. **No** implementes el tope borrando filas de `BestScore` ni de `Run` fuera del top. Hacen falta todos los récords porque:
  - para entrar al top, el servidor compara el mejor puntaje del jugador con el del puesto 100;
  - en las ventanas, cuando un líder sale del período, todos suben y el 101 pasa a ser el 100; sin sus datos, el ranking se vaciaría;
  - el perfil, el historial y la posición real del jugador usan sus récords.
- Lo único que se borra es lo ya aprobado en B y C (toques a los 20 días, rechazadas a los 20 días, filas `week`/`month`/`year`, filas `day` de más de 366 días).

**Por qué importa:** mejora la experiencia (el jugador se ve al abrir) y fija cuánto se arma por petición: como máximo 25 filas y sus insignias, en vez de hasta 100.

**Plan en la API**
1. Parámetros nuevos, **opcionales y aditivos** en `LeaderboardQuery` (`leaderboards.controller.ts:8-28`):
   - `page` (entero ≥ 1);
   - `around=me` (abre en la página del jugador; requiere sesión). Sin sesión, o si el jugador no tiene puntaje en ese período y alcance (`me: null`), equivale a `page=1`.
   - Si vienen los dos, manda `page`. Con `page` o `around`, `limit` se ignora.
   - Tamaño de página fijo de 25, en una constante; los topes (100 y 1.000), en otra.
   - **Sin `page` ni `around`**, la respuesta tiene **la misma forma y semántica de hoy** (`limit` 50, máx. 100; la fila propia en `me` aunque esté fuera del límite), con los cambios de contenido ya previstos (caché de 60 s de E, foto y `asOf` de F). Así siguen funcionando la web actual y los APK 0.5.x.
2. Respuesta con página (campos nuevos, aditivos):
   - `page` (la que realmente se devuelve), `pageSize` (25), `pages` (= `max(1, ceil(visibleTotal / 25))`), `visibleTotal` (= `min(total, cap)`; en amigos, `total`) y `cap` (100 o 1.000; ausente en amigos).
   - `total` sigue siendo el total real de jugadores del período.
   - `entries`: solo las filas de la página (hasta 25), con su `rank` **global**: `(page − 1) × 25 + i + 1`.
   - `me`: igual que hoy, con su **puesto real** aunque esté fuera del tope (p. ej. 4.500), más `inTop: boolean`, calculado en el servidor: `true` si su fila está dentro de las `visibleTotal` primeras de la lista. El cliente usa `inTop`, no `me.rank > cap`.
   - `page` mayor que `pages`: se devuelve la última página (con `page` = `pages`), no 400. `page` 0 o negativo: 400 `validation_error` (`@Min(1)`).
3. De dónde sale cada página y la posición real, **sin ordenar a todos por petición**:
   - **7 días:** de la lista ordenada completa de la caché de 60 s de E (`slice`); la posición real, con la búsqueda binaria de la regla 1 de E (puntaje **en vivo** del jugador, sin su entrada vieja). Si mejoró y entró al top 100, la regla 2 de E ya invalidó la caché, así que su fila de la página coincide con `me`; si mejoró sin entrar, su fila vieja (si estaba) queda fuera del top y solo cambia `me`.
   - **30 y 365 días:** de la foto diaria de F. Esta debe guardar **todos** los puntajes ordenados (o, al armarla, la posición de cada jugador en un `Map` por `userId`), no solo el top.
   - **Histórico:** sigue en vivo. Página con `skip`/`take` sobre el índice de `RANKING_ORDER` (como máximo `skip` 975, barato). Posición real con `rankOf` (`best-scores.service.ts:106-111`; ~1,5 ms con 10k, 75 ms con 1M medidos).
   - **Amigos:** en vivo (como hoy) y sin tope; se pagina la lista ya calculada (son pocos).
4. `around=me`: la página es `ceil(índice / 25)`, con `índice` = lugar (desde 1) de su fila en la lista ordenada; si `índice` es mayor que el tope, la última página del top (`pages`). Usa el **índice**, no `me.rank`, por si hubiera empates (`RANK()` da el mismo puesto a varios). En el histórico, `rankOf` da `RANK()`; sin empates totales coincide con el índice, y si quieres exactitud cuenta también los empatados que van antes en `RANKING_ORDER`.
5. País: el mismo tope (100 / 1.000) sobre la lista de cada país. En 7 días, la lista mundial de la caché filtrada en memoria (E, paso 1); en 30/365 días, la foto filtrada igual; en el histórico, el filtro `country` de la consulta en vivo, como hoy (`scopeFilter`, `:103`). En amigos, `me.inTop` es siempre `true`.

**Plan en el cliente** (`apps/client/src/screens/RankingsScreen.tsx`, `apps/client/src/api/hooks.ts:66-75`, `apps/client/src/api/types.ts`)
1. `useLeaderboard` con la página en la **clave de TanStack Query** (`['lb', scope, period, country, page ?? 'me', v.key]`). La primera carga va con `around=me` (clave `'me'`); la página que devuelve el servidor pasa a ser la página actual. Para no pedirla dos veces, guarda esa respuesta también bajo la clave de su número (`qc.setQueryData`). Ya usa `placeholderData: keepPreviousData` (`hooks.ts:73`), que evita parpadeos al cambiar de página.
   - **Ojo:** `useFetchFriendsWeek` (`hooks.ts:82-98`) comparte hoy la clave `['lb', 'friends', 'week', null, key]` con `useLeaderboard` y necesita la lista **completa** de amigos (avisos durante la partida y cercanía en la pantalla final). Debe seguir pidiendo sin `page` ni `around`; si cambias la forma de la clave de `useLeaderboard`, que esta no choque con una página ni la reciba.
2. Controles de página "Anterior" / "Siguiente" con el número de página (`2 / 4`), en español, que se vean igual en la web y en el APK.
3. Si el jugador está en la página, su fila se resalta como hoy (`isMe`).
4. Si está fuera del tope (`me.inTop === false`), al final de la **última** página: una fila "…" y debajo su fila "#4.500 · Tú", con el puesto formateado con separador de miles (`4.500`). Esa fila solo aparece para él (sale del bloque `me`, que ya es personal).
5. Si la API no devuelve `page` (API vieja), mostrar la lista como hoy, sin controles.
6. La invalidación de `'lb'` al terminar una partida (`EndPanel.tsx:110`) sigue sirviendo, porque todas las páginas comparten el prefijo.

**Cuidados**
- No cambiar la forma de la respuesta sin `page`/`around`: los APK viejos dependen de ella.
- La parte pública (las 25 filas) puede salir de la caché compartida; `me` e `isMe` siempre se calculan por petición (regla 1 de E). No guardes en caché nada que dependa del que pregunta.
- Al pasar de página, la caché de 60 s puede cambiar entre una página y otra (alguien sube y aparece en dos páginas o en ninguna). Es aceptable; documéntalo.
- La caché de E y la foto de F guardan la lista completa ordenada (E, paso 1; F, paso 2): J la necesita para paginar y para la posición real. No guardes solo el top 100.
- En 30 y 365 días, la fila "#4.500 · Tú" también sale de la foto de ayer (decisión de F).

**Verificación**
- Tests de la API:
  - `around=me` con el jugador en el puesto 37 devuelve la página 2 con su fila;
  - con el jugador en el puesto 4.500 devuelve la página 4 (#76–#100), `me.rank = 4500` y `me.inTop = false`;
  - histórico: el puesto 1.200 abre la página 40 (#976–#1.000);
  - `around=me` sin sesión, o sin puntaje en el período, devuelve la página 1;
  - `page` 0 da 400; `page` mayor que `pages` devuelve la última;
  - 7 días: el jugador mejora sin entrar al top y `me` muestra su nuevo puesto al instante; mejora y entra al top y su fila aparece en la página sin esperar los 60 s;
  - empates en el borde de una página;
  - sin `page` ni `around`, la respuesta tiene la misma forma que hoy (comparar con un snapshot de las claves y de `limit`; en 30/365 días se agrega solo `asOf`);
  - amigos sin tope y paginados.
- Playwright con viewport de celular: abre en la página del jugador; "Anterior"/"Siguiente"; la fila "…" y "#4.500 · Tú" con un usuario sintético fuera del top. Después en el emulador.

---

### G. Pool de conexiones: `statement_timeout` y tiempo de espera

**Estado: hecho (6 dic 2026) y desplegado el 7 dic 2026 UTC (API `v0.9.0` y web)** (`bccd158`).

**Problema:** `apps/api/src/prisma/prisma.service.ts:9` crea el adaptador (`@prisma/adapter-pg` 7.10.1) solo con `connectionString`, y la URL del Compose no trae parámetros (`deploy/docker-compose.yml:18`). Eso deja (confirmado en `pg-pool` 3.14.0):
- máximo 10 conexiones (`pg-pool/index.js:89`);
- cola de espera **sin límite** si no hay `connectionTimeoutMillis` (`:206-208`);
- **ningún** `statement_timeout`.

Las `$transaction` interactivas sí tienen los límites de Prisma, pero las consultas sueltas no.

**Por qué importa:** una consulta lenta (rankings, búsqueda, campo común) puede retener conexiones indefinidamente y dejar en cola a toda la API. Ver el dato medido en E.

**Plan**
1. Configurar el pool en `prisma.service.ts`:
   - `connectionTimeoutMillis` (p. ej. 5 s);
   - `statement_timeout` para las consultas de la app (p. ej. 5–10 s). `pg` 8.23.1 lo acepta directamente en la configuración (`statement_timeout`, `idle_in_transaction_session_timeout`, `query_timeout`; `pg/lib/connection-parameters.js:121-124`), y también vale `options: '-c statement_timeout=…'`. Comprueba que `PrismaPg` pase esas opciones al pool (recibe un `pg.PoolConfig`).
   - `idle_in_transaction_session_timeout`.
   - Los valores son sugerencias: justificarlos. El `statement_timeout` debe ser mayor que la consulta legítima más lenta: la foto de 365 días (F; 251 ms con 10k medidos) y el campo común (`common-field.service.ts:88`).
2. Hacerlos configurables por variable de entorno con valores por defecto sensatos, en `apps/api/src/config/app-config.ts` como las demás. Las variables de producción están en Dokploy (copia local en `deploy/.env`, que no se versiona); no meter secretos en el repo.
3. Evaluar si conviene subir `max` del pool. Postgres está con su configuración de fábrica (100 conexiones). Con una sola réplica, 10–20 está bien.
4. Asegurar que un timeout responda 503/504 limpio y no 500 genérico, y que no deje transacciones abiertas.
5. **Migraciones:** `prisma migrate deploy` corre al arrancar (`apps/api/Dockerfile:42`) con su propia conexión, tomada de `DATABASE_URL` vía `apps/api/prisma.config.ts`, no del pool de `PrismaService`. Si el timeout se configura en el pool (y **no** como parámetro en `DATABASE_URL`), no afecta a las migraciones. No lo pongas en la URL.

**Verificación**
- Test: una consulta `SELECT pg_sleep(…)` mayor que el timeout falla con el error esperado, y la conexión vuelve al pool.
- Con el pool lleno, una petición nueva falla a los N segundos en vez de esperar para siempre.

---

### H. Respaldos locales a 7 días

**Estado: hecho en Dokploy el 6 dic 2026** (autorizado por el usuario; comando y prueba en `despliegue.md`, "Respaldos" → "Retención a 7"). *Run now* el 7 dic 00:08 UTC: `OK`, 7 `.dump`, sin `parcial.tmp`.

**Problema:** la tarea programada `touched-block-respaldo` de Dokploy (Compose de la API, pestaña Schedules, servicio `tb-db`):
- corre a diario a las 07:00 UTC;
- hace `pg_dump -Fc` a `/respaldos`, un bind mount del host en `/var/backups/touched-block` (`deploy/docker-compose.yml:60-61`);
- conserva **14** copias completas (`docs/despliegue.md:237-255`).

El comando completo **vive en Dokploy, no en el repo**, y no se revisó en esta verificación. Según `docs/despliegue.md:251`, si `pg_dump` falla queda un `parcial.tmp` y los `.dump` buenos no se tocan; por eso, si el disco se llena, la tarea tampoco borra los viejos y no se recupera sola **(inferido de los docs; confírmalo leyendo el comando en Dokploy)**.

**Por qué importa:** los respaldos ocupan 6–7 veces lo que ocupa la base **(estimado)**. Son lo primero que llena el disco. El proveedor del VPS ya copia el disco entero a diario, según los docs, y eso incluye estos archivos.

**Plan**
1. Cambiar la retención de 14 a **7** en el comando de la tarea, en Dokploy. Hacerlo **solo si tienes acceso a Dokploy y el usuario lo autoriza en esa sesión**; si no, dejarle al usuario la instrucción exacta.
2. De paso, reordenar el comando para que **borre los viejos aunque falle el dump** (o antes de hacerlo, conservando al menos uno bueno), sin dejar `parcial.tmp` acumulados.
3. Actualizar `docs/despliegue.md` (§ respaldos), `docs/historia-y-decisiones.md` y `docs/pendientes.md`.

**Verificación**
- "Run now" en Dokploy: debe quedar un respaldo nuevo marcado `OK` (`pg_restore -l`) y no más de 7 archivos en `/var/backups/touched-block`.

---

### I. Documentación

**Estado: hecho (6 dic 2026) y desplegado el 7 dic 2026 UTC (API `v0.9.0` y web)** (`docs/` y `CLAUDE.md` al día; este archivo se movió a `docs/mejoras-escalabilidad.md` el 7 dic 2026).

Al terminar cada mejora, actualizar:
- **`docs/historia-y-decisiones.md`:** cada decisión con su motivo.
  - retención de 20 días;
  - fin de las filas `week`/`month`/`year` y que ya no se puede volver a una API anterior a la v0.8.0;
  - finish idempotente;
  - foto diaria de 30/365 días;
  - caché de 7 días;
  - timeouts del pool;
  - respaldos a 7.
- **`docs/api.md`:**
  - finish repetido devuelve 200 con el mismo resultado;
  - nuevo campo opcional `asOf` en `/leaderboards`;
  - parámetros `page`/`around=me` y campos `page`, `pageSize`, `pages`, `visibleTotal`, `cap` y `me.inTop` (J), y que sin ellos la respuesta conserva su forma;
  - límites: 110.000 toques y 2,5 MB en el finish (1 MB en el resto);
  - definición de 30/365 días (amigos en vivo).
- **`docs/despliegue.md`:** respaldos a 7; nuevas variables de entorno del pool.
- **`docs/pendientes.md`:** qué quedó hecho y qué queda (§5).
- **`docs/arquitectura.md`:** la caché de rankings y la limpieza.
- **`CLAUDE.md`:**
  - clave local nueva, si la hay;
  - estado, con la versión de la API y del APK;
  - mantenerlo conciso.
- **Este archivo:** al terminar, moverlo a `docs/` o marcar cada sección como hecha, con fecha.

---

## 4. Orden de ejecución recomendado

Todas las decisiones están tomadas (§2); no queda nada por preguntar antes de empezar.

**Fase 1, en paralelo** (solo API; tocan archivos distintos):
- **A** (rechazadas sin toques; 110.000 toques y 2,5 MB en el finish), en `runs.service.ts` (finish), `run-verification.ts` y `app.setup.ts`.
- **C** (`BestScore` y `daily`), en `best-scores.service.ts`, `periods.ts` y `daily.service.ts`.
- **G** (pool), en `prisma.service.ts`.

**Fase 2, en secuencia después de A y C:**
- **B** (limpieza y retención): toca `runs.service.ts` y la misma tarea de limpieza en la que se borrarán las filas `week`/`month`/`year` y `day` viejas de C. Hazlo en un solo cambio coherente.
- **D, servidor** (finish/claim atómicos e idempotentes): toca `runs.service.ts`, `best-scores.service.ts`, `daily.service.ts`, `challenges.service.ts` y `schema.prisma` (columna nueva), así que va **después** de A, B y C para no pisarse.

**Fase 3, en paralelo con la fase 2 si los subagentes no tocan los mismos archivos:**
- **E** (caché de 7 días) y **F, servidor** (foto de 30/365 días), en `leaderboards.service.ts`/`controller` y una función nueva en `periods.ts` (va después de C, que también lo toca). Comparten la infraestructura de caché: un mismo subagente, o E primero y F encima.
- La invalidación de la regla 2 de E se llama desde el finish (`runs.service.ts`), después de confirmar la transacción de D. Esa conexión se hace **después de D**, no en paralelo.

**Fase 4, en secuencia después de E y F:**
- **J, servidor** (topes y paginación): usa la lista ordenada de la caché de E y la foto de F, en `leaderboards.service.ts`/`controller`. Lo natural es que lo haga el mismo subagente de E/F, o uno después de ellos.

**Tag de la API:** una sola versión, p. ej. `v0.9.0`, con A, B, C, D (servidor), E, F (servidor), J (servidor) y G.
- Antes del tag:
  - tests (`pnpm --filter @tb/api test` y `test:e2e`);
  - revisión del `migration.sql`;
  - un respaldo manual ("Run now").
- **H** se hace en Dokploy, aparte del tag.

**Cliente (web y APK), después de desplegar la API:**
- **D, cliente** (cola persistente), **F, cliente** ("Actualizado hasta ayer") y **J, cliente** (paginación). F y J tocan `RankingsScreen.tsx` y `api/hooks.ts`/`types.ts`: mismo subagente o en secuencia.
- Lo nuevo de la API para el cliente es aditivo (el campo opcional `asOf`, la paginación opcional y el 200 en el finish repetido), así que el cliente viejo sigue funcionando con la API nueva. El cliente nuevo debe tolerar una API sin `asOf` ni paginación (lista como hoy, sin controles) y un 409 `run_already_finished` en el reenvío (por si la web se despliega antes que la API): tratarlo como "ya enviada" y sacarla de la cola.
- Push a `main` (despliega la web) y APK nuevo según `docs/despliegue.md`: subir `versionCode`/`version` y seguir el flujo Playwright → emulador → APK.

**Compatibilidad:**
Web actual y APK 0.5.x con la API v0.9.0:
- El finish repetido ahora da 200 (mejor que 409). Verifícalo con `git show 53de809:apps/client/src/components/EndPanel.tsx`.
- `period=week|month|year` sigue funcionando. 30/365 días cambian de contenido (foto hasta ayer), sin aviso en los clientes viejos. `from` cambia de valor, pero el cliente no lo lee.
- Los límites suben (110.000 toques, 2,5 MB en el finish): ningún cliente pierde nada; las partidas muy largas que hoy fallarían pasan a aceptarse.
- `/leaderboards` sin `page`/`around` conserva la forma de hoy (J); en 30/365 días de mundo y país solo se agrega `asOf` (F).
- Los APK viejos no tienen la cola (D, cliente, paso 6).
- Ya no se puede volver a una API anterior a v0.8.0 (C). Volver a v0.8.x sí funciona: lee `day`/`all` y la columna nueva de D es opcional.

**Verificación independiente:** al final de cada fase, un subagente distinto revisa el trabajo (regla del proyecto).

---

## 5. Más adelante (no ahora)

Medidos o estimados para 100.000 usuarios o más. No hacer sin pedirlo el usuario:
- **Respaldos fuera del VPS:** copiar el `pg_dump` a Cloudflare R2, desde ~1.000 usuarios. Probar una restauración.
- **Monitor externo** de `/health`. Uptime Kuma en el mismo VPS no avisa si se cae el VPS.
- **Caché de rankings compartida** con varias réplicas: Redis, o pub/sub para la invalidación de la regla 2 de la mejora E.
- **Caché de borde en Cloudflare** de las respuestas públicas, una vez separadas de la parte `me`.
- **Infraestructura:**
  - varias réplicas de la API con balanceador y despliegue sin corte;
  - migraciones en un paso aparte;
  - base en su propio servidor con réplica;
  - rankings precalculados en tabla.
- **Búsqueda de usuarios** (`users.service.ts:236`, `strpos(translate(...))` que recorre `User`): columna normalizada con índice `pg_trgm`. Medido: 4 ms con 10k usuarios y 152 ms con 1M.
- **Campo común** (`common-field.service.ts:88`): recorre `Run` una vez por hora. Medido: ~1,1 s con 100k usuarios; con 1M, ~11 s **(estimado)**. Calcularlo con una muestra o una vez al día.
- **Límite de peticiones compartido** (Redis o regla de Cloudflare). Hoy es por IP, por endpoint y en memoria (`app.module.ts:21`); los jugadores tras CGNAT comparten cupo.
- **`GET /daily`:** varios `count` por posición (`daily.service.ts:177-185`, `:238-334`). Medido: 6,5 ms con 1M usuarios.
- **Rendimiento de la landing:** el Worker con `run_worker_first: true` consume la cuota gratuita de 100.000 peticiones al día.
- **Límites de recursos (CPU y RAM)** de los contenedores del VPS, que hoy no tienen ninguno.

---

## 6. Verificación global

1. API:
   - `pnpm --filter @tb/engine build`;
   - `pnpm --filter @tb/api test`;
   - `pnpm --filter @tb/api test:e2e`, con Postgres de desarrollo en el puerto 5434 (`docker compose -f apps/api/docker-compose.yml up -d --wait`).
2. Cliente: `pnpm --filter @tb/client exec tsc --noEmit`, sus tests, y `expo export -p web`.
3. **Medición antes y después**, en un **Postgres 17 desechable** (contenedor con nombre y puerto propios, **no** la base de desarrollo ni producción), con datos sintéticos de 10k y 100k usuarios:
   - finish/s por HTTP;
   - conexiones nuevas por finish;
   - req/s del ranking de 7 días;
   - tiempo de la foto de 30/365 días.
   - Los scripts usados en el análisis están en `C:\Users\sukus\AppData\Local\Temp\claude\02dce7775ff9f12d\e30db840-7699-4c1e-b2cf-d20fadcc37fa\scratchpad\api` (por ejemplo `l1k.txt`/`l100k.txt` con resultados). **Es una carpeta temporal y puede haberse borrado.** Si no existe, rehacer los scripts y guardarlos en un lugar durable si el usuario lo pide.
   - Borrar el contenedor al terminar.
   - **Resultados (6 dic 2026)**, en el notebook del usuario (i7-11370H), Postgres 17 desechable y datos sintéticos, con el mismo script antes y después. Los tiempos sirven para comparar, no son los del VPS. "En caliente" = con la lista o la foto ya en memoria; "en frío" = la pasada incluye calcularla.

     | Medida | 10k antes | 10k después | 100k antes | 100k después |
     |---|---|---|---|---|
     | Finish por HTTP | 27,1 req/s (p50 826 ms) | **115,1 req/s** (p50 166 ms) | 26,0 req/s | **100,8 req/s** |
     | CPU por finish, API / Postgres | 37 / 157 ms | **10,3 / 12,2 ms** | 39 / 180 ms | **10,9 / 32,5 ms** |
     | Conexiones nuevas a Postgres por finish | 7,25 | **0** | 7,45 | **0** |
     | Errores de clave única por finish | 7,25 | **0** | 7,45 | **0** |
     | Transacciones por finish | 36,8 | **7,0** | — | — |
     | `GET` 7 días, mundo | 198 req/s | **521 req/s** | 10,4 req/s | **81 req/s** (incluye una recarga de la lista) |
     | `GET` 7 días, país | 248 req/s | **525 req/s** | 12,5 req/s | **432 req/s** |
     | `GET` 30 días, mundo | 123 req/s | **702 req/s** (en caliente) | 7,3 req/s | **695 req/s** en caliente (59 en frío) |
     | `GET` 365 días, mundo | 20,4 req/s | **631 req/s** en caliente (268 en frío) | 0,7 req/s | **792 req/s** en caliente (9,4 en frío) |
     | `/me` con 20 rankings de 365 días en paralelo, p50 | 722 ms | **43 ms** | 14,1 s | **44 ms** |
     | SQL del ranking de 365 días | 336 ms (`windowBoard`, en cada petición) | 206 ms (foto, una vez al día) | 3,8 s | 2,3 s (una vez al día) |
     | SQL del ranking de 30 días | 41 ms | 34 ms (una vez al día) | 673 ms | 515 ms (una vez al día) |
     | SQL de la lista completa de 7 días | — | 31 ms (una vez cada 60 s) | — | 460 ms (cada 60 s, o cuando un récord entra al top 100) |

4. **Nunca** hacer pruebas de carga contra producción.
5. Navegador: Playwright con viewport de celular.
   - Terminar una partida con cuenta (API con `AUTH_DEV_FAKE=1` y cliente con `EXPO_PUBLIC_AUTH_DEV_FAKE=1`).
   - Cortar la red y comprobar la cola.
   - Ver los rankings: 7 días sin aviso; 30 y 365 días con "Actualizado hasta ayer" (amigos sin aviso).
   - Paginación: abre en la página del jugador; con un jugador fuera del top, última página, "…" y "#4.500 · Tú".
   - Después, en el emulador `Pixel_Mi_Device` y el APK de release.
6. Después del tag, revisar en Dokploy:
   - los logs de la API: la limpieza corre y no hay errores de clave duplicada en Postgres;
   - el uso de disco.
