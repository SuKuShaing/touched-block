# Despliegue


| Pieza                     | Dónde                                                                                                                                                 | Cuándo se publica                                                                                                                                   |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web (el juego)            | Cloudflare Workers: `https://web.touchedblock.app`                                                                                                    | Cada push a `main` que toque el cliente o el motor (no `apps/api/**`, `apps/landing/**`, `deploy/**` ni `docs/**`). También a mano (*Run workflow*) |
| Landing                   | Cloudflare Workers: `https://touchedblock.app`                                                                                                        | Cada push a `main` que toque `apps/landing/**`, o a mano                                                                                            |
| Web vieja (solo redirige) | GitHub Pages: `https://sukushaing.github.io/touched-block/`                                                                                           | Cuando cambia `deploy/gh-pages-redirect/**`, o a mano                                                                                               |
| App Android               | APK firmado (`apps/client/android/app/build/outputs/apk/release/app-release.apk`); por ahora se reparte a mano; Google Play más adelante              | A mano (ver sección 5)                                                                                                                              |
| API + base de datos       | VPS del usuario con **Dokploy** (servicio *Compose*): `https://api.touchedblock.app` (por el proxy de Cloudflare) | Cada tag `vX.Y.Z`                                                                                                                                   |


**Regla de oro**: el repositorio es **público**. Ningún secreto entra al repo. Los valores reales viven en Dokploy (pestaña Environment) y en los *Secrets* de GitHub (Dokploy y Cloudflare). `.env` y `.env.*` están en `.gitignore`, salvo los `.env.example`.

---

## 1. Web (Cloudflare) y dominios

Desde el 17 nov 2026 el proyecto usa el dominio **`touchedblock.app`** (comprado y con DNS en Cloudflare):


| Dirección                                     | Qué es                                                                          | Dónde vive                                                                                             |
| --------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `https://touchedblock.app`                    | Landing: inicio, `/privacidad/`, `/terminos/`, `/eliminar-cuenta/`, `/soporte/` | Cloudflare Workers, activos estáticos (`apps/landing`, `apps/landing/wrangler.jsonc`)                  |
| `https://web.touchedblock.app`                | El juego web (este cliente Expo, en la raíz)                                    | Cloudflare Workers, activos estáticos (`apps/client/wrangler.jsonc`)                                   |
| `https://api.touchedblock.app`                | La API                                                                          | Dokploy (sección 3). Pasa por el proxy de Cloudflare; el dominio viejo `vps23906.cubepath.net` se quitó el 24 nov 2026 |
| `https://sukushaing.github.io/touched-block/` | Web vieja: solo redirige al juego y le pasa los datos locales                   | GitHub Pages (`deploy/gh-pages-redirect/`)                                                             |


### El juego: `.github/workflows/deploy-web.yml`

Corre en cada push a `main`, salvo que solo cambien `apps/api/**`, `apps/landing/**`, `deploy/**`, `docs/**` o los otros workflows. También se puede lanzar a mano (*Actions → Desplegar la web en Cloudflare → Run workflow*). Hace lo siguiente:

1. Revisa que existan los secretos `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`; si falta alguno, falla con un mensaje que dice cuál.
2. Instala pnpm (versión de `packageManager` en `package.json`), Node 24 y las dependencias.
3. Ejecuta los tests del motor.
4. Corre `expo export -p web` con `EXPO_PUBLIC_API_URL=https://api.touchedblock.app` (escrita en el workflow: es pública y así no depende de la variable vieja del repositorio, que apunta al VPS) y `EXPO_PUBLIC_GOOGLE_CLIENT_ID` (variable del repositorio).
5. Instala Wrangler 4 global con npm y publica `apps/client/dist` con `cloudflare/wrangler-action@v4` (`wrangler deploy` en `apps/client`). Wrangler va global para que la acción no intente instalarlo dentro del workspace de pnpm (npm falla con las dependencias `workspace:*` y pnpm lo agregaría al `package.json`).

`apps/client/wrangler.jsonc`: Worker `touchedblock-web`, sin código de servidor, solo `assets` desde `./dist` con `not_found_handling: "single-page-application"`, y el dominio propio `web.touchedblock.app` (`routes` con `custom_domain: true`: Cloudflare crea el registro DNS y el certificado al publicar). Detalles:

- **Rutas**: una ruta que no es un archivo (`/como-jugar`, `/rankings`, `/u/<usuario>`) recibe `index.html` con 200, así que ya no hace falta el `404.html` de Pages. Los HTML estáticos de `public/` (las redirecciones legales) se sirven tal cual.
- **Enlaces de retos**: siguen siendo por parámetro (`/?reto=CÓDIGO`, `/?diario=1`), porque ya hay enlaces repartidos. Ahora una ruta también respondería 200 (la vista previa de WhatsApp ya no se rompería), así que pasar a `/reto/CÓDIGO` es una mejora posible, siempre aceptando también el formato viejo.
- **Caché**: `public/_headers` (Expo lo copia a `dist/`; Cloudflare lo lee y no lo publica) marca `/_expo/static/*` y `/assets/*` (todos llevan un hash en el nombre) con un año e `immutable`. `index.html` y lo demás quedan con lo de Cloudflare por defecto (`max-age=0, must-revalidate`), para que una versión nueva llegue al tiro.
- `compatibility_date` está fija; subirla a mano y probar.
- Probar en local: `pnpm --filter @tb/client exec expo export -p web` y luego, en `apps/client`, `pnpm dlx wrangler@4 dev --port 5182` (crea `.wrangler/`, que está ignorado).

### La landing: `.github/workflows/deploy-landing.yml`

En cada push a `main` que toque `apps/landing/**` (o a mano): revisa los mismos dos secretos, instala Wrangler 4 global y corre `wrangler deploy` en `apps/landing` con `cloudflare/wrangler-action@v4`. La configuración es `apps/landing/wrangler.jsonc`.

**Idiomas de la landing** (14 dic 2026): cada página existe en español (el original, en sus URLs de siempre) y en inglés, en `/en/`: `/` ↔ `/en/`, `/privacidad/` ↔ `/en/privacy/`, `/terminos/` ↔ `/en/terms/`, `/eliminar-cuenta/` ↔ `/en/delete-account/`, `/soporte/` ↔ `/en/support/` (y `public/en/404.html` para las rutas `/en/*` que no existen: Cloudflare sirve el `404.html` más cercano). Son HTML estáticos completos, sin paso de compilación; los `id` de las secciones son los mismos en los dos idiomas, así un `#fragmento` sirve en ambos.

- Cada página lleva en el `<head>` los `<link rel="alternate" hreflang="es|en|x-default">` (x-default = inglés, lo que ve quien no habla español), `og:locale` + `og:locale:alternate`, y un **script en línea** idéntico en todas: toma el idioma elegido (`localStorage` `tb_lang1`, `es`|`en`, la misma clave y regla que el juego) o, si no hay, el del navegador (`navigator.languages`: el primero `es-*` o `en-*`; otro idioma, inglés) y, si no es el de la página (`<html lang>`), hace `location.replace` a la alternativa de ese idioma (conserva `?` y `#`) antes de dibujar nada. A los bots (`bot|crawl|spider|…` en el user agent) no los redirige por idioma, para que Google indexe cada versión en su URL.
- `?lang=es|en` en la URL manda sobre todo: el script lo guarda en `tb_lang1`, lo quita de la barra (`history.replaceState`) y redirige si hace falta. Lo usa el juego (`apps/client/src/lib/legalUrl.ts`) al abrir las páginas legales en su idioma: la landing es otro origen y no ve el `tb_lang1` del juego, así que sin el parámetro un navegador en español devolvería `/en/privacy/` a `/privacidad/`.
- Selector `ES | EN` (`<nav class="lang-switch">` en la cabecera, antes de "Jugar"): son enlaces a la otra versión con `data-lang`; al tocarlos se guarda la elección en `tb_lang1` y desde ahí manda sobre el navegador. No hay opción "automático" (misma decisión que en el Perfil del juego). Sin JS, los enlaces igual llevan a la otra página y cada URL se muestra en su idioma.
- Sin cookies y sin lógica en el Worker: la política de privacidad dice que no usamos cookies propias (se le sumó que la landing guarda el idioma elegido).
- `assets/blocks.js` (los bloques que se tocan) elige sus textos según `<html lang>` (objeto `T`).
- **Agregar o cambiar un texto**: editarlo en la página en español y en su par de `public/en/` (mismo lugar del HTML). Una página nueva: crear las dos, con sus `hreflang` (cada una apunta a las dos), el script de idioma copiado tal cual, el selector con `aria-current="page"` en el idioma propio, y sumarlas a `sitemap.xml` (con sus `xhtml:link`). Si cambia el script, cambiarlo en todas las páginas (incluidos los dos `404.html`). Un texto legal se traduce fiel: sin agregar ni quitar obligaciones.

### Secretos de Cloudflare

En GitHub: **Settings → Secrets and variables → Actions → *Secrets***.


| Secreto                 | De dónde sale                                                                                                                                                                                                                                                           |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | Cloudflare → *My Profile* → **API Tokens** → *Create Token* → plantilla **Edit Cloudflare Workers**. En *Account Resources*, la cuenta; en *Zone Resources*, la zona `touchedblock.app` (hace falta para los dominios propios). Cópialo al tiro: no se vuelve a mostrar |
| `CLOUDFLARE_ACCOUNT_ID` | Panel de Cloudflare → *Workers & Pages* (columna derecha, *Account ID*), o el tramo de la URL `dash.cloudflare.com/<account-id>/…`                                                                                                                                      |


La variable del repositorio `EXPO_PUBLIC_GOOGLE_CLIENT_ID` (pestaña *Variables*) sigue igual: `1065315828810-mr72tnt45h219lvr056efbojdjpvman0.apps.googleusercontent.com`. La variable `EXPO_PUBLIC_API_URL` ya no la usa ningún workflow (se puede borrar).

### La web vieja: redirección y mudanza de datos

`.github/workflows/deploy-pages.yml` publica en GitHub Pages **solo** `deploy/gh-pages-redirect/` (cuando cambia esa carpeta o el workflow, o a mano). Ya no lleva el juego. Tiene `index.html` y `404.html` idénticos (el workflow vuelve a copiar uno en el otro), `.nojekyll` y dos páginas mínimas para las direcciones legales viejas (`politica-de-privacidad/`, `condiciones-del-servicio/`), que llevan a `https://touchedblock.app/privacidad/` y `/terminos/`.

La página lleva a la misma ruta y parámetros del sitio nuevo: `/touched-block/como-jugar?nivel=basico` → `https://web.touchedblock.app/como-jugar?nivel=basico`, `/touched-block/?reto=K7M2QXAB` → `https://web.touchedblock.app/?reto=K7M2QXAB`. No es un 301 ciego porque **los datos locales del jugador** (récord, historial, sesión, tutoriales vistos…) viven en el `localStorage` del origen `https://sukushaing.github.io` y no pasan solos a otro dominio:

1. Con JavaScript, la página lee **solo las claves del juego**, por nombre exacto (el origen `sukushaing.github.io` lo comparten todos los proyectos del autor): `tb_rt1`, `tb_me2`, `tb_best6`, `tb_stats2`, `tb_hist6`, `tb_onb1`, `tb_onb_adv1`, `tb_visits1`, `tb_last1`, `tb_unlock1`, `tb_set1`, `tb_miss2`, `tb_daily2`, `tb_reto1`, `tb_cele2` y `tb_resexp1` (desde el 1 dic 2026). No borra ni cambia nada en el origen viejo. Desde el reset de la v6 (rama `feat/premios-y-logros`, sin desplegar) las claves de progreso de antes (`tb_best5`, `tb_hist5`, `tb_stats1`, `tb_daily1`, `tb_miss1`, `tb_cele1`, `tb_me1`) ya no están en ninguna de las dos listas: la web vieja solo guarda esas, así que desde ella pasan ajustes, tutoriales, visitas, desbloqueo, reto pendiente y sesión, pero no progreso.
2. Las empaqueta en el **fragmento** de la URL nueva: `#tbmigrar=<base64url de {"v":1,"d":{clave:valor}}>`. El fragmento nunca viaja a ningún servidor (tampoco a Cloudflare). Tope de unos 200 KB; los datos reales pesan pocos KB.
3. Hace `location.replace` (la página vieja no queda en el historial). Sin JavaScript, un `<meta http-equiv="refresh">` lleva a `https://web.touchedblock.app/` y queda un enlace visible.

En el sitio nuevo, el script `tb-mudanza` del `<head>` de `apps/client/public/index.html` (corre antes que la app; tests en `apps/client/src/lib/mudanza.test.ts`, que ejecutan los dos scripts reales) importa el fragmento:

- **Solo si viene de la web vieja**: `document.referrer` tiene que ser `https://sukushaing.github.io` (la página vieja fija `referrer: origin`; en desarrollo, de `localhost` a `localhost`). Sin eso no se importa nada: un enlace fabricado con `#tbmigrar=` no puede subir el récord, las estadísticas ni dejar a alguien entrado en otra cuenta.
- **Siempre borra el fragmento** (aunque sea inválido o enorme) con `history.replaceState(…, location.href.split('#')[0])`, para que no quede en la barra, al recargar ni en un enlace copiado.
- Solo acepta esas claves, cada una con su formato, como máximo 100 000 caracteres por clave. Todo va en `try/catch`.
- **Mezcla sin bajar nada ni contar doble** (repetir la mudanza da lo mismo):
  
  | Clave                                  | Regla                                                                                                                                                                                                                                   |
  | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `tb_best6`, `tb_visits1`, `tb_last1`   | El mayor                                                                                                                                                                                                                                |
  | `tb_onb1`, `tb_onb_adv1`, `tb_unlock1`, `tb_resexp1` | `1` si alguno de los dos lados la tiene                                                                                                                                                                                   |
  | `tb_stats2`                            | El mayor campo a campo (como `maxOf` de `lib/stats.ts`). `runs`, `totalKilled` y `bonusXp` son acumulados: si se jugó en los dos sitios, queda el mayor de los dos y no la suma (sumar contaría doble si la mudanza se repite)          |
  | `tb_hist6`                             | Unión sin repetir (misma fecha, destruidos y escapados), la más reciente primero, máx. 30 (`HIST_MAX`)                                                                                                                                  |
  | `tb_cele2`                             | Unión (logros ya celebrados: así no se repiten)                                                                                                                                                                                         |
  | `tb_miss2`                             | Unión de ids por fecha (una misión premiada en cualquiera de los dos no se vuelve a premiar)                                                                                                                                            |
  | `tb_daily2`                            | Fechas jugadas unidas (racha), `rulesSeen` si alguno, `yesterdaySeen` y `bestPct` el mayor. Por día: intentos con el mayor (no regala intentos al invitado), partidas unidas, reclamo y "habrías quedado" del sitio nuevo si los hay    |
  | `tb_set1`, `tb_reto1`                  | Se conserva el del sitio nuevo; el viejo solo si aquí no hay                                                                                                                                                                            |
  | `tb_rt1` + `tb_me2`                    | Solo si aquí no hay sesión (nunca se cambia de cuenta). El token viaja de nuestro dominio viejo al nuevo, por fragmento y en el mismo navegador. Si ya se había usado (rota en cada uso), la app lo descarta sola y queda como invitado |
  
- **Tutorial**: como `tb_onb1`, `tb_visits1` y `tb_last1` se importan antes de que la app cuente la visita, un jugador antiguo no vuelve a ver el tutorial de la 1.ª visita.
- Al importar, marca `tb_mig1=1`.

**Ida y vuelta (una vez por navegador).** Los enlaces que se comparten ya apuntan a `web.touchedblock.app`, así que un jugador antiguo puede llegar primero al sitio nuevo. Por eso, si no existe `tb_mig1` y no llegó `#tbmigrar`, el script:

1. Guarda `tb_mig1=1` **antes de salir** (y comprueba que quedó guardado; si el almacenamiento no dura, no sale). Así nunca hay bucle y, si GitHub Pages falla, la próxima visita ya no vuelve a intentarlo.
2. Marca `window.__tbMudanza` (la app no arranca mientras se va: `src/app/_layout.tsx`) y hace `location.replace` a `https://sukushaing.github.io/touched-block/?volver=<ruta y query codificadas>`.
3. La página vieja valida `volver` (empieza con una sola `/`, no `//` ni `/\`, sin esquema ni caracteres de control; si no, va a `/`) y devuelve al jugador a esa misma dirección, con `#tbmigrar=…` si hay datos o sin fragmento si no. Un `/?reto=K7M2QXAB` termina en `/?reto=K7M2QXAB`.

No se hace en `localhost`, si la dirección ya trae `?volver=`, ni para bots conocidos por su *user agent* (Googlebot, vistas previas de WhatsApp/Telegram/Discord, Lighthouse…); sin JavaScript no pasa nada. Le cuesta a cada navegador nuevo un salto extra a GitHub Pages, una sola vez.

Límites:

- Una web instalada desde Pages (PWA) abre la dirección vieja y la redirección la saca al navegador; conviene instalarla de nuevo desde `web.touchedblock.app`.
- Safari (ITP) borra el almacenamiento de un sitio que no se visita en 7 días: a quien no abrió la web vieja en una semana ya no le quedan datos que traer. Las protecciones contra *bounce tracking* de los navegadores podrían tratar el salto a `sukushaing.github.io` como rastreo y borrar sus datos más adelante; por eso la mudanza va al primer ingreso.
- Si se agrega o renombra una clave `tb_*`: sumarla a `CLAVES` de la página vieja y a `REGLAS` del script `tb-mudanza`.
- **Excepción: `tb_pend1`** (cola de partidas por enviar al servidor, desde el 6 dic 2026) **no se lleva, a propósito**: son partidas de menos de 2 h (después el servidor ya no las acepta), la web vieja nunca la escribió y una cola con toques supera el tope `MAX` de 200.000 caracteres del fragmento. Queda anotado en el comentario de `deploy/gh-pages-redirect/index.html` y `404.html`.

Para probarla en local: una copia de `deploy/gh-pages-redirect/` servida bajo `/touched-block/` con `DESTINO` cambiado a `http://localhost:5182`, y una copia del `dist/` del cliente en el 5182 (`wrangler dev`) con `VIEJA` apuntando a `http://localhost:5181` e `IDA_Y_VUELTA = true`.

## 2. Google Cloud (login con Google)

Ya hecho por el usuario el 9 nov 2026. El Client ID está arriba. Para rehacerlo o revisarlo, en [https://console.cloud.google.com](https://console.cloud.google.com):

1. **APIs y servicios → Pantalla de consentimiento de OAuth** (*Google Auth Platform*).
   - Nombre de la app: "Touched Block".
   - Página principal: `https://touchedblock.app/`.
   - Política de privacidad: `https://touchedblock.app/privacidad/`.
   - Condiciones del servicio: `https://touchedblock.app/terminos/`.
   - Usa las URLs **con `/` al final**, para que respondan 200 sin redirección.
   - Dominio autorizado: `touchedblock.app` (cubre también `web.` y `api.`). Puede quedar también `sukushaing.github.io` mientras exista la redirección.
   - Antes (hasta nov 2026) eran `https://sukushaing.github.io/touched-block/…` con el dominio `sukushaing.github.io`; esas direcciones siguen respondiendo (redirigen).
2. **Clientes → Crear cliente → Aplicación web**. Orígenes de JavaScript autorizados: `https://web.touchedblock.app`, `https://sukushaing.github.io` (una pestaña vieja todavía abierta) y `http://localhost:8081`. **Sin `https://web.touchedblock.app` el botón de Google no funciona en la web nueva**: agrégalo antes de publicarla. No hacen falta URI de redirección: Google Identity Services entrega el `idToken` en la misma página.
3. **Público → Publicar la app** (pasar de "Prueba" a "En producción").
   - **Importante:** en modo prueba solo pueden entrar los usuarios de prueba que agregues.
   - Como solo se piden los *scopes* básicos (email, perfil), no hace falta la revisión de Google.
   - Si subes un logo, Google puede pedir verificar la marca.
4. El mismo Client ID va en dos lugares:
   - En la API, `GOOGLE_CLIENT_IDS`: la audiencia aceptada del `idToken`.
   - En la web, `EXPO_PUBLIC_GOOGLE_CLIENT_ID`.
   - La app (Android e iOS) pide el `idToken` con este mismo Client ID web como `webClientId`, así que su audiencia sigue siendo el cliente web y **no** hace falta agregar los clientes Android/iOS a `GOOGLE_CLIENT_IDS` (ver secciones 5 y 6).

## 3. API en Dokploy

### Cómo funciona

- `deploy/docker-compose.yml` define dos servicios:
  - **`api`**: imagen `ghcr.io/sukushaing/touched-block-api:${API_TAG:-latest}` con `pull_policy: always`.
  - **`tb-db`**: `postgres:17-alpine` con el volumen `tb_pgdata`.
- Dokploy clona el repo, escribe las variables de su pestaña *Environment* en un `.env` junto al compose y ejecuta `docker compose up`.
- **La base de datos se crea sola** la primera vez. La API espera a que esté sana y aplica las migraciones de Prisma al arrancar (`prisma migrate deploy`).
- Ningún servicio publica puertos: Traefik (de Dokploy) llega a la API por la red interna. Postgres nunca queda expuesto a internet.
- Se probó en local el 9 nov 2026 con la imagen real: se creó la base, se aplicó la migración `init` y `/health` respondió con `rulesVersion: 3`.

### Variables (pestaña Environment del Compose)

El archivo `deploy/.env` (ignorado por git) ya tiene los valores reales generados: contraseña de Postgres, `JWT_SECRET` aleatorio y Client ID. **Se copia su contenido completo y se pega en Dokploy.** La plantilla con explicaciones está en `deploy/.env.example`.


| Variable                                                                | Nota                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POSTGRES_PASSWORD`                                                     | Solo letras y números (va dentro de la URL de conexión). Se fija al crear el volumen: cambiarla después **no** cambia la contraseña de la base existente                                                                                                                                                                                                                                                                                                                                                                       |
| `JWT_SECRET`                                                            | 48 bytes aleatorios. Si cambia, todas las sesiones se cierran                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `DAILY_SECRET`                                                          | **Obligatoria desde la fase 4** (reto diario): sin ella el Compose no arranca (`falta DAILY_SECRET`) y la API tampoco. 48 bytes aleatorios (mínimo 32 caracteres): `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. Es la llave de la semilla del reto diario (`HMAC-SHA256(DAILY_SECRET, fecha)`): sin ella nadie puede adivinar la partida de mañana. **No cambiarla** una vez publicada: cambiaría la partida del día en curso a mitad del día                                             |
| `GOOGLE_CLIENT_IDS`                                                     | Client ID web. Los clientes Android/iOS no hacen falta: la app pide el `idToken` con el `webClientId`                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `APPLE_AUDIENCES`                                                       | `app.touchedblock,app.touchedblock.web` (bundle ID de la app iOS, primero, y Services ID de la web): audiencias aceptadas del `identityToken` de Apple. Sin ella, `POST /auth/apple` responde 503; sin el Services ID, el login con Apple de la web responde 401 (sección 6)                                                                                                                                                                                                                                                   |
| `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`, `APPLE_CLIENT_ID` | Revocación del token de Apple al eliminar la cuenta (sección 6). Opcionales: si falta alguna, el login con Apple funciona y la API avisa en el log que omite la revocación. `APPLE_CLIENT_ID` = `app.touchedblock` (por defecto, la primera de `APPLE_AUDIENCES`); es solo el de respaldo: cada token se canjea y revoca con el `client_id` de su login (bundle ID en iOS, Services ID en la web). `APPLE_PRIVATE_KEY` = contenido del `.p8`, en una sola línea con `\n` en lugar de los saltos de línea. **Nunca en el repo** |
| `APPLE_TOKEN_KEY`                                                       | Opcional: clave para cifrar (AES-256-GCM) el refresh token de Apple guardado (sección 6). Generarla con `openssl rand -base64 48` (mínimo 32 caracteres en producción). Sin ella se usa la derivada de `JWT_SECRET`, como hasta ahora; con ella se puede rotar `JWT_SECRET` sin perder la revocación (los tokens cifrados con la clave anterior se siguen leyendo). **Una vez definida, no cambiarla**: los tokens cifrados con ella dejarían de poder leerse y esas cuentas ya no se podrían revocar en Apple. **Nunca en el repo** |
| `CORS_ORIGINS`                                                          | `https://web.touchedblock.app,https://sukushaing.github.io` (separados por coma). **Hay que cambiarlo en Dokploy**: el valor por defecto de `deploy/docker-compose.yml` solo se usa si la variable no existe, y hoy existe con el valor viejo                                                                                                                                                                                                                                                                                  |
| `ADMIN_TOKEN`                                                           | Moderación (sección 7): secreto de los endpoints `/admin/*` (cabecera `X-Admin-Token`). 48 bytes aleatorios (mínimo 32 caracteres; con menos la API no arranca). Vacía = `/admin/*` responde 404; los scripts de moderación funcionan igual. **Nunca en el repo**                                                                                                                                                                                                                                                              |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`                                | Moderación (sección 7, "Avisos por Telegram"): aviso por Telegram con cada reporte nuevo. Opcionales: si falta alguna, no se envía nada (el log de arranque dice "Avisos de reportes por Telegram desactivados"). El token es **secreto: nunca en el repo**                                                                                                                                                                                                                                                                    |
| `API_TAG`                                                               | `latest`. Para volver a una versión anterior: `v0.1.0`, etc.                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `DB_POOL_MAX`, `DB_CONNECTION_TIMEOUT_MS`, `DB_STATEMENT_TIMEOUT_MS`, `DB_IDLE_IN_TRANSACTION_TIMEOUT_MS` | Opcionales, desde la `v0.9.0`: tamaño y tiempos límite del pool de conexiones de la API. **No hace falta crearlas**: sin ellas (o vacías) valen 10 conexiones, 5000 ms, 10000 ms y 15000 ms; `0` desactiva cada límite. `deploy/docker-compose.yml` las pasa como `${VAR:-}`, así que basta agregarlas en Environment para cambiarlas. Van al pool, no a `DATABASE_URL`, y no afectan a las migraciones (`api.md`, "Variables de entorno") |


### Configuración inicial en Dokploy (una vez)

1. **DNS**: crea un registro A `api.<tu-dominio>` que apunte a la IP del VPS (hoy `api.touchedblock.app`). Créalo primero en **solo DNS** (nube gris) para que Traefik obtenga el certificado de Let's Encrypt. Desde el 24 nov 2026 se pasa al **proxy de Cloudflare** (nube naranja) con SSL **Full (strict)**, y el dominio lleva el middleware `touchedblock-cloudflare-only@file`, que rechaza (403) a quien entre directo sin pasar por Cloudflare. Detalle en `historia-y-decisiones.md`.
   - Hace falta un dominio real, porque la web está en HTTPS y el navegador bloquea llamadas a una API sin HTTPS.
   - Los dominios `traefik.me` que sugiere Dokploy no sirven: son HTTP.
2. **Project → Create Service → Compose**.
   - Proveedor *Git* (o *GitHub*) con el repo `https://github.com/sukushaing/touched-block.git`, rama `main`.
   - **Compose Path:** `./deploy/docker-compose.yml`. Tipo: Docker Compose.
3. **Environment**: pega el contenido de `deploy/.env` y guarda.
4. **Advanced → Isolated Deployment**: actívalo. Así la API y la base quedan en una red propia y Traefik llega a la API sin mezclarse con otros proyectos.
5. **Domains → Add Domain**:
   - Servicio `api`, host `api.<tu-dominio>`, path `/`, puerto del contenedor **3000**.
   - HTTPS activado, certificado *Let's Encrypt*.
   - Con *Preview Compose* puedes ver las etiquetas que agrega Dokploy.
6. Todavía **no** despliegues: la imagen recién existirá después del primer tag (paso 4 de la sección siguiente).

### Secretos de GitHub (para que el tag despliegue solo)

En GitHub: **repositorio → Settings → Secrets and variables → Actions**. La pestaña **Secrets** tiene el botón *New repository secret*; la pestaña **Variables** tiene *New repository variable*.


| Secreto              | De dónde sale                                                                                                                                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DOKPLOY_URL`        | La dirección con la que abres el panel de Dokploy en el navegador, sin `/` al final (hoy `https://dokploy.sanhueza.pro`; el puerto 3000 del panel está cerrado desde el 24 nov 2026, así que no sirve `http://…:3000`). GitHub tiene que poder llegar a ella desde internet |
| `DOKPLOY_API_KEY`    | En Dokploy: avatar (arriba a la derecha) → **Profile** → sección **API/CLI** → *Generate Token*. Cópialo al tiro: no se vuelve a mostrar                                                                          |
| `DOKPLOY_COMPOSE_ID` | El id del Compose. Es el último tramo de la URL cuando abres el servicio en Dokploy. También se puede ver con `curl -H "x-api-key: <token>" https://<dokploy>/api/project.all` (campo `composeId`)                |



| Variable                        | Valor                                                                                                                                                                            |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_GOOGLE_CLIENT_ID`  | El Client ID. Se puede crear ya                                                                                                                                                  |
| `EXPO_PUBLIC_APPLE_SERVICES_ID` | `app.touchedblock.web`: muestra el botón de Sign in with Apple en la web. **Crearla solo después de publicar la API con Apple web** (sección 6.8); vacía o sin crear = sin botón |
| `EXPO_PUBLIC_API_URL`           | Ya no se usa: `deploy-web.yml` lleva escrita `https://api.touchedblock.app`                                                                                                      |


### Publicar una versión de la API

```bash
git tag v0.1.0
git push origin v0.1.0
```

`.github/workflows/deploy-api.yml` hace lo siguiente:

1. Corre los tests del motor y de la API, con un Postgres de servicio.
2. Construye la imagen y la sube a GHCR con los tags `:v0.1.0` y `:latest`.
3. Llama a `POST $DOKPLOY_URL/api/compose.deploy {composeId}` con la cabecera `x-api-key`.

Si falta un secreto, el último paso falla con un mensaje claro.

**Primera vez:**

1. Configura los 3 secretos y el Compose en Dokploy (sin desplegar).
2. Crea el tag `v0.1.0` y súbelo.
3. Cuando termine el workflow, revisa la visibilidad de la imagen: GitHub → tu perfil → **Packages** → `touched-block-api` → *Package settings*. Si es **privada**, Dokploy no puede bajarla. Tienes dos opciones:
   - Cámbiala a **Public**. Es lo simple, y el código ya es público.
   - O agrega el registro en Dokploy (*Settings → Registry*: `ghcr.io`, tu usuario y un token con `read:packages`).
4. Si el despliegue había fallado por eso, presiona *Deploy* en Dokploy.
5. Comprueba que `https://api.<tu-dominio>/health` responda `{"status":"ok","db":"ok","rulesVersion":3,…}`.
6. Publica la web (*Run workflow* de `deploy-web.yml`); su `EXPO_PUBLIC_API_URL` está en el workflow. Desde ahí aparecen las cuentas y los rankings.

### Volver a una versión anterior

En Dokploy, cambia `API_TAG=v0.1.0` (o la versión que quieras) en Environment y presiona *Deploy*. Para volver a la normalidad, deja `API_TAG=latest`.

La migración `20261127000000_add_data_reset` (reglas v6) solo crea la tabla `DataReset`; el borrado de datos no es una migración (sección 8) y volver de versión no lo deshace.

Las migraciones de Prisma no se deshacen solas. Si la versión nueva cambió el esquema, revisa la compatibilidad antes de volver atrás. Las migraciones del plan de jugabilidad (fases 2 a 5) solo **agregan** tablas, columnas opcionales o con valor por defecto e índices, así que una API anterior sigue funcionando sobre la base nueva (ignora lo que no conoce).

**Límite desde la `v0.9.0`**: la limpieza horaria de la `v0.9.0` borra las filas `week`/`month`/`year` de `BestScore`, que las APIs anteriores a la `v0.8.0` leían. Después de su primera pasada **solo se puede volver a la `v0.8.x`** (lee `day` y `all`; ignora la columna nueva `Run.result`). Las partidas que termine la `v0.8.x` quedan sin `result`: si después se vuelve a la `v0.9.0`, un reintento de su finish responde `409 run_already_finished`, como antes. Decisión aceptada por el usuario (`historia-y-decisiones.md`, "Escalabilidad para 10.000 usuarios").

### Respaldos

El volumen `tb_pgdata` guarda todo. **Decisión D10 (12 nov 2026)**: respaldos funcionando antes de publicar la fase 2. El usuario eligió un volcado en el mismo VPS, sin servicios pagados (12 nov 2026):

- **Tarea programada de Dokploy** `touched-block-respaldo` (en el Compose **API**, pestaña *Schedules*, servicio `tb-db`), todos los días a las **07:00 UTC** (04:00 en Chile). Corre `pg_dump -Fc` (formato comprimido de Postgres) dentro de `tb-db`.
- **Dónde quedan**: en el VPS, en `/var/backups/touched-block/` (`touched_block-AAAAMMDD-HHMMSS.dump`). `deploy/docker-compose.yml` monta esa carpeta en `tb-db` como `/respaldos`.
- **Se borran solos**: la tarea guarda los **7 más recientes** y borra los más viejos (eran 14 hasta el 6 dic 2026; ver abajo "Retención a 7"). Los borra **aunque falle el `pg_dump`**, para que con el disco lleno se recupere sola.
- **Verifica cada respaldo**: lee el archivo nuevo con `pg_restore -l` (escribe cuántas tablas tienen datos) y solo entonces escribe `OK`. Si `pg_dump` falla, borra el `parcial.tmp`, escribe `FALLO` y termina con error; los `.dump` buenos no se tocan (salvo los que pasan de 7). El 12 nov 2026 se probó que corre sola: se movió la hora a unos minutos después, corrió a las 14:24 UTC con `OK` (13 tablas con datos, 142 KB) y se dejó de nuevo a las 07:00.
- **Antes de cada versión con migraciones nuevas**: correr la tarea a mano (*Run now* en Dokploy) y revisar en su registro que diga `OK`.
- **El respaldo diario del proveedor del VPS** copia el disco entero, así que también se lleva estos archivos fuera del VPS. Son complementarios: el del proveedor sirve si se pierde el VPS, pero restaurarlo devuelve todo el servidor (también los otros proyectos) al estado de ese día; el `pg_dump` deja volver solo esta base a un momento exacto, por ejemplo justo antes de una migración, y es consistente aunque la base esté en uso.

Restaurar (solo si hiciera falta; **reemplaza** lo que haya en la base). En la terminal del contenedor `tb-db` en Dokploy:

```bash
ls -la /respaldos
pg_restore -U tb -d touched_block --clean --if-exists /respaldos/touched_block-AAAAMMDD-HHMMSS.dump
```

Para bajar uno al computador: `scp root@<vps>:/var/backups/touched-block/<archivo>.dump .`

#### Retención a 7 (hecho el 6 dic 2026)

Decisión del 6 dic 2026 (`historia-y-decisiones.md`, "Escalabilidad para 10.000 usuarios", H): los respaldos son lo primero que llenaría el disco, y con el comando anterior (`pg_dump … && mv … && borrar viejos && verificar && echo OK`) un `pg_dump` fallido cortaba la cadena antes de borrar los viejos, así que con el disco lleno no se recuperaba sola. El usuario autorizó el cambio y borrar los respaldos del 23 al 30 nov (incluidos los de antes del reinicio de la v6).

Cambiado en Dokploy (tarea `touched-block-respaldo`, id `6AtsUsz9l_pscqlbRMFJ0`; misma hora, servicio y shell `sh`). Dokploy lo corre como `docker exec <tb-db> sh -c '<comando>'`. Comando actual (sin variables de shell, a propósito):

```sh
rm -f /respaldos/parcial.tmp; if pg_dump -U tb -d touched_block -Fc -f /respaldos/parcial.tmp && mv /respaldos/parcial.tmp /respaldos/touched_block-$(date -u +%Y%m%d-%H%M%S).dump; then ls -1t /respaldos/*.dump | tail -n +8 | xargs -r rm -f; ls -1t /respaldos/*.dump | head -n 1 | xargs pg_restore -l | grep -c "TABLE DATA" && ls -la /respaldos && echo OK; else rm -f /respaldos/parcial.tmp; ls -1t /respaldos/*.dump | tail -n +8 | xargs -r rm -f; ls -la /respaldos; echo FALLO; exit 1; fi
```

Comprobado con *Run now* el 7 dic 2026 a las 00:08 UTC: `touched_block-20261207-000845.dump` (162 KB), 16 tablas con datos, `OK`, 7 `.dump` en `/respaldos` y ningún `parcial.tmp`.

### Publicar el plan de jugabilidad (fases 2 a 5)

**Ya se publicó el 12 nov 2026 (API `v0.3.0`)**; el detalle de cómo se hizo está en `pendientes.md`. Estos pasos quedan como referencia para una versión parecida.

La API nueva es **compatible con la web anterior** (campos nuevos opcionales y endpoints nuevos; nada se renombró ni se eliminó), así que el orden es siempre: **API primero, web después**.

1. **Respaldo** de la base (sección anterior): correr a mano la tarea `touched-block-respaldo` y revisar que diga `OK`.
2. **`DAILY_SECRET`** en la pestaña *Environment* de Dokploy (y en tu copia local `deploy/.env`). Sin ella el despliegue falla, porque `deploy/docker-compose.yml` la exige.
3. **Tag de la API** (`git tag vX.Y.Z && git push origin vX.Y.Z`). Al arrancar, el contenedor aplica las migraciones pendientes:
   
   | Migración                               | Qué agrega                                                                                                                                                                                                                     |
   | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
   | `add_user_stats` (fase 2)               | Columnas `Run.bestStreak` y `Run.endReason` (opcionales) y la tabla `UserStats`, con un **relleno inicial**: cada cuenta recibe sus totales de partidas válidas (mejor duración, bloques, partidas). Solo inserta filas nuevas |
   | `add_run_modes_and_challenges` (fase 3) | `Run.mode` (por defecto `normal`: las partidas existentes quedan así sin reescribirse), `Run.challengeCode`, `Run.dailyDate`, `Run.config` (opcionales) y las tablas `Challenge` y `ChallengeEntry`                            |
   | `add_daily_challenge` (fase 4)          | Tablas `DailyChallenge` y `DailyEntry`                                                                                                                                                                                         |
   | `add_mission_rewards` (fase 5)          | Tabla `MissionReward`                                                                                                                                                                                                          |
   | `add_challenge_creator_run_index`       | Índice en `Challenge.creatorRunId` (solo un índice; no toca datos)                                                                                                                                                             |
   

    Ninguna borra ni reescribe datos de jugadores.
4. Verifica `https://api.<tu-dominio>/health` (`status: "ok"`, `rulesVersion: 5`, la versión nueva).
5. **Relleno de rachas** (una vez, después del primer despliegue con la fase 2; **obsoleto**: ya se corrió el 12 nov 2026, y desde la `v0.9.0` salta las partidas sin toques, así que solo alcanzaría a las de los últimos 20 días). La mejor racha no estaba guardada: este script la calcula repitiendo las partidas válidas guardadas de las reglas actuales (las de versiones anteriores no se pueden repetir y quedan sin racha) y sube `UserStats.bestStreak`. Es **idempotente**: si se corta o se corre dos veces, no pasa nada.
   ```bash
    # en el VPS, en la carpeta del Compose (o en la terminal del contenedor "api" de Dokploy, sin "docker compose exec api" y después de `cd /app`)
    docker compose exec api node scripts/backfill-streaks.mjs --dry-run   # prueba: muestra cuántas partidas actualizaría
    docker compose exec api node scripts/backfill-streaks.mjs             # lo hace
   ```

    Muestra al final cuántas partidas repitió y actualizó, cuántas no coinciden con su repetición (no se tocan), y cuántos jugadores subieron su mejor racha. Usa la `DATABASE_URL` del contenedor.
6. **Push de la web** a `main`.

### Publicar las mejoras de escalabilidad (API `v0.9.0`)

**Publicado el 7 dic 2026** (UTC; 6 dic en Chile), con la confirmación expresa del usuario: respaldo manual a las 00:08 UTC (`touched_block-20261207-000845.dump`, `OK`), tag `v0.9.0` (`f7f2bd5`) a las 00:11 UTC (la API arrancó a las 00:15:12 con las dos migraciones aplicadas) y la web desde `main` (`f7f2bd5`) a las 00:17 UTC. La primera limpieza corrió a las 01:15:12 UTC (1 h después del arranque): `Limpieza: 17 récords de semana/mes/año`, sin errores. El APK con la cola y las páginas es el 0.5.3 (sección 5). Qué cambia y por qué: `historia-y-decisiones.md` ("Escalabilidad para 10.000 usuarios") y [`mejoras-escalabilidad.md`](mejoras-escalabilidad.md); contratos en `api.md`. Los pasos quedan como referencia.

Orden (API primero, web después, como siempre: la web nueva solo usa las páginas de los rankings si `/health` anuncia `leaderboardPages`, y la cola de partidas funciona con cualquier API):

1. **Respaldo manual**: *Run now* de `touched-block-respaldo` en Dokploy y revisar que diga `OK`.
2. **Tag `v0.9.0`** desde la rama `escalabilidad` (sin empujar `main` todavía, para que la web no salga antes que la API). Al arrancar se aplican dos migraciones que solo agregan:

   | Migración | Qué hace |
   |---|---|
   | `20261206050605_run_inputs_partial_index` | Índice parcial `Run_finishedAt_inputs_idx` (`finishedAt`) `WHERE inputs IS NOT NULL` (`CREATE INDEX IF NOT EXISTS`, sin `CONCURRENTLY`: corre antes de que arranque la API y la tabla es chica) |
   | `20261206051508_run_result` | `ALTER TABLE "Run" ADD COLUMN "result" JSONB;` (opcional) |

3. Comprobar `https://api.touchedblock.app/health`: `version: "v0.9.0"` y `features` con `leaderboardPages`.
4. **Revisar el log y el disco** en Dokploy. La primera pasada de la limpieza corre **1 h después de arrancar** (`CLEANUP_INTERVAL_MS`) y deja una línea "Limpieza: …" con lo que hizo.
5. **Merge de `escalabilidad` a `main` y push**: despliega la web. Solo después de que la API esté en producción.
6. **APK nuevo** con la versión subida (sección 5), después de que la API esté en producción: los APK 0.5.x no tienen la cola de partidas ni las páginas de los rankings (siguen funcionando con la API nueva).

**Qué borra la primera limpieza (irreversible)**:

- **Todas** las filas `week`/`month`/`year` de `BestScore`: unas 25 como mucho (5 jugadores con ranking desde el reinicio del 28 nov 2026). Desde ahí no se puede volver a una API anterior a la `v0.8.0` (ver "Volver a una versión anterior").
- Toques de partidas válidas y partidas rechazadas de más de 20 días: **ninguna hasta ~18 dic 2026** (todas las partidas son posteriores al reinicio del 28 nov).
- Filas `day` de más de 366 días: **ninguna hasta ~30 nov 2027**.
- El espacio liberado lo reutiliza Postgres (*autovacuum*); el archivo de la base no se achica y no se usa `VACUUM FULL`.

## 4. Desarrollo local con cuentas

- `apps/api/.env` y `apps/client/.env` (ignorados) ya tienen el Client ID real y apuntan a `http://localhost:3000`.
- Para probar sin Google: `AUTH_DEV_FAKE=1` en la API y `EXPO_PUBLIC_AUTH_DEV_FAKE=1` en el cliente. Aparece un login falso "Entrar (dev)", que la API ignora con `NODE_ENV=production`.
- Comandos en [`desarrollo.md`](desarrollo.md).

## 5. App Android (APK)

**Identificador**: `app.touchedblock` (fijo para siempre una vez en Google Play).

**Clave de firma** (fuera del repo):

- `~/.touched-block/release.keystore` (PKCS12, alias `touchedblock`, válida 10 000 días) y `~/.touched-block/keystore.properties` con `TB_UPLOAD_STORE_FILE`, `TB_UPLOAD_KEY_ALIAS`, `TB_UPLOAD_STORE_PASSWORD` y `TB_UPLOAD_KEY_PASSWORD`. En CI se pueden pasar como variables de entorno con esos mismos nombres (`plugins/withReleaseSigning.js`). Sin ninguna de las cuatro, el release sale firmado con la clave debug (solo para probar) y Gradle lo avisa con un `AVISO`; si faltan algunas o el keystore no existe, el build falla con el motivo. Una ruta relativa en `TB_UPLOAD_STORE_FILE` se toma desde `~/.touched-block`. Comprobar con `./gradlew :app:signingReport` (en `android/`): la variante `release` debe mostrar `release.keystore` y el alias `touchedblock`.
- **Respaldada** fuera del PC (hecho por el dueño: 7 dic 2026), en un gestor de contraseñas o una nube privada; mantener ese respaldo al día. Si se pierde, un APK ya instalado no se puede actualizar: hay que desinstalarlo e instalar el nuevo. En Google Play (decidido el 6 dic 2026) Google genera una clave de firma **nueva** y esta pasa a ser la clave de **subida**, que se puede reemplazar si se pierde; los APK firmados con ella y la versión de Play no se actualizan entre sí. Pasos en [`publicar-play-store.md`](publicar-play-store.md), fase 2.
- SHA-1: `B5:7F:86:E8:13:A8:B6:BA:11:90:81:A9:17:3C:4B:1E:0C:CA:58:0A`.

**Google Cloud** (proyecto *Touched Block* → Clientes): además del cliente web hay dos clientes **Android** con el paquete `app.touchedblock`:

- "Android debug (app.touchedblock)", con la SHA-1 de la clave debug de Expo (`5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`);
- "Android release APK (app.touchedblock)", con la SHA-1 de arriba.

y un cliente **iOS** (creado el 18 nov 2026) con el bundle ID `app.touchedblock`: Client ID `1065315828810-pgb0mm5hgvgpi6anuvkv3152q7j1qgka.apps.googleusercontent.com` (no es secreto). En la app va como `iosClientId` (`src/platform/auth.native.ts`, solo en iOS) y su ID invertido, `com.googleusercontent.apps.1065315828810-pgb0mm5hgvgpi6anuvkv3152q7j1qgka`, como `iosUrlScheme` del plugin `@react-native-google-signin/google-signin` en `app.json`.

La app usa el Client ID **web** (`EXPO_PUBLIC_GOOGLE_CLIENT_ID`) como `webClientId` (también en iOS), así que el `idToken` trae la audiencia del cliente web y la API no cambia. Al publicar en Google Play hay que registrar un cliente Android por cada SHA-1 de **firma** que muestre Play Console (Play app signing → App signing key): como Google genera las claves (decidido el 6 dic 2026), son **tres** (firma híbrida). Los dos clientes de arriba se mantienen: siguen sirviendo para el APK repartido a mano y para desarrollo. Ver [`publicar-play-store.md`](publicar-play-store.md), fases 2 y 3.

**Clave de firma de apps de Play** (copiadas el 10 dic 2026 en Play Console → Protegido con Play → Protección de Play Store → Administrar la firma de apps de Play; no son secretas). La página muestra una clave clásica "en uso", una poscuántica y una "clave anterior"; el orden de abajo es el que dio "Copiar todas las huellas digitales del certificado":

| # | SHA-1 | SHA-256 |
|---|---|---|
| 1 | `AA:3F:51:EC:E5:04:A6:77:57:BC:64:2C:41:99:7D:9B:BB:77:03:20` | `D2:A2:0A:04:63:11:EF:32:24:60:E3:85:00:F5:7E:F1:C3:E1:C1:79:8D:98:72:24:33:45:99:C9:58:CB:84:14` |
| 2 | `0F:8F:33:E6:E3:AC:EC:51:72:83:D2:DF:B6:A5:14:8C:C0:3C:9E:E8` | `6B:DE:FD:82:22:95:F7:2D:78:2D:99:6A:1A:47:02:A8:1C:A8:43:A8:B9:05:BA:93:6F:04:68:45:B7:32:3E:EC` |
| 3 | `78:48:A6:23:EC:7A:71:94:52:CF:FC:BA:B3:4E:44:BA:85:C4:6A:ED` | `2E:84:12:B9:BD:B6:99:FA:37:9B:3D:BC:D1:A5:E2:9D:A6:54:65:04:29:32:C2:E4:12:9C:DB:4A:71:F9:55:A1` |

El JSON de Digital Asset Links de esa página usa la SHA-256 `2E:84:…:55:A1` (la 3, la clave clásica en uso; por el orden, su SHA-1 es casi seguro `78:48:A6:…:6A:ED`). Esa SHA-256 es la que irá en `assetlinks.json` si se agregan App Links. La clave de **subida** sigue siendo la SHA-1 `B5:7F:…:58:0A` de arriba.

Cada una de las tres SHA-1 necesita su propio cliente **Android** en Google Cloud con el paquete `app.touchedblock` (no hay que elegir una: así el login funciona con cualquiera de las firmas que entregue Play). Registradas el 10 dic 2026 en el proyecto "touched-block": "Touched Block Android (Play 1)" (`78:48:A6:…:6A:ED`), "(Play 2)" (`0F:8F:33:…:9E:E8`) y "(Play 3)" (`AA:3F:51:…:03:20`). Los clientes "Android release APK", "Android debug", iOS y "Touched Block web" siguen igual.

**Generar el APK** (apunta a la API de producción y no lleva `EXPO_PUBLIC_AUTH_DEV_FAKE`):

```bash
cd apps/client
pnpm exec expo prebuild -p android
cd android
# limpieza: nada de un build anterior (p. ej. el APK de prueba) puede quedar en el release
./gradlew clean
node -e "require('fs').rmSync(require('path').join(require('os').tmpdir(), 'metro-cache'), { recursive: true, force: true })"
EXPO_PUBLIC_API_URL=https://api.touchedblock.app NODE_ENV=production ./gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64
# → app/build/outputs/apk/release/app-release.apk
```

**Generar el AAB para Google Play** (mismo entorno y misma limpieza que el APK; Play pide `.aab`):

```bash
cd apps/client/android
EXPO_PUBLIC_API_URL=https://api.touchedblock.app NODE_ENV=production ./gradlew app:bundleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64 --no-daemon --max-workers=2 -Dorg.gradle.parallel=false
# → app/build/outputs/bundle/release/app-release.aab (copiarlo como entregas/touched-block-X.Y.Z.aab)
```

- Comprobar antes de subirlo: firma con la clave de subida (`keytool -printcert -jarfile app-release.aab`: SHA-1 `B5:7F:86…:58:0A`, no la debug), y con `bundletool dump manifest --bundle app-release.aab` el `versionCode`, `targetSdkVersion` 36 y que no aparezcan `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `USE_BIOMETRIC` ni `USE_FINGERPRINT`.
- Desde la 0.5.4 (7 dic 2026): `android.blockedPermissions` quita los permisos de almacenamiento y los de biometría que trae `androidx.biometric` (dependencia de expo-secure-store; la app no los usa: solo serían necesarios con `requireAuthentication`), y la copia de seguridad de Android respalda solo `files/SQLite/` (récords del invitado) y nunca la sesión, que va en expo-secure-store (`plugins/withBackupRules.js`; motivo en `historia-y-decisiones.md`).
- Si la clave no está en `~/.touched-block/` (p. ej. se movió a un respaldo), Gradle firma con la clave **debug** y solo lo avisa con un `AVISO`: revisar el log antes de usar el resultado, o pasar las cuatro `TB_UPLOAD_*` como variables de entorno (con `TB_UPLOAD_STORE_FILE` en ruta absoluta).

- Las `EXPO_PUBLIC_*` quedan incrustadas en el JavaScript. Antes de un release, abrir una terminal nueva (sin las variables del APK de prueba exportadas) y hacer siempre la limpieza de arriba. Además, `plugins/withReleaseSigning.js` declara esas variables, la del APK de prueba y los archivos `.env` como entradas de la tarea del bundle: si cambian, Gradle lo vuelve a generar.
- Antes de repartirlo, comprobar que el paquete es `app.touchedblock`, que el bundle apunta a `https://api.touchedblock.app` (ni `localhost` ni `api.invalid`) y que al abrirlo no se ve "MODO PRUEBA".

- Versión en `app.json`: **`0.5.7`, `versionCode` 14** (14 dic 2026, para la prueba cerrada de Google Play: recorrido guiado de la pantalla final, que se repite con el botón "?", y páginas legales en el idioma del juego; notas en `play-store/notas-de-version.md`). Compilada desde `8908329` (más el cambio de versión, sin commit al compilar) con el mismo procedimiento que la 0.5.6: `expo prebuild -p android` (rehízo `android/` entero, así que no quedó nada del APK de prueba anterior: `applicationId 'app.touchedblock'`), `clean` (pasó al primer intento, sin tocar `~/.tbcxx/`), caché de Metro borrada, `--no-daemon --max-workers=2 -Dorg.gradle.parallel=false` (`-Xmx2048m`), sin `EXPO_PUBLIC_UNLOCK_ALL`, `TB_TEST_APK` ni `EXPO_PUBLIC_AUTH_DEV_FAKE` (quitadas con `unset`), `EXPO_PUBLIC_API_URL=https://api.touchedblock.app` (manda sobre el `localhost` de `.env`), `EXPO_PUBLIC_GOOGLE_CLIENT_ID` (cliente web) desde `apps/client/.env`, sin emulador abierto y sin `AVISO` de firma en ningún log. Los dos builds salieron al primer intento, sin cortes por memoria.
  - **APK** (`entregas/touched-block-0.5.7.apk`, 86,5 MB, 86 478 417 bytes; 33 min 53 s después del `clean`): `apksigner` verifica con la clave de subida (SHA-1 `B5:7F:86:E8:13:A8:B6:BA:11:90:81:A9:17:3C:4B:1E:0C:CA:58:0A`, esquema v2); `aapt2 dump badging`: `app.touchedblock`, `versionCode` 14, `versionName` 0.5.7, `minSdk` 24, `targetSdk` 36, arm64-v8a, armeabi-v7a y x86_64; permisos: solo `INTERNET` y `VIBRATE` (más `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`).
  - **AAB** (`entregas/touched-block-0.5.7.aab`, 63,5 MB, 63 480 908 bytes; corrida aparte de 1 min 15 s, sin `clean` porque el APK acababa de compilarse): `keytool -printcert -jarfile` da la SHA-1 `B5:7F:86:E8:13:A8:B6:BA:11:90:81:A9:17:3C:4B:1E:0C:CA:58:0A` y `jarsigner -verify` dice `jar verified`; arm64-v8a, armeabi-v7a y x86_64; el manifiesto de `base/` (leído con `aapt2` como en la 0.5.4) tiene `app.touchedblock`, `versionCode` 14, `versionName` 0.5.7, `minSdk` 24, `targetSdk` 36 y los mismos permisos que el APK.
  - **Bundle de JS** (idéntico byte a byte en el APK y en el AAB): trae `https://api.touchedblock.app`, el Client ID web, los textos del recorrido ("Para repetir el tutorial…", "To replay this tour…") y las rutas legales en inglés (`en/privacy`, `en/terms`), y no trae `api.invalid`, `localhost:3000`, `UNLOCK_ALL`, `AUTH_DEV_FAKE` ni la tarjeta vieja "¿Qué es esta barra?". Ojo al buscar textos: Hermes guarda las cadenas con letras no ASCII (tildes, "¿") en UTF-16LE, así que un `grep` normal no encuentra "Para repetir el tutorial, presiona aquí"; buscarlas también como UTF-16LE (p. ej. con Node, `Buffer.from(texto, 'utf16le')`).
  - **Emulador** (14 dic 2026, verificación independiente): `Pixel_Mi_Device`, `adb install -r` encima de la app que había (era la 0.5.4, `versionCode` 11; no se desinstaló) → queda `versionCode` 14 / 0.5.7 y se conservan los datos locales (las partidas anteriores siguen en "Tus partidas"). Abre en inglés (idioma del dispositivo) con la barra de pestañas; una partida sin tocar termina en la pantalla final; el recorrido no se abrió solo (`tb_resexp1` ya estaba puesto) y con el botón "?" corre entero (la línea de etapas, la barra azul, … hasta "Your latest games" → "Finish", desplazando la pantalla a cada paso); Rankings carga el ranking mundial real desde `https://api.touchedblock.app`; en el Perfil, "Privacy Policy" abre una pestaña de Chrome en `https://touchedblock.app/en/privacy/?lang=en` (página en inglés, selector en EN). Logcat sin `FATAL EXCEPTION` ni `ANR`; el proceso de la app es el mismo durante toda la prueba. Detalle menor: el primer toque en "Rankings" justo después de cerrar el recorrido no hizo nada; el segundo sí. Antes, el agente que compiló no la había probado en el emulador (lo nuevo, `components/tour/ResultsTour.tsx` y `lib/legalUrl.ts`, se había probado en el navegador).
- Versión anterior: **`0.5.6`, `versionCode` 13** (la que se subió a "Prueba cerrada - Alpha" el 14 dic 2026) (11 dic 2026, para la prueba cerrada de Google Play: la barra de pestañas queda solo con íconos tras 5 visitas a cada pestaña; notas de la versión en `play-store/notas-de-version.md`). Compilada desde `18a1826` más el cambio de 3 a 5 visitas (todavía sin commit al compilar) con el mismo procedimiento que la 0.5.5: `expo prebuild -p android`, `clean`, caché de Metro borrada, `--no-daemon --max-workers=2 -Dorg.gradle.parallel=false` (`-Xmx2048m`), sin `EXPO_PUBLIC_UNLOCK_ALL`, `TB_TEST_APK` ni `EXPO_PUBLIC_AUTH_DEV_FAKE` (comprobado en el entorno), `EXPO_PUBLIC_GOOGLE_CLIENT_ID` (cliente web) desde `apps/client/.env`, sin emulador abierto y sin `AVISO` de firma en el log. El primer `./gradlew clean` falló en `:expo-modules-core:externalNativeBuildCleanRelease` (`ninja` no pudo regenerar `build.ninja` en `~/.tbcxx/`): se borró la carpeta del proyecto en `~/.tbcxx/` (`desarrollo.md`) y el segundo intento pasó.
  - **APK** (`entregas/touched-block-0.5.6.apk`, 86,5 MB; 23 min 50 s con la limpieza): `apksigner` verifica con la clave de subida (SHA-1 `B5:7F:86:E8:13:A8:B6:BA:11:90:81:A9:17:3C:4B:1E:0C:CA:58:0A`, esquema v2); `aapt2 dump badging`: `app.touchedblock`, `versionCode` 13, `versionName` 0.5.6, `targetSdk` 36, arm64-v8a, armeabi-v7a y x86_64; permisos: solo `INTERNET` y `VIBRATE` (más `app.touchedblock.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`); el bundle trae `https://api.touchedblock.app` y el Client ID web, y no trae `api.invalid`, `localhost:3000`, `UNLOCK_ALL` ni `AUTH_DEV_FAKE` (los textos "MODO PRUEBA" y "Entrar (dev)" están, igual que en la 0.5.5, porque son entradas de `i18n` que solo se muestran con esas banderas).
  - **AAB** (`entregas/touched-block-0.5.6.aab`, 63,5 MB, 63 469 329 bytes; 12 dic 2026, corrida aparte de 1 min 57 s, al primer intento, sin `clean` porque el APK acababa de compilarse; el bundle de JS se volvió a generar con Metro). El primer `bundleRelease` (11 dic) se había cortado a medio compilar porque el equipo se quedó sin memoria. Mismo entorno que el APK, sin `AVISO` de firma en el log: `keytool -printcert -jarfile` da la SHA-1 `B5:7F:86:E8:13:A8:B6:BA:11:90:81:A9:17:3C:4B:1E:0C:CA:58:0A` y `jarsigner -verify` dice `jar verified`; arm64-v8a, armeabi-v7a y x86_64; el manifiesto de `base/` (leído con `aapt2` como en la 0.5.4) tiene `app.touchedblock`, `versionCode` 13, `versionName` 0.5.6, `minSdk` 24, `targetSdk` 36 y solo `INTERNET` y `VIBRATE` (más `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`); `base/assets/index.android.bundle` trae `https://api.touchedblock.app` y el Client ID web, y no trae `api.invalid`, `localhost:3000`, `UNLOCK_ALL` ni `AUTH_DEV_FAKE`.
  - **Emulador**: no se probó (por la falta de memoria). La única diferencia con la 0.5.5 es de interfaz (`lib/navLabels.ts`), ya probada en el navegador y en el emulador con el cliente de desarrollo.
- Antes: **`0.5.5`, `versionCode` 12** (la que se subió a la prueba interna y a "Prueba cerrada - Alpha") (8 dic 2026, para Google Play: la app en español e inglés, con `expo-localization` y `supportedLocales: es, en`, que genera `res/xml/locales_config.xml` y `android:localeConfig` para el idioma por app de Android 13+). Compilada desde `d02034a` con el mismo procedimiento que la 0.5.4: `expo prebuild -p android`, `clean`, caché de Metro borrada, `--no-daemon --max-workers=2 -Dorg.gradle.parallel=false` (`-Xmx2048m`), sin `EXPO_PUBLIC_UNLOCK_ALL`, `TB_TEST_APK` ni `EXPO_PUBLIC_AUTH_DEV_FAKE`, sin emulador ni servidores de desarrollo abiertos y sin `AVISO` de firma en ningún log:
  - **APK** (`entregas/touched-block-0.5.5.apk`, 86,5 MB; 22 min con la limpieza): `apksigner` verifica con la clave de subida (SHA-1 `B5:7F:86…:58:0A`, esquema v2); `app.touchedblock`, `versionCode` 12, `versionName` 0.5.5, `minSdk` 24, `targetSdk` 36, arm64-v8a, armeabi-v7a y x86_64; permisos: solo `INTERNET` y `VIBRATE` (más `app.touchedblock.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, de androidx.core); `allowBackup`, `fullBackupContent`, `dataExtractionRules` y `localeConfig` presentes, y `locales_config` con `es` y `en`; el bundle trae `https://api.touchedblock.app` (ni `api.invalid` ni `localhost`).
  - **AAB** (`entregas/touched-block-0.5.5.aab`, 63,5 MB; corrida aparte de 68 s): `keytool -printcert -jarfile` da la SHA-1 `B5:7F:86…:58:0A` y `jarsigner -verify` dice `jar verified`; arm64-v8a, armeabi-v7a y x86_64; el manifiesto de `base/` (leído con `aapt2` como en la 0.5.4) tiene `versionCode` 12, `versionName` 0.5.5, `minSdk` 24, `targetSdk` 36, los mismos permisos, las reglas de respaldo y `localeConfig` (`base/res/xml/locales_config.xml`); el bundle apunta a la API de producción.
  - **Emulador** (Android 16, `adb install -r` encima de la 0.5.4, sin desinstalar; capturas en `entregas/capturas-0.5.5/`): con el dispositivo en `es-CL` la app sale en español y en `en-US` en inglés; "Idioma" → English en el Perfil cambia todo al instante y sigue en inglés después de `am force-stop`; el idioma por app (`cmd locale set-app-locales`, lo mismo que Ajustes → Apps → Touched Block → Idioma) se aplica al **arrancar en frío** (con la app abierta, el cambio no se ve hasta reiniciarla) y **solo mientras el jugador no haya elegido un idioma en el Perfil**: después manda lo elegido en el Perfil (`tb_lang1`), que se puede volver a cambiar ahí en cualquier momento. Una partida de invitado en inglés termina ("Time's up!", camino de etapas "17 s short of number 4", oferta de login "Sign in with Google") y Compartir abre la hoja de Android con la tarjeta en inglés ("Guest", "blocks"); sin cierres en logcat. Recién encendido el emulador, la app se vio **en negro** en los tres primeros arranques (unos 2 min, en español y en inglés, aun con `force-stop`), con las vistas montadas, `Running "main"` y sin errores de JS en logcat; después de volver al inicio de Android y abrirla de nuevo se dibujó normal y no volvió a pasar en el resto de la prueba (una decena de arranques). Parece del emulador (GPU recién iniciada), pero hay que mirarlo en un teléfono (`pendientes.md`). Se dejó el emulador en `en-US`, sin idioma por app, y la app en Español.
- Antes: `0.5.4`, `versionCode` 11 (7 dic 2026, para Google Play: token de sesión en expo-secure-store, reglas de copia de seguridad y sin permisos de almacenamiento ni de biometría). Se compiló primero desde `7c9bc7c` (APK 87,1 MB y AAB 63,7 MB, que todavía pedían `USE_BIOMETRIC` y `USE_FINGERPRINT`) y, sin haberla subido a ninguna parte, se **recompiló el 7 dic 2026** con el mismo `versionCode` después de agregar esos dos permisos a `blockedPermissions` (motivo en `historia-y-decisiones.md`). La recompilación: `expo prebuild -p android` (rehace `android/`), `clean`, la caché de Metro borrada y `--no-daemon --max-workers=2 -Dorg.gradle.parallel=false` (`-Xmx2048m` en `gradle.properties`), sin `EXPO_PUBLIC_UNLOCK_ALL`, `TB_TEST_APK` ni `EXPO_PUBLIC_AUTH_DEV_FAKE`, con el emulador y los servidores de desarrollo cerrados, y sin `AVISO` de firma en ningún log:
  - **APK** (`entregas/touched-block-0.5.4.apk`, 87,1 MB; 17 min 2 s): `apksigner` verifica con la clave de subida (SHA-1 `B5:7F:86…:58:0A`, esquema v2); `app.touchedblock`, `versionCode` 11, `versionName` 0.5.4, `minSdk` 24, `targetSdk` 36, arm64-v8a, armeabi-v7a y x86_64; `aapt2 dump permissions`: solo `INTERNET` y `VIBRATE` (más `app.touchedblock.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, el permiso propio de firma que define androidx.core; no es un permiso del sistema), sin `USE_BIOMETRIC`, `USE_FINGERPRINT`, `READ/WRITE_EXTERNAL_STORAGE` ni `AD_ID`; `allowBackup`, `fullBackupContent` (`tb_backup_rules`) y `dataExtractionRules` (`tb_data_extraction_rules`) presentes; el bundle trae `https://api.touchedblock.app` (ni `api.invalid` ni `localhost`).
  - **AAB** (`entregas/touched-block-0.5.4.aab`, 63,7 MB; corrida aparte de 1 min 5 s): `keytool -printcert -jarfile` da la SHA-1 `B5:7F:86…:58:0A` y `jarsigner -verify` dice `jar verified` (el aviso de cadena PKIX es normal en un certificado propio); arm64-v8a, armeabi-v7a y x86_64; el manifiesto de `base/` (leído con `aapt2` armando un APK proto con `base/manifest/AndroidManifest.xml` y `base/resources.pb`, porque no hay un `bundletool` ejecutable) tiene `versionCode` 11, `versionName` 0.5.4, `minSdk` 24, `targetSdk` 36, los mismos permisos que el APK y las reglas de respaldo; el bundle apunta a `https://api.touchedblock.app`.
  - **Emulador** (Android 16, `adb install -r` encima de la primera compilación de la 0.5.4, sin desinstalar): después de instalar, `dumpsys package` muestra solo `INTERNET` y `VIBRATE`; la app arranca sin "MODO PRUEBA", una partida de invitado termina y se guarda ("Ahora" en Tus partidas, con la oferta de iniciar sesión, que solo sale si el servidor la validó), y Compartir abre la hoja de Android con la imagen; sin cierres de la app en logcat. Con la primera compilación también se vieron el Perfil con el aviso de condiciones y los enlaces legales (capturas en `entregas/capturas-0.5.4/`). El login con Google no se puede completar en el emulador (no tiene cuenta de Google): con la primera compilación, tras tocar el botón la app quedó sin responder a los toques hasta pasar a segundo plano y volver, y después mostró "No se pudo iniciar sesión con Google…" (revisar en un teléfono real; `pendientes.md`). No se pudo probar el paso de la sesión de expo-sqlite al almacenamiento seguro (el emulador no tenía sesión).

  Versión repartible anterior: `0.5.3`, `versionCode` 10 (reglas v6; lo de la 0.5.2 más la cola de partidas `tb_pend1` y los rankings con "Actualizado hasta ayer" y páginas). APK de release generado el 7 dic 2026 desde `58df5a0` (`entregas/touched-block-0.5.3.apk`, ignorado por git, 87,0 MB; build de 20 min con `--no-daemon --max-workers=2 -Dorg.gradle.parallel=false` y `-Xmx2048m`): firma de release (SHA-1 `B5:7F:86…:58:0A`), paquete `app.touchedblock`, bundle con `https://api.touchedblock.app`, pantalla de arranque propia; instalado encima de la 0.5.2 en el emulador y probado contra producción (`pendientes.md`). Falta probarlo en un teléfono antes de repartirlo. (La 0.5.2, `versionCode` 9, del 3 dic, la 0.5.1, `versionCode` 8, del 2 dic, la 0.5.0, `versionCode` 7, del 1 dic, y la 0.4.0, `versionCode` 6, del 27 nov, no llegaron a repartirse.)
- Si la máquina anda corta de memoria (otro build de Gradle o el emulador abiertos), el build puede caerse: lanzarlo con `--max-workers=2 -Dorg.gradle.parallel=false --no-daemon`.
- Subir `android.versionCode` (y `version`) en `app.json` en cada APK que se reparta: Android no instala encima una versión con el mismo `versionCode`.
- La API no necesita CORS para la app, porque las apps no envían `Origin`.
- Los APK anteriores a noviembre de 2026 apuntaban a `https://vps23906.cubepath.net`. Ese dominio se quitó de Dokploy el 24 nov 2026 (solo quedaba un APK, en un celular de prueba): esos APK ya no se conectan a la API.
- La app comparte enlaces con `https://web.touchedblock.app/` (`config.siteUrl`) y abre las páginas legales de `https://touchedblock.app/` (`config.landingUrl`).

### APK de prueba (todo desbloqueado, sin tocar producción)

Para probar en el emulador o en un teléfono antes de publicar. **No se sube ni se reparte.**

- Se instala **junto** a la app real, sin tocar sus datos: id `app.touchedblock.prueba` y firma **debug**. Lo hace `plugins/withReleaseSigning.js` cuando Gradle ve `TB_TEST_APK=1` (no lee las claves de subida). Sin esa variable no cambia nada.
- `EXPO_PUBLIC_UNLOCK_ALL=1` desbloquea los 55 premios, muestra el rótulo "MODO PRUEBA" y, en la Colección, la sección "Galería de prueba" (todas las insignias y logros en grande). Lo que se tiene de verdad sigue calculándose de las estadísticas, así que las celebraciones funcionan igual.
- La API es ficticia (`https://api.invalid`, dominio que nunca resuelve) con un client ID inventado: se ven las pestañas y los premios de cuenta y de reto, nada llega a producción, y es esperable ver errores de conexión en rankings y reto diario. No sirve para probar flujos con cuenta (esos van con la app de desarrollo y la API local, `desarrollo.md`).
- Antes, guardar aparte el `app-release.apk` anterior: este build lo reemplaza.

```bash
cd apps/client
pnpm exec expo prebuild -p android
cd android
./gradlew clean
TB_TEST_APK=1 EXPO_PUBLIC_UNLOCK_ALL=1 EXPO_PUBLIC_API_URL=https://api.invalid EXPO_PUBLIC_GOOGLE_CLIENT_ID=prueba NODE_ENV=production ./gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64
# copiar app/build/outputs/apk/release/app-release.apk como touched-block-prueba.apk
```

Comprobar: paquete `app.touchedblock.prueba` (`aapt dump badging`), firma debug (`apksigner`) y `api.invalid` en el bundle (las variables del comando mandan sobre `apps/client/.env`). `lib/unlockGuard.test.ts` vigila que la bandera de desbloqueo no aparezca en los workflows, en la configuración del cliente ni en el comando del APK que se reparte (lee este documento).

### App iOS (EAS Build)

La app de iPhone se compila en la nube con EAS (no hay Mac): `apps/client/eas.json` (perfiles `development` y `production`, variables públicas de producción, número de build remoto) y `.easignore` en la raíz. Estrategia de pocos builds, comandos y la lista para la App Store en [`publicar-app-store.md`](publicar-app-store.md).

## 6. Sign in with Apple (app iOS y web)

Qué botón de login se ve en cada plataforma:


| Plataforma    | Botones                 | Condición                                                                                                                   |
| ------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Android (APK) | Solo Google             | —                                                                                                                           |
| App iOS       | Apple (arriba) y Google | Apple: cuando iOS confirma que está disponible                                                                              |
| Web           | Apple (arriba) y Google | Apple: solo si el build tiene `EXPO_PUBLIC_APPLE_SERVICES_ID` (variable del repositorio). Sin ella, la web se ve como antes |


Por qué: Apple exige ofrecer Sign in with Apple en la app iOS si tiene otro login social (guía 4.8) y, si se puede crear cuenta con Apple, revocar su token al eliminar la cuenta (guía 5.1.1(v)). En la web no es obligatorio, pero así quien juega en el iPhone y en el computador entra con la misma cuenta. El código ya está (ver `api.md`, `POST /auth/apple`); lo que sigue es la configuración, que **solo puede hacer el dueño de la cuenta de Apple**.

Documentación oficial usada (revisada el 18 nov 2026):

- Configurar el entorno: [https://developer.apple.com/documentation/signinwithapple/configuring-your-environment-for-sign-in-with-apple](https://developer.apple.com/documentation/signinwithapple/configuring-your-environment-for-sign-in-with-apple)
- Services ID para la web: [https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web](https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web)
- Crear la clave privada: [https://developer.apple.com/help/account/keys/create-a-private-key](https://developer.apple.com/help/account/keys/create-a-private-key) y su Key ID: [https://developer.apple.com/help/account/keys/get-a-key-identifier](https://developer.apple.com/help/account/keys/get-a-key-identifier)
- Avisos servidor a servidor: [https://developer.apple.com/help/account/configure-app-capabilities/enabling-server-to-server-notifications](https://developer.apple.com/help/account/configure-app-capabilities/enabling-server-to-server-notifications) y [https://developer.apple.com/documentation/signinwithapple/processing-changes-for-sign-in-with-apple-accounts](https://developer.apple.com/documentation/signinwithapple/processing-changes-for-sign-in-with-apple-accounts)
- Sign in with Apple JS (web): [https://developer.apple.com/documentation/signinwithapple/configuring-your-webpage-for-sign-in-with-apple](https://developer.apple.com/documentation/signinwithapple/configuring-your-webpage-for-sign-in-with-apple)
- Canje y revocación del token: [https://developer.apple.com/documentation/signinwithapplerestapi/generate-and-validate-tokens](https://developer.apple.com/documentation/signinwithapplerestapi/generate-and-validate-tokens)

Los nombres de menús y botones de Apple están en inglés (así aparecen en su sitio). Apple cambia su interfaz de vez en cuando: si algún botón no calza exacto, la idea es la misma.

### 6.0 Antes de empezar

- **Membresía del Apple Developer Program** (pago anual, USD 99; [https://developer.apple.com/programs/](https://developer.apple.com/programs/)). Sin ella no aparece *Certificates, Identifiers & Profiles*. Una cuenta de Apple gratis **no** sirve.
- Entrar con el rol **Account Holder** o **Admin** (los otros roles no pueden crear claves).
- Tener a mano: acceso a Dokploy (pestaña *Environment* del Compose de la API) y a GitHub (*Settings* del repositorio).
- Los identificadores que usa el código (no cambiarlos sin cambiar también el código y las variables):
  - **App ID / bundle ID** de la app iOS: `app.touchedblock` (en `apps/client/app.json`).
  - **Services ID** de la web: `app.touchedblock.web` (puede ser otro, pero tiene que ser el mismo en Apple, en `APPLE_AUDIENCES` y en `EXPO_PUBLIC_APPLE_SERVICES_ID`).
  - **Return URL** de la web: `https://web.touchedblock.app/` (con la `/` final: el cliente la arma como `origen + "/"` y Apple exige que sea idéntica).

Orden recomendado (cada paso se comprueba antes de pasar al siguiente):

1. Apple Developer: App ID (6.1), Services ID (6.2), clave `.p8` (6.3), Team ID (6.4).
2. Convertir la clave a una línea (6.5) y pegar las variables en Dokploy (6.6).
3. Publicar la API con un tag nuevo (6.7).
4. Crear la variable de la web en GitHub y volver a publicar la web (6.8).
5. Probar (6.9).

Lista de verificación completa (marcar a medida que se avanza). **Hecha completa el 19 nov 2026**; se deja para repetirla si hay que rehacer algo (por ejemplo, una clave nueva). Si el botón de Apple no aparece en la web, revisar que el último despliegue de la web sea **posterior** a la creación de la variable: el valor queda fijo al compilar.

- [x] **Apple Developer**: Sign in with Apple activado en el App ID `app.touchedblock` (6.1).
- [x] **Apple Developer**: Services ID `app.touchedblock.web` con el dominio `web.touchedblock.app` y la Return URL `https://web.touchedblock.app/` (6.2).
- [x] **Apple Developer**: clave `.p8` descargada y guardada en el gestor de contraseñas; anotar su Key ID (6.3) y el Team ID (6.4).
- [x] **Opcional**: avisos servidor a servidor apuntando a `https://api.touchedblock.app/auth/apple/notifications` (6.1).
- [x] **Telegram** (avisos de reportes; pasos detallados en la sección 7, ["Avisos por Telegram"](#avisos-por-telegram)):
  - [x] Crear el bot con **@BotFather** (`/newbot`, nombre "Touched Block Moderación", usuario terminado en `bot`) y guardar el **token** en el gestor de contraseñas.
  - [x] Abrir el bot nuevo y tocar **Iniciar** (`/start`); sin esto el bot no puede escribirte.
  - [x] Obtener el **chat id**: `https://api.telegram.org/bot<TOKEN>/getUpdates` → número después de `"chat":{"id":` (o, después del tag, `node scripts/telegram-test.mjs --chat-id`).
- [x] **Dokploy → Environment**: `APPLE_AUDIENCES=app.touchedblock,app.touchedblock.web`, `APPLE_CLIENT_ID=app.touchedblock`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (en una línea, 6.5–6.6). Si se quieren los endpoints `/admin/*`, también `ADMIN_TOKEN` (sección 7). Para recibir cada reporte en el celular, también `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` (sección 7, "Avisos por Telegram"; opcionales). Guardar (todavía sin *Deploy*: lo hace el tag).
- [x] **Respaldo**: correr a mano la tarea `touched-block-respaldo` y revisar que diga `OK` (la versión trae migraciones nuevas).
- [x] **Tag de la API** (6.7): lo crea Claude cuando el usuario le avisa; o `git tag vX.Y.Z && git push origin vX.Y.Z`. Comprobar `https://api.touchedblock.app/health`: versión nueva y `features` con `moderation`.
- [x] **Probar Telegram**: en los logs de `api` debe decir `Avisos de reportes por Telegram activados.`; luego, en la terminal del contenedor `api`, `cd /app` y `node scripts/telegram-test.mjs` y comprobar que llega el mensaje "✅ Prueba de avisos de Touched Block".
- [x] **Nombres antiguos**: `check-usernames.mjs` (sección 7) y revisar la lista antes de renombrar.
- [x] **Recién ahora, GitHub → Variables**: `EXPO_PUBLIC_APPLE_SERVICES_ID=app.touchedblock.web` y volver a correr *Desplegar la web en Cloudflare* (6.8).
- [x] **Probar** en `https://web.touchedblock.app` (6.9): entrar con Apple, cerrar sesión, volver a entrar (el nombre se mantiene), eliminar una cuenta de prueba y comprobar que desaparece de *Iniciar sesión con Apple* en account.apple.com.
- [x] **Avisarle a Claude** para actualizar la política de privacidad, los términos y `/eliminar-cuenta/` (hecho el 19 nov 2026: dicen que con Apple se entra en la web y, cuando exista, en la app para iPhone).

**No crear la variable de la web (paso 4) antes de publicar la API nueva (paso 3)**: la API de producción `v0.4.0` no conoce el campo `redirectUri` y respondería `400 validation_error` al login con Apple. Mientras la variable no exista, la web publicada en cada push a `main` funciona igual que hoy con la API `v0.4.0`.

### 6.1 App ID con Sign in with Apple (lo usan la app iOS y la web)

1. Abre [https://developer.apple.com/account/resources](https://developer.apple.com/account/resources) (o [https://developer.apple.com/account](https://developer.apple.com/account) → **Certificates, Identifiers & Profiles**).
2. En la barra lateral, **Identifiers**. Arriba a la derecha, el filtro debe decir **App IDs**.
3. Busca `app.touchedblock` y ábrelo.
   - Si no existe: botón **+** (arriba a la izquierda) → **App IDs** → **Continue** → tipo **App** → **Continue** → *Description* "Touched Block", *Bundle ID* **Explicit** = `app.touchedblock` → sigue con el punto 4 en esa misma pantalla.
4. En la pestaña **Capabilities**, marca **Sign in with Apple** y presiona **Edit** (o **Configure**) a su derecha:
   - Elige **Enable as a primary App ID**.
   - **Server-to-Server Notification Endpoint**: `https://api.touchedblock.app/auth/apple/notifications` (opcional, recomendado: si alguien deja de usar su Apple ID con el juego o lo borra, la API borra su cuenta). Apple acepta una sola URL por grupo de apps y la exige con esquema, dominio y ruta.
   - **Save** en el cuadro.
5. **Save** arriba a la derecha y confirma (**Confirm**) si Apple avisa que se invalidan los perfiles de aprovisionamiento. EAS los regenera solo en el próximo build; si los hiciste a mano, regénéralos.
6. En `app.json` ya están `ios.usesAppleSignIn: true` y el plugin `expo-apple-authentication`, que agregan el *entitlement* a la app.

Comprobar: en **Identifiers → app.touchedblock**, la casilla **Sign in with Apple** queda marcada.

### 6.2 Services ID para la web

1. **Certificates, Identifiers & Profiles → Identifiers** → botón **+**.
2. Elige **Services IDs** → **Continue**.
3. *Description*: `Touched Block web` (es lo que ve la persona en la ventana de Apple). *Identifier*: `app.touchedblock.web`. → **Continue** → **Register**.
4. Vuelve a la lista. Arriba a la derecha cambia el filtro de **App IDs** a **Services IDs** y abre `app.touchedblock.web`.
5. Marca **Sign in with Apple** → **Configure**. En el cuadro:
   - **Primary App ID**: `app.touchedblock` (el del paso 6.1).
   - **Domains and Subdomains**: `web.touchedblock.app` (solo el dominio, sin `https://` ni `/`).
   - **Return URLs**: `https://web.touchedblock.app/` (exacta, con `https://` y la `/` final). Apple no acepta `localhost` ni IPs (ver 6.10).
   - **Next** → **Done**.
6. **Continue** → **Save**.

Según la documentación actual de Apple, para dominios y subdominios **no hace falta subir un archivo de verificación**. Si aun así el cuadro muestra un botón **Download**/**Verify** junto al dominio, ver "Dominio no verificado" en 6.11.

Comprobar: al reabrir el Services ID, **Sign in with Apple** está marcado y en **Configure** aparecen el dominio y la Return URL.

### 6.3 Clave privada (`.p8`) para el canje y la revocación

La API firma con esta clave el `client_secret` que Apple pide para canjear el `authorizationCode` y revocar el token al eliminar la cuenta. La misma clave sirve para la app (`app.touchedblock`) y para la web (`app.touchedblock.web`), porque el Services ID está agrupado con el App ID principal. Apple permite como máximo **dos** claves por App ID principal.

1. **Certificates, Identifiers & Profiles → Keys** (barra lateral) → botón **+**.
2. *Key Name*: `Touched Block Sign in with Apple`.
3. Marca **Sign in with Apple** → **Configure** (a la derecha) → *Primary App ID*: `app.touchedblock` → **Save**.
4. **Continue** → revisa → **Register** (o **Confirm**).
5. **Download**. Baja un archivo `AuthKey_XXXXXXXXXX.p8`.
   - **Solo se puede descargar una vez**: Apple no lo guarda. Guárdalo en el gestor de contraseñas. **Nunca** en el repo (es público).
   - Si se pierde: crea otra clave, cambia las variables y revoca la vieja (**Keys** → la clave → **Revoke**).
6. **Done**.
7. **Key ID**: en **Keys**, haz clic en la clave; el identificador (10 caracteres) aparece debajo del nombre. También es la parte `XXXXXXXXXX` del nombre del archivo.

### 6.4 Team ID

En [https://developer.apple.com/account](https://developer.apple.com/account), baja hasta **Membership details**: el **Team ID** son 10 caracteres (letras y números). También aparece arriba a la derecha, junto al nombre del equipo, en *Certificates, Identifiers & Profiles*.

### 6.5 Pasar el `.p8` a una sola línea (Windows)

La pestaña *Environment* de Dokploy guarda una variable por línea, así que la clave va en **una línea** con `\n` (barra invertida y n, dos caracteres) en lugar de cada salto de línea. La API los vuelve a convertir.

En PowerShell (cambia la ruta por la de tu archivo); deja el resultado en el portapapeles:

```powershell
(Get-Content -Raw "$env:USERPROFILE\Downloads\AuthKey_XXXXXXXXXX.p8").Trim() -replace '\r?\n', '\n' | Set-Clipboard
```

Debe quedar así (todo en una línea, sin comillas):

```
-----BEGIN PRIVATE KEY-----\nMIGTAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBHkwdwIBAQQg...\n-----END PRIVATE KEY-----
```

Para revisarlo antes de pegarlo, quita `| Set-Clipboard` y se imprime en la consola. No lo pegues en chats ni en issues.

### 6.6 Variables en Dokploy

Dokploy → proyecto **Touched Block** → Compose **API** → pestaña **Environment**. Agrega estas líneas al final (y lo mismo en la copia local `deploy/.env`, que está ignorada por git):

```
APPLE_AUDIENCES=app.touchedblock,app.touchedblock.web
APPLE_CLIENT_ID=app.touchedblock
APPLE_TEAM_ID=<Team ID, 10 caracteres>
APPLE_KEY_ID=<Key ID, 10 caracteres>
APPLE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\nMIGT...\n-----END PRIVATE KEY-----
```

- `APPLE_AUDIENCES`: audiencias aceptadas del `identityToken`. El de la app trae `aud = app.touchedblock`; el de la web, `aud = app.touchedblock.web`. **Las dos**, separadas por coma y sin espacios, con el bundle ID **primero** (sin la segunda, el login web responde `401 invalid_provider_token`).
- `APPLE_CLIENT_ID`: el bundle ID. Es el `client_id` de respaldo para los tokens guardados sin él; cada token nuevo se canjea y revoca con el `client_id` de su propio login (el `aud` del token), que la API guarda cifrado junto al token.
- `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`: de 6.3–6.5. Sin alguna, el login con Apple funciona igual, pero no se guarda el token y no se podrá revocar (aviso en el log).
- `APPLE_TOKEN_KEY` (opcional, recomendada): clave con que la API cifra el refresh token de Apple que guarda (uno por cuenta, solo para revocarlo al eliminar la cuenta). Generarla con `openssl rand -base64 48` y pegarla en Dokploy → Environment (mínimo 32 caracteres). Sin ella se usa la derivada de `JWT_SECRET`, como hasta ahora; los tokens ya cifrados con esa clave se siguen leyendo. Con ella definida se puede rotar `JWT_SECRET` sin perder la revocación. **Una vez definida, no cambiarla**: los tokens cifrados con ella dejarían de poder leerse. **Nunca en el repo**.
- `CORS_ORIGINS` no cambia: ya incluye `https://web.touchedblock.app`.

**Save**. No hace falta *Deploy* todavía: el tag del paso siguiente despliega con estas variables. (Si despliegas ahora, la `v0.4.0` las ignora sin problema.)

### 6.7 Publicar la API nueva (tag)

La API con Apple web, el canje con el Services ID y la migración `20261118190000_add_identity_provider_refresh_token` (y las que haya en `main` en ese momento) se publica con el siguiente tag, p. ej.:

```bash
git tag v0.5.0
git push origin v0.5.0
```

`deploy-api.yml` corre los tests, sube la imagen y despliega en Dokploy (sección 3, "Publicar una versión de la API"). La API aplica las migraciones al arrancar.

Comprobar:

- `https://api.touchedblock.app/health` responde `{"status":"ok","db":"ok",…}`.
- En Dokploy → Compose **API** → **Logs** del servicio `api`, al arrancar no hay errores. El aviso `Revocación de Sign in with Apple desactivada: faltan …` aparece solo después de un login con Apple y significa que falta o está vacía una variable de 6.6.

### 6.8 Botón de Apple en la web (variable de GitHub)

1. GitHub → repositorio → **Settings → Secrets and variables → Actions** → pestaña **Variables** → **New repository variable**.
2. *Name*: `EXPO_PUBLIC_APPLE_SERVICES_ID`. *Value*: `app.touchedblock.web` → **Add variable**.
3. Vuelve a publicar la web: pestaña **Actions** → workflow **Desplegar la web en Cloudflare** → **Run workflow** (rama `main`). También vale cualquier push a `main` que toque el cliente.

`deploy-web.yml` pasa la variable a `expo export` (queda dentro del JS: no es secreta). Vacía o sin crear = sin botón de Apple. Para apagar el botón: borra la variable (o déjala vacía) y vuelve a publicar.

### 6.9 Probar

**Web** (en `https://web.touchedblock.app`, Safari o Chrome, de preferencia en una ventana privada):

1. Perfil → aparece **Iniciar sesión con Apple** (blanco, arriba del de Google, del mismo tamaño).
2. Al tocarlo se abre una ventana de Apple. La primera vez pide compartir nombre y correo (prueba también "Ocultar mi correo").
3. Vuelve con la sesión iniciada. El nombre de usuario sale del nombre de Apple (p. ej. `ana.perez`).
4. Cierra sesión y entra de nuevo: Apple ya **no** manda el nombre; la cuenta es la misma y el nombre guardado no cambia.
5. En el log de la API no debe aparecer `No se pudo guardar el token de Apple…`.
6. Eliminar la cuenta desde el Perfil: en [https://account.apple.com](https://account.apple.com) → **Inicio de sesión y seguridad → Iniciar sesión con Apple**, "Touched Block web" debe desaparecer (puede tardar un poco).
7. Para repetir el "primer login" (con nombre): en esa misma página de Apple, deja de usar Iniciar sesión con Apple con Touched Block y entra otra vez.

**App iOS** (en un iPhone real; necesita Mac o EAS Build):

- Botón de Apple (blanco, arriba del de Google), primer login con nombre y correo, segundo login sin nombre, eliminar cuenta y ver que la app desaparece de *Ajustes → [tu nombre] → Iniciar sesión con Apple*; login con Google en iOS.
- **Publicar la API (6.7) antes de repartir la app iOS**: la API `v0.4.0` rechaza el campo `authorizationCode` (`400 validation_error`).

**Nombre de Apple**: Apple lo entrega solo en el primer login (iOS: `credential.fullName`; web: el objeto `user`). El cliente lo manda como `fullName`; si ese primer `POST /auth/apple` falla (p. ej. sin conexión), el cliente lo guarda en memoria y lo vuelve a mandar en el reintento (`lib/appleName.ts`). La API lo usa al crear la cuenta y, en una cuenta existente, solo lo completa si quedó vacía: nunca lo reemplaza ni lo borra. Si se recarga la página entre el fallo y el reintento, el nombre se pierde y la cuenta usa el correo para el nombre de usuario (se puede cambiar en el Perfil).

### 6.10 Probar en local (Apple no acepta `localhost`)

Apple exige que la Return URL tenga un dominio real (ni `localhost` ni IPs), y en la ventana emergente devuelve el resultado solo a una página del **mismo origen** que esa URL. Por eso el botón de Apple **no funciona en `http://localhost:8081`** (si pones `EXPO_PUBLIC_APPLE_SERVICES_ID` en local, el botón aparece, pero Apple responde con error).

- Lo que **sí** se prueba en local, sin Apple: la API con los tests (`pnpm --filter @tb/api test`: canje con el Services ID y el `redirect_uri`, revocación con el mismo `client_id`, nombre del primer login; y `test:e2e`, `test/apple.e2e-spec.ts`, con un verificador falso) y el cliente (`lib/appleName.test.ts`). El aspecto del botón se revisa con el dev server y esa variable.
- De punta a punta, lo más simple es probar en `https://web.touchedblock.app` tras publicar (6.7 y 6.8).
- Si hace falta probar antes desde el computador: un túnel HTTPS con dominio propio, p. ej. **Cloudflare Tunnel** con un subdominio fijo (`dev.touchedblock.app` → `http://localhost:8081`). Hay que agregar ese dominio y su Return URL (`https://dev.touchedblock.app/`) al Services ID (6.2), su origen a `CORS_ORIGINS` de la API que uses y apuntar el cliente a esa API. Los túneles con dominio aleatorio (`*.trycloudflare.com`) cambian en cada arranque y obligan a reconfigurar Apple cada vez.

### 6.11 Errores típicos


| Síntoma                                                                                   | Causa probable                                                                                                                                                                   | Solución                                                                                                                                                     |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| La ventana de Apple muestra **invalid\_client**                                           | `EXPO_PUBLIC_APPLE_SERVICES_ID` no coincide con el Services ID, o el Services ID no tiene Sign in with Apple configurado y guardado (6.2), o se puso el bundle ID en la variable | Revisa el identificador exacto y que en 6.2 se haya hecho **Save**                                                                                           |
| La ventana de Apple dice que la **redirect\_uri** / Return URL no es válida o no coincide | La Return URL registrada no es exactamente `https://web.touchedblock.app/` (falta la `/`, `http`, `www`…), o se probó desde otro dominio (localhost)                             | Corrige la Return URL en 6.2; prueba desde `https://web.touchedblock.app`                                                                                    |
| **Dominio no verificado** (*domain not verified*) junto a `web.touchedblock.app`          | Cuentas antiguas de Apple pedían subir un archivo                                                                                                                                | Descarga el archivo que ofrece Apple, ponlo en `apps/client/public/.well-known/apple-developer-domain-association.txt`, publica la web y presiona **Verify** |
| El login web responde **401 invalid\_provider\_token**                                    | Falta `app.touchedblock.web` en `APPLE_AUDIENCES`                                                                                                                                | Corrige la variable en Dokploy y *Deploy*                                                                                                                    |
| El login con Apple responde **400 validation\_error**                                     | La API de producción todavía es la `v0.4.0` (no conoce `redirectUri` ni `authorizationCode`)                                                                                     | Publica la API (6.7)                                                                                                                                         |
| El login responde **503 provider\_unavailable**                                           | `APPLE_AUDIENCES` vacía                                                                                                                                                          | Agrégala (6.6)                                                                                                                                               |
| Login OK, pero el log dice `Apple /auth/token respondió 400 (invalid_client)`             | `client_secret` mal firmado: Team ID, Key ID o clave no coinciden, la clave no está asociada al App ID `app.touchedblock`, o la clave se pegó mal                                | Revisa 6.3–6.6 (la clave debe empezar con `-----BEGIN PRIVATE KEY-----\n`)                                                                                   |
| El log dice `… (invalid_grant)`                                                           | El código venció (5 min) o ya se usó, o el `redirect_uri` no coincide con el de la autorización                                                                                  | Vuelve a entrar; si se repite, revisa la Return URL                                                                                                          |
| El log dice `Invalid key data` o similar al firmar                                        | `APPLE_PRIVATE_KEY` incompleta o con saltos de línea reales                                                                                                                      | Repite 6.5                                                                                                                                                   |
| El navegador **bloquea la ventana** de Apple                                              | Bloqueador de ventanas emergentes                                                                                                                                                | Permitir ventanas emergentes para `web.touchedblock.app` (el juego avisa con un mensaje)                                                                     |
| La app no desaparece de la lista de Apple al eliminar la cuenta                           | La cuenta se creó antes de cargar las variables (no hay token guardado), o Apple falló al revocar (queda en el log)                                                              | Se guarda en el siguiente login de esa persona; la cuenta se borra igual                                                                                     |


Notas:

- El refresh token de Apple se guarda cifrado (AES-256-GCM con una clave derivada de `JWT_SECRET`) junto con el `client_id` con que se obtuvo. Si se cambia `JWT_SECRET`, los tokens ya guardados no se pueden descifrar y esas cuentas se borrarían sin revocar (queda un aviso en el log); se vuelven a guardar en el siguiente login de cada persona.
- Una misma persona entra a la **misma cuenta** desde la app iOS y desde la web: el `sub` de Apple es el mismo para todas las apps y webs agrupadas bajo el App ID principal.
- Los avisos de Apple (`consent-revoked`, `account-delete`/`account-deleted`) llegan con `aud = app.touchedblock` (el App ID principal), que ya está en `APPLE_AUDIENCES`.

---

## 7. Moderación (guía 1.2 de Apple)

Los nombres de usuario son el único contenido que un jugador escribe y otros ven. Apple exige (guía 1.2, contenido generado por usuarios): un filtro, una forma de **reportar** con respuesta a tiempo, una forma de **bloquear** y un contacto publicado. Lo que hay:

- **Filtro de nombres** en la API (`apps/api/src/users/username-filter.ts`): groserías, insultos, odio y suplantación. Rige al crear la cuenta y al cambiar el nombre. Los nombres que ya existían no se cambian solos (ver "Nombres antiguos").
- **Reportar y bloquear** en el juego: en las filas de los rankings y en el perfil público, con el mouse aparece un botón "⋯"; con el dedo, un toque sostenido (~500 ms). El menú tiene "Reportar nombre" y "Bloquear jugador". La lista de bloqueados (con "Desbloquear") está en el Perfil. Contrato en `docs/api.md`, sección "Moderación".
- **Contacto**: `contacto@touchedblock.app`, publicado en `https://touchedblock.app/soporte/` y en los términos.
- **Plazo**: **24 horas** para revisar cada reporte y actuar (cambiar el nombre o eliminar la cuenta). Lo dicen los términos, la página de soporte y el propio juego. La guía 1.2 solo pide "timely responses", pero el mensaje de rechazo de App Review por esta guía dice: *"The developer must act on objectionable content reports within 24 hours by removing the content and ejecting the user who provided the offending content."*

Los reportes quedan en la tabla `Report` (no hay aviso por correo; sí por Telegram si se configura, ver "Avisos por Telegram"). **Revisarlos al menos una vez al día** mientras la app esté en la App Store (y siempre antes de 24 h si llega un correo a contacto@).

### Consola de moderación

La **consola de moderación** es el script `moderation.mjs` (y su equivalente HTTP `/admin/*`). No tiene interfaz gráfica: se usa desde la terminal del contenedor. Dos formas equivalentes:

1. **Línea de comandos** (recomendada; no necesita `ADMIN_TOKEN`). En Dokploy: pestaña del Compose → contenedor `api` → *Terminal* (o en el VPS, en la carpeta del Compose, `docker compose exec api …`). **En la terminal de Dokploy, primero `cd /app`** (abre en `/`, y los scripts están en `/app/scripts`; si no, sale `Cannot find module '/scripts/…'`) y escribe los comandos sin `docker compose exec api`:
   ```sh
    # reportes pendientes (primero los más antiguos; dice cuántos tienen más de 24 h)
    docker compose exec api node scripts/moderation.mjs reports
    docker compose exec api node scripts/moderation.mjs reports --all          # también los cerrados
   
    # el nombre infringe: ponerle uno automático (jugadorNNNN) o uno elegido; cierra sus reportes
    docker compose exec api node scripts/moderation.mjs rename pepa.mala --dry-run
    docker compose exec api node scripts/moderation.mjs rename pepa.mala
    docker compose exec api node scripts/moderation.mjs rename pepa.mala pepa.nueva
   
    # caso grave o reincidente: eliminar la cuenta (como "Eliminar cuenta"; revoca Apple) y cerrar sus reportes
    docker compose exec api node scripts/moderation.mjs delete pepa.mala --yes
   
    # el reporte no tenía razón: descartarlo (por id, o todos los de un usuario con @)
    docker compose exec api node scripts/moderation.mjs resolve <idReporte> --dismiss --note="No infringe"
    docker compose exec api node scripts/moderation.mjs resolve @pepa --dismiss
   ```

    Sin argumentos muestra la ayuda. En local (con `pnpm --filter @tb/engine build` y `pnpm --filter @tb/api build`): `node apps/api/scripts/moderation.mjs reports`.
2. **HTTP** con `ADMIN_TOKEN` (variable del Compose; sin ella `/admin/*` responde 404). Por ejemplo, desde PowerShell:
   ```powershell
    $h = @{ 'X-Admin-Token' = '<ADMIN_TOKEN>' }
    Invoke-RestMethod https://api.touchedblock.app/admin/reports -Headers $h
    Invoke-RestMethod https://api.touchedblock.app/admin/users/pepa.mala/rename -Method Post -Headers $h -ContentType 'application/json' -Body '{}'
    Invoke-RestMethod https://api.touchedblock.app/admin/reports/<id>/resolve -Method Post -Headers $h -ContentType 'application/json' -Body '{"status":"dismissed","resolution":"No infringe"}'
    Invoke-RestMethod https://api.touchedblock.app/admin/users/pepa.mala -Method Delete -Headers $h
   ```

    Si el token no coincide, también responde 404 (a propósito: no revela que la ruta existe).

### Avisos por Telegram

Con dos variables, la API manda un mensaje de Telegram cada vez que alguien reporta a un jugador. Es opcional: sin ellas todo funciona igual, sin avisos. El mensaje se ve así:

```
🚩 Nuevo reporte en Touched Block
Usuario: @pepa.mala
Motivo: nombre ofensivo
Comentario: «texto que escribió quien reportó»
Pendientes: 2 de @pepa.mala · 3 en total
Hora: 2026-11-18 21:05 UTC (18:05 en Chile)

Revisar antes de 24 h: node scripts/moderation.mjs reports
```

- No dice quién reportó (eso se ve en `moderation.mjs reports`).
- Como mucho **un aviso por jugador reportado cada 10 minutos**. Si llegan más reportes contra el mismo jugador en ese rato, no avisan; se suman al próximo aviso de ese jugador con una línea "(+N reportes contra @… sin aviso propio…)". Los "Pendientes" siempre son los reales.
- Si Telegram falla o tarda (más de 5 s), el reporte se guarda igual y el error queda en los logs de la API (sin el token).

**Configurarlo (una vez, ~5 minutos):**

1. **Crear el bot.** Abre Telegram (celular o [https://web.telegram.org](https://web.telegram.org)) → en la búsqueda escribe `BotFather` y abre **@BotFather**, el que tiene la marca azul de verificado (hay copias falsas). Toca **Iniciar** (o escribe `/start`).
2. Escríbele `/newbot`. Te pide:
   - el **nombre** visible: `Touched Block Moderación`;
   - el **usuario** del bot: tiene que terminar en `bot` y no estar tomado, p. ej. `touchedblock_mod_bot` (si está tomado, prueba otro).
3. BotFather responde con el **token**, algo como `1234567890:AAH…` (después de "Use this token to access the HTTP API"). Cópialo y guárdalo en tu gestor de contraseñas. **Es secreto**: quien lo tenga puede escribir como el bot. No lo pegues en el repo, en issues ni en chats. (Si se filtra: en @BotFather, `/revoke` y elige el bot; da uno nuevo.)
4. **Deja que el bot te pueda escribir.** Toca el enlace `t.me/<usuario_del_bot>` que te dio BotFather (o búscalo por su usuario) y toca **Iniciar** (`/start`). Un bot no puede escribirle a nadie que no lo haya iniciado antes.
5. **Obtén tu chat id** (un número; el tuyo es el de tu cuenta de Telegram). Justo después del paso 4 (Telegram guarda esos mensajes 24 h):
   - **Opción A (navegador):** abre `https://api.telegram.org/bot<TOKEN>/getUpdates` reemplazando `<TOKEN>` por el token completo (sin los `<>`; queda `…/bot1234567890:AAH…/getUpdates`). Busca `"chat":{"id":` y copia el número que sigue, p. ej. `"chat":{"id":123456789,"first_name":"…"` → `123456789`. Si sale `"result":[]`, escríbele "hola" al bot y recarga. Esa dirección lleva el token: no la compartas y cierra la pestaña al terminar.
   - **Opción B (script, cuando la API ya tenga el token):** en la terminal del contenedor `api`, `cd /app` y `node scripts/telegram-test.mjs --chat-id`. Muestra el `id` de cada chat que le escribió al bot (sin imprimir el token).
6. **Pégalas en Dokploy** → proyecto **Touched Block** → Compose **API** → pestaña **Environment**, al final (y en la copia local `deploy/.env`):
   ```
    TELEGRAM_BOT_TOKEN=1234567890:AAH...
    TELEGRAM_CHAT_ID=123456789
   ```

    **Save**. Las toma el siguiente despliegue (el tag de la API; o **Deploy** en Dokploy si la versión publicada ya trae los avisos).
7. **Probar**, después del tag: en los logs del servicio `api`, al arrancar aparece `Avisos de reportes por Telegram activados.` (si dice `desactivados (falta …)`, revisa el nombre de la variable). Luego, en la terminal del contenedor `api` (Dokploy → Compose **API** → **Open Terminal** → contenedor `…-api-1`):
   ```sh
    cd /app                                     # la terminal abre en "/"; la API vive en /app
    node scripts/telegram-test.mjs              # o: node scripts/moderation.mjs telegram-test
   ```

    Debe llegarte "✅ Prueba de avisos de Touched Block". Si dice `400 (Bad Request: chat not found)`, el chat id está mal o no tocaste Iniciar en el bot (paso 4); si dice `401 (Unauthorized)`, el token está mal copiado.

Para apagar los avisos: borra (o deja vacía) cualquiera de las dos variables y vuelve a desplegar.

### Rutina

- **Cuando llega un aviso de Telegram**: revisar ese reporte antes de 24 h (lo de abajo). Sin Telegram configurado, el único aviso es revisar a mano.
- **Cada día** (o al menos antes de que se cumplan 24 h desde el reporte más antiguo): `moderation.mjs reports`. Para cada reporte pendiente, mirar el nombre (`@usuario` y "reportado como"):
  - infringe → `rename` (lo normal) o `delete` (grave o reincidente);
  - no infringe → `resolve <id> --dismiss`.
- **Cada semana**: `moderation.mjs reports --all --limit=50` para ver lo resuelto, y `check-usernames.mjs` por si un nombre se coló.
- Si el mismo jugador vuelve a ponerse un nombre ofensivo (el filtro no lo atrapó), eliminar la cuenta.
- Si una palabra se cuela o el filtro rechaza algo inocente, agregarla en `username-filter.ts` con su caso en `username-filter.spec.ts` (positivo y negativo).

### Nombres antiguos

El filtro no cambia nombres existentes. Después de publicar la API con el filtro (en la terminal de Dokploy del contenedor `api`: primero `cd /app` y los comandos sin `docker compose exec api`):

```sh
docker compose exec api node scripts/check-usernames.mjs                    # solo lista los que no pasan
docker compose exec api node scripts/check-usernames.mjs --rename --dry-run # qué nombre recibiría cada uno
docker compose exec api node scripts/check-usernames.mjs --rename           # les pone jugadorNNNN
```

Revisar la lista antes de `--rename`: puede haber falsos positivos (mejor cambiar esos uno por uno con `moderation.mjs rename`, o ajustar el filtro).

### Publicar

La web se publica sola y puede llegar antes que la API: el menú "⋯" solo aparece cuando `GET /health` trae `features: ["moderation"]`, así que con la API v0.4.0 no se ve nada nuevo. Para activarlo:

1. Agregar `ADMIN_TOKEN` en la pestaña Environment de Dokploy (opcional, solo para `/admin/*`) y, si se quieren los avisos, `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` ("Avisos por Telegram", arriba).
2. Crear el tag de la API (`vX.Y.Z`). La migración `20261118200000_add_moderation` solo agrega las tablas `Report` y `Block` (no toca datos).
3. Correr `check-usernames.mjs` (arriba).

---

## 8. Publicar premios, logros y reinicio de registros (reglas v6)

**Estado: hecho el 27 nov 2026 (hora de Chile; 28 nov en UTC).** El usuario probó el APK de prueba en su Motorola ("todo funciona muy bien"; solo se corrigió Píxeles, CAMBIO-028) y confirmó el reinicio por escrito tras ver el conteo.

- Paso 1: tag `v0.7.0`, workflow bien; `/health` responde `rulesVersion: 6`, `version: v0.7.0`.
- Paso 2 (solo lectura): 9 cuentas, 9 con partidas (2 activas en los últimos 7 días), 184 partidas, 64 filas de ranking, 3 resultados del reto diario, 2 desafíos (3 resultados), 26 premios de misión, 0 invitaciones.
- Paso 3: reinicio `v6-2026` aplicado el **28 nov 2026 00:20:53 UTC** con la API detenida. Verificación: 9 cuentas y 0 en todo lo demás. API reanudada y sana.
- Paso 4: `feat/premios-y-logros` mezclada a `main` (`473ed49`) y publicada (web, landing, redirección).
- Paso 5: APK `0.4.0` generado y comprobado en el emulador (sección 5); falta probar el login con Google en un teléfono y repartirlo.

**Cómo se corrió en el VPS**: sin SSH, con tareas temporales del servidor en Dokploy (*Schedules* de tipo `dokploy-server`, borradas después), cada una con `cd /etc/dokploy/compose/touched-block-bz408h/code/deploy` (ruta y `.env` comprobados) y los comandos de abajo con `-p touched-block-bz408h -f docker-compose.yml`. Funcionó; sirve para la próxima vez.

El procedimiento queda como referencia (el script ya no se vuelve a aplicar: la marca `v6-2026` lo impide).

### Antes de empezar

- Visto bueno del usuario (en un mensaje suyo) y decisiones abiertas revisadas (`pendientes.md`).
- Fecha anterior al **7 dic 2026** (`DAILY_CYCLE_FROM` y `MISSIONS_POOL_FROM`). Si no se alcanza, mover las dos constantes del motor al lunes siguiente antes de desplegar.
- Versiones: API `v0.7.0` (el tag anterior es `v0.6.0`); app `0.4.0`, `versionCode` 6. No hay variables de producción nuevas.
- Acceso al VPS (SSH, o una tarea temporal del servidor en Dokploy como la del cortafuegos, que se borra después). La terminal del contenedor `api` de Dokploy **no sirve** para el paso 3: ese contenedor estará detenido.

### Orden (no cambiarlo)

Mezclar a `main` publica **solo** web, landing y redirección; la API se publica por tag. Si la web sale antes que la API, la API vieja rechaza el campo `rulesVersion` (`400`) y los retos no funcionan; si sale antes que el reset, los dispositivos siembran celebraciones y estadísticas con datos que se van a borrar.

1. **Tag de la API** sobre el commit de la rama, sin mezclar todavía a `main`: `git tag v0.7.0 && git push origin v0.7.0`. Esperar el workflow y comprobar que `https://api.touchedblock.app/health` responde `rulesVersion: 6`. Al arrancar corre la migración `add_data_reset` (solo crea la tabla; no borra nada).
2. **Conteo de solo lectura** y mostrárselo al usuario. En el VPS:
   ```bash
   docker compose ls --all                      # confirmar el proyecto (touched-block-bz408h) y la ruta de su archivo
   cd /etc/dokploy/compose/touched-block-bz408h/code/deploy     # usar la ruta que muestre el comando anterior
   docker compose -p touched-block-bz408h -f docker-compose.yml exec api node scripts/reset-progress.mjs
   ```
   Esperar su respuesta. Anotar cuántas cuentas hay.
3. **Con su sí**: detener la API, borrar, verificar y recién entonces reanudar (mismo directorio):
   ```bash
   docker compose -p touched-block-bz408h -f docker-compose.yml stop api
   # simulación con la API detenida: las cuentas deben coincidir con las del paso 2
   docker compose -p touched-block-bz408h -f docker-compose.yml run --rm --no-deps api node scripts/reset-progress.mjs
   # borra (no se puede deshacer)
   docker compose -p touched-block-bz408h -f docker-compose.yml run --rm --no-deps api node scripts/reset-progress.mjs --apply --confirm=BORRAR-PROGRESO
   # verificación
   docker compose -p touched-block-bz408h -f docker-compose.yml run --rm --no-deps api node scripts/reset-progress.mjs
   ```
   La verificación debe mostrar **las mismas cuentas** y **0** en todo lo demás: cuentas con partidas, **cuentas con estadísticas**, partidas, récords, resultados del reto diario, desafíos, **premios de misión** e **invitaciones**, y decir que el reinicio `v6-2026` ya se aplicó. Los premios del catálogo no se guardan: con estadísticas e invitaciones en 0 no queda ninguno ganado. Solo entonces:
   ```bash
   docker compose -p touched-block-bz408h -f docker-compose.yml start api
   ```
   Comprobar `/health` y que los rankings estén vacíos.
4. **Enseguida**, mezclar a `main` y hacer push (web, redirección y landing). Entre el paso 1 y este, la web publicada no entra al ranking: hacerlo seguido.
5. **APK definitivo** `0.4.0` (sección 5, con su limpieza, sin las variables del APK de prueba): comprobar firma de release, paquete `app.touchedblock`, `https://api.touchedblock.app` en el bundle y que no se vea "MODO PRUEBA"; probar el login con Google, repartirlo y avisar a quienes tengan el `0.3.1`.

**Sobre el comando.** `run` crea un contenedor aparte con la imagen de `API_TAG` y las variables del `.env` que Dokploy deja junto al compose; al pasarle el comando reemplaza el arranque (no corre migraciones ni levanta la API) y trabaja en `/app`. **`-p` y `-f` son obligatorios**: sin el nombre del proyecto, Compose crearía otro proyecto con una base **vacía** y la simulación saldría en cero sin haber tocado producción (por eso las cuentas deben coincidir con el paso 2). `--no-deps` evita que se toque `tb-db`, que ya está corriendo. Si la ruta o el proyecto no coinciden, parar y revisar. Ejecutado así en el VPS el 28 nov 2026 (UTC).

### El script de reinicio

`apps/api/scripts/reset-progress.mjs` (lógica en `src/maintenance/reset-progress.ts`). Ningún arranque, workflow ni compose lo invoca.

| | |
|---|---|
| Sin argumentos | Simulación en una transacción de solo lectura: solo cuenta |
| Borrar | Exactamente `--apply --confirm=BORRAR-PROGRESO`; cualquier otra combinación es un error |
| Borra | Partidas (con y sin cuenta), récords, resultados del reto diario, desafíos y sus resultados, premios de misión |
| Pone en cero | `UserStats` (mejor duración, racha, bloques, partidas, bloques extra, porcentaje) e invitaciones (`invitedById`, `invitedAt`: los corazones vuelven a 5 y se puede volver a responder "¿Quién te invitó?") |
| Conserva | Cuentas y su usuario y país, identidades, sesiones, seguidos, bloqueos, reportes y el campo de cada reto diario |
| Protecciones | Se niega con `RULES_VERSION` < 6; una sola transacción con cerrojo y bloqueo de tablas; se aplica una sola vez (fila `v6-2026` en `DataReset`, que guarda los conteos) |

### Si algo falla

- La API nueva falla **antes** de borrar: `API_TAG=v0.6.0` en Dokploy y *Deploy* (el esquema es compatible).
- El script falla: no cambia nada (transacción única). Reanudar la API (`start api`) y revisar.
- **Después** de borrar se puede volver de versión, pero los datos no vuelven.
- Clientes viejos con la API v6 (APK `0.3.1`, pestañas sin recargar): las partidas normales se juegan pero no entran al ranking (`rules_version`); reto diario y desafío responden `409 client_outdated`; rankings, perfil, seguir e invitar funcionan. Su Colección sigue mostrando sus datos locales viejos, solo en ese equipo.
