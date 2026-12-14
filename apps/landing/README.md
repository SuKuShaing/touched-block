# Página pública (touchedblock.app)

Sitio estático de Touched Block: portada con bloques que se pueden tocar, y las páginas legales y de soporte que piden Google Play y la App Store. HTML, CSS y JS sin dependencias ni paso de compilación; todo está en `public/`.

| Ruta (español) | Ruta (inglés) | Archivos |
|---|---|---|
| `/` | `/en/` | `public/index.html`, `public/en/index.html` (bloques: `public/assets/blocks.js`; estilos: `public/assets/site.css`) |
| `/privacidad/` | `/en/privacy/` | `public/privacidad/index.html`, `public/en/privacy/index.html` |
| `/terminos/` | `/en/terms/` | `public/terminos/index.html`, `public/en/terms/index.html` |
| `/eliminar-cuenta/` | `/en/delete-account/` | `public/eliminar-cuenta/index.html`, `public/en/delete-account/index.html` |
| `/soporte/` | `/en/support/` | `public/soporte/index.html`, `public/en/support/index.html` |
| cualquier otra | cualquier otra bajo `/en/` | `public/404.html`, `public/en/404.html` |

Cada página va a su versión en el otro idioma según el elegido con `ES | EN` (`localStorage` `tb_lang1`), `?lang=es|en` en la URL (lo usa el juego) o el idioma del navegador; detalle en `docs/despliegue.md`, "Idiomas de la landing".

`public/_redirects` lleva los nombres antiguos (`/politica-de-privacidad`, `/condiciones-del-servicio`) a los nuevos, y `public/_headers` agrega cabeceras de seguridad y caché para las fuentes. Cloudflare los aplica; no se publican como archivos.

El correo de contacto (`contacto@touchedblock.app`) está escrito tal cual en varias páginas: para cambiarlo, buscar y reemplazar ese texto en `public/`.

## Ver en local

```sh
pnpm dlx serve apps/landing/public -l 5180
```

y abrir http://localhost:5180/. Para probar también las redirecciones, las cabeceras y la página 404 como en Cloudflare: `pnpm dlx wrangler@4 dev` desde `apps/landing`.

## Desplegar

Es un Worker de Cloudflare solo con activos estáticos (`wrangler.jsonc`), con los dominios `touchedblock.app` y `www.touchedblock.app`. Desde `apps/landing`:

```sh
pnpm dlx wrangler@4 deploy
```

Cada push a `main` que toque `apps/landing/**` también la publica con `.github/workflows/deploy-landing.yml`. A mano, la primera vez pide iniciar sesión en Cloudflare (`pnpm dlx wrangler@4 login`); la zona `touchedblock.app` tiene que estar en esa cuenta.
