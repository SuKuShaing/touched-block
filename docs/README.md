# Documentación de Touched Block

Esta carpeta es la memoria del proyecto: qué se hizo, cómo funciona y, sobre todo, **por qué** se hizo así. Está escrita para quien retome el trabajo sin el contexto de las conversaciones anteriores, sea una persona o una sesión nueva de Claude.

`CLAUDE.md`, en la raíz, es el resumen corto que se carga solo en cada sesión. Estos documentos son el detalle.

## Orden de lectura sugerido

| Documento | Para qué |
|---|---|
| [`historia-y-decisiones.md`](historia-y-decisiones.md) | Cronología del proyecto y cada decisión técnica con su motivo. **Empieza aquí.** |
| [`reglas-y-balance.md`](reglas-y-balance.md) | Reglas del juego con sus valores exactos, progresión, trampas, combos y la historia de cada cambio de reglas (v1–v11), premios, logros, retos y misiones. Léelo antes de tocar el balance. |
| [`arquitectura.md`](arquitectura.md) | Cómo está armado el monorepo: motor determinista, cliente Expo, API NestJS, flujo de una partida, almacenamiento local. |
| [`api.md`](api.md) | Contrato exacto de cada endpoint de la API (cuerpos, respuestas, errores, límites). |
| [`despliegue.md`](despliegue.md) | Cómo se publica la web (Cloudflare), la API (Dokploy) y el APK. Incluye Google Cloud, secretos y variables de GitHub, cómo volver atrás y el reinicio de registros de la v6 (sección 8, aplicado el 28 nov 2026 UTC). |
| [`desarrollo.md`](desarrollo.md) | Entorno de la máquina del usuario, comandos, cómo probar, problemas conocidos y cómo trabaja el usuario. |
| [`pendientes.md`](pendientes.md) | Estado actual, tareas pendientes, riesgos e ideas. |
| [`publicar-play-store.md`](publicar-play-store.md) | Lista de pasos para publicar en Google Play, con casillas: qué está hecho, qué falta y quién lo hace. |
| [`publicar-app-store.md`](publicar-app-store.md) | Lista de pasos para compilar la app de iPhone con EAS desde Windows (un build de desarrollo + Metro, luego producción y TestFlight) y publicarla en la App Store, con casillas. |
| [`play-store/`](play-store/) | Material para Google Play: `ficha.md` (nombre, descripciones, categoría, ícono, gráfico de funciones y capturas en `capturas/`, con cómo se hicieron), `formularios.md` (respuestas preparadas para los formularios de Play Console y preguntas abiertas) y `notas-de-version.md` ("Novedades de esta versión" de cada versión, en es-419 y en-US). |
| [`app-store/`](app-store/) | Material para la App Store (iPhone): `ficha.md` (subtítulo, texto promocional, palabras clave, descripciones es-MX y en-US con conteos, categoría, URLs, disponibilidad y China), `privacidad-etiquetas.md` (etiquetas de privacidad sacadas del código), `clasificacion-edad.md` (cuestionario de edad, 4+), `revision.md` (notas para el revisor, cuenta de prueba, declaración de comerciante de la UE) y las capturas de iPhone en `capturas/`. |
| [`plan-jugabilidad.md`](plan-jugabilidad.md) | Plan por fases para que la gente vuelva y comparta: camino de etapas, insignias y premios, reto a un amigo, reto diario, misiones y logros. Incluye las decisiones del usuario y el estado de cada fase. |
| [`mejoras-escalabilidad.md`](mejoras-escalabilidad.md) | Plan de las mejoras de escalabilidad A–J (retención de toques, `BestScore`, finish idempotente, cola de partidas, caché y foto de los rankings, páginas, pool, respaldos a 7), con su prompt, el orden de ejecución, la verificación y la medición antes y después. Desplegado el 7 dic 2026 (API `v0.9.0`). |

**Estado al 27 nov 2026**: las reglas v6, los premios y logros nuevos están **en producción** (API `v0.7.0`, web desde `main`) y el reinicio de registros se aplicó (se conservaron las cuentas). El APK `0.4.0` está listo; falta probar su login con Google en un teléfono (ver `pendientes.md`). El detalle de cada cambio pedido está en `../config_logros/cambios.md` y el plan en `../config_logros/PLAN_IMPLEMENTACION.md`.

## Reglas para mantener esta documentación

- Si cambias una regla o constante del motor, actualiza `reglas-y-balance.md` en el mismo cambio y agrega una entrada a su historial.
- Si tomas una decisión técnica no obvia, anótala en `historia-y-decisiones.md` con su motivo. El *porqué* es lo que más cuesta reconstruir después.
- Si cambias un endpoint, actualiza `api.md`.
- Mueve a `pendientes.md` lo que quede a medias y quita lo que ya se hizo.
- Todo en español. Las fechas, absolutas (por ejemplo "9 nov 2026", no "ayer").
