# Ficha de Google Play

Textos e imágenes de la ficha principal (español), preparados el 7 dic 2026. Requisitos en [`../publicar-play-store.md`](../publicar-play-store.md), fase 5. El dueño eligió el nombre (opción A) y aprobó la captura 04 con nombres inventados (7 dic 2026). **Cargada en Play Console** (11 dic 2026): fichas es-419 y en-US guardadas, categoría Juego › Arcade, contacto `contacto@touchedblock.app` y sitio `https://touchedblock.app`; la en-US usa el gráfico de funciones en español; a la pregunta sobre recursos hechos con IA se respondió "No etiquetar recursos". Capturas en las dos fichas, en este orden: 01, 07, 02, 08, 03, 09, 04, 05.

Los conteos de caracteres se midieron con Node (`[...texto].length`, igual que cuenta Play Console: las letras con tilde cuentan como 1).

## Nombre de la app (máx. 30)

| Opción | Texto | Caracteres |
|---|---|---|
| **A (elegida: 7 dic 2026)** | `Touched Block: toca y cuenta` | 28 |
| B | `Touched Block: Mente rápida` | 27 |
| Sin subtítulo | `Touched Block` | 13 |

- **Decidido** (7 dic 2026): el dueño eligió la A, `Touched Block: toca y cuenta`.
- A describe la acción del juego (tocar y contar) y ayuda a que lo encuentren buscando en español.
- B suena más a "juego mental"; es menos concreta.
- Google pide que el nombre no lleve palabras de promoción ni de ranking; ninguna opción las tiene. El nombre de la app en el teléfono (bajo el ícono) sigue siendo `Touched Block` (`app.json`), sea cual sea el de la ficha.

## Descripción corta (máx. 80)

```
Toca cada bloque tantas veces como su número o resultado, antes de que se vaya.
```

79 caracteres. Sin emojis, mayúsculas sostenidas ni "el mejor", "n.º 1" o "nuevo".

Alternativa (80): `Toca cada bloque tantas veces como dice su número. Rápido, antes de que se vaya.`

## Descripción completa (máx. 4000)

2828 caracteres (el texto del bloque). Se pega tal cual; Play acepta texto plano y viñetas "•".

```
Touched Block es un juego de reflejos y cálculo mental contra el reloj. Aparecen bloques con un número o una operación, y tienes que tocar cada uno tantas veces como su resultado antes de que desaparezca. Un 4 se toca 4 veces; un "2+3", 5 veces. Parece fácil… hasta que hay seis bloques a la vez.

CÓMO SE JUEGA
• Destruir un bloque te suma tantos segundos como su resultado.
• Si un bloque se escapa, pierdes tiempo, y cada vez más a medida que avanza la partida.
• Tocar donde no hay un bloque te cuesta una vida. Empiezas con 5.
• Cuidado con las trampas: algunos bloques tienen el número en rojo, y las restas que dan cero o menos tampoco se tocan. Solo toca números o resultados positivos.
• Rompe bloques seguidos sin equivocarte para armar combos y ganar segundos extra. Con rachas largas aparece un corazón que te devuelve una vida, si te falta alguna.
• La dificultad sube sin parar: primero números, después sumas y restas, luego multiplicaciones y divisiones, y al final los bloques duran cada vez menos. Toda partida termina; la pregunta es cuánto aguantas.

RETO DEL DÍA Y MISIONES
• Cada día hay un reto nuevo con la misma partida para todos: a veces normal, a veces con menos vidas, sin trampas rojas o directo a las multiplicaciones.
• Tres misiones diarias te dan bloques extra para subir de nivel.
• Mantén tu racha de días jugando el reto.

RANKINGS
• Compite por la mayor cantidad de bloques destruidos en los últimos 7, 30 y 365 días, y en el histórico.
• Mira tu posición en el mundo, en tu país y entre tus amigos.
• Ranking propio del reto del día.
• Cada partida del ranking se verifica en el servidor, para que todos compitan en igualdad.

PREMIOS Y LOGROS
• Gana insignias según hasta dónde llegas: de Papel a Diamante.
• Sube de nivel con cada bloque destruido.
• Desbloquea paletas de colores, sonidos, efectos al destruir y fondos para el campo de juego, con logros de cuatro tipos y siete niveles cada uno.
• Los premios cambian cómo se ve y suena el juego, nunca las reglas: nadie gana ventaja por tenerlos.
• Incluye una paleta de alto contraste pensada para personas con daltonismo.

JUEGA CON TUS AMIGOS
• Reta a un amigo con un enlace: los dos juegan la misma partida.
• Sigue a otros jugadores y compara tus puntajes.
• Invita amigos y gana corazones extra para tus partidas.
• Comparte tus récords e insignias.

COMO INVITADO O CON TU CUENTA
Puedes jugar como invitado, sin registrarte: tu récord y tu historial quedan en el dispositivo. Si entras con tu cuenta de Google, tus puntajes entran al ranking, eliges tu nombre de usuario y tu progreso queda guardado en tu cuenta. Puedes eliminar tu cuenta cuando quieras desde la app.

Incluye un tutorial interactivo para aprender las reglas jugando. Sin anuncios y sin compras.

¿Cuántos bloques puedes romper antes de que se acabe el tiempo?
```

Todo lo que dice se comprobó contra `docs/reglas-y-balance.md` (reglas v6) y la app actual: tiempo inicial, vidas (5, hasta 8 invitando), trampas rojas y restas ≤ 0, combos y corazón de recuperación, etapas de dificultad, reto diario con ciclo de 15 variantes, misiones, rankings de 7/30/365 días e histórico (Tú / País / Mundial / Amigos y ranking del reto), validación de partidas en el servidor, insignias Papel a Diamante, niveles, paletas/sonidos/efectos/fondos, paleta de alto contraste, retar a un amigo, seguir, invitar, compartir, login con Google, invitado, borrado de cuenta en la app, sin anuncios ni compras (fase 0 y 6 del plan).

## Correo de soporte (público en la ficha)

`contacto@touchedblock.app` (decidido: 8 dic 2026), el mismo de la landing (privacidad, términos, borrado de cuenta) y del IARC. Play lo muestra en la ficha; ya se reenvía con el enrutamiento de correo de Cloudflare y el dueño puede responder desde él. El correo de la cuenta de desarrollador no se escribe en este repo.

## Categoría

- **Elegida (11 dic 2026) y recomendada: Juegos › Arcade.** Es un juego de reflejos contra el reloj, de puntaje máximo y partidas que siempre terminan; eso es lo que la gente busca en Arcade, y ahí compite con juegos parecidos (toques rápidos, supervivencia).
- Segunda opción: **Juegos › Casual** (más amplia y con más competencia; también encaja).
- No recomiendo **Educativo**: la app no es para niños (público objetivo 13+, fase 6) y la categoría hace pensar en uso escolar; además el cálculo es un medio, no el objetivo. **Puzzle** tampoco: no hay piezas que resolver con calma.

## Etiquetas (hasta 5, se eligen de la lista de Play Console)

Sugeridas, por orden: **Arcade**, **Casual**, **Un jugador**, **Juegos mentales / Entrenamiento mental** (si aparece en la lista), **Números / Matemáticas** (si aparece). La lista exacta la muestra la consola en "Etiquetas de la tienda"; elegir las que existan más cerca de estas. No usar "Sin conexión": el modo invitado juega en el dispositivo, pero no está comprobado que la app arranque y funcione entera sin red.

## Capturas con título y gráfico nuevo (18 dic 2026, las vigentes)

Reemplazan a las capturas sin título, que se conservan más abajo como registro. **Subidas a Play Console el 18 dic 2026** en es-419 y en-US (01 a 08 en orden, 2160 × 3840 aceptado) y enviadas a revisión ese día; falta que Google las apruebe (mientras tanto la tienda muestra las anteriores). El editor de la ficha no ofreció campo de texto alternativo, así que los textos de abajo no están cargados.

Archivos en `docs/play-store/capturas-con-titulo/{es-419,en-US}/`: 8 por idioma (el máximo), 2160 × 3840 (9:16, el mayor tamaño que acepta Play para teléfono), PNG RGB de 8 bits sin alfa. Se suben en el orden de su número. Son las mismas escenas y títulos que las de la App Store, con la pantalla y el título ajustados a 9:16.

| # | es-419 | Título | en-US | Título | Qué muestra |
|---|---|---|---|---|---|
| 1 | `01-un-4-se-toca-4-veces.png` | Un 4 se toca 4 veces | `01-a-4-takes-4-taps.png` | A 4 takes 4 taps | Partida en la etapa de números |
| 2 | `02-calculo-contra-el-reloj.png` | Cálculo mental contra el reloj | `02-math-against-the-clock.png` | Mental math against the clock | Partida con operaciones |
| 3 | `03-numero-rojo-trampa.png` | ¿Número rojo? ¡Es una trampa! | `03-red-number-trap.png` | A red number? It’s a trap! | Partida con trampa roja |
| 4 | `04-combos-y-segundos.png` | Arma combos y gana segundos | `04-combos-and-seconds.png` | Build combos, gain seconds | Racha con el fondo Galaxia |
| 5 | `05-reto-del-dia.png` | Cada día, un reto distinto | `05-daily-challenge.png` | A different challenge every day | Inicio con el reto del día |
| 6 | `06-rankings.png` | Compite en tu país y en el mundo | `06-rankings.png` | Compete nationwide and worldwide | Ranking mundial de 7 días, nombres inventados |
| 7 | `07-insignias.png` | Gana insignias, de Papel a Diamante | `07-badges.png` | Earn badges, Paper to Diamond | Colección: insignia, nivel y logros |
| 8 | `08-fondos-y-efectos.png` | Desbloquea fondos y efectos | `08-backgrounds-and-effects.png` | Unlock backgrounds and effects | Partida con el fondo Océano y la paleta Cristal |

**Texto alternativo** (Play lo pide por imagen; máx. 140 caracteres, sin empezar con "imagen de"; todos medidos):

| # | es-419 | en-US |
|---|---|---|
| 1 | Partida con bloques de números de colores; arriba, el tiempo, los bloques destruidos y las vidas | Gameplay with colored number blocks; time, destroyed blocks and lives at the top |
| 2 | Partida con operaciones en los bloques (sumas, restas, multiplicaciones o divisiones) y el reloj corriendo | Gameplay with math operations on the blocks and the clock running |
| 3 | Partida con un bloque trampa de número rojo entre bloques normales | Gameplay with a trap block showing a red number among regular blocks |
| 4 | Partida con fondo de galaxia y una racha de bloques destruidos que suma segundos | Gameplay on a galaxy background with a streak of destroyed blocks adding seconds |
| 5 | Inicio del juego con el reto de hoy: multiplicaciones con 3 vidas, y la racha de 4 días | Home screen with today’s challenge, multiplications with 3 lives, and a 4-day streak |
| 6 | Ranking mundial de los últimos 7 días, con banderas, insignias y la posición del jugador | World ranking for the last 7 days with flags, badges and the player’s position |
| 7 | Colección con la insignia Plata, el avance hacia Oro y el nivel 10 del jugador | Collection screen with the Silver badge, progress toward Gold and level 10 |
| 8 | Partida con fondo de océano, bloques de cristal y efecto de burbujas | Gameplay on an ocean background with glass blocks and a bubble effect |

**Gráfico de funciones** (propuesta, en `docs/play-store/grafico-funciones-v2/`, 1024 × 500, PNG RGB sin alfa): `grafico-funciones-es.png` y `feature-graphic-en.png`. Conviene cambiarlo: el actual tiene el texto en español también en la ficha en inglés, no usa la Roboto del juego, pone el logo pegado a la izquierda (Play puede recortar los bordes) y lleva etiquetas en mayúsculas. El nuevo lleva el logo del inicio al centro y una sola frase. Texto alternativo: "Logo de Touched Block rodeado de bloques con números y operaciones" / "Touched Block logo surrounded by blocks with numbers and operations".

**Tabletas**: no hace falta nada. La ficha solo tiene capturas de teléfono, y las de tableta y Chromebook son opcionales. Si algún día se agregan, van **sin títulos**: para esos tamaños Google pide no poner texto ajeno a la app.

**Reglas y recomendaciones de Google** (leídas el 18 dic 2026):
- Entre 2 y 8 capturas de teléfono, PNG o JPEG, hasta 8 MB cada una y lados de 320 a 3840 px. Para que Play pueda **destacar un juego** hacen falta al menos 3 capturas 9:16 de 1080 × 1920 o más (o 16:9 de 1920 × 1080) que muestren el juego en marcha. ([Recursos de vista previa](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en))
- Recomendaciones de la misma página: frases solo si hacen falta y **en no más del 20 % de la imagen** (aquí la franja del título es el 19 % del alto); sin llamadas a la acción ("descarga ahora", "juega ahora"), sin "mejor", "n.º 1", "top", "nuevo", premios, precios ni promociones; sin dedos ni personas tocando la pantalla; sin marcos de dispositivos, que envejecen; sin contenido que caduque pronto; texto traducido en cada ficha.
- La política de metadatos prohíbe las imágenes o textos que hablen de posición en la tienda, precio o promociones. ([Metadatos](https://support.google.com/googleplay/android-developer/answer/9898842?hl=en))

**Opinión de especialistas (no son reglas)**:
- Las tres primeras pesan más, porque pocos pasan de ahí: según AppsFlyer, desliza el 9 % en apps y el 17 % en juegos. Por eso van primero el qué es, el cálculo contra el reloj y la trampa, las tres con partidas en marcha. ([AppTweak](https://www.apptweak.com/en/aso-blog/how-to-optimize-your-app-screenshots), [AppsFlyer](https://www.appsflyer.com/blog/tips-strategy/app-store-screenshots/))
- Títulos cortos, de un beneficio por imagen, legibles sin ampliar y de no más de 4 o 5 palabras por línea; traducidos a cada idioma. (Las mismas fuentes.)

Cómo se hacen (repetible, sin dependencias nuevas en el proyecto; pasos en la cabecera de [`../tienda/componer.mjs`](../tienda/componer.mjs)):
- `docs/tienda/capturar.mjs` abre el juego publicado (`web.touchedblock.app`) en el Chromium de Playwright y guarda las pantallas base en `docs/tienda/base/`. La interfaz es la real, sin retoques. **Toda la API se responde dentro del script**: ninguna petición llega a `api.touchedblock.app`, así que no se crea ninguna cuenta ni puntaje.
- La cuenta de ejemplo (`nube.veloz`, uno de los 9 nombres inventados que aprobó el dueño el 7 dic 2026), su insignia, su nivel, sus misiones y las filas del ranking son inventados. El reto y las misiones salen del motor para el 19 dic 2026.
- Las partidas las juega un bot con un ritmo parecido al de una persona (el reloj ya no marca 12 minutos, como en las capturas del 15 dic). Para no jugar 5 minutos, cada una empieza en su etapa con el modificador `startAt` del motor, el mismo de los retos diarios. Con la misma semilla sale casi siempre la misma partida en los dos idiomas; si una captura no convence, se repite solo esa (opciones --tienda, --idioma y --escena).
- La pantalla se dibuja más baja que la de un teléfono real para que quepa **entera** bajo el título, sin cortarla.
- Las banderas usan Noto Color Emoji (licencia OFL), porque Chrome en Windows las dibuja como letras.
- `docs/tienda/componer.mjs` pone el título (textos en `docs/tienda/textos.mjs`) con la Roboto del juego (`apps/client/src/assets/fonts`, licencia SIL OFL 1.1, que permite usarla en imágenes comerciales), los colores de `COLORS` del motor (algunos más oscuros, para que el texto blanco se lea) y la palabra clave dentro de un bloque inclinado, como en el logo. Falla si un título no cabe o si un PNG no tiene la medida exacta en RGB sin alfa.

## Imágenes anteriores (7 y 8 dic 2026)

El ícono sigue vigente. Todas en `docs/play-store/`. Medidas y formato comprobados leyendo la cabecera de cada PNG.

| Archivo | Uso | Medidas | Formato | Peso |
|---|---|---|---|---|
| `icono-512.png` | Ícono de la app | 512×512 | PNG de 32 bits (RGBA) | 9 KB |
| `grafico-funciones-1024x500.png` | Gráfico de funciones | 1024×500 | PNG de 24 bits (RGB, sin alfa) | 137 KB |
| `capturas/01-partida.png` | Captura 1: partida en marcha (sumas, racha 13, "+6s") | 1080×1920 | PNG RGB | 75 KB |
| `capturas/02-trampas.png` | Captura 2: trampa roja ("8" en rojo) y resta trampa ("1−1") | 1080×1920 | PNG RGB | 64 KB |
| `capturas/03-inicio-reto-del-dia.png` | Captura 3: inicio con el reto de hoy y las misiones | 1080×1920 | PNG RGB | 190 KB |
| `capturas/03b-inicio-alargada.png` | Captura 3 (alternativa alargada, 7 dic 2026; **no sirve en Play**, que solo acepta 16:9 o 9:16): el inicio entero, con el reto, las misiones y la línea "Récord: 210 bloques" sin cortar | 1080×2160 (2:1) | PNG RGB | 152 KB |
| `capturas/04-rankings.png` | Captura 4: ranking mundial de 30 días | 1080×1920 | PNG RGB | 210 KB |
| `capturas/05-insignia-nueva.png` | Captura 5: "¡Nuevo récord!" e insignia Bronce | 1080×1920 | PNG RGB | 368 KB |
| `capturas/06-logros.png` | Captura 6: logros de la Colección con sus premios | 1080×1920 | PNG RGB | 207 KB |
| `capturas/07-fondo-galaxia-fuegos.png` | Captura 7 (8 dic 2026): partida con fondo Galaxia, paleta Neón y el efecto Fuegos artificiales estallando | 1080×1920 | PNG RGB | 499 KB |
| `capturas/08-fondo-vitral-emojis.png` | Captura 8: fondo Vitral, paleta Contorno y el efecto Emojis | 1080×1920 | PNG RGB | 452 KB |
| `capturas/09-fondo-atardecer-monedas.png` | Captura 9: fondo Atardecer, paleta Dorado y el efecto Monedas | 1080×1920 | PNG RGB | 124 KB |
| `capturas/10-fondo-oceano-burbujas.png` | Captura 10: fondo Océano, paleta Cristal y el efecto Burbujas | 1080×1920 | PNG RGB | 646 KB |

**Orden usado (8 dic 2026; cargado el 11 dic 2026; Play acepta hasta 8)**: 01 partida, 07 galaxia + fuegos, 02 trampas, 08 vitral + emojis, 03 inicio con el reto del día (no la 03b: ver abajo), 09 atardecer + monedas, 04 rankings, 05 insignia nueva. Así la mitad muestra partidas y tres enseñan premios distintos (fondo, paleta y efecto). Quedan de reserva la 10 (océano + burbujas) y la 06 (logros); si el dueño prefiere mostrar los logros, la 06 reemplaza a la 09. Las dos primeras muestran el juego en marcha, que es lo que Play pide para salir en recomendaciones. (Orden anterior, del 7 dic: 01, 02, 03b, 04, 05, 06.)

Cómo se hicieron:
- **Ícono**: `apps/client/assets/icono/icon-movil.svg` con `viewBox="14 14 80 80"` (el mismo recorte de `icon-movil.png`), exportado con Chrome (Playwright) a 512 px y pasado a RGBA (Chrome guarda en RGB cuando la imagen es opaca, y Play pide 32 bits). Cuadrado completo, sin esquinas redondeadas ni sombra: Play las agrega.
- **Gráfico de funciones**: HTML con el estilo de `og-image.png` (fondo `#12121a`, título "Touched Block" con "Block" en `#77ccff`, bloques con los colores de `COLORS` del motor, radio y barra de vida como en `Block.tsx`, una trampa roja `#ff2a2a`), exportado con Chrome a 1024×500. El texto importante queda lejos de los bordes.
- **Capturas**: cliente web en desarrollo (`expo start --web`), Chrome con 360×640 y `deviceScaleFactor` 3, táctil. Las partidas las jugó un bot automático como invitado en un perfil de navegador nuevo, así que la insignia, el nivel, la racha y los logros que se ven son estados reales de ese dispositivo (sin `EXPO_PUBLIC_UNLOCK_ALL`). La API de producción se usó solo para lecturas (salud, reto del día, rankings); todo pedido que no fuera GET se bloqueó, así que no se envió ninguna partida ni se creó ninguna cuenta.
- **Marcador tenue detrás del inicio (03) y del resultado (05)**: es la app real. El inicio y el resultado son una capa al 95 % de opacidad encima de la pantalla de juego (`C.overlay` en `apps/client/src/theme.ts`, igual que en el juego original), así que a esta resolución se adivinan "DESTRUIDOS", "TIEMPO" y los corazones. En la 03, la línea "Récord: 210 bloques" queda bajo la barra de pestañas; se intentó repetirla (7 dic 2026, mismo estado del invitado y mismas reglas), pero a 360×640 el inicio mide 817 px y, al desplazarlo, el botón de sonido (fijo) tapa el titular, así que se dejó la original. Por eso se agregó la **03b** (7 dic 2026): mismo estado del invitado (guardado del perfil de navegador de la 03, con el récord de 210 de las partidas del bot), con 360×720 y `deviceScaleFactor` 3 (1080×2160; se creía que Play aceptaba hasta 2:1, pero al cargarla el 11 dic 2026 Play solo aceptó capturas de teléfono 16:9 o 9:16, así que **la 03b no se puede usar en Play**; el archivo se conserva) y el inicio desplazado 20 px, lo justo para que la línea del récord quede entera sobre la barra de pestañas sin que el botón de sonido tape el titular. Sin `EXPO_PUBLIC_UNLOCK_ALL`, API de producción solo para lecturas (`/health` y `/daily`; todo lo que no fuera GET se bloqueaba) y sin nombres de jugadores. Pasada a RGB sin alfa; medidas comprobadas en la cabecera.
- **Capturas 07 a 10, premios en uso (8 dic 2026)**: pedido del dueño para mostrar que el juego tiene mucho más. Cliente web en desarrollo con `EXPO_PUBLIC_UNLOCK_ALL=1` **solo en ese servidor de capturas** (nunca en un build ni en un commit; el rótulo "MODO PRUEBA" sale solo en el inicio y la Colección, no en la partida), 360×640, `deviceScaleFactor` 3, táctil; en cada partida se eligió en `tb_set1` un fondo, una paleta y un efecto distintos, y un bot jugó como invitado y sacó la captura entre 50 y 150 ms después de destruir un bloque, para que se vea el estallido. API de producción solo para lecturas (todo lo que no fuera GET se bloqueó), sin nombres de jugadores. Pasadas a RGB sin alfa.
- **Ranking con nombres de ejemplo**: el ranking real de producción tiene hoy 5 jugadores, casi todos de Chile, con nombres que parecen nombres reales (uno es el del propio usuario). Para no publicar los nombres de jugadores reales en la tienda, en `04-rankings.png` se reemplazaron las filas por 9 jugadores inventados (`rayo_azul`, `sumamaestra`…, varios países). El resto de la pantalla es la app real. El dueño aprobó publicarla así (7 dic 2026); se puede repetir más adelante, cuando haya más jugadores y con su permiso.

## Ficha en inglés (en-US)

Traducción de la ficha española (8 dic 2026) para la versión 0.5.5, que ya trae la app en español e inglés. Es fiel al texto en español (no agrega funciones) y usa los mismos términos que la interfaz en inglés (`apps/client/src/i18n/strings/*.ts`): *Daily challenge*, *missions*, *Streak*, *Combo*, *badge* (de *Paper* a *Diamond*), *Collection*, *Challenge a friend*, *Invite friends*, *guest*, *High contrast*, *All-time*. Se deja "ranking" (no "leaderboard") porque así dice la app. Conteos medidos con Node igual que arriba.

### Nombre (máx. 30)

`Touched Block: tap and count` — 28 caracteres. Equivale a la opción A elegida. Alternativas que caben: `Touched Block: Tap & Count` (26), pero "tap and count" se lee más natural y busca mejor.

### Descripción corta (máx. 80)

```
Tap each block as many times as its number or result, before it's gone.
```

71 caracteres.

### Descripción completa (máx. 4000)

2758 caracteres (el texto del bloque). Mismo formato que la española: texto plano, títulos en mayúsculas y viñetas "•".

```
Touched Block is a reflex and mental math game against the clock. Blocks appear with a number or an operation, and you have to tap each one as many times as its result before it disappears. A 4 takes 4 taps; a "2+3", 5 taps. Sounds easy… until there are six blocks at once.

HOW TO PLAY
• Destroying a block adds as many seconds as its result.
• If a block escapes, you lose time, and more and more as the game goes on.
• Tapping where there's no block costs you a life. You start with 5.
• Watch out for traps: some blocks have their number in red, and subtractions that come out to zero or less aren't tapped either. Only tap positive numbers or results.
• Break blocks in a row without mistakes to build combos and earn extra seconds. On long streaks a heart appears that gives you back a life, if you've lost any.
• The difficulty keeps rising: first numbers, then additions and subtractions, then multiplications and divisions, and finally blocks last less and less. Every game ends; the question is how long you can last.

DAILY CHALLENGE AND MISSIONS
• Every day there's a new challenge with the same game for everyone: sometimes normal, sometimes with fewer lives, no red traps or straight to multiplications.
• Three daily missions give you extra blocks to level up.
• Keep your streak of days playing the challenge.

RANKINGS
• Compete for the most blocks destroyed in the last 7, 30 and 365 days, and all-time.
• See where you stand in the world, in your country and among your friends.
• The daily challenge has its own ranking.
• Every ranked game is verified on the server, so everyone competes on equal terms.

REWARDS AND ACHIEVEMENTS
• Earn badges based on how far you get: from Paper to Diamond.
• Level up with every block you destroy.
• Unlock color palettes, sounds, destroy effects and field backgrounds, with four types of achievements and seven levels each.
• Rewards change how the game looks and sounds, never the rules: nobody gets an advantage from having them.
• Includes a high-contrast palette designed for people with color blindness.

PLAY WITH YOUR FRIENDS
• Challenge a friend with a link: you both play the same game.
• Follow other players and compare your scores.
• Invite friends and earn extra hearts for your games.
• Share your best scores and badges.

AS A GUEST OR WITH YOUR ACCOUNT
You can play as a guest, without signing up: your best score and your history stay on the device. If you sign in with your Google account, your scores go on the ranking, you choose your username and your progress is saved to your account. You can delete your account anytime from the app.

Includes an interactive tutorial to learn the rules by playing. No ads and no purchases.

How many blocks can you break before time runs out?
```

### Correo, imágenes y cómo cargarla

- **Correo de soporte**: el mismo, `contacto@touchedblock.app` (es uno solo para todas las fichas).
- **Capturas en inglés** (8 dic 2026): `docs/play-store/capturas-en/`, las mismas escenas que las españolas, 1080×1920, PNG RGB sin alfa: `01-gameplay.png` (sumas, "+3s · Combo ×230!", "+2s"), `02-traps.png` ("3−2" en rojo y "1−1"), `03-home-daily-challenge.png`, `04-rankings.png` (los mismos 9 nombres inventados), `05-new-badge.png` ("New best!" e insignia Bronze), `06-achievements.png`, y las de premios `07-background-galaxy-fireworks.png`, `08-background-stained-glass-emojis.png`, `09-background-sunset-coins.png`, `10-background-ocean-bubbles.png`. Mismo orden propuesto que la española: 01, 07, 02, 08, 03, 09, 04, 05 (reserva: 10 y 06). Hechas igual que las españolas (cliente web en desarrollo, Chrome 360×640 con `deviceScaleFactor` 3 y `locale` `en-US`, partidas de un bot como invitado en un perfil nuevo, API de producción solo para lecturas, todo lo que no fuera GET bloqueado; las 01 a 06 sin `EXPO_PUBLIC_UNLOCK_ALL`, las 07 a 10 con él solo en ese servidor de capturas). Diferencias con las españolas: en la 01 y la 02 el bot jugaba sin errores, así que el reloj y la racha van altos (14:37 y racha 230 en la 01); la 05 dice "1 of 13" porque esa partida también completó misiones; en la 06 el combo máximo ya va en Plata; en la 03 la línea "Best: 205 blocks" queda bajo la barra de pestañas (no hay versión en inglés de la 03b).
- **Ícono**: se reutiliza `icono-512.png` (no tiene texto).
- **Gráfico de funciones**: `grafico-funciones-1024x500.png` **tiene texto en español** ("Toca cada bloque tantas veces como su resultado, antes de que desaparezca." y las etiquetas "CONTRA EL RELOJ", "CON TRAMPAS", "RANKINGS"). Para la ficha en inglés conviene una versión en inglés (p. ej. "Tap each block as many times as its result, before it disappears." y "AGAINST THE CLOCK", "WITH TRAPS", "RANKINGS"), hecha igual que la española; si no, Play usa la española para la ficha en inglés.
- **En Play Console**: Presencia en Play Store (*Store presence*) › Ficha principal de Play Store (*Main store listing*) › Administrar traducciones (*Manage translations*) › Agregar tus propias traducciones › Inglés (Estados Unidos) – en-US. Pegar el nombre y las dos descripciones, subir las capturas de `capturas-en/` (y el gráfico de funciones en inglés, si se hace) y guardar. Lo que no se cargue en la traducción se toma de la ficha principal en español.
