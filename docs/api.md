# API de Touched Block

> **Versión descrita**: API `v0.8.0` (reglas v6), en producción desde el 1 dic 2026. Publicación y reinicio de datos: `despliegue.md`, sección 8.

NestJS + Prisma + PostgreSQL. Todas las peticiones y respuestas son JSON (`Content-Type: application/json`). Las fechas van en ISO 8601 UTC (`"2026-11-09T14:13:54.449Z"`). Los mensajes de error (`message`) vienen en español y se pueden mostrar tal cual al usuario.

- **Local**: `http://localhost:3000` (ver "Desarrollo local" al final).
- **Producción**: `https://api.<dominio>` (variable `EXPO_PUBLIC_API_URL` del cliente).

## Sesión

- `accessToken`: JWT HS256 que dura **15 min** (`accessTokenExpiresIn: 900`). Se manda en cada petición como `Authorization: Bearer <accessToken>`. Guardarlo solo en memoria.
- `refreshToken`: token opaco que dura **60 días**. Guardarlo en `localStorage` (web) o `expo-secure-store` (nativo). **Rota en cada uso y sirve una sola vez**. Por eso el cliente debe serializar los refresh: una sola petición `/auth/refresh` en vuelo y las demás esperan su resultado. Si dos pestañas lo usan a la vez, una recibe `401 invalid_refresh_token` y debe volver a leer el token del almacenamiento o pedir un nuevo inicio de sesión.
- Ante un `401` con `code` `invalid_access_token`, el cliente llama a `/auth/refresh` y reintenta una vez. Si el refresh también falla, borra la sesión y sigue como invitado.

Las rutas son de tres tipos:

| Tipo | Sin `Authorization` | Con `Authorization` inválido o vencido |
|---|---|---|
| **Pública** | OK | se ignora |
| **Sesión opcional** | OK, como invitado | `401 invalid_access_token` (no se degrada a invitado en silencio) |
| **Requiere sesión** | `401 unauthorized` | `401 invalid_access_token` |

## Formato de error

Todas las respuestas de error tienen la misma forma:

```json
{ "statusCode": 409, "code": "username_taken", "message": "Ese nombre de usuario ya está tomado." }
```

Los errores de validación del cuerpo o de la query agregan `fields`. `problems` lista las reglas de class-validator que no se cumplieron:

```json
{
  "statusCode": 400,
  "code": "validation_error",
  "message": "Datos inválidos.",
  "fields": [{ "field": "fieldW", "problems": ["min"] }]
}
```

No se aceptan propiedades extra en los cuerpos: devuelven `400 validation_error` con `problems: ["whitelistValidation"]`.

### Códigos de error

| HTTP | `code` | Cuándo |
|---|---|---|
| 400 | `validation_error` | Cuerpo o query inválidos (incluye `fields`) |
| 400 | `bad_request` | JSON mal formado |
| 400 | `invalid_username` | El nombre no cumple las reglas (el `message` dice cuál) |
| 400 | `invalid_country` | Código de país inexistente |
| 400 | `country_required` | Ranking de país sin `country` y sin país en el perfil |
| 400 | `daily_date_invalid` | Fecha del reto diario mal formada, ausente o que ninguna zona horaria real tiene en este momento (ver "Reto diario") |
| 400 | `invalid_date` | `GET /missions` con una fecha mal formada o que ninguna zona horaria real tiene en este momento |
| 400 | `inviter_self` | Ponerse a uno mismo como quien te invitó |
| 400 | `follow_self` | Seguirse a uno mismo |
| 400 | `invalid_user_id` | `:userId` no es un UUID |
| 400 | `report_self` | Reportarse a uno mismo |
| 400 | `block_self` | Bloquearse a uno mismo (solo `POST /users/:username/block`) |
| 400 | `invalid_id` | `/admin/reports/:id/resolve` con un id que no es UUID |
| 400 | `same_username` | `/admin/users/:username/rename` con el mismo nombre que ya tiene |
| 401 | `unauthorized` | Falta la sesión |
| 401 | `invalid_access_token` | JWT inválido o vencido, o la cuenta ya no existe |
| 401 | `invalid_refresh_token` | Refresh token inválido, vencido, revocado o ya usado |
| 401 | `invalid_provider_token` | No se pudo verificar el token de Google o de Apple |
| 403 | `not_your_run` | Terminar la partida de otro usuario |
| 403 | `invalid_claim_token` | Falta el `claimToken` o no corresponde |
| 403 | `follow_blocked` | Seguir a alguien que te bloqueó |
| 404 | `not_found` | Ruta inexistente |
| 404 | `user_not_found` | Usuario inexistente |
| 404 | `run_not_found` | Partida inexistente (o id que no es UUID) |
| 404 | `challenge_not_found` | Reto inexistente (o código sin la forma de un código) |
| 404 | `report_not_found` | Reporte inexistente (`/admin/reports/:id/resolve`) |
| 409 | `client_outdated` | `POST /runs` en modo `duel` o `daily` sin `rulesVersion` o con una distinta de la actual ("Actualiza Touched Block para jugar el reto."). No crea nada ni gasta intento |
| 409 | `username_taken` | Nombre de usuario tomado |
| 409 | `country_change_too_soon` | Cambio de país antes de 30 días (incluye `nextCountryChangeAt`) |
| 409 | `inviter_already_set` | Ya se indicó quién te invitó |
| 409 | `user_blocked` | Seguir a alguien que bloqueaste (primero hay que desbloquearlo) |
| 409 | `already_reported` | Ya reportaste a ese jugador hoy (UTC) |
| 409 | `run_already_finished` | La partida ya se había terminado: la terminó otro, o la terminó una API anterior a la `v0.9.0` (sin resultado guardado). Desde la `v0.9.0`, el mismo dueño que repite el finish recibe `200` con el mismo resultado (ver "Idempotencia") |
| 409 | `run_already_claimed` | La partida de invitado ya tiene otro dueño (sin datos de la partida), o la reclamó esta misma cuenta con una API anterior a la `v0.9.0`. La misma cuenta que repite el reclamo recibe `200` |
| 409 | `run_not_finished` | Reclamar una partida que no se ha terminado |
| 409 | `run_not_valid` | Reclamar una partida rechazada |
| 409 | `daily_attempts_exhausted` | Ya se gastaron los 3 intentos del reto diario de esa fecha (al empezar), o se quiere reclamar una partida diaria de invitado cuando la cuenta ya empezó el reto de esa fecha |
| 409 | `username_generation_failed` | No se pudo generar un nombre libre (muy improbable; reintentar) |
| 410 | `claim_expired` | Pasó más de 1 h desde que terminó la partida de invitado |
| 410 | `challenge_expired` | Unirse a un reto vencido (30 días) o creado con otra versión de reglas |
| 413 | `payload_too_large` | Cuerpo de más de 1 MB; en `POST /runs/:id/finish` con `Content-Type: application/json`, de más de 2,5 MB (desde la `v0.9.0`). Lleva las cabeceras CORS, así que el navegador puede leerlo |
| 429 | `too_many_requests` | Límite de peticiones (ver abajo) |
| 500 | `internal_error` | Error inesperado |
| 503 | `provider_unavailable` | Login con un proveedor sin configurar (por ejemplo, Apple sin `APPLE_AUDIENCES`) |
| 503 | `db_unavailable` | `/health` sin base de datos ("La base de datos no responde."). Desde la `v0.9.0`, también cualquier ruta cuando la base está sobrecargada: una consulta pasó `DB_STATEMENT_TIMEOUT_MS`, no hubo conexión libre en `DB_CONNECTION_TIMEOUT_MS` o una transacción no pudo empezar ("El servidor está ocupado. Inténtalo de nuevo."). Se puede reintentar |

### Límite de peticiones (por IP)

General: 120 por minuto (`THROTTLE_LIMIT`). Límites por ruta:

| Ruta | Límite por minuto |
|---|---|
| `/auth/google`, `/auth/apple`, `POST /auth/apple/notifications`, `/auth/logout` | 20 |
| `/auth/refresh` | 30 |
| `POST /runs`, `POST /runs/:id/finish` | 30 |
| `POST /runs/:id/claim` | 20 |
| `/users/check-username`, `/users/search` | 60 |
| `POST /users/:username/report` | 10 |
| `POST`/`DELETE /users/:username/block` | 30 |
| `/admin/*` | 30 |

`/health` no tiene límite. `GET /challenges/:code`, `GET /daily`, `GET /daily/leaderboard` y `GET /missions` usan el límite general.

---

## Objetos comunes

### `Me` (usuario con sesión)

```json
{
  "id": "6f1c2a7e-6a53-4c43-9d43-3f5d3b2a9c10",
  "username": "sebastian.sanhueza",
  "country": "CL",
  "countryChangedAt": null,
  "nextCountryChangeAt": null,
  "invitedBy": { "id": "0b6e…", "username": "pepa" },
  "invitedCount": 2,
  "maxLives": 7,
  "followingCount": 3,
  "followersCount": 5,
  "createdAt": "2026-11-09T14:13:54.449Z",
  "stats": {
    "bestTicks": 16920,
    "bestStreak": 31,
    "totalKilled": 1245,
    "totalRuns": 58,
    "bonusXp": 90,
    "bestDailyPct": 72,
    "dailyStreakBest": 6
  },
  "tier": { "tier": "bronce", "step": 1 }
}
```

- `country`: ISO 3166-1 alfa-2 en mayúsculas, o `null`.
- `countryChangedAt`: último cambio manual de país. Es `null` si nunca lo cambió, y entonces el primer cambio es libre.
- `nextCountryChangeAt`: desde cuándo puede volver a cambiarlo. Es `null` si ya puede.
- `invitedBy`: es `null` si todavía no indicó quién lo invitó.
- `maxLives`: corazones con que juega, `min(5 + invitedCount, 8)`.
- `stats`: estadísticas del jugador (objeto `Stats`, abajo). Siempre viene; con ceros si todavía no jugó.
- `tier`: su insignia (`TierRef`, abajo), o `null` si todavía no tiene ninguna (su mejor partida normal dura menos de 20 s, o no jugó).

`stats` y `tier` también vienen en `user` de las respuestas de login (`LoginResponse`).

### `Stats` (estadísticas del jugador)

| Campo | Tipo | Qué es |
|---|---|---|
| `bestTicks` | number | Duración, en ticks (60 por segundo), de su partida más larga **de modo normal sin modificadores**. Define la insignia |
| `bestStreak` | number | Mejor racha en una partida **de modo normal sin modificadores** |
| `totalKilled` | number | Bloques destruidos en todas sus partidas válidas (todos los modos) |
| `totalRuns` | number | Partidas válidas (todos los modos) |
| `bonusXp` | number | Bloques extra para el nivel ganados con misiones del día |
| `bestDailyPct` | number \| null | Mejor "mejor que el N %" en un reto diario. `null` si nunca se registró uno. Se guarda al leer `GET /daily`, solo para días que ya cerraron (ver ahí); en un día con menos de 10 jugadores se guarda 0 (solo cuenta como participación) |
| `dailyStreakBest` | number | Mejor racha de días seguidos jugando el reto diario (`dailyStreak` del motor) |

Las partidas de reto (`duel`, `daily`) y las que tienen modificadores **no** suben `bestTicks` ni `bestStreak` (decisión D6); sí suman a `totalKilled` y `totalRuns`. Las partidas rechazadas no cuentan.

Las cuentas que ya existían al publicar la fase 2 recibieron sus totales de las partidas válidas guardadas (relleno de la migración). Su `bestStreak` parte en 0 hasta que se corre el script de relleno de rachas (ver [`despliegue.md`](despliegue.md)).

### `TierRef` (insignia)

```json
{ "tier": "madera", "step": 2 }
```

- `tier`: `"madera"`, `"bronce"`, `"plata"`, `"oro"` o `"diamante"`.
- `step`: 1, 2 o 3 en madera; siempre 1 en las demás. Desde la v6 `madera` 1, 2 y 3 se llaman Papel, Cartón y Madera (los valores de la API no cambian).
- Se calcula con `tierRefForTicks(stats.bestTicks)` del motor (umbrales en `TIERS`); no se guarda. Es `null` cuando la mejor partida normal dura menos de 20 s o no hay partidas válidas.

### `GameMods` (modificadores de una partida)

```json
{ "startAt": 140, "only": "mul", "lives": 3, "noRed": true }
```

Todos opcionales. Es el tipo `GameMods` del motor y se pasa tal cual a `createGame({ …, mods })`. En la API vale `null` cuando la partida no tiene modificadores (todas las normales y los retos a un amigo).

### `LoginResponse`

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs…",
  "accessTokenExpiresIn": 900,
  "refreshToken": "q8V3w…(43 caracteres)",
  "refreshTokenExpiresAt": "2027-01-08T14:13:54.449Z",
  "isNew": true,
  "user": { "…": "Me" }
}
```

`isNew` es `true` solo cuando la cuenta se creó en este inicio de sesión. El cliente puede aprovecharlo para ofrecer cambiar el nombre generado.

### Reglas del nombre de usuario

- Entre 3 y 20 caracteres.
- Solo `a-z`, `0-9`, `.` y `_`.
- No puede empezar ni terminar con `.`, ni tener `..`.
- Hay algunos nombres reservados (`admin`, `soporte`, `invitado`…).
- **Filtro** (guía 1.2 de Apple; `src/users/username-filter.ts`): no se aceptan groserías, insultos ni términos de odio (español con chilenismos, e inglés) ni nombres que se hagan pasar por el juego, su equipo o una marca (`touchedblock`, `admin`, `moderador`, `soporte`, `oficial`, `apple`, `google`…). Antes de comparar se quitan tildes y separadores y se deshacen sustituciones típicas (0→o, 1→i/l, 3→e, 4→a, 5→s, 7→t, @→a, $→s) y letras repetidas. Las palabras cortas o con otros significados solo cuentan como palabra completa (`computadora`, `vergara`, `badminton` y `pineapple` pasan). Rige al crear la cuenta (el nombre generado lo cumple), en `PATCH /me`, en `check-username` y en el cambio forzado de `/admin`. Los nombres que ya existían no se cambian solos: `scripts/check-usernames.mjs` los lista (docs/despliegue.md, "Moderación"). Error: `400 invalid_username` con un `message` que dice si es por groserías o por suplantación.
- Al recibirlo se recortan los espacios, se quita una `@` inicial y se pasa a minúsculas, así que `@Pepa` equivale a `pepa`. Es único sin distinguir mayúsculas.
- Al registrarse se genera a partir del nombre de Google: "Sebastián Sanhueza" → `sebastian.sanhueza`. Si ese nombre está tomado, se agregan dígitos: `sebastian.sanhueza42`.

---

## Salud

### `GET /health` (pública)

`200`:

```json
{ "status": "ok", "db": "ok", "rulesVersion": 6, "version": "v0.9.0", "features": ["moderation", "leaderboardPages"], "time": "2026-11-09T14:13:54.353Z" }
```

`features` lista funciones opcionales de esta versión de la API (desde la versión con moderación; v0.4.0 no lo manda). La web se publica antes que la API, así que el cliente solo muestra lo que depende de ellas si aparecen aquí: con `moderation`, el menú para reportar y bloquear. Con `leaderboardPages` (desde la `v0.9.0`), `GET /leaderboards` acepta `page` y `around=me`; el cliente solo los manda si lo ve, porque una API anterior responde `400` a los parámetros que no conoce.

`503 db_unavailable` si la base no responde. Lo usan el `HEALTHCHECK` de Docker y Dokploy.

---

## Auth

### `POST /auth/google` (pública)

```json
{ "idToken": "<credential de Google Identity Services>", "country": "CL" }
```

- `idToken`: el JWT que entrega Google Identity Services (`credential`). Se verifica contra `GOOGLE_CLIENT_IDS`.
- `country` (opcional): región del navegador (`new Intl.Locale(navigator.language).region`). Solo se usa al **crear** la cuenta. Si no es un código ISO válido, se ignora y queda `null`.

`200` → `LoginResponse`. Errores: `401 invalid_provider_token`, `503 provider_unavailable`, `400 validation_error`.

**Login de desarrollo**: con `AUTH_DEV_FAKE=1` y `NODE_ENV` distinto de `production`, también acepta `idToken` con la forma `dev:<sub>:<nombre>` (`<sub>`: `a-z0-9_.-`, hasta 64 caracteres; `<nombre>`: hasta 60), sin hablar con Google. La identidad queda como `google` / `dev:<sub>`, así que el mismo `<sub>` vuelve a la misma cuenta. Sirve para probar el login de punta a punta en local (el cliente muestra "Entrar (dev)" con `EXPO_PUBLIC_AUTH_DEV_FAKE=1`). En producción esa variable se ignora y el token se verifica con Google como siempre.

### `POST /auth/apple` (pública; la usan la app iOS y la web)

```json
{ "identityToken": "<JWT de Sign in with Apple>", "authorizationCode": "c1a2b3…", "fullName": "Ana Pérez", "redirectUri": "https://web.touchedblock.app/", "country": "CL" }
```

- `identityToken`: se verifica con las claves públicas de Apple (`iss` = `https://appleid.apple.com`, `aud` en `APPLE_AUDIENCES`). En la app iOS `aud` es el bundle ID (`app.touchedblock`); en la web (Sign in with Apple JS), el Services ID (`app.touchedblock.web`). El correo puede ser de reenvío privado (`…@privaterelay.appleid.com`); se acepta igual.
- `authorizationCode` (opcional, desde el 18 nov 2026; hasta 1024 caracteres): código de un solo uso (vence en 5 min). La API lo canjea en `https://appleid.apple.com/auth/token` por el refresh token de Apple y lo guarda **cifrado** en la identidad (nunca sale en una respuesta), para revocarlo al eliminar la cuenta (`DELETE /me`). El canje y la revocación usan como `client_id` el `aud` del `identityToken` (bundle ID o Services ID), que se guarda cifrado junto al token; los tokens guardados sin él (antes del 18 nov 2026, solo iOS) usan `APPLE_CLIENT_ID`. Si faltan las variables de revocación o Apple rechaza el código, el login responde igual y queda un aviso en el log. **Una API anterior a este campo responde `400 validation_error`** si se manda.
- `redirectUri` (opcional, desde el 18 nov 2026; solo web): el `redirectURI` de la autorización (`https://…`, hasta 512 caracteres). Apple exige el mismo `redirect_uri` al canjear el código; la app iOS no lo manda. Otro esquema que no sea `https` → `400 validation_error`. **La API `v0.4.0` responde `400 validation_error`** si se manda.
- `fullName` (opcional, hasta 100): Apple solo lo entrega en el primer inicio de sesión. Se usa al crear la cuenta. En una cuenta existente nunca reemplaza ni borra el nombre guardado: solo lo completa si estaba vacío (reintento del cliente tras un primer intento fallido).
- Requiere `APPLE_AUDIENCES`. Sin esa variable responde `503 provider_unavailable`.

`200` → `LoginResponse`.

### `POST /auth/apple/notifications` (pública; la llama Apple)

Notificaciones servidor a servidor de Sign in with Apple (se configura la URL `https://api.touchedblock.app/auth/apple/notifications` en Apple Developer).

```json
{ "payload": "<JWT firmado por Apple>" }
```

- El JWT se verifica como el `identityToken` (JWKS de Apple, `iss`, `aud` en `APPLE_AUDIENCES`). Su claim `events` trae `{ "type", "sub", … }`.
- `consent-revoked` (la persona dejó de usar su Apple ID con la app) y `account-delete` / `account-deleted` (borró su Apple ID; la documentación de Apple usa los dos nombres): se elimina la cuenta de esa identidad, igual que `DELETE /me` pero sin volver a revocar en Apple. `email-disabled` / `email-enabled` y otros tipos se ignoran.
- Se ignora un aviso cuyo `event_time` sea anterior a la fecha de creación de la identidad (desde el 19 nov 2026): así un reintento viejo de Apple no borra una cuenta nueva creada después con el mismo Apple ID.
- `200 { "ok": true }`, también si la cuenta ya no existe o el aviso se ignora. Límite: 20 por minuto (el del controlador de auth). Errores: `401 invalid_provider_token` (firma o audiencia inválida), `503 provider_unavailable` (sin `APPLE_AUDIENCES`), `400 validation_error`.

### `POST /auth/refresh` (pública)

```json
{ "refreshToken": "q8V3w…" }
```

`200` → `LoginResponse`, con un `refreshToken` **nuevo** e `isNew: false`. El anterior queda revocado. Error: `401 invalid_refresh_token`.

### `POST /auth/logout` (pública)

```json
{ "refreshToken": "q8V3w…" }
```

`204` sin cuerpo. Revoca ese refresh token. El access token sigue siendo válido hasta que vence (15 min máx.), así que el cliente debe descartarlo.

---

## Usuarios

### `GET /me` (requiere sesión)

`200` → `Me`.

### `PATCH /me` (requiere sesión)

```json
{ "username": "pepa_99", "country": "AR" }
```

Ambos campos son opcionales. Enviar el mismo valor que ya tiene no hace nada.

- **País**: el primer cambio manual es libre; después, uno cada **30 días**. Al cambiarlo, se mueven a ese país todos los récords del usuario, así que el usuario aparece en el ranking del país nuevo.

`200` → `Me` actualizado. Errores:

- `400 invalid_username`, con el motivo en `message`.
- `409 username_taken`.
- `400 invalid_country`.
- `409 country_change_too_soon`:

  ```json
  { "statusCode": 409, "code": "country_change_too_soon", "message": "Solo puedes cambiar de país una vez cada 30 días.", "nextCountryChangeAt": "2026-12-09T14:13:54.449Z" }
  ```

### `DELETE /me` (requiere sesión)

`204`. Borra la cuenta con sus identidades, sesiones, partidas, récords, seguimientos, estadísticas, resultados de retos a un amigo y del reto diario, y premios de misiones. Quienes la tenían como "quién me invitó" quedan con `invitedBy: null`. Los retos que creó siguen existiendo (sin creador), con los resultados de los demás.

Si la cuenta entró con **Apple** y hay un refresh token de Apple guardado, antes de borrar se revoca en `https://appleid.apple.com/auth/revoke` (`token_type_hint=refresh_token`; guía 5.1.1(v) de Apple). Si Apple falla o faltan las variables de revocación, se registra en el log y la cuenta se borra igual.

### `GET /users/check-username?u=Pepa` (sesión opcional)

`200`:

```json
{ "username": "pepa", "valid": true, "available": false, "message": "Ese nombre de usuario ya está tomado." }
```

- `username` es el valor normalizado.
- Si el nombre no es válido, responde `valid: false`, `available: false` y el motivo en `message`.
- Con sesión, el nombre propio aparece como `available: true`.
- `message` solo viene cuando `valid` o `available` es `false`.

### `GET /users/search?q=pe` (sesión opcional)

Busca el texto en **cualquier parte** del nombre de usuario. Antes de comparar, `q` se pasa a minúsculas, se le quitan las tildes y se deja solo con letras y números; del usuario se ignoran los puntos y guiones bajos (`"Sebastián S"` encuentra a `sebastian.sanhueza`). Devuelve hasta 20 resultados: primero los que **empiezan** con el texto y después el resto, cada grupo en orden alfabético.

`200`:

```json
{ "users": [{ "id": "…", "username": "pepa", "country": "CL", "isFollowing": true }] }
```

`isFollowing` solo viene con sesión. Con sesión no aparecen los jugadores con un bloqueo contigo (en cualquier sentido). Si `q` queda vacío después de normalizarlo, o nadie calza, responde `{ "users": [] }`.

### `GET /users/:username` (sesión opcional; perfil público)

`200`:

```json
{
  "id": "…",
  "username": "pepa",
  "country": "CL",
  "tier": { "tier": "plata", "step": 1 },
  "best": { "killed": 42, "missed": 3, "achievedAt": "2026-11-09T14:13:54.449Z" },
  "invitedCount": 2,
  "followersCount": 5,
  "followingCount": 3,
  "createdAt": "2026-11-01T10:00:00.000Z",
  "achievements": { "racha": 57, "partidas": 212, "diasReto": 3, "mejorReto": null },
  "isMe": false,
  "isFollowing": true,
  "isBlocked": false
}
```

- `tier` es su insignia (`TierRef`), o `null` si todavía no tiene (menos de 20 s o sin partidas válidas). La insignia es pública.
- `best` es el récord histórico con la versión de reglas actual, o `null`.
- `achievements` (desde `v0.8.0`): el valor **crudo** de cada logro: `racha` (`stats.bestStreak`), `partidas` (`stats.totalRuns`), `diasReto` (`stats.dailyStreakBest`) y `mejorReto` (`stats.bestDailyPct`; `null` si nunca participó en un reto diario). El nivel (Papel … Diamante) lo calcula el cliente con `achievementLevel` del motor, igual que en la Colección propia. No se expone ninguna otra estadística, ni la fecha de cada logro (no se guarda). Una API anterior no lo manda y el cliente oculta la sección.
- `isMe`, `isFollowing` e `isBlocked` (lo bloqueé) solo vienen con sesión.
- Si ese usuario **te bloqueó**, responde `404 user_not_found` como si no existiera.

Error: `404 user_not_found`.

---

## Social

### `POST /me/inviter` (requiere sesión): "¿Quién te invitó?"

```json
{ "username": "@pepa" }
```

- Se puede indicar **una sola vez** y nunca a uno mismo.
- Ambos usuarios quedan siguiéndose mutuamente.
- Quien invitó gana un corazón, hasta un máximo de 8.
- Si hay un bloqueo entre los dos, el corazón se da igual pero no se crean los seguimientos.

`200`:

```json
{ "inviter": { "id": "…", "username": "pepa" }, "inviterInvitedCount": 3, "inviterMaxLives": 8 }
```

Errores: `404 user_not_found`, `400 inviter_self`, `409 inviter_already_set`.

### `POST /follows/:userId` (requiere sesión)

`204`. Es idempotente: seguir de nuevo a alguien no da error. Errores: `400 follow_self`, `400 invalid_user_id`, `404 user_not_found`, `409 user_blocked` (lo bloqueaste), `403 follow_blocked` (te bloqueó).

### `DELETE /follows/:userId` (requiere sesión)

`204`. Es idempotente.

### `GET /me/following` y `GET /me/followers` (requieren sesión)

`200`:

```json
{ "users": [{ "id": "…", "username": "pepa", "country": "CL", "followedAt": "2026-11-09T14:13:54.449Z" }] }
```

Ordenados del más reciente al más antiguo.

---

## Moderación (guía 1.2 de Apple)

Reportar y bloquear jugadores. En el cliente no se ve por defecto: en las filas de los rankings y en el perfil público aparece un botón "⋯" al pasar el mouse, o el menú se abre con un toque sostenido (~500 ms; también en la web táctil). Solo se muestra si `GET /health` trae `features: ["moderation"]`. Plazo de revisión de los reportes: **24 horas** (docs/despliegue.md, "Moderación").

### `POST /users/:username/report` (requiere sesión)

```json
{ "reason": "offensive_name", "details": "texto opcional" }
```

- `reason`: `offensive_name` (nombre ofensivo), `impersonation` (suplantación) u `other`.
- `details`: opcional, hasta 200 caracteres.
- Un reporte por reportante, reportado y día (UTC). Queda `pending` en la tabla `Report` (no hay aviso por correo).
- Retención: la limpieza periódica de la API (la misma que borra partidas y sesiones vencidas, `CLEANUP_INTERVAL_MS`) borra los reportes 1 año después de creados (`REPORT_RETENTION_DAYS = 365`). Si se elimina la cuenta del reportante o del reportado, el reporte queda desvinculado de ella (`reporter`/`reported` null) y se conserva hasta cumplir el año, con el nombre de usuario de ese momento, el motivo, el comentario, el estado, la resolución y las fechas. Los bloqueos se borran junto con la cuenta.
- Efecto secundario: si la API tiene `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID`, manda un aviso por Telegram al dueño (usuario reportado, motivo, comentario escapado, pendientes de ese usuario y en total, hora). No se espera ni cambia la respuesta: si Telegram falla o tarda, el reporte se crea igual. Como mucho un aviso por usuario reportado cada 10 min (los demás se suman al siguiente). No incluye quién reportó. Detalle en `docs/despliegue.md`, sección 7, "Avisos por Telegram".

`201`: `{ "id": "…", "status": "pending", "reviewWithinHours": 24 }`

Errores: `400 validation_error`, `400 report_self`, `404 user_not_found`, `409 already_reported`. Límite: 10 por minuto.

### `POST /users/:username/block` y `DELETE /users/:username/block` (requieren sesión)

`204`, idempotentes. Al bloquear se borran los seguimientos entre los dos (en ambos sentidos). Mientras dure el bloqueo:

- ninguno puede seguir al otro (`409 user_blocked` / `403 follow_blocked`);
- no se ven en `GET /users/search` ni en los rankings de amigos (general y reto diario) del otro;
- quien fue bloqueado recibe `404 user_not_found` al pedir el perfil de quien lo bloqueó.

Desbloquear no recrea los seguimientos. Los rankings mundial y de país no cambian. Los perfiles son públicos: sin sesión cualquiera puede ver el perfil de quien te bloqueó (y el tuyo). Errores: `POST`: `400 block_self`, `404 user_not_found`; `DELETE`: `404 user_not_found` (desbloquearse a uno mismo no da error: responde `204` sin hacer nada).

### `GET /me/blocks` (requiere sesión)

`200`: `{ "users": [{ "id": "…", "username": "pepa", "country": "CL", "blockedAt": "…" }] }`, del más reciente al más antiguo.

### Endpoints del dueño: `/admin/*`

Protegidos con la cabecera `X-Admin-Token: <ADMIN_TOKEN>` (comparada en tiempo constante). Si `ADMIN_TOKEN` no está configurada **o el token no coincide**, responden `404 not_found`, como si no existieran. Un token de sesión de jugador no sirve. Límite: 30 por minuto. Lo mismo desde la línea de comandos: `scripts/moderation.mjs` (docs/despliegue.md).

- `GET /admin/reports?status=pending|resolved|dismissed|all&limit=100`: `{ "pending": 3, "overdue": 0, "reports": [{ "id", "status", "reason", "details", "reportedUsername", "reported": { "id", "username" } | null, "reporter": { "id", "username" } | null, "createdAt", "ageHours", "resolvedAt", "resolution" }] }`. Los pendientes van del más antiguo al más nuevo; `overdue` = pendientes de más de 24 h. `reportedUsername` es el nombre al reportarlo; `reported` es null si la cuenta ya no existe.
- `POST /admin/reports/:id/resolve` con `{ "status": "resolved" | "dismissed", "resolution": "texto" }` (ambos opcionales; por defecto `resolved`): `200 { id, status, resolution, resolvedAt }`. Errores: `400 invalid_id`, `404 report_not_found`.
- `POST /admin/users/:username/rename` con `{ "username": "nuevo" }` o `{}` (nombre automático `jugadorNNNN`): `200 { "from", "to", "resolvedReports", "dryRun": false }`. El nombre nuevo debe cumplir las reglas y el filtro. Cierra los reportes pendientes contra ese usuario. Errores: `400 invalid_username`, `400 same_username`, `404 user_not_found`, `409 username_taken`.
- `DELETE /admin/users/:username`: elimina la cuenta igual que `DELETE /me` (incluida la revocación de Apple) y cierra sus reportes pendientes: `200 { "deleted": "pepa", "resolvedReports": 1 }`. Los reportes quedan con `reported: null`.

---

## Partidas

### Flujo

1. **Antes de empezar a jugar**, el cliente llama `POST /runs` con el tamaño lógico del campo (y el modo, si es un reto). Recibe `seed`, `maxLives`, `fieldW`, `fieldH` y `mods`, y crea el juego con **exactamente esos valores de la respuesta**: `createGame({ seed, maxLives, fieldW, fieldH, mods })`. El servidor compara la duración simulada con el tiempo real transcurrido desde `POST /runs`, así que la partida no puede empezar antes de esa llamada.
2. Durante la partida guarda cada toque como `[tick, x, y]`, donde `tick` es `state.tick` en el momento del toque (antes del siguiente `step`). `x` e `y` deben ser **exactamente** los valores que se pasaron a `tap()`, en coordenadas del campo (`0…fieldW`, `0…fieldH` de la respuesta). Para que el JSON pese poco, conviene redondear las coordenadas (por ejemplo, a 1 decimal) **antes** de llamar a `tap`, no solo al enviarlas.
3. Al terminar (`state.over`), llama `POST /runs/:id/finish` con los toques y el resultado.
4. Si es invitado y después inicia sesión, llama `POST /runs/:id/claim` dentro de **1 hora**.

Si la API no responde en el paso 1, se juega con una semilla local (`randomSeed()`) y esa partida no puede entrar al ranking. Los retos (`duel`, `daily`) necesitan conexión: sin respuesta de `POST /runs` no hay reto.

### Modos de partida

| `mode` | Qué es | Campo (`fieldW`/`fieldH`) | Vidas | Modificadores | Ranking general, récord e historial | Estadísticas |
|---|---|---|---|---|---|---|
| `normal` (por defecto) | La partida de siempre | El que manda el cliente | `min(5 + invitados, 8)` con sesión; 5 como invitado | ninguno | Sí | Todas (`bestTicks` y `bestStreak` incluidos) |
| `duel` | Reto a un amigo: misma semilla y mismo campo para todos los que tengan el código | Lo decide el servidor (ver "Retos a un amigo") | 5 para todos | ninguno | **No** (D6) | Solo `totalKilled` y `totalRuns` |
| `daily` | Reto diario: misma partida para todos en una fecha | El del día (lo decide el servidor) | 5, o `mods.lives` si el modificador del día las cambia | Los del día (`dailyModsFor` del motor) | **No** (D6) | Solo `totalKilled` y `totalRuns` |

En `duel` y `daily` el cliente manda su tamaño real, como siempre, y **juega con el `fieldW`/`fieldH` que devuelve el servidor** (dibujado en un rectángulo escalado dentro de su pantalla). Los toques se envían en coordenadas de ese campo.

Las reglas actuales son la **versión 6** (`RULES_VERSION = 6` en `@tb/engine`; las reglas de partida son las de la v5, el número subió por el reinicio de registros): números hasta 10, bloques con sumas/restas y después multiplicaciones/divisiones, restas con resultado ≤ 0 como trampa, castigo por escape según la etapa (×5 / ×6 / ×7) combos que suman segundos y un corazón de recuperación cada 25 de racha. Las reglas exactas están en el motor (`packages/engine/src/constants.ts`) y en [`reglas-y-balance.md`](reglas-y-balance.md). Una buena partida puede durar 6–9 minutos: el límite de 2 h para enviarla y la comparación con el reloj real (+5 s) son relativos a la duración, así que no hay un tope de minutos de juego.

### `POST /runs` (sesión opcional)

```json
{ "fieldW": 390, "fieldH": 640 }
```

| Campo | Tipo | Obligatorio | Qué es |
|---|---|---|---|
| `fieldW`, `fieldH` | number | sí | Tamaño del campo en px lógicos (CSS), entre 160 y 4096. En los retos, el tamaño real de la pantalla del jugador |
| `mode` | `"normal"` \| `"duel"` \| `"daily"` | no (por defecto `"normal"`) | Modo de la partida |
| `challenge` | string (hasta 32) | no | Solo con `mode: "duel"`: código del reto al que se une. Se aceptan minúsculas y espacios alrededor. Sin él, se **crea** un reto nuevo |
| `date` | string `"AAAA-MM-DD"` | con `mode: "daily"` | Solo con `mode: "daily"`: fecha **local** del jugador (D7) |
| `platform` | `"app_android"` | `"app_ios"` | `"web_mobile"` | `"web_desktop"` | no | Desde dónde se juega, **solo para estadística** (no cambia reglas, rankings ni la respuesta). Ver "Plataforma de la partida" abajo |
| `rulesVersion` | number | en `duel` y `daily` | La `RULES_VERSION` del motor del cliente. En los retos, si falta o no es la actual: `409 client_outdated`. En `normal` se ignora (el cliente no la envía) |

Ejemplos: `{ "fieldW": 390, "fieldH": 640, "mode": "duel", "rulesVersion": 6 }` (crear reto), `{ "fieldW": 412, "fieldH": 915, "mode": "duel", "challenge": "K7M2QXAB", "rulesVersion": 6 }` (unirse), `{ "fieldW": 390, "fieldH": 640, "mode": "daily", "date": "2026-11-12", "rulesVersion": 6 }` (reto diario).

**Orden de despliegue**: la API de las reglas v5 rechaza `rulesVersion` (`400 validation_error`) y el cliente no reintenta sin él, así que la API v6 se publica **antes** que la web y la app nuevas. Con la API v6, un cliente viejo juega partidas normales (no entran al ranking: `rules_version`) y no puede crear ni jugar retos.

Un cliente que manda solo `{ fieldW, fieldH }` recibe lo mismo que antes, más `mode: "normal"` y `mods: null`.

#### Plataforma de la partida (`platform`)

Se guarda en la columna `"Run"."platform"` (`VARCHAR(16)`, nullable; migración `20261117230131_add_run_platform`). Valores (las tablets cuentan como móvil):

| Valor | Qué es | Cómo lo decide el cliente |
|---|---|---|
| `app_android` | La app Android | `Platform.OS` (`src/platform/runPlatform.native.ts`) |
| `app_ios` | La app iOS | `Platform.OS` |
| `web_mobile` | Navegador de celular o tablet | `navigator.userAgentData.mobile`, o UA con Android/iPhone/iPad/iPod/Mobi, o iPadOS (`MacIntel` con `maxTouchPoints > 1`) (`src/lib/webPlatform.ts`) |
| `web_desktop` | Navegador de PC | Todo lo demás |

- **Tolerante**: un valor que no está en la lista (o que no es texto) **no** hace fallar la partida: se ignora como si no viniera.
- **Respaldo por `User-Agent`** cuando el cuerpo no trae un valor válido (el APK ya repartido y las webs en caché no lo mandan), en `apps/api/src/runs/platform.ts` (`platformFromUserAgent`): `okhttp/…` o `Dalvik/…` (fetch de React Native en Android) → `app_android`; `CFNetwork/…` o `Darwin/…` (NSURLSession en iOS) → `app_ios`; navegador (`Mozilla/…`) con Android/iPhone/iPad/iPod/Mobi → `web_mobile`; otro navegador → `web_desktop`; sin UA o algo que no es la app ni un navegador (curl, scripts) → `null`. Por UA, un iPad en modo escritorio queda como `web_desktop` (el cliente nuevo lo manda bien).
- Si el cliente lo manda, gana el cuerpo aunque el UA diga otra cosa.
- `null` = partida anterior a la columna (no se reescriben) o plataforma desconocida.
- **Orden de despliegue**: la API anterior rechaza campos desconocidos (`400 validation_error` con `field: "platform"`); por eso el cliente, si recibe justo ese error, repite `POST /runs` sin `platform`. Aun así conviene desplegar la API antes que la web.

Consultas de ejemplo (`status` es `started` | `valid` | `rejected`):

```sql
-- Partidas válidas por plataforma
SELECT platform, count(*) FROM "Run" WHERE status = 'valid' GROUP BY 1 ORDER BY 2 DESC;

-- Móvil (app + navegador de celular) vs PC
SELECT CASE
         WHEN platform IN ('app_android', 'app_ios', 'web_mobile') THEN 'movil'
         WHEN platform = 'web_desktop' THEN 'pc'
         ELSE 'desconocido'
       END AS donde,
       count(*) AS partidas,
       count(DISTINCT "userId") AS jugadores_con_cuenta
FROM "Run"
WHERE status = 'valid' AND "startedAt" >= now() - interval '30 days'
GROUP BY 1;
```

`201` (partida normal):

```json
{
  "runId": "efe6332b-b2d1-4490-8c4d-94fd6200dc11",
  "seed": 17496603,
  "maxLives": 5,
  "rulesVersion": 6,
  "fieldW": 390,
  "fieldH": 640,
  "startedAt": "2026-11-09T14:25:06.487Z",
  "claimToken": "Zii-47yTUO-vnPpKDq-Pq0kI1fDrd0y6zAKHHz3fgwU",
  "mode": "normal",
  "mods": null
}
```

- `claimToken` **solo para invitados**. El cliente lo guarda junto con `runId`: lo necesita para terminar y para reclamar la partida.
- `maxLives`: en `normal`, `min(5 + invitados, 8)` con sesión y `5` como invitado. En `duel`, 5. En `daily`, 5 o `mods.lives`.
- `fieldW`, `fieldH`: **el campo a jugar**. En `normal` es el enviado; en los retos lo decide el servidor.
- `mode`: el modo de la partida.
- `mods`: modificadores (`GameMods`) con que hay que crear el juego, o `null`.
- Si `rulesVersion` no coincide con el `RULES_VERSION` del motor del cliente, el cliente está desactualizado: hay que recargar la página.

`201` al **crear** un reto (`mode: "duel"` sin `challenge`): lo de arriba más

```json
{
  "mode": "duel",
  "mods": null,
  "maxLives": 5,
  "fieldW": 360,
  "fieldH": 540,
  "challengeCode": "K7M2QXAB",
  "challenge": { "code": "K7M2QXAB", "expiresAt": "2026-12-12T14:25:06.487Z", "creator": null }
}
```

`201` al **unirse** a un reto (`mode: "duel"` con `challenge`): igual, con la semilla y el campo del reto, y `creator` con el resultado de quien lo creó (o `null` si todavía no lo termina o su partida no fue válida):

```json
{
  "challengeCode": "K7M2QXAB",
  "challenge": {
    "code": "K7M2QXAB",
    "expiresAt": "2026-12-12T14:25:06.487Z",
    "creator": { "username": "seba", "tier": { "tier": "bronce", "step": 1 }, "killed": 47, "missed": 3 }
  }
}
```

- `creator.username` y `creator.tier` son `null` si el reto lo creó un invitado que no reclamó su partida.

`201` en el **reto diario** (`mode: "daily"`): lo de arriba más

```json
{
  "mode": "daily",
  "mods": { "startAt": 140 },
  "maxLives": 5,
  "fieldW": 360,
  "fieldH": 540,
  "daily": { "date": "2026-11-17", "number": 6, "title": "Directo a las sumas", "attemptsMax": 3, "attemptsUsed": 1 }
}
```

- `daily.number`: número del reto (`dailyNumber(date)` del motor; "Reto #6").
- `daily.title`: el modificador del día en palabras (`dailyModsFor(date).title`).
- `daily.attemptsMax`: 3 con sesión, 1 como invitado.
- `daily.attemptsUsed`: intentos gastados **contando este** (el intento se gasta al empezar). Como invitado siempre es 1: el servidor no puede contar los intentos de un invitado, así que el cliente lleva esa cuenta (clave local).

Errores:

| HTTP | `code` | Cuándo |
|---|---|---|
| 400 | `validation_error` | Cuerpo inválido. También `challenge` sin `mode: "duel"` o `date` sin `mode: "daily"` (`fields: [{ "field": "challenge", "problems": ["mode"] }]`) |
| 400 | `daily_date_invalid` | `mode: "daily"` sin `date`, con una fecha inválida o fuera de la ventana de fechas (ver "Reto diario") |
| 404 | `challenge_not_found` | El código no existe (o no tiene la forma de un código) |
| 409 | `client_outdated` | `duel` o `daily` sin la `rulesVersion` actual (se comprueba antes de crear nada) |
| 409 | `daily_attempts_exhausted` | Con sesión, ya empezó 3 partidas del reto de esa fecha (terminadas o no) |
| 410 | `challenge_expired` | El reto venció (30 días) o es de otra versión de reglas |

### `POST /runs/:id/finish` (sesión opcional)

```json
{
  "inputs": [[12, 101.5, 230.2], [19, 101.5, 230.2], [31, 250, 410.7]],
  "killed": 5,
  "missed": 1,
  "claimToken": "Zii-47yTUO-…"
}
```

- Si la partida se creó con sesión, solo su dueño puede terminarla (`403 not_your_run`).
- Si es de invitado, `claimToken` es obligatorio, haya o no sesión (`403 invalid_claim_token`).
- `inputs` admite como máximo 110 000 toques (`MAX_INPUTS`; hasta la `v0.8.0`, 50 000). La partida más larga posible tiene 432.300 ticks y, al tope de 15 toques/s (45 cada 180 ticks), da 108.090 toques.
- El cuerpo admite hasta **2,5 MB** en esta ruta, solo con `Content-Type` exactamente `application/json`; el resto de la API, 1 MB (`413 payload_too_large`).
- El cuerpo es el mismo en todos los modos.
- Los toques de una partida **rechazada** no se guardan (columna en `NULL`); la fila (puntaje, motivo, fecha) se borra a los 20 días. A las partidas **válidas** se les quitan los toques a los 20 días de terminadas; la fila se conserva (historial y récords). Desde la `v0.9.0`.

El servidor repite la partida con el motor (`replay`, con la semilla, las vidas, el campo y los modificadores guardados al crearla) y la **rechaza** en estos casos:

| `reason` | Motivo |
|---|---|
| `rules_version` | La partida se creó con otra versión de reglas |
| `expired` | Se envió más de 2 h después de `POST /runs` |
| `invalid_inputs` | Toques mal formados o fuera de orden |
| `out_of_bounds` | Algún toque fuera de `[0, fieldW] × [0, fieldH]` |
| `tap_rate` | Más de 15 toques/s sostenidos (ventana de 3 s) o más de 25 en 1 s |
| `not_finished` | La repetición no termina dentro del tiempo real transcurrido (+5 s de holgura) |
| `unused_inputs` | Hay toques después del final |
| `mismatch` | `killed` o `missed` no coinciden con la repetición |

Una partida rechazada responde igual con **`200`**, `valid: false` y los valores calculados por el servidor:

```json
{
  "runId": "…",
  "valid": false,
  "killed": 5,
  "missed": 1,
  "durationMs": 31250,
  "reason": "mismatch",
  "message": "El resultado no coincide con la repetición de la partida."
}
```

Una partida rechazada no agrega ningún otro campo (tampoco `stats`, `challenge` ni `daily`), en ningún modo. En el reto diario el intento igual queda gastado.

Partida **normal** válida **con sesión**, `200`:

```json
{
  "runId": "…",
  "valid": true,
  "killed": 5,
  "missed": 1,
  "durationMs": 31250,
  "isNewBest": true,
  "newBestPeriods": ["week", "month", "year", "all"],
  "ranks": { "world": 12, "country": 3 },
  "stats": { "bestTicks": 1875, "bestStreak": 4, "totalKilled": 5, "totalRuns": 1, "bonusXp": 0, "bestDailyPct": null, "dailyStreakBest": 0 }
}
```

- `isNewBest` indica si es récord histórico.
- `newBestPeriods` lista los períodos donde mejoró el récord: `week`/`month`/`year` si ninguna otra partida de los últimos 7/30/365 días (ventanas móviles, ver Rankings) es igual o mejor; `all` si es récord histórico.
- `ranks` es la posición del **mejor puntaje histórico** del usuario, en el mundo y en su país. `country` es `null` si el usuario no tiene país, y `ranks` es `null` si el usuario aún no tiene récord.
- `stats`: las estadísticas del usuario **después** de esta partida (`Stats`). Comparándolas con las de antes (`GET /me`) el cliente sabe si subió de insignia o desbloqueó algo.

Partida **normal** válida **de invitado**, `200` (sin cambios):

```json
{
  "runId": "…",
  "valid": true,
  "killed": 5,
  "missed": 1,
  "durationMs": 31250,
  "claimable": true,
  "claimExpiresAt": "2026-11-09T15:25:06.487Z"
}
```

Partida de **reto a un amigo** (`duel`) válida, `200`. No trae `isNewBest`, `newBestPeriods` ni `ranks` (no cuenta para el récord). Con sesión trae `stats` y `challenge`; como invitado, `claimable`, `claimExpiresAt` y `challenge`:

```json
{
  "runId": "…",
  "valid": true,
  "killed": 52,
  "missed": 2,
  "durationMs": 201300,
  "stats": { "…": "Stats" },
  "challenge": { "…": "ChallengeView (como GET /challenges/:code)" }
}
```

- `challenge` tiene el mismo formato que `GET /challenges/:code`, ya con este resultado incluido (si cuenta: con cuenta solo el primer intento de cada jugador). Su `isMe` marca el resultado de quien llama (con sesión) o el de esta partida (invitado).

Partida del **reto diario** (`daily`) válida **con sesión**, `200`. No trae `isNewBest`, `newBestPeriods` ni `ranks`:

```json
{
  "runId": "…",
  "valid": true,
  "killed": 58,
  "missed": 4,
  "durationMs": 241000,
  "stats": { "…": "Stats" },
  "daily": {
    "date": "2026-11-12",
    "number": 1,
    "attemptsLeft": 1,
    "isBestToday": true,
    "rank": 12,
    "total": 80,
    "betterThanPct": 86,
    "friends": { "beaten": 2, "total": 3 },
    "streak": { "current": 4, "best": 9 }
  }
}
```

| Campo de `daily` | Qué es |
|---|---|
| `date`, `number` | Fecha del reto y su número |
| `attemptsLeft` | Intentos que le quedan ese día (`3 − intentos empezados`) |
| `isBestToday` | Esta partida quedó como su mejor resultado del día |
| `rank` | Posición de su **mejor** resultado del día (cuántos tienen uno estrictamente mejor + 1). Mismo orden que los rankings |
| `total` | Jugadores con resultado ese día |
| `betterThanPct` | "Mejor que el N %": jugadores con peor puntaje que su mejor / (`total` − 1) × 100, hacia abajo. 0 si es el único. Con menos de 10 jugadores el cliente debería mostrar la posición ("Vas 2.º de 4") en vez del porcentaje |
| `friends` | Entre quienes sigue y jugaron ese día: `total`, y `beaten` = cuántos tienen peor puntaje que su mejor |
| `streak` | Racha de días jugando el reto (`dailyStreak` del motor con sus fechas jugadas, hoy = `date`): `current` y `best` |

Partida del **reto diario** válida **de invitado**, `200`: `claimable`, `claimExpiresAt` y dónde **habría** quedado:

```json
{
  "runId": "…",
  "valid": true,
  "killed": 58,
  "missed": 4,
  "durationMs": 241000,
  "claimable": true,
  "claimExpiresAt": "2026-11-12T15:25:06.487Z",
  "daily": { "date": "2026-11-12", "number": 1, "rank": 12, "total": 81, "betterThanPct": 86 }
}
```

- `rank`: posición que tendría (cuántos tienen un resultado estrictamente mejor + 1). `total` lo cuenta a él: jugadores con resultado + 1. `betterThanPct` con la misma fórmula. Su resultado **no** entra al ranking del día hasta que se reclame.

Errores: `404 run_not_found`, `403 not_your_run`, `403 invalid_claim_token`, `409 run_already_finished`, `400 validation_error`, `413 payload_too_large`, `503 db_unavailable`.

**Idempotencia (desde la `v0.9.0`)**: el finish se valida (`replay`) y después guarda todo en **una sola transacción** (estado de la partida, récords, estadísticas, reto y reto diario). Si algo falla a la mitad, no queda nada: la partida sigue sin terminar y se puede reenviar. El núcleo de la respuesta queda guardado en la partida (columna `result`), así que:

- **Repetir el finish** con la misma identidad (el mismo usuario si la partida es de una cuenta; el mismo `claimToken` si es de invitado) responde **`200` con el mismo resultado**. La identidad se comprueba antes que el estado, y los toques y valores del reintento se ignoran. Las posiciones (`ranks`), la vista del reto (`challenge`), la posición, intentos y racha del diario y `claimExpiresAt` se recalculan en cada respuesta, así que pueden haber cambiado.
- Dos finish simultáneos de la misma partida: los dos responden `200` y se aplica una sola vez.
- Si una partida de invitado ya la reclamó una cuenta, repetir el finish con la sesión de esa cuenta devuelve el resultado de la cuenta; sin ella, `403`.
- Una partida que terminó una API anterior (sin resultado guardado) sigue respondiendo `409 run_already_finished`.

El cliente (desde la web de la `v0.9.0`; los APK 0.5.x no) guarda la partida en la cola local `tb_pend1` antes de enviarla y la reenvía si no recibe respuesta (ver `arquitectura.md`).

### `POST /runs/:id/claim` (requiere sesión)

```json
{ "claimToken": "Zii-47yTUO-…" }
```

Asigna al usuario una partida de invitado **válida** y actualiza sus récords y estadísticas. Para los récords cuenta la fecha en que terminó la partida. La partida conserva sus corazones de invitado, así que reclamarla no da ventaja.

`200`: igual que `finish` con sesión **del mismo modo**, sin `claimable`:

- `normal`: `valid`, `killed`, `missed`, `durationMs`, `isNewBest`, `newBestPeriods`, `ranks`, `stats`.
- `duel`: `valid`, `killed`, `missed`, `durationMs`, `stats`, `challenge`. El resultado del reto pasa a la cuenta. Si la cuenta ya tenía un resultado en ese reto, queda el del **primer** intento (por fecha) y el otro se descarta. Si el invitado había creado el reto, la cuenta queda como su creador.
- `daily`: `valid`, `killed`, `missed`, `durationMs`, `stats`, `daily` (con sesión). El intento de invitado (1, D8) pasa a ser el **primero** de la cuenta: solo se puede reclamar si la cuenta **todavía no empezó** el reto de esa fecha. Así se reclama como máximo **una** partida diaria por cuenta y fecha, y después le quedan 2 intentos con la cuenta. Si la cuenta ya tiene algún intento ese día (empezado, terminado o reclamado), responde `409 daily_attempts_exhausted` y la partida queda sin dueño. Va con el mismo bloqueo que `POST /runs`, así que dos reclamos simultáneos no pasan los dos.

Errores: `404 run_not_found`, `403 invalid_claim_token`, `409 run_already_claimed`, `409 run_not_finished`, `409 run_not_valid`, `409 daily_attempts_exhausted`, `410 claim_expired`, `503 db_unavailable`.

**Idempotencia (desde la `v0.9.0`)**: el reclamo también va en una sola transacción. Si la **misma cuenta** lo repite, responde `200` con el mismo resultado, aunque ya haya pasado la hora para reclamar. Si la partida es de **otra** cuenta, `409 run_already_claimed`, sin datos de la partida. Una partida que esta misma cuenta reclamó con una API anterior (sin resultado guardado) responde `409 run_already_claimed`.

Las partidas de invitado sin reclamar, y las que nunca se terminaron, se borran a las 24 h. Las **rechazadas** con dueño se borran a los 20 días, y a las válidas se les quitan los toques a los 20 días (desde la `v0.9.0`). Excepción: las partidas del reto diario **de una cuenta** que se empezaron y nunca se terminaron son intentos gastados y se borran recién a las **72 h**, cuando su fecha ya no se puede jugar (así no se recupera ningún intento).

### `GET /me/runs?period=week|month|year|all&limit=50` (requiere sesión)

Devuelve el historial de partidas **válidas de modo normal** de la ventana pedida (últimos 7, 30 o 365 días contados desde ahora, o todo; ver Rankings), de la más reciente a la más antigua. Las partidas de reto (`duel`, `daily`) no aparecen (D6).

- `period`: por defecto `all`.
- `limit`: entre 1 y 100; por defecto 50.

`200`:

```json
{
  "period": "week",
  "periodKey": "7d",
  "from": "2026-11-24T15:30:00.000Z",
  "best": { "runId": "…", "killed": 42, "missed": 3, "achievedAt": "2026-11-29T14:13:54.449Z" },
  "runs": [
    { "id": "…", "killed": 42, "missed": 3, "durationMs": 95000, "maxLives": 6, "finishedAt": "2026-11-29T14:13:54.449Z", "isBest": true }
  ]
}
```

- `periodKey` y `from` funcionan igual que en `GET /leaderboards`. `best` es la mejor partida de la ventana (en `all`, el récord histórico).

---

## Rankings

### `GET /leaderboards?scope=world|country|friends&period=week|month|year|all&country=CL&limit=50` (sesión opcional)

| Parámetro | Valores | Por defecto |
|---|---|---|
| `scope` | `world`, `country` o `friends` | `world` |
| `period` | `week`, `month`, `year` o `all` | `all` |
| `country` | código ISO-2 | el país del usuario (solo para `scope=country`) |
| `limit` | 1 a 100 | 50 (se ignora si viene `page` o `around`) |
| `page` | entero ≥ 1 (desde la `v0.9.0`) | — |
| `around` | `me` (desde la `v0.9.0`) | — |

- **Períodos (ventanas móviles, desde `v0.8.0`)**: `week`, `month` y `year` son los últimos **7, 30 y 365 días** contados desde el momento de la consulta (`now − N × 24 h`, en UTC, a la hora exacta), no la semana, el mes ni el año del calendario; `all` es el histórico. Los nombres se mantienen para no romper los clientes instalados (los APK viejos siguen funcionando, con sus etiquetas "Semana", "Mes", "Año"). Hasta `v0.7.0` eran de calendario (`"2026-W46"`, `"2026-11"`, `"2026"`).
- **Cómo se calcula cada uno (desde la `v0.9.0`)**:

  | `scope` | `week` (7 días) | `month`, `year` (30, 365 días) | `all` |
  |---|---|---|---|
  | `world`, `country` | Ventana móvil, desde una lista en memoria que dura hasta **60 s** (se renueva antes si un récord nuevo entra al top 100 del mundo o del país del jugador). `me` e `isMe`, en vivo | **Foto diaria hasta ayer**: los días UTC completos `[hoy 00:00 − N días, hoy 00:00)`, calculada con la primera petición después de las 00:00 UTC. Trae `asOf`. Las partidas de hoy aparecen mañana. `me` sale de la misma foto (con el país de la foto) | En vivo |
  | `friends` | En vivo, ventana móvil | En vivo, ventana móvil (sin `asOf`) | En vivo |

  En la lista de 7 días, `scope=country` es la lista del mundo filtrada por el país actual de cada jugador: un cambio de país puede tardar hasta 60 s en verse. Los nombres de usuario de las filas siempre están al día. `newBestPeriods` del finish y `GET /me/runs` siguen usando la ventana móvil.

  Detalles de la caché:
  - **7 días**: la lista guardada sirve mientras `|ahora − sello| < 60 s` (el sello es la hora con que se cargó). Una cargada con un reloj apenas posterior al de la petición (peticiones simultáneas) se sirve; una con un sello muy en el futuro se recarga.
  - **30/365 días**: la foto guarda la ventana con que se calculó (inicio y `asOf`), y `from`/`asOf` de la respuesta salen de ella, no del reloj de la petición. Una petición que todavía es del día D y llega justo después de las 00:00 UTC, cuando otra ya cargó la foto de D+1, recibe la de D+1.
  - **Cuentas borradas**: las borradas por la API (`DELETE /me`) salen al instante de las listas guardadas y de lo que devuelva una carga en curso (sin descartarla). Una borrada desde otro proceso (la CLI de moderación) puede seguir contando en `total` y en las posiciones hasta que su fila aparece en una página pedida (ahí se saca) o la lista se recarga: ≤ 60 s en 7 días, ≤ 24 h en 30/365 días.
- `periodKey`: `"7d"`, `"30d"`, `"365d"` o `"all"`. `from`: comienzo de la ventana (ISO, inclusive), o `null` en `all`; en la foto de 30/365 días, el comienzo de la foto (un día a las 00:00 UTC).
- `asOf` (desde la `v0.9.0`, solo en `month`/`year` con `world` o `country`): último día incluido en la foto (`"AAAA-MM-DD"`, ayer en UTC). Va después de `from`. El cliente muestra "Actualizado hasta ayer" cuando viene.
- En las ventanas, el país de cada fila (y el filtro de `scope=country`) es el país **actual** del jugador.
- **Orden**: más `killed`; a igualdad, menos `missed`; si sigue el empate, gana quien lo logró antes (`achievedAt`).
- Cada usuario aparece una vez por período, con su mejor partida.
- Solo cuentan las partidas de modo `normal` (los retos no entran, D6).
- `scope=country` sin `country` y sin sesión (o con un usuario sin país) da `400 country_required`.
- `scope=friends` requiere sesión (`401`). Incluye a las personas que sigo **y a mí**.
- Solo cuentan las partidas con el `RULES_VERSION` actual. Al subir esa versión, los rankings parten de cero.

`200`:

```json
{
  "scope": "country",
  "period": "week",
  "periodKey": "7d",
  "from": "2026-11-24T15:30:00.000Z",
  "country": "CL",
  "total": 3,
  "entries": [
    { "rank": 1, "userId": "…", "username": "ana", "country": "CL", "killed": 7, "missed": 0, "achievedAt": "2026-11-09T14:13:54.449Z", "tier": { "tier": "plata", "step": 1 }, "isMe": false },
    { "rank": 2, "userId": "…", "username": "beto", "country": "CL", "killed": 5, "missed": 2, "achievedAt": "2026-11-09T14:20:00.000Z", "tier": { "tier": "madera", "step": 3 }, "isMe": true }
  ],
  "me": { "rank": 2, "killed": 5, "missed": 2, "achievedAt": "2026-11-09T14:20:00.000Z", "tier": { "tier": "madera", "step": 3 } }
}
```

- `country` solo viene con `scope=country`.
- `total` es la cantidad de jugadores en ese ranking.
- `tier` (en cada fila y en `me`) es la insignia del jugador (`TierRef`), calculada con su mejor duración histórica. Puede ser `null` en casos raros (un jugador sin estadísticas).
- `isMe` solo viene con sesión.
- `me` es la fila fija con mi posición, calculada como la cantidad de jugadores con un puntaje estrictamente mejor + 1. Aunque esté fuera del top `limit`:
  - Sin sesión, `me` no viene.
  - Con sesión pero sin puntaje en ese período (o si no es de ese país), `me` es `null`.

**Páginas (desde la `v0.9.0`; `/health` lo anuncia con `leaderboardPages` en `features`)**. Sin `page` ni `around` la respuesta es la de arriba, sin cambios (solo se agrega `asOf` donde corresponde). Con alguno de los dos:

- Páginas de **25** filas; `limit` se ignora. `page` manda sobre `around`.
- **Topes** de lo que se muestra: **100** jugadores en 7, 30 y 365 días y **1.000** en el histórico, en `world` y `country`; `friends` sin tope. El tope solo limita lo visible: no se borra ningún dato y las posiciones (`rank`) son las globales.
- `page` mayor que `pages` → la última página. `page=0` (o no entero) → `400 validation_error`.
- `around=me` abre la página donde está el jugador; si está fuera del tope (o, en 7 días, aún no está en la lista guardada), la última. Sin sesión o sin puntaje en ese ranking, la página 1.
- En las consultas nuevas, el último desempate es `userId` ascendente. Como la lista de 7 días y la foto cambian entre peticiones, una fila puede pasar de una página a otra.

Campos extra:

```json
{
  "page": 2,
  "pageSize": 25,
  "pages": 4,
  "visibleTotal": 100,
  "cap": 100,
  "entries": [{ "rank": 26, "…": "…" }],
  "me": { "rank": 4500, "…": "…", "inTop": false }
}
```

| Campo | Qué es |
|---|---|
| `page`, `pageSize` | Página devuelta (desde 1) y su tamaño (25) |
| `visibleTotal` | `min(total, cap)`; en `friends`, `total`. Excepción en 7 días: si el jugador aún no está en la lista guardada (`total` ya lo cuenta), las páginas salen del largo real de la lista y `visibleTotal` puede ser uno menos que `min(total, cap)`, para no dar una página vacía |
| `pages` | `max(1, ceil(visibleTotal / 25))` |
| `cap` | El tope (100 o 1.000). No viene en `friends` |
| `me.inTop` | Si la fila del jugador está dentro de lo visible (su lugar ≤ `visibleTotal`). Si es `false`, el cliente muestra "…" y su fila ("#4.500 · Tú") al final de la última página. En 7 días, si el jugador aún no está en la lista guardada (hasta 60 s después de su primera partida de la ventana), es `false` aunque su `rank` quepa en el tope, y `around=me` abre la última página |

---

## Retos a un amigo

Un reto es una semilla y un campo fijos, identificados por un **código** de 8 caracteres sin ambiguos (letras `A–Z` sin `I`, `L` ni `O`, y dígitos `2–9`), por ejemplo `K7M2QXAB`. Se crea y se juega con `POST /runs` (`mode: "duel"`, ver arriba). Vence a los **30 días** y deja de poder jugarse si cambia la versión de reglas; sus resultados se siguen pudiendo ver.

**Campo del reto** (decisión D4): al crearlo se fija el menor, en cada dimensión, entre el campo que manda el creador y el **campo común**. Quien se une juega ese mismo campo, cualquiera sea su pantalla (el cliente lo escala).

**Campo común**: percentil 5 del ancho y del alto de los campos enviados en las partidas válidas de modo `normal` de los últimos 30 días, acotado a ancho 320–430 y alto 440–800 y redondeado hacia abajo a px enteros. Con menos de 200 partidas en ese período vale 360 × 540. Se recalcula como máximo una vez por hora. *Todos estos números son provisorios.*

**Resultados**: cada partida **válida** de un reto guarda su resultado (copia propia: sobrevive a la limpieza de partidas de invitado). Con cuenta, solo cuenta el **primer** resultado válido de cada jugador en ese reto; las siguientes partidas se juegan (y suman a las estadísticas) pero no lo reemplazan. Cada partida de invitado guarda un resultado propio.

### `GET /challenges/:code?runId=` (sesión opcional)

- `:code`: el código (se aceptan minúsculas).
- `runId` (opcional, UUID): una partida propia. Sirve a los invitados: marca `isMe` en el resultado de esa partida.

`200`:

```json
{
  "code": "K7M2QXAB",
  "playable": true,
  "expiresAt": "2026-12-12T14:25:06.487Z",
  "fieldW": 360,
  "fieldH": 540,
  "entries": [
    { "username": "pepa", "tier": { "tier": "bronce", "step": 1 }, "killed": 52, "missed": 2, "isMe": true, "isCreator": false, "createdAt": "2026-11-12T15:00:00.000Z" },
    { "username": "seba", "tier": { "tier": "plata", "step": 1 }, "killed": 47, "missed": 3, "isMe": false, "isCreator": true, "createdAt": "2026-11-12T14:29:00.000Z" },
    { "username": null, "tier": null, "killed": 20, "missed": 6, "isMe": false, "isCreator": false, "createdAt": "2026-11-12T16:10:00.000Z" }
  ]
}
```

- `playable`: `false` si venció o es de otra versión de reglas (unirse daría `410 challenge_expired`).
- `entries`: hasta 100 resultados, ordenados como los rankings (más `killed`, menos `missed`, el más antiguo primero).
  - `username` y `tier` son `null` para un invitado que no reclamó su partida.
  - `isMe`: el resultado es de quien llama (con sesión) o de la partida `runId`.
  - `isCreator`: es la partida con que se creó el reto.
  - `createdAt`: cuándo terminó esa partida.

Errores: `404 challenge_not_found`, `400 validation_error` (`runId` que no es UUID). Sin límite especial (el general de 120 por minuto).

---

## Reto diario

Una partida por día, **igual para todos**: misma semilla, mismo campo y mismos modificadores.

- **Fecha**: la fecha **local** del jugador, `AAAA-MM-DD` (D7). El servidor la acepta solo si **alguna zona horaria real** (de UTC−12 a UTC+14) está en esa fecha en este momento: `D 00:00 UTC − 14 h ≤ ahora < (D+1) 00:00 UTC + 12 h`. Por ejemplo, el 13 se acepta desde las 10:00 UTC del 12 (medianoche en UTC+14) hasta las 12:00 UTC del 14 (medianoche en UTC−12), sin incluirla. Un jugador con el reloj bien puesto siempre está dentro; nadie recibe la semilla de una fecha que todavía no empezó en ningún lugar. Fuera de la ventana, `400 daily_date_invalid`. La misma ventana vale para `GET /daily` y `GET /missions`.
- **Semilla**: `HMAC-SHA256(DAILY_SECRET, fecha)` recortada a 31 bits. No se puede adivinar la de mañana, y el servidor no la entrega antes de que esa fecha empiece en alguna zona horaria.
- **Campo**: el campo común vigente cuando se juega la **primera** partida de esa fecha; desde ahí queda fijo para todos ese día.
- **Modificadores y título**: `dailyModsFor(fecha)` del motor: calendario por día de la semana antes del 7 dic 2026 y, desde ese día, ciclo de 15 retos (`reglas-y-balance.md`). Vidas: 5, o `mods.lives`.
- **Número**: `dailyNumber(fecha)` del motor ("Reto #42").
- **Intentos** (D8): 3 con cuenta (cuenta el mejor) y 1 como invitado. Un intento se gasta **al empezar** (`POST /runs`), aunque la partida nunca se termine. El servidor cuenta los de las cuentas; los del invitado los cuenta el cliente. Una partida de invitado se puede reclamar solo si la cuenta todavía no empezó el reto de ese día (ver `POST /runs/:id/claim`).
- No entra al ranking general, al récord ni al historial (D6). Suma a `totalKilled` y `totalRuns`.
- **Ranking del día**: el mejor resultado de cada cuenta en esa fecha, con el mismo orden que los rankings.

### `GET /daily?date=AAAA-MM-DD` (sesión opcional)

- `date`: fecha local del jugador. Por defecto, la fecha UTC.

`200`:

```json
{
  "date": "2026-11-12",
  "number": 1,
  "title": "Solo multiplicaciones y divisiones",
  "mods": { "only": "mul" },
  "fieldW": 360,
  "fieldH": 540,
  "attemptsMax": 3,
  "attemptsUsed": 1,
  "best": { "killed": 58, "missed": 4, "bestStreak": 31, "achievedAt": "2026-11-12T15:00:00.000Z", "rank": 12 },
  "total": 80,
  "streak": { "current": 4, "best": 9 },
  "week": ["2026-11-07", "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12"],
  "yesterday": {
    "date": "2026-11-11",
    "rank": 12,
    "total": 80,
    "betterThanPct": 86,
    "winner": { "username": "jose", "killed": 91 }
  }
}
```

| Campo | Qué es |
|---|---|
| `date`, `number`, `title`, `mods` | El reto de esa fecha. `mods` es `GameMods` o `null` (día de partida normal) |
| `fieldW`, `fieldH` | Campo del día. Si todavía nadie jugó esa fecha, el campo común vigente (puede cambiar hasta que alguien juegue; la respuesta de `POST /runs` manda) |
| `attemptsMax` | 3 con sesión, 1 sin sesión |
| `attemptsUsed` | Con sesión, partidas del reto de esa fecha que empezó (terminadas o no). Sin sesión, siempre 0: el cliente lleva la cuenta del invitado |
| `best` | Con sesión, su mejor resultado del día con su posición (`rank`); `null` si no tiene o no hay sesión |
| `total` | Jugadores con resultado ese día |
| `streak` | Con sesión, su racha de días (`current`, `best`; ver `dailyStreak` del motor, hoy = `date`). Sin sesión, `{ "current": 0, "best": 0 }` |
| `week` | Con sesión, las fechas (`AAAA-MM-DD`, de la más antigua a la más reciente) en que jugó el reto diario (tiene resultado válido) dentro de los 7 días que terminan en `date`, incluida. Para la tira de la semana. Sin sesión, `[]` |
| `yesterday` | Resumen del día anterior a `date`, o `null` si ese día nadie tuvo resultado |
| `yesterday.rank`, `yesterday.betterThanPct` | Su posición y su "mejor que el N %" de ese día (misma fórmula que al terminar); `null` si no jugó ese día o no hay sesión |
| `yesterday.winner` | El primero de ese día (`username`, `killed`) |

`yesterday` es **provisorio**: ese día todavía puede estar jugándose en otras zonas horarias, así que no se guarda nada al leerlo.

**Mejor porcentaje** (`stats.bestDailyPct`): al leer `GET /daily` con sesión, se revisan los días de la semana anterior a `date` que el jugador jugó y que ya **cerraron**, y se guarda su "mejor que el N %" (se queda con el mayor). Un día cierra cuando su ranking ya no puede cambiar: la fecha sale de la ventana (medianoche en UTC−12, es decir, las 12:00 UTC del día siguiente), más 3 h para terminar las partidas empezadas (2 h) y reclamar las de invitado (1 h). Por ejemplo, el reto del 12 cierra el 13 a las 15:00 UTC. Si ese día hubo menos de 10 jugadores se guarda 0: cuenta solo como participación (*provisorio*), para que un día casi vacío no regale el logro.

Errores: `400 daily_date_invalid`.

### `GET /daily/leaderboard?date=AAAA-MM-DD&scope=world|country|friends&country=CL&limit=50` (sesión opcional)

Igual que `GET /leaderboards`, pero con los mejores resultados de una fecha del reto diario.

| Parámetro | Valores | Por defecto |
|---|---|---|
| `date` | `AAAA-MM-DD`: las pasadas y la que ya empezó en alguna zona horaria (`ahora ≥ D 00:00 UTC − 14 h`); una fecha que todavía no empezó en ningún lugar da `400 daily_date_invalid` | la fecha UTC |
| `scope` | `world`, `country` o `friends` | `world` |
| `country` | código ISO-2 | el país del usuario (solo para `scope=country`) |
| `limit` | 1 a 100 | 50 |

`200`:

```json
{
  "scope": "world",
  "date": "2026-11-12",
  "number": 1,
  "total": 2,
  "entries": [
    { "rank": 1, "userId": "…", "username": "ana", "country": "CL", "killed": 58, "missed": 4, "achievedAt": "2026-11-12T15:00:00.000Z", "tier": { "tier": "bronce", "step": 1 }, "isMe": false },
    { "rank": 2, "userId": "…", "username": "beto", "country": "AR", "killed": 40, "missed": 1, "achievedAt": "2026-11-12T16:00:00.000Z", "tier": null, "isMe": true }
  ],
  "me": { "rank": 2, "killed": 40, "missed": 1, "achievedAt": "2026-11-12T16:00:00.000Z", "tier": null }
}
```

- En vez de `period` y `periodKey` trae `date` y `number`. Lo demás (`country`, `total`, `entries`, `isMe`, `me`) funciona exactamente como en `GET /leaderboards`.
- El país de cada fila es el del jugador al registrar su resultado, y se mueve si cambia de país (como los récords).

Errores: `400 daily_date_invalid` (fecha mal formada o que todavía no empezó), `400 invalid_country`, `400 country_required`, `401` (`scope=friends` sin sesión), `400 validation_error`.

---

## Misiones del día

Tres misiones por día, elegidas por el motor a partir de la fecha (`missionsFor(fecha)`), con datos que el servidor ya verifica. Premio: bloques extra para el nivel (`stats.bonusXp`).

### `GET /missions?date=AAAA-MM-DD&tz=-180` (requiere sesión)

- `date`: fecha local del jugador. Por defecto, la fecha UTC. Debe estar dentro de la misma ventana que el reto diario (alguna zona horaria real está en esa fecha ahora); si no, `400 invalid_date`.
- `tz`: minutos **al este** de UTC, entero entre −840 y 840. El cliente manda `-new Date().getTimezoneOffset()` (Chile en verano: `-180`). Por defecto 0.

El avance se calcula al leer, con las partidas **válidas** del usuario cuyo fin (`finishedAt`) cae dentro de ese día local (`[medianoche local, +24 h)`):

| Dato del día (`DayAgg` del motor) | Cómo se calcula |
|---|---|
| `runs` | Partidas válidas de cualquier modo |
| `killed` | Bloques destruidos, sumando todas |
| `bestStreak` | Mejor racha, solo en partidas **sin modificadores** |
| `maxTicks` | Duración de la más larga, solo en partidas **sin modificadores** |
| `playedDaily` | Tiene una partida válida del reto diario de **esa fecha** (`date`) |
| `followedToday` | Creó un seguimiento dentro de ese día local, sin contar el que va hacia quien lo invitó ni los que van hacia alguien que él invitó (los crea `POST /me/inviter`). Dejar de seguir borra el seguimiento |

Y `missionProgress(mision, dia)` del motor da `value` y `done`.

`kind` puede ser `streak`, `reach`, `killDay`, `runsDay`, `daily` o `follow` ("Sigue a un jugador hoy", meta 1). Hasta el 6 dic 2026 se sortea entre 13 misiones; desde el 7 dic, entre 28 (con `follow`). Si una misión `follow` ya premiada deja de cumplirse (se dejó de seguir), viene `done: false, rewarded: true`: el cliente la muestra cumplida.

`200`:

```json
{
  "date": "2026-11-12",
  "missions": [
    { "id": "racha15", "kind": "streak", "title": "Racha de 15", "target": 15, "value": 9, "done": false, "reward": 30, "rewarded": false },
    { "id": "destruye60", "kind": "killDay", "title": "Destruye 60 bloques hoy", "target": 60, "value": 60, "done": true, "reward": 30, "rewarded": true },
    { "id": "reto", "kind": "daily", "title": "Juega el reto del día", "target": 1, "value": 0, "done": false, "reward": 40, "rewarded": false }
  ],
  "bonusXp": 120
}
```

- `missions`: las tres del día, en el orden de `missionsFor(date)`. `id`, `kind`, `title`, `target` y `reward` vienen del motor.
- `value`: avance entre 0 y `target`. `done`: `value >= target`.
- `rewarded`: el premio de esa misión ya se entregó. **La primera vez que se lee una misión cumplida, el servidor la premia** (suma `reward` a `bonusXp`) una sola vez por usuario, fecha y misión, aunque se pidan varias veces o al mismo tiempo. Por eso, en la misma respuesta en que pasa a `done: true` ya viene `rewarded: true`.
- `bonusXp`: total de bloques extra del usuario, ya con los premios de esta lectura.

Errores: `401 unauthorized`, `400 invalid_date`, `400 validation_error` (`tz` fuera de rango o no entero).

---

## Desarrollo local

```bash
# 1. Postgres (puerto 5434 del host; crea touched_block y touched_block_test)
docker compose -f apps/api/docker-compose.yml up -d --wait

# 2. Variables
cp apps/api/.env.example apps/api/.env

# 3. Dependencias, motor, migraciones
pnpm install
pnpm --filter @tb/engine build
pnpm --filter @tb/api prisma:deploy     # o prisma:migrate para crear migraciones nuevas

# 4. API con recarga automática en http://localhost:3000
pnpm --filter @tb/api start:dev

# Tests
pnpm --filter @tb/api test         # unitarios
pnpm --filter @tb/api test:e2e     # e2e contra touched_block_test (verificador de Google simulado)
```

Imagen Docker (el contexto es la raíz del repositorio):

```bash
docker build -f apps/api/Dockerfile -t touched-block-api .
docker run --rm -p 3000:3000 --network touched-block_default \
  -e DATABASE_URL=postgresql://tb:tb@db:5432/touched_block \
  -e JWT_SECRET=<secreto de 32+ caracteres> -e GOOGLE_CLIENT_IDS=<client id> \
  -e CORS_ORIGINS=http://localhost:8081 touched-block-api
```

Al arrancar, el contenedor aplica las migraciones pendientes (`prisma migrate deploy`) y luego inicia la API.

### Variables de entorno

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DATABASE_URL` | sí | `postgresql://usuario:clave@host:5432/base` |
| `JWT_SECRET` | sí | Secreto HS256; en producción, al menos 32 caracteres |
| `DAILY_SECRET` | en producción | Secreto de la semilla del reto diario (HMAC-SHA256 de la fecha); al menos 32 caracteres. Fuera de producción, si falta, se usa un valor fijo de desarrollo. No cambiarlo una vez publicado: cambiaría la partida del día en curso |
| `GOOGLE_CLIENT_IDS` | para el login con Google | Client IDs de OAuth aceptados como audiencia, separados por coma (web hoy; Android/iOS después) |
| `APPLE_AUDIENCES` | para el login con Apple | Bundle ID y Services ID de Apple, separados por coma, bundle ID primero (`app.touchedblock,app.touchedblock.web`) |
| `APPLE_CLIENT_ID` | no | `client_id` de respaldo para revocar tokens de Apple guardados sin él (bundle ID). Por defecto, la primera de `APPLE_AUDIENCES`. Los tokens nuevos usan el `aud` de su login |
| `APPLE_TEAM_ID` | para revocar | Team ID de Apple Developer (`iss` del `client_secret`) |
| `APPLE_KEY_ID` | para revocar | Key ID de la clave con Sign in with Apple (`kid` del `client_secret`) |
| `APPLE_PRIVATE_KEY` | para revocar | Contenido del `.p8` (PEM PKCS#8); los saltos de línea pueden ir como `\n`. Sin estas tres (o sin `client_id`) el login con Apple funciona y la revocación se omite con un aviso. **Secreto: nunca en el repo** |
| `CORS_ORIGINS` | no | Orígenes permitidos, separados por coma (por defecto `http://localhost:8081`; `*` permite todos) |
| `PORT` | no | 3000 |
| `THROTTLE_LIMIT` | no | Peticiones por minuto por IP (120) |
| `CLEANUP_INTERVAL_MS` | no | Cada cuánto se limpian partidas viejas y sesiones vencidas (1 h; `0` la desactiva). Desde la `v0.9.0` la limpieza también quita los toques de las partidas válidas de más de 20 días, borra las rechazadas de más de 20 días, las filas `week`/`month`/`year` de `BestScore` y las `day` de más de 366 días, en lotes. La primera pasada corre un intervalo después de arrancar |
| `DB_POOL_MAX` | no | Conexiones máximas del pool de la API (10). Desde la `v0.9.0` |
| `DB_CONNECTION_TIMEOUT_MS` | no | Cuánto espera una consulta por una conexión libre antes de responder `503 db_unavailable` (5000; `0` = sin límite) |
| `DB_STATEMENT_TIMEOUT_MS` | no | `statement_timeout` de cada consulta de la API (10000; `0` = sin límite). Pasado, `503 db_unavailable` |
| `DB_IDLE_IN_TRANSACTION_TIMEOUT_MS` | no | `idle_in_transaction_session_timeout` (15000; `0` = sin límite): Postgres cierra la sesión que deja una transacción abierta sin hacer nada. Las cuatro `DB_*` van al pool, no a `DATABASE_URL`, así que no afectan a las migraciones |
| `TRUST_PROXY` | no | Valor de `trust proxy` de Express (por defecto `loopback, linklocal, uniquelocal`, que sirve detrás de Traefik/Dokploy). En producción, `deploy/docker-compose.yml` le suma los rangos de Cloudflare, porque `api.touchedblock.app` pasa por su proxy |
| `APP_VERSION` | no | Lo pone la imagen Docker (tag de git) y aparece en `/health` |
| `APPLE_TOKEN_KEY` | no | Clave para cifrar (AES-256-GCM) el refresh token de Apple guardado; en producción, al menos 32 caracteres si se define. Sin ella se usa la derivada de `JWT_SECRET` (como antes). Los tokens cifrados con la clave anterior se siguen pudiendo leer, así que con `APPLE_TOKEN_KEY` definida se puede rotar `JWT_SECRET` sin perder la revocación. Una vez definida, no cambiarla. **Secreto: nunca en el repo** |
| `TELEGRAM_BOT_TOKEN` | no | Token del bot de Telegram que avisa de cada reporte nuevo. Sin esta o sin `TELEGRAM_CHAT_ID` no se manda ningún aviso (queda un aviso en el log al arrancar). **Secreto: nunca en el repo** |
| `TELEGRAM_CHAT_ID` | no | Chat privado del dueño al que el bot manda los avisos de reportes |
| `ADMIN_TOKEN` | no | Secreto de los endpoints `/admin/*` (cabecera `X-Admin-Token`); en producción, al menos 32 caracteres. Sin él, `/admin/*` responde 404. **Secreto: nunca en el repo** |
| `AUTH_DEV_FAKE` | no | Solo desarrollo: `1` acepta el login `dev:<sub>:<nombre>` en `/auth/google`. Se ignora con `NODE_ENV=production` |
