# Notas de versión (Google Play)

Texto para "Novedades de esta versión" (*Release notes*) de cada versión que se sube a Play Console. Máximo 500 caracteres por idioma (contados con Node, `[...texto].length`, como en `ficha.md`). Van en los dos idiomas de la ficha: **es-419** y **en-US**. En Play Console se pegan con las etiquetas de idioma:

```
<es-419>
…
</es-419>
<en-US>
…
</en-US>
```

## 0.5.7 (`versionCode` 14, 14 dic 2026)

Cambios en la app desde la 0.5.6: recorrido guiado de la pantalla final la primera vez que se ve (barra de etapas, tu partida, tu mejor partida, etapas, Jugar de nuevo, ranking, Compartir, récord y tus partidas), que se repite con el botón "?" (`components/tour/ResultsTour.tsx`, commit `8908329`); y la política de privacidad y los términos se abren en el idioma del juego (`lib/legalUrl.ts`, commit `30fb641`). La subirá el dueño a "Prueba cerrada - Alpha".

```
<es-419>
La primera vez que terminas una partida, un recorrido guiado te muestra la pantalla final paso a paso: la barra de etapas, lo que lograste en la partida, tu mejor partida, las etapas, Jugar de nuevo, tu lugar en el ranking, Compartir, tu récord y tus últimas partidas. Puedes repetirlo cuando quieras con el botón «?». Además, la política de privacidad y los términos ahora se abren en el idioma del juego (español o inglés).
</es-419>
<en-US>
The first time you finish a game, a guided tour walks you through the results screen step by step: the stage bar, what you achieved this game, your best game, the stages, Play again, your place in the ranking, Share, your record and your latest games. You can replay it anytime with the "?" button. Also, the privacy policy and terms now open in the game's language (Spanish or English).
</en-US>
```

Caracteres (sin las etiquetas): es-419 425, en-US 387.

## 0.5.6 (`versionCode` 13, 11 dic 2026)

Cambios en la app desde la 0.5.5: la barra de pestañas queda solo con íconos (más grandes) cuando el jugador ya entró 5 veces a cada pestaña (`lib/navLabels.ts`; commit `18a1826` y el cambio de 3 a 5 visitas). La subirá el dueño a "Prueba cerrada - Alpha".

```
<es-419>
La barra de abajo se adapta a ti: cuando ya entraste 5 veces a cada pestaña (Jugar, Rankings, Colección y Perfil), deja solo los íconos, más grandes y fáciles de tocar. El cambio se ve la próxima vez que abres el juego.
</es-419>
<en-US>
The bottom bar adapts to you: once you've opened each tab (Play, Rankings, Collection and Profile) 5 times, it shows only the icons, bigger and easier to tap. The change appears the next time you open the game.
</en-US>
```

Caracteres (sin las etiquetas): es-419 219, en-US 210.

## 0.5.5 (`versionCode` 12, 8 dic 2026)

Primera versión subida a Play (prueba interna el 10 dic 2026 y "Prueba cerrada - Alpha" el 11 dic 2026). No se escribieron notas para ella.
