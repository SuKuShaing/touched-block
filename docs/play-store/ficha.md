# Ficha de Google Play

Textos e imágenes de la ficha principal (español), preparados el 7 dic 2026. Requisitos en [`../publicar-play-store.md`](../publicar-play-store.md), fase 5. El dueño eligió el nombre (opción A) y aprobó la captura 04 con nombres inventados (7 dic 2026); falta que apruebe el resto y elija la categoría.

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

`soporte@touchedblock.app` (decidido: 7 dic 2026). Play lo muestra en la ficha; el reenvío ya está configurado con el enrutamiento de correo de Cloudflare. `contacto@touchedblock.app` sigue siendo el de la landing (privacidad, términos, borrado de cuenta). El correo de la cuenta de desarrollador no se escribe en este repo.

## Categoría

- **Recomendada: Juegos › Arcade.** Es un juego de reflejos contra el reloj, de puntaje máximo y partidas que siempre terminan; eso es lo que la gente busca en Arcade, y ahí compite con juegos parecidos (toques rápidos, supervivencia).
- Segunda opción: **Juegos › Casual** (más amplia y con más competencia; también encaja).
- No recomiendo **Educativo**: la app no es para niños (público objetivo 13+, fase 6) y la categoría hace pensar en uso escolar; además el cálculo es un medio, no el objetivo. **Puzzle** tampoco: no hay piezas que resolver con calma.

## Etiquetas (hasta 5, se eligen de la lista de Play Console)

Sugeridas, por orden: **Arcade**, **Casual**, **Un jugador**, **Juegos mentales / Entrenamiento mental** (si aparece en la lista), **Números / Matemáticas** (si aparece). La lista exacta la muestra la consola en "Etiquetas de la tienda"; elegir las que existan más cerca de estas. No usar "Sin conexión": el modo invitado juega en el dispositivo, pero no está comprobado que la app arranque y funcione entera sin red.

## Imágenes

Todas en `docs/play-store/`. Medidas y formato comprobados leyendo la cabecera de cada PNG.

| Archivo | Uso | Medidas | Formato | Peso |
|---|---|---|---|---|
| `icono-512.png` | Ícono de la app | 512×512 | PNG de 32 bits (RGBA) | 9 KB |
| `grafico-funciones-1024x500.png` | Gráfico de funciones | 1024×500 | PNG de 24 bits (RGB, sin alfa) | 137 KB |
| `capturas/01-partida.png` | Captura 1: partida en marcha (sumas, racha 13, "+6s") | 1080×1920 | PNG RGB | 75 KB |
| `capturas/02-trampas.png` | Captura 2: trampa roja ("8" en rojo) y resta trampa ("1−1") | 1080×1920 | PNG RGB | 64 KB |
| `capturas/03-inicio-reto-del-dia.png` | Captura 3: inicio con el reto de hoy y las misiones | 1080×1920 | PNG RGB | 190 KB |
| `capturas/03b-inicio-alargada.png` | Captura 3 (alternativa alargada, 7 dic 2026): el inicio entero, con el reto, las misiones y la línea "Récord: 210 bloques" sin cortar | 1080×2160 (2:1) | PNG RGB | 152 KB |
| `capturas/04-rankings.png` | Captura 4: ranking mundial de 30 días | 1080×1920 | PNG RGB | 210 KB |
| `capturas/05-insignia-nueva.png` | Captura 5: "¡Nuevo récord!" e insignia Bronce | 1080×1920 | PNG RGB | 368 KB |
| `capturas/06-logros.png` | Captura 6: logros de la Colección con sus premios | 1080×1920 | PNG RGB | 207 KB |

Orden sugerido en la consola: 01, 02, 03b (o 03), 04, 05, 06; Play acepta hasta 8, así que también pueden ir las dos (la 03b es la misma pantalla sin cortar). Las dos primeras muestran el juego en marcha, que es lo que Play pide para salir en recomendaciones.

Cómo se hicieron:
- **Ícono**: `apps/client/assets/icono/icon-movil.svg` con `viewBox="14 14 80 80"` (el mismo recorte de `icon-movil.png`), exportado con Chrome (Playwright) a 512 px y pasado a RGBA (Chrome guarda en RGB cuando la imagen es opaca, y Play pide 32 bits). Cuadrado completo, sin esquinas redondeadas ni sombra: Play las agrega.
- **Gráfico de funciones**: HTML con el estilo de `og-image.png` (fondo `#12121a`, título "Touched Block" con "Block" en `#77ccff`, bloques con los colores de `COLORS` del motor, radio y barra de vida como en `Block.tsx`, una trampa roja `#ff2a2a`), exportado con Chrome a 1024×500. El texto importante queda lejos de los bordes.
- **Capturas**: cliente web en desarrollo (`expo start --web`), Chrome con 360×640 y `deviceScaleFactor` 3, táctil. Las partidas las jugó un bot automático como invitado en un perfil de navegador nuevo, así que la insignia, el nivel, la racha y los logros que se ven son estados reales de ese dispositivo (sin `EXPO_PUBLIC_UNLOCK_ALL`). La API de producción se usó solo para lecturas (salud, reto del día, rankings); todo pedido que no fuera GET se bloqueó, así que no se envió ninguna partida ni se creó ninguna cuenta.
- **Marcador tenue detrás del inicio (03) y del resultado (05)**: es la app real. El inicio y el resultado son una capa al 95 % de opacidad encima de la pantalla de juego (`C.overlay` en `apps/client/src/theme.ts`, igual que en el juego original), así que a esta resolución se adivinan "DESTRUIDOS", "TIEMPO" y los corazones. En la 03, la línea "Récord: 210 bloques" queda bajo la barra de pestañas; se intentó repetirla (7 dic 2026, mismo estado del invitado y mismas reglas), pero a 360×640 el inicio mide 817 px y, al desplazarlo, el botón de sonido (fijo) tapa el titular, así que se dejó la original. Por eso se agregó la **03b** (7 dic 2026): mismo estado del invitado (guardado del perfil de navegador de la 03, con el récord de 210 de las partidas del bot), con 360×720 y `deviceScaleFactor` 3 (1080×2160; Play acepta hasta 2:1) y el inicio desplazado 20 px, lo justo para que la línea del récord quede entera sobre la barra de pestañas sin que el botón de sonido tape el titular. Sin `EXPO_PUBLIC_UNLOCK_ALL`, API de producción solo para lecturas (`/health` y `/daily`; todo lo que no fuera GET se bloqueaba) y sin nombres de jugadores. Pasada a RGB sin alfa; medidas comprobadas en la cabecera.
- **Ranking con nombres de ejemplo**: el ranking real de producción tiene hoy 5 jugadores, casi todos de Chile, con nombres que parecen nombres reales (uno es el del propio usuario). Para no publicar los nombres de jugadores reales en la tienda, en `04-rankings.png` se reemplazaron las filas por 9 jugadores inventados (`rayo_azul`, `sumamaestra`…, varios países). El resto de la pantalla es la app real. El dueño aprobó publicarla así (7 dic 2026); se puede repetir más adelante, cuando haya más jugadores y con su permiso.
