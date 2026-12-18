# Ficha de la App Store

Textos de la ficha de App Store Connect para **Español (México)** (idioma principal) y **Inglés (EE. UU.)**, preparados el 15 dic 2026 a partir de la ficha de Google Play ([`../play-store/ficha.md`](../play-store/ficha.md); el español es el original). Pasos y estado en [`../publicar-app-store.md`](../publicar-app-store.md), fase C. La app ya existe en App Store Connect (Apple ID **6847803101**, `app.touchedblock`, solo iPhone).

Cambios respecto de Play: el inicio de sesión dice "con Apple o con Google" (en iPhone están los dos), no se nombra Android ni Google Play, y se suman subtítulo, texto promocional y palabras clave, que Play no tiene.

**Conteos**: medidos con Node, `[...texto].length` para caracteres (las letras con tilde cuentan como 1) y `Buffer.byteLength(texto, 'utf8')` para bytes (las palabras clave se miden en **bytes**: una letra con tilde ocupa 2).

## Límites de Apple (comprobados el 15 dic 2026)

| Campo | Límite | Fuente |
|---|---|---|
| Nombre | 2 a 30 caracteres | [App information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information) |
| Subtítulo | 30 caracteres | ídem |
| Texto promocional | 170 caracteres (se cambia sin enviar una versión nueva) | [Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information) |
| Descripción | 4000 caracteres, texto plano (sin HTML) | ídem |
| Palabras clave | **100 bytes**, cada una de más de 2 caracteres; no repetir el nombre de la app ni el de la empresa, ni nombres de otras apps | ídem |
| Novedades | 4000 (no se pide en la primera versión) | ídem |
| URL de soporte | con `https://`; debe llevar a datos de contacto reales | ídem |
| URL de marketing | opcional | ídem |
| Copyright | año y titular (Apple agrega el ©) | ídem |

Apple ya indexa el nombre y el subtítulo para la búsqueda: las palabras clave no los repiten.

## Datos comunes a los dos idiomas

| Campo | Valor | Dónde |
|---|---|---|
| Nombre | `Touched Block` (13) — el mismo en los dos idiomas; ya está puesto | Información de la app (por idioma) |
| Categoría principal | **Juegos** | Información de la app |
| Subcategorías de Juegos (1 o 2) | **Casual** y **Puzle** (ver "Categoría") | Información de la app |
| Categoría secundaria | ninguna | Información de la app |
| Copyright | `2026 Touched Block` (Apple antepone el ©; es el mismo titular del pie de la landing y de las páginas legales, "© 2026 Touched Block") | Versión → Información general |
| Precio | Gratis (USD 0, nivel "Free") | Precios y disponibilidad |
| Disponibilidad | todos los países y regiones **menos China continental** (ver abajo) | Precios y disponibilidad |

### URLs (por idioma; comprobadas el 15 dic 2026: las seis responden 200 y están en `apps/landing/public/`)

| Campo | es-MX | en-US |
|---|---|---|
| URL de soporte | `https://touchedblock.app/soporte/` | `https://touchedblock.app/en/support/` |
| URL de marketing | `https://touchedblock.app/` | `https://touchedblock.app/en/` |
| Política de privacidad | `https://touchedblock.app/privacidad/` | `https://touchedblock.app/en/privacy/` |

Las páginas de soporte muestran `contacto@touchedblock.app` (lo que Apple exige). La landing cambia sola de idioma según el navegador (y el ES/EN elegido), así que un revisor con el navegador en inglés que abra la URL en español termina en la inglesa: es lo esperado. La URL de la política de privacidad va en Información de la app (por idioma) y en Privacidad de la app.

### Categoría

- **Recomendada: Juegos, con las subcategorías Casual y Puzle.**
- En la App Store **no existe la subcategoría "Arcade"** de Play (Apple Arcade es otro servicio). La más cercana es **Casual**: juegos de partidas cortas y de puntaje, como este.
- **Puzle** como segunda: es donde Apple pone los juegos de números y de agilidad mental; ayuda a que lo encuentre quien busca "cálculo mental". En Play no se usó Puzzle porque allí la categoría es única; aquí son dos subcategorías y Casual sigue siendo la principal.
- Alternativa: **Casual + Acción** (si se quiere destacar los reflejos más que el cálculo).
- No elegir **Educativo** ni "Hecho para niños": la cuenta es para mayores de 13 y "Hecho para niños" trae reglas extra (sin enlaces fuera de la app sin control parental, entre otras).
- Apple lista sus categorías en <https://developer.apple.com/app-store/categories/>; la lista exacta de subcategorías la muestra App Store Connect al elegir Juegos: escoger las de nombre más cercano si cambian.

### Disponibilidad: China continental (recomendación: **excluirla**)

- Apple exige, para estar en la App Store de **China continental**, un **número de aprobación de juegos** (ISBN de publicación de juegos) para los juegos de pago o con compras dentro de la app, y desde 2024 un **número de registro ICP** (MIIT) para las apps que lo requieran; además, App Store Connect muestra declaraciones de cumplimiento propias de China (AIGC) que deben estar verificadas a más tardar el **31 ene 2027** para seguir disponible allí. Fuentes: [App and compliance information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information), [China mainland compliance information](https://developer.apple.com/help/app-store-connect/manage-compliance-information/view-china-mainland-compliance-information).
- Touched Block es gratis y sin compras, así que la regla de Apple del ISBN no le aplica hoy de forma explícita, pero la ley china exige licencia para todo juego en línea publicado allí, y el registro ICP y la licencia solo los puede tramitar una empresa con sede en China continental (un desarrollador de Chile necesitaría un socio editor chino). Hay reportes de apps sin conexión retiradas de China por no tener ICP.
- El juego tampoco tiene textos en chino y la API no está pensada para tráfico detrás del Gran Cortafuegos (Google Sign-In no funciona allí).
- **Recomendación**: en Precios y disponibilidad → Países y regiones, **desmarcar "China continental"**. Hong Kong, Macao y Taiwán no tienen estos requisitos y pueden quedar. Si algún día el juego se publica en China, se hace con un socio local.

### Declaración de comerciante de la UE

Se explica en [`revision.md`](revision.md), sección "Declaración de comerciante (DSA)". Sin ella, App Store Connect la pide al enviar la app.

---

## Español (México) — idioma principal

### Nombre (máx. 30)

`Touched Block` — 13 caracteres (ya está puesto al crear la app).

### Subtítulo (máx. 30)

| Opción | Texto | Caracteres |
|---|---|---|
| **A (recomendada)** | `Toca y cuenta contra el reloj` | 29 |
| B | `Cálculo mental y reflejos` | 25 |

A es la misma idea del nombre de la ficha de Play ("Touched Block: toca y cuenta") y suma "contra el reloj".

### Texto promocional (máx. 170)

```
Toca cada bloque tantas veces como su número o resultado antes de que desaparezca. Reto del día, rankings mundiales y premios. Sin anuncios ni compras.
```

151 caracteres. Se puede cambiar en cualquier momento sin enviar una versión nueva (útil para anunciar eventos).

### Palabras clave (máx. 100 bytes)

```
matematicas,calculo,mental,numeros,reflejos,sumas,restas,arcade,rapido,tocar,cerebro,agilidad,juego
```

99 bytes (99 caracteres). Sin espacios después de las comas. Van **sin tildes** a propósito: la búsqueda de la App Store no distingue tildes y cada tilde gastaría un byte más. No repiten el nombre ("touched", "block") ni las palabras del subtítulo A ("toca", "cuenta", "reloj"), que Apple ya indexa. Si se elige el subtítulo B (que ya trae "cálculo", "mental" y "reflejos"), quitar `calculo,`, `mental,` y `reflejos,` y agregar `contrarreloj,toques,` (queda en 95 bytes: `matematicas,numeros,contrarreloj,toques,sumas,restas,arcade,rapido,tocar,cerebro,agilidad,juego`).

### Descripción (máx. 4000)

2827 caracteres (el texto del bloque). Texto plano; Apple respeta los saltos de línea y las viñetas "•".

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
Puedes jugar como invitado, sin registrarte: tu récord y tu historial quedan en el dispositivo. Si entras con Apple o con Google, tus puntajes entran al ranking, eliges tu nombre de usuario y tu progreso queda guardado en tu cuenta. Puedes eliminar tu cuenta cuando quieras desde la app.

Incluye un tutorial interactivo para aprender las reglas jugando. Sin anuncios y sin compras.

¿Cuántos bloques puedes romper antes de que se acabe el tiempo?
```

Es el texto de Play, comprobado contra el juego (`play-store/ficha.md`), con un solo cambio: "Si entras con tu cuenta de Google" → "Si entras con Apple o con Google".

---

## Inglés (EE. UU.)

En App Store Connect: en la versión, menú del idioma (arriba a la derecha) → agregar **English (U.S.)**. Lo que no se llene en inglés se muestra en español. Los términos son los de la interfaz en inglés (`apps/client/src/i18n/strings/*.ts`), igual que en Play.

### Nombre (máx. 30)

`Touched Block` — 13 caracteres.

### Subtítulo (máx. 30)

| Opción | Texto | Caracteres |
|---|---|---|
| **A (recomendada)** | `Tap & count against the clock` | 29 |
| B | `Mental math against the clock` | 29 |

"Tap and count against the clock" tiene 31 y no cabe; por eso el "&".

### Texto promocional (máx. 170)

```
Tap each block as many times as its number or result before it disappears. Daily challenge, world rankings and rewards. No ads, no purchases.
```

141 caracteres.

### Palabras clave (máx. 100 bytes)

```
math,mental,numbers,reflex,brain,arithmetic,addition,subtraction,arcade,quick,tapping,speed,timer
```

97 bytes. No repiten el nombre ni el subtítulo A ("tap", "count", "clock"). Si se elige el subtítulo B, cambiar `math,mental,` por `count,tap,` (queda en 95 bytes).

### Descripción (máx. 4000)

2754 caracteres (el texto del bloque).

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
You can play as a guest, without signing up: your best score and your history stay on the device. If you sign in with Apple or Google, your scores go on the ranking, you choose your username and your progress is saved to your account. You can delete your account anytime from the app.

Includes an interactive tutorial to learn the rules by playing. No ads and no purchases.

How many blocks can you break before time runs out?
```

Igual a la de Play en inglés, con "If you sign in with your Google account" → "If you sign in with Apple or Google".

---

## Capturas de pantalla con título (18 dic 2026, las vigentes)

Reemplazan a las del 15 dic, que se conservan más abajo como registro. **Subidas a App Store Connect el 18 dic 2026** en la versión 0.5.8 (sin enviar a revisión): es-MX y en-US, 01 a 08 en orden, en los dos tamaños (`61/` en "pantalla mediana" y `69/` en "pantalla grande").

Archivos en `docs/app-store/capturas-con-titulo/{es,en}/{61,69}/`: 8 por idioma y tamaño, PNG RGB de 8 bits sin alfa. `61/` = 1206 × 2622 (obligatorio) y `69/` = 1320 × 2868. Se suben en el orden de su número.

| # | es-MX | Título | en-US | Título | Qué muestra |
|---|---|---|---|---|---|
| 1 | `01-un-4-se-toca-4-veces.png` | Un 4 se toca 4 veces | `01-a-4-takes-4-taps.png` | A 4 takes 4 taps | Partida en la etapa de números |
| 2 | `02-calculo-contra-el-reloj.png` | Cálculo mental contra el reloj | `02-math-against-the-clock.png` | Mental math against the clock | Partida con operaciones |
| 3 | `03-numero-rojo-trampa.png` | ¿Número rojo? ¡Es una trampa! | `03-red-number-trap.png` | A red number? It’s a trap! | Partida con trampa roja |
| 4 | `04-combos-y-segundos.png` | Arma combos y gana segundos | `04-combos-and-seconds.png` | Build combos, gain seconds | Racha con el fondo Galaxia |
| 5 | `05-reto-del-dia.png` | Cada día, un reto distinto | `05-daily-challenge.png` | A different challenge every day | Inicio con el reto del día |
| 6 | `06-rankings.png` | Compite en tu país y en el mundo | `06-rankings.png` | Compete nationwide and worldwide | Ranking mundial de 7 días, nombres inventados |
| 7 | `07-insignias.png` | Gana insignias, de Papel a Diamante | `07-badges.png` | Earn badges, Paper to Diamond | Colección: insignia, nivel y logros |
| 8 | `08-fondos-y-efectos.png` | Desbloquea fondos y efectos | `08-backgrounds-and-effects.png` | Unlock backgrounds and effects | Partida con el fondo Océano y la paleta Cristal |

**Reglas de Apple** (leídas el 18 dic 2026):
- Una captura como mínimo y 10 como máximo por tamaño; `.png` o `.jpg`, sin transparencias. Es obligatorio el tamaño del iPhone con Dynamic Island mediano (1206 × 2622 sirve); el grande (1320 × 2868) es aparte. ([Screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications))
- Deben mostrar la app en uso, no solo el título, el login o la pantalla de carga; **pueden llevar texto e imágenes encima** (2.3.3). Sin precios (2.3.7), aptas para 4+ aunque la app tenga otra edad (2.3.8), con datos de cuenta ficticios y no de una persona real (2.3.9) y sin nombrar otras plataformas (2.3.10). ([App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/))
- En los resultados de búsqueda salen de una a tres capturas, según su orientación: ahí va lo esencial; cada una de las siguientes, un beneficio. Conviene traducirlas. ([Product page](https://developer.apple.com/app-store/product-page/))
- Los marcos de dispositivos de Apple solo se pueden usar con sus imágenes oficiales y sin modificarlas ([Marketing guidelines](https://developer.apple.com/app-store/marketing/guidelines/)): no se usa ninguno. La pantalla va en un marco liso redondeado que no imita un iPhone.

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

## Capturas anteriores, sin título (15 dic 2026)

Hechas el 15 dic 2026, en `docs/app-store/capturas/`. Medidas y formato comprobados en la cabecera de cada PNG: todas **RGB de 8 bits sin canal alfa** (tipo de color 2), de 64 a 366 KB.

Tamaños (página de especificaciones de Apple, [Screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications), consultada el 15 dic 2026):
- **`61/`: 1206 × 2622**, "iPhone con Dynamic Island (pantalla mediana)", el tamaño **obligatorio** según esa página (al menos una captura).
- **`69/`: 1320 × 2868**, "iPhone con Dynamic Island (pantalla grande)", 6,9", opcional; se suben también porque son las que más se ven en los iPhone grandes.
- Hasta 10 por tamaño. Sin capturas de iPad (`supportsTablet: false`).

| es-MX (`capturas/es/61/` y `capturas/es/69/`) | en-US (`capturas/en/61/` y `capturas/en/69/`) | Qué muestra |
|---|---|---|
| `01-partida.png` | `01-gameplay.png` | Partida en marcha: 7–8 bloques, racha alta y un bloque estallando ("+8s") |
| `02-trampas.png` | `02-traps.png` | Trampas: un número rojo y una resta que da ≤ 0 (p. ej. "3−4"), con el combo |
| `03-resultado.png` | `03-results.png` | "¡Nuevo récord!" / "New best!" con el aviso "¡Tu primera insignia!" (Plata) |
| `04-rankings.png` | `04-rankings.png` | Ranking mundial de 7 días con 9 jugadores **inventados** y banderas |
| `05-coleccion.png` | `05-collection.png` | Colección: insignia Plata, nivel 3 y logros |
| `06-tutorial.png` | `06-tutorial.png` | Tutorial interactivo, paso de la trampa roja ("Tocar uno te quita 30 s") |

**Orden propuesto** (el mismo en los dos tamaños y los dos idiomas): 01, 02, 03, 04, 05, 06. Las dos primeras muestran el juego en marcha.

Cómo se hicieron (igual que las de Play, `play-store/ficha.md`):
- Cliente web en desarrollo (`expo start --web`, puerto 8095) con `EXPO_PUBLIC_API_URL` de producción y el Client ID web **solo en ese proceso** (sin `.env`); **sin** `EXPO_PUBLIC_UNLOCK_ALL`, así que todo lo desbloqueado se ganó jugando y no aparece "MODO PRUEBA".
- Chromium de Playwright (no el Chrome del dueño), contexto nuevo por idioma y tamaño, viewport 402 × 874 y 440 × 956 con `deviceScaleFactor` 3, táctil, `locale` es-MX / en-US y `tb_lang1` = `es` / `en`; tutoriales y recorrido de la pantalla final marcados como vistos, sonido apagado.
- API de producción **solo para lecturas**: toda petición que no fuera GET se bloqueó (solo cayó el `POST /runs` del invitado al final de cada partida), así que no se envió ninguna partida ni se creó ninguna cuenta. Las respuestas de los rankings se reemplazaron en el navegador por los mismos 9 nombres inventados de Play (`rayo_azul`, `sumamaestra`, `pixel_fox`…), aprobados por el dueño el 7 dic 2026: no aparece ningún jugador real.
- Las partidas las jugó un bot como invitado (no toca trampas); por eso el reloj (13 a 17 min) y los combos (cientos) son más altos de lo que logra una persona. La 03 se sacó con el aviso de la insignia abierto, porque debajo, al estar bloqueado el envío de la partida, sale "Sin conexión con el servidor".
- Las banderas del ranking usan una fuente de banderas cargada solo en ese navegador (Chrome en Windows dibuja las banderas como letras); en el iPhone se ven igual.
- Pasadas a RGB sin alfa con `sharp`. Los scripts quedaron fuera del repo (temporales).
